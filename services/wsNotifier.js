const guildSyncSocket = require('../wsSyncClient');

function broadcastGuildUpdate(guildId, type, updatedData = {}) {
    if (!guildId || !type) {
        return false;
    }

    const payload = {
        source: 'website',
        guildId,
        type,
        updatedData
    };

    try {
        guildSyncSocket.send(payload);
        return true;
    } catch (error) {
        console.error('[wsNotifier] Failed to broadcast update:', error?.message || error);
        return false;
    }
}

// Application forms and their published panels must stay in lockstep. Send
// one complete snapshot so the worker never applies a form update without the
// panel state it belongs to (or vice versa) after a reconnect.
function broadcastApplicationState(guildId, applicationForms = [], applicationPanels = []) {
    return broadcastGuildUpdate(guildId, 'applicationState', {
        applicationForms: Array.isArray(applicationForms) ? applicationForms : [],
        applicationPanels: Array.isArray(applicationPanels) ? applicationPanels : []
    });
}

module.exports = {
    broadcastGuildUpdate,
    broadcastApplicationState
};
