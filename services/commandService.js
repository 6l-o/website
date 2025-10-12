const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const DEFAULT_CATEGORY = 'utility';

const COMMAND_DEFINITIONS = Object.freeze({
    
    ban: { category: 'moderation' },
    unban: { category: 'moderation' },
    mute: { category: 'moderation' },
    unmute: { category: 'moderation' },
    prison: { category: 'moderation' },
    unprison: { category: 'moderation' },
    kick: { category: 'moderation' },
    clear: { category: 'moderation' },
    move: { category: 'utility' },
    moveme: { category: 'utility' },
    role: { category: 'moderation' },
    here: { category: 'utility' },
    pic: { category: 'utility' },
    live: { category: 'utility' },
    allow: { category: 'moderation' },
    deny: { category: 'moderation' },
    nickname: { category: 'utility' },
    vmute: { category: 'moderation' },
    unvmute: { category: 'moderation' },
    enable: { category: 'moderation' },
    disable: { category: 'moderation' },
    check: { category: 'utility' },
    rooms: { category: 'utility' },
    lock: { category: 'moderation' },
    unlock: { category: 'moderation' },
    hide: { category: 'moderation' },
    show: { category: 'moderation' },
    active: { category: 'utility' },
    user: { category: 'utility' },
    id: { category: 'utility' },
    top: { category: 'utility' },
    server: { category: 'utility' },
    avatar: { category: 'utility' },
    banner: { category: 'utility' },
    actions: { category: 'moderation' }
});
const COMMAND_SCHEMA = SystemModel.schema.obj?.commands || {};
const ALIAS_LIMIT = 10;
const ALIAS_MIN_LENGTH = 2;
const ALIAS_MAX_LENGTH = 16;

let cachedCommandNames = null;
let cachedAt = 0;
const CACHE_TTL = 5 * 60 * 1000;

let cachedCommandCategories = new Map();

const COMMAND_SCHEMA_KEY_LOOKUP = new Map(
    Object.keys(COMMAND_SCHEMA || {}).map((key) => [key.toLowerCase(), key])
);

function toTitleCase(text = '') {
    return text
        .replace(/[-_]+/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

function cloneArray(value) {
    if (!Array.isArray(value)) return [];
    return value
        .map((item) => (typeof item === 'string' ? item : String(item ?? '')))
        .map((item) => item.trim())
        .filter(Boolean);
}

function resolveSchemaKey(commandName) {
    if (!commandName) return null;
    if (COMMAND_SCHEMA[commandName]) return commandName;
    const lower = String(commandName).toLowerCase();
    return COMMAND_SCHEMA_KEY_LOOKUP.get(lower) || commandName;
}

function refreshCommandCache() {
    const names = Object.keys(COMMAND_DEFINITIONS);
    cachedCommandNames = names.sort((a, b) => a.localeCompare(b));
    cachedCommandCategories = new Map(
        cachedCommandNames.map((name) => [
            name,
            COMMAND_DEFINITIONS[name]?.category || DEFAULT_CATEGORY
        ])
    );
    cachedAt = Date.now();
}

function listManagedCommandNames() {
    if (!cachedCommandNames || Date.now() - cachedAt >= CACHE_TTL) {
        refreshCommandCache();
    }

    return cachedCommandNames;
}

function getCommandCategory(commandName) {
    if (!cachedCommandNames || Date.now() - cachedAt >= CACHE_TTL) {
        listManagedCommandNames();
    }
    return cachedCommandCategories.get(commandName)
        || COMMAND_DEFINITIONS[commandName]?.category
        || DEFAULT_CATEGORY;
}

function extractDefaultValue(definition, key, fallback) {
    if (!definition || typeof definition !== 'object') return fallback;
    const field = definition[key];
    if (!field || typeof field !== 'object') return fallback;

    if (Object.prototype.hasOwnProperty.call(field, 'default')) {
        const value = typeof field.default === 'function' ? field.default() : field.default;
        if (Array.isArray(value)) {
            return [...value];
        }
        if (value !== undefined) {
            return value;
        }
    }

    return fallback;
}

function hydrateCommand(commandName, commandDoc = {}) {
    const schemaKey = resolveSchemaKey(commandName);
    const definition = COMMAND_SCHEMA[schemaKey] || {};
    const commandData = commandDoc?.[schemaKey] || {};

    const supportsChannels = Object.prototype.hasOwnProperty.call(definition, 'channels');
    const supportsRoles = Object.prototype.hasOwnProperty.call(definition, 'roles');
    const supportsAliases = Object.prototype.hasOwnProperty.call(definition, 'aliaise');

    const toggleDefault = extractDefaultValue(definition, 'toggle', true);
    const toggle = commandData.toggle !== undefined ? Boolean(commandData.toggle) : Boolean(toggleDefault);

    const channels = supportsChannels
        ? cloneArray(commandData.channels ?? extractDefaultValue(definition, 'channels', []))
        : [];

    const roles = supportsRoles
        ? cloneArray(commandData.roles ?? extractDefaultValue(definition, 'roles', []))
        : [];

    const aliasesRaw = supportsAliases
        ? commandData.aliaise ?? extractDefaultValue(definition, 'aliaise', [])
        : [];
    const aliases = cloneArray(aliasesRaw);

    return {
        name: commandName,
        label: toTitleCase(commandName),
        toggle,
        channels,
        roles,
        aliases,
        supports: {
            channels: supportsChannels,
            roles: supportsRoles,
            aliases: supportsAliases
        }
    };
}

async function getGuildCommands(guildId) {
    const commandNames = listManagedCommandNames();
    if (!commandNames.length) return [];

    const doc = await SystemModel.findOne({ guildId }).lean();
    if (!doc) {
        return commandNames.map((name) => {
            const command = hydrateCommand(name);
            command.category = getCommandCategory(name);
            return command;
        });
    }

    const commandData = doc.commands || {};
    return commandNames.map((name) => {
        const command = hydrateCommand(name, commandData);
        command.category = getCommandCategory(name);
        return command;
    });
}

function sanitizePayload(payload = {}, supports) {
    const sanitized = {};

    if (Object.prototype.hasOwnProperty.call(payload, 'toggle')) {
        sanitized.toggle = Boolean(payload.toggle);
    }

    if (supports.channels && Array.isArray(payload.channels)) {
        sanitized.channels = cloneArray(payload.channels);
    }

    if (supports.roles && Array.isArray(payload.roles)) {
        sanitized.roles = cloneArray(payload.roles);
    }

    if (supports.aliases && Array.isArray(payload.aliases)) {
        const aliasSet = new Set();
        const aliases = [];
        cloneArray(payload.aliases).forEach((alias) => {
            const trimmed = alias.trim();
            if (!trimmed) return;
            if (trimmed.length < ALIAS_MIN_LENGTH || trimmed.length > ALIAS_MAX_LENGTH) return;
            if (/\s/.test(trimmed)) return;
            const key = trimmed.toLowerCase();
            if (aliasSet.has(key)) return;
            aliasSet.add(key);
            if (aliases.length < ALIAS_LIMIT) {
                aliases.push(trimmed);
            }
        });
        sanitized.aliaise = aliases;
    }

    return sanitized;
}

async function updateGuildCommand(guildId, commandName, payload = {}) {
    const commandNames = listManagedCommandNames();
    if (!commandNames.includes(commandName)) {
        const error = new Error('Unknown command');
        error.statusCode = 404;
        throw error;
    }

    const schemaKey = resolveSchemaKey(commandName);
    const definition = COMMAND_SCHEMA[schemaKey] || {};
    const supports = {
        channels: Object.prototype.hasOwnProperty.call(definition, 'channels'),
        roles: Object.prototype.hasOwnProperty.call(definition, 'roles'),
        aliases: Object.prototype.hasOwnProperty.call(definition, 'aliaise')
    };

    const sanitized = sanitizePayload(payload, supports);

    let updated;

    if (!Object.keys(sanitized).length) {
        updated = await SystemModel.findOne({ guildId }).lean();
    } else {
        const update = {};

        for (const [key, value] of Object.entries(sanitized)) {
            update[`commands.${schemaKey}.${key}`] = value;
        }

        updated = await SystemModel.findOneAndUpdate(
            { guildId },
            { $set: update },
            { new: true, lean: true }
        );
    }

    if (!updated) {
        const error = new Error('Guild configuration not found');
        error.statusCode = 404;
        throw error;
    }

    const command = hydrateCommand(commandName, updated.commands || {});
    command.category = getCommandCategory(commandName);

    const storedCommand = updated.commands?.[schemaKey] || {};
    broadcastGuildUpdate(guildId, 'commands', {
        commandName: schemaKey,
        updated: storedCommand
    });

    return command;
}

module.exports = {
    getGuildCommands,
    updateGuildCommand
};
