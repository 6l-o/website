const {
    getGuildChannels,
    getGuildRoles,
    getGuildEmojis,
    getGuildChannelsWithToken,
    getGuildRolesWithToken,
    getGuildEmojisWithToken,
    hasBotToken
} = require('../lib/discordApi');
const { getAssignmentForGuild } = require('./botTokenService');

function isBotManagedRole(role) {
    if (!role) return false;
    if (role.managed) return true;
    if (role.tags && (role.tags.bot_id || role.tags.integration_id || role.tags.application_id)) {
        return true;
    }
    return false;
}

function mapChannel(channel) {
    if (!channel) return null;
    return {
        id: channel.id,
        name: channel.name,
        type: channel.type,
        parentId: channel.parent_id || null,
        position: Number(channel.position) || 0,
        bitrate: channel.bitrate || null,
        userLimit: channel.user_limit || null
    };
}

function mapRole(role) {
    if (!role) return null;
    const permissions = role.permissions != null ? String(role.permissions) : '0';
    return {
        id: role.id,
        name: role.name,
        color: Number(role.color) || 0,
        position: Number(role.position) || 0,
        managed: Boolean(role.managed),
        permissions
    };
}

function mapEmoji(emoji) {
    if (!emoji) return null;
    const id = emoji.id;
    const name = emoji.name;
    if (!id || !name) return null;
    const animated = Boolean(emoji.animated);
    const extension = animated ? 'gif' : 'png';
    return {
        id,
        name,
        animated,
        url: `https://cdn.discordapp.com/emojis/${id}.${extension}`
    };
}

async function getGuildResources(guildId) {
    const assignment = await getAssignmentForGuild(guildId);

    if (!assignment?.token && !hasBotToken) {
        return {
            channels: [],
            categories: [],
            roles: [],
            emojis: []
        };
    }

    const token = assignment?.token || null;

    const fetchers = token
        ? [
            getGuildChannelsWithToken(token, guildId),
            getGuildRolesWithToken(token, guildId),
            getGuildEmojisWithToken(token, guildId)
        ]
        : [
            getGuildChannels(guildId),
            getGuildRoles(guildId),
            getGuildEmojis(guildId)
        ];

    const [channelsRaw, rolesRaw, emojisRaw] = await Promise.all(fetchers);

    const channels = (Array.isArray(channelsRaw) ? channelsRaw : [])
        .map(mapChannel)
        .filter(Boolean);

    const categories = channels
        .filter((channel) => channel.type === 4)
        .sort((a, b) => a.position - b.position);

    const childChannels = channels
        .filter((channel) => channel.type !== 4)
        .sort((a, b) => a.position - b.position);

    const roles = (Array.isArray(rolesRaw) ? rolesRaw : [])
        .filter((role) => role && role.name && role.name !== '@everyone')
        .filter((role) => !isBotManagedRole(role))
        .map(mapRole)
        .sort((a, b) => b.position - a.position || a.name.localeCompare(b.name));

    const emojis = (Array.isArray(emojisRaw) ? emojisRaw : [])
        .map(mapEmoji)
        .filter(Boolean)
        .sort((a, b) => a.name.localeCompare(b.name));

    return {
        categories,
        channels: childChannels,
        roles,
        emojis
    };
}

module.exports = {
    getGuildResources
};
