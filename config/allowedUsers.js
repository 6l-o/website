const path = require('path');
const SystemModel = require(path.join(__dirname, '..', '..', 'models', 'system'));
const TicketModel = require(path.join(__dirname, '..', '..', 'models', 'ticket'));

const ADMINISTRATOR = BigInt(0x00000008);
const ALLOWED_WEB_MODES = new Set(['none', 'owneradmin', 'admins']);

const FALLBACK_IDS = (() => {
    const defaults = new Set([
        '281802393446776833',
        '356785699334258698'
    ]);

    const envValue = process.env.SYSTEM_DASHBOARD_ALLOWED;
    if (envValue) {
        envValue.split(/[\s,]+/).filter(Boolean).forEach((id) => defaults.add(id.trim()));
    }

    try {
        const rootConfig = require(path.join(__dirname, '..', '..', 'data', 'config.json'));
        const mainDev = Array.isArray(rootConfig.main_dev) ? rootConfig.main_dev : [];
        mainDev.map(String).forEach((id) => defaults.add(id));
    } catch (error) {
        // optional config
    }

    return Array.from(defaults);
})();

const CACHE_TTL_MS = Number(process.env.ALLOWED_USERS_CACHE_MS) || 5 * 60 * 1000;

let cache = {
    ids: [...FALLBACK_IDS],
    fetchedAt: 0
};

function normalizeId(id) {
    if (typeof id === 'number') return String(id);
    if (typeof id === 'string') return id.trim();
    return null;
}

function normalizeIdArray(values) {
    if (!Array.isArray(values)) return [];
    return values.map((value) => normalizeId(value)).filter(Boolean);
}

function normalizeAllowedEnterWeb(value) {
    if (!value) return 'none';
    const normalized = String(value).toLowerCase();
    return ALLOWED_WEB_MODES.has(normalized) ? normalized : 'none';
}

function hasAdministratorPermission(guild) {
    if (!guild) return false;
    if (guild.owner) return true;
    if (!guild.permissions) return false;

    try {
        const permissions = BigInt(guild.permissions);
        return (permissions & ADMINISTRATOR) === ADMINISTRATOR;
    } catch (error) {
        return false;
    }
}

async function fetchAllowedFromDatabase() {
    const [systemDocs, ticketDocs] = await Promise.all([
        SystemModel.find({}, { guildOwner: 1, protections: 1 }).lean().exec(),
        TicketModel.find({}, { auth_dash: 1, owners_id: 1, manager_users_id: 1 }).lean().exec()
    ]);

    const collected = new Set(FALLBACK_IDS);

    for (const doc of systemDocs) {
        if (doc?.guildOwner?.id) {
            const normalized = normalizeId(doc.guildOwner.id);
            if (normalized) collected.add(normalized);
        }
        const protections = doc?.protections || {};
        const allows = protections.allows;
        if (Array.isArray(allows)) {
            allows.forEach((rawId) => {
                const normalized = normalizeId(rawId);
                if (normalized) collected.add(normalized);
            });
        }

        const allowedEnter = normalizeAllowedEnterWeb(protections.allowedEnterWeb);
        if (allowedEnter === 'admins') {
            const adminList = protections.admisnin;
            if (Array.isArray(adminList)) {
                adminList.forEach((rawId) => {
                    const normalized = normalizeId(rawId);
                    if (normalized) collected.add(normalized);
                });
            }
        }
    }

    for (const ticket of ticketDocs) {
        normalizeIdArray(ticket?.auth_dash).forEach((id) => collected.add(id));
        normalizeIdArray(ticket?.owners_id).forEach((id) => collected.add(id));
        normalizeIdArray(ticket?.manager_users_id).forEach((id) => collected.add(id));
    }

    return Array.from(collected);
}

async function getAllowedUserIds({ forceRefresh = false } = {}) {
    const now = Date.now();
    const age = now - cache.fetchedAt;

    if (!forceRefresh && cache.ids.length && age < CACHE_TTL_MS) {
        return cache.ids;
    }

    try {
        const ids = await fetchAllowedFromDatabase();
        cache = {
            ids,
            fetchedAt: now
        };
    } catch (error) {
        console.error('[system-website] Failed to refresh allowed users:', error.message);
        if (!cache.ids.length) {
            cache.ids = [...FALLBACK_IDS];
        }
    }

    return cache.ids;
}

async function isUserAllowed(userOrProfile) {
    let userId = null;
    let guilds = [];

    if (typeof userOrProfile === 'string' || typeof userOrProfile === 'number') {
        userId = userOrProfile;
    } else if (userOrProfile && typeof userOrProfile === 'object') {
        userId = userOrProfile.id || userOrProfile.user?.id || null;
        guilds = Array.isArray(userOrProfile.guilds) ? userOrProfile.guilds : [];
    }

    const normalized = normalizeId(userId);
    if (!normalized) return false;

    const ids = await getAllowedUserIds();
    if (ids.includes(normalized)) {
        return true;
    }

    if (!guilds.length) {
        return false;
    }

    const guildIds = guilds.map((guild) => guild.id);
    const docs = await SystemModel.find(
        { guildId: { $in: guildIds } },
        { guildId: 1, protections: 1 }
    ).lean().exec();

    const configByGuild = new Map(docs.map((doc) => [doc.guildId, doc]));

    for (const guild of guilds) {
        const config = configByGuild.get(guild.id);
        const protections = config?.protections || {};
        const allowedEnter = normalizeAllowedEnterWeb(protections.allowedEnterWeb);

        const allows = Array.isArray(protections.allows)
            ? protections.allows.map((value) => normalizeId(value)).filter(Boolean)
            : [];
        if (allows.includes(normalized)) {
            return true;
        }

        if (guild.owner) {
            return true;
        }

        if (allowedEnter === 'admins') {
            const adminList = Array.isArray(protections.admisnin)
                ? protections.admisnin.map((value) => normalizeId(value)).filter(Boolean)
                : [];

            if (adminList.includes(normalized)) {
                return true;
            }

            if (hasAdministratorPermission(guild)) {
                return true;
            }
        }
    }

    return false;
}

function invalidateAllowedUsersCache() {
    cache.fetchedAt = 0;
}

module.exports = {
    getAllowedUserIds,
    isUserAllowed,
    invalidateAllowedUsersCache
};
