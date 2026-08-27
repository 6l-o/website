const WebsiteConfig = require('../../models/websiteConfig');
const { getGuildRoles } = require('../lib/discordApi');

/* ── Theme presets ───────────────────────────────────── */

const THEME_PRESETS = {
    default:  { bgPrimary: '#0b0f17', bgSecondary: '#131a26', bgCard: '#1b2434', accent: '#574485', accentHover: '#68549b', textPrimary: '#f4f6fb', textSecondary: '#b1b8c7', success: '#43d17d', warning: '#ffb74d', danger: '#f44336' },
    midnight: { bgPrimary: '#0a0a1a', bgSecondary: '#12122a', bgCard: '#1a1a3e', accent: '#4f46e5', accentHover: '#6366f1', textPrimary: '#e8e8ff', textSecondary: '#9b9bc0', success: '#34d399', warning: '#fbbf24', danger: '#ef4444' },
    ocean:    { bgPrimary: '#0b1622', bgSecondary: '#0f2133', bgCard: '#163048', accent: '#0ea5e9', accentHover: '#38bdf8', textPrimary: '#f0f9ff', textSecondary: '#94a3b8', success: '#22c55e', warning: '#f59e0b', danger: '#ef4444' },
    sunset:   { bgPrimary: '#1a0f0f', bgSecondary: '#271616', bgCard: '#362020', accent: '#f97316', accentHover: '#fb923c', textPrimary: '#fff7ed', textSecondary: '#c4a882', success: '#4ade80', warning: '#facc15', danger: '#dc2626' },
    forest:   { bgPrimary: '#0a1510', bgSecondary: '#0f1f17', bgCard: '#162e21', accent: '#10b981', accentHover: '#34d399', textPrimary: '#ecfdf5', textSecondary: '#86c5a8', success: '#22c55e', warning: '#eab308', danger: '#f87171' },
    crimson:  { bgPrimary: '#120a0a', bgSecondary: '#1c1010', bgCard: '#2d1818', accent: '#dc2626', accentHover: '#ef4444', textPrimary: '#fef2f2', textSecondary: '#c4a0a0', success: '#22c55e', warning: '#f59e0b', danger: '#f43f5e' }
};

/* ── Validation helpers ──────────────────────────────── */

function clamp(value, min, max) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : min;
}

function sanitizeHexColor(value, fallback = '#574485') {
    if (!value || typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    return /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeString(value, maxLength, fallback = '') {
    if (!value || typeof value !== 'string') return fallback;
    return value.trim().slice(0, maxLength);
}

function sanitizeUrl(value) {
    if (!value || typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (trimmed.length > 2048) return '';
    try { new URL(trimmed); return trimmed; } catch { return ''; }
}

/* ── Get or create config ────────────────────────────── */

async function getWebsiteConfig(guildId) {
    let config = await WebsiteConfig.findOne({ guildId }).lean();
    if (!config) {
        config = await WebsiteConfig.create({ guildId });
        config = config.toObject();
    }
    return config;
}

/* ── Update general settings ─────────────────────────── */

async function updateGeneralSettings(guildId, payload, userId) {
    const update = {};

    if (payload.siteName !== undefined) update.siteName = sanitizeString(payload.siteName, 60);
    if (payload.logoUrl !== undefined)  update.logoUrl = sanitizeUrl(payload.logoUrl);
    if (payload.discordInvite !== undefined) update.discordInvite = sanitizeUrl(payload.discordInvite);
    if (payload.aboutText !== undefined) update.aboutText = sanitizeString(payload.aboutText, 2000);
    if (typeof payload.enabled === 'boolean') update.enabled = payload.enabled;

    if (userId) update.lastEditedBy = userId;

    const config = await WebsiteConfig.findOneAndUpdate(
        { guildId },
        { $set: update },
        { new: true, upsert: true, runValidators: true }
    ).lean();

    return config;
}

/* ── Update theme ────────────────────────────────────── */

async function updateTheme(guildId, payload, userId) {
    const themeUpdate = {};

    if (payload.preset && THEME_PRESETS[payload.preset]) {
        Object.assign(themeUpdate, { 'theme.preset': payload.preset, ...prefixKeys('theme', THEME_PRESETS[payload.preset]) });
    }

    const colorKeys = ['bgPrimary', 'bgSecondary', 'bgCard', 'accent', 'accentHover', 'textPrimary', 'textSecondary', 'success', 'warning', 'danger'];
    for (const key of colorKeys) {
        if (payload[key] !== undefined) themeUpdate[`theme.${key}`] = sanitizeHexColor(payload[key]);
    }

    if (payload.borderRadius !== undefined) themeUpdate['theme.borderRadius'] = sanitizeString(payload.borderRadius, 20, '12px');
    if (payload.fontFamily !== undefined) themeUpdate['theme.fontFamily'] = sanitizeString(payload.fontFamily, 120);
    if (payload.customCSS !== undefined) themeUpdate['theme.customCSS'] = sanitizeString(payload.customCSS, 5000);

    if (payload.preset === 'custom') themeUpdate['theme.preset'] = 'custom';

    const update = { ...themeUpdate };
    if (userId) update.lastEditedBy = userId;

    const config = await WebsiteConfig.findOneAndUpdate(
        { guildId },
        { $set: update },
        { new: true, upsert: true, runValidators: true }
    ).lean();

    return config;
}

function prefixKeys(prefix, obj) {
    const result = {};
    for (const [k, v] of Object.entries(obj)) result[`${prefix}.${k}`] = v;
    return result;
}

/* ── Update hero ─────────────────────────────────────── */

async function updateHero(guildId, payload, userId) {
    const update = {};
    if (payload.title !== undefined) update['hero.title'] = sanitizeString(payload.title, 120);
    if (payload.subtitle !== undefined) update['hero.subtitle'] = sanitizeString(payload.subtitle, 300);
    if (payload.backgroundUrl !== undefined) update['hero.backgroundUrl'] = sanitizeUrl(payload.backgroundUrl);
    if (payload.backgroundOverlay !== undefined) update['hero.backgroundOverlay'] = clamp(payload.backgroundOverlay, 0, 100);
    if (payload.ctaLabel !== undefined) update['hero.ctaLabel'] = sanitizeString(payload.ctaLabel, 40);
    if (payload.ctaUrl !== undefined) update['hero.ctaUrl'] = sanitizeUrl(payload.ctaUrl);
    if (typeof payload.showMemberCount === 'boolean') update['hero.showMemberCount'] = payload.showMemberCount;
    if (typeof payload.showOnlineCount === 'boolean') update['hero.showOnlineCount'] = payload.showOnlineCount;

    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Update sections visibility ──────────────────────── */

async function updateSections(guildId, payload, userId) {
    const update = {};
    const flags = ['showHero', 'showAbout', 'showStaff', 'showShowcase', 'showStats', 'showFooter', 'showApplyForm'];
    for (const flag of flags) {
        if (typeof payload[flag] === 'boolean') update[`sections.${flag}`] = payload[flag];
    }
    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Update access control ───────────────────────────── */

async function updateAccess(guildId, payload, userId) {
    const update = {};
    if (payload.mode && ['public', 'roles', 'private'].includes(payload.mode)) update['access.mode'] = payload.mode;
    if (Array.isArray(payload.allowedRoles)) update['access.allowedRoles'] = payload.allowedRoles.map(String).slice(0, 50);
    if (Array.isArray(payload.allowedUsers)) update['access.allowedUsers'] = payload.allowedUsers.map(String).slice(0, 100);
    if (typeof payload.requireAuth === 'boolean') update['access.requireAuth'] = payload.requireAuth;

    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Update footer ───────────────────────────────────── */

async function updateFooter(guildId, payload, userId) {
    const update = {};
    if (payload.text !== undefined) update['footer.text'] = sanitizeString(payload.text, 200);
    if (typeof payload.showPowered === 'boolean') update['footer.showPowered'] = payload.showPowered;
    if (Array.isArray(payload.links)) {
        update['footer.links'] = payload.links.slice(0, 10).map(link => ({
            label: sanitizeString(link.label, 40, 'Link'),
            url: sanitizeUrl(link.url) || '#',
            icon: sanitizeString(link.icon || '', 60),
            order: clamp(link.order || 0, 0, 20),
            newTab: link.newTab !== false
        }));
    }
    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Update SEO ──────────────────────────────────────── */

async function updateSeo(guildId, payload, userId) {
    const update = {};
    if (payload.pageTitle !== undefined) update['seo.pageTitle'] = sanitizeString(payload.pageTitle, 60);
    if (payload.metaDescription !== undefined) update['seo.metaDescription'] = sanitizeString(payload.metaDescription, 160);
    if (payload.faviconUrl !== undefined) update['seo.faviconUrl'] = sanitizeUrl(payload.faviconUrl);
    if (payload.ogImage !== undefined) update['seo.ogImage'] = sanitizeUrl(payload.ogImage);
    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Showcase items CRUD ─────────────────────────────── */

async function updateShowcaseItems(guildId, items, userId) {
    if (!Array.isArray(items)) throw new Error('Items must be an array');
    const sanitized = items.slice(0, 20).map((item, i) => ({
        title: sanitizeString(item.title, 80),
        description: sanitizeString(item.description, 300),
        imageUrl: sanitizeUrl(item.imageUrl),
        linkUrl: sanitizeUrl(item.linkUrl),
        order: clamp(item.order ?? i, 0, 50),
        active: item.active !== false
    }));

    const update = { showcaseItems: sanitized };
    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Staff cards CRUD ────────────────────────────────── */

async function updateStaffCards(guildId, cards, userId) {
    if (!Array.isArray(cards)) throw new Error('Cards must be an array');
    const sanitized = cards.slice(0, 30).map((card, i) => ({
        discordId: String(card.discordId || ''),
        label: sanitizeString(card.label, 60),
        roleTag: sanitizeString(card.roleTag, 40),
        order: clamp(card.order ?? i, 0, 50),
        active: card.active !== false
    }));

    const update = { staffCards: sanitized };
    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Nav links CRUD ──────────────────────────────────── */

async function updateNavLinks(guildId, links, userId) {
    if (!Array.isArray(links)) throw new Error('Links must be an array');
    const sanitized = links.slice(0, 10).map((link, i) => ({
        label: sanitizeString(link.label, 40, 'Link'),
        url: sanitizeUrl(link.url) || '#',
        icon: sanitizeString(link.icon || '', 60),
        order: clamp(link.order ?? i, 0, 20),
        newTab: link.newTab !== false
    }));

    const update = { navLinks: sanitized };
    if (userId) update.lastEditedBy = userId;

    return WebsiteConfig.findOneAndUpdate(
        { guildId }, { $set: update }, { new: true, upsert: true, runValidators: true }
    ).lean();
}

/* ── Publish / unpublish ─────────────────────────────── */

async function publishWebsite(guildId, userId) {
    return WebsiteConfig.findOneAndUpdate(
        { guildId },
        { $set: { enabled: true, publishedAt: new Date(), lastEditedBy: userId } },
        { new: true, upsert: true }
    ).lean();
}

async function unpublishWebsite(guildId, userId) {
    return WebsiteConfig.findOneAndUpdate(
        { guildId },
        { $set: { enabled: false, lastEditedBy: userId } },
        { new: true }
    ).lean();
}

/* ── Get guild roles for access picker ───────────────── */

async function getGuildRolesForPicker(guildId) {
    try {
        const roles = await getGuildRoles(guildId);
        if (!Array.isArray(roles)) return [];
        return roles
            .filter(r => r.id !== guildId) // exclude @everyone
            .map(r => ({ id: r.id, name: r.name, color: r.color ? `#${r.color.toString(16).padStart(6, '0')}` : null }))
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } catch { return []; }
}

/* ── Get public config (for the viewer) ──────────────── */

async function getPublicWebsiteConfig(guildId) {
    const config = await WebsiteConfig.findOne({ guildId }).lean();
    if (!config || !config.enabled) return null;
    // Strip internal fields
    const { lastEditedBy, __v, _id, ...publicConfig } = config;
    return publicConfig;
}

module.exports = {
    THEME_PRESETS,
    getWebsiteConfig,
    updateGeneralSettings,
    updateTheme,
    updateHero,
    updateSections,
    updateAccess,
    updateFooter,
    updateSeo,
    updateShowcaseItems,
    updateStaffCards,
    updateNavLinks,
    publishWebsite,
    unpublishWebsite,
    getGuildRolesForPicker,
    getPublicWebsiteConfig
};
