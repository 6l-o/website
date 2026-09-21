const { randomUUID } = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const TicketModel = require('../../models/ticket');
const TicketsDataModel = require('../../models/ticketsData');
const { BUTTON_STYLES } = require('../../models/schemas/buttonCollections');
const {
    createChannelWebhookWithToken,
    sendOrRecoverWebhookMessage,
    getGuild,
    getGuildWithToken
} = require('../lib/discordApi');
const { getTicketAssignmentForGuild } = require('./botTokenService');

const VALID_TICKET_SYSTEMS = new Set(['default', 'accept_ticket', 'claim_ticket']);

const OPEN_STATUSES = new Set(['opened', 'processing', 'accepted', 'req', 'claimed']);
const CLOSED_STATUSES = new Set(['closed', 'saved', 'deleted', 'resolved']);
const OPEN_STATUS_ARRAY = Array.from(OPEN_STATUSES);
const CLOSED_STATUS_ARRAY = Array.from(CLOSED_STATUSES);
const MENU_ROOT_SELECT_ID = 'ticket_collection_root';
const BUTTON_STYLE_INT_MAP = new Map([
    ['primary', 1],
    ['secondary', 2],
    ['success', 3],
    ['danger', 4]
]);
const MAX_MENU_SEND_COUNT = 25;
 
const RANGE_WINDOWS = {
    day: { key: 'day', days: 1 },
    week: { key: 'week', days: 7 },
    month: { key: 'month', days: 30 },
    quarter: { key: 'quarter', days: 90 },
    half: { key: 'half', days: 180 },
    year: { key: 'year', days: 365 }
};
 
const RANGE_ALIASES = new Map([
    ['1d', 'day'],
    ['day', 'day'],
    ['1w', 'week'],
    ['week', 'week'],
    ['1m', 'month'],
    ['month', 'month'],
    ['3m', 'quarter'],
    ['quarter', 'quarter'],
    ['6m', 'half'],
    ['half', 'half'],
    ['1y', 'year'],
    ['year', 'year'],
    ['custom', 'custom']
]);

const DEFAULT_RANGE = 'month';
const ANALYTICS_TIMEZONE = 'Asia/Riyadh';
const ANALYTICS_TZ_OFFSET_MS = 3 * 60 * 60 * 1000; // UTC+3
const FEEDBACK_IMAGE_KEYS = ['backgroundImage', 'emptyStarImage', 'fullStarImage', 'lineImage'];
const FEEDBACK_ASSETS_ROOT = process.platform === 'win32'
    ? path.resolve(__dirname, '..', '..', 'ticketv2-worker', 'assets', 'feedbacks')
    : '/root/ticketv2-worker/assets/feedbacks';

function normalizeReopenCooldownMinutes(value) {
    const minutes = Number(value);
    return Number.isInteger(minutes) && (minutes === 0 || (minutes >= 5 && minutes <= 20160)) ? minutes : 0;
}

function cleanReopenCooldownMinutes(value) {
    if (value === undefined || value === null || value === '') return 0;
    const minutes = Number(value);
    if (!Number.isInteger(minutes) || (minutes !== 0 && (minutes < 5 || minutes > 20160))) {
        const error = new Error('Reopen wait must be disabled or one of the supported values from 5 minutes to 14 days.');
        error.statusCode = 400;
        throw error;
    }
    return minutes;
}

function isHttpUrl(value) {
    if (typeof value !== 'string') return false;
    try {
        const parsed = new URL(value.trim());
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_error) {
        return false;
    }
}

function pickImageExtension(source, contentType = '') {
    const loweredType = String(contentType).toLowerCase();
    if (loweredType.includes('png')) return '.png';
    if (loweredType.includes('jpeg') || loweredType.includes('jpg')) return '.jpg';
    if (loweredType.includes('webp')) return '.webp';
    if (loweredType.includes('gif')) return '.gif';
    if (loweredType.includes('avif')) return '.avif';

    try {
        const parsed = new URL(source);
        const ext = path.extname(parsed.pathname || '').toLowerCase();
        if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'].includes(ext)) {
            return ext === '.jpeg' ? '.jpg' : ext;
        }
    } catch (_error) {
        // ignore parse errors and fallback below
    }

    return '.png';
}

async function downloadFeedbackAssetToLocal({ guildId, key, source }) {
    const normalizedSource = typeof source === 'string' ? source.trim() : '';
    if (!normalizedSource) return null;
    if (!isHttpUrl(normalizedSource)) return normalizedSource;

    const guildFolder = path.join(FEEDBACK_ASSETS_ROOT, String(guildId));
    await fs.promises.mkdir(guildFolder, { recursive: true });

    const response = await fetch(normalizedSource);
    if (!response.ok) {
        throw new Error(`Failed to download ${key}: HTTP ${response.status}`);
    }

    const extension = pickImageExtension(normalizedSource, response.headers.get('content-type'));
    const targetPath = path.join(guildFolder, `${key}${extension}`);
    const data = Buffer.from(await response.arrayBuffer());
    await fs.promises.writeFile(targetPath, data);
    return targetPath;
}

async function buildFeedbackLocalAssetPaths(guildId, feedbackSettings = {}) {
    const localPaths = {};

    for (const key of FEEDBACK_IMAGE_KEYS) {
        const source = feedbackSettings?.[key];
        if (!source) {
            localPaths[key] = null;
            continue;
        }

        try {
            localPaths[key] = await downloadFeedbackAssetToLocal({ guildId, key, source });
        } catch (_error) {
            localPaths[key] = null;
        }
    }

    return localPaths;
}

function sanitizeTicketEmbed(embed) {
    if (!embed || typeof embed !== 'object') return null;

    const clamp = (value, limit) => (typeof value === 'string' ? value.slice(0, limit) : '');

    const normalized = {
        enabled: embed.enabled !== false,
        title: clamp(embed.title, 256),
        description: clamp(embed.description, 4000),
        color: typeof embed.color === 'string' ? embed.color.slice(0, 7) : undefined,
        footerText: clamp(embed.footerText, 2048),
        footerIcon: clamp(embed.footerIcon, 1024),
        authorName: clamp(embed.authorName, 256),
        authorIcon: clamp(embed.authorIcon, 1024),
        thumbnail: clamp(embed.thumbnail, 1024),
        image: clamp(embed.image, 2048)
    };

    normalized.fields = Array.isArray(embed.fields)
        ? embed.fields.slice(0, 25)
            .map((field) => ({
                name: clamp(field?.name, 256),
                value: clamp(field?.value, 1024),
                inline: field?.inline === true
            }))
            .filter((field) => field.name || field.value)
        : [];

    return normalized;
}

function normalizeId(value) {
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') return value.trim();
    if (value && typeof value === 'object' && value.id) return normalizeId(value.id);
    return null;
}

function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object || {}, key);
}

function normalizeArray(input) {
    if (!Array.isArray(input)) return [];
    return input.map((value) => normalizeId(value)).filter(Boolean);
}

function toNumberOrDefault(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeHexColor(value, fallback = '#ffffff') {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    if (!/^#?[0-9A-Fa-f]{6}$/.test(trimmed)) return fallback;
    return trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
}

function sanitizeFeedbackSettings(raw = {}) {
    const source = raw && typeof raw === 'object' ? raw : {};

    return {
        backgroundImage: typeof source.backgroundImage === 'string' && source.backgroundImage.trim()
            ? source.backgroundImage.trim()
            : null,
        emptyStarImage: typeof source.emptyStarImage === 'string' && source.emptyStarImage.trim()
            ? source.emptyStarImage.trim()
            : null,
        fullStarImage: typeof source.fullStarImage === 'string' && source.fullStarImage.trim()
            ? source.fullStarImage.trim()
            : null,
        lineImage: typeof source.lineImage === 'string' && source.lineImage.trim()
            ? source.lineImage.trim()
            : null,
        canvas: {
            width: Math.max(320, Math.min(1800, Math.round(toNumberOrDefault(source?.canvas?.width, 900)))),
            height: Math.max(220, Math.min(1200, Math.round(toNumberOrDefault(source?.canvas?.height, 460))))
        },
        message: {
            x: Math.round(toNumberOrDefault(source?.message?.x, 225)),
            y: Math.round(toNumberOrDefault(source?.message?.y, 300)),
            width: Math.max(180, Math.min(1400, Math.round(toNumberOrDefault(source?.message?.width, 560)))),
            height: Math.max(48, Math.min(900, Math.round(toNumberOrDefault(source?.message?.height, 120)))),
            fontSize: Math.max(12, Math.min(72, Math.round(toNumberOrDefault(source?.message?.fontSize, 24)))),
            color: normalizeHexColor(source?.message?.color, '#ffffff'),
            placeholder: typeof source?.message?.placeholder === 'string' && source.message.placeholder.trim()
                ? source.message.placeholder.trim().slice(0, 240)
                : ''
        },
        avatar: {
            x: Math.round(toNumberOrDefault(source?.avatar?.x, 110)),
            y: Math.round(toNumberOrDefault(source?.avatar?.y, 88)),
            size: Math.max(32, Math.min(360, Math.round(toNumberOrDefault(source?.avatar?.size, 110))))
        },
        stars: {
            x: Math.round(toNumberOrDefault(source?.stars?.x, 225)),
            y: Math.round(toNumberOrDefault(source?.stars?.y, 220)),
            size: Math.max(10, Math.min(120, Math.round(toNumberOrDefault(source?.stars?.size, 34)))),
            gap: Math.max(0, Math.min(80, Math.round(toNumberOrDefault(source?.stars?.gap, 10)))),
            max: Math.max(1, Math.min(5, Math.round(toNumberOrDefault(source?.stars?.max, 5))))
        },
        meta: {
            x: Math.round(toNumberOrDefault(source?.meta?.x, 225)),
            y: Math.round(toNumberOrDefault(source?.meta?.y, 98)),
            color: normalizeHexColor(source?.meta?.color, '#c6d0ea'),
            fontSize: Math.max(10, Math.min(56, Math.round(toNumberOrDefault(source?.meta?.fontSize, 20))))
        }
    };
}

function normalizeEmojiValue(input) {
    if (!input) return null;
    if (typeof input === 'object') {
        const id = normalizeId(input.id);
        const name = typeof input.name === 'string' ? input.name.slice(0, 100) : null;
        if (!id && !name) return null;
        return {
            ...(id ? { id } : {}),
            ...(name ? { name } : {}),
            animated: Boolean(input.animated)
        };
    }
    if (typeof input === 'string') {
        const trimmed = input.trim();
        if (!trimmed) return null;
        const customMatch = trimmed.match(/^<a?:([^:>]+):(\d{5,})>$/);
        if (customMatch) {
            return {
                id: normalizeId(customMatch[2]),
                name: customMatch[1].slice(0, 100),
                animated: trimmed.startsWith('<a:')
            };
        }
        return { name: trimmed.slice(0, 100) };
    }
    return null;
}

function resolveGuildIconUrl(guild) {
    if (!guild?.id || !guild?.icon) return null;
    const extension = guild.icon.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${extension}`;
}

function resolveGuildBannerUrl(guild) {
    if (!guild?.id || !guild?.banner) return null;
    const extension = guild.banner.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/banners/${guild.id}/${guild.banner}.${extension}`;
}

function sanitizeSendContent(content) {
    if (content === null || content === undefined) return '';
    const trimmed = String(content).trim();
    return trimmed.slice(0, 2000);
}

function coerceHexColor(color) {
    const safe = /^#?[0-9A-Fa-f]{6}$/.test(color || '') ? (color.startsWith('#') ? color : `#${color}`) : '#2f3136';
    return parseInt(safe.replace('#', ''), 16) >>> 0;
}

function sanitizeTicketEmbedForSend(raw = {}) {
    const base = {
        enabled: raw?.enabled !== false,
        title: '',
        description: '',
        color: '#2f3136',
        footerText: '',
        footerIcon: '',
        authorName: '',
        authorIcon: '',
        thumbnail: '',
        image: '',
        fields: []
    };

    const embed = raw && typeof raw === 'object' ? raw : {};
    base.title = typeof embed.title === 'string' ? embed.title.slice(0, 256) : '';
    base.description = typeof embed.description === 'string' ? embed.description.slice(0, 4096) : '';
    base.color = /^#?[0-9A-Fa-f]{6}$/.test(embed.color || '')
        ? (embed.color.startsWith('#') ? embed.color : `#${embed.color}`)
        : '#2f3136';
    base.footerText = typeof embed.footerText === 'string' ? embed.footerText.slice(0, 2048) : '';
    base.footerIcon = typeof embed.footerIcon === 'string' ? embed.footerIcon : '';
    base.authorName = typeof embed.authorName === 'string' ? embed.authorName.slice(0, 256) : '';
    base.authorIcon = typeof embed.authorIcon === 'string' ? embed.authorIcon : '';
    base.thumbnail = typeof embed.thumbnail === 'string' ? embed.thumbnail : '';
    base.image = typeof embed.image === 'string' ? embed.image : '';
    base.fields = Array.isArray(embed.fields)
        ? embed.fields.slice(0, 25).map((field) => ({
            name: typeof field?.name === 'string' ? field.name.slice(0, 256) : '',
            value: typeof field?.value === 'string' ? field.value.slice(0, 1024) : '',
            inline: field?.inline === true
        })).filter((field) => field.name && field.value)
        : [];
    return base;
}

// Keep the editor's source values separately from the delivery payload. A
// published panel can contain aliases such as [useravatar], which are not valid
// until a member opens a ticket. Filtering those values for Discord is correct,
// but filtering them before saving made the panel impossible to edit faithfully.
function sanitizeSavedPanelImageSource(value) {
    if (typeof value !== 'string') return '';
    return value.trim().slice(0, 2048);
}

function createSavedPanelDraft({ channelId, collectionIds, message, displayType, embed, imageUrl } = {}) {
    return {
        version: 1,
        channelId: normalizeId(channelId),
        collectionIds: normalizeArray(collectionIds),
        message: sanitizeSendContent(message),
        displayType: displayType === 'image' ? 'image' : 'embed',
        embed: sanitizeTicketEmbedForSend(embed),
        imageUrl: sanitizeSavedPanelImageSource(imageUrl)
    };
}

function resolvePublishedPanelAlias(value, guild, { url = false } = {}) {
    if (typeof value !== 'string') return '';

    // Published menu/button panels do not have a ticket opener yet. Resolve guild
    // aliases now and remove member-only aliases from URL fields so Discord never
    // receives a raw token such as "[useravatar]" as an image URL.
    let resolved = value
        .replaceAll('[servername]', guild?.name || '')
        .replaceAll('[guildicon]', resolveGuildIconUrl(guild) || '')
        .replaceAll('[guildbanner]', resolveGuildBannerUrl(guild) || '');

    if (url) {
        resolved = resolved
            .replaceAll('[user]', '')
            .replaceAll('[username]', '')
            .replaceAll('[useravatar]', '')
            .trim();
        // A normal custom https/http link is preserved exactly as entered. Only
        // unresolved aliases or malformed URLs are omitted from the Discord payload.
        return isHttpUrl(resolved) ? resolved : '';
    }

    return resolved
        .replaceAll('[user]', '@member')
        .replaceAll('[username]', 'member')
        .replaceAll('[useravatar]', '')
        .trim();
}

function resolvePublishedPanelEmbed(rawEmbed, guild) {
    const embed = sanitizeTicketEmbedForSend(rawEmbed);
    return {
        ...embed,
        title: resolvePublishedPanelAlias(embed.title, guild),
        description: resolvePublishedPanelAlias(embed.description, guild),
        footerText: resolvePublishedPanelAlias(embed.footerText, guild),
        authorName: resolvePublishedPanelAlias(embed.authorName, guild),
        footerIcon: resolvePublishedPanelAlias(embed.footerIcon, guild, { url: true }),
        authorIcon: resolvePublishedPanelAlias(embed.authorIcon, guild, { url: true }),
        thumbnail: resolvePublishedPanelAlias(embed.thumbnail, guild, { url: true }),
        image: resolvePublishedPanelAlias(embed.image, guild, { url: true }),
        fields: embed.fields.map((field) => ({
            ...field,
            name: resolvePublishedPanelAlias(field.name, guild),
            value: resolvePublishedPanelAlias(field.value, guild)
        })).filter((field) => field.name && field.value)
    };
}

function buildSendEmbedPayload({ embed, displayType, imageUrl, guild }) {
    const normalized = resolvePublishedPanelEmbed(embed, guild);
    const useImageMode = displayType === 'image';

    if (useImageMode) {
        const resolvedImageUrl = resolvePublishedPanelAlias(imageUrl, guild, { url: true });
        if (!resolvedImageUrl) return null;
        return {
            color: coerceHexColor(normalized.color),
            image: { url: resolvedImageUrl }
        };
    }

    if (normalized.enabled === false) {
        return null;
    }

    const payload = {
        color: coerceHexColor(normalized.color)
    };

    if (normalized.title) payload.title = normalized.title;
    if (normalized.description) payload.description = normalized.description;
    if (normalized.authorName || normalized.authorIcon) {
        payload.author = {
            // Discord requires an author name even when the admin only configured
            // an author icon URL.
            name: normalized.authorName || guild?.name || 'Ticket',
            icon_url: normalized.authorIcon || undefined
        };
    }
    if (normalized.thumbnail) {
        payload.thumbnail = { url: normalized.thumbnail };
    }
    if (normalized.image) {
        payload.image = { url: normalized.image };
    }
    if (normalized.footerText || normalized.footerIcon) {
        payload.footer = {
            // Discord also requires footer text before it can render an icon URL.
            text: normalized.footerText || guild?.name || 'Ticket',
            icon_url: normalized.footerIcon || undefined
        };
    }
    if (normalized.fields?.length) {
        payload.fields = normalized.fields.map((field) => ({
            name: field.name,
            value: field.value,
            inline: field.inline === true
        }));
    }

    const hasVisuals = payload.title || payload.description || payload.author || payload.thumbnail || payload.image || payload.footer || (payload.fields?.length);
    return hasVisuals ? payload : null;
}

function getCollectionIdentifiers(collection) {
    const identifiers = [];
    if (collection?.id) identifiers.push(String(collection.id));
    if (collection?._id) identifiers.push(String(collection._id));
    if (collection?.name) identifiers.push(String(collection.name));
    return identifiers.filter(Boolean);
}

function buildMenuComponent(collections = [], { stripEmojis = false } = {}) {
    if (!collections.length) return null;
    const options = collections.slice(0, MAX_MENU_SEND_COUNT).map((collection, index) => {
        const label = collection?.name ? String(collection.name).slice(0, 100) : `Collection ${index + 1}`;
        const value = getCollectionIdentifiers(collection)[0] || `collection_${index}`;
        const option = {
            label,
            value,
            description: collection?.placeholder ? String(collection.placeholder).slice(0, 100) : undefined
        };
        if (!stripEmojis) {
            const emoji = normalizeEmojiValue(collection?.emoji);
            if (emoji) {
                option.emoji = {
                    id: emoji.id,
                    name: emoji.name,
                    animated: Boolean(emoji.animated)
                };
            }
        }
        return option;
    }).filter((option) => option.value);

    if (!options.length) return null;

    const placeholder = collections.find((col) => col?.placeholder)?.placeholder || 'اختر القائمة المناسبة';

    return {
        type: 1,
        components: [
            {
                type: 3,
                custom_id: MENU_ROOT_SELECT_ID,
                placeholder,
                min_values: 1,
                max_values: 1,
                options
            }
        ]
    };
}

function buildButtonComponentsPayload(collection, { stripEmojis = false } = {}) {
    if (!collection || !Array.isArray(collection.options)) return [];
    const rows = [];
    let current = [];

    collection.options.slice(0, 25).forEach((option) => {
        if (!option?.id) return;
        const normalizedStyle = String(option.style || '').toLowerCase();
        const style = BUTTON_STYLE_INT_MAP.get(normalizedStyle) || 2;
        const button = {
            type: 2,
            style,
            label: (option.label || 'Ticket').slice(0, 80),
            custom_id: `ticket_button|${collection.id}|${option.id}`
        };

        if (!stripEmojis) {
            const emoji = normalizeEmojiValue(option.emoji);
            if (emoji) {
                button.emoji = {
                    id: emoji.id,
                    name: emoji.name,
                    animated: Boolean(emoji.animated)
                };
            }
        }

        current.push(button);
        if (current.length === 5) {
            rows.push(current);
            current = [];
        }
    });

    if (current.length) {
        rows.push(current);
    }

    return rows.map((components) => ({ type: 1, components }));
}

function findReusableWebhook(doc, field, channelId) {
    const records = Array.isArray(doc?.[field]) ? doc[field] : [];
    return records.find((entry) => entry?.channel_id === channelId && entry?.webhook_id && entry?.webhook_token) || null;
}

async function ensureWebhookForChannel(doc, field, channelId, botToken, name = 'Vice Tickets') {
    const existing = findReusableWebhook(doc, field, channelId);
    if (existing) {
        return { webhookId: existing.webhook_id, webhookToken: existing.webhook_token };
    }

    const webhook = await createChannelWebhookWithToken(botToken, channelId, name);
    return { webhookId: webhook.id, webhookToken: webhook.token };
}

function upsertMessageRecord(doc, field, matcher, record) {
    if (!Array.isArray(doc[field])) {
        doc[field] = [];
    }
    const index = doc[field].findIndex(matcher);
    if (index >= 0) {
        doc[field][index] = record;
    } else {
        doc[field].push(record);
    }
    doc.markModified(field);
}

// Published panels must be editable long after they are sent. Persist the
// complete record directly to the matching array element instead of depending
// on Mongoose's in-memory Mixed-array tracking.
async function persistPublishedMessageRecord(doc, field, record) {
    const messageId = normalizeId(record?.message_id);
    if (!doc?.guild_id || !messageId) {
        throw new Error('Unable to save the published panel record.');
    }

    const existingIndex = Array.isArray(doc[field])
        ? doc[field].findIndex((entry) => normalizeId(entry?.message_id) === messageId)
        : -1;
    const updatePath = `${field}.$`;
    const match = await TicketModel.updateOne(
        { guild_id: doc.guild_id, [`${field}.message_id`]: messageId },
        { $set: { [updatePath]: record } }
    );
    const matchedCount = Number(match?.matchedCount ?? match?.n ?? 0);

    if (!matchedCount) {
        await TicketModel.updateOne(
            { guild_id: doc.guild_id },
            { $push: { [field]: record } }
        );
    }

    // Keep this request's document coherent for any subsequent work in the
    // same send flow; the database write above is the source of truth.
    if (!Array.isArray(doc[field])) doc[field] = [];
    if (existingIndex >= 0) doc[field][existingIndex] = record;
    else doc[field].push(record);
}

const TICKET_FORM_QUESTION_TYPES = new Set(['short', 'paragraph', 'dropdown', 'multi']);

function sanitizeTicketFormDefinition(value) {
    const form = value && typeof value === 'object' ? value : {};
    const questions = Array.isArray(form.questions) ? form.questions.slice(0, 5).map((question, index) => {
        const type = TICKET_FORM_QUESTION_TYPES.has(question?.type) ? question.type : 'short';
        const options = (type === 'dropdown' || type === 'multi') && Array.isArray(question?.options)
            ? question.options.slice(0, 25).map((option) => {
                const label = String(option?.label || option?.value || '').trim().slice(0, 100);
                return label ? { label, value: label } : null;
            }).filter(Boolean)
            : [];
        const maximum = Math.max(1, Math.min(options.length || 1, Number(question?.maxValues) || 1));
        const minimum = Math.max(0, Math.min(maximum, Number(question?.minValues) || (type === 'multi' ? 1 : 1)));
        return {
            label: String(question?.label || `Question ${index + 1}`).trim().slice(0, 45),
            description: String(question?.description || '').trim().slice(0, 100),
            type,
            required: question?.required !== false,
            options,
            minValues: type === 'multi' ? minimum : 1,
            maxValues: type === 'multi' ? maximum : 1
        };
    }) : [];
    return {
        title: String(form.title || 'Ticket details').trim().slice(0, 45) || 'Ticket details',
        questions
    };
}

function cloneMenuCollections(menuCollections = []) {
    return menuCollections.map((collection) => ({
        id: normalizeId(collection?.id) || randomUUID(),
        name: String(collection?.name || 'Untitled collection'),
        placeholder: typeof collection?.placeholder === 'string' ? collection.placeholder : 'Select an option',
        max_values: Number.isFinite(collection?.max_values) ? Number(collection.max_values) : 1,
        min_values: Number.isFinite(collection?.min_values) ? Number(collection.min_values) : 1,
        emoji: normalizeEmojiValue(collection?.emoji),
        form_system: Boolean(collection?.form_system),
        ticket_form: sanitizeTicketFormDefinition(collection?.ticket_form),
        reopen_cooldown_minutes: normalizeReopenCooldownMinutes(collection?.reopen_cooldown_minutes),
        ticket_system: VALID_TICKET_SYSTEMS.has(collection?.ticket_system) ? collection.ticket_system : null,
        manager_roles_id: normalizeArray(collection?.manager_roles_id),
        options: Array.isArray(collection?.options) ? collection.options.map((option) => ({
            id: normalizeId(option?.id) || randomUUID(),
            label: String(option?.label || 'Untitled option').slice(0, 100),
            description: typeof option?.description === 'string' && option.description.trim().length
                ? option.description.slice(0, 100)
                : null,
            emoji: normalizeEmojiValue(option?.emoji),
            value: typeof option?.value === 'string' && option.value.trim().length ? option.value.trim() : normalizeId(option?.id) || randomUUID(),
            category: normalizeId(option?.category),
            roles: normalizeArray(option?.roles),
            count: Number.isFinite(option?.count) ? Number(option.count) : 0,
            inferiorContent: typeof option?.inferiorContent === 'string' ? option.inferiorContent : null,
            logchannel: normalizeId(option?.logchannel),
            ticket_name: typeof option?.ticket_name === 'string' ? option.ticket_name : null,
            claim_ticket_name: typeof option?.claim_ticket_name === 'string' ? option.claim_ticket_name : null,
            close_ticket_name: typeof option?.close_ticket_name === 'string' ? option.close_ticket_name : null,
            displayType: option?.displayType === 'embed' ? 'embed' : 'image',
            embed: option?.embed && typeof option.embed === 'object' ? option.embed : null,
            internalImage: typeof option?.internalImage === 'string' ? option.internalImage : null,
            sendLog: option?.sendLog === false ? false : true,
            sendFeedback: option?.sendFeedback === false ? false : true
        })) : []
    }));
}

const BUTTON_STYLE_SET = new Set(Array.isArray(BUTTON_STYLES) ? BUTTON_STYLES : []);
const DEFAULT_BUTTON_STYLE = BUTTON_STYLE_SET.has('Secondary') ? 'Secondary' : (BUTTON_STYLES?.[0] || 'Secondary');

function normalizeButtonStyle(value) {
    const normalized = typeof value === 'string' ? value.trim() : '';
    const match = normalized && BUTTON_STYLE_SET.has(normalized) ? normalized : null;
    return match || DEFAULT_BUTTON_STYLE;
}

function cloneButtonCollections(collections = []) {
    return collections.map((collection) => ({
        id: normalizeId(collection?.id) || randomUUID(),
        name: String(collection?.name || 'Untitled collection'),
        emoji: normalizeEmojiValue(collection?.emoji),
        form_system: Boolean(collection?.form_system),
        ticket_form: sanitizeTicketFormDefinition(collection?.ticket_form),
        reopen_cooldown_minutes: normalizeReopenCooldownMinutes(collection?.reopen_cooldown_minutes),
        ticket_system: VALID_TICKET_SYSTEMS.has(collection?.ticket_system) ? collection.ticket_system : null,
        manager_roles_id: normalizeArray(collection?.manager_roles_id),
        options: Array.isArray(collection?.options)
            ? collection.options.map((option) => ({
                id: normalizeId(option?.id) || randomUUID(),
                label: String(option?.label || 'Untitled button').slice(0, 80),
                description: typeof option?.description === 'string' && option.description.trim().length
                    ? option.description.slice(0, 200)
                    : null,
                emoji: normalizeEmojiValue(option?.emoji),
                style: normalizeButtonStyle(option?.style),
                roles: normalizeArray(option?.roles),
                manager_roles_id: normalizeArray(option?.manager_roles_id),
                category: normalizeId(option?.category),
                logchannel: normalizeId(option?.logchannel),
                displayType: option?.displayType === 'embed' ? 'embed' : 'image',
                embed: option?.embed && typeof option.embed === 'object' ? option.embed : null,
                internalImage: typeof option?.internalImage === 'string' ? option.internalImage : null,
                inferiorContent: typeof option?.inferiorContent === 'string' ? option.inferiorContent : null,
                count: Number.isFinite(option?.count) ? Number(option.count) : 0,
                ticket_name: typeof option?.ticket_name === 'string' ? option.ticket_name : null,
                claim_ticket_name: typeof option?.claim_ticket_name === 'string' ? option.claim_ticket_name : null,
                close_ticket_name: typeof option?.close_ticket_name === 'string' ? option.close_ticket_name : null,
                sendLog: option?.sendLog === false ? false : true,
                sendFeedback: option?.sendFeedback === false ? false : true
            }))
            : []
    }));
}

async function getOrCreateTicketDocument(guildId) {
    let doc = await TicketModel.findOne({ guild_id: guildId });
    if (!doc) {
        doc = new TicketModel({ guild_id: guildId });
        await doc.save();
    }
    return doc;
}

async function getTicketDocumentLean(guildId) {
    const doc = await TicketModel.findOne({ guild_id: guildId }).lean();
    if (doc) return doc;
    const created = await getOrCreateTicketDocument(guildId);
    return created.toObject({ depopulate: true });
}

function toClientTicketSettings(doc) {
    const toClientPublishedPanel = (entry, type) => {
        const savedDraft = entry?.panel_payload && typeof entry.panel_payload === 'object'
            ? entry.panel_payload
            : {};
        const legacyCollectionIds = type === 'menu'
            ? normalizeArray(entry?.menu_ids)
            : [normalizeId(entry?.button_collection_id)].filter(Boolean);
        const panelPayload = createSavedPanelDraft({
            channelId: savedDraft.channelId || entry?.channel_id,
            collectionIds: normalizeArray(savedDraft.collectionIds).length
                ? savedDraft.collectionIds
                : legacyCollectionIds,
            message: savedDraft.message ?? entry?.message,
            displayType: savedDraft.displayType || entry?.display_type,
            embed: savedDraft.embed || entry?.embed,
            imageUrl: savedDraft.imageUrl ?? entry?.image_url
        });

        return {
            messageId: normalizeId(entry?.message_id),
            ...panelPayload,
            // Expose the exact stored editor data too. The dashboard uses this
            // object when reopening Edit panel, rather than rebuilding state
            // from the sent Discord message.
            panelPayload,
            updatedAt: entry?.last_synced_at || entry?.last_sent_at || null
        };
    };

    return {
        guildId: doc.guild_id,
        prefix: doc.prefix,
        accept_channel_id: doc.accept_channel_id,
        save_category_id: doc.save_category_id,
        create_category_id: doc.create_category_id,
        log_channel_id: doc.log_channel_id,
        support_id: Array.isArray(doc.support_id) ? doc.support_id : [],
        manager_roles_id: Array.isArray(doc.manager_roles_id) ? doc.manager_roles_id : [],
        manager_users_id: Array.isArray(doc.manager_users_id) ? doc.manager_users_id : [],
        owner_guard: Boolean(doc.owner_guard),
        supperior_content: doc.supperior_content,
        inferior_content: doc.inferior_content,
        form_system: Boolean(doc.form_system),
        ticket_system: doc.ticket_system,
        ticket_name: doc.ticket_name,
        feedback_channel_id: doc.feedback_channel_id || '',
        feedback_enabled: doc.feedback_enabled !== false,
        feedback_settings: sanitizeFeedbackSettings(doc.feedback_settings),
        menu_collections: cloneMenuCollections(doc.menu_collections),
        button_collections: cloneButtonCollections(doc.button_collections),
        menu_messages: (Array.isArray(doc.menu_messages) ? doc.menu_messages : [])
            .map((entry) => toClientPublishedPanel(entry, 'menu'))
            .filter((entry) => entry.messageId && entry.channelId),
        button_messages: (Array.isArray(doc.button_messages) ? doc.button_messages : [])
            .map((entry) => toClientPublishedPanel(entry, 'button'))
            .filter((entry) => entry.messageId && entry.channelId)
    };
}

async function getTicketOverview(guildId) {
    const doc = await getTicketDocumentLean(guildId);
    const stats = await TicketsDataModel.aggregate([
        { $match: { guild_id: guildId } },
        { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    let total = 0;
    let open = 0;
    let closed = 0;

    stats.forEach((entry) => {
        const status = entry?._id;
        const count = entry?.count || 0;
        total += count;
        if (OPEN_STATUSES.has(status)) {
            open += count;
            return;
        }
        if (CLOSED_STATUSES.has(status)) {
            closed += count;
            return;
        }
    });

    const perMenu = (doc.menu_collections || []).flatMap((collection) => {
        const name = collection?.name || 'Unnamed collection';
        return (collection?.options || []).map((option) => ({
            collectionId: normalizeId(collection?.id),
            collectionName: name,
            optionId: normalizeId(option?.id),
            label: option?.label || 'Unnamed option',
            count: Number.isFinite(option?.count) ? Number(option.count) : 0
        }));
    });

    return {
        settings: toClientTicketSettings(doc),
        totals: {
            total,
            open,
            closed
        },
        menuCollections: perMenu
    };
}

function resolveRange(rangeKey, options = {}) {
    const normalizedKey = RANGE_ALIASES.get(rangeKey?.toLowerCase?.() || '') || DEFAULT_RANGE;
    const now = new Date();

    if (normalizedKey === 'custom') {
        const parseDate = (value) => {
            if (!value) return null;
            const parsed = new Date(value);
            return Number.isNaN(parsed.getTime()) ? null : parsed;
        };

        let start = parseDate(options.start) || new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        let end = parseDate(options.end) || now;

        if (end > now) end = now;
        if (start > now) start = now;
        if (end < start) end = start;

        const spanMs = end.getTime() - start.getTime();
        const resolution = spanMs <= 48 * 60 * 60 * 1000 ? 'hour' : 'day';
        return { start, end, label: normalizedKey, resolution };
    }

    const window = RANGE_WINDOWS[normalizedKey] || RANGE_WINDOWS[DEFAULT_RANGE];
    const resolution = normalizedKey === 'day' ? 'hour' : 'day';

    if (resolution === 'hour') {
        const endHour = new Date(now);
        endHour.setUTCMinutes(0, 0, 0);
        const startHour = new Date(endHour);
        startHour.setUTCHours(startHour.getUTCHours() - 23);
        return { start: startHour, end: endHour, label: normalizedKey, resolution };
    }

    const end = now;
    const start = new Date(end.getTime() - window.days * 24 * 60 * 60 * 1000);
    return { start, end, label: normalizedKey, resolution };
}

function buildDateKey(date) {
    const shifted = new Date(date.getTime() + ANALYTICS_TZ_OFFSET_MS);
    return shifted.toISOString().slice(0, 10);
}

function generateTimelineBuckets(start, end, resolution = 'day') {
    if (resolution === 'hour') {
        const buckets = [];
        const cursor = new Date(start);
        const limit = new Date(end);
        cursor.setUTCMinutes(0, 0, 0);
        limit.setUTCMinutes(0, 0, 0);

        while (cursor <= limit) {
            const shifted = new Date(cursor.getTime() + ANALYTICS_TZ_OFFSET_MS);
            buckets.push({ date: shifted.toISOString(), count: 0 });
            cursor.setUTCHours(cursor.getUTCHours() + 1);
        }

        return buckets;
    }

    const buckets = [];
    const cursor = new Date(start);
    cursor.setUTCHours(0, 0, 0, 0);
    const limit = new Date(end);
    limit.setUTCHours(0, 0, 0, 0);

    while (cursor <= limit) {
        buckets.push({ date: buildDateKey(cursor), count: 0 });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return buckets;
}

async function aggregateStatusWindow(guildId, since, until) {
    const inclusiveRange = {
        $gte: since,
        $lte: until
    };

    const [openedCount, closedCount] = await Promise.all([
        TicketsDataModel.countDocuments({
            guild_id: guildId,
            createdAt: inclusiveRange
        }),
        TicketsDataModel.countDocuments({
            guild_id: guildId,
            status: { $in: CLOSED_STATUS_ARRAY },
            updatedAt: inclusiveRange
        })
    ]);

    return {
        open: openedCount,
        closed: closedCount,
        total: openedCount + closedCount,
        range: {
            start: since,
            end: until
        }
    };
}

async function getTicketAnalytics(guildId, rangeKey, options = {}) {
    const range = resolveRange(rangeKey, options);
    const timeframeBlueprint = [
        { key: 'last24h', ms: 24 * 60 * 60 * 1000 },
        { key: 'last7d', ms: 7 * 24 * 60 * 60 * 1000 },
        { key: 'last30d', ms: 30 * 24 * 60 * 60 * 1000 }
    ];

    const bucketFormat = range.resolution === 'hour'
        ? '%Y-%m-%dT%H:00:00.000Z'
        : '%Y-%m-%d';
    const [openedTimeline, closedTimeline, perMenu, timeframeSummaries] = await Promise.all([
        TicketsDataModel.aggregate([
            {
                $match: {
                    guild_id: guildId,
                    createdAt: {
                        $gte: range.start,
                        $lte: range.end
                    }
                }
            },
            {
                $group: {
                    _id: {
                        bucket: {
                            $dateToString: {
                                format: bucketFormat,
                                date: '$createdAt',
                                timezone: ANALYTICS_TIMEZONE
                            }
                        }
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { '_id.bucket': 1 } }
        ]),
        TicketsDataModel.aggregate([
            {
                $match: {
                    guild_id: guildId,
                    status: { $in: CLOSED_STATUS_ARRAY },
                    updatedAt: {
                        $gte: range.start,
                        $lte: range.end
                    }
                }
            },
            {
                $group: {
                    _id: {
                        bucket: {
                            $dateToString: {
                                format: bucketFormat,
                                date: '$updatedAt',
                                timezone: ANALYTICS_TIMEZONE
                            }
                        }
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { '_id.bucket': 1 } }
        ]),
        TicketsDataModel.aggregate([
            {
                $match: {
                    guild_id: guildId,
                    createdAt: {
                        $gte: range.start,
                        $lte: range.end
                    }
                }
            },
            {
                $group: {
                    _id: '$menu_option_id',
                    count: { $sum: 1 }
                }
            }
        ]),
        Promise.all(
            timeframeBlueprint.map(async ({ key, ms }) => {
                const since = new Date(range.end.getTime() - ms);
                const summary = await aggregateStatusWindow(guildId, since, range.end);
                return [key, summary];
            })
        )
    ]);

    const buckets = generateTimelineBuckets(range.start, range.end, range.resolution);
    const bucketMap = new Map(buckets.map((bucket) => [bucket.date, bucket]));
    openedTimeline.forEach((entry) => {
        const key = entry?._id?.bucket;
        if (!key) return;
        const bucket = bucketMap.get(key);
        if (bucket) {
            bucket.open = entry.count || 0;
        }
    });
    closedTimeline.forEach((entry) => {
        const key = entry?._id?.bucket;
        if (!key) return;
        const bucket = bucketMap.get(key);
        if (bucket) {
            bucket.closed = entry.count || 0;
        }
    });

    let openTotal = 0;
    let closedTotal = 0;
    buckets.forEach((bucket) => {
        if (typeof bucket.open !== 'number') bucket.open = 0;
        if (typeof bucket.closed !== 'number') bucket.closed = 0;
        bucket.total = bucket.open + bucket.closed;
        bucket.count = bucket.total;
        openTotal += bucket.open;
        closedTotal += bucket.closed;
    });

    const ticketDoc = await getTicketDocumentLean(guildId);
    const menuLookup = new Map();
    (ticketDoc.menu_collections || []).forEach((collection) => {
        const collectionName = collection?.name || 'Unnamed collection';
        (collection?.options || []).forEach((option) => {
            const optionId = normalizeId(option?.id);
            if (!optionId) return;
            menuLookup.set(optionId, {
                collectionId: normalizeId(collection?.id),
                collectionName,
                label: option?.label || 'Unnamed option'
            });
        });
    });

    const perMenuFormatted = perMenu.map((entry) => {
        const optionId = normalizeId(entry?._id);
        const meta = menuLookup.get(optionId) || {};
        return {
            optionId,
            label: meta.label || optionId || 'Unknown option',
            collectionId: meta.collectionId || null,
            collectionName: meta.collectionName || 'Unknown collection',
            count: entry?.count || 0
        };
    });

    const timeframes = Object.fromEntries(timeframeSummaries);
    const totals = {
        open: openTotal,
        closed: closedTotal,
        total: openTotal + closedTotal
    };

    return {
        range: range.label,
        resolution: range.resolution,
        start: range.start,
        end: range.end,
        timeline: buckets,
        perMenu: perMenuFormatted,
        timeframes,
        totals
    };
}

async function getMenuInsights(guildId, menuCollectionId, interactionType = 'menu') {
    const normalizedType = interactionType === 'button' ? 'button' : 'menu';
    if (!guildId || !menuCollectionId) {
        return {
            menuCollectionId: menuCollectionId || null,
            collectionId: menuCollectionId || null,
            interactionType: normalizedType,
            totalCount: 0,
            openCount: 0,
            averageResponseMs: null,
            respondedCount: 0,
            options: []
        };
    }

    const fieldMap = normalizedType === 'button'
        ? {
            collectionId: 'button_collection_id',
            optionId: 'button_option_id',
            optionLabel: 'button_option_label'
        }
        : {
            collectionId: 'menu_collection_id',
            optionId: 'menu_option_id',
            optionLabel: 'menu_option_label'
        };

    const baseMatch = {
        guild_id: guildId,
        [fieldMap.collectionId]: menuCollectionId
    };

    const now = Date.now();
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const optionStatsPromise = TicketsDataModel.aggregate([
        { $match: baseMatch },
        {
            $group: {
                _id: `$${fieldMap.optionId}`,
                label: { $last: `$${fieldMap.optionLabel}` },
                totalCount: { $sum: 1 },
                openCount: {
                    $sum: {
                        $cond: [{ $in: ['$status', OPEN_STATUS_ARRAY] }, 1, 0]
                    }
                },
                dayCount: {
                    $sum: {
                        $cond: [{ $gte: ['$createdAt', dayAgo] }, 1, 0]
                    }
                },
                weekCount: {
                    $sum: {
                        $cond: [{ $gte: ['$createdAt', weekAgo] }, 1, 0]
                    }
                },
                monthCount: {
                    $sum: {
                        $cond: [{ $gte: ['$createdAt', monthAgo] }, 1, 0]
                    }
                },
                averageResponseMs: {
                    $avg: {
                        $cond: [{ $gt: ['$response_time_ms', 0] }, '$response_time_ms', null]
                    }
                },
                respondedCount: {
                    $sum: {
                        $cond: [{ $gt: ['$response_time_ms', 0] }, 1, 0]
                    }
                }
            }
        },
        { $sort: { totalCount: -1 } }
    ]);

    const summaryStatsPromise = TicketsDataModel.aggregate([
        { $match: baseMatch },
        {
            $group: {
                _id: null,
                totalCount: { $sum: 1 },
                openCount: {
                    $sum: {
                        $cond: [{ $in: ['$status', OPEN_STATUS_ARRAY] }, 1, 0]
                    }
                },
                averageResponseMs: {
                    $avg: {
                        $cond: [{ $gt: ['$response_time_ms', 0] }, '$response_time_ms', null]
                    }
                },
                respondedCount: {
                    $sum: {
                        $cond: [{ $gt: ['$response_time_ms', 0] }, 1, 0]
                    }
                }
            }
        }
    ]);

    const [optionStats, summaryStats] = await Promise.all([optionStatsPromise, summaryStatsPromise]);

    const summary = summaryStats[0] || {};

    return {
        interactionType: normalizedType,
        collectionId: menuCollectionId,
        menuCollectionId,
        totalCount: summary.totalCount || 0,
        openCount: summary.openCount || 0,
        averageResponseMs: Number.isFinite(summary.averageResponseMs) ? summary.averageResponseMs : null,
        respondedCount: summary.respondedCount || 0,
        options: optionStats.map((option) => ({
            id: option._id != null ? String(option._id) : null,
            label: option.label || null,
            totalCount: option.totalCount || 0,
            openCount: option.openCount || 0,
            dayCount: option.dayCount || 0,
            weekCount: option.weekCount || 0,
            monthCount: option.monthCount || 0,
            averageResponseMs: Number.isFinite(option.averageResponseMs) ? option.averageResponseMs : null,
            respondedCount: option.respondedCount || 0
        }))
    };
}

function sanitizeMenuOptionPayload(option, index) {
    if (!option || typeof option !== 'object') {
        throw new Error(`Option #${index + 1} is invalid.`);
    }

    const label = typeof option.label === 'string' ? option.label.trim() : '';
    if (!label) {
        throw new Error(`Option #${index + 1} requires a label.`);
    }

    const payload = {
        id: normalizeId(option.id) || randomUUID(),
        label: label.slice(0, 100),
        value: typeof option.value === 'string' && option.value.trim().length ? option.value.trim().slice(0, 100) : randomUUID(),
        inferiorContent: typeof option.inferiorContent === 'string' ? option.inferiorContent : null
    };

    if (hasOwn(option, 'description')) {
        const description = typeof option.description === 'string' ? option.description.trim() : '';
        payload.description = description ? description.slice(0, 100) : null;
    }

    if (hasOwn(option, 'emoji')) {
        payload.emoji = normalizeEmojiValue(option.emoji);
    }

    if (hasOwn(option, 'category')) {
        payload.category = normalizeId(option.category);
    }

    if (hasOwn(option, 'roles')) {
        payload.roles = normalizeArray(option.roles);
    }

    if (hasOwn(option, 'manager_roles_id')) {
        payload.manager_roles_id = normalizeArray(option.manager_roles_id);
    }

    if (hasOwn(option, 'inferiorContent')) {
        const inferiorContent = typeof option.inferiorContent === 'string' ? option.inferiorContent : null;
        payload.inferiorContent = inferiorContent;
    }

    if (hasOwn(option, 'logchannel')) {
        const logchannel = normalizeId(option.logchannel);
        payload.logchannel = logchannel || null;
    }

    if (hasOwn(option, 'internalImage')) {
        const internalImage = typeof option.internalImage === 'string' ? option.internalImage.trim() : '';
        payload.internalImage = internalImage || null;
    }

    if (hasOwn(option, 'ticket_name')) {
        const ticketName = typeof option.ticket_name === 'string' ? option.ticket_name.trim() : '';
        payload.ticket_name = ticketName ? ticketName.slice(0, 100) : null;
    }

    if (hasOwn(option, 'claim_ticket_name')) {
        const claimTicketName = typeof option.claim_ticket_name === 'string' ? option.claim_ticket_name.trim() : '';
        payload.claim_ticket_name = claimTicketName ? claimTicketName.slice(0, 100) : null;
    }

    if (hasOwn(option, 'close_ticket_name')) {
        const closeTicketName = typeof option.close_ticket_name === 'string' ? option.close_ticket_name.trim() : '';
        payload.close_ticket_name = closeTicketName ? closeTicketName.slice(0, 100) : null;
    }

    const displayType = option.displayType === 'embed' ? 'embed' : 'image';
    if (hasOwn(option, 'displayType') || hasOwn(option, 'embed')) {
        payload.displayType = displayType;
    }

    if (hasOwn(option, 'embed')) {
        const embedPayload = sanitizeTicketEmbed(option.embed);
        payload.embed = displayType === 'embed' ? embedPayload : null;
    }

    payload.sendLog = option?.sendLog === false ? false : true;
    payload.sendFeedback = option?.sendFeedback === false ? false : true;

    return payload;
}

function sanitizeMenuCollectionPayload(payload) {
    if (!payload || typeof payload !== 'object') {
        throw new Error('Menu collection payload is required.');
    }

    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    if (!name) {
        throw new Error('Menu collection name is required.');
    }

    const options = Array.isArray(payload.options) ? payload.options.map(sanitizeMenuOptionPayload) : [];
    const ticketSystemRaw = typeof payload.ticket_system === 'string' ? payload.ticket_system.trim() : '';
    const ticketSystem = VALID_TICKET_SYSTEMS.has(ticketSystemRaw) ? ticketSystemRaw : null;
    const managerRoles = normalizeArray(payload.manager_roles_id);

    return {
        id: normalizeId(payload.id) || randomUUID(),
        name: name.slice(0, 100),
        placeholder: typeof payload.placeholder === 'string' ? payload.placeholder.slice(0, 100) : 'Select an option',
        min_values: Number.isFinite(payload.min_values) ? Math.max(1, Number(payload.min_values)) : 1,
        max_values: Number.isFinite(payload.max_values) ? Math.max(1, Number(payload.max_values)) : 1,
        emoji: normalizeEmojiValue(payload.emoji),
        form_system: Boolean(payload.form_system),
        ticket_form: sanitizeTicketFormDefinition(payload.ticket_form),
        reopen_cooldown_minutes: cleanReopenCooldownMinutes(payload.reopen_cooldown_minutes),
        ticket_system: ticketSystem,
        manager_roles_id: managerRoles,
        options
    };
}

function mergeMenuOptions(existingOptions = [], updates = []) {
    const existingMap = new Map(
        existingOptions.map((option) => {
            const key = normalizeId(option?.id) || option?.value;
            return [key, option?.toObject?.({ depopulate: true }) || option];
        })
    );
    return updates.map((option) => {
        const key = normalizeId(option?.id) || option?.value;
        const previous = key ? existingMap.get(key) : null;
        if (!previous) {
            return {
                ...option,
                count: Number.isFinite(option?.count) ? Number(option.count) : 0
            };
        }
        const next = {
            ...previous,
            ...option
        };
        if (!Number.isFinite(option?.count) && Number.isFinite(previous?.count)) {
            next.count = previous.count;
        }
        return next;
    });
}

function mergeMenuCollection(existingDoc = {}, updates = {}) {
    const base = existingDoc?.toObject?.({ depopulate: true }) || existingDoc || {};
    const merged = {
        ...base,
        ...updates
    };
    merged.options = mergeMenuOptions(base.options || [], updates.options || []);
    return merged;
}

function sanitizeButtonOptionPayload(option, index) {
    if (!option || typeof option !== 'object') {
        throw new Error(`Button option #${index + 1} is invalid.`);
    }

    const label = typeof option.label === 'string' ? option.label.trim() : '';
    if (!label) {
        throw new Error(`Button option #${index + 1} requires a label.`);
    }

    const payload = {
        id: normalizeId(option.id) || randomUUID(),
        label: label.slice(0, 80),
        style: normalizeButtonStyle(option.style)
    };

    if (hasOwn(option, 'description')) {
        const description = typeof option.description === 'string' ? option.description.trim() : '';
        payload.description = description ? description.slice(0, 200) : null;
    }

    if (hasOwn(option, 'emoji')) {
        payload.emoji = normalizeEmojiValue(option.emoji);
    }

    if (hasOwn(option, 'roles')) {
        payload.roles = normalizeArray(option.roles);
    }

    if (hasOwn(option, 'category')) {
        payload.category = normalizeId(option.category);
    }

    if (hasOwn(option, 'logchannel')) {
        payload.logchannel = normalizeId(option.logchannel);
    }

    if (hasOwn(option, 'internalImage')) {
        const imagePath = typeof option.internalImage === 'string' ? option.internalImage.trim() : '';
        payload.internalImage = imagePath || null;
    }

    if (hasOwn(option, 'inferiorContent')) {
        const inferiorContent = typeof option.inferiorContent === 'string' ? option.inferiorContent : null;
        payload.inferiorContent = inferiorContent;
    }

    if (hasOwn(option, 'ticket_name')) {
        const ticketName = typeof option.ticket_name === 'string' ? option.ticket_name.trim() : '';
        payload.ticket_name = ticketName ? ticketName.slice(0, 100) : null;
    }

    if (hasOwn(option, 'claim_ticket_name')) {
        const claimTicketName = typeof option.claim_ticket_name === 'string' ? option.claim_ticket_name.trim() : '';
        payload.claim_ticket_name = claimTicketName ? claimTicketName.slice(0, 100) : null;
    }

    if (hasOwn(option, 'close_ticket_name')) {
        const closeTicketName = typeof option.close_ticket_name === 'string' ? option.close_ticket_name.trim() : '';
        payload.close_ticket_name = closeTicketName ? closeTicketName.slice(0, 100) : null;
    }

    const displayType = option.displayType === 'embed' ? 'embed' : 'image';
    if (hasOwn(option, 'displayType') || hasOwn(option, 'embed')) {
        payload.displayType = displayType;
    }

    if (hasOwn(option, 'embed')) {
        const embedPayload = sanitizeTicketEmbed(option.embed);
        payload.embed = displayType === 'embed' ? embedPayload : null;
    }

    payload.sendLog = option?.sendLog === false ? false : true;
    payload.sendFeedback = option?.sendFeedback === false ? false : true;

    return payload;
}

function sanitizeButtonCollectionPayload(payload) {
    if (!payload || typeof payload !== 'object') {
        throw new Error('Button collection payload is required.');
    }

    const name = typeof payload.name === 'string' ? payload.name.trim() : '';
    if (!name) {
        throw new Error('Button collection name is required.');
    }

    const options = Array.isArray(payload.options) ? payload.options.map(sanitizeButtonOptionPayload) : [];
    const ticketSystemRaw = typeof payload.ticket_system === 'string' ? payload.ticket_system.trim() : '';
    const ticketSystem = VALID_TICKET_SYSTEMS.has(ticketSystemRaw) ? ticketSystemRaw : null;
    const managerRoles = normalizeArray(payload.manager_roles_id);
    const formSystem = Boolean(payload.form_system);

    return {
        id: normalizeId(payload.id) || randomUUID(),
        name: name.slice(0, 100),
        emoji: normalizeEmojiValue(payload.emoji),
        form_system: formSystem,
        ticket_form: sanitizeTicketFormDefinition(payload.ticket_form),
        reopen_cooldown_minutes: cleanReopenCooldownMinutes(payload.reopen_cooldown_minutes),
        ticket_system: ticketSystem,
        manager_roles_id: managerRoles,
        options
    };
}

function mergeButtonOptions(existingOptions = [], updates = []) {
    const existingMap = new Map(
        existingOptions.map((option) => {
            const key = normalizeId(option?.id);
            return [key, option?.toObject?.({ depopulate: true }) || option];
        })
    );
    return updates.map((option) => {
        const key = normalizeId(option?.id);
        const previous = key ? existingMap.get(key) : null;
        if (!previous) {
            return {
                ...option,
                count: Number.isFinite(option?.count) ? Number(option.count) : 0
            };
        }
        const next = {
            ...previous,
            ...option
        };
        if (!Number.isFinite(option?.count) && Number.isFinite(previous?.count)) {
            next.count = previous.count;
        }
        return next;
    });
}

function mergeButtonCollection(existingDoc = {}, updates = {}) {
    const base = existingDoc?.toObject?.({ depopulate: true }) || existingDoc || {};
    const merged = {
        ...base,
        ...updates
    };
    merged.options = mergeButtonOptions(base.options || [], updates.options || []);
    return merged;
}

async function getMenuCollections(guildId) {
    const doc = await getTicketDocumentLean(guildId);
    return cloneMenuCollections(doc.menu_collections || []);
}

async function createMenuCollection(guildId, payload) {
    const sanitized = sanitizeMenuCollectionPayload(payload);
    const update = await TicketModel.findOneAndUpdate(
        { guild_id: guildId },
        { $push: { menu_collections: sanitized } },
        { new: true, upsert: true }
    ).lean();
    if (!update) {
        throw new Error('Unable to create menu collection.');
    }
    return cloneMenuCollections(update.menu_collections || []);
}

async function updateMenuCollection(guildId, collectionId, payload) {
    const sanitized = sanitizeMenuCollectionPayload({ ...payload, id: collectionId });
    const doc = await TicketModel.findOne({ guild_id: guildId });
    if (!doc) {
        throw new Error('Ticket configuration not found.');
    }
    if (!Array.isArray(doc.menu_collections)) {
        doc.menu_collections = [];
    }
    const normalizedId = normalizeId(collectionId);
    const index = doc.menu_collections.findIndex((collection) => normalizeId(collection.id) === normalizedId);
    if (index === -1) {
        throw new Error('Menu collection not found.');
    }
    doc.menu_collections[index] = mergeMenuCollection(doc.menu_collections[index], sanitized);
    await doc.save();
    return cloneMenuCollections(doc.menu_collections);
}

async function deleteMenuCollection(guildId, collectionId) {
    const result = await TicketModel.findOneAndUpdate(
        { guild_id: guildId },
        { $pull: { menu_collections: { id: collectionId } } },
        { new: true }
    ).lean();
    if (!result) {
        throw new Error('Ticket configuration not found.');
    }
    return cloneMenuCollections(result.menu_collections || []);
}

async function getButtonCollections(guildId) {
    const doc = await getTicketDocumentLean(guildId);
    return cloneButtonCollections(doc.button_collections || []);
}

async function createButtonCollection(guildId, payload) {
    const sanitized = sanitizeButtonCollectionPayload(payload);
    const update = await TicketModel.findOneAndUpdate(
        { guild_id: guildId },
        { $push: { button_collections: sanitized } },
        { new: true, upsert: true }
    ).lean();
    if (!update) {
        throw new Error('Unable to create button collection.');
    }
    return cloneButtonCollections(update.button_collections || []);
}

async function updateButtonCollection(guildId, collectionId, payload) {
    const sanitized = sanitizeButtonCollectionPayload({ ...payload, id: collectionId });
    const doc = await TicketModel.findOne({ guild_id: guildId });
    if (!doc) {
        throw new Error('Ticket configuration not found.');
    }
    if (!Array.isArray(doc.button_collections)) {
        doc.button_collections = [];
    }
    const normalizedId = normalizeId(collectionId);
    const index = doc.button_collections.findIndex((collection) => normalizeId(collection.id) === normalizedId);
    if (index === -1) {
        throw new Error('Button collection not found.');
    }
    doc.button_collections[index] = mergeButtonCollection(doc.button_collections[index], sanitized);
    await doc.save();
    return cloneButtonCollections(doc.button_collections);
}

async function deleteButtonCollection(guildId, collectionId) {
    const result = await TicketModel.findOneAndUpdate(
        { guild_id: guildId },
        { $pull: { button_collections: { id: collectionId } } },
        { new: true }
    ).lean();
    if (!result) {
        throw new Error('Ticket configuration not found.');
    }
    return cloneButtonCollections(result.button_collections || []);
}

const SETTINGS_FIELDS = new Map([
    ['accept_channel_id', 'string'],
    ['save_category_id', 'string'],
    ['create_category_id', 'string'],
    ['log_channel_id', 'string'],
    ['supperior_content', 'string'],
    ['inferior_content', 'string'],
    ['ticket_system', 'string'],
    ['ticket_name', 'number'],
    ['form_system', 'boolean'],
    ['owner_guard', 'boolean'],
    ['feedback_channel_id', 'string'],
    ['feedback_enabled', 'boolean'],
    ['feedback_settings', 'object']
]);

const ARRAY_FIELDS = new Set(['support_id', 'manager_roles_id', 'manager_users_id']);

function sanitizeSettingsPayload(payload = {}) {
    const update = {};
    Object.entries(payload).forEach(([key, value]) => {
        if (ARRAY_FIELDS.has(key)) {
            update[key] = Array.isArray(value) ? value.map((entry) => normalizeId(entry)).filter(Boolean) : [];
            return;
        }
        if (!SETTINGS_FIELDS.has(key)) return;
        const type = SETTINGS_FIELDS.get(key);
        if (type === 'string' && typeof value === 'string') {
            update[key] = value;
            return;
        }
        if (type === 'object') {
            update[key] = sanitizeFeedbackSettings(value);
            return;
        }
        if (type === 'number' && Number.isFinite(value)) {
            update[key] = Number(value);
            return;
        }
        if (type === 'boolean') {
            update[key] = Boolean(value);
        }
    });
    return update;
}

async function getTicketSettings(guildId) {
    const doc = await getTicketDocumentLean(guildId);
    return toClientTicketSettings(doc);
}

async function updateTicketSettings(guildId, payload = {}) {
    const sanitized = sanitizeSettingsPayload(payload);

    if (sanitized.feedback_settings && typeof sanitized.feedback_settings === 'object') {
        const localAssetPaths = await buildFeedbackLocalAssetPaths(guildId, sanitized.feedback_settings);
        sanitized.feedback_settings.assetPaths = {
            ...localAssetPaths
        };
    }

    const updateDoc = await TicketModel.findOneAndUpdate(
        { guild_id: guildId },
        { $set: sanitized },
        { new: true, upsert: true }
    ).lean();
    if (!updateDoc) {
        throw new Error('Unable to update ticket settings.');
    }
    return toClientTicketSettings(updateDoc);
}

async function sendMenuCollectionsMessage(guildId, payload = {}) {
    const channelId = normalizeId(payload.channelId || payload.channel_id);
    const requestedIds = Array.isArray(payload.collectionIds || payload.collections)
        ? payload.collectionIds || payload.collections
        : [payload.collectionId || payload.collection_id].filter(Boolean);
    const collectionIds = normalizeArray(requestedIds).slice(0, MAX_MENU_SEND_COUNT);
    const messageIdToEdit = normalizeId(payload.messageId || payload.message_id);

    if (!channelId) {
        throw new Error('Channel ID is required.');
    }

    if (!collectionIds.length) {
        throw new Error('Choose at least one menu collection.');
    }

    const assignment = await getTicketAssignmentForGuild(guildId);
    const botToken = assignment?.token;
    if (!botToken) {
        throw new Error('No bot token assigned to this guild.');
    }

    const doc = await getOrCreateTicketDocument(guildId);
    const existingRecord = messageIdToEdit
        ? (Array.isArray(doc.menu_messages) ? doc.menu_messages.find((entry) => normalizeId(entry?.message_id) === messageIdToEdit) : null)
        : null;
    if (messageIdToEdit && !existingRecord) {
        throw new Error('The saved menu panel could not be found. Send a new panel instead.');
    }
    if (existingRecord && normalizeId(existingRecord.channel_id) !== channelId) {
        throw new Error('Saved panels must stay in their original channel. Send a new panel to publish it elsewhere.');
    }
    const availableCollections = Array.isArray(doc.menu_collections) ? doc.menu_collections : [];
    const selectedCollections = availableCollections.filter((collection) => collectionIds.includes(normalizeId(collection.id)));

    if (!selectedCollections.length) {
        throw new Error('Selected menu collections were not found.');
    }

    const component = buildMenuComponent(selectedCollections);
    if (!component) {
        throw new Error('Unable to build the menu selector.');
    }

    // The assigned ticket bot is the preferred source. Fall back to the
    // dashboard bot cache so guild aliases (for example [guildicon]) still
    // resolve when Discord's token-scoped guild lookup is temporarily absent.
    const guild = await getGuildWithToken(botToken, guildId) || await getGuild(guildId);
    const embedPayload = buildSendEmbedPayload({
        embed: payload.embed,
        displayType: payload.displayType,
        imageUrl: payload.imageUrl,
        guild
    });
    let { webhookId, webhookToken } = existingRecord?.webhook_id && existingRecord?.webhook_token
        ? { webhookId: existingRecord.webhook_id, webhookToken: existingRecord.webhook_token }
        : await ensureWebhookForChannel(doc, 'menu_messages', channelId, botToken, (guild?.name || 'Vice Tickets').slice(0, 80));

    const messagePayload = {
        content: sanitizeSendContent(payload.message) || undefined,
        embeds: embedPayload ? [embedPayload] : [],
        components: [component],
        username: guild?.name || undefined,
        avatar_url: resolveGuildIconUrl(guild) || undefined
    };

    let result;
    let messageId = messageIdToEdit;
    let strippedEmojis = false;
    try {
        const delivery = await sendOrRecoverWebhookMessage({ webhookId, webhookToken, messageId, payload: messagePayload, createWebhook: () => createChannelWebhookWithToken(botToken, channelId, (guild?.name || 'Vice Tickets').slice(0, 80)) });
        result = delivery.result;
        webhookId = delivery.webhookId;
        webhookToken = delivery.webhookToken;
        messageId = delivery.messageId;
    } catch (sendError) {
        const discordCode = sendError?.response?.data?.code;
        if (discordCode === 50035) {
            // Invalid Form Body — likely invalid/deleted emojis. Retry without emojis.
            console.warn('[sendMenuCollectionsMessage] 50035 Invalid Form Body — retrying without emojis. Details:', JSON.stringify(sendError?.response?.data?.errors || {}));
            const fallbackComponent = buildMenuComponent(selectedCollections, { stripEmojis: true });
            if (fallbackComponent) {
                messagePayload.components = [fallbackComponent];
                const delivery = await sendOrRecoverWebhookMessage({ webhookId, webhookToken, messageId, payload: messagePayload, createWebhook: () => createChannelWebhookWithToken(botToken, channelId, (guild?.name || 'Vice Tickets').slice(0, 80)) });
                result = delivery.result;
                webhookId = delivery.webhookId;
                webhookToken = delivery.webhookToken;
                messageId = delivery.messageId;
                strippedEmojis = true;
            } else {
                throw sendError;
            }
        } else {
            throw sendError;
        }
    }

    messageId = messageId || result?.id || messageIdToEdit;

    if (messageId) {
        const panelPayload = createSavedPanelDraft({
            channelId,
            collectionIds: selectedCollections.map((collection) => normalizeId(collection.id)).filter(Boolean),
            message: payload.message,
            displayType: payload.displayType,
            embed: payload.embed,
            imageUrl: payload.imageUrl
        });
        const record = {
            message_id: messageId,
            channel_id: channelId,
            select_custom_id: MENU_ROOT_SELECT_ID,
            menu_ids: panelPayload.collectionIds,
            webhook_id: webhookId || null,
            webhook_token: webhookToken || null,
            // Keep legacy top-level fields for existing worker/dashboard reads,
            // and persist the complete unmodified editor draft for Edit panel.
            message: panelPayload.message,
            display_type: panelPayload.displayType,
            embed: panelPayload.embed,
            image_url: panelPayload.imageUrl,
            panel_payload: panelPayload,
            last_synced_at: new Date().toISOString()
        };

        await persistPublishedMessageRecord(doc, 'menu_messages', record);
    }

    return {
        messageId: messageId || null,
        channelId,
        updated: Boolean(existingRecord),
        strippedEmojis
    };
}

async function sendButtonCollectionMessage(guildId, payload = {}) {
    const channelId = normalizeId(payload.channelId || payload.channel_id);
    const collectionId = normalizeId(
        payload.collectionId
        || payload.collection_id
        || (Array.isArray(payload.collectionIds) ? payload.collectionIds[0] : null)
    );
    const messageIdToEdit = normalizeId(payload.messageId || payload.message_id);

    if (!channelId) {
        throw new Error('Channel ID is required.');
    }

    if (!collectionId) {
        throw new Error('Select a button collection to send.');
    }

    const assignment = await getTicketAssignmentForGuild(guildId);
    const botToken = assignment?.token;
    if (!botToken) {
        throw new Error('No bot token assigned to this guild.');
    }

    const doc = await getOrCreateTicketDocument(guildId);
    const existingRecord = messageIdToEdit
        ? (Array.isArray(doc.button_messages) ? doc.button_messages.find((entry) => normalizeId(entry?.message_id) === messageIdToEdit) : null)
        : null;
    if (messageIdToEdit && !existingRecord) {
        throw new Error('The saved button panel could not be found. Send a new panel instead.');
    }
    if (existingRecord && normalizeId(existingRecord.channel_id) !== channelId) {
        throw new Error('Saved panels must stay in their original channel. Send a new panel to publish it elsewhere.');
    }
    const collections = Array.isArray(doc.button_collections) ? doc.button_collections : [];
    const collection = collections.find((entry) => normalizeId(entry.id) === collectionId);

    if (!collection) {
        throw new Error('Button collection not found.');
    }

    const components = buildButtonComponentsPayload(collection);
    if (!components.length) {
        throw new Error('This button collection has no buttons to send.');
    }

    const guild = await getGuildWithToken(botToken, guildId) || await getGuild(guildId);
    const embedPayload = buildSendEmbedPayload({
        embed: payload.embed,
        displayType: payload.displayType,
        imageUrl: payload.imageUrl,
        guild
    });
    let { webhookId, webhookToken } = existingRecord?.webhook_id && existingRecord?.webhook_token
        ? { webhookId: existingRecord.webhook_id, webhookToken: existingRecord.webhook_token }
        : await ensureWebhookForChannel(doc, 'button_messages', channelId, botToken, (guild?.name || 'Vice Tickets').slice(0, 80));

    const messagePayload = {
        content: sanitizeSendContent(payload.message) || undefined,
        embeds: embedPayload ? [embedPayload] : [],
        components,
        username: guild?.name || undefined,
        avatar_url: resolveGuildIconUrl(guild) || undefined
    };

    let result;
    let messageId = messageIdToEdit;
    let strippedEmojis = false;
    try {
        const delivery = await sendOrRecoverWebhookMessage({ webhookId, webhookToken, messageId, payload: messagePayload, createWebhook: () => createChannelWebhookWithToken(botToken, channelId, (guild?.name || 'Vice Tickets').slice(0, 80)) });
        result = delivery.result;
        webhookId = delivery.webhookId;
        webhookToken = delivery.webhookToken;
        messageId = delivery.messageId;
    } catch (sendError) {
        const discordCode = sendError?.response?.data?.code;
        if (discordCode === 50035) {
            // Invalid Form Body — likely invalid/deleted emojis. Retry without emojis.
            console.warn('[sendButtonCollectionMessage] 50035 Invalid Form Body — retrying without emojis. Details:', JSON.stringify(sendError?.response?.data?.errors || {}));
            const fallbackComponents = buildButtonComponentsPayload(collection, { stripEmojis: true });
            if (fallbackComponents.length) {
                messagePayload.components = fallbackComponents;
                const delivery = await sendOrRecoverWebhookMessage({ webhookId, webhookToken, messageId, payload: messagePayload, createWebhook: () => createChannelWebhookWithToken(botToken, channelId, (guild?.name || 'Vice Tickets').slice(0, 80)) });
                result = delivery.result;
                webhookId = delivery.webhookId;
                webhookToken = delivery.webhookToken;
                messageId = delivery.messageId;
                strippedEmojis = true;
            } else {
                throw sendError;
            }
        } else {
            throw sendError;
        }
    }

    messageId = messageId || result?.id || messageIdToEdit;

    if (messageId) {
        const panelPayload = createSavedPanelDraft({
            channelId,
            collectionIds: [collectionId],
            message: payload.message,
            displayType: payload.displayType,
            embed: payload.embed,
            imageUrl: payload.imageUrl
        });
        const record = {
            message_id: messageId,
            channel_id: channelId,
            button_collection_id: panelPayload.collectionIds[0] || collectionId,
            webhook_id: webhookId || null,
            webhook_token: webhookToken || null,
            // The delivery payload may resolve aliases; retain the complete
            // editor source so reopening this panel never loses its content.
            message: panelPayload.message,
            display_type: panelPayload.displayType,
            embed: panelPayload.embed,
            image_url: panelPayload.imageUrl,
            panel_payload: panelPayload,
            last_sent_at: new Date().toISOString()
        };

        await persistPublishedMessageRecord(doc, 'button_messages', record);
    }

    return {
        messageId: messageId || null,
        channelId,
        updated: Boolean(existingRecord),
        strippedEmojis
    };
}

module.exports = {
    getTicketOverview,
    getTicketAnalytics,
    getMenuInsights,
    getMenuCollections,
    createMenuCollection,
    updateMenuCollection,
    deleteMenuCollection,
    getButtonCollections,
    createButtonCollection,
    updateButtonCollection,
    deleteButtonCollection,
    getTicketSettings,
    updateTicketSettings,
    sendMenuCollectionsMessage,
    sendButtonCollectionMessage
};
