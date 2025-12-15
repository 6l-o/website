const { randomUUID } = require('crypto');
const mongoose = require('mongoose');
const TicketModel = require('../../models/ticket');
const TicketsDataModel = require('../../models/ticketsData');
const { BUTTON_STYLES } = require('../../models/schemas/buttonCollections');

const VALID_TICKET_SYSTEMS = new Set(['default', 'accept_ticket', 'claim_ticket']);

const OPEN_STATUSES = new Set(['opened', 'processing', 'accepted', 'req', 'claimed']);
const CLOSED_STATUSES = new Set(['closed', 'saved', 'deleted', 'resolved']);
const OPEN_STATUS_ARRAY = Array.from(OPEN_STATUSES);
const CLOSED_STATUS_ARRAY = Array.from(CLOSED_STATUSES);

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
    ['year', 'year']
]);

const DEFAULT_RANGE = 'month';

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

function cloneMenuCollections(menuCollections = []) {
    return menuCollections.map((collection) => ({
        id: normalizeId(collection?.id) || randomUUID(),
        name: String(collection?.name || 'Untitled collection'),
        placeholder: typeof collection?.placeholder === 'string' ? collection.placeholder : 'Select an option',
        max_values: Number.isFinite(collection?.max_values) ? Number(collection.max_values) : 1,
        min_values: Number.isFinite(collection?.min_values) ? Number(collection.min_values) : 1,
        emoji: normalizeEmojiValue(collection?.emoji),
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
        menu_collections: cloneMenuCollections(doc.menu_collections),
        button_collections: cloneButtonCollections(doc.button_collections)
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

function resolveRange(rangeKey) {
    const normalizedKey = RANGE_ALIASES.get(rangeKey?.toLowerCase?.() || '') || DEFAULT_RANGE;
    const window = RANGE_WINDOWS[normalizedKey] || RANGE_WINDOWS[DEFAULT_RANGE];
    const now = new Date();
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
    return date.toISOString().slice(0, 10);
}

function generateTimelineBuckets(start, end, resolution = 'day') {
    if (resolution === 'hour') {
        const buckets = [];
        const cursor = new Date(start);
        const limit = new Date(end);
        cursor.setUTCMinutes(0, 0, 0);
        limit.setUTCMinutes(0, 0, 0);

        while (cursor <= limit) {
            buckets.push({ date: cursor.toISOString(), count: 0 });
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

async function getTicketAnalytics(guildId, rangeKey) {
    const range = resolveRange(rangeKey);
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
                                timezone: 'UTC'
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
                                timezone: 'UTC'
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

    buckets.forEach((bucket) => {
        if (typeof bucket.open !== 'number') bucket.open = 0;
        if (typeof bucket.closed !== 'number') bucket.closed = 0;
        bucket.total = bucket.open + bucket.closed;
        bucket.count = bucket.total;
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

    return {
        range: range.label,
        resolution: range.resolution,
        start: range.start,
        end: range.end,
        timeline: buckets,
        perMenu: perMenuFormatted,
        timeframes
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

    if (hasOwn(option, 'displayType')) {
        payload.displayType = option.displayType === 'embed' ? 'embed' : 'image';
    }

    if (hasOwn(option, 'embed')) {
        payload.embed = option.displayType === 'embed' && option.embed && typeof option.embed === 'object'
            ? option.embed
            : null;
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

    if (hasOwn(option, 'displayType')) {
        payload.displayType = option.displayType === 'embed' ? 'embed' : 'image';
    }

    if (hasOwn(option, 'embed')) {
        payload.embed = option.displayType === 'embed' && option.embed && typeof option.embed === 'object'
            ? option.embed
            : null;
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
    ['owner_guard', 'boolean']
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
    updateTicketSettings
};
