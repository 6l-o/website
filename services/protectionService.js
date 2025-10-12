const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const ACTION_OPTIONS = ['none', 'ban', 'kick', 'remove_perms', 'remove_role'];
const ACTION_SET = new Set(ACTION_OPTIONS);
const OWNER_ACCESS_MODES = new Set(['none', 'owneradmin', 'admins']);

const BOOLEAN_FIELDS = [
    'toggle',
    'antilink',
    'antibot',
    'disadmin',
    'disdchannel',
    'disdrole',
    'disupserver'
];

const LIMIT_FIELDS = [
    'banLimit',
    'kickLimit',
    'rolesCreateLimit',
    'rolesDeleteLimit',
    'channelsCreateLimit',
    'channelsDeleteLimit'
];

const DEFAULT_STATE = Object.freeze({
    action: 'none',
    toggle: false,
    antilink: false,
    antibot: false,
    disadmin: false,
    disdchannel: false,
    disdrole: false,
    disupserver: false,
    banLimit: 5,
    kickLimit: 5,
    rolesCreateLimit: 5,
    rolesDeleteLimit: 5,
    channelsCreateLimit: 5,
    channelsDeleteLimit: 5,
    ownerprot: false,
    allows: [],
    admisnin: [],
    allowedEnterWeb: 'none'
});

function clampLimit(value) {
    if (typeof value === 'string' && value.trim() === '') {
        return DEFAULT_STATE.banLimit;
    }

    const numeric = Number(value);
    if (!Number.isFinite(numeric)) {
        const parsed = Number.parseInt(String(value), 10);
        if (Number.isFinite(parsed)) {
            return clampLimit(parsed);
        }
        return DEFAULT_STATE.banLimit;
    }

    const rounded = Math.round(numeric);
    if (Number.isNaN(rounded)) {
        return DEFAULT_STATE.banLimit;
    }
    if (rounded < 1) return 1;
    if (rounded > 10) return 10;
    return rounded;
}

function normalizeAction(value) {
    if (!value) return DEFAULT_STATE.action;
    const normalized = String(value).toLowerCase();
    return ACTION_SET.has(normalized) ? normalized : DEFAULT_STATE.action;
}

function normalizeOwnerAccessMode(value) {
    if (!value) return 'none';
    const normalized = String(value).toLowerCase();
    return OWNER_ACCESS_MODES.has(normalized) ? normalized : 'none';
}

function normalizeUserId(value) {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? String(Math.trunc(value)) : '';
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return /^\d{5,}$/.test(trimmed) ? trimmed : '';
    }
    return '';
}

function sanitizeIdList(input) {
    const values = Array.isArray(input)
        ? input
        : String(input ?? '')
            .split(/[\s,]+/)
            .filter(Boolean);

    const unique = new Set();
    values.forEach((value) => {
        const normalized = normalizeUserId(value);
        if (normalized) {
            unique.add(normalized);
        }
    });
    return Array.from(unique).sort();
}

function buildDefaultState() {
    return { ...DEFAULT_STATE };
}

function sanitizeDocumentState(protections = {}) {
    const state = buildDefaultState();
    state.action = normalizeAction(protections.action);
    BOOLEAN_FIELDS.forEach((key) => {
        state[key] = Boolean(protections[key]);
    });
    LIMIT_FIELDS.forEach((key) => {
        state[key] = clampLimit(protections[key]);
    });
    state.ownerprot = Boolean(protections.ownerprot);
    state.allowedEnterWeb = normalizeOwnerAccessMode(protections.allowedEnterWeb);
    state.allows = sanitizeIdList(protections.allows);
    state.admisnin = sanitizeIdList(protections.admisnin);
    return state;
}

function buildUpdatePayload(payload = {}) {
    if (!payload || typeof payload !== 'object') {
        return {};
    }

    const update = {};

    if (Object.prototype.hasOwnProperty.call(payload, 'action')) {
        update.action = normalizeAction(payload.action);
    }

    BOOLEAN_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            update[key] = Boolean(payload[key]);
        }
    });

    LIMIT_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            update[key] = clampLimit(payload[key]);
        }
    });

    if (Object.prototype.hasOwnProperty.call(payload, 'ownerprot')) {
        update.ownerprot = Boolean(payload.ownerprot);
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'allowedEnterWeb')) {
        update.allowedEnterWeb = normalizeOwnerAccessMode(payload.allowedEnterWeb);
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'allows')) {
        update.allows = sanitizeIdList(payload.allows);
    }

    if (Object.prototype.hasOwnProperty.call(payload, 'admisnin')) {
        update.admisnin = sanitizeIdList(payload.admisnin);
    }

    return update;
}

async function getGuildProtections(guildId) {
    const doc = await SystemModel.findOne({ guildId }, { protections: 1 }).lean();
    if (!doc) {
        return buildDefaultState();
    }

    return sanitizeDocumentState(doc.protections || {});
}

async function updateGuildProtections(guildId, payload = {}) {
    const normalized = buildUpdatePayload(payload);

    if (!Object.keys(normalized).length) {
        return getGuildProtections(guildId);
    }

    const update = {};
    if (Object.prototype.hasOwnProperty.call(normalized, 'action')) {
        update['protections.action'] = normalized.action;
    }

    BOOLEAN_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = normalized[key];
        }
    });

    LIMIT_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = String(normalized[key]);
        }
    });

    if (Object.prototype.hasOwnProperty.call(normalized, 'ownerprot')) {
        update['protections.ownerprot'] = normalized.ownerprot;
    }

    if (Object.prototype.hasOwnProperty.call(normalized, 'allowedEnterWeb')) {
        update['protections.allowedEnterWeb'] = normalized.allowedEnterWeb;
    }

    if (Object.prototype.hasOwnProperty.call(normalized, 'allows')) {
        update['protections.allows'] = normalized.allows;
    }

    if (Object.prototype.hasOwnProperty.call(normalized, 'admisnin')) {
        update['protections.admisnin'] = normalized.admisnin;
    }

    if (!Object.keys(update).length) {
        return getGuildProtections(guildId);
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

    const ownerFields = ['ownerprot', 'allowedEnterWeb', 'allows', 'admisnin'];
    const touchedOwnerFields = ownerFields.some((field) => Object.prototype.hasOwnProperty.call(normalized, field));

    broadcastGuildUpdate(guildId, 'protection', {
        protections: doc.protections || {},
        newAccounts: doc.newAccounts || {}
    });

    if (touchedOwnerFields) {
        broadcastGuildUpdate(guildId, 'owner', {
            protections: doc.protections || {}
        });
    }

    return sanitizeDocumentState(doc.protections || {});
}

module.exports = {
    getGuildProtections,
    updateGuildProtections,
    ACTION_OPTIONS
};
