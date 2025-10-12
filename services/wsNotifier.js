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

module.exports = {
    broadcastGuildUpdate
};
