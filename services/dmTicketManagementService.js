const crypto = require('crypto');
const mongoose = require('mongoose');
const DmTicketCollection = require('../models/dmTicketCollection');
const DmTicketPanel = require('../models/dmTicketPanel');
const DmTicket = require('../models/dmTicket');
const DmTicketMessage = require('../models/dmTicketMessage');
const DmTicketCommand = require('../models/dmTicketCommand');
const DmTicketEvent = require('../models/dmTicketEvent');
const DmTicketAudit = require('../models/dmTicketAudit');
const { getDmTicketAssignmentForGuild } = require('./botTokenService');
const {
    sendChannelMessageWithToken,
    editChannelMessageWithToken,
    getGuildChannelsWithToken,
    getGuildRolesWithToken,
    getGuildEmojisWithToken
} = require('../lib/discordApi');
const {
    resolveTicketAccess,
    hasPermission,
    getCollectionScope,
    invalidateTicketAccess
} = require('./ticketAccessService');
const { buildTranscriptHtml } = require('./dmTicketTranscriptService');

const BUTTON_STYLE = Object.freeze({ Primary: 1, Secondary: 2, Success: 3, Danger: 4 });
const ACTIVE_STATUSES = ['opening', 'open', 'claimed'];
const DEFAULT_MAX_OPEN_TICKETS = 20;

function cleanString(value, max, fallback = '') {
    const normalized = typeof value === 'string' ? value.trim() : '';
    return (normalized || fallback).slice(0, max);
}

function cleanMaxOpenTickets(value) {
    if (value === undefined || value === null || value === '') return DEFAULT_MAX_OPEN_TICKETS;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
        const error = new Error('Maximum open tickets must be a whole number from 1 to 100.');
        error.statusCode = 400;
        throw error;
    }
    return parsed;
}

function cleanReopenCooldownMinutes(value) {
    if (value === undefined || value === null || value === '') return 0;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || (parsed !== 0 && (parsed < 5 || parsed > 20160))) {
        const error = new Error('Reopen wait must be disabled or one of the supported values from 5 minutes to 14 days.');
        error.statusCode = 400;
        throw error;
    }
    return parsed;
}

function cleanIds(values, max = 100) {
    return Array.from(new Set((Array.isArray(values) ? values : [])
        .map((value) => String(value || '').trim())
        .filter((value) => /^\d{17,20}$/.test(value))))
        .slice(0, max);
}

function cleanObjectIds(values, max = 25) {
    return Array.from(new Set((Array.isArray(values) ? values : [])
        .map((value) => String(value || '').trim())
        .filter((value) => mongoose.isValidObjectId(value))))
        .slice(0, max);
}

function normalizeColor(value, fallback = '#6874e8') {
    const text = String(value || '').trim();
    return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : fallback;
}

function safeHttpsUrl(value) {
    const text = String(value || '').trim();
    if (!text) return null;
    // These values are resolved by the worker at send time. Keeping the
    // token here lets an embed use the member or guild's live Discord image.
    if (/^\[(?:guildicon|guildbanner|useravatar)\]$/i.test(text)) return text;
    try {
        const parsed = new URL(text);
        return parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch (_) {
        return null;
    }
}

function cleanMessageConfig(value, defaults) {
    const source = value && typeof value === 'object' ? value : {};
    const legacyEmbed = {
        title: cleanString(source.title, 256, defaults.title),
        description: cleanString(source.description, 4000, defaults.description),
        color: normalizeColor(source.color, defaults.color)
    };
    const embed = cleanEmbed(source.embed) || cleanEmbed(legacyEmbed) || legacyEmbed;
    return {
        // Keep the legacy fields so existing collections remain compatible
        // with workers that have not restarted yet. New workers use mode,
        // content and the complete embed definition.
        mode: source.mode === 'message' ? 'message' : 'embed',
        content: cleanString(source.content, 2000),
        embed,
        ...legacyEmbed
    };
}

function cleanCollectionEmoji(value) {
    if (!value || typeof value !== 'object') return null;
    const id = /^\d{17,20}$/.test(String(value.id || '')) ? String(value.id) : '';
    const name = cleanString(value.name, 100);
    return id && name ? { id, name, animated: Boolean(value.animated) } : null;
}

function cleanCollectionPayload(payload = {}) {
    return {
        name: cleanString(payload.name, 80, 'New DM collection'),
        description: cleanString(payload.description, 500),
        emoji: cleanCollectionEmoji(payload.emoji),
        enabled: payload.enabled !== false,
        max_open_tickets: cleanMaxOpenTickets(payload.max_open_tickets),
        reopen_cooldown_minutes: cleanReopenCooldownMinutes(payload.reopen_cooldown_minutes),
        allowed_role_ids: cleanIds(payload.allowed_role_ids),
        support_role_ids: cleanIds(payload.support_role_ids),
        manager_role_ids: cleanIds(payload.manager_role_ids),
        log_channel_id: /^\d{17,20}$/.test(String(payload.log_channel_id || ''))
            ? String(payload.log_channel_id)
            : null,
        open_log_channel_id: /^\d{17,20}$/.test(String(payload.open_log_channel_id || ''))
            ? String(payload.open_log_channel_id)
            : null,
        open_log_enabled: payload.open_log_enabled !== false,
        opening_message: cleanMessageConfig(payload.opening_message, {
            title: 'Ticket opened',
            description: 'Your ticket is open. A staff member will reply here soon.',
            color: '#6874e8'
        }),
        claimed_message: cleanMessageConfig(payload.claimed_message, {
            title: 'Ticket claimed',
            description: '[staff] has claimed your ticket.',
            color: '#22c55e'
        }),
        closed_message: cleanMessageConfig(payload.closed_message, {
            title: 'Ticket closed',
            description: 'Your ticket has been closed.\nReason: [reason]',
            color: '#ef4444'
        })
    };
}

function cleanEmbed(value) {
    if (!value || typeof value !== 'object') return null;
    const title = cleanString(value.title, 256);
    const description = cleanString(value.description, 4096);
    const image = safeHttpsUrl(value.image?.url || value.image);
    const thumbnail = safeHttpsUrl(value.thumbnail?.url || value.thumbnail);
    const footerText = cleanString(value.footerText || value.footer?.text || value.footer, 2048);
    const footerIcon = safeHttpsUrl(value.footerIcon || value.footer?.icon_url);
    const authorName = cleanString(value.authorName || value.author?.name, 256);
    const authorIcon = safeHttpsUrl(value.authorIcon || value.author?.icon_url);
    const fields = (Array.isArray(value.fields) ? value.fields : []).slice(0, 25).map((field) => ({
        name: cleanString(field?.name, 256),
        value: cleanString(field?.value, 1024),
        inline: field?.inline === true
    })).filter((field) => field.name && field.value);
    let color = value.color;
    if (String(color ?? '').trim() && Number.isInteger(Number(color))) color = `#${Number(color).toString(16).padStart(6, '0').slice(-6)}`;
    if (!title && !description && !image && !thumbnail && !footerText && !authorName && !fields.length) return null;
    return {
        enabled: true,
        title,
        description,
        color: normalizeColor(color),
        image: image || '',
        thumbnail: thumbnail || '',
        footerText,
        footerIcon: footerIcon || '',
        authorName,
        authorIcon: authorIcon || '',
        fields
    };
}

function buildDiscordEmbed(value) {
    const embed = cleanEmbed(value);
    if (!embed) return null;
    return {
        title: embed.title || undefined,
        description: embed.description || undefined,
        color: parseInt(embed.color.slice(1), 16),
        author: embed.authorName ? { name: embed.authorName, icon_url: embed.authorIcon || undefined } : undefined,
        thumbnail: embed.thumbnail ? { url: embed.thumbnail } : undefined,
        image: embed.image ? { url: embed.image } : undefined,
        fields: embed.fields.length ? embed.fields : undefined,
        footer: embed.footerText ? { text: embed.footerText, icon_url: embed.footerIcon || undefined } : undefined
    };
}

function cleanPanelPayload(payload = {}) {
    const triggerType = payload.trigger_type === 'select' ? 'select' : 'button';
    const buttonStyle = Object.hasOwn(BUTTON_STYLE, payload.button_style) ? payload.button_style : 'Primary';
    return {
        name: cleanString(payload.name, 80, 'DM ticket panel'),
        channel_id: /^\d{17,20}$/.test(String(payload.channel_id || '')) ? String(payload.channel_id) : null,
        trigger_type: triggerType,
        collection_ids: cleanObjectIds(payload.collection_ids, 25),
        placeholder: cleanString(payload.placeholder, 150, 'Choose a department'),
        button_style: buttonStyle,
        content: cleanString(payload.content, 2000),
        embed: cleanEmbed(payload.embed)
    };
}

function serializeCollection(doc) {
    const item = doc?.toObject ? doc.toObject() : doc;
    return item ? { ...item, id: String(item._id), _id: undefined } : null;
}

function serializePanel(doc) {
    const item = doc?.toObject ? doc.toObject() : doc;
    return item ? { ...item, id: String(item._id), _id: undefined } : null;
}

function serializeTicket(doc) {
    const item = doc?.toObject ? doc.toObject() : doc;
    if (!item) return null;
    return {
        id: String(item._id),
        guildId: item.guild_id,
        collectionId: item.collection_id,
        collectionName: item.collection_name,
        user: { id: item.user_id, name: item.user_name, avatar: item.user_avatar },
        status: item.status,
        claimedBy: item.claimed_by ? {
            id: item.claimed_by,
            name: item.claimed_by_name,
            avatar: item.claimed_by_avatar
        } : null,
        openedAt: item.opened_at || item.createdAt,
        claimedAt: item.claimed_at,
        lastMessageAt: item.last_message_at,
        closedAt: item.closed_at,
        closedBy: item.closed_by ? { id: item.closed_by, name: item.closed_by_name } : null,
        closeReason: item.close_reason,
        firstResponseMs: item.first_response_ms,
        resolutionMs: item.resolution_ms,
        messageCount: item.message_count || 0,
        stateVersion: item.state_version || 0,
        log: item.log_message_id ? {
            channelId: item.log_channel_id,
            messageId: item.log_message_id,
            archivedAt: item.log_archived_at
        } : null,
        logError: item.log_error || null
    };
}

function serializeMessage(doc) {
    const item = doc?.toObject ? doc.toObject() : doc;
    return item ? {
        id: String(item._id),
        direction: item.direction,
        author: { id: item.author_id, name: item.author_name, avatar: item.author_avatar },
        content: item.deleted_at ? '' : item.content,
        attachments: item.deleted_at ? [] : (item.attachments || []).map((attachment) => ({
            id: attachment.id,
            name: attachment.name,
            contentType: attachment.content_type,
            size: attachment.size,
            storageId: attachment.storage_id,
            available: Boolean(attachment.storage_id)
        })),
        deliveryStatus: item.delivery_status,
        editedAt: item.edited_at,
        deletedAt: item.deleted_at,
        createdAt: item.createdAt
    } : null;
}

async function dmAssignment(guildId) {
    const assignment = await getDmTicketAssignmentForGuild(guildId);
    if (!assignment?.token || !assignment?.clientId) {
        const error = new Error('An active TicketV2 bot must be assigned to this server first.');
        error.statusCode = 503;
        throw error;
    }
    return assignment;
}

async function validateCollectionResources(guildId, cleaned) {
    if (!cleaned.log_channel_id) {
        const error = new Error('Choose a Discord save-log channel for this DM collection.');
        error.statusCode = 400;
        throw error;
    }
    const assignment = await dmAssignment(guildId);
    const [roles, channels, emojis] = await Promise.all([
        getGuildRolesWithToken(assignment.token, String(guildId)),
        getGuildChannelsWithToken(assignment.token, String(guildId)),
        getGuildEmojisWithToken(assignment.token, String(guildId))
    ]);
    const roleIds = new Set((roles || []).map((role) => String(role.id)));
    const configuredRoleIds = [
        ...cleaned.allowed_role_ids,
        ...cleaned.support_role_ids,
        ...cleaned.manager_role_ids
    ];
    if (configuredRoleIds.some((roleId) => !roleIds.has(roleId))) {
        const error = new Error('One or more selected Discord roles no longer exist in this server.');
        error.statusCode = 400;
        throw error;
    }
    if (cleaned.emoji?.id && !(emojis || []).some((emoji) => String(emoji.id) === cleaned.emoji.id)) {
        const error = new Error('The selected collection emoji no longer exists in this server. Choose another emoji or remove it.');
        error.statusCode = 400;
        throw error;
    }
    const logChannel = (channels || []).find((channel) => String(channel.id) === cleaned.log_channel_id);
    if (!logChannel || ![0, 5].includes(Number(logChannel.type))) {
        const error = new Error('Choose a valid text channel for DM ticket transcripts.');
        error.statusCode = 400;
        throw error;
    }
    if (cleaned.open_log_channel_id) {
        const openLogChannel = (channels || []).find((channel) => String(channel.id) === cleaned.open_log_channel_id);
        if (!openLogChannel || ![0, 5].includes(Number(openLogChannel.type))) {
            const error = new Error('Choose a valid text channel for DM ticket opened notifications.');
            error.statusCode = 400;
            throw error;
        }
    }
}

async function validatePanelChannel(guildId, channelId) {
    const assignment = await dmAssignment(guildId);
    const channels = await getGuildChannelsWithToken(assignment.token, String(guildId));
    const channel = (channels || []).find((entry) => String(entry.id) === String(channelId));
    if (!channel || ![0, 5].includes(Number(channel.type))) {
        const error = new Error('Choose a valid text channel for this DM panel.');
        error.statusCode = 400;
        throw error;
    }
}

async function listCollections(guildId, { includeArchived = false } = {}) {
    const query = { guild_id: String(guildId) };
    if (!includeArchived) query.archived = { $ne: true };
    const docs = await DmTicketCollection.find(query).sort({ createdAt: 1 }).lean();
    return docs.map(serializeCollection);
}

async function createCollection(guildId, payload, actor) {
    const cleaned = cleanCollectionPayload(payload);
    await validateCollectionResources(guildId, cleaned);
    const doc = await DmTicketCollection.create({
        guild_id: String(guildId),
        ...cleaned,
        created_by: String(actor.id),
        updated_by: String(actor.id)
    });
    invalidateTicketAccess(guildId);
    await Promise.all([
        DmTicketAudit.create({ guild_id: guildId, collection_id: String(doc._id), actor_id: actor.id, actor_name: actor.name, action: 'rbac.collection_created' }),
        DmTicketEvent.create({ guild_id: guildId, collection_id: String(doc._id), type: 'rbac.changed', payload: { collectionId: String(doc._id) } })
    ]);
    return serializeCollection(doc);
}

async function updateCollection(guildId, collectionId, payload, actor) {
    const cleaned = cleanCollectionPayload(payload);
    await validateCollectionResources(guildId, cleaned);
    const doc = await DmTicketCollection.findOneAndUpdate(
        { _id: collectionId, guild_id: String(guildId), archived: { $ne: true } },
        { $set: { ...cleaned, updated_by: String(actor.id) } },
        { new: true, runValidators: true }
    );
    if (!doc) return null;
    invalidateTicketAccess(guildId);
    await Promise.all([
        DmTicketAudit.create({ guild_id: guildId, collection_id: String(doc._id), actor_id: actor.id, actor_name: actor.name, action: 'rbac.collection_updated' }),
        DmTicketEvent.create({ guild_id: guildId, collection_id: String(doc._id), type: 'rbac.changed', payload: { collectionId: String(doc._id) } })
    ]);
    return serializeCollection(doc);
}

async function archiveCollection(guildId, collectionId, actor) {
    if (!mongoose.isValidObjectId(collectionId)) {
        const error = new Error('Invalid DM collection.');
        error.statusCode = 400;
        throw error;
    }
    const activeCount = await DmTicket.countDocuments({
        guild_id: String(guildId),
        collection_id: String(collectionId),
        status: { $in: ACTIVE_STATUSES }
    });
    if (activeCount > 0) {
        const error = new Error('Close active tickets in this collection before deleting it.');
        error.statusCode = 409;
        throw error;
    }
    const doc = await DmTicketCollection.findOneAndUpdate(
        { _id: collectionId, guild_id: String(guildId) },
        { $set: { archived: true, enabled: false, updated_by: String(actor.id) } },
        { new: true }
    );
    if (!doc) return false;
    await DmTicketPanel.updateMany(
        { guild_id: String(guildId), collection_ids: String(collectionId) },
        { $pull: { collection_ids: String(collectionId) } }
    );
    invalidateTicketAccess(guildId);
    await DmTicketAudit.create({ guild_id: guildId, collection_id: String(collectionId), actor_id: actor.id, actor_name: actor.name, action: 'rbac.collection_archived' });
    return true;
}

async function listPanels(guildId) {
    const docs = await DmTicketPanel.find({ guild_id: String(guildId) }).sort({ createdAt: -1 }).lean();
    return docs.map(serializePanel);
}

async function savePanel(guildId, panelId, payload, actor) {
    if (panelId && !mongoose.isValidObjectId(panelId)) {
        const error = new Error('Invalid DM panel.');
        error.statusCode = 400;
        throw error;
    }
    const cleaned = cleanPanelPayload(payload);
    if (!cleaned.channel_id) {
        const error = new Error('Choose a Discord channel for this panel.');
        error.statusCode = 400;
        throw error;
    }
    if (!cleaned.collection_ids.length) {
        const error = new Error('Choose at least one DM collection.');
        error.statusCode = 400;
        throw error;
    }
    await validatePanelChannel(guildId, cleaned.channel_id);
    const collectionCount = await DmTicketCollection.countDocuments({
        _id: { $in: cleaned.collection_ids },
        guild_id: String(guildId),
        archived: { $ne: true }
    });
    if (collectionCount !== cleaned.collection_ids.length) {
        const error = new Error('One or more selected DM collections are invalid.');
        error.statusCode = 400;
        throw error;
    }
    if (panelId) {
        const doc = await DmTicketPanel.findOneAndUpdate(
            { _id: panelId, guild_id: String(guildId) },
            { $set: { ...cleaned, updated_by: String(actor.id) } },
            { new: true, runValidators: true }
        );
        return serializePanel(doc);
    }
    const doc = await DmTicketPanel.create({
        guild_id: String(guildId),
        ...cleaned,
        created_by: String(actor.id),
        updated_by: String(actor.id)
    });
    return serializePanel(doc);
}

async function deletePanel(guildId, panelId) {
    if (!mongoose.isValidObjectId(panelId)) return false;
    const result = await DmTicketPanel.deleteOne({ _id: panelId, guild_id: String(guildId) });
    return result.deletedCount > 0;
}

function resolveLiveCollectionEmoji(collection, emojis) {
    const stored = collection?.emoji;
    if (!stored?.id) return null;
    const live = (emojis || []).find((emoji) => String(emoji.id) === String(stored.id));
    if (!live?.id || !live?.name) return null;
    return { id: String(live.id), name: String(live.name), animated: Boolean(live.animated) };
}

function buildPanelComponents(panel, collections, emojis = []) {
    if (panel.trigger_type === 'select') {
        return [{
            type: 1,
            components: [{
                type: 3,
                custom_id: `dm_ticket_select:${panel._id}`,
                placeholder: panel.placeholder || 'Choose a department',
                min_values: 1,
                max_values: 1,
                options: collections.map((collection) => ({
                    label: collection.name.slice(0, 100),
                    description: (collection.description || 'Open a private DM ticket').slice(0, 100),
                    value: String(collection._id),
                    ...(resolveLiveCollectionEmoji(collection, emojis) ? { emoji: resolveLiveCollectionEmoji(collection, emojis) } : {})
                }))
            }]
        }];
    }

    const rows = [];
    for (let index = 0; index < collections.length; index += 5) {
        rows.push({
            type: 1,
            components: collections.slice(index, index + 5).map((collection) => ({
                type: 2,
                custom_id: `dm_ticket_open:${panel._id}:${collection._id}`,
                label: collection.name.slice(0, 80),
                style: BUTTON_STYLE[panel.button_style] || BUTTON_STYLE.Primary,
                ...(resolveLiveCollectionEmoji(collection, emojis) ? { emoji: resolveLiveCollectionEmoji(collection, emojis) } : {})
            }))
        });
    }
    return rows;
}

async function publishPanel(guildId, panelId) {
    if (!mongoose.isValidObjectId(panelId)) return null;
    const panel = await DmTicketPanel.findOne({ _id: panelId, guild_id: String(guildId) });
    if (!panel) return null;
    const collections = await DmTicketCollection.find({
        _id: { $in: panel.collection_ids },
        guild_id: String(guildId),
        enabled: true,
        archived: { $ne: true }
    }).sort({ createdAt: 1 }).lean();
    if (!collections.length) {
        const error = new Error('This panel has no enabled DM collections.');
        error.statusCode = 400;
        throw error;
    }
    const assignment = await dmAssignment(guildId);
    let liveEmojis = [];
    try {
        liveEmojis = await getGuildEmojisWithToken(assignment.token, String(guildId));
    } catch (error) {
        console.warn('[dm-ticket-management] Could not refresh guild emojis; publishing without collection emojis.', error.message);
    }
    const discordEmbed = buildDiscordEmbed(panel.embed);
    const payload = {
        content: panel.content || (discordEmbed ? undefined : 'Choose a DM ticket collection below.'),
        embeds: discordEmbed ? [discordEmbed] : undefined,
        components: buildPanelComponents(panel, collections, liveEmojis),
        allowed_mentions: { parse: [] }
    };
    let message;
    if (panel.message_id) {
        try {
            message = await editChannelMessageWithToken(assignment.token, panel.channel_id, panel.message_id, payload);
        } catch (error) {
            if (![404, 403].includes(error.response?.status)) throw error;
            message = await sendChannelMessageWithToken(assignment.token, panel.channel_id, payload);
        }
    } else {
        message = await sendChannelMessageWithToken(assignment.token, panel.channel_id, payload);
    }
    panel.message_id = message.id;
    panel.published_at = new Date();
    await panel.save();
    return serializePanel(panel);
}

function buildVisibilityQuery(access) {
    if (access.canConfigure || access.isTicketOwner || access.isGuildAdmin) return {};
    const allIds = access.collections
        .filter((entry) => entry.permissions.includes('ticket.view.all'))
        .map((entry) => entry.collectionId);
    const assignedIds = access.collections
        .filter((entry) => entry.permissions.includes('ticket.view.assigned') && !allIds.includes(entry.collectionId))
        .map((entry) => entry.collectionId);
    const branches = [];
    if (allIds.length) branches.push({ collection_id: { $in: allIds } });
    if (assignedIds.length) {
        branches.push({
            collection_id: { $in: assignedIds },
            $or: [
                { status: 'open' },
                { claimed_by: access.userId }
            ]
        });
    }
    return branches.length ? { $or: branches } : { _id: null };
}

function canViewTicket(access, ticket) {
    if (!access?.any || !ticket) return false;
    if (access.canConfigure || access.isTicketOwner || access.isGuildAdmin) return true;
    if (hasPermission(access, 'ticket.view.all', ticket.collection_id)) return true;
    return hasPermission(access, 'ticket.view.assigned', ticket.collection_id)
        && (ticket.status === 'open' || String(ticket.claimed_by || '') === String(access.userId));
}

async function listTickets(guildId, access, filters = {}) {
    const limit = Math.min(Math.max(Number(filters.limit) || 30, 1), 100);
    const page = Math.max(Number(filters.page) || 1, 1);
    const query = { guild_id: String(guildId), ...buildVisibilityQuery(access) };
    if (mongoose.isValidObjectId(filters.collectionId)) query.collection_id = String(filters.collectionId);
    if (filters.status === 'unclaimed') query.status = 'open';
    else if (filters.status === 'mine') {
        query.status = 'claimed';
        query.claimed_by = String(access.userId);
    } else if (['open', 'claimed', 'closed'].includes(filters.status)) query.status = filters.status;
    else query.status = { $in: ['open', 'claimed'] };
    if (filters.search) {
        const escaped = String(filters.search).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (escaped) query.$and = [{ $or: [{ user_name: new RegExp(escaped, 'i') }, { user_id: escaped }] }];
    }
    const [docs, total] = await Promise.all([
        DmTicket.find(query).sort({ last_message_at: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        DmTicket.countDocuments(query)
    ]);
    return { tickets: docs.map(serializeTicket), page, pages: Math.max(1, Math.ceil(total / limit)), total };
}

async function getTicket(guildId, ticketId, access) {
    if (!mongoose.isValidObjectId(ticketId)) return null;
    const ticket = await DmTicket.findOne({ _id: ticketId, guild_id: String(guildId) }).lean();
    return canViewTicket(access, ticket) ? serializeTicket(ticket) : null;
}

async function listMessages(guildId, ticketId, access, { before = null, limit = 50 } = {}) {
    if (!mongoose.isValidObjectId(ticketId)) return null;
    const ticket = await DmTicket.findOne({ _id: ticketId, guild_id: String(guildId) }).lean();
    if (!canViewTicket(access, ticket)) return null;
    const query = { ticket_id: ticket._id, guild_id: String(guildId) };
    if (before && mongoose.isValidObjectId(before)) query._id = { $lt: before };
    const size = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const docs = await DmTicketMessage.find(query).sort({ _id: -1 }).limit(size).lean();
    return {
        messages: docs.reverse().map(serializeMessage),
        nextCursor: docs.length === size ? String(docs[0]._id) : null
    };
}

function actorFromUser(user, access) {
    return {
        id: String(user.id),
        name: access?.member?.displayName || user.globalName || user.username || String(user.id),
        avatar: user.avatar || null
    };
}

function requireActionPermission(access, ticket, permission, { ownerOnly = false } = {}) {
    if (!canViewTicket(access, ticket) || !hasPermission(access, permission, ticket.collection_id)) return false;
    if (!ownerOnly || access.canConfigure || access.isTicketOwner || access.isGuildAdmin || hasPermission(access, 'ticket.view.all', ticket.collection_id)) return true;
    return String(ticket.claimed_by || '') === String(access.userId);
}

function canReplyToTicket(access, ticket) {
    return requireActionPermission(access, ticket, 'ticket.reply', { ownerOnly: true });
}

async function enqueueCommand({ guildId, ticketId, type, payload = {}, user, access, idempotencyKey }) {
    if (!mongoose.isValidObjectId(ticketId)) {
        const error = new Error('Ticket not found.');
        error.statusCode = 404;
        throw error;
    }
    const ticket = await DmTicket.findOne({ _id: ticketId, guild_id: String(guildId) }).lean();
    if (!ticket) {
        const error = new Error('Ticket not found.');
        error.statusCode = 404;
        throw error;
    }
    if (!ticket.bot_client_id) {
        const error = new Error('This ticket is missing its worker assignment and cannot be changed safely.');
        error.statusCode = 409;
        throw error;
    }
    const permissionByType = {
        claim: ['ticket.claim', false],
        reply: ['ticket.reply', true],
        close: ['ticket.close', true],
        transfer: ['ticket.transfer', false],
        archive: ['ticket.transcript', true]
    };
    const [permission, ownerOnly] = permissionByType[type] || [];
    if (!permission || !requireActionPermission(access, ticket, permission, { ownerOnly })) {
        const error = new Error('You do not have permission to perform this action.');
        error.statusCode = 403;
        throw error;
    }
    if (type === 'reply') {
        const content = cleanString(payload.content, 12000);
        const attachments = (Array.isArray(payload.attachments) ? payload.attachments : []).slice(0, 10).map((attachment) => ({
            storage_id: mongoose.isValidObjectId(attachment?.storage_id || attachment?.storageId)
                ? String(attachment.storage_id || attachment.storageId)
                : null,
            name: cleanString(attachment?.name, 180),
            content_type: cleanString(attachment?.content_type || attachment?.contentType, 120),
            size: Math.max(0, Number(attachment?.size) || 0)
        })).filter((attachment) => attachment.storage_id && attachment.size <= 8 * 1024 * 1024);
        if (!content && !attachments.length) {
            const error = new Error('Write a message before sending.');
            error.statusCode = 400;
            throw error;
        }
        payload = { content, attachments };
    }
    if (type === 'close') payload = { reason: cleanString(payload.reason, 500, 'Closed by staff') };
    if (type === 'transfer') {
        const targetId = String(payload.staffUserId || '').trim();
        if (!/^\d{17,20}$/.test(targetId)) {
            const error = new Error('Choose a valid staff member.');
            error.statusCode = 400;
            throw error;
        }
        const targetAccess = await resolveTicketAccess(targetId, guildId, { force: true });
        if (!hasPermission(targetAccess, 'ticket.claim', ticket.collection_id)) {
            const error = new Error('The selected member is not staff for this collection.');
            error.statusCode = 400;
            throw error;
        }
        payload = { staffUserId: targetId, staffName: targetAccess.member?.displayName || targetId };
    }
    const actor = actorFromUser(user, access);
    const key = cleanString(idempotencyKey, 160) || `${type}:${ticketId}:${actor.id}:${crypto.randomUUID()}`;
    try {
        const command = await DmTicketCommand.create({
            guild_id: String(guildId),
            bot_client_id: ticket.bot_client_id,
            collection_id: ticket.collection_id,
            ticket_id: ticket._id,
            type,
            actor_id: actor.id,
            actor_name: actor.name,
            actor_avatar: actor.avatar,
            payload,
            idempotency_key: key
        });
        return command.toObject();
    } catch (error) {
        if (error?.code !== 11000) throw error;
        const existing = await DmTicketCommand.findOne({
            idempotency_key: key,
            guild_id: String(guildId),
            ticket_id: ticket._id,
            actor_id: actor.id,
            type
        }).lean();
        if (existing) return existing;
        const conflict = new Error('This request identifier was already used for a different ticket action.');
        conflict.statusCode = 409;
        throw conflict;
    }
}

async function waitForCommand(commandId, timeoutMs = 5500) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const command = await DmTicketCommand.findById(commandId).lean();
        if (!command || ['succeeded', 'failed'].includes(command.status)) return command;
        await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return DmTicketCommand.findById(commandId).lean();
}

async function buildTranscript(guildId, ticketId, access) {
    const ticket = await DmTicket.findOne({ _id: ticketId, guild_id: String(guildId) }).lean();
    if (!ticket || !requireActionPermission(access, ticket, 'ticket.transcript', { ownerOnly: true })) return null;
    return buildTranscriptHtml({
        guildId: String(guildId),
        guildName: access.guild?.name,
        guildIcon: access.guild?.icon,
        ticket
    });
}

async function listAudits(guildId, access, { page = 1, limit = 30 } = {}) {
    const size = Math.min(Math.max(Number(limit) || 30, 1), 100);
    const pageNumber = Math.max(Number(page) || 1, 1);
    const query = { guild_id: String(guildId) };
    if (!access.canConfigure && !access.isTicketOwner && !access.isGuildAdmin) {
        query.collection_id = { $in: access.collections.map((entry) => entry.collectionId) };
    }
    const [records, total] = await Promise.all([
        DmTicketAudit.find(query).sort({ createdAt: -1 }).skip((pageNumber - 1) * size).limit(size).lean(),
        DmTicketAudit.countDocuments(query)
    ]);
    return { records, page: pageNumber, pages: Math.max(1, Math.ceil(total / size)), total };
}

module.exports = {
    cleanCollectionPayload,
    listCollections,
    createCollection,
    updateCollection,
    archiveCollection,
    listPanels,
    savePanel,
    deletePanel,
    publishPanel,
    listTickets,
    getTicket,
    listMessages,
    enqueueCommand,
    waitForCommand,
    buildTranscript,
    listAudits,
    canViewTicket,
    canReplyToTicket,
    serializeTicket,
    serializeMessage,
    getCollectionScope
};
