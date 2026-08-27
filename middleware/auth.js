const path = require('path');
const SubsModel = require(path.join(__dirname, '..', '..', 'models', 'userSub'));

function ensureAuthenticated(req, res, next) {
    if (req.isAuthenticated && req.isAuthenticated()) {
        return next();
    }

    const wantsJson = req.accepts(['html', 'json']) === 'json' || req.xhr || req.originalUrl.startsWith('/api');

    if (wantsJson) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    return res.redirect('/auth/discord');
}

/* ── helper: check if discordId is the subscription owner for a guild ── */
async function isSubscriptionOwner(discordId, guildId) {
    if (!discordId || !guildId) return false;
    try {
        const doc = await SubsModel.findOne({ data_key: 'vice_subs' }).lean();
        if (!doc) return false;
        for (const cat of ['website', 'system', 'ticketv2']) {
            const catData = doc[cat];
            if (!catData || typeof catData !== 'object') continue;
            for (const entry of Object.values(catData)) {
                const entryGuildId = String(entry?.guildId || entry?.guild_id || '');
                if (entryGuildId !== String(guildId)) continue;
                const ownerId = String(entry?.userId || entry?.ownerId || entry?.owner_id || entry?.owner || '');
                if (ownerId === String(discordId)) return true;
            }
        }
    } catch (err) {
        console.error('[auth] isSubscriptionOwner check failed:', err);
    }
    return false;
}

/**
 * Showcase: require user to be approved in the guild-specific SQLite DB.
 * Super-admins, guild owners, subscription owners, and public-mode bypass.
 * Must be used AFTER ensureAuthenticated (req.user is guaranteed).
 */
function requireShowcaseApproved(req, res, next) {
    const guildId = req.params.guildId;
    if (!guildId) return res.redirect('/dashboard');

    const superAdminIds = (process.env.ADMIN_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
    const discordId = req.user?.id || req.user?.discordId;

    // Super-admins bypass
    if (discordId && superAdminIds.includes(discordId)) return next();

    // Discord guild owners bypass
    const isDiscordOwner = (req.user?.guilds || []).some(g => String(g.id) === String(guildId) && g.owner === true);
    if (isDiscordOwner) return next();

    // Async checks: subscription owner + ScUser approval
    (async () => {
        try {
            // Subscription owner bypass (userId / ownerId in vice_subs)
            if (await isSubscriptionOwner(discordId, guildId)) return next();

            const { ScUser } = require('../models/showcase');
            const { guildContext } = require('../models/showcase/database');

            // Check ScUser approval — dashboard/admin/profile always require it
            guildContext.run(guildId, async () => {
                try {
                    const user = await ScUser.findOne({ guildId, discordId });
                    if (user && (user.status === 'approved' || user.isAdmin)) {
                        return next();
                    }
                    return res.redirect(`/showcase/${guildId}?pending=1`);
                } catch (err) {
                    console.error('[auth] requireShowcaseApproved query error:', err);
                    return res.redirect(`/showcase/${guildId}?pending=1`);
                }
            });
        } catch (err) {
            console.error('[auth] requireShowcaseApproved error:', err);
            return res.redirect(`/showcase/${guildId}?pending=1`);
        }
    })();
}

module.exports = {
    ensureAuthenticated,
    requireShowcaseApproved,
    isSubscriptionOwner
};
