const DmTicketEvent = require('../models/dmTicketEvent');

const subscribers = new Set();
let pollTimer = null;
let polling = false;
let lastEventId = null;

async function initializeCursor() {
    if (lastEventId) return;
    const latest = await DmTicketEvent.findOne({}).sort({ _id: -1 }).select({ _id: 1 }).lean();
    lastEventId = latest?._id || null;
}

async function pollEvents() {
    if (polling || !subscribers.size) return;
    polling = true;
    try {
        await initializeCursor();
        const query = lastEventId ? { _id: { $gt: lastEventId } } : {};
        const events = await DmTicketEvent.find(query).sort({ _id: 1 }).limit(250).lean();
        for (const event of events) {
            lastEventId = event._id;
            for (const subscriber of [...subscribers]) {
                try {
                    await subscriber(event);
                } catch (error) {
                    console.error('[dm-ticket-sse] Subscriber failed:', error?.message || error);
                }
            }
        }
    } catch (error) {
        console.error('[dm-ticket-sse] Event poll failed:', error?.message || error);
    } finally {
        polling = false;
    }
}

function ensurePolling() {
    if (pollTimer) return;
    pollTimer = setInterval(pollEvents, 850);
    pollTimer.unref?.();
}

function subscribe(handler) {
    subscribers.add(handler);
    ensurePolling();
    return () => {
        subscribers.delete(handler);
        if (!subscribers.size && pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    };
}

module.exports = { subscribe };
