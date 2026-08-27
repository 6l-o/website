const WebSocket = require('ws');
const EventEmitter = require('events');

const WS_HOST = process.env.WS_HOST || '';
const WS_PORT = Number(process.env.WS_PORT || 5000);
const WS_SECRET = String(process.env.WS_SECRET_KEY || '').trim();
const WS_URL = String(process.env.WS_URL || (WS_HOST ? `ws://${WS_HOST}:${WS_PORT}` : '')).trim();
const RECONNECT_DELAY = Number(process.env.WS_RECONNECT_DELAY || 5000);

function isSafeSyncUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === 'ws:' || url.protocol === 'wss:';
    } catch {
        return false;
    }
}

const SYNC_ENABLED = WS_SECRET.length >= 32 && isSafeSyncUrl(WS_URL);
if (!SYNC_ENABLED) {
    console.error('[ws-sync] Disabled: set a valid ws:// or wss:// WS_URL and a 32+ character WS_SECRET_KEY.');
}

class GuildSyncSocket extends EventEmitter {
    constructor() {
        super();
        this.url = WS_URL;
        this.headers = {
            Authorization: `Bearer ${WS_SECRET}`,
            'X-Client-Type': 'website'
        };
        this.ws = null;
        this.queue = [];
        this.isConnecting = false;
        this.disabledByTransportError = false;
    }

    connect() {
        if (!SYNC_ENABLED || this.disabledByTransportError) return;
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            return;
        }
        if (this.isConnecting) {
            return;
        }

        this.isConnecting = true;
        const socket = new WebSocket(this.url, { headers: this.headers });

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
            if (!this.disabledByTransportError) this.scheduleReconnect();
        });

        socket.once('error', (error) => {
            this.isConnecting = false;
            // EPROTO means a configured wss:// endpoint is not serving TLS.
            if (error?.code === 'EPROTO') {
                this.disabledByTransportError = true;
                console.error('[ws-sync] Disabled: the configured wss:// WS_URL does not support TLS. Use the worker\'s ws:// endpoint or configure TLS.');
            } else {
                console.error('[ws-sync] Connection error:', error.message);
            }
            // EventEmitter throws when emitting "error" without a listener.
            if (this.listenerCount('error') > 0) this.emit('error', error);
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
        if (!SYNC_ENABLED) return false;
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
