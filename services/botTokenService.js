const SubsModel = require('../../models/userSub');

const CACHE_TTL = 60 * 1000;
let cachedMap = null;
let cachedAt = 0;

function buildAssignmentMap(doc) {
    const map = new Map();
    if (!doc || !doc.system || typeof doc.system !== 'object') {
        return map;
    }

    Object.entries(doc.system).forEach(([code, entry]) => {
        if (!entry || typeof entry !== 'object') return;
        const guildId = entry.guildId ? String(entry.guildId).trim() : null;
        const token = entry.token ? String(entry.token).trim() : null;
        if (!guildId || !token) return;

        map.set(guildId, {
            token,
            clientId: entry.clientId ? String(entry.clientId) : null,
            userId: entry.userId ? String(entry.userId) : null,
            botNumber: entry.botNumber ? String(entry.botNumber) : null,
            botCode: code ? String(code) : null,
            raw: entry
        });
    });

    return map;
}

async function loadAssignments(force = false) {
    if (!force && cachedMap && Date.now() - cachedAt < CACHE_TTL) {
        return cachedMap;
    }

    const doc = await SubsModel.findOne({ data_key: 'vice_subs' }).lean();
    cachedMap = buildAssignmentMap(doc);
    cachedAt = Date.now();
    return cachedMap;
}

async function getAssignmentsMap() {
    return loadAssignments(false);
}

async function getAssignmentForGuild(guildId) {
    if (!guildId) return null;
    const map = await getAssignmentsMap();
    return map.get(String(guildId)) || null;
}

async function refreshAssignments() {
    return loadAssignments(true);
}

module.exports = {
    getAssignmentsMap,
    getAssignmentForGuild,
    refreshAssignments
};
