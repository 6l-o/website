const WebSocket = require('ws');
const EventEmitter = require('events');

const WS_HOST = process.env.WS_HOST || '158.220.110.216';
const WS_PORT = Number(process.env.WS_PORT || 5000);
const WS_SECRET = process.env.WS_SECRET_KEY || 'APPAIJHE9U3980723YWH8IVY8Y3HUHD8373R20MODE';
const RECONNECT_DELAY = Number(process.env.WS_RECONNECT_DELAY || 5000);

class GuildSyncSocket extends EventEmitter {
    constructor() {
        super();
        this.url = `ws://${WS_HOST}:${WS_PORT}`;
        this.headers = {
            Authorization: `Bearer ${WS_SECRET}`,
            'X-Client-Type': 'website'
        };
        this.ws = null;
        this.queue = [];
        this.isConnecting = false;
    }

    connect() {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            return;
        }
        if (this.isConnecting) {
            return;
        }

        this.isConnecting = true;
        const socket = new WebSocket(this.url, { headers: this.headers, rejectUnauthorized: false });

        socket.once('open', () => {
            this.ws = socket;
            this.isConnecting = false;
            this.emit('open');
            this.flushQueue();
        });

        socket.on('message', (data) => {
            this.emit('message', data);
        });

        socket.once('close', () => {
            this.ws = null;
            this.emit('close');
            this.scheduleReconnect();
        });

        socket.once('error', (error) => {
            this.emit('error', error);
            socket.close();
        });
    }

    scheduleReconnect() {
        this.isConnecting = false;
        setTimeout(() => {
            this.connect();
        }, RECONNECT_DELAY);
    }

    flushQueue() {
        while (this.queue.length && this.ws && this.ws.readyState === WebSocket.OPEN) {
            const payload = this.queue.shift();
            this.ws.send(payload);
        }
    }

    send(update) {
        const payload = typeof update === 'string' ? update : JSON.stringify(update);

        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(payload);
            return true;
        }

        this.queue.push(payload);
        this.connect();
        return false;
    }
}

const guildSyncSocket = new GuildSyncSocket();

guildSyncSocket.connect();

module.exports = guildSyncSocket;
