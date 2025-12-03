const SubsModel = require('../../models/userSub');

const ADMINISTRATOR = BigInt(0x00000008);
const MANAGE_GUILD = BigInt(0x00000020);
const ACCESS_LIST_KEYS = [
    'admins',
    'adminIds',
    'managers',
    'managerIds',
    'allowed',
    'allowedUsers',
    'users',
    'members',
    'team',
    'staff',
    'sharedWith'
];

function normalizeId(value) {
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') return value.trim();
    if (value && typeof value === 'object' && value.id) return normalizeId(value.id);
    return null;
}

function hasManagementRights(guild) {
    if (!guild) return false;
    if (guild.owner) return true;
    if (!guild.permissions) return false;

    try {
        const permissions = BigInt(guild.permissions);
        if ((permissions & ADMINISTRATOR) === ADMINISTRATOR) return true;
        if ((permissions & MANAGE_GUILD) === MANAGE_GUILD) return true;
    } catch (error) {
        return false;
    }

    return false;
}

function buildGuildMap(user) {
    const map = new Map();
    if (!user || !Array.isArray(user.guilds)) return map;

    user.guilds.forEach((guild) => {
        if (!guild || !hasManagementRights(guild)) return;
        const guildId = normalizeId(guild.id);
        if (!guildId) return;
        map.set(guildId, {
            id: guildId,
            name: guild.name || guildId,
            icon: guild.icon || null,
            owner: Boolean(guild.owner)
        });
    });

    return map;
}

function extractAccessIds(entry) {
    const ids = new Set();
    ACCESS_LIST_KEYS.forEach((key) => {
        const raw = entry?.[key];
        if (!raw) return;
        if (Array.isArray(raw)) {
            raw.map((value) => normalizeId(value)).filter(Boolean).forEach((value) => ids.add(value));
            return;
        }
        const normalized = normalizeId(raw);
        if (normalized) {
            ids.add(normalized);
        }
    });
    return ids;
}

function entryAllowsUser(entry, userId) {
    if (!entry || !userId) return false;
    const ownerId = normalizeId(entry.userId || entry.ownerId || entry.accountId);
    if (ownerId && ownerId === userId) {
        return true;
    }
    const helperIds = extractAccessIds(entry);
    return helperIds.has(userId);
}

function parseExpiry(value) {
    if (!value) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value.toISOString();
    }
    const timestamp = Number(value);
    if (Number.isFinite(timestamp) && timestamp > 0) {
        const date = new Date(timestamp);
        return Number.isNaN(date.getTime()) ? null : date.toISOString();
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function buildTicketGuildEntry(code, rawEntry, guildFallback) {
    const guildId = normalizeId(rawEntry?.guildId || rawEntry?.guild_id);
    if (!guildId) return null;

    const expiresAt = parseExpiry(rawEntry?.expiresAt || rawEntry?.expireAt || rawEntry?.expires_at || rawEntry?.expiry);

    return {
        id: guildId,
        name: rawEntry?.guildName || rawEntry?.name || guildFallback?.name || guildId,
        icon: rawEntry?.guildIcon || guildFallback?.icon || null,
        botCode: code,
        botNumber: rawEntry?.botNumber || null,
        status: rawEntry?.status || 'active',
        plan: rawEntry?.plan || rawEntry?.subscription || rawEntry?.tier || 'ticketv2',
        expiresAt,
        raw: rawEntry
    };
}

async function getTicketGuilds(user) {
    if (!user) return [];
    const manageableGuilds = buildGuildMap(user);
    if (!manageableGuilds.size) return [];

    const doc = await SubsModel.findOne({ data_key: 'vice_subs' }).lean();
    if (!doc || !doc.ticketv2 || typeof doc.ticketv2 !== 'object') {
        return [];
    }

    const userId = normalizeId(user.id);
    const results = [];

    Object.entries(doc.ticketv2).forEach(([code, entry]) => {
        if (!entryAllowsUser(entry, userId)) {
            return;
        }
        const guildId = normalizeId(entry.guildId || entry.guild_id);
        if (!guildId || !manageableGuilds.has(guildId)) {
            return;
        }
        const guildDetails = buildTicketGuildEntry(code, entry, manageableGuilds.get(guildId));
        if (!guildDetails) return;
        results.push(guildDetails);
    });

    results.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
    return results;
}

async function assertTicketGuildAccess(user, guildId) {
    const normalizedGuildId = normalizeId(guildId);
    if (!user || !normalizedGuildId) {
        return null;
    }
    const guilds = await getTicketGuilds(user);
    return guilds.find((guild) => guild.id === normalizedGuildId) || null;
}

module.exports = {
    getTicketGuilds,
    assertTicketGuildAccess
};
