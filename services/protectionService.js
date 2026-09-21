const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const ACTION_OPTIONS = ['none', 'ban', 'kick', 'remove_perms', 'remove_role', 'timeout', 'mute', 'warn', 'delete_message', 'jail'];
const ACTION_SET = new Set(ACTION_OPTIONS);
const OWNER_ACCESS_MODES = new Set(['none', 'owneradmin', 'admins']);

const BOOLEAN_FIELDS = [
    'toggle',
    'antilink',
    'antibot',
    'antiMention',
    'disadmin',
    'disdchannel',
    'disdrole',
    'disupserver',
    'banLimitEnabled',
    'kickLimitEnabled',
    'rolesCreateLimitEnabled',
    'rolesDeleteLimitEnabled',
    'channelsCreateLimitEnabled',
    'channelsDeleteLimitEnabled',
    'webhooksCreateLimitEnabled',
    'messageRepeatEnabled', 'emojiSpamEnabled', 'stickerSpamEnabled',
    'messageRepeatDeleteMessage', 'emojiSpamDeleteMessage', 'stickerSpamDeleteMessage'
];

const LIMIT_FIELDS = [
    'banLimit',
    'kickLimit',
    'rolesCreateLimit',
    'rolesDeleteLimit',
    'channelsCreateLimit',
    'channelsDeleteLimit',
    'mentionLimit',
    'webhooksCreateLimit',
    'messageRepeatLimit', 'emojiSpamLimit', 'stickerSpamLimit'
];

const LIMIT_LOG_CHANNEL_FIELDS = [
    'banLogChannel',
    'kickLogChannel',
    'rolesCreateLogChannel',
    'rolesDeleteLogChannel',
    'channelsCreateLogChannel',
    'channelsDeleteLogChannel',
    'mentionLogChannel',
    'webhooksCreateLogChannel',
    'messageRepeatLogChannel',
    'emojiSpamLogChannel',
    'stickerSpamLogChannel'
];

const FEATURE_ACTION_FIELDS = [
    'banAction',
    'kickAction',
    'rolesCreateAction',
    'rolesDeleteAction',
    'channelsCreateAction',
    'channelsDeleteAction',
    'mentionAction',
    'webhooksCreateAction',
    'antibotAction',
    'disadminAction',
    'disdroleAction',
    'disdchannelAction',
    'disupserverAction',
    'antilinkAction',
    'messageRepeatAction', 'emojiSpamAction', 'stickerSpamAction'
];

const FEATURE_ACTION_DEFAULTS = {
    banAction: 'ban',
    kickAction: 'kick',
    rolesCreateAction: 'none',
    rolesDeleteAction: 'none',
    channelsCreateAction: 'none',
    channelsDeleteAction: 'none',
    mentionAction: 'none',
    webhooksCreateAction: 'none',
    antibotAction: 'kick',
    disadminAction: 'none',
    disdroleAction: 'none',
    disdchannelAction: 'none',
    disupserverAction: 'none',
    antilinkAction: 'none',
    messageRepeatAction: 'delete_message',
    emojiSpamAction: 'delete_message',
    stickerSpamAction: 'delete_message'
};

const ACTION_DURATION_FIELD_DEFAULTS = Object.freeze(
    FEATURE_ACTION_FIELDS.reduce((accumulator, actionKey) => {
        const valueField = `${actionKey}Duration`;
        const unitField = `${actionKey}DurationUnit`;
        accumulator[valueField] = 10;
        accumulator[unitField] = 'minute';
        return accumulator;
    }, {})
);

const ACTION_DURATION_FIELDS = Object.freeze(
    Object.keys(ACTION_DURATION_FIELD_DEFAULTS)
);

const INSTANT_LOG_CHANNEL_FIELDS = [
    'antibotLogChannel',
    'disadminLogChannel',
    'disdroleLogChannel',
    'disdchannelLogChannel',
    'disupserverLogChannel',
    'antilinkLogChannel'
];

const IGNORE_LIST_FEATURE_KEYS = [
    'antibot', 'disadmin', 'disdrole', 'disdchannel', 'disupserver', 'antilink',
    'messageRepeat', 'emojiSpam', 'stickerSpam'
];

function getIgnoreFieldNames(featureKey) {
    return {
        roles: `${featureKey}IgnoreRoles`,
        channels: `${featureKey}IgnoreChannels`,
        categories: `${featureKey}IgnoreCategories`
    };
}

const IGNORE_LIST_FIELDS = IGNORE_LIST_FEATURE_KEYS.flatMap((key) => {
    const { roles, channels, categories } = getIgnoreFieldNames(key);
    return [roles, channels, categories];
});

// An empty target list preserves the legacy behavior (anti-link applies to
// every channel). Once configured, only these channels are inspected.
const CHANNEL_TARGET_FIELDS = ['antilinkTargetChannels'];

const DEFAULT_STATE = Object.freeze(Object.assign({
    action: 'none',
    toggle: false,
    antilink: false,
    antibot: false,
    antiMention: false,
    disadmin: false,
    disdchannel: false,
    disdrole: false,
    disupserver: false,
    antilinkTargetChannels: [],
    banLimit: 5,
    kickLimit: 5,
    rolesCreateLimit: 5,
    rolesDeleteLimit: 5,
    channelsCreateLimit: 5,
    channelsDeleteLimit: 5,
    mentionLimit: 5,
    webhooksCreateLimit: 5,
    messageRepeatLimit: 4,
    emojiSpamLimit: 8,
    stickerSpamLimit: 3,
    banLogChannel: null,
    kickLogChannel: null,
    rolesCreateLogChannel: null,
    rolesDeleteLogChannel: null,
    channelsCreateLogChannel: null,
    channelsDeleteLogChannel: null,
    mentionLogChannel: null,
    webhooksCreateLogChannel: null,
    messageRepeatLogChannel: null,
    emojiSpamLogChannel: null,
    stickerSpamLogChannel: null,
    banLimitEnabled: true,
    kickLimitEnabled: true,
    rolesCreateLimitEnabled: true,
    rolesDeleteLimitEnabled: true,
    channelsCreateLimitEnabled: true,
    channelsDeleteLimitEnabled: true,
    webhooksCreateLimitEnabled: true,
    messageRepeatEnabled: false,
    emojiSpamEnabled: false,
    stickerSpamEnabled: false,
    messageRepeatDeleteMessage: true,
    emojiSpamDeleteMessage: true,
    stickerSpamDeleteMessage: true,
    banAction: 'ban',
    kickAction: 'kick',
    rolesCreateAction: 'none',
    rolesDeleteAction: 'none',
    channelsCreateAction: 'none',
    channelsDeleteAction: 'none',
    mentionAction: 'none',
    webhooksCreateAction: 'none',
    antibotAction: 'kick',
    disadminAction: 'none',
    disdroleAction: 'none',
    disdchannelAction: 'none',
    disupserverAction: 'none',
    antilinkAction: 'none',
    messageRepeatAction: 'delete_message',
    emojiSpamAction: 'delete_message',
    stickerSpamAction: 'delete_message',
    antibotLogChannel: null,
    disadminLogChannel: null,
    disdroleLogChannel: null,
    disdchannelLogChannel: null,
    disupserverLogChannel: null,
    antilinkLogChannel: null,
    ownerprot: false,
    allows: [],
    admisnin: [],
    allowedEnterWeb: 'none'
}, ACTION_DURATION_FIELD_DEFAULTS, IGNORE_LIST_FIELDS.reduce((acc, field) => {
    acc[field] = [];
    return acc;
}, {})));
function sanitizeSnowflakeList(values) {
    if (!values) return [];
    const input = Array.isArray(values)
        ? values
        : String(values ?? '')
            .split(/[,\s]+/)
            .filter(Boolean);

    const unique = new Set();
    input.forEach((value) => {
        const normalized = typeof value === 'number'
            ? String(Math.trunc(value))
            : String(value || '').trim();
        if (/^\d{5,}$/.test(normalized)) {
            unique.add(normalized);
        }
    });
    return Array.from(unique);
}

function sanitizeSingleSnowflake(value) {
    if (value === null || value === undefined || value === '') return null;
    const normalized = typeof value === 'number' ? String(Math.trunc(value)) : String(value).trim();
    return /^\d{5,}$/.test(normalized) ? normalized : null;
}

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
    LIMIT_LOG_CHANNEL_FIELDS.forEach((key) => {
        state[key] = sanitizeSingleSnowflake(protections[key]);
    });
    FEATURE_ACTION_FIELDS.forEach((key) => {
        const fallback = FEATURE_ACTION_DEFAULTS[key] || DEFAULT_STATE.action;
        const raw = protections[key];
        const normalized = raw ? String(raw).toLowerCase() : '';
        state[key] = ACTION_SET.has(normalized) ? normalized : fallback;
    });
    ACTION_DURATION_FIELDS.forEach((key) => {
        const fallback = ACTION_DURATION_FIELD_DEFAULTS[key] || DEFAULT_STATE[key] || 10;
        state[key] = sanitizeDurationValue(protections[key], fallback);
        if (key.endsWith('Unit')) {
            state[key] = sanitizeDurationUnit(protections[key], DEFAULT_STATE[key] || 'minute');
        }
    });
    INSTANT_LOG_CHANNEL_FIELDS.forEach((key) => {
        state[key] = sanitizeSingleSnowflake(protections[key]);
    });
    state.ownerprot = Boolean(protections.ownerprot);
    state.warnEscalations = sanitizeWarnEscalations(protections.warnEscalations);
    state.allowedEnterWeb = normalizeOwnerAccessMode(protections.allowedEnterWeb);
    state.allows = sanitizeIdList(protections.allows);
    state.admisnin = sanitizeIdList(protections.admisnin);
    IGNORE_LIST_FIELDS.forEach((key) => {
        state[key] = sanitizeSnowflakeList(protections[key]);
    });
    CHANNEL_TARGET_FIELDS.forEach((key) => {
        state[key] = sanitizeSnowflakeList(protections[key]);
    });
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

    LIMIT_LOG_CHANNEL_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            update[key] = sanitizeSingleSnowflake(payload[key]);
        }
    });

    FEATURE_ACTION_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            const fallback = FEATURE_ACTION_DEFAULTS[key] || DEFAULT_STATE.action;
            const normalized = normalizeAction(payload[key]);
            update[key] = ACTION_SET.has(normalized) ? normalized : fallback;
        }
    });

    ACTION_DURATION_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            if (key.endsWith('Unit')) {
                update[key] = sanitizeDurationUnit(payload[key], DEFAULT_STATE[key] || 'minute');
            } else {
                update[key] = sanitizeDurationValue(payload[key], ACTION_DURATION_FIELD_DEFAULTS[key] ?? DEFAULT_STATE[key] ?? 10);
            }
        }
    });

    INSTANT_LOG_CHANNEL_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            update[key] = sanitizeSingleSnowflake(payload[key]);
        }
    });

    if (Object.prototype.hasOwnProperty.call(payload, 'ownerprot')) {
        update.ownerprot = Boolean(payload.ownerprot);
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'warnEscalations')) {
        update.warnEscalations = sanitizeWarnEscalations(payload.warnEscalations);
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

    IGNORE_LIST_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            update[key] = sanitizeSnowflakeList(payload[key]);
        }
    });

    CHANNEL_TARGET_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(payload, key)) {
            update[key] = sanitizeSnowflakeList(payload[key]);
        }
    });

    return update;
}

const ACTION_DURATION_UNITS = new Set(['minute', 'hour', 'day', 'week', 'month']);

function sanitizeWarnEscalations(value) {
    const input = value && typeof value === 'object' ? value : {};
    return Object.fromEntries(FEATURE_ACTION_FIELDS.flatMap((actionKey) => {
        const entry = input[actionKey];
        const action = String(entry?.action || '').toLowerCase();
        if (!ACTION_SET.has(action) || action === 'warn') return [];
        return [[actionKey, { action, duration: sanitizeDurationValue(entry?.duration, 10), durationUnit: sanitizeDurationUnit(entry?.durationUnit, 'minute') }]];
    }));
}

function sanitizeDurationValue(value, fallback = 10) {
    const baseline = typeof fallback === 'number' && Number.isFinite(fallback) ? fallback : 10;
    if (value === null || value === undefined || value === '') {
        return baseline;
    }

    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
        const rounded = Math.round(numeric);
        if (!Number.isNaN(rounded)) {
            return Math.min(1000, Math.max(1, rounded));
        }
    }

    return baseline;
}

function sanitizeDurationUnit(value, fallback = 'minute') {
    const normalized = typeof value === 'string' ? value.toLowerCase() : '';
    return ACTION_DURATION_UNITS.has(normalized) ? normalized : fallback;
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

    LIMIT_LOG_CHANNEL_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = normalized[key];
        }
    });

    FEATURE_ACTION_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = normalized[key];
        }
    });

    ACTION_DURATION_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = normalized[key];
        }
    });

    INSTANT_LOG_CHANNEL_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = normalized[key];
        }
    });

    if (Object.prototype.hasOwnProperty.call(normalized, 'ownerprot')) {
        update['protections.ownerprot'] = normalized.ownerprot;
    }
    if (Object.prototype.hasOwnProperty.call(normalized, 'warnEscalations')) {
        update['protections.warnEscalations'] = normalized.warnEscalations;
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

    IGNORE_LIST_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = normalized[key];
        }
    });

    CHANNEL_TARGET_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(normalized, key)) {
            update[`protections.${key}`] = normalized[key];
        }
    });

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
