const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const DEFAULT_WELCOME = {
    toggle: false,
    mode: 'image',
    channel: null,
    msg: '',
    embed: {
        content: '',
        title: '',
        description: '',
        color: '#5865F2',
        authorName: '',
        authorIcon: '',
        thumbnail: '',
        image: '',
        footerText: '',
        footerIcon: '',
        fields: []
    },
    text: {
        text: 'Welcome to server',
        x: 160,
        y: 191,
        s: 24,
        c: '#FFFFFF'
    },
    user: {
        x: 223,
        y: 164,
        s: 24,
        c: '#FFFFFF'
    },
    avatar: {
        x: 185,
        y: 29,
        sx: 120,
        sy: 120
    },
    back: {
        url: null,
        w: 500,
        h: 250
    }
};

const WELCOME_POSITION_MAX = 4096;
const WELCOME_DIMENSION_MIN = 1;
const WELCOME_DIMENSION_MAX = 4096;
const WELCOME_FONT_MIN = 12;
const WELCOME_FONT_MAX = 240;
const WELCOME_AVATAR_MIN = 40;
const WELCOME_AVATAR_MAX = 960;
const WELCOME_EMBED_FIELD_LIMIT = 25;

function normalizeColor(value, fallback = '#FFFFFF') {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    if (!trimmed.length) return fallback;
    const prefixed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (/^#[0-9a-fA-F]{6}$/.test(prefixed)) {
        return prefixed.toUpperCase();
    }
    return fallback;
}

function clampNumber(value, min, max, fallback) {
    const num = Number(value);
    if (Number.isNaN(num)) return fallback;
    const clamped = Math.min(Math.max(num, min), max);
    return Number.isFinite(clamped) ? clamped : fallback;
}

function sanitizeBlock(block = {}, defaults = {}) {
    const result = { ...defaults };
    Object.keys(defaults).forEach((key) => {
        const value = block[key];
        if (value === undefined || value === null) return;
        result[key] = value;
    });
    return result;
}

function sanitizeText(value, max = 0) {
    if (typeof value !== 'string') return '';
    return max ? value.slice(0, max) : value;
}

function sanitizeWelcomeEmbed(embed = {}) {
    const fields = Array.isArray(embed.fields) ? embed.fields.slice(0, WELCOME_EMBED_FIELD_LIMIT) : [];
    return {
        content: sanitizeText(embed.content, 2000),
        title: sanitizeText(embed.title, 256),
        description: sanitizeText(embed.description, 4096),
        color: normalizeColor(embed.color, DEFAULT_WELCOME.embed.color),
        authorName: sanitizeText(embed.authorName, 256),
        authorIcon: sanitizeText(embed.authorIcon, 2048),
        thumbnail: sanitizeText(embed.thumbnail, 2048),
        image: sanitizeText(embed.image, 2048),
        footerText: sanitizeText(embed.footerText, 2048),
        footerIcon: sanitizeText(embed.footerIcon, 2048),
        fields: fields.map((field) => ({
            name: sanitizeText(field?.name, 256),
            value: sanitizeText(field?.value, 1024),
            inline: Boolean(field?.inline)
        })).filter((field) => field.name || field.value)
    };
}

function sanitizeWelcomeData(welcome = {}) {
    const sanitized = JSON.parse(JSON.stringify(DEFAULT_WELCOME));

    sanitized.toggle = Boolean(welcome.toggle);
    sanitized.mode = welcome.mode === 'embed' ? 'embed' : 'image';
    sanitized.channel = typeof welcome.channel === 'string' && welcome.channel.length ? welcome.channel : null;
    sanitized.msg = typeof welcome.msg === 'string' ? welcome.msg : '';
    sanitized.embed = sanitizeWelcomeEmbed(welcome.embed || {});

    sanitized.text = {
        text: typeof welcome.text?.text === 'string' && welcome.text.text.trim().length
            ? welcome.text.text.trim()
            : DEFAULT_WELCOME.text.text,
        x: clampNumber(welcome.text?.x, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.text.x),
        y: clampNumber(welcome.text?.y, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.text.y),
        s: clampNumber(welcome.text?.s, WELCOME_FONT_MIN, WELCOME_FONT_MAX, DEFAULT_WELCOME.text.s),
        c: normalizeColor(welcome.text?.c, DEFAULT_WELCOME.text.c)
    };

    sanitized.user = {
        x: clampNumber(welcome.user?.x, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.user.x),
        y: clampNumber(welcome.user?.y, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.user.y),
        s: clampNumber(welcome.user?.s, WELCOME_FONT_MIN, WELCOME_FONT_MAX, DEFAULT_WELCOME.user.s),
        c: normalizeColor(welcome.user?.c, DEFAULT_WELCOME.user.c)
    };

    sanitized.avatar = {
        x: clampNumber(welcome.avatar?.x, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.avatar.x),
        y: clampNumber(welcome.avatar?.y, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.avatar.y),
        sx: clampNumber(welcome.avatar?.sx, WELCOME_AVATAR_MIN, WELCOME_AVATAR_MAX, DEFAULT_WELCOME.avatar.sx),
        sy: clampNumber(welcome.avatar?.sy, WELCOME_AVATAR_MIN, WELCOME_AVATAR_MAX, DEFAULT_WELCOME.avatar.sy)
    };

    sanitized.back = {
        url: typeof welcome.back?.url === 'string' && welcome.back.url.trim().length
            ? welcome.back.url.trim()
            : null,
        w: clampNumber(welcome.back?.w, WELCOME_DIMENSION_MIN, WELCOME_DIMENSION_MAX, DEFAULT_WELCOME.back.w),
        h: clampNumber(welcome.back?.h, WELCOME_DIMENSION_MIN, WELCOME_DIMENSION_MAX, DEFAULT_WELCOME.back.h)
    };

    return sanitized;
}

function sanitizeIncoming(payload = {}) {
    const sanitized = {};

    if (payload.toggle !== undefined) {
        sanitized.toggle = Boolean(payload.toggle);
    }

    if (payload.mode !== undefined) {
        sanitized.mode = payload.mode === 'embed' ? 'embed' : 'image';
    }

    if (payload.channel !== undefined) {
        sanitized.channel = typeof payload.channel === 'string' && payload.channel.trim().length
            ? payload.channel.trim()
            : null;
    }

    if (payload.msg !== undefined || payload.message !== undefined) {
        const message = payload.msg !== undefined ? payload.msg : payload.message;
        sanitized.msg = typeof message === 'string' ? message : '';
    }

    if (payload.embed && typeof payload.embed === 'object') {
        sanitized.embed = sanitizeWelcomeEmbed(payload.embed);
    }

    if (payload.text) {
        sanitized.text = {
            text: typeof payload.text.text === 'string' && payload.text.text.trim().length
                ? payload.text.text.trim().slice(0, 256)
                : DEFAULT_WELCOME.text.text,
            x: clampNumber(payload.text.x, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.text.x),
            y: clampNumber(payload.text.y, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.text.y),
            s: clampNumber(payload.text.s, WELCOME_FONT_MIN, WELCOME_FONT_MAX, DEFAULT_WELCOME.text.s),
            c: normalizeColor(payload.text.c, DEFAULT_WELCOME.text.c)
        };
    }

    if (payload.user) {
        sanitized.user = {
            x: clampNumber(payload.user.x, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.user.x),
            y: clampNumber(payload.user.y, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.user.y),
            s: clampNumber(payload.user.s, WELCOME_FONT_MIN, WELCOME_FONT_MAX, DEFAULT_WELCOME.user.s),
            c: normalizeColor(payload.user.c, DEFAULT_WELCOME.user.c)
        };
    }

    if (payload.avatar) {
        sanitized.avatar = {
            x: clampNumber(payload.avatar.x, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.avatar.x),
            y: clampNumber(payload.avatar.y, 0, WELCOME_POSITION_MAX, DEFAULT_WELCOME.avatar.y),
            sx: clampNumber(payload.avatar.sx, WELCOME_AVATAR_MIN, WELCOME_AVATAR_MAX, DEFAULT_WELCOME.avatar.sx),
            sy: clampNumber(payload.avatar.sy, WELCOME_AVATAR_MIN, WELCOME_AVATAR_MAX, DEFAULT_WELCOME.avatar.sy)
        };
    }

    if (payload.back || payload.background) {
        const source = payload.back || payload.background;
        sanitized.back = {
            url: typeof source.url === 'string' && source.url.trim().length ? source.url.trim() : null,
            w: clampNumber(source.w, WELCOME_DIMENSION_MIN, WELCOME_DIMENSION_MAX, DEFAULT_WELCOME.back.w),
            h: clampNumber(source.h, WELCOME_DIMENSION_MIN, WELCOME_DIMENSION_MAX, DEFAULT_WELCOME.back.h)
        };
    }

    return sanitized;
}

async function getGuildWelcome(guildId) {
    const doc = await SystemModel.findOne({ guildId }).lean();
    if (!doc) {
        return sanitizeWelcomeData();
    }
    return sanitizeWelcomeData(doc.welcome || {});
}

async function updateGuildWelcome(guildId, payload = {}) {
    const sanitizedPayload = sanitizeIncoming(payload);
    if (!Object.keys(sanitizedPayload).length) {
        return getGuildWelcome(guildId);
    }

    const update = {};
    Object.entries(sanitizedPayload).forEach(([key, value]) => {
        update[`welcome.${key}`] = value;
    });

    const doc = await SystemModel.findOneAndUpdate(
        { guildId },
        { $set: update },
        { new: true, upsert: false }
    ).lean();

    if (!doc) {
        throw new Error('Guild configuration not found');
    }

    broadcastGuildUpdate(guildId, 'welcome', {
        welcome: doc.welcome || {}
    });

    return sanitizeWelcomeData(doc.welcome || {});
}

module.exports = {
    getGuildWelcome,
    updateGuildWelcome
};
