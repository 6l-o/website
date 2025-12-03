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
const { ensureAuthenticated } = require('./middleware/auth');
const { isUserAllowed } = require('./config/allowedUsers');
const apiRouter = require('./routes/api');
const { assertTicketGuildAccess } = require('./services/ticketSubscriptionService');
const { getGuildMember } = require('./lib/discordApi');
const { getLogFilePath, getLogMetadata } = require('./services/logLookupService');

const configPath = path.join(__dirname, '..', 'data', 'config.json');
const fallbackConfig = fs.existsSync(configPath) ? require(configPath) : {};

const mongoUri = process.env.MONGO_URL || fallbackConfig.mongo_url;
const sessionSecret = process.env.SESSION_SECRET || 'change-me-session-secret';
const discordClientId = process.env.DISCORD_CLIENT_ID || fallbackConfig.discord_client_id;
const discordClientSecret = process.env.DISCORD_CLIENT_SECRET || fallbackConfig.discord_client_secret;
const discordCallbackUrl = process.env.DISCORD_CALLBACK_URL || fallbackConfig.discord_callback_url || 'http://localhost:4100/auth/discord/callback';
const botClientId = process.env.DISCORD_BOT_CLIENT_ID || process.env.DISCORD_CLIENT_ID || fallbackConfig.discord_client_id;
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

if (!discordClientId || !discordClientSecret) {
    console.error('[system-website] Discord OAuth credentials are missing. Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET.');
    process.exit(1);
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
    scope: ['identify', 'guilds']
}, async (accessToken, refreshToken, profile, done) => {
    try {
    const allowed = await isUserAllowed(profile);
        if (!allowed) {
            return done(null, false, { message: 'Unauthorized user' });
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

const app = express();
app.set('trust proxy', 1);

app.use(session({
    secret: sessionSecret,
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
app.use(express.json());

app.get('/auth/discord', passport.authenticate('discord'));

app.get('/auth/discord/callback', passport.authenticate('discord', {
    failureRedirect: '/auth/unauthorized'
}), (req, res) => {
    res.redirect('/dashboard');
});

app.get('/auth/unauthorized', (req, res) => sendErrorPage(res, 403, 'Unauthorized'));

app.post('/logout', ensureAuthenticated, (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        req.session.destroy(() => {
            res.clearCookie('connect.sid');
            res.status(200).json({ success: true });
        });
    });
});

app.use('/static', express.static(path.join(__dirname, 'public')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/dashboard', ensureAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.get(['/dashboard/guild', '/dashboard/guild/:guildId'], ensureAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'guild.html'));
});

app.get(['/dashboard/tickets', '/dashboard/tickets/:guildId'], ensureAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'ticket.html'));
});

app.use('/api', ensureAuthenticated, apiRouter);

app.get('/terms', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'terms.html'));
});

app.get('/logs/:logId', ensureAuthenticated, async (req, res, next) => {
    const logId = req.params.logId;
    if (!logId || typeof logId !== 'string') {
        return res.status(400).send('Invalid log ID');
    }

    try {
        const metadata = await getLogMetadata(logId);
        if (!metadata) {
            return sendErrorPage(res, 404, 'Log not found');
        }

        const isAuthorized = await canUserAccessLog(req.user, metadata);
        if (!isAuthorized) {
            return sendErrorPage(res, 403, 'Forbidden');
        }

        const filePath = getLogFilePath(logId);
        if (!filePath || !fs.existsSync(filePath)) {
            return sendErrorPage(res, 404, 'Log not found');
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

const PORT = Number(process.env.WEBSITE_PORT) || 4100;
app.listen(PORT, () => {
    console.log(`[system-website] Dashboard running on port ${PORT}`);
});
