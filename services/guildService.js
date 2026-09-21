const SystemModel = require('../../models/system');
const { getGuild, hasBotToken } = require('../lib/discordApi');
const { getSystemAssignmentForGuild } = require('./botTokenService');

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

function selectJoinedGuilds(user) {
    if (!user || !Array.isArray(user.guilds)) return [];
    return user.guilds.filter((guild) => guild?.id);
}

async function getAccessibleGuilds(user) {
    if (!user) return [];

    // Full-access users can be intentionally granted dashboard access without
    // Discord's Manage Guild permission. They must still belong to the guild.
    const joinedGuilds = selectJoinedGuilds(user);
    if (!joinedGuilds.length) return [];

    const guildIds = joinedGuilds.map((guild) => guild.id);

    const configs = await SystemModel.find({ guildId: { $in: guildIds } })
        .select({ guildId: 1, prefix: 1, status: 1, protections: 1, guildOwner: 1 })
        .lean();

    const configMap = new Map(configs.map((config) => [config.guildId, config]));
    const results = [];

    for (const userGuild of joinedGuilds) {
        const guildId = String(userGuild.id);
        const config = configMap.get(guildId) || null;
        const botAssignment = await getSystemAssignmentForGuild(guildId);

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
    return selectJoinedGuilds(user).some((guild) => guild.id === guildId);
}

async function assertGuildAccess(user, guildId) {
    const config = await SystemModel.findOne({ guildId }).lean();
    if (!config) return null;

    const botAssignment = await getSystemAssignmentForGuild(guildId);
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

    const joinedGuilds = selectJoinedGuilds(user);
    const userGuild = joinedGuilds.find((guild) => guild.id === guildId) || null;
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
