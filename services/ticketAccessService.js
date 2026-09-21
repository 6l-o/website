const DmTicketCollection = require('../models/dmTicketCollection');
const TicketModel = require('../../models/ticket');
const { getDmTicketAssignmentForGuild } = require('./botTokenService');
const {
    getGuildWithToken,
    getGuildMemberWithToken,
    getGuildRolesWithToken
} = require('../lib/discordApi');

const ADMINISTRATOR = 0x8n;
const CACHE_TTL_MS = 15_000;
const accessCache = new Map();

const SUPPORT_PERMISSIONS = Object.freeze([
    'ticket.view.assigned',
    'ticket.claim',
    'ticket.reply',
    'ticket.close',
    'ticket.transcript',
    'analytics.view'
]);

const MANAGER_PERMISSIONS = Object.freeze([
    ...SUPPORT_PERMISSIONS,
    'ticket.view.all',
    'ticket.transfer',
    'analytics.view'
]);

const ADMIN_PERMISSIONS = Object.freeze([
    ...MANAGER_PERMISSIONS,
    'rbac.manage'
]);

function normalizeId(value) {
    return value == null ? null : String(value).trim() || null;
}

function normalizeIds(values) {
    return Array.from(new Set((Array.isArray(values) ? values : [])
        .map(normalizeId)
        .filter(Boolean)));
}

function hasAnyRole(memberRoleIds, requiredRoleIds) {
    if (!requiredRoleIds.length) return false;
    return requiredRoleIds.some((roleId) => memberRoleIds.has(roleId));
}

function calculateAdministrator(member, guild, roles) {
    if (!member || !guild) return false;
    if (normalizeId(guild.owner_id) === normalizeId(member.user?.id)) return true;

    const assigned = new Set([normalizeId(guild.id), ...normalizeIds(member.roles)]);
    let permissions = 0n;
    for (const role of roles || []) {
        if (!assigned.has(normalizeId(role?.id))) continue;
        try {
            permissions |= BigInt(role.permissions || '0');
        } catch (_) {
            // Ignore a malformed Discord permission value instead of granting access.
        }
    }
    return (permissions & ADMINISTRATOR) === ADMINISTRATOR;
}

function collectionAccess(collection, memberRoles, isAdmin) {
    const collectionId = String(collection._id);
    if (isAdmin) {
        return {
            collectionId,
            collectionName: collection.name,
            scope: 'admin',
            permissions: [...ADMIN_PERMISSIONS]
        };
    }

    const managerRoles = normalizeIds(collection.manager_role_ids);
    if (hasAnyRole(memberRoles, managerRoles)) {
        return {
            collectionId,
            collectionName: collection.name,
            scope: 'manager',
            permissions: [...MANAGER_PERMISSIONS]
        };
    }

    const supportRoles = normalizeIds(collection.support_role_ids);
    if (hasAnyRole(memberRoles, supportRoles)) {
        return {
            collectionId,
            collectionName: collection.name,
            scope: 'support',
            permissions: [...SUPPORT_PERMISSIONS]
        };
    }

    return null;
}

function hasTicketOwnerGrant(settings, assignment, userId) {
    const normalizedUserId = normalizeId(userId);
    if (!normalizedUserId) return false;
    const grantedUsers = new Set([
        normalizeId(assignment?.userId),
        ...normalizeIds(settings?.auth_dash),
        ...normalizeIds(settings?.owners_id),
        ...normalizeIds(settings?.manager_users_id)
    ].filter(Boolean));
    return grantedUsers.has(normalizedUserId);
}

function buildEmptyAccess(guildId, userId, reason = 'forbidden') {
    return {
        guildId: normalizeId(guildId),
        userId: normalizeId(userId),
        isGuildAdmin: false,
        isTicketOwner: false,
        canConfigure: false,
        permissions: [],
        collections: [],
        any: false,
        reason
    };
}

async function resolveTicketAccess(userId, guildId, { force = false } = {}) {
    const normalizedUserId = normalizeId(userId);
    const normalizedGuildId = normalizeId(guildId);
    if (!normalizedUserId || !normalizedGuildId) return buildEmptyAccess(guildId, userId);

    const key = `${normalizedGuildId}:${normalizedUserId}`;
    const cached = accessCache.get(key);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.value;

    const assignment = await getDmTicketAssignmentForGuild(normalizedGuildId);
    if (!assignment?.token) {
        const value = buildEmptyAccess(normalizedGuildId, normalizedUserId, 'ticket_bot_unavailable');
        accessCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
        return value;
    }

    const [guild, member, roles, collections, ticketSettings] = await Promise.all([
        getGuildWithToken(assignment.token, normalizedGuildId),
        getGuildMemberWithToken(assignment.token, normalizedGuildId, normalizedUserId),
        getGuildRolesWithToken(assignment.token, normalizedGuildId),
        DmTicketCollection.find({ guild_id: normalizedGuildId, archived: { $ne: true } }).lean(),
        TicketModel.findOne(
            { guild_id: normalizedGuildId },
            { auth_dash: 1, owners_id: 1, manager_users_id: 1 }
        ).lean()
    ]);

    if (!guild || !member) {
        const value = buildEmptyAccess(normalizedGuildId, normalizedUserId, 'not_a_guild_member');
        accessCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
        return value;
    }

    const isGuildAdmin = calculateAdministrator(member, guild, roles);
    const isTicketOwner = isGuildAdmin || hasTicketOwnerGrant(ticketSettings, assignment, normalizedUserId);
    const memberRoles = new Set(normalizeIds(member.roles));
    const scoped = collections
        .map((collection) => collectionAccess(collection, memberRoles, isTicketOwner))
        .filter(Boolean);
    const permissions = isTicketOwner
        ? [...ADMIN_PERMISSIONS]
        : Array.from(new Set(scoped.flatMap((entry) => entry.permissions)));
    const value = {
        guildId: normalizedGuildId,
        userId: normalizedUserId,
        guild: { id: normalizedGuildId, name: guild.name || normalizedGuildId, icon: guild.icon || null },
        member: {
            id: normalizedUserId,
            displayName: member.nick || member.user?.global_name || member.user?.username || normalizedUserId,
            avatar: member.user?.avatar || null,
            roleIds: [...memberRoles]
        },
        isGuildAdmin,
        isTicketOwner,
        canConfigure: isTicketOwner,
        permissions,
        collections: scoped,
        any: isTicketOwner || scoped.length > 0,
        reason: isTicketOwner || scoped.length ? null : 'no_collection_role'
    };
    accessCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
}

function hasPermission(access, permission, collectionId = null) {
    if (!access?.any) return false;
    if (access.isTicketOwner || access.isGuildAdmin) return true;
    if (!collectionId) return access.permissions.includes(permission);
    const scoped = access.collections.find((entry) => entry.collectionId === String(collectionId));
    return Boolean(scoped?.permissions?.includes(permission));
}

function getCollectionScope(access, collectionId) {
    if (access?.isTicketOwner || access?.isGuildAdmin) return 'admin';
    return access?.collections?.find((entry) => entry.collectionId === String(collectionId))?.scope || null;
}

function invalidateTicketAccess(guildId, userId = null) {
    const normalizedGuildId = normalizeId(guildId);
    const normalizedUserId = normalizeId(userId);
    for (const key of accessCache.keys()) {
        if (!key.startsWith(`${normalizedGuildId}:`)) continue;
        if (normalizedUserId && key !== `${normalizedGuildId}:${normalizedUserId}`) continue;
        accessCache.delete(key);
    }
}

module.exports = {
    SUPPORT_PERMISSIONS,
    MANAGER_PERMISSIONS,
    ADMIN_PERMISSIONS,
    resolveTicketAccess,
    hasPermission,
    getCollectionScope,
    invalidateTicketAccess,
    calculateAdministrator,
    collectionAccess,
    hasTicketOwnerGrant
};
