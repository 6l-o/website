const ExcelJS = require('exceljs');
const axios = require('axios');
const TicketsData = require('../../models/ticketsData');
const TicketModel = require('../../models/ticket');
const { getUser, getGuild, hasBotToken } = require('../lib/discordApi');
const { findLogsForChannels } = require('./logLookupService');

const OPEN_STATUSES = ['opened', 'processing', 'accepted', 'req', 'claimed'];
const PENDING_STATUSES = ['req', 'processing'];
const CLOSED_STATUSES = ['closed', 'saved', 'deleted', 'resolved'];
const TICKET_TABLE_PAGE_SIZE = 15;

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildStatusFilter(status) {
    if (!status) return undefined;

    const normalized = status.toLowerCase();

    if (normalized === 'open') {
        return { $in: OPEN_STATUSES };
    }

    if (normalized === 'pending') {
        return { $in: PENDING_STATUSES };
    }

    if (normalized === 'closed') {
        return { $in: CLOSED_STATUSES };
    }

    const directStatuses = status.split(',').map((s) => s.trim()).filter(Boolean);
    if (directStatuses.length) {
        return { $in: directStatuses };
    }

    return undefined;
}

function buildAvatarUrl(user) {
    if (!user) return null;
    if (user.avatar) {
        const format = user.avatar.startsWith('a_') ? 'gif' : 'png';
        return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${format}`;
    }

    const discriminator = Number.parseInt(user.discriminator, 10);
    const fallbackIndex = Number.isNaN(discriminator) ? 0 : discriminator % 5;
    return `https://cdn.discordapp.com/embed/avatars/${fallbackIndex}.png`;
}

function extractSnowflake(value) {
    if (!value) return null;
    const match = String(value).match(/\d{15,22}/);
    return match ? match[0] : null;
}

async function fetchDiscordProfiles(tickets) {
    if (!hasBotToken || !tickets.length) {
        return { userMap: new Map(), guildMap: new Map() };
    }

    const uniqueUserIds = new Set();
    const uniqueGuildIds = new Set();

    tickets.forEach((ticket) => {
        if (ticket.user_id) uniqueUserIds.add(ticket.user_id);
        if (ticket.admin_id) uniqueUserIds.add(ticket.admin_id);
        if (ticket.guild_id) uniqueGuildIds.add(ticket.guild_id);
    });

    const userMap = new Map();
    const guildMap = new Map();

    await Promise.all([
        Promise.all(Array.from(uniqueUserIds).map(async (id) => {
            try {
                const data = await getUser(id);
                if (data) {
                    userMap.set(id, {
                        id: data.id,
                        username: data.username,
                        globalName: data.global_name,
                        discriminator: data.discriminator,
                        avatar: buildAvatarUrl(data)
                    });
                } else if (!userMap.has(id)) {
                    userMap.set(id, null);
                }
            } catch (err) {
                userMap.set(id, null);
            }
        })),
        Promise.all(Array.from(uniqueGuildIds).map(async (id) => {
            try {
                const data = await getGuild(id);
                if (data) {
                    guildMap.set(id, {
                        id: data.id,
                        name: data.name,
                        icon: data.icon
                    });
                } else if (!guildMap.has(id)) {
                    guildMap.set(id, null);
                }
            } catch (err) {
                guildMap.set(id, null);
            }
        }))
    ]);

    return { userMap, guildMap };
}

async function buildSearchStats({ guildId, search }) {
    const targetId = extractSnowflake(search);
    if (!guildId || !targetId) return null;

    const now = Date.now();
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const baseMatch = {
        guild_id: guildId,
        $or: [
            { user_id: targetId },
            { admin_id: targetId }
        ]
    };

    const countStage = {
        _id: null,
        all: { $sum: 1 },
        asUser: { $sum: { $cond: [{ $eq: ['$user_id', targetId] }, 1, 0] } },
        asAdmin: { $sum: { $cond: [{ $eq: ['$admin_id', targetId] }, 1, 0] } }
    };

    const facet = await TicketsData.aggregate([
        { $match: baseMatch },
        {
            $facet: {
                total: [ { $group: countStage } ],
                day: [ { $match: { createdAt: { $gte: dayAgo } } }, { $group: countStage } ],
                week: [ { $match: { createdAt: { $gte: weekAgo } } }, { $group: countStage } ],
                month: [ { $match: { createdAt: { $gte: monthAgo } } }, { $group: countStage } ],
                latest: [ { $sort: { createdAt: -1 } }, { $limit: 1 }, { $project: { createdAt: 1, status: 1, channel_id: 1 } } ]
            }
        }
    ]);

    const first = Array.isArray(facet) ? facet[0] || {} : {};
    const pickCounts = (arr) => {
        if (!Array.isArray(arr) || !arr[0]) return { all: 0, asUser: 0, asAdmin: 0 };
        return {
            all: Number(arr[0].all) || 0,
            asUser: Number(arr[0].asUser) || 0,
            asAdmin: Number(arr[0].asAdmin) || 0
        };
    };

    let profile = null;
    if (hasBotToken) {
        try {
            const user = await getUser(targetId);
            if (user) {
                profile = {
                    id: user.id,
                    username: user.username,
                    globalName: user.global_name,
                    avatar: buildAvatarUrl(user)
                };
            }
        } catch (err) {
            // ignore profile failures
        }
    }

    return {
        targetId,
        profile,
        counts: {
            total: pickCounts(first.total),
            day: pickCounts(first.day),
            week: pickCounts(first.week),
            month: pickCounts(first.month)
        },
        latest: Array.isArray(first.latest) && first.latest[0]
            ? {
                createdAt: first.latest[0].createdAt || null,
                status: first.latest[0].status || null,
                channelId: first.latest[0].channel_id || null
            }
            : null
    };
}

function resolveRangeStart(range) {
    if (!range) return null;

    const normalized = String(range).trim().toLowerCase();
    const rangeMap = new Map([
        ['day', 1],
        ['1d', 1],
        ['week', 7],
        ['1w', 7],
        ['month', 30],
        ['1m', 30],
        ['3month', 90],
        ['3m', 90],
        ['6month', 180],
        ['6m', 180],
        ['year', 365],
        ['1y', 365]
    ]);

    const days = rangeMap.get(normalized);
    if (!days || !Number.isFinite(days)) return null;

    const now = Date.now();
    const ms = days * 24 * 60 * 60 * 1000;
    return new Date(now - ms);
}

function coerceDate(value) {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateOnly(value) {
    const date = coerceDate(value);
    return date ? date.toISOString().slice(0, 10) : null;
}
 
async function listTickets(options = {}) {
    const {
        guildId,
        search,
        status,
        limit = 20,
        page = 1,
        sort = 'createdAt',
        menuCollectionId,
        menuOptionId,
        buttonCollectionId,
        buttonOptionId,
        start,
        end
    } = options;

    const normalizedGuildId = typeof guildId === 'string' ? guildId.trim() : String(guildId || '').trim();
    if (!normalizedGuildId) {
        throw new Error('guildId is required');
    }

    const numericLimit = TICKET_TABLE_PAGE_SIZE;
    const numericPage = Math.max(parseInt(page, 10) || 1, 1);
    const skip = (numericPage - 1) * numericLimit;

    const query = { guild_id: normalizedGuildId };
    const statusFilter = buildStatusFilter(status);
    if (statusFilter) {
        query.status = statusFilter;
    }

    if (menuCollectionId) {
        query.menu_collection_id = menuCollectionId;
    }

    if (menuOptionId) {
        query.menu_option_id = menuOptionId;
    }

    if (buttonCollectionId) {
        query.button_collection_id = buttonCollectionId;
    }

    if (buttonOptionId) {
        query.button_option_id = buttonOptionId;
    }

    if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        query.$or = [
            { channel_id: regex },
            { user_id: regex },
            { admin_id: regex },
            { reason: regex }
        ];
    }
 
    const createdStart = coerceDate(start);
    const createdEnd = coerceDate(end);
    if (createdStart || createdEnd) {
        query.createdAt = {};
        if (createdStart) query.createdAt.$gte = createdStart;
        if (createdEnd) query.createdAt.$lte = createdEnd;
    }
 
    const sortSpec = sort === 'updatedAt' ? { updatedAt: -1 } : { createdAt: -1 };

    const [tickets, total, guildConfig, searchStats] = await Promise.all([
        TicketsData.find(query)
            .sort(sortSpec)
            .skip(skip)
            .limit(numericLimit)
            .lean(),
        TicketsData.countDocuments(query),
        TicketModel.findOne({ guild_id: normalizedGuildId })
            .select({ guild_id: 1, prefix: 1, ticket_system: 1, ticket_name: 1 })
            .lean(),
        buildSearchStats({ guildId: normalizedGuildId, search })
    ]);

    const scopedTickets = tickets.filter((ticket) => String(ticket?.guild_id || '').trim() === normalizedGuildId);

    const logLookupCandidates = scopedTickets
        .filter((ticket) => CLOSED_STATUSES.includes(ticket.status) || ticket.delete_status)
        .map((ticket) => ticket.channel_id)
        .filter(Boolean);

    const logMap = logLookupCandidates.length
        ? await findLogsForChannels(logLookupCandidates)
        : new Map();

    const { userMap, guildMap } = await fetchDiscordProfiles(scopedTickets);
    const configMap = guildConfig ? new Map([[guildConfig.guild_id, guildConfig]]) : new Map();

    const payload = scopedTickets.map((ticket) => {
        const requester = userMap.get(ticket.user_id) || { id: ticket.user_id };
        const admin = ticket.admin_id ? (userMap.get(ticket.admin_id) || { id: ticket.admin_id }) : null;
        const guild = guildMap.get(ticket.guild_id) || { id: ticket.guild_id };
        const config = configMap.get(ticket.guild_id) || {};
        const channelId = ticket.channel_id ? String(ticket.channel_id) : null;
        const logEntry = channelId ? logMap.get(channelId) : null;
        const logUrl = logEntry?.logId ? `/logs/${encodeURIComponent(logEntry.logId)}` : null;

        return {
            id: ticket._id,
            guild: {
                id: ticket.guild_id,
                name: guild?.name || ticket.guild_id,
                icon: guild?.icon || null,
                ticketSystem: config.ticket_system || 'default',
                ticketNameMode: config.ticket_name || 1,
                prefix: config.prefix || '!'
            },
            channelId: ticket.channel_id,
            requester,
            admin,
            status: ticket.status,
            saveStatus: ticket.save_status,
            deleteStatus: ticket.delete_status,
            pointStatus: ticket.point_status,
            reason: ticket.reason,
            menuCollection: (ticket.menu_collection_id || ticket.menu_collection_name) ? {
                id: ticket.menu_collection_id,
                name: ticket.menu_collection_name
            } : null,
            menuOption: (ticket.menu_option_id || ticket.menu_option_label) ? {
                id: ticket.menu_option_id,
                label: ticket.menu_option_label
            } : null,
            buttonCollection: (ticket.button_collection_id || ticket.button_collection_name) ? {
                id: ticket.button_collection_id,
                name: ticket.button_collection_name
            } : null,
            buttonOption: (ticket.button_option_id || ticket.button_option_label) ? {
                id: ticket.button_option_id,
                label: ticket.button_option_label
            } : null,
            createdAt: ticket.createdAt,
            updatedAt: ticket.updatedAt,
            logAvailable: Boolean(logUrl),
            logUrl
        };
    });

    return {
        tickets: payload,
        pagination: {
            page: numericPage,
            limit: numericLimit,
            total,
            pages: Math.max(Math.ceil(total / numericLimit), 1)
        },
        searchStats: search ? searchStats : null
    };
}

function describeRange(range) {
    const normalizedRange = range ? String(range).trim().toLowerCase() : '';
    const mapping = new Map([
        ['day', 'Last 1 day'],
        ['1d', 'Last 1 day'],
        ['week', 'Last 7 days'],
        ['1w', 'Last 7 days'],
        ['month', 'Last 30 days'],
        ['1m', 'Last 30 days'],
        ['3month', 'Last 90 days'],
        ['3m', 'Last 90 days'],
        ['6month', 'Last 180 days'],
        ['6m', 'Last 180 days'],
        ['year', 'Last 365 days'],
        ['1y', 'Last 365 days']
    ]);

    return normalizedRange ? (mapping.get(normalizedRange) || normalizedRange) : 'All time';
}

function buildFilterSummary({
    range,
    status,
    menuCollectionId,
    menuOptionId,
    buttonCollectionId,
    buttonOptionId,
    start,
    end
}) {
    const parts = [];

    const startLabel = formatDateOnly(start);
    const endLabel = formatDateOnly(end);
    if (startLabel || endLabel) {
        parts.push(`Range: ${startLabel || '—'} to ${endLabel || 'now'}`);
    } else {
        parts.push(`Range: ${describeRange(range)}`);
    }
    const statusDisplay = status
        ? status.split(',').map((value) => value.trim()).filter(Boolean)
            .map((value) => value.charAt(0).toUpperCase() + value.slice(1))
            .join(', ') || 'Custom'
        : 'All';
    parts.push(`Status: ${statusDisplay}`);

    if (menuCollectionId) {
        parts.push(`Menu ID: ${menuCollectionId}`);
    } else {
        parts.push('Menu: All');
    }

    if (menuOptionId) {
        parts.push(`Option ID: ${menuOptionId}`);
    } else {
        parts.push('Option: All');
    }

    if (buttonCollectionId) {
        parts.push(`Button collection: ${buttonCollectionId}`);
    } else {
        parts.push('Buttons: All');
    }

    if (buttonOptionId) {
        parts.push(`Button option: ${buttonOptionId}`);
    } else {
        parts.push('Button choice: All');
    }

    return parts.join('  •  ');
}

async function exportTicketsExcel(options = {}) {
    const {
        guildId,
        range,
        search,
        status,
        menuCollectionId,
        menuOptionId,
        buttonCollectionId,
        buttonOptionId,
        start,
        end
    } = options;

    if (!guildId) {
        throw new Error('guildId is required');
    }

    const query = { guild_id: guildId };
    const statusFilter = buildStatusFilter(status);
    if (statusFilter) {
        query.status = statusFilter;
    }

    if (menuCollectionId) {
        query.menu_collection_id = menuCollectionId;
    }

    if (menuOptionId) {
        query.menu_option_id = menuOptionId;
    }

    if (buttonCollectionId) {
        query.button_collection_id = buttonCollectionId;
    }

    if (buttonOptionId) {
        query.button_option_id = buttonOptionId;
    }

    const createdStart = coerceDate(start);
    const createdEnd = coerceDate(end);

    if (createdStart || createdEnd) {
        query.createdAt = {};
        if (createdStart) query.createdAt.$gte = createdStart;
        if (createdEnd) query.createdAt.$lte = createdEnd;
    } else {
        const rangeStart = resolveRangeStart(range);
        if (rangeStart) {
            query.createdAt = { $gte: rangeStart };
        }
    }

    if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        query.$or = [
            { channel_id: regex },
            { user_id: regex },
            { admin_id: regex },
            { reason: regex }
        ];
    }

    const tickets = await TicketsData.find(query)
        .sort({ createdAt: -1 })
        .lean();

    const aggregateMap = new Map();

    for (const ticket of tickets) {
        const rawMenuType = (ticket.menu_collection_name && ticket.menu_collection_name.trim()) || ticket.menu_collection_id || 'Unknown Menu';
        const rawMenuOption = (ticket.menu_option_label && ticket.menu_option_label.trim()) || ticket.menu_option_id || 'Unknown Option';
        const rawButtonCollection = (ticket.button_collection_name && ticket.button_collection_name.trim()) || ticket.button_collection_id || 'Unknown Buttons';
        const rawButtonOption = (ticket.button_option_label && ticket.button_option_label.trim()) || ticket.button_option_id || 'Unknown Button';

        const menuType = rawMenuType || 'Unknown Menu';
        const menuOption = rawMenuOption || 'Unknown Option';
        const buttonCollection = rawButtonCollection || 'Unknown Buttons';
        const buttonOption = rawButtonOption || 'Unknown Button';
        const key = `${menuType}||${menuOption}||${buttonCollection}||${buttonOption}`;

        if (!aggregateMap.has(key)) {
            aggregateMap.set(key, {
                menuType,
                menuOption,
                buttonCollection,
                buttonOption,
                count: 0
            });
        }

        const entry = aggregateMap.get(key);
        entry.count += 1;
    }

    const sortedRecords = Array.from(aggregateMap.values()).sort((a, b) => {
        const menuCompare = a.menuType.toLowerCase().localeCompare(b.menuType.toLowerCase());
        if (menuCompare !== 0) {
            return menuCompare;
        }
        const optionCompare = a.menuOption.toLowerCase().localeCompare(b.menuOption.toLowerCase());
        if (optionCompare !== 0) {
            return optionCompare;
        }
        const buttonCollectionCompare = a.buttonCollection.toLowerCase().localeCompare(b.buttonCollection.toLowerCase());
        if (buttonCollectionCompare !== 0) {
            return buttonCollectionCompare;
        }
        return a.buttonOption.toLowerCase().localeCompare(b.buttonOption.toLowerCase());
    });

    const timestamp = new Date().toISOString().slice(0, 10);
    const normalizedRange = range ? String(range).toLowerCase() : 'all';
    const rangeSlug = (createdStart || createdEnd)
        ? `custom_${formatDateOnly(createdStart) || 'start'}_${formatDateOnly(createdEnd) || 'now'}`
        : normalizedRange;
    const filename = `tickets_${guildId}_${rangeSlug}_${timestamp}.xlsx`;

    const workbook = new ExcelJS.Workbook();
    const generatedAt = new Date();

    workbook.creator = 'Ticket Dashboard';
    workbook.lastModifiedBy = 'Ticket Dashboard';
    workbook.created = generatedAt;
    workbook.modified = generatedAt;

    const worksheet = workbook.addWorksheet('Menu Summary', {
        views: [{ state: 'frozen', ySplit: 6 }]
    });

    worksheet.mergeCells('A1:E1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'Ticket Menu Option Summary';
    titleCell.font = { name: 'Segoe UI', size: 16, bold: true, color: { argb: 'FF0F172A' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    worksheet.getRow(1).height = 26;

    worksheet.mergeCells('A2:E2');
    const guildCell = worksheet.getCell('A2');
    guildCell.value = `Guild ID: ${guildId}`;
    guildCell.font = { name: 'Segoe UI', size: 11, color: { argb: 'FF1F2937' } };
    guildCell.alignment = { vertical: 'middle', horizontal: 'center' };

    worksheet.mergeCells('A3:E3');
    const filterCell = worksheet.getCell('A3');
    filterCell.value = buildFilterSummary({
        range,
        status,
        menuCollectionId,
        menuOptionId,
        buttonCollectionId,
        buttonOptionId,
        start: createdStart,
        end: createdEnd
    });
    filterCell.font = { name: 'Segoe UI', size: 11, italic: true, color: { argb: 'FF4B5563' } };
    filterCell.alignment = { vertical: 'middle', horizontal: 'center' };

    worksheet.mergeCells('A4:E4');
    const generatedCell = worksheet.getCell('A4');
    generatedCell.value = `Generated at ${generatedAt.toISOString()}`;
    generatedCell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF6B7280' } };
    generatedCell.alignment = { vertical: 'middle', horizontal: 'center' };

    worksheet.mergeCells('A5:E5');
    const noteCell = worksheet.getCell('A5');
    noteCell.value = 'Counts represent the number of tickets opened per menu option within the selected filters.';
    noteCell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF9CA3AF' } };
    noteCell.alignment = { vertical: 'middle', horizontal: 'center' };

    worksheet.getColumn(1).width = 28;
    worksheet.getColumn(2).width = 32;
    worksheet.getColumn(3).width = 28;
    worksheet.getColumn(4).width = 28;
    worksheet.getColumn(5).width = 18;

    const tableRows = sortedRecords.map((record) => [
        record.menuType,
        record.menuOption,
        record.buttonCollection,
        record.buttonOption,
        record.count
    ]);
    const tableName = `MenuSummary_${Date.now().toString(36)}`;
    const tableStartRow = 6;

    const tableColumns = [
        { name: 'Menu Type', totalsRowLabel: 'Totals', filterButton: true },
        { name: 'Menu Option', totalsRowLabel: sortedRecords.length ? '' : 'No data', filterButton: true },
        { name: 'Button Collection', totalsRowLabel: '', filterButton: true },
        { name: 'Button Option', totalsRowLabel: '', filterButton: true },
        { name: 'Ticket Count', totalsRowFunction: 'sum', filterButton: true }
    ];

    worksheet.addTable({
        name: tableName,
        ref: `A${tableStartRow}`,
        headerRow: true,
        totalsRow: true,
        style: { theme: 'TableStyleMedium9', showRowStripes: true },
        columns: tableColumns,
        rows: tableRows
    });

    worksheet.views = [{ state: 'frozen', ySplit: tableStartRow }];
    worksheet.getColumn(5).numFmt = '#,##0';
    if (!sortedRecords.length) {
        const totalsRowIndex = tableStartRow + tableRows.length + 1;
        const messageRowIndex = totalsRowIndex + 1;
        worksheet.mergeCells(`A${messageRowIndex}:E${messageRowIndex}`);
        const messageCell = worksheet.getCell(`A${messageRowIndex}`);
        messageCell.value = 'No tickets found for the selected filters.';
        messageCell.font = { name: 'Segoe UI', size: 11, italic: true, color: { argb: 'FF9CA3AF' } };
        messageCell.alignment = { horizontal: 'center', vertical: 'middle' };
    }

    const rawBuffer = await workbook.xlsx.writeBuffer();
    const buffer = Buffer.isBuffer(rawBuffer) ? rawBuffer : Buffer.from(rawBuffer);

    return {
        filename,
        buffer
    };
}

module.exports = {
    listTickets,
    exportTicketsExcel
};
