const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');

const LEVEL_ROLE_LIMIT = 15;
const LEVEL_MIN = 1;
const LEVEL_MAX = 100;

function generateLocalId() {
    return `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 10)}`;
}

function normalizeStoredState(source = {}) {
    const toggle = Boolean(source.toggle);
    const rewards = Array.isArray(source.rewards) ? source.rewards : [];
    const normalized = [];
    const seenIds = new Set();
    const seenRoles = new Set();
    const clampLevel = (value) => {
        const numeric = Number.parseInt(value, 10);
        if (!Number.isFinite(numeric)) return null;
        return Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, numeric));
    };

    for (const entry of rewards) {
        const roleId = typeof entry?.roleId === 'string' && entry.roleId.trim().length
            ? entry.roleId.trim()
            : null;
        const textLevel = clampLevel(entry?.textLevel);
        const voiceLevel = clampLevel(entry?.voiceLevel);
        if (!roleId || (textLevel === null && voiceLevel === null)) {
            continue;
        }

        const id = typeof entry?.id === 'string' && entry.id.trim().length
            ? entry.id.trim()
            : generateLocalId();
        if (seenIds.has(id)) continue;
        seenIds.add(id);

        if (seenRoles.has(roleId)) {
            continue;
        }
        seenRoles.add(roleId);

        normalized.push({ id, roleId, textLevel, voiceLevel });
        if (normalized.length >= LEVEL_ROLE_LIMIT) break;
    }

    normalized.sort((a, b) => {
        const textA = Number.isFinite(a.textLevel) ? a.textLevel : LEVEL_MAX + 1;
        const textB = Number.isFinite(b.textLevel) ? b.textLevel : LEVEL_MAX + 1;
        return textA - textB || (a.voiceLevel ?? LEVEL_MAX + 1) - (b.voiceLevel ?? LEVEL_MAX + 1) || a.id.localeCompare(b.id);
    });

    return {
        toggle,
        rewards: normalized
    };
}

function sanitizeRoleId(value, index) {
    if (typeof value !== 'string') {
        throw new Error(`Entry #${index + 1}: role is required.`);
    }
    const trimmed = value.trim();
    if (!trimmed.length) {
        throw new Error(`Entry #${index + 1}: role is required.`);
    }
    return trimmed;
}

function sanitizeLevel(value, index, label) {
    const level = Number.parseInt(value, 10);
    if (!Number.isFinite(level)) {
        throw new Error(`Entry #${index + 1}: ${label} level is required.`);
    }
    if (level < LEVEL_MIN || level > LEVEL_MAX) {
        throw new Error(`Entry #${index + 1}: ${label} level must be between ${LEVEL_MIN} and ${LEVEL_MAX}.`);
    }
    return level;
}

function sanitizeOptionalLevel(value, index, label) {
    if (value === undefined || value === null || value === '') {
        return null;
    }
    return sanitizeLevel(value, index, label);
}

function sanitizeUpdateEntry(entry, index) {
    if (!entry || typeof entry !== 'object') {
        throw new Error(`Entry #${index + 1}: data is malformed.`);
    }

    const roleId = sanitizeRoleId(entry.roleId, index);
    const id = typeof entry.id === 'string' && entry.id.trim().length
        ? entry.id.trim()
        : generateLocalId();

    const textLevel = sanitizeOptionalLevel(entry.textLevel, index, 'text');
    const voiceLevel = sanitizeOptionalLevel(entry.voiceLevel, index, 'voice');

    if (textLevel === null && voiceLevel === null) {
        throw new Error(`Entry #${index + 1}: select a text level, voice level, or both.`);
    }

    return { id, roleId, textLevel, voiceLevel };
}

function sanitizeUpdatePayload(payload = {}) {
    const toggle = Boolean(payload.toggle);
    const inputList = Array.isArray(payload.rewards) ? payload.rewards : [];

    if (inputList.length > LEVEL_ROLE_LIMIT) {
        throw new Error(`You can only configure up to ${LEVEL_ROLE_LIMIT} level roles.`);
    }

    const sanitizedEntries = inputList.map((entry, index) => sanitizeUpdateEntry(entry, index));
    const seenText = new Set();
    const seenVoice = new Set();
    const seenRoles = new Set();

    sanitizedEntries.forEach((entry) => {
        if (seenRoles.has(entry.roleId)) {
            throw new Error('Each level reward must use a unique role.');
        }
        seenRoles.add(entry.roleId);

        if (entry.textLevel !== null) {
            if (seenText.has(entry.textLevel)) {
                throw new Error(`Text level ${entry.textLevel} is already assigned to another role.`);
            }
            seenText.add(entry.textLevel);
        }

        if (entry.voiceLevel !== null) {
            if (seenVoice.has(entry.voiceLevel)) {
                throw new Error(`Voice level ${entry.voiceLevel} is already assigned to another role.`);
            }
            seenVoice.add(entry.voiceLevel);
        }
    });

    sanitizedEntries.sort((a, b) => {
        const textA = Number.isFinite(a.textLevel) ? a.textLevel : LEVEL_MAX + 1;
        const textB = Number.isFinite(b.textLevel) ? b.textLevel : LEVEL_MAX + 1;
        return textA - textB || (a.voiceLevel ?? LEVEL_MAX + 1) - (b.voiceLevel ?? LEVEL_MAX + 1) || a.id.localeCompare(b.id);
    });

    return {
        toggle,
        rewards: sanitizedEntries
    };
}

async function getGuildLevelingRoles(guildId) {
    const doc = await SystemModel.findOne(
        { guildId },
        { 'leveling.roleRewards': 1, _id: 0 }
    ).lean();

    if (!doc) {
        return normalizeStoredState();
    }

    return normalizeStoredState(doc.leveling?.roleRewards || {});
}

async function updateGuildLevelingRoles(guildId, payload = {}) {
    const sanitized = sanitizeUpdatePayload(payload);

    const result = await SystemModel.findOneAndUpdate(
        { guildId },
        { $set: { 'leveling.roleRewards': sanitized } },
        { new: true, upsert: false, projection: { _id: 1 } }
    ).lean();

    if (!result) {
        throw new Error('Guild configuration not found');
    }

    broadcastGuildUpdate(guildId, 'leveling', {
        leveling: { roleRewards: sanitized }
    });

    return sanitized;
}

module.exports = {
    getGuildLevelingRoles,
    updateGuildLevelingRoles
};
