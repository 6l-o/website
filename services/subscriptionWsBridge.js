const WebSocket = require('ws');
const EventEmitter = require('events');
const path = require('path');
const dotenv = require('dotenv');

// PM2 can retain environment variables from an earlier start. The bridge must
// load the values configured for this Vicedash deployment before it is created.
dotenv.config({ path: path.join(__dirname, '..', '.env'), override: true });

const SUB_WS_HOST   = process.env.SUB_WS_HOST   || '127.0.0.1';
const SUB_WS_PORT   = Number(process.env.SUB_WS_PORT || 9500);
const SUB_WS_SECRET = process.env.SUB_WS_SECRET || 'vice-sub-bridge-secret';
const RECONNECT_DELAY = 5000;
const REQUEST_TIMEOUT = 30000;

class SubscriptionWsBridge extends EventEmitter {
    constructor() {
        super();
        this.url = `ws://${SUB_WS_HOST}:${SUB_WS_PORT}`;
        this.ws = null;
        this.isConnecting = false;
        this._pendingRequests = new Map();
        this._requestIdCounter = 0;
    }

    /* ── Connection management ── */

    connect() {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
        if (this.isConnecting) return;

        this.isConnecting = true;
        console.log(`[sub-ws-bridge] Connecting to subscription worker at ${this.url}...`);

        const socket = new WebSocket(this.url, {
            headers: { Authorization: `Bearer ${SUB_WS_SECRET}` },
            rejectUnauthorized: false
        });

        socket.once('open', () => {
            this.ws = socket;
            this.isConnecting = false;
            console.log('[sub-ws-bridge] Connected to subscription worker');
            this.emit('open');
        });

        socket.on('message', (raw) => {
            try {
                const msg = JSON.parse(raw.toString());
                this._handleResponse(msg);
            } catch (err) {
                console.error('[sub-ws-bridge] Bad message:', err.message);
            }
        });

        socket.once('close', (code, reasonBuffer) => {
            this.ws = null;
            this.isConnecting = false;
            this.emit('close');
            this._rejectAllPending('WebSocket disconnected');

            if (code === 4001) {
                const reason = reasonBuffer?.toString?.() || 'Unauthorized';
                console.error(`[sub-ws-bridge] Subscription worker rejected this connection (4001: ${reason}).`);
                return;
            }

            this._scheduleReconnect();
        });

        socket.once('error', (err) => {
            console.error('[sub-ws-bridge] Connection error:', err.message);
            this.isConnecting = false;
            socket.close();
        });
    }

    _scheduleReconnect() {
        setTimeout(() => this.connect(), RECONNECT_DELAY);
    }

    get connected() {
        return this.ws && this.ws.readyState === WebSocket.OPEN;
    }

    /* ── Request / Response ── */

    _nextRequestId() {
        return `req_${++this._requestIdCounter}_${Date.now()}`;
    }

    _send(payload) {
        if (!this.connected) throw new Error('Not connected to subscription worker');
        this.ws.send(JSON.stringify(payload));
    }

    _handleResponse(msg) {
        const { requestId } = msg;
        if (!requestId) return;

        const pending = this._pendingRequests.get(requestId);
        if (!pending) return;

        this._pendingRequests.delete(requestId);
        clearTimeout(pending.timer);

        if (msg.error) {
            pending.reject(new Error(msg.error));
        } else {
            pending.resolve(msg);
        }
    }

    _rejectAllPending(reason) {
        for (const [id, pending] of this._pendingRequests) {
            clearTimeout(pending.timer);
            pending.reject(new Error(reason));
        }
        this._pendingRequests.clear();
    }

    _request(action, data = {}) {
        return new Promise((resolve, reject) => {
            const requestId = this._nextRequestId();
            const timer = setTimeout(() => {
                this._pendingRequests.delete(requestId);
                reject(new Error(`Request timed out: ${action}`));
            }, REQUEST_TIMEOUT);

            this._pendingRequests.set(requestId, { resolve, reject, timer });

            try {
                this._send({ action, requestId, data });
            } catch (err) {
                this._pendingRequests.delete(requestId);
                clearTimeout(timer);
                reject(err);
            }
        });
    }

    /* ── Public API ── */

    async createBot({ userId, botType, timeDays, guildId, musicLength }) {
        const resp = await this._request('create_bot', {
            userId,
            botType,
            timeDays: Number(timeDays),
            guildId: guildId || '',
            musicLength: musicLength || 1
        });
        return resp.data; // { botCode, clientId }
    }

    async renewBot({ botCode, botType, additionalDays }) {
        const days = parseInt(additionalDays, 10);
        if (!botCode || !botType || !days || days <= 0) {
            throw new Error(`renewBot: invalid arguments — botCode=${botCode}, botType=${botType}, additionalDays=${additionalDays}`);
        }
        const resp = await this._request('renew_bot', {
            botCode,
            botType,
            additionalDays: days
        });
        return resp.data;
    }

    async checkStock() {
        const resp = await this._request('check_stock');
        return resp.data; // { general: N, music: N }
    }
}

const bridge = new SubscriptionWsBridge();

// Auto-connect (will retry on failure)
bridge.connect();

module.exports = bridge;
