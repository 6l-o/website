const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const LOGGING_SCHEMA = SystemModel.schema.obj?.logging || {};
const DEFAULT_COLOR = '#4C8BFD';

const LABEL_OVERRIDES = {
    unBan: 'Unban',
    textMute: 'Text mute',
    textUnmute: 'Text unmute',
    voiceMute: 'Voice mute',
    voiceUnmute: 'Voice unmute',
    joinServer: 'Member join',
    leaveServer: 'Member leave',
    joinVoice: 'Voice join',
    leaveVoice: 'Voice leave',
    switchVoice: 'Voice switch',
    voiceMove: 'Voice move',
    voiceDisconnect: 'Voice disconnect',
    messageDelete: 'Message delete',
    messageEdit: 'Message edit'
};

const DESCRIPTION_OVERRIDES = {
    ban: 'Tracks ban actions performed by moderators.',
    unBan: 'Logs whenever a member is unbanned.',
    kick: 'Captures kick events.',
    textMute: 'Records text mute actions.',
    textUnmute: 'Records text unmute events.',
    prison: 'Tracks members sent to prison.',
    unprison: 'Logs prison releases.',
    voiceMute: 'Records voice mute actions.',
    voiceUnmute: 'Tracks voice unmute events.',
    channelsCreate: 'New channels created in the server.',
    channelsDelete: 'Channels that were deleted.',
    channelsUpdate: 'Channel updates, including name or permission changes.',
    rolesCreate: 'Role creation events.',
    rolesDelete: 'Role deletions.',
    rolesUpdate: 'Role updates.',
    shield: 'Anti-raid shield triggers.',
    joinServer: 'Members joining the server.',
    leaveServer: 'Members leaving the server.',
    joinVoice: 'Members joining voice channels.',
    leaveVoice: 'Members leaving voice channels.',
    switchVoice: 'Members switching between voice channels.',
    voiceMove: 'Moderators moving members between voice channels.',
    voiceDisconnect: 'Members disconnected from voice channels.',
    messageDelete: 'Deleted messages logged by the bot.',
    messageEdit: 'Edits made to messages.',
    addRole: 'Roles added to members.',
    removeRole: 'Roles removed from members.',
    nickname: 'Nickname changes.'
};

const SCHEMA_KEY_LOOKUP = new Map(
    Object.keys(LOGGING_SCHEMA).map((key) => [key.toLowerCase(), key])
);

function extractDefaultValue(definition, key, fallback) {
    if (!definition || typeof definition !== 'object') return fallback;
    const field = definition[key];
    if (!field || typeof field !== 'object') return fallback;

    if (Object.prototype.hasOwnProperty.call(field, 'default')) {
        const value = typeof field.default === 'function' ? field.default() : field.default;
        if (value !== undefined) {
            return value;
        }
    }

    return fallback;
}

function formatLabel(name = '') {
    return name
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[-_]+/g, ' ')
        .trim()
        .replace(/\s{2,}/g, ' ')
        .replace(/^./, (char) => char.toUpperCase())
        .replace(/\b\w/g, (match) => match.toUpperCase());
}

function resolveSchemaKey(name) {
    if (!name) return null;
    if (LOGGING_SCHEMA[name]) return name;
    return SCHEMA_KEY_LOOKUP.get(String(name).toLowerCase()) || null;
}

function toLabel(name) {
    if (!name) return '';
    return LABEL_OVERRIDES[name] || formatLabel(name);
}

function parseToggle(value) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        return ['true', '1', 'enabled', 'on', 'yes'].includes(normalized);
    }
    return false;
}

function toStoredToggle(value) {
    return parseToggle(value) ? 'true' : 'false';
}

function sanitizeChannel(value) {
    if (value === null || value === undefined) return null;
    const str = String(value).trim();
    return str.length ? str : null;
}

function sanitizeColor(value, fallback = DEFAULT_COLOR) {
    if (typeof value !== 'string') {
        return fallback;
    }
    const trimmed = value.trim();
    if (/^#?[0-9a-fA-F]{6}$/.test(trimmed)) {
        const hex = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
        return hex.toUpperCase();
    }
    return fallback;
}

function hydrateLogModule(moduleName, loggingDoc = {}) {
    const schemaKey = resolveSchemaKey(moduleName);
    if (!schemaKey) return null;
    const definition = LOGGING_SCHEMA[schemaKey] || {};
    const entry = loggingDoc[schemaKey] || {};

    const toggleDefault = extractDefaultValue(definition, 'toggle', false);
    const channelDefault = extractDefaultValue(definition, 'channel', null);
    const colorDefault = extractDefaultValue(definition, 'color', DEFAULT_COLOR);

    const toggleValue = entry.toggle !== undefined ? entry.toggle : toggleDefault;
    const channelValue = entry.channel !== undefined ? entry.channel : channelDefault;
    const colorValue = entry.color !== undefined ? entry.color : colorDefault;

    const sanitizedColorDefault = sanitizeColor(colorDefault, DEFAULT_COLOR);
    const color = sanitizeColor(colorValue, sanitizedColorDefault);

    return {
        name: schemaKey,
        label: toLabel(schemaKey),
        toggle: parseToggle(toggleValue),
        channel: sanitizeChannel(channelValue),
        color,
        description: DESCRIPTION_OVERRIDES[schemaKey] || '',
        category: 'logging'
    };
}

async function getGuildLogging(guildId) {
    const doc = await SystemModel.findOne({ guildId }).lean();
    const loggingDoc = doc?.logging || {};

    const modules = Object.keys(LOGGING_SCHEMA)
        .map((name) => hydrateLogModule(name, loggingDoc))
        .filter(Boolean)
        .sort((a, b) => a.label.localeCompare(b.label));

    return modules;
}

async function updateGuildLogModule(guildId, moduleName, payload = {}) {
    const schemaKey = resolveSchemaKey(moduleName);
    if (!schemaKey || !LOGGING_SCHEMA[schemaKey]) {
        const error = new Error('Unknown logging module');
        error.statusCode = 404;
        throw error;
    }

    const updates = {};
    const hasPayload = payload && typeof payload === 'object';

    if (hasPayload && Object.prototype.hasOwnProperty.call(payload, 'toggle')) {
        updates[`logging.${schemaKey}.toggle`] = toStoredToggle(payload.toggle);
    }

    if (hasPayload && Object.prototype.hasOwnProperty.call(payload, 'channel')) {
        updates[`logging.${schemaKey}.channel`] = sanitizeChannel(payload.channel);
    }

    if (hasPayload && Object.prototype.hasOwnProperty.call(payload, 'color')) {
        const defaultColor = extractDefaultValue(LOGGING_SCHEMA[schemaKey], 'color', DEFAULT_COLOR);
        updates[`logging.${schemaKey}.color`] = sanitizeColor(payload.color, sanitizeColor(defaultColor, DEFAULT_COLOR));
    }

    let updated;

    if (Object.keys(updates).length === 0) {
        updated = await SystemModel.findOne({ guildId }).lean();
    } else {
        updated = await SystemModel.findOneAndUpdate(
            { guildId },
            { $set: updates },
            { new: true, lean: true }
        );
    }

    if (!updated) {
        const error = new Error('Guild configuration not found');
        error.statusCode = 404;
        throw error;
    }

    const module = hydrateLogModule(schemaKey, updated.logging || {});
    if (!module) {
        const error = new Error('Failed to hydrate module');
        error.statusCode = 500;
        throw error;
    }

    broadcastGuildUpdate(guildId, 'logging', {
        logging: updated.logging || {}
    });

    return module;
}

module.exports = {
    getGuildLogging,
    updateGuildLogModule
};
