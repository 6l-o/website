const mongoose = require('mongoose');
const SystemModel = require('../../models/system');
const { broadcastGuildUpdate } = require('./wsNotifier');
const {
    getGuild,
    getGuildWithToken,
    createChannelWebhook,
    createChannelWebhookWithToken,
    sendOrRecoverWebhookMessage
} = require('../lib/discordApi');
const { getSystemAssignmentForGuild } = require('./botTokenService');

const MAX_EMBED_BUILDERS = 16;
const MAX_BUTTONS = 5;
const MAX_SELECT_MENUS = 3;
const MAX_SELECT_OPTIONS = 25;
const MAX_CONTENT_LENGTH = 2000;
const MAX_EMBED_FIELDS = 25;
const REPLY_EMBED_FALLBACK_COLOR = '#2f3136';

const BUTTON_STYLE_TO_INT = {
    primary: 1,
    secondary: 2,
    success: 3,
    danger: 4,
    link: 5
};

async function broadcastEmbedBuildersState(guildId) {
    if (!guildId) return;
    try {
        const builders = await getGuildEmbedBuilders(guildId);
        broadcastGuildUpdate(guildId, 'embed', {
            embedBuilders: builders
        });
    } catch (error) {
        console.error('[embedBuilderService] Failed to broadcast embed builders:', error?.message || error);
    }
}

function coerceInlineFlag(value) {
    if (typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'number') {
        return value === 1;
    }
    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        if (!normalized) {
            return false;
        }
        if (['false', '0', 'no', 'off', 'break', 'block'].includes(normalized)) {
            return false;
        }
        return ['true', '1', 'yes', 'on', 'inline'].includes(normalized);
    }
    return false;
}

function coerceString(value, fallback = '') {
    if (value === null || value === undefined) return fallback;
    return String(value).trim();
}

function sanitizeReplyEmbed(embed, label) {
    if (!embed || typeof embed !== 'object') return null;

    const result = {
        title: coerceString(embed.title).slice(0, 256),
        description: coerceString(embed.description).slice(0, 4096),
        color: /^#?[0-9A-Fa-f]{6}$/.test(embed.color || '')
            ? (embed.color.startsWith('#') ? embed.color : `#${embed.color}`)
            : REPLY_EMBED_FALLBACK_COLOR,
        footerText: coerceString(embed.footerText).slice(0, 2048),
        footerIcon: coerceString(embed.footerIcon),
        authorName: coerceString(embed.authorName).slice(0, 256),
        authorIcon: coerceString(embed.authorIcon),
        thumbnail: coerceString(embed.thumbnail),
        image: coerceString(embed.image),
        fields: []
    };

    const fieldsRaw = Array.isArray(embed.fields) ? embed.fields.filter((field) => field && (field.name || field.value)) : [];
    if (fieldsRaw.length > MAX_EMBED_FIELDS) {
        throw new Error(`${label} reply embed can include at most ${MAX_EMBED_FIELDS} fields.`);
    }
    result.fields = fieldsRaw.map((field, index) => sanitizeEmbedField(field, index));

    const hasContent = Boolean(
        result.title
        || result.description
        || result.footerText
        || result.footerIcon
        || result.authorName
        || result.authorIcon
        || result.thumbnail
        || result.image
        || result.fields.length
    );

    if (!hasContent) return null;

    return result;
}

function normalizeEmoji(input) {
    if (!input || typeof input !== 'object') return null;
    const id = coerceString(input.id || input.emojiId || '', '').replace(/\s+/g, '');
    const name = coerceString(input.name, '');
    if (!id || !name) return null;
    return {
        id,
        name,
        animated: Boolean(input.animated)
    };
}

function sanitizeEmbedField(field, index) {
    if (!field || typeof field !== 'object') {
        throw new Error(`Embed field #${index + 1} is invalid.`);
    }

    const name = coerceString(field.name);
    if (!name) {
        throw new Error(`Embed field #${index + 1} requires a title.`);
    }
    if (name.length > 256) {
        throw new Error(`Embed field #${index + 1} title must be 256 characters or fewer.`);
    }

    const value = coerceString(field.value);
    if (!value) {
        throw new Error(`Embed field #${index + 1} requires a value.`);
    }
    if (value.length > 1024) {
        throw new Error(`Embed field #${index + 1} value must be 1024 characters or fewer.`);
    }

    return {
        name: name.slice(0, 256),
        value: value.slice(0, 1024),
        inline: coerceInlineFlag(field.inline)
    };
}

function sanitizeEmbedCore(embed = {}) {
    const enabled = Boolean(embed.enabled);
    const result = {
        enabled,
        title: coerceString(embed.title).slice(0, 256),
        description: coerceString(embed.description).slice(0, 4096),
        color: /^#?[0-9A-Fa-f]{6}$/.test(embed.color || '')
            ? embed.color.startsWith('#') ? embed.color : `#${embed.color}`
            : '#2f3136',
        footerText: coerceString(embed.footerText).slice(0, 2048),
        footerIcon: coerceString(embed.footerIcon),
        authorName: coerceString(embed.authorName).slice(0, 256),
        authorIcon: coerceString(embed.authorIcon),
        thumbnail: coerceString(embed.thumbnail),
        image: coerceString(embed.image),
        fields: []
    };

    const fieldsRaw = Array.isArray(embed.fields) ? embed.fields : [];
    if (fieldsRaw.length > MAX_EMBED_FIELDS) {
        throw new Error(`Maximum of ${MAX_EMBED_FIELDS} embed fields allowed.`);
    }
    result.fields = fieldsRaw.map((field, index) => sanitizeEmbedField(field, index));
    return result;
}

function sanitizeButton(button, index) {
    if (!button || typeof button !== 'object') {
        throw new Error(`Button #${index + 1} is invalid.`);
    }

    const label = coerceString(button.label);
    if (!label) {
        throw new Error(`Button #${index + 1} requires a label.`);
    }

    if (label.length > 80) {
        throw new Error(`Button #${index + 1} label must be 80 characters or fewer.`);
    }

    let style = BUTTON_STYLE_TO_INT[button.style] ? button.style : 'secondary';
    let action;
    if (['none', 'role', 'reply', 'link'].includes(button.action)) {
        action = button.action;
    } else if (button.action === 'channel') {
        action = 'reply';
    } else {
        action = 'none';
    }

    if (action === 'link' || style === 'link') {
        action = 'link';
        style = 'link';
    }

    const sanitized = {
        id: button.id || new mongoose.Types.ObjectId().toHexString(),
        label,
        style,
        action,
        targetId: null,
        url: null,
        replyMessage: '',
        replyEmbed: null,
        emoji: null
    };

    if (action === 'role') {
        const targetId = coerceString(button.targetId);
        if (!targetId) {
            throw new Error(`Button #${index + 1} requires a target role ID.`);
        }
        sanitized.targetId = targetId;
    } else {
        sanitized.targetId = null;
    }

    if (action === 'link') {
        const url = coerceString(button.url);
        if (!/^https?:\/\//.test(url)) {
            throw new Error(`Button #${index + 1} requires a valid URL when using the link style.`);
        }
        sanitized.url = url;
        sanitized.targetId = null;
        sanitized.emoji = null;
    } else {
        sanitized.url = null;
        sanitized.emoji = normalizeEmoji(button.emoji);
    }

    if (action === 'reply') {
        const replyMessage = coerceString(button.replyMessage);
        const replyEmbed = sanitizeReplyEmbed(button.replyEmbed, `Button #${index + 1}`);
        if (!replyMessage && !replyEmbed) {
            throw new Error(`Button #${index + 1} requires a reply message or reply embed.`);
        }
        sanitized.replyMessage = replyMessage ? replyMessage.slice(0, 2000) : '';
        sanitized.replyEmbed = replyEmbed;
    } else {
        sanitized.replyMessage = '';
        sanitized.replyEmbed = null;
    }

    return sanitized;
}

function sanitizeSelectOption(option, optionIndex) {
    if (!option || typeof option !== 'object') {
        throw new Error(`Select option #${optionIndex + 1} is invalid.`);
    }

    const label = coerceString(option.label);
    if (!label) {
        throw new Error(`Select option #${optionIndex + 1} requires a label.`);
    }
    if (label.length > 100) {
        throw new Error(`Select option #${optionIndex + 1} label must be 100 characters or fewer.`);
    }

    let action;
    if (option.action === 'reply' || option.action === 'role') {
        action = option.action;
    } else if (option.action === 'channel') {
        action = 'reply';
    } else {
        action = 'role';
    }

    const replyMessage = coerceString(option.replyMessage);
    const targetId = coerceString(option.targetId);

    if (action === 'role') {
        if (!targetId) {
            throw new Error(`Select option #${optionIndex + 1} requires a target role ID.`);
        }
        return {
            id: option.id || new mongoose.Types.ObjectId().toHexString(),
            label,
            replyMessage: '',
            action,
            targetId,
            emoji: normalizeEmoji(option.emoji)
        };
    }

    const replyEmbed = sanitizeReplyEmbed(option.replyEmbed, `Select option #${optionIndex + 1}`);

    if (!replyMessage && !replyEmbed) {
        throw new Error(`Select option #${optionIndex + 1} requires a reply message or reply embed.`);
    }

    return {
        id: option.id || new mongoose.Types.ObjectId().toHexString(),
        label,
        replyMessage: replyMessage ? replyMessage.slice(0, 2000) : '',
        replyEmbed,
        action,
        targetId: null,
        emoji: normalizeEmoji(option.emoji)
    };
}

function sanitizeSelectMenu(menu, index) {
    if (!menu || typeof menu !== 'object') {
        throw new Error(`Select menu #${index + 1} is invalid.`);
    }

    const placeholder = coerceString(menu.placeholder) || 'Choose an option';
    const options = Array.isArray(menu.options) ? menu.options : [];

    if (options.length === 0) {
        throw new Error(`Select menu #${index + 1} requires at least one option.`);
    }

    if (options.length > MAX_SELECT_OPTIONS) {
        throw new Error(`Select menu #${index + 1} cannot exceed ${MAX_SELECT_OPTIONS} options.`);
    }

    const sanitizedOptions = options.map((option, optionIndex) => sanitizeSelectOption(option, optionIndex));

    let minValues = Number(menu.minValues) || 1;
    let maxValues = Number(menu.maxValues) || 1;
    if (minValues < 1) minValues = 1;
    if (maxValues < 1) maxValues = 1;
    if (minValues > maxValues) minValues = maxValues;
    if (maxValues > sanitizedOptions.length) {
        maxValues = sanitizedOptions.length;
    }

    return {
        id: menu.id || new mongoose.Types.ObjectId().toHexString(),
        placeholder: placeholder.slice(0, 150),
        minValues,
        maxValues,
        options: sanitizedOptions
    };
}

function sanitizeBuilderPayload(payload = {}) {
    if (!payload || typeof payload !== 'object') {
        throw new Error('Embed builder payload is required.');
    }

    const name = coerceString(payload.name) || 'Untitled embed';
    const message = coerceString(payload.message);
    if (message.length > MAX_CONTENT_LENGTH) {
        throw new Error(`Message content must be ${MAX_CONTENT_LENGTH} characters or fewer.`);
    }

    const embed = sanitizeEmbedCore(payload.embed || {});

    const buttonsRaw = Array.isArray(payload.buttons) ? payload.buttons : [];
    if (buttonsRaw.length > MAX_BUTTONS) {
        throw new Error(`Maximum of ${MAX_BUTTONS} buttons allowed.`);
    }
    const buttons = buttonsRaw.map(sanitizeButton);

    const selectMenusRaw = Array.isArray(payload.selectMenus) ? payload.selectMenus : [];
    if (selectMenusRaw.length > MAX_SELECT_MENUS) {
        throw new Error(`Maximum of ${MAX_SELECT_MENUS} select menus allowed.`);
    }
    const selectMenus = selectMenusRaw.map(sanitizeSelectMenu);

    if (!message && !embed.enabled) {
        throw new Error('Provide message content or enable the embed.');
    }

    return {
        name: name.slice(0, 100),
        message,
        embed,
        buttons,
        selectMenus
    };
}

function formatBuilderForClient(builder) {
    if (!builder) return null;
    const plain = builder.toObject ? builder.toObject() : builder;
    return {
        id: String(plain._id),
        name: plain.name || 'Untitled embed',
        message: plain.message || '',
        embed: plain.embed || { enabled: false },
        buttons: Array.isArray(plain.buttons) ? plain.buttons : [],
        selectMenus: Array.isArray(plain.selectMenus) ? plain.selectMenus : [],
        lastMessage: plain.lastMessage || {},
        createdAt: plain.createdAt,
        updatedAt: plain.updatedAt
    };
}

async function getGuildEmbedBuilders(guildId) {
    const doc = await SystemModel.findOne({ guildId }, { embedBuilders: 1 }).lean();
    const builders = Array.isArray(doc?.embedBuilders) ? doc.embedBuilders : [];
    return builders.map((builder) => ({
        id: String(builder._id),
        name: builder.name || 'Untitled embed',
        message: builder.message || '',
        embed: builder.embed || { enabled: false },
        buttons: Array.isArray(builder.buttons) ? builder.buttons : [],
        selectMenus: Array.isArray(builder.selectMenus) ? builder.selectMenus : [],
        lastMessage: builder.lastMessage || {},
        createdAt: builder.createdAt,
        updatedAt: builder.updatedAt
    }));
}

async function createGuildEmbedBuilder(guildId, payload) {
    const sanitized = sanitizeBuilderPayload(payload);
    const doc = await SystemModel.findOne({ guildId });
    if (!doc) {
        throw new Error('Guild configuration not found.');
    }

    if (!Array.isArray(doc.embedBuilders)) {
        doc.embedBuilders = [];
    }

    if (doc.embedBuilders.length >= MAX_EMBED_BUILDERS) {
        throw new Error(`Maximum of ${MAX_EMBED_BUILDERS} embed builders reached.`);
    }

    const builder = doc.embedBuilders.create(sanitized);
    doc.embedBuilders.push(builder);
    await doc.save();
    await broadcastEmbedBuildersState(guildId);
    return formatBuilderForClient(builder);
}

async function updateGuildEmbedBuilder(guildId, builderId, payload) {
    const sanitized = sanitizeBuilderPayload(payload);
    const doc = await SystemModel.findOne({ guildId });
    if (!doc) {
        throw new Error('Guild configuration not found.');
    }

    const builder = doc.embedBuilders.id(builderId);
    if (!builder) {
        throw new Error('Embed builder not found.');
    }

    builder.name = sanitized.name;
    builder.message = sanitized.message;
    builder.embed = sanitized.embed;
    builder.buttons = sanitized.buttons;
    builder.selectMenus = sanitized.selectMenus;
    builder.updatedAt = new Date();

    await doc.save();
    await broadcastEmbedBuildersState(guildId);
    return formatBuilderForClient(builder);
}

async function deleteGuildEmbedBuilder(guildId, builderId) {
    const doc = await SystemModel.findOne({ guildId });
    if (!doc) {
        throw new Error('Guild configuration not found.');
    }
    const builder = doc.embedBuilders.id(builderId);
    if (!builder) {
        throw new Error('Embed builder not found.');
    }
    builder.remove();
    await doc.save();
    await broadcastEmbedBuildersState(guildId);
    return true;
}

function buildEmbedPayload(builderEmbed) {
    if (!builderEmbed || !builderEmbed.enabled) {
        return null;
    }
    const colorInt = parseInt(builderEmbed.color.replace('#', ''), 16) || 0;
    const embed = {
        title: coerceString(builderEmbed.title) || undefined,
        description: coerceString(builderEmbed.description) || undefined,
        color: colorInt,
        footer: builderEmbed.footerText
            ? {
                text: builderEmbed.footerText,
                icon_url: coerceString(builderEmbed.footerIcon) || undefined
            }
            : undefined,
        author: builderEmbed.authorName
            ? {
                name: builderEmbed.authorName,
                icon_url: coerceString(builderEmbed.authorIcon) || undefined
            }
            : undefined,
        thumbnail: builderEmbed.thumbnail
            ? { url: builderEmbed.thumbnail }
            : undefined,
        image: builderEmbed.image
            ? { url: builderEmbed.image }
            : undefined
    };

    if (Array.isArray(builderEmbed.fields) && builderEmbed.fields.length) {
        embed.fields = builderEmbed.fields.slice(0, MAX_EMBED_FIELDS).map((field) => ({
            name: field.name,
            value: field.value,
            inline: coerceInlineFlag(field.inline)
        }));
    }
    return embed;
}

function buildComponentsPayload(builderId, buttons, selectMenus) {
    const components = [];

    if (Array.isArray(buttons) && buttons.length) {
        const actionRow = {
            type: 1,
            components: buttons.slice(0, MAX_BUTTONS).map((button) => {
                const styleInt = BUTTON_STYLE_TO_INT[button.style] || 2;
                const base = {
                    type: 2,
                    style: styleInt,
                    label: button.label,
                    emoji: button.emoji ? {
                        id: button.emoji.id,
                        name: button.emoji.name,
                        animated: Boolean(button.emoji.animated)
                    } : undefined,
                    disabled: false
                };

                if (styleInt === 5) {
                    base.url = button.url;
                } else {
                    base.custom_id = `embed:${builderId}:btn:${button.id}`;
                }

                return base;
            })
        };
        components.push(actionRow);
    }

    if (Array.isArray(selectMenus) && selectMenus.length) {
        selectMenus.slice(0, MAX_SELECT_MENUS).forEach((menu) => {
            components.push({
                type: 1,
                components: [
                    {
                        type: 3,
                        custom_id: `embed:${builderId}:sel:${menu.id}`,
                        placeholder: menu.placeholder,
                        min_values: menu.minValues,
                        max_values: menu.maxValues,
                        options: menu.options.map((option) => ({
                            label: option.label,
                            value: option.id,
                            description: undefined,
                            emoji: option.emoji ? {
                                id: option.emoji.id,
                                name: option.emoji.name,
                                animated: Boolean(option.emoji.animated)
                            } : undefined
                        }))
                    }
                ]
            });
        });
    }

    return components;
}

function resolveGuildIconUrl(guild) {
    if (!guild || !guild.icon) return undefined;
    const extension = guild.icon.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${extension}`;
}

async function sendEmbedBuilderToChannel(guildId, builderId, channelId) {
    if (!channelId) {
        throw new Error('Channel ID is required.');
    }

    const doc = await SystemModel.findOne({ guildId });
    if (!doc) {
        throw new Error('Guild configuration not found.');
    }

    const builder = doc.embedBuilders.id(builderId);
    if (!builder) {
        throw new Error('Embed builder not found.');
    }

    if (!builder.message && !builder.embed?.enabled) {
        throw new Error('This embed builder has no content to send.');
    }

    const botAssignment = await getSystemAssignmentForGuild(guildId);
    const botToken = botAssignment?.token;

    if (!botToken) {
        throw new Error('No bot token assigned to this guild.');
    }

    const guild = await getGuildWithToken(botToken, guildId) || await getGuild(guildId);

    let webhookId = builder.lastMessage?.webhookId || null;
    let webhookToken = builder.lastMessage?.webhookToken || null;
    let messageId = builder.lastMessage?.messageId || null;
    let existingChannelId = builder.lastMessage?.channelId || null;

    const needsNewWebhook = !webhookId || !webhookToken || existingChannelId !== channelId;
    if (needsNewWebhook) {
        const webhook = await createChannelWebhookWithToken(botToken, channelId, builder.name || 'Vice Store Embed');
        webhookId = webhook.id;
        webhookToken = webhook.token;
        messageId = null;
        existingChannelId = channelId;
    }

    const embedPayload = buildEmbedPayload(builder.embed);
    const componentsPayload = buildComponentsPayload(builderId, builder.buttons, builder.selectMenus);

    const payload = {
        content: builder.message || undefined,
        embeds: embedPayload ? [embedPayload] : [],
        components: componentsPayload,
        username: guild?.name || 'Vice Store',
        avatar_url: resolveGuildIconUrl(guild)
    };

    const delivery = await sendOrRecoverWebhookMessage({
        webhookId,
        webhookToken,
        messageId,
        payload,
        createWebhook: () => createChannelWebhookWithToken(botToken, channelId, builder.name || 'Vice Store Embed')
    });
    webhookId = delivery.webhookId;
    webhookToken = delivery.webhookToken;
    messageId = delivery.messageId;

    builder.lastMessage = {
        channelId,
        webhookId,
        webhookToken,
        messageId,
        lastSentAt: new Date()
    };

    await doc.save();
    await broadcastEmbedBuildersState(guildId);

    return {
        webhookId,
        messageId,
        channelId,
        sentAt: builder.lastMessage.lastSentAt
    };
}

module.exports = {
    getGuildEmbedBuilders,
    createGuildEmbedBuilder,
    updateGuildEmbedBuilder,
    deleteGuildEmbedBuilder,
    sendEmbedBuilderToChannel,
    MAX_EMBED_BUILDERS,
    MAX_BUTTONS,
    MAX_SELECT_MENUS,
    MAX_SELECT_OPTIONS
};
