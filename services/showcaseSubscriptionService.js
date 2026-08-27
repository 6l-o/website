const path = require('path');
const fs = require('fs');
const SubsModel = require('../../models/userSub');
const WebsiteConfig = require('../../models/websiteConfig');
const { getGuild, getGuildWithToken, hasBotToken } = require('../lib/discordApi');
const { getAssignmentForGuild } = require('./botTokenService');

const ADMINISTRATOR = BigInt(0x00000008);
const MANAGE_GUILD  = BigInt(0x00000020);

/* ── helpers ─────────────────────────────────────────── */

function normalizeId(value) {
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') return value.trim();
    if (value && typeof value === 'object' && value.id) return normalizeId(value.id);
    return null;
}

function normalizeIdArray(values) {
    if (!Array.isArray(values)) return [];
    return values.map(normalizeId).filter(Boolean);
}

function hasManagementRights(guild) {
    if (!guild) return false;
    if (guild.owner) return true;
    if (!guild.permissions) return false;
    try {
        const p = BigInt(guild.permissions);
        return (p & ADMINISTRATOR) === ADMINISTRATOR || (p & MANAGE_GUILD) === MANAGE_GUILD;
    } catch { return false; }
}

function buildGuildMap(user) {
    const map = new Map();
    if (!user?.guilds) return map;
    for (const g of user.guilds) {
        if (!hasManagementRights(g)) continue;
        const id = normalizeId(g.id);
        if (id) map.set(id, { id, name: g.name || id, icon: g.icon || null, owner: Boolean(g.owner) });
    }
    return map;
}

const ACCESS_LIST_KEYS = [
    'admins', 'adminIds', 'managers', 'managerIds', 'owners', 'ownerIds',
    'allowed', 'allowedUsers', 'allowedowners', 'allowedOwners', 'users',
    'members', 'team', 'staff', 'sharedWith'
];

function entryAllowsUser(entry, userId) {
    if (!entry || !userId) return false;
    const ownerId = normalizeId(entry.userId || entry.ownerId || entry.owner_id || entry.accountId || entry.owner);
    if (ownerId === userId) return true;
    for (const key of ACCESS_LIST_KEYS) {
        const raw = entry?.[key];
        if (!raw) continue;
        if (Array.isArray(raw)) { if (raw.map(normalizeId).filter(Boolean).includes(userId)) return true; }
        else if (normalizeId(raw) === userId) return true;
    }
    return false;
}

function parseExpiry(value) {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
    const ts = Number(value);
    if (Number.isFinite(ts) && ts > 0) { const d = new Date(ts); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
    const p = new Date(value);
    return Number.isNaN(p.getTime()) ? null : p.toISOString();
}

/* ── resolve bot presence ────────────────────────────── */

async function resolveBotPresence(guildId) {
    const id = normalizeId(guildId);
    if (!id) return { botInGuild: false, discordGuild: null };
    const assignment = await getAssignmentForGuild(id);
    const attempts = [];
    if (assignment?.token) attempts.push(() => getGuildWithToken(assignment.token, id));
    if (hasBotToken) attempts.push(() => getGuild(id));
    for (const attempt of attempts) {
        try { const g = await attempt(); if (g) return { botInGuild: true, discordGuild: g }; } catch {}
    }
    return assignment ? { botInGuild: true, discordGuild: null } : { botInGuild: false, discordGuild: null };
}

/* ── main: get guilds with website subscription for the user ── */

async function _getGuildsForSubs(user, subCategories) {
    if (!user) return [];
    const manageableGuilds = buildGuildMap(user);
    const userId = normalizeId(user.id);

    const doc = await SubsModel.findOne({ data_key: 'vice_subs' }).lean();
    if (!doc) return [];

    const guildEntries = new Map();

    for (const cat of subCategories) {
        const catData = doc[cat];
        if (!catData || typeof catData !== 'object') continue;
        for (const [code, entry] of Object.entries(catData)) {
            const guildId = normalizeId(entry?.guildId || entry?.guild_id);
            if (!guildId) continue;
            if (!entryAllowsUser(entry, userId) && !manageableGuilds.has(guildId)) continue;
            const subOwnerId = normalizeId(entry?.userId || entry?.ownerId || entry?.owner_id || entry?.owner);
            const isSubOwner = subOwnerId === userId;
            if (!guildEntries.has(guildId)) {
                guildEntries.set(guildId, { code, entry, source: cat, isSubOwner });
            }
        }
    }

    const results = [];
    for (const [guildId, { code, entry, source, isSubOwner }] of guildEntries) {
        const fallback = manageableGuilds.get(guildId);
        const expiresAt = parseExpiry(entry?.expiresAt || entry?.expireAt || entry?.expires_at);

        const result = {
            id: guildId,
            name: entry?.guildName || entry?.name || fallback?.name || guildId,
            icon: entry?.guildIcon || fallback?.icon || null,
            botCode: code,
            source,
            status: entry?.status || 'active',
            plan: entry?.plan || entry?.subscription || source,
            expiresAt,
            botInGuild: false,
            websiteEnabled: false,
            isSubOwner: Boolean(isSubOwner)
        };

        try {
            const presence = await resolveBotPresence(guildId);
            result.botInGuild = presence.botInGuild;
            if (presence.discordGuild) {
                if (!result.name || result.name === guildId) result.name = presence.discordGuild.name || result.name;
                if (presence.discordGuild.icon) result.icon = presence.discordGuild.icon;
            }
        } catch { result.botInGuild = false; }

        const config = await WebsiteConfig.findOne({ guildId }, { enabled: 1 }).lean();
        result.websiteEnabled = Boolean(config?.enabled);

        results.push(result);
    }

    results.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
    return results;
}

// Website Builder — scans system, ticketv2, website subs
async function getWebsiteGuilds(user) {
    return _getGuildsForSubs(user, ['system', 'ticketv2', 'website']);
}

// Showcase — only website subs
async function getShowcaseGuilds(user) {
    return _getGuildsForSubs(user, ['website']);
}

async function assertWebsiteGuildAccess(user, guildId) {
    const id = normalizeId(guildId);
    if (!user || !id) return null;
    // Check website subs first (showcase), then broader subs (builder)
    const showcaseGuilds = await getShowcaseGuilds(user);
    let match = showcaseGuilds.find(g => g.id === id) || null;
    if (!match) {
        const allGuilds = await getWebsiteGuilds(user);
        match = allGuilds.find(g => g.id === id) || null;
    }
    return match;
}

/**
 * Scan the db folder for guilds with accessMode='all' in system_settings.
 * These guilds are publicly accessible without a subscription.
 * Returns an array of guild objects (id, name, icon, botInGuild, source, accessMode).
 */
async function getPublicShowcaseGuilds() {
    const ScSystemSettings = require('../models/showcase/ScSystemSettings');
    const dbRoot = path.join(__dirname, '..', 'db');
    const results = [];

    if (!fs.existsSync(dbRoot)) return results;

    let dirs;
    try {
        dirs = fs.readdirSync(dbRoot, { withFileTypes: true })
            .filter(d => d.isDirectory())
            .map(d => d.name);
    } catch {
        return results;
    }

    for (const guildId of dirs) {
        const dbPath = path.join(dbRoot, guildId, 'showcase.db');
        if (!fs.existsSync(dbPath)) continue;

        try {
            const accessMode = await ScSystemSettings.getForGuild(guildId, 'accessMode', null);
            if (accessMode !== 'all') continue;

            const siteName = await ScSystemSettings.getForGuild(guildId, 'siteName', null);
            const presence = await resolveBotPresence(guildId);

            results.push({
                id: guildId,
                name: presence.discordGuild?.name || siteName || guildId,
                icon: presence.discordGuild?.icon || null,
                botInGuild: presence.botInGuild,
                source: 'public',
                accessMode: 'all',
                isSubOwner: false
            });
        } catch {
            // Skip guilds that fail to read
        }
    }

    return results;
}

module.exports = {
    getWebsiteGuilds,
    getShowcaseGuilds,
    getPublicShowcaseGuilds,
    assertWebsiteGuildAccess
};
