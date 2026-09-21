const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env'), override: false });
dotenv.config();

const express = require('express');
const session = require('express-session');
const passport = require('passport');
const DiscordStrategy = require('passport-discord').Strategy;
const mongoose = require('mongoose');

const TicketModel = require('../models/ticket');
const TicketsDataModel = require('../models/ticketsData');
const { ensureAuthenticated, requireShowcaseApproved } = require('./middleware/auth');
const {
    securityHeaders,
    originCheck,
    authLimiter,
    checkoutLimiter,
    webhookLimiter,
    apiLimiter
} = require('./middleware/security');
const { isUserAllowed } = require('./config/allowedUsers');
const apiRouter = require('./routes/api');
const ticketManagementApiRouter = require('./routes/ticketManagementApi');
const showcaseApiRouter = require('./routes/showcaseApi');
const showcaseGuildApiRouter = require('./routes/showcaseGuildApi');
const { router: subscriptionApiRouter, handlePayPalWebhook, startPayPalInvoiceMonitor } = require('./routes/subscriptionApi');
const { assertTicketGuildAccess } = require('./services/ticketSubscriptionService');
const { resolveTicketAccess } = require('./services/ticketAccessService');
const { getGuildMember, getChannelMessage } = require('./lib/discordApi');
const { getLogFilePath, getLogMetadata } = require('./services/logLookupService');

const configPath = path.join(__dirname, '..', 'data', 'config.json');
const fallbackConfig = fs.existsSync(configPath) ? require(configPath) : {};

const mongoUri = process.env.MONGO_URL || fallbackConfig.mongo_url;
const sessionSecret = String(process.env.SESSION_SECRET || '').trim();
const discordClientId = process.env.DISCORD_CLIENT_ID || fallbackConfig.discord_client_id;
const discordClientSecret = process.env.DISCORD_CLIENT_SECRET || fallbackConfig.discord_client_secret;
const discordCallbackUrl = process.env.DISCORD_CALLBACK_URL || fallbackConfig.discord_callback_url || 'http://localhost:4100/auth/discord/callback';
const botClientId = process.env.DISCORD_BOT_CLIENT_ID || process.env.DISCORD_CLIENT_ID || fallbackConfig.discord_client_id;
const discordGuildId = process.env.DISCORD_GUILD_ID || fallbackConfig.discord_guild_id;
const discordBotToken = process.env.DISCORD_BOT_TOKEN || fallbackConfig.discord_bot_token;
const botInvitePermissions = process.env.DISCORD_BOT_PERMISSIONS || fallbackConfig.bot_permissions || '8';
const botInviteScopes = process.env.DISCORD_BOT_SCOPES || fallbackConfig.bot_scopes || 'bot applications.commands';
const ERROR_PAGES = {
    403: path.join(__dirname, 'public', 'errors', '403.html'),
    404: path.join(__dirname, 'public', 'errors', '404.html')
};

if (!mongoUri) {
    console.error('[system-website] Missing MongoDB connection string. Set MONGO_URL or provide mongo_url in data/config.json');
    process.exit(1);
}
if (sessionSecret.length < 32) {
    console.error('[system-website] SESSION_SECRET must be set to a random value of at least 32 characters. Refusing to start with an insecure session secret.');
    process.exit(1);
}

if (!discordClientId || !discordClientSecret) {
    console.error('[system-website] Discord OAuth credentials are missing. Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET.');
    process.exit(1);
}

if (!discordGuildId || !discordBotToken) {
    console.warn('[system-website] DISCORD_GUILD_ID and DISCORD_BOT_TOKEN are required for automatic Discord joins.');
}

async function addUserToDiscordGuild(userId, accessToken) {
    if (!discordGuildId || !discordBotToken || !userId || !accessToken) {
        return false;
    }

    try {
        const response = await fetch(
            `https://discord.com/api/v10/guilds/${encodeURIComponent(discordGuildId)}/members/${encodeURIComponent(userId)}`,
            {
                method: 'PUT',
                headers: {
                    Authorization: `Bot ${discordBotToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ access_token: accessToken })
            }
        );

        if (response.ok) return true;

        console.error(`[system-website] Discord guild join failed (${response.status}): ${await response.text()}`);
    } catch (error) {
        console.error('[system-website] Discord guild join request failed:', error.message);
    }

    return false;
}

mongoose.set('strictQuery', false);
if (mongoose.connection.readyState === 0) {
    mongoose.connect(mongoUri).catch((err) => {
        console.error('[system-website] Failed to connect to MongoDB:', err.message);
        process.exit(1);
    });
}

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

passport.use(new DiscordStrategy({
    clientID: discordClientId,
    clientSecret: discordClientSecret,
    callbackURL: discordCallbackUrl,
    scope: ['identify', 'guilds', 'email', 'guilds.join']
}, async (accessToken, refreshToken, profile, done) => {
    try {
        const allowed = await isUserAllowed(profile);
        if (!allowed) {
            return done(null, false, { message: 'Unauthorized user' });
        }

        // Add the member silently after OAuth consent. The OAuth token is used
        // only for this request and is never stored in the user or session data.
        if (!await addUserToDiscordGuild(profile.id, accessToken)) {
            console.warn(`[system-website] Could not automatically add Discord user ${profile.id} to the configured guild.`);
        }

        const guilds = Array.isArray(profile.guilds)
            ? profile.guilds.map((guild) => ({
                id: guild.id,
                name: guild.name,
                icon: guild.icon,
                owner: guild.owner,
                permissions: guild.permissions
            }))
            : [];

        const user = {
            id: profile.id,
            username: profile.username,
            discriminator: profile.discriminator,
            globalName: profile.global_name,
            avatar: profile.avatar,
            // email is stored temporarily for payment but never sent to the client
            _email: profile.email || '',
            guilds
        };

        return done(null, user);
    } catch (error) {
        console.error('[system-website] Failed to authorize user:', error);
        return done(error);
    }
}));

function normalizeId(value) {
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed.length ? trimmed : null;
    }
    if (typeof value === 'number' || typeof value === 'bigint') {
        return value.toString();
    }
    if (value && typeof value === 'object' && value.id) {
        return normalizeId(value.id);
    }
    return null;
}

function normalizeIdArray(values) {
    if (!Array.isArray(values)) {
        return [];
    }
    return values
        .map((value) => normalizeId(value))
        .filter(Boolean);
}

function mergeIdSets(...lists) {
    const merged = new Set();
    lists.forEach((list) => {
        if (!list) return;
        if (Array.isArray(list)) {
            normalizeIdArray(list).forEach((value) => merged.add(value));
            return;
        }
        if (list instanceof Set) {
            list.forEach((value) => {
                const normalized = normalizeId(value);
                if (normalized) {
                    merged.add(normalized);
                }
            });
            return;
        }
        const normalized = normalizeId(list);
        if (normalized) {
            merged.add(normalized);
        }
    });
    return merged;
}

function hasSetIntersection(setA, setB) {
    if (!setA?.size || !setB?.size) {
        return false;
    }
    for (const value of setA) {
        if (setB.has(value)) {
            return true;
        }
    }
    return false;
}

function findCollectionById(collections, collectionId) {
    const targetId = normalizeId(collectionId);
    if (!targetId || !Array.isArray(collections)) {
        return null;
    }
    return collections.find((collection) => normalizeId(collection?.id) === targetId) || null;
}

function collectCollectionRoleIds(collection, optionId) {
    if (!collection) {
        return [];
    }
    const collected = new Set(normalizeIdArray(collection?.manager_roles_id));
    const normalizedOptionId = normalizeId(optionId);
    if (normalizedOptionId && Array.isArray(collection?.options)) {
        const option = collection.options.find((entry) => normalizeId(entry?.id) === normalizedOptionId);
        if (option) {
            normalizeIdArray(option.roles).forEach((value) => collected.add(value));
            normalizeIdArray(option.manager_roles_id).forEach((value) => collected.add(value));
        }
    }
    return Array.from(collected);
}

function deriveCollectionContext(ticketData, metadata) {
    return {
        menuCollectionId: normalizeId(ticketData?.menu_collection_id) || normalizeId(metadata?.menuCollection?.id),
        menuOptionId: normalizeId(ticketData?.menu_option_id) || normalizeId(metadata?.menuOption?.id),
        buttonCollectionId: normalizeId(ticketData?.button_collection_id) || normalizeId(metadata?.buttonCollection?.id),
        buttonOptionId: normalizeId(ticketData?.button_option_id) || normalizeId(metadata?.buttonOption?.id)
    };
}

function buildManagerRoleTargets(settings, collectionContext) {
    if (!settings) {
        return new Set();
    }
    const baseRoles = normalizeIdArray(settings.manager_roles_id);
    const menuRoles = collectCollectionRoleIds(
        findCollectionById(settings.menu_collections, collectionContext?.menuCollectionId),
        collectionContext?.menuOptionId
    );
    const buttonRoles = collectCollectionRoleIds(
        findCollectionById(settings.button_collections, collectionContext?.buttonCollectionId),
        collectionContext?.buttonOptionId
    );
    return mergeIdSets(baseRoles, menuRoles, buttonRoles);
}

async function fetchMemberRoles(guildId, userId) {
    if (!guildId || !userId) {
        return new Set();
    }
    try {
        const member = await getGuildMember(guildId, userId);
        const roleIds = normalizeIdArray(member?.roles || []);
        return new Set(roleIds);
    } catch (error) {
        return new Set();
    }
}

function sendErrorPage(res, statusCode, fallbackMessage = 'An error occurred') {
    const filePath = ERROR_PAGES[statusCode];
    const message = fallbackMessage || `Error ${statusCode}`;
    if (!filePath || !fs.existsSync(filePath)) {
        return res.status(statusCode).send(message);
    }
    return res.status(statusCode).sendFile(filePath, (err) => {
        if (err && !res.headersSent) {
            res.status(statusCode).send(message);
        }
    });
}

async function canUserAccessLog(user, metadata) {
    const userId = normalizeId(user?.id);
    if (!userId) {
        return false;
    }

    const ticketOwnerId = normalizeId(metadata?.ticketUserId || metadata?.userId || metadata?.user_id);
    if (ticketOwnerId && ticketOwnerId === userId) {
        return true;
    }

    const guildId = normalizeId(metadata?.guildId || metadata?.guild_id);
    if (!guildId) {
        return false;
    }

    const channelId = normalizeId(metadata?.channelId || metadata?.channel_id);
    const ticketDataPromise = channelId
        ? TicketsDataModel.findOne({ guild_id: guildId, channel_id: channelId }).lean()
        : Promise.resolve(null);

    const [guildAccess, settings, ticketData] = await Promise.all([
        assertTicketGuildAccess(user, guildId),
        TicketModel.findOne({ guild_id: guildId }).lean(),
        ticketDataPromise
    ]);

    if (guildAccess) {
        return true;
    }

    if (settings) {
        const collectionContext = deriveCollectionContext(ticketData, metadata);
        const privilegedUsers = mergeIdSets(
            settings.manager_users_id,
            settings.owners_id,
            settings.auth_dash
        );
        if (privilegedUsers.has(userId)) {
            return true;
        }

        const managerRoleTargets = buildManagerRoleTargets(settings, collectionContext);
        const supportRoleTargets = mergeIdSets(settings?.support_id || []);
        const roleTargets = mergeIdSets(managerRoleTargets, supportRoleTargets);

        if (roleTargets.size) {
            const memberRoles = await fetchMemberRoles(guildId, userId);
            if (hasSetIntersection(memberRoles, roleTargets)) {
                return true;
            }
        }
    }

    return false;
}

function coerceDate(value) {
    if (!value) return null;
    const parsed = value instanceof Date ? value : new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function buildMetadataFromTicketData(ticketData) {
    if (!ticketData) return null;
    return {
        guildId: ticketData.guild_id || null,
        channelId: ticketData.channel_id || null,
        ticketUserId: ticketData.user_id || null,
        logChannelId: ticketData.log_channel_id || null,
        logMessageId: ticketData.log_message_id || null,
        menuCollection: {
            id: ticketData.menu_collection_id || null,
            name: ticketData.menu_collection_name || null
        },
        menuOption: {
            id: ticketData.menu_option_id || null,
            label: ticketData.menu_option_label || null
        },
        buttonCollection: {
            id: ticketData.button_collection_id || null,
            name: ticketData.button_collection_name || null
        },
        buttonOption: {
            id: ticketData.button_option_id || null,
            label: ticketData.button_option_label || null
        }
    };
}

async function fetchLogHtmlFromDiscord({ channelId, messageId }) {
    if (!channelId || !messageId) return null;

    const message = await getChannelMessage(channelId, messageId);
    if (!message?.attachments || !Array.isArray(message.attachments)) {
        return null;
    }

    const htmlAttachment = message.attachments.find((attachment) => {
        const fileName = String(attachment?.filename || attachment?.name || '').toLowerCase();
        const contentType = String(attachment?.content_type || attachment?.contentType || '').toLowerCase();
        return fileName.endsWith('.html') || contentType.includes('text/html');
    });

    if (!htmlAttachment?.url) {
        return null;
    }

    const response = await fetch(htmlAttachment.url).catch(() => null);
    if (!response?.ok) {
        return null;
    }

    const htmlContent = await response.text().catch(() => null);
    if (!htmlContent || typeof htmlContent !== 'string') {
        return null;
    }

    return htmlContent;
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

/* ── Security headers for every response ── */
app.use(securityHeaders);

/* ── CSRF-like origin check on mutating requests ── */
app.use(originCheck({
    skipPaths: ['/api/subscriptions/webhook/paypal', '/auth'] // webhooks + OAuth callbacks
}));

app.use(session({
    secret: sessionSecret,
    name: '__vice_sid',        // non-default cookie name — harder to fingerprint
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
    }
}));

app.use(passport.initialize());
app.use(passport.session());
// Keep PayPal's raw payload intact for server-side signature verification.
app.post('/api/subscriptions/webhook/paypal', webhookLimiter, express.raw({ type: 'application/json', limit: '100kb' }), handlePayPalWebhook);
app.use(express.json({ limit: '100kb' }));  // prevent oversized JSON bodies

function getSafePostLoginPath(value) {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) {
        return '/dashboard';
    }

    try {
        const parsed = new URL(value, 'http://localhost');
        if (parsed.origin !== 'http://localhost' || parsed.pathname.startsWith('/auth/')) {
            return '/dashboard';
        }
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch (_) {
        return '/dashboard';
    }
}

app.get('/auth/discord', authLimiter, (req, res, next) => {
    req.session.oauthReturnPath = getSafePostLoginPath(req.query.returnTo);

    if (req.query.popup === '1') {
        req.session.oauthPopup = true;
    } else {
        delete req.session.oauthPopup;
    }
    next();
}, passport.authenticate('discord'));

function renderAuthPopupResponse(res, { success, title, message }) {
    const payload = JSON.stringify({ type: success ? 'vice-auth-success' : 'vice-auth-failure' });
    res.set('Content-Type', 'text/html');
    res.send(`<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>${success ? 'Authentication successful' : 'Authentication failed'}</title>
<style>
  body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0b0f17;color:#fff;font-family:Inter,system-ui,sans-serif;}
  .box{text-align:center;padding:2rem;}
  .spinner{width:32px;height:32px;margin:0 auto 1rem;border-radius:50%;border:3px solid rgba(255,255,255,0.18);border-top-color:${success ? '#4c8bfd' : '#ff6b6b'};animation:spin 0.8s linear infinite;}
  @keyframes spin{to{transform:rotate(360deg);}}
  h1{font-size:1.1rem;margin:0 0 0.35rem;}
  p{font-size:0.9rem;color:rgba(255,255,255,0.6);margin:0;}
</style></head>
<body>
  <div class="box">
    <div class="spinner"></div>
    <h1>${title}</h1>
    <p>${message}</p>
  </div>
  <script>
    (function() {
      try {
        if (window.opener) {
          window.opener.postMessage(${payload}, window.location.origin);
        }
      } catch (e) {}
      setTimeout(function() { window.close(); }, 900);
    })();
  </script>
</body></html>`);
}

app.get('/auth/discord/callback', (req, res, next) => {
    const isPopup = Boolean(req.session.oauthPopup);
    const returnPath = getSafePostLoginPath(req.session.oauthReturnPath);
    delete req.session.oauthPopup;
    delete req.session.oauthReturnPath;

    passport.authenticate('discord', (err, user) => {
        if (err || !user) {
            if (isPopup) {
                return renderAuthPopupResponse(res, {
                    success: false,
                    title: 'Authentication failed',
                    message: 'Closing this window...'
                });
            }
            return res.redirect('/auth/unauthorized');
        }

        req.logIn(user, (loginErr) => {
            if (loginErr) {
                if (isPopup) {
                    return renderAuthPopupResponse(res, {
                        success: false,
                        title: 'Authentication failed',
                        message: 'Closing this window...'
                    });
                }
                return next(loginErr);
            }

            if (isPopup) {
                return renderAuthPopupResponse(res, {
                    success: true,
                    title: 'Authentication successful!',
                    message: 'Closing...'
                });
            }

            return res.redirect(returnPath);
        });
    })(req, res, next);
});

app.get('/auth/unauthorized', (req, res) => sendErrorPage(res, 403, 'Unauthorized'));

app.post('/logout', ensureAuthenticated, (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        req.session.destroy(() => {
            res.clearCookie('__vice_sid');
            res.status(200).json({ success: true });
        });
    });
});

app.use('/static', express.static(path.join(__dirname, 'public')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/showcase', express.static(path.join(__dirname, 'public', 'showcase')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/store', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'store.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.get(['/dashboard/guild', '/dashboard/guild/:guildId'], (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'guild.html'));
});

app.get(['/dashboard/tickets', '/dashboard/tickets/:guildId'], (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'ticket.html'));
});

app.get('/dashboard/ticketmanagement/:guildId', async (req, res, next) => {
    // Let the page load for signed-out visitors so global.js can show the shared
    // Discord popup login instead of the auth middleware redirecting away first.
    // Data APIs remain protected, and signed-in visitors still receive the access check.
    if (!(req.isAuthenticated && req.isAuthenticated())) {
        return res.sendFile(path.join(__dirname, 'public', 'ticket-management.html'));
    }
    try {
        const access = await resolveTicketAccess(req.user?.id, req.params.guildId, { force: true });
        if (!access.any) return sendErrorPage(res, 403, 'You do not have access to DM ticket management for this server.');
        return res.sendFile(path.join(__dirname, 'public', 'ticket-management.html'));
    } catch (error) {
        return next(error);
    }
});

app.get(['/dashboard/website', '/dashboard/website/:guildId'], (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'website-builder.html'));
});

/* ── Guild Showcase Pages ── */
app.get('/showcase/:guildId', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'sc-index.html'));
});
app.get('/showcase/:guildId/dashboard', ensureAuthenticated, requireShowcaseApproved, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'sc-dashboard.html'));
});
app.get('/showcase/:guildId/profile', ensureAuthenticated, requireShowcaseApproved, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'sc-profile.html'));
});
app.get('/showcase/:guildId/admin', ensureAuthenticated, requireShowcaseApproved, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'sc-admin.html'));
});
app.get('/showcase/:guildId/customize', ensureAuthenticated, requireShowcaseApproved, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'sc-customize.html'));
});
app.get('/showcase/:guildId/rules', ensureAuthenticated, requireShowcaseApproved, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'sc-rules.html'));
});

app.get('/site/:guildId', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'showcase', 'site-viewer.html'));
});

/* Public website data endpoint — no auth required for site visitors */
app.get('/api/website/public/:guildId', async (req, res) => {
    try {
        const { getPublicWebsiteConfig } = require('./services/showcaseSettingsService');
        const config = await getPublicWebsiteConfig(req.params.guildId);
        if (!config) return res.status(404).json({ error: 'Website not found or not published' });
        res.json({ config });
    } catch (err) {
        res.status(500).json({ error: 'Failed to load website' });
    }
});

/* Subscription router — public routes (/pricing, /stock) have no auth;
   protected routes (/checkout, /renew, /order, /me) guard themselves with ensureAuthenticated */
app.use('/api/subscriptions', apiLimiter, subscriptionApiRouter);
startPayPalInvoiceMonitor();

app.use('/api', apiLimiter, ensureAuthenticated, ticketManagementApiRouter);
app.use('/api', apiLimiter, ensureAuthenticated, apiRouter);
app.use('/api/website', apiLimiter, ensureAuthenticated, showcaseApiRouter);

// ── Public Showcase API (no auth — landing page data) ──
(function mountPublicShowcaseApi() {
    const { ScUser, ScRole, ScShowcase, ScApplicationTemplate, ScSystemSettings, ScDepartmentPoints } = require('./models/showcase');
    const { guildContext } = require('./models/showcase/database');

    function avatarUrl(user) {
        if (!user) return 'https://cdn.discordapp.com/embed/avatars/0.png';
        if (user.avatar && !user.avatar.startsWith('http')) {
            const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
            return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.${ext}?size=256`;
        }
        if (user.avatar && user.avatar.startsWith('http')) return user.avatar;
        try { return `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(user.discordId) >> 22n) % 6}.png`; }
        catch { return 'https://cdn.discordapp.com/embed/avatars/0.png'; }
    }

    // GET /me (public) — returns authenticated: false when not logged in
    app.get('/api/showcase/:guildId/me', (req, res) => {
        if (!req.isAuthenticated || !req.isAuthenticated()) {
            return res.json({ authenticated: false });
        }
        const discordId = req.user?.id || req.user?.discordId;
        const guildId = req.params.guildId;
        guildContext.run(guildId, async () => {
            try {
                let user = await ScUser.findOne({ guildId, discordId });

                // Auto-create a ScUser record when accessMode='all' (public showcase)
                // so the visitor appears in the admin dashboard user list
                if (!user) {
                    const accessMode = await ScSystemSettings.getForGuild(guildId, 'accessMode', 'all');
                    if (accessMode === 'all') {
                        try {
                            const superAdminIds = (process.env.ADMIN_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
                            const isSa = discordId && superAdminIds.includes(discordId);
                            const isDiscordOwner = (req.user?.guilds || []).some(g => String(g.id) === String(guildId) && g.owner === true);
                            const { isSubscriptionOwner } = require('./middleware/auth');
                            const isSubOwner = await isSubscriptionOwner(discordId, guildId);
                            const autoApprove = isSa || isDiscordOwner || isSubOwner;
                            user = await ScUser.create({
                                guildId,
                                discordId,
                                username: req.user.global_name || req.user.globalName || req.user.username || 'Unknown',
                                globalName: req.user.global_name || req.user.globalName || req.user.username || '',
                                avatar: req.user.avatar || '',
                                status: autoApprove ? 'approved' : 'pending',
                                isAdmin: false,
                                roles: []
                            });
                        } catch (_) { /* ignore race conditions */ }
                    }
                }
                const superAdminIds = (process.env.ADMIN_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
                const sa = discordId && superAdminIds.includes(discordId);
                const discordOwner = (req.user?.guilds || []).some(g => String(g.id) === String(guildId) && g.owner === true);
                // Also check subscription owner (userId / ownerId in vice_subs)
                const { isSubscriptionOwner } = require('./middleware/auth');
                const subOwner = await isSubscriptionOwner(discordId, guildId);
                const owner = discordOwner || subOwner;
                const fullAccess = sa || owner;
                if (!user) {
                    return res.json({
                        authenticated: true, discordId,
                        username: req.user.global_name || req.user.globalName || req.user.username || 'Unknown',
                        avatar: req.user.avatar ? `https://cdn.discordapp.com/avatars/${discordId}/${req.user.avatar}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png',
                        isAdmin: fullAccess, isSuperAdmin: sa || owner, isGuildOwner: owner,
                        roles: [], status: fullAccess ? 'approved' : 'pending',
                        permissions: { canManageUsers: fullAccess, canManageRoles: fullAccess, canViewAnalytics: fullAccess, canManageSettings: fullAccess, canViewAllProfiles: fullAccess, canAccessAdminUsers: fullAccess, canDeleteUsers: fullAccess, canAccessApplications: fullAccess, canReviewApplications: fullAccess, canManageVacations: fullAccess, canManageResignations: fullAccess },
                        isNew: true, guildId
                    });
                }
                const permKeys = ['canManageUsers','canManageRoles','canViewAnalytics','canManageSettings','canViewAllProfiles','canAccessAdminUsers','canDeleteUsers','canAccessApplications','canReviewApplications','canManageVacations','canManageResignations'];
                const aggregatedPermissions = {};
                permKeys.forEach(pk => { aggregatedPermissions[pk] = fullAccess || user.isAdmin || false; });
                res.json({
                    authenticated: true, discordId: user.discordId, username: user.username,
                    avatar: user.getAvatarUrl ? user.getAvatarUrl() : avatarUrl(user),
                    isAdmin: fullAccess || user.isAdmin, isSuperAdmin: sa || owner, isGuildOwner: owner,
                    roles: [], status: user.status || 'approved', permissions: aggregatedPermissions, guildId
                });
            } catch (err) {
                console.error('[showcase-public] /me error:', err);
                res.json({ authenticated: false });
            }
        });
    });

    app.get('/api/showcase/:guildId/settings/public', (req, res) => {
        const guildId = req.params.guildId;
        guildContext.run(guildId, async () => {
            try {
                const g = guildId;
                const applyFormEnabled = await ScSystemSettings.getForGuild(g, 'applyFormEnabled', false);
                const dutyClockEnabled = await ScSystemSettings.getForGuild(g, 'dutyClockEnabled', true);
                const siteName = await ScSystemSettings.getForGuild(g, 'siteName', 'Showcase');
                const siteDescription = await ScSystemSettings.getForGuild(g, 'siteDescription', 'Guild Showcase');
                const discordInvite = await ScSystemSettings.getForGuild(g, 'discordInvite', '');
                const primaryColor = await ScSystemSettings.getForGuild(g, 'primaryColor', '#a78bfa');
                const secondaryColor = await ScSystemSettings.getForGuild(g, 'secondaryColor', '#7c3aed');
                const accentColor = await ScSystemSettings.getForGuild(g, 'accentColor', '#6d28d9');
                const backgroundColor = await ScSystemSettings.getForGuild(g, 'backgroundColor', '');
                const navbarColor = await ScSystemSettings.getForGuild(g, 'navbarColor', '');
                const cardColor = await ScSystemSettings.getForGuild(g, 'cardColor', '');
                const textColor = await ScSystemSettings.getForGuild(g, 'textColor', '');
                const bannerImage = await ScSystemSettings.getForGuild(g, 'bannerImage', '');
                const logoImage = await ScSystemSettings.getForGuild(g, 'logoImage', '');
                const staffCategories = await ScSystemSettings.getForGuild(g, 'staffCategories', [
                    { key: 'vice_owner_dev', label: 'Vice Owner & Dev' },
                    { key: 'support', label: 'Support' },
                    { key: 'partner', label: 'Partners' }
                ]);
                const titleSequence = await ScSystemSettings.getForGuild(g, 'titleSequence', []);
                const heroTexts = await ScSystemSettings.getForGuild(g, 'heroTexts', []);
                const accessMode = await ScSystemSettings.getForGuild(g, 'accessMode', 'all');
                const accessRoleId = await ScSystemSettings.getForGuild(g, 'accessRoleId', '');
                res.json({ applyFormEnabled, dutyClockEnabled, siteName, siteDescription, discordInvite, primaryColor, secondaryColor, accentColor, backgroundColor, navbarColor, cardColor, textColor, bannerImage, logoImage, staffCategories, titleSequence, heroTexts, accessMode, accessRoleId });
            } catch (err) {
                console.error('[showcase-public] settings error:', err);
                res.status(500).json({ error: 'Failed to fetch settings' });
            }
        });
    });

    app.get('/api/showcase/:guildId/staff', (req, res) => {
        const guildId = req.params.guildId;
        guildContext.run(guildId, async () => {
            try {
                const defaultCategories = [
                    { key: 'vice_owner_dev', label: 'Vice Owner & Dev' },
                    { key: 'support', label: 'Support' },
                    { key: 'partner', label: 'Partners' }
                ];
                const staffCategories = await ScSystemSettings.getForGuild(guildId, 'staffCategories', defaultCategories);
                const result = {};
                for (const cat of staffCategories) {
                    const users = await ScUser.find({ guildId, staffCategory: cat.key, status: 'approved' }).select('username globalName avatar discordId staffCategory').lean();
                    result[cat.key] = users.map(u => ({ username: u.globalName || u.username || 'Unknown', avatar: avatarUrl(u), category: u.staffCategory, roleName: cat.label }));
                }
                res.json({ categories: staffCategories, staff: result });
            } catch (err) {
                console.error('[showcase-public] staff error:', err);
                res.status(500).json({ error: 'Failed to fetch staff' });
            }
        });
    });

    app.get('/api/showcase/:guildId/stats/public', (req, res) => {
        const guildId = req.params.guildId;
        guildContext.run(guildId, async () => {
            try {
                const totalMembers = await ScUser.countDocuments({ guildId, status: 'approved' });
                const totalRoles = await ScRole.countDocuments({ guildId });
                const totalHours = ScUser.sumField(guildId, 'dutyHours', { status: 'approved' });
                const onDutyCount = await ScUser.countDocuments({ guildId, isOnDuty: true });
                const now = new Date();
                const year = now.getFullYear();
                const month = now.getMonth() + 1;
                const monthlyPointsAgg = ScDepartmentPoints.topUsersByMonth(guildId, year, month, 3);
                const topUserIds = monthlyPointsAgg.map(p => p._id);
                const topUsersData = [];
                for (const uid of topUserIds) {
                    const u = await ScUser.findById(uid);
                    if (u) topUsersData.push(u);
                }
                const topUsers = monthlyPointsAgg.map(p => {
                    const user = topUsersData.find(u => (u._id || u.id) === p._id);
                    if (!user) return null;
                    return { username: user.globalName || user.username, avatar: avatarUrl(user), role: 'Member', totalPoints: Math.round(p.totalPoints || 0) };
                }).filter(Boolean);
                res.json({ members: totalMembers, roles: totalRoles, hours: totalHours, onDuty: onDutyCount, topUsers });
            } catch (err) {
                console.error('[showcase-public] stats error:', err);
                res.status(500).json({ error: 'Failed to fetch stats' });
            }
        });
    });

    app.get('/api/showcase/:guildId/showcase', (req, res) => {
        const guildId = req.params.guildId;
        guildContext.run(guildId, async () => {
            try {
                const showcase = await ScShowcase.find({ guildId, active: true }).sort({ order: 1 }).limit(20);
                res.json({ showcase });
            } catch (err) {
                console.error('[showcase-public] showcase error:', err);
                res.status(500).json({ error: 'Failed to fetch showcase' });
            }
        });
    });

    app.get('/api/showcase/:guildId/app-templates/open', (req, res) => {
        const guildId = req.params.guildId;
        guildContext.run(guildId, async () => {
            try {
                const templates = await ScApplicationTemplate.find({ guildId, isOpen: true }).select('name questions isOpen').sort('order');
                res.json({ templates });
            } catch (err) {
                console.error('[showcase-public] templates error:', err);
                res.status(500).json({ error: 'Failed to fetch templates' });
            }
        });
    });
})();

// Showcase guilds listing — must be BEFORE the :guildId catch-all
app.get('/api/showcase/guilds', ensureAuthenticated, async (req, res) => {
    try {
        const { getShowcaseGuilds, getPublicShowcaseGuilds } = require('./services/showcaseSubscriptionService');
        const subGuilds = await getShowcaseGuilds(req.user);
        const subGuildIds = new Set(subGuilds.map(g => g.id));
        const allPublic = await getPublicShowcaseGuilds();
        const extraPublic = allPublic.filter(g => !subGuildIds.has(g.id));
        const guilds = [...subGuilds, ...extraPublic];
        res.json({ guilds });
    } catch (err) {
        console.error('[showcase] Failed to list showcase guilds:', err);
        res.status(500).json({ error: 'Failed to load showcase guilds' });
    }
});
app.use('/api/showcase/:guildId', ensureAuthenticated, showcaseGuildApiRouter);

app.get('/terms', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'terms.html'));
});

app.get('/logs/:logId', ensureAuthenticated, async (req, res, next) => {
    const logId = req.params.logId;
    if (!logId || typeof logId !== 'string') {
        return res.status(400).send('Invalid log ID');
    }

    try {
        let metadata = await getLogMetadata(logId);
        const ticketByLog = await TicketsDataModel.findOne({ log_id: logId }).lean();

        if (!metadata && ticketByLog) {
            metadata = buildMetadataFromTicketData(ticketByLog);
        }

        if (!metadata) {
            return sendErrorPage(res, 404, 'Log not found');
        }

        const isAuthorized = await canUserAccessLog(req.user, metadata);
        if (!isAuthorized) {
            return sendErrorPage(res, 403, 'Forbidden');
        }

        const filePath = getLogFilePath(logId);
        if (!filePath || !fs.existsSync(filePath)) {
            const activeUntil = coerceDate(ticketByLog?.log_active_until);
            const isActive = activeUntil ? activeUntil.getTime() > Date.now() : false;

            if (!isActive) {
                return sendErrorPage(res, 404, 'Log not found or expired');
            }

            const htmlContent = await fetchLogHtmlFromDiscord({
                channelId: ticketByLog?.log_channel_id || metadata?.logChannelId,
                messageId: ticketByLog?.log_message_id || metadata?.logMessageId
            });

            if (!htmlContent) {
                return sendErrorPage(res, 404, 'Log not found or expired');
            }

            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            return res.status(200).send(htmlContent);
        }

        return res.sendFile(filePath, (err) => {
            if (err) {
                if (err.code === 'ENOENT') {
                    return sendErrorPage(res, 404, 'Log not found');
                }
                return next(err);
            }
        });
    } catch (error) {
        return next(error);
    }
});

app.get('/invite/:guildId', ensureAuthenticated, (req, res) => {
    if (!botClientId) {
        return res.status(500).send('Bot invite is not configured.');
    }

    const { guildId } = req.params;
    if (!guildId) {
        return res.status(400).send('Missing guildId');
    }

    const redirectTarget = new URL('/dashboard', `${req.protocol}://${req.get('host')}`);

    const inviteUrl = new URL('https://discord.com/oauth2/authorize');
    inviteUrl.searchParams.set('client_id', botClientId);
    inviteUrl.searchParams.set('scope', botInviteScopes);
    inviteUrl.searchParams.set('permissions', botInvitePermissions);
    inviteUrl.searchParams.set('guild_id', guildId);
    inviteUrl.searchParams.set('disable_guild_select', 'true');
    inviteUrl.searchParams.set('redirect_uri', redirectTarget.toString());
    inviteUrl.searchParams.set('response_type', 'code');

    return res.redirect(inviteUrl.toString());
});

app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return sendErrorPage(res, 404, 'Page not found');
});

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    console.error('[system-website] Internal error:', err);
    if (res.headersSent) {
        return next(err);
    }
    if (req.accepts('json')) {
        return res.status(500).json({ error: 'Internal server error' });
    }
    return res.status(500).send('Internal server error');
});

const HOST = process.env.HOST || '127.0.0.1';
const PORT = process.env.PORT || 4000;

const server = app.listen(PORT, HOST, () => {
    console.log(`[LogTeam] LogTeam Web running on http://${HOST}:${PORT}`);
});
