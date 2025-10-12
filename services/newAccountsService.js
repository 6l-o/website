const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const ACTION_OPTIONS = ['none', 'ban', 'kick', 'prison'];
const ACTION_SET = new Set(ACTION_OPTIONS);

const DEFAULT_STATE = Object.freeze({
    altToggle: false,
    altDays: 7,
    altModlog: null,
    allowedAlts: [],
    altAction: 'none'
});

const MIN_ALT_DAYS = 1;
const MAX_ALT_DAYS = 60;

function clampAltDays(value) {
    if (value === null || value === undefined || value === '') {
        return DEFAULT_STATE.altDays;
    }

    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
        const rounded = Math.round(numeric);
        if (!Number.isNaN(rounded)) {
            if (rounded < MIN_ALT_DAYS) return MIN_ALT_DAYS;
            if (rounded > MAX_ALT_DAYS) return MAX_ALT_DAYS;
            return rounded;
        }
    }

    const parsed = Number.parseInt(String(value), 10);
    if (Number.isFinite(parsed)) {
        return clampAltDays(parsed);
    }

    return DEFAULT_STATE.altDays;
}

function normalizeAction(value) {
    if (!value) return DEFAULT_STATE.altAction;
    const normalized = String(value).toLowerCase();
    return ACTION_SET.has(normalized) ? normalized : DEFAULT_STATE.altAction;
}

function normalizeChannel(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
}

function normalizeAllowedAlts(value) {
    if (!value) return [];
    const source = Array.isArray(value) ? value : String(value).split(/[\s,]+/);
    const seen = new Set();
    const allowed = [];

    source.forEach((entry) => {
        if (!entry && entry !== 0) return;
        const trimmed = String(entry).trim();
        if (!trimmed.length) return;
        if (seen.has(trimmed)) return;
        seen.add(trimmed);
        allowed.push(trimmed);
    });

    return allowed.slice(0, 100);
}

function sanitizeDocumentState(doc = {}) {
    return {
        altToggle: Boolean(doc.altToggle),
        altDays: clampAltDays(doc.altDays),
        altModlog: normalizeChannel(doc.altModlog),
        allowedAlts: normalizeAllowedAlts(doc.allowedAlts),
        altAction: normalizeAction(doc.altAction)
    };
}

function buildUpdatePayload(payload = {}) {
    if (!payload || typeof payload !== 'object') {
        return {};
    }

    const update = {};

    if (Object.prototype.hasOwnProperty.call(payload, 'altToggle')) {
        update.altToggle = Boolean(payload.altToggle);
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'altDays')) {
        update.altDays = clampAltDays(payload.altDays);
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'altModlog')) {
        update.altModlog = normalizeChannel(payload.altModlog);
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'allowedAlts')) {
        update.allowedAlts = normalizeAllowedAlts(payload.allowedAlts);
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'altAction')) {
        update.altAction = normalizeAction(payload.altAction);
    }

    return update;
}

async function getGuildNewAccounts(guildId) {
    const doc = await SystemModel.findOne({ guildId }, { newAccounts: 1 }).lean();
    if (!doc || !doc.newAccounts) {
        return { ...DEFAULT_STATE };
    }
    return sanitizeDocumentState(doc.newAccounts);
}

async function updateGuildNewAccounts(guildId, payload = {}) {
    const normalized = buildUpdatePayload(payload);
    if (!Object.keys(normalized).length) {
        return getGuildNewAccounts(guildId);
    }

    const update = {};

    if (Object.prototype.hasOwnProperty.call(normalized, 'altToggle')) {
        update['newAccounts.altToggle'] = normalized.altToggle;
    }

    if (Object.prototype.hasOwnProperty.call(normalized, 'altDays')) {
        update['newAccounts.altDays'] = String(normalized.altDays);
    }

    if (Object.prototype.hasOwnProperty.call(normalized, 'altModlog')) {
        update['newAccounts.altModlog'] = normalized.altModlog;
    }

    if (Object.prototype.hasOwnProperty.call(normalized, 'allowedAlts')) {
        update['newAccounts.allowedAlts'] = normalized.allowedAlts;
    }

    if (Object.prototype.hasOwnProperty.call(normalized, 'altAction')) {
        update['newAccounts.altAction'] = normalized.altAction;
    }

    if (!Object.keys(update).length) {
        return getGuildNewAccounts(guildId);
    }

    const doc = await SystemModel.findOneAndUpdate(
        { guildId },
        { $set: update },
        { new: true, upsert: false }
    ).lean();

    if (!doc) {
        const error = new Error('Guild configuration not found');
        error.statusCode = 404;
        throw error;
    }

    broadcastGuildUpdate(guildId, 'protection', {
        protections: doc.protections || {},
        newAccounts: doc.newAccounts || {}
    });

    return sanitizeDocumentState(doc.newAccounts || {});
}

module.exports = {
    getGuildNewAccounts,
    updateGuildNewAccounts,
    ACTION_OPTIONS,
    DEFAULT_STATE,
    MIN_ALT_DAYS,
    MAX_ALT_DAYS
};
