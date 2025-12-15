const SystemModel = require('../../models/system');
const { getGuild, hasBotToken } = require('../lib/discordApi');
const { getAssignmentsMap, getAssignmentForGuild } = require('./botTokenService');

const ADMINISTRATOR = BigInt(0x00000008);
const MANAGE_GUILD = BigInt(0x00000020);
const ALLOWED_WEB_MODES = new Set(['none', 'owneradmin', 'admins']);

function normalizeId(value) {
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') return value.trim();
    if (value && typeof value === 'object' && value.id) return normalizeId(value.id);
    return null;
}

function normalizeAllowedEnterWeb(value) {
    if (!value) return 'none';
    const normalized = String(value).toLowerCase();
    return ALLOWED_WEB_MODES.has(normalized) ? normalized : 'none';
}

function toIdSet(values) {
    if (!Array.isArray(values)) return new Set();
    const set = new Set();
    values.forEach((entry) => {
        const normalized = normalizeId(entry);
        if (normalized) {
            set.add(normalized);
        }
    });
    return set;
}

function hasGuildManagementRights(guild) {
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

function buildAccessState(user, userGuild, config) {
    const protections = config?.protections || {};
    const allowedMode = normalizeAllowedEnterWeb(protections.allowedEnterWeb);

    const allows = toIdSet(protections.allows);
    const adminList = toIdSet(protections.admisnin);

    const userId = normalizeId(user?.id);
    const ownerIdFromConfig = normalizeId(config?.guildOwner?.id || config?.guildOwner);

    const isOwnerViaGuild = Boolean(userGuild?.owner);
    const isOwnerViaConfig = Boolean(userId && ownerIdFromConfig && ownerIdFromConfig === userId);
    const isOwner = isOwnerViaGuild || isOwnerViaConfig;

    const hasFullAccess = Boolean(userId && allows.has(userId)) || isOwner;
    const hasAdminListAccess = Boolean(userId && adminList.has(userId));
    const isAdministrator = hasAdministratorPermission(userGuild);

    let canAccessDashboard = hasFullAccess;

    if (allowedMode === 'admins') {
        canAccessDashboard = hasFullAccess || hasAdminListAccess || isAdministrator;
    }

    return {
        mode: allowedMode,
        isOwner,
        hasFullAccess,
        hasAdminListAccess,
        isAdministrator,
        canAccessDashboard
    };
}

function selectUserGuilds(user) {
    if (!user || !Array.isArray(user.guilds)) return [];
    return user.guilds.filter(hasGuildManagementRights);
}

async function getAccessibleGuilds(user) {
    if (!user) return [];

    const managedGuilds = selectUserGuilds(user);
    if (!managedGuilds.length) return [];

    const guildIds = managedGuilds.map((guild) => guild.id);

    const configs = await SystemModel.find({ guildId: { $in: guildIds } })
        .select({ guildId: 1, prefix: 1, status: 1, protections: 1, guildOwner: 1 })
        .lean();

    const configMap = new Map(configs.map((config) => [config.guildId, config]));
    const botAssignments = await getAssignmentsMap();
    const results = [];

    for (const userGuild of managedGuilds) {
    const guildId = String(userGuild.id);
    const config = configMap.get(guildId) || null;
    const botAssignment = botAssignments.get(guildId) || null;

        if (!botAssignment) {
            continue;
        }

        if (config) {
            const accessState = buildAccessState(user, userGuild, config);
            if (!accessState.canAccessDashboard) {
                continue;
            }
        } else {
            const fallbackOwner = Boolean(userGuild.owner);
            const fallbackManager = hasGuildManagementRights(userGuild);
            if (!fallbackOwner && !fallbackManager) {
                continue;
            }
        }

        let discordGuild = null;
        let botInGuild = Boolean(botAssignment);

        if (botInGuild && hasBotToken) {
            try {
                discordGuild = await getGuild(userGuild.id);
                botInGuild = Boolean(discordGuild);
            } catch (error) {
                discordGuild = null;
                botInGuild = false;
            }
        }

        results.push({
            id: guildId,
            name: (discordGuild?.name || userGuild.name || userGuild.id || '').trim() || userGuild.id,
            icon: discordGuild?.icon || userGuild.icon || null,
            owner: Boolean(userGuild.owner),
            botInGuild,
            prefix: config?.prefix || '-',
            statusMessage: config?.status?.message || 'Vice Store'
        });
    }

    results.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
    return results;
}

function userHasAccessToGuild(user, guildId) {
    if (!user || !guildId) return false;
    return selectUserGuilds(user).some((guild) => guild.id === guildId);
}

async function assertGuildAccess(user, guildId) {
    const config = await SystemModel.findOne({ guildId }).lean();
    if (!config) return null;

    const botAssignment = await getAssignmentForGuild(guildId);
    if (!botAssignment) {
        return null;
    }

    let botInGuild = Boolean(botAssignment);
    if (botInGuild && hasBotToken) {
        try {
            const discordGuild = await getGuild(guildId);
            botInGuild = Boolean(discordGuild);
        } catch (error) {
            botInGuild = false;
        }
    }

    if (!botInGuild) {
        return null;
    }

    const hasGuildRights = userHasAccessToGuild(user, guildId);

    if (!hasGuildRights) {
        return null;
    }

    const managedGuilds = selectUserGuilds(user);
    const userGuild = managedGuilds.find((guild) => guild.id === guildId) || null;
    const accessState = buildAccessState(user, userGuild, config);

    if (!accessState.canAccessDashboard) {
        return null;
    }

    return {
        ...config,
        __access: accessState,
        __botAssignment: botAssignment
    };
}

module.exports = {
    getAccessibleGuilds,
    assertGuildAccess,
    userHasAccessToGuild
};
