const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const OWNER_ACCESS_MODES = new Set(['none', 'owneradmin', 'admins']);

function mapBoolean(value) {
    return Boolean(value);
}

function normalizeOwnerAccessMode(value) {
    if (!value) return 'none';
    const normalized = String(value).toLowerCase();
    return OWNER_ACCESS_MODES.has(normalized) ? normalized : 'none';
}

function summarizeCommands(commands = {}) {
    const keys = Object.keys(commands);
    const enabled = keys.filter((key) => mapBoolean(commands[key]?.toggle ?? true)).length;
    return {
        total: keys.length,
        enabled,
        disabled: keys.length - enabled
    };
}

function summarizeProtections(protections = {}) {
    return {
        toggle: mapBoolean(protections.toggle),
        antiLink: mapBoolean(protections.antilink),
        antibot: mapBoolean(protections.antibot),
        ownerProtection: mapBoolean(protections.ownerprot),
        allows: Array.isArray(protections.allows) ? protections.allows.length : 0,
        admins: Array.isArray(protections.admisnin) ? protections.admisnin.length : 0,
        allowedEnterWeb: normalizeOwnerAccessMode(protections.allowedEnterWeb)
    };
}

function summarizeWelcome(welcome = {}) {
    return {
        toggle: mapBoolean(welcome.toggle),
        dmToggle: mapBoolean(welcome.dm_toggle),
        channel: welcome.channel || null,
        message: welcome.msg || welcome.message || null
    };
}

function summarizeLogs(logging = {}) {
    const entries = Object.entries(logging || {});
    const total = entries.length;
    const enabled = entries.filter(([, value]) => mapBoolean(value?.toggle)).length;
    return { total, enabled };
}

async function getGuildOverview(guildId) {
    const doc = await SystemModel.findOne({ guildId }).lean();
    if (!doc) return null;

    return {
        guildId,
        prefix: doc.prefix,
        status: doc.status || { type: 1, message: 'Vice Store' },
        commands: summarizeCommands(doc.commands),
        protections: summarizeProtections(doc.protections),
        welcome: summarizeWelcome(doc.welcome),
        logging: summarizeLogs(doc.logging),
        prisons: Array.isArray(doc.prisons) ? doc.prisons.length : 0,
        badWordsCount: Array.isArray(doc.badWords) ? doc.badWords.length : 0
    };
}

async function getGuildConfigSummary(guildId) {
    const doc = await SystemModel.findOne({ guildId }).lean();
    if (!doc) return null;

    return {
        guildId: doc.guildId,
        prefix: doc.prefix,
        status: doc.status,
        autoDelete: doc.autoDelete || null,
        colors: doc.colors || null,
        roles: doc.roles || {},
        commands: doc.commands || {},
        protections: doc.protections || {},
        welcome: doc.welcome || {},
        logging: doc.logging || {}
    };
}

async function updateGuildPrefix(guildId, prefix) {
    const trimmed = prefix.trim();
    if (!trimmed.length || trimmed.length > 3) {
        throw new Error('Prefix must be 1-3 characters long');
    }

    const result = await SystemModel.findOneAndUpdate(
        { guildId },
        { $set: { prefix: trimmed } },
        { new: true, upsert: false }
    ).lean();

    if (result) {
        broadcastGuildUpdate(guildId, 'main', { prefix: result.prefix });
    }

    return result;
}

function buildModuleSummary(doc) {
    return {
        utility: {
            toggle: doc.commands?.util || null,
            note: 'Utility commands help with general server management operations.'
        },
        moderation: {
            toggle: doc.commands?.moderate || null,
            note: 'Moderation controls including bans, mutes, and prisons.'
        },
        welcome: doc.welcome ? summarizeWelcome(doc.welcome) : null,
        logs: doc.logging ? summarizeLogs(doc.logging) : null,
        roles: {
            managed: Array.isArray(doc.reactionRoles) ? doc.reactionRoles.length : 0,
            description: 'Role-related tools including reaction roles and color menus.'
        }
    };
}

async function getModuleSettings(guildId) {
    const doc = await SystemModel.findOne({ guildId }).lean();
    if (!doc) return null;
    return buildModuleSummary(doc);
}

module.exports = {
    getGuildOverview,
    getGuildConfigSummary,
    updateGuildPrefix,
    getModuleSettings
};
