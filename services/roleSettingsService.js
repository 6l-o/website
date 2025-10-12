const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const ROLE_FIELDS = [
    'mute_role',
    'pris_role',
    'here_role',
    'live_role',
    'pic_role',
    'auto_role'
];

const COMMAND_SCHEMA = SystemModel.schema.obj?.commands || {};

const REASON_COMMANDS = ['ban', 'mute', 'prison', 'vmute'];

const REASON_COMMAND_LABELS = {
    ban: 'Ban',
    mute: 'Mute',
    prison: 'Prison',
    vmute: 'Voice mute'
};

const REASON_TEXT_MAX_LENGTH = 16;
const REASON_AMOUNT_MIN = 1;
const REASON_AMOUNT_MAX = 365;
const REASON_ALLOWED_UNITS = ['m', 'h', 'd'];

function extractDefaultReasons(commandKey) {
    const definition = COMMAND_SCHEMA[commandKey];
    const defaultValue = definition?.reasons?.default;
    if (typeof defaultValue === 'function') {
        try {
            return defaultValue();
        } catch (error) {
            return [];
        }
    }
    if (Array.isArray(defaultValue)) {
        return defaultValue.map((entry) => ({ ...entry }));
    }
    return [];
}

function normalizeReasonFromDocument(entry) {
    if (!entry || typeof entry !== 'object') {
        return { reason: '', time: '' };
    }

    const reason = typeof entry.reason === 'string'
        ? entry.reason.trim()
        : String(entry.reason ?? '').trim();

    const time = typeof entry.time === 'string'
        ? entry.time.trim()
        : String(entry.time ?? '').trim();

    return { reason, time };
}

function buildReasonResult(docReasons, commandKey) {
    const fallback = extractDefaultReasons(commandKey);
    const source = Array.isArray(docReasons) ? docReasons : fallback;
    return source
        .map(normalizeReasonFromDocument)
        .filter((entry) => entry.reason.length > 0);
}

function buildEmptyReasonSettings() {
    return REASON_COMMANDS.reduce((acc, command) => {
        acc[command] = [];
        return acc;
    }, {});
}

function sanitizeReasonPayloadEntry(entry, commandKey, index) {
    if (!entry || typeof entry !== 'object') {
        throw new Error(`${REASON_COMMAND_LABELS[commandKey] || commandKey}: reason #${index + 1} is malformed.`);
    }

    const reason = typeof entry.reason === 'string'
        ? entry.reason.trim()
        : String(entry.reason ?? '').trim();

    if (!reason) {
        throw new Error(`${REASON_COMMAND_LABELS[commandKey] || commandKey}: reason text is required.`);
    }

    if (reason.length > REASON_TEXT_MAX_LENGTH) {
        throw new Error(`${REASON_COMMAND_LABELS[commandKey] || commandKey}: reason text must be ${REASON_TEXT_MAX_LENGTH} characters or fewer.`);
    }

    const rawTime = typeof entry.time === 'string'
        ? entry.time.trim().toLowerCase()
        : String(entry.time ?? '').trim().toLowerCase();

    if (!rawTime) {
        throw new Error(`${REASON_COMMAND_LABELS[commandKey] || commandKey}: duration is required.`);
    }

    const match = rawTime.match(/^(\d+)(m|h|d)$/);
    if (!match) {
        throw new Error(`${REASON_COMMAND_LABELS[commandKey] || commandKey}: duration must include a number followed by ${REASON_ALLOWED_UNITS.join(', ')}.`);
    }

    const amount = Number.parseInt(match[1], 10);
    const unit = match[2];

    if (!Number.isFinite(amount) || amount < REASON_AMOUNT_MIN || amount > REASON_AMOUNT_MAX) {
        throw new Error(`${REASON_COMMAND_LABELS[commandKey] || commandKey}: duration must be between ${REASON_AMOUNT_MIN} and ${REASON_AMOUNT_MAX}.`);
    }

    if (!REASON_ALLOWED_UNITS.includes(unit)) {
        throw new Error(`${REASON_COMMAND_LABELS[commandKey] || commandKey}: duration unit is invalid.`);
    }

    return {
        reason,
        time: `${amount}${unit}`
    };
}

function sanitizeReasonPayloadList(value, commandKey) {
    if (!Array.isArray(value)) {
        return null;
    }

    return value.map((entry, index) => sanitizeReasonPayloadEntry(entry, commandKey, index));
}

function sanitizeRoleId(value) {
    if (value === null || value === undefined) {
        return null;
    }
    if (typeof value !== 'string') {
        value = String(value);
    }
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
}

function buildEmptyRoleSettings() {
    return ROLE_FIELDS.reduce((acc, key) => {
        acc[key] = null;
        return acc;
    }, {});
}

async function getGuildRoleSettings(guildId) {
    const doc = await SystemModel.findOne({ guildId }, { roles: 1, commands: 1 }).lean();

    const rolesDoc = doc?.roles || {};
    const rolesResult = buildEmptyRoleSettings();
    ROLE_FIELDS.forEach((key) => {
        rolesResult[key] = sanitizeRoleId(rolesDoc[key]);
    });

    const reasonsResult = buildEmptyReasonSettings();
    REASON_COMMANDS.forEach((commandKey) => {
        const docReasons = doc?.commands?.[commandKey]?.reasons;
        reasonsResult[commandKey] = buildReasonResult(docReasons, commandKey);
    });

    return {
        roles: rolesResult,
        reasons: reasonsResult
    };
}

async function updateGuildRoleSettings(guildId, payload = {}) {
    if (!payload || typeof payload !== 'object') {
        return getGuildRoleSettings(guildId);
    }

    const update = {};
    const rolesPayload = payload?.roles && typeof payload.roles === 'object'
        ? payload.roles
        : payload;

    ROLE_FIELDS.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(rolesPayload, key)) {
            update[`roles.${key}`] = sanitizeRoleId(rolesPayload[key]);
        }
    });

    const reasonsPayload = payload?.reasons && typeof payload.reasons === 'object'
        ? payload.reasons
        : null;

    if (reasonsPayload) {
        REASON_COMMANDS.forEach((commandKey) => {
            if (Object.prototype.hasOwnProperty.call(reasonsPayload, commandKey)) {
                const sanitized = sanitizeReasonPayloadList(reasonsPayload[commandKey], commandKey);
                if (sanitized) {
                    update[`commands.${commandKey}.reasons`] = sanitized;
                }
            }
        });
    }

    let doc;

    if (!Object.keys(update).length) {
        doc = await SystemModel.findOne({ guildId }, { roles: 1, commands: 1 }).lean();
        if (!doc) {
            return getGuildRoleSettings(guildId);
        }
    } else {
        doc = await SystemModel.findOneAndUpdate(
            { guildId },
            { $set: update },
            { new: true, upsert: false, projection: { roles: 1, commands: 1 } }
        ).lean();
    }

    if (!doc) {
        throw new Error('Guild configuration not found');
    }

    const rolesDoc = doc.roles || {};
    const rolesResult = buildEmptyRoleSettings();
    ROLE_FIELDS.forEach((key) => {
        rolesResult[key] = sanitizeRoleId(rolesDoc[key]);
    });

    const reasonsResult = buildEmptyReasonSettings();
    REASON_COMMANDS.forEach((commandKey) => {
        const docReasons = doc?.commands?.[commandKey]?.reasons;
        reasonsResult[commandKey] = buildReasonResult(docReasons, commandKey);
    });

    broadcastGuildUpdate(guildId, 'roles', {
        roles: doc.roles || {}
    });

    return {
        roles: rolesResult,
        reasons: reasonsResult
    };
}

module.exports = {
    getGuildRoleSettings,
    updateGuildRoleSettings
};
