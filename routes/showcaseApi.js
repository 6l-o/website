const express = require('express');
const { getWebsiteGuilds, assertWebsiteGuildAccess } = require('../services/showcaseSubscriptionService');
const {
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
} = require('../services/showcaseSettingsService');

const router = express.Router();

/* ── middleware: ensure user has access to the guild ──── */

async function ensureShowcaseAccess(req, res, next) {
    const guildId = req.params.guildId;
    if (!guildId) return res.status(400).json({ error: 'Missing guildId' });

    try {
        const access = await assertWebsiteGuildAccess(req.user, guildId);
        if (!access) return res.status(403).json({ error: 'No access to this guild website' });
        req.showcaseAccess = access;
        next();
    } catch (err) {
        console.error('[showcase-api] Access check failed:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
}

/* ─────────────────────────────────────────────────────── *
 *  GET /api/website/guilds — list guilds with website sub
 * ─────────────────────────────────────────────────────── */
router.get('/guilds', async (req, res) => {
    try {
        const guilds = await getWebsiteGuilds(req.user);
        res.json({ guilds });
    } catch (err) {
        console.error('[showcase-api] Failed to list guilds:', err);
        res.status(500).json({ error: 'Failed to load website guilds' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  GET /api/website/:guildId/config — full config
 * ─────────────────────────────────────────────────────── */
router.get('/:guildId/config', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await getWebsiteConfig(req.params.guildId);
        res.json({ config });
    } catch (err) {
        console.error('[showcase-api] Failed to load config:', err);
        res.status(500).json({ error: 'Failed to load website config' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  GET /api/website/:guildId/roles — guild roles for picker
 * ─────────────────────────────────────────────────────── */
router.get('/:guildId/roles', ensureShowcaseAccess, async (req, res) => {
    try {
        const roles = await getGuildRolesForPicker(req.params.guildId);
        res.json({ roles });
    } catch (err) {
        res.status(500).json({ error: 'Failed to load roles' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  GET /api/website/presets — available theme presets
 * ─────────────────────────────────────────────────────── */
router.get('/presets', (req, res) => {
    res.json({ presets: THEME_PRESETS });
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/general
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/general', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateGeneralSettings(req.params.guildId, req.body, req.user?.id);
        res.json({ config });
    } catch (err) {
        console.error('[showcase-api] Update general failed:', err);
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/theme
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/theme', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateTheme(req.params.guildId, req.body, req.user?.id);
        res.json({ config });
    } catch (err) {
        console.error('[showcase-api] Update theme failed:', err);
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/hero
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/hero', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateHero(req.params.guildId, req.body, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/sections
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/sections', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateSections(req.params.guildId, req.body, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/access
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/access', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateAccess(req.params.guildId, req.body, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/footer
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/footer', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateFooter(req.params.guildId, req.body, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/seo
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/seo', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateSeo(req.params.guildId, req.body, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/showcase-items
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/showcase-items', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateShowcaseItems(req.params.guildId, req.body.items, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/staff-cards
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/staff-cards', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateStaffCards(req.params.guildId, req.body.cards, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUT /api/website/:guildId/nav-links
 * ─────────────────────────────────────────────────────── */
router.put('/:guildId/nav-links', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await updateNavLinks(req.params.guildId, req.body.links, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Update failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  POST /api/website/:guildId/publish
 * ─────────────────────────────────────────────────────── */
router.post('/:guildId/publish', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await publishWebsite(req.params.guildId, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Publish failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  POST /api/website/:guildId/unpublish
 * ─────────────────────────────────────────────────────── */
router.post('/:guildId/unpublish', ensureShowcaseAccess, async (req, res) => {
    try {
        const config = await unpublishWebsite(req.params.guildId, req.user?.id);
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: err.message || 'Unpublish failed' });
    }
});

/* ─────────────────────────────────────────────────────── *
 *  PUBLIC: GET /api/website/public/:guildId — viewer data
 * ─────────────────────────────────────────────────────── */
router.get('/public/:guildId', async (req, res) => {
    try {
        const config = await getPublicWebsiteConfig(req.params.guildId);
        if (!config) return res.status(404).json({ error: 'Website not found or not published' });
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: 'Failed to load website' });
    }
});

module.exports = router;
