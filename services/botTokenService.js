const SubsModel = require('../../models/userSub');

const CACHE_TTL = 60 * 1000;
let cachedMap = null;
let cachedAt = 0;
let cachedDoc = null;

function buildAssignmentResponse(match) {
    if (!match) return null;
    return {
        token: match.token,
        clientId: match.entry?.clientId ? String(match.entry.clientId) : null,
        userId: match.entry?.userId ? String(match.entry.userId) : null,
        botNumber: match.entry?.botNumber ? String(match.entry.botNumber) : null,
        botCode: match.code ? String(match.code) : null,
        raw: match.entry
    };
}

function collectAssignmentsForSource(source) {
    if (!source || typeof source !== 'object') return [];
    const collected = [];
    Object.entries(source).forEach(([code, entry]) => {
        if (!entry || typeof entry !== 'object') return;
        const guildId = entry.guildId ? String(entry.guildId).trim() : null;
        const token = entry.token ? String(entry.token).trim() : null;
        if (!guildId || !token) return;
        collected.push({ guildId, token, code, entry });
    });
    return collected;
}

function findAssignmentInSource(source, guildId) {
    if (!guildId) return null;
    const normalizedId = String(guildId);
    return collectAssignmentsForSource(source).find((entry) => entry.guildId === normalizedId) || null;
}

function collectAssignments(doc) {
    if (!doc || typeof doc !== 'object') return [];
    // Prefer system over ticket bots for dashboard control plane
    const sources = [doc.system, doc.ticketv2, doc.ticket];
    const collected = [];
    sources.forEach((source) => {
        collectAssignmentsForSource(source).forEach((item) => collected.push(item));
    });
    return collected;
}

function buildAssignmentMap(doc) {
    const map = new Map();
    const assignments = collectAssignments(doc);

    // Prefer system > ticketv2 > ticket for each guild
    assignments.forEach(({ guildId, token, code, entry }) => {
        if (map.has(guildId)) return;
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

    cachedDoc = await SubsModel.findOne({ data_key: 'vice_subs' }).lean();
    cachedMap = buildAssignmentMap(cachedDoc);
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

async function getSystemAssignmentForGuild(guildId) {
    if (!guildId) return null;
    await loadAssignments(false);
    const match = findAssignmentInSource(cachedDoc?.system, guildId);
    return buildAssignmentResponse(match);
}

async function getTicketAssignmentForGuild(guildId) {
    if (!guildId) return null;
    await loadAssignments(false);

    // Prefer ticket bots over system for sending ticket collections
    const match = findAssignmentInSource(cachedDoc?.ticketv2, guildId)
        || findAssignmentInSource(cachedDoc?.ticket, guildId)
        || findAssignmentInSource(cachedDoc?.system, guildId);

    return buildAssignmentResponse(match);
}

async function getDmTicketAssignmentForGuild(guildId) {
    if (!guildId) return null;
    await loadAssignments(false);

    // Standalone DM tickets are handled by ticketv2-worker. Never publish a
    // DM panel with the System bot because that process does not own this
    // interaction/state machine.
    const match = findAssignmentInSource(cachedDoc?.ticketv2, guildId);
    return buildAssignmentResponse(match);
}

module.exports = {
    getAssignmentsMap,
    getAssignmentForGuild,
    getSystemAssignmentForGuild,
    getTicketAssignmentForGuild,
    getDmTicketAssignmentForGuild,
    refreshAssignments
};
