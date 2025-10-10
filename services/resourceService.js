const { getGuildChannels, getGuildRoles, getGuildEmojis, hasBotToken } = require('../lib/discordApi');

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
    return {
        id: role.id,
        name: role.name,
        color: Number(role.color) || 0,
        position: Number(role.position) || 0,
        managed: Boolean(role.managed)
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
    if (!hasBotToken) {
        return {
            channels: [],
            categories: [],
            roles: [],
            emojis: []
        };
    }

    const [channelsRaw, rolesRaw, emojisRaw] = await Promise.all([
        getGuildChannels(guildId),
        getGuildRoles(guildId),
        getGuildEmojis(guildId)
    ]);

    const channels = (Array.isArray(channelsRaw) ? channelsRaw : [])
        .map(mapChannel)
        .filter(Boolean);

    const categories = channels
        .filter((channel) => channel.type === 4)
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));

    const childChannels = channels
        .filter((channel) => channel.type !== 4)
        .sort((a, b) => {
            if (a.parentId === b.parentId) {
                if (a.position !== b.position) return a.position - b.position;
                return a.name.localeCompare(b.name);
            }
            if (!a.parentId) return -1;
            if (!b.parentId) return 1;
            return a.parentId.localeCompare(b.parentId);
        });

    const roles = (Array.isArray(rolesRaw) ? rolesRaw : [])
        .map(mapRole)
        .filter((role) => role && role.name && role.name !== '@everyone')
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
