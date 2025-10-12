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

const { ensureAuthenticated } = require('./middleware/auth');
const { isUserAllowed } = require('./config/allowedUsers');
const apiRouter = require('./routes/api');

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

app.get('/auth/unauthorized', (req, res) => {
    res.status(403).send('Unauthorized');
});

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

app.use('/api', ensureAuthenticated, apiRouter);

app.get('/invite/:guildId', ensureAuthenticated, (req, res) => {
    if (!botClientId) {
        return res.status(500).send('Bot invite is not configured.');
    }

    const { guildId } = req.params;
    if (!guildId) {
        return res.status(400).send('Missing guildId');
    }

    const inviteUrl = new URL('https://discord.com/oauth2/authorize');
    inviteUrl.searchParams.set('client_id', botClientId);
    inviteUrl.searchParams.set('scope', botInviteScopes);
    inviteUrl.searchParams.set('permissions', botInvitePermissions);
    inviteUrl.searchParams.set('guild_id', guildId);
    inviteUrl.searchParams.set('disable_guild_select', 'true');

    return res.redirect(inviteUrl.toString());
});

app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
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
