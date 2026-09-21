const SubsModel = require('../../models/userSub');
const TicketModel = require('../../models/ticket');
const { getAssignmentForGuild } = require('./botTokenService');
const { getGuild, getGuildWithToken, hasBotToken } = require('../lib/discordApi');
const { resolveTicketAccess } = require('./ticketAccessService');

const ADMINISTRATOR = BigInt(0x00000008);
const MANAGE_GUILD = BigInt(0x00000020);
const ACCESS_LIST_KEYS = [
    'admins',
    'adminIds',
    'managers',
    'managerIds',
    'owners',
    'ownerIds',
    'allowed',
    'allowedUsers',
    'allowedowners',
    'allowedOwners',
    'allowedowner',
    'allowedOwner',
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

function normalizeIdArray(values) {
    if (!Array.isArray(values)) return [];
    return values.map((value) => normalizeId(value)).filter(Boolean);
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
    const ownerId = normalizeId(entry.userId || entry.ownerId || entry.owner_id || entry.accountId || entry.owner);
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

    const result = {
        id: guildId,
        name: rawEntry?.guildName || rawEntry?.name || guildFallback?.name || guildId,
        icon: rawEntry?.guildIcon || guildFallback?.icon || null,
        botCode: code,
        botNumber: rawEntry?.botNumber || null,
        status: rawEntry?.status || 'active',
        plan: rawEntry?.plan || rawEntry?.subscription || rawEntry?.tier || 'ticketv2',
        expiresAt
    };
    // Internal authorization helpers still need the subscription owner fields,
    // but JSON responses must never serialize the raw entry (it can contain the
    // bot token and other worker-only subscription data).
    Object.defineProperty(result, 'raw', {
        value: rawEntry,
        enumerable: false,
        configurable: false,
        writable: false
    });
    return result;
}

async function resolveBotPresence(guildId) {
    const normalizedGuildId = normalizeId(guildId);
    if (!normalizedGuildId) {
        return { botInGuild: false, discordGuild: null };
    }

    const assignment = await getAssignmentForGuild(normalizedGuildId);
    const attempts = [];

    if (assignment?.token) {
        attempts.push(async () => getGuildWithToken(assignment.token, normalizedGuildId));
    }

    if (hasBotToken) {
        attempts.push(async () => getGuild(normalizedGuildId));
    }

    for (const attempt of attempts) {
        try {
            const discordGuild = await attempt();
            if (discordGuild) {
                return { botInGuild: true, discordGuild };
            }
        } catch (error) {
            // ignore and continue to next attempt
        }
    }

    if (assignment) {
        return { botInGuild: true, discordGuild: null };
    }

    return { botInGuild: false, discordGuild: null };
}

async function fetchTicketSettings(guildIds) {
    if (!guildIds.length) return new Map();
    const docs = await TicketModel.find({ guild_id: { $in: guildIds } }, { guild_id: 1, auth_dash: 1, owners_id: 1, manager_users_id: 1 }).lean();
    return new Map(docs.map((doc) => [normalizeId(doc.guild_id), doc]));
}

async function getTicketGuilds(user) {
    if (!user) return [];
    const manageableGuilds = buildGuildMap(user);

    const doc = await SubsModel.findOne({ data_key: 'vice_subs' }).lean();
    if (!doc || !doc.ticketv2 || typeof doc.ticketv2 !== 'object') {
        return [];
    }

    const userId = normalizeId(user.id);
    const results = [];

    const subscriptionEntries = Object.entries(doc.ticketv2);
    const guildIds = subscriptionEntries.map(([, entry]) => normalizeId(entry.guildId || entry.guild_id)).filter(Boolean);
    const ticketSettingsMap = await fetchTicketSettings(guildIds);

    for (const [code, entry] of subscriptionEntries) {
        const guildId = normalizeId(entry.guildId || entry.guild_id);
        if (!guildId) {
            continue;
        }

        const settings = ticketSettingsMap.get(guildId);
        const privilegedUsers = new Set([
            ...normalizeIdArray(settings?.auth_dash || []),
            ...normalizeIdArray(settings?.owners_id || []),
            ...normalizeIdArray(settings?.manager_users_id || [])
        ]);

        const hasDashboardPrivilege = privilegedUsers.has(userId);
        const subscriptionMember = entryAllowsUser(entry, userId);
        let dmManagementAccess = null;
        try {
            dmManagementAccess = await resolveTicketAccess(userId, guildId);
        } catch (_) {
            dmManagementAccess = null;
        }
        const hasDmManagementAccess = Boolean(dmManagementAccess?.any);

        if (!subscriptionMember && !hasDashboardPrivilege && !hasDmManagementAccess) {
            continue;
        }

        if (!manageableGuilds.has(guildId) && !hasDashboardPrivilege && !hasDmManagementAccess) {
            continue;
        }

        const guildDetails = buildTicketGuildEntry(code, entry, manageableGuilds.get(guildId));
        if (!guildDetails) continue;
        guildDetails.canConfigureTickets = Boolean(manageableGuilds.has(guildId) || hasDashboardPrivilege);
        guildDetails.canManageDmTickets = hasDmManagementAccess;

        try {
            const presence = await resolveBotPresence(guildId);
            guildDetails.botInGuild = presence.botInGuild;
            if (presence.discordGuild) {
                if (!guildDetails.name || guildDetails.name === guildId) {
                    guildDetails.name = presence.discordGuild.name || guildDetails.name;
                }
                if (presence.discordGuild.icon) {
                    guildDetails.icon = presence.discordGuild.icon;
                }
            }
        } catch (error) {
            guildDetails.botInGuild = false;
        }

        results.push(guildDetails);
    }

    results.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
    return results;
}

async function assertTicketGuildAccess(user, guildId) {
    const normalizedGuildId = normalizeId(guildId);
    if (!user || !normalizedGuildId) {
        return null;
    }
    const guilds = await getTicketGuilds(user);
    const guild = guilds.find((entry) => entry.id === normalizedGuildId);
    if (!guild || guild.botInGuild === false || guild.canConfigureTickets === false) {
        return null;
    }
    return guild;
}

module.exports = {
    getTicketGuilds,
    assertTicketGuildAccess
};
