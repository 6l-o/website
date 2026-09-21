const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const COLOR_SHAPES = new Set(['square', 'circle', 'hidden']);

const DEFAULT_COLOR_SETTINGS = Object.freeze({
    enabled: false,
    channel: null,
    image: null,
    shape: 'square'
});

function normalizeChannel(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return /^\d{15,25}$/.test(trimmed) ? trimmed : null;
}

function normalizeImage(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
        const url = new URL(trimmed);
        if (!['http:', 'https:'].includes(url.protocol)) return null;
        return trimmed.slice(0, 2048);
    } catch (_error) {
        return null;
    }
}

function normalizeShape(value) {
    const shape = String(value || '').toLowerCase();
    return COLOR_SHAPES.has(shape) ? shape : DEFAULT_COLOR_SETTINGS.shape;
}

function normalizeColorSettings(raw = {}) {
    return {
        enabled: Boolean(raw?.enabled),
        channel: normalizeChannel(raw?.channel),
        image: normalizeImage(raw?.image || raw?.backgroundImage),
        shape: normalizeShape(raw?.shape)
    };
}

function sanitizePayload(payload = {}) {
    const result = {};
    if (Object.prototype.hasOwnProperty.call(payload, 'enabled')) {
        result.enabled = Boolean(payload.enabled);
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'channel')) {
        result.channel = normalizeChannel(payload.channel);
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'image')) {
        result.image = normalizeImage(payload.image);
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'shape')) {
        result.shape = normalizeShape(payload.shape);
    }
    return result;
}

async function readRawColors(guildId) {
    const doc = await SystemModel.collection.findOne(
        { guildId },
        { projection: { colors: 1 } }
    );
    return normalizeColorSettings(doc?.colors || {});
}

async function getGuildColorSettings(guildId) {
    return readRawColors(guildId);
}

async function updateGuildColorSettings(guildId, payload = {}) {
    const incoming = sanitizePayload(payload);
    if (!Object.keys(incoming).length) {
        return getGuildColorSettings(guildId);
    }

    const current = await readRawColors(guildId);
    const next = normalizeColorSettings({ ...current, ...incoming });

    // Use the native collection because this setting is intentionally shared
    // with system-worker and the dashboard model may not define this legacy
    // extension field in every deployment.
    const result = await SystemModel.collection.updateOne(
        { guildId },
        { $set: { colors: next } },
        { upsert: false }
    );

    if (!result.matchedCount) {
        const error = new Error('Guild configuration not found');
        error.statusCode = 404;
        throw error;
    }

    broadcastGuildUpdate(guildId, 'colors', { colors: next });
    return next;
}

module.exports = {
    COLOR_SHAPES,
    DEFAULT_COLOR_SETTINGS,
    getGuildColorSettings,
    updateGuildColorSettings
};
