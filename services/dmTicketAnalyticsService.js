const mongoose = require('mongoose');
const DmTicket = require('../models/dmTicket');
const DmTicketCollection = require('../models/dmTicketCollection');

const MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;

function resolveRange(startValue, endValue) {
    const now = new Date();
    let end = endValue ? new Date(endValue) : now;
    let start = startValue ? new Date(startValue) : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
        const error = new Error('Invalid analytics date range.');
        error.statusCode = 400;
        throw error;
    }
    if (endValue && /^\d{4}-\d{2}-\d{2}$/.test(String(endValue))) {
        end.setUTCHours(23, 59, 59, 999);
    }
    if (end > now) end = now;
    if (start > end) [start, end] = [end, start];
    if (end.getTime() - start.getTime() > MAX_RANGE_MS) {
        start = new Date(end.getTime() - MAX_RANGE_MS);
    }
    return { start, end };
}

function analyticsCollectionIds(access, requestedCollectionId = null) {
    const allowed = (access.canConfigure || access.isTicketOwner || access.isGuildAdmin)
        ? null
        : access.collections
            .filter((entry) => entry.permissions.includes('analytics.view'))
            .map((entry) => entry.collectionId);
    if (requestedCollectionId) {
        const normalized = String(requestedCollectionId);
        if (!mongoose.isValidObjectId(normalized) || (allowed && !allowed.includes(normalized))) {
            const error = new Error('You do not have analytics access to this collection.');
            error.statusCode = 403;
            throw error;
        }
        return [normalized];
    }
    if (allowed && !allowed.length) {
        const error = new Error('You do not have analytics access.');
        error.statusCode = 403;
        throw error;
    }
    return allowed;
}

function bucketExpression(bucket) {
    if (bucket === 'month') return { format: '%Y-%m', date: '$createdAt', timezone: 'UTC' };
    if (bucket === 'week') return { format: '%G-W%V', date: '$createdAt', timezone: 'UTC' };
    return { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' };
}

function scopedActivityMatch(access, collectionIds) {
    if (access.canConfigure || access.isTicketOwner || access.isGuildAdmin) {
        return collectionIds ? { collection_id: { $in: collectionIds } } : {};
    }
    const allowed = new Set((collectionIds || access.collections.map((entry) => entry.collectionId)).map(String));
    const managerIds = access.collections.filter((entry) => entry.permissions.includes('ticket.view.all') && allowed.has(String(entry.collectionId))).map((entry) => String(entry.collectionId));
    const supportIds = access.collections.filter((entry) => !managerIds.includes(String(entry.collectionId)) && entry.permissions.includes('ticket.view.assigned') && allowed.has(String(entry.collectionId))).map((entry) => String(entry.collectionId));
    const branches = [];
    if (managerIds.length) branches.push({ collection_id: { $in: managerIds } });
    if (supportIds.length) {
        branches.push({
            collection_id: { $in: supportIds },
            $or: [{ claimed_by: String(access.userId) }, { closed_by: String(access.userId) }]
        });
    }
    return branches.length ? { $or: branches } : { _id: null };
}

async function getDmAnalytics(guildId, access, options = {}) {
    const { start, end } = resolveRange(options.start, options.end);
    const collectionIds = analyticsCollectionIds(access, options.collectionId);
    const baseMatch = {
        guild_id: String(guildId),
        createdAt: { $gte: start, $lte: end }
    };
    const scopeMatch = scopedActivityMatch(access, collectionIds);
    const match = Object.keys(scopeMatch).length ? { $and: [baseMatch, scopeMatch] } : baseMatch;
    const bucket = ['day', 'week', 'month'].includes(options.bucket) ? options.bucket : 'day';

    const [result, collections, recent] = await Promise.all([
        DmTicket.aggregate([
            { $match: match },
            {
                $facet: {
                    totals: [{
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
                            claimed: { $sum: { $cond: [{ $eq: ['$status', 'claimed'] }, 1, 0] } },
                            closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } },
                            dmFailed: { $sum: { $cond: [{ $eq: ['$close_reason', 'dm_failed'] }, 1, 0] } },
                            averageFirstResponseMs: { $avg: '$first_response_ms' },
                            averageResolutionMs: { $avg: '$resolution_ms' }
                        }
                    }],
                    timeline: [
                        { $group: {
                            _id: { $dateToString: bucketExpression(bucket) },
                            count: { $sum: 1 },
                            open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
                            closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } }
                        } },
                        { $sort: { _id: 1 } }
                    ],
                    perCollection: [{
                        $group: {
                            _id: '$collection_id',
                            total: { $sum: 1 },
                            open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
                            claimed: { $sum: { $cond: [{ $eq: ['$status', 'claimed'] }, 1, 0] } },
                            closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } },
                            dmFailed: { $sum: { $cond: [{ $eq: ['$close_reason', 'dm_failed'] }, 1, 0] } },
                            averageFirstResponseMs: { $avg: '$first_response_ms' },
                            averageResolutionMs: { $avg: '$resolution_ms' }
                        }
                    }],
                    staffClaims: [
                        { $match: { claimed_by: { $type: 'string' } } },
                        {
                            $group: {
                                _id: { collectionId: '$collection_id', staffId: '$claimed_by' },
                                staffName: { $last: '$claimed_by_name' },
                                staffAvatar: { $last: '$claimed_by_avatar' },
                                claimed: { $sum: 1 },
                                averageFirstResponseMs: { $avg: '$first_response_ms' },
                                averageResolutionMs: { $avg: '$resolution_ms' }
                            }
                        },
                        { $sort: { claimed: -1 } }
                    ],
                    staffClosed: [
                        { $match: { status: 'closed', closed_by: { $type: 'string' } } },
                        {
                            $group: {
                                _id: { collectionId: '$collection_id', staffId: '$closed_by' },
                                staffName: { $last: '$closed_by_name' },
                                closed: { $sum: 1 }
                            }
                        }
                    ]
                }
            }
        ]),
        DmTicketCollection.find({
            guild_id: String(guildId),
            ...(collectionIds ? { _id: { $in: collectionIds } } : {})
        }, { name: 1 }).lean(),
        DmTicket.find(match, {
            collection_id: 1,
            collection_name: 1,
            user_name: 1,
            user_id: 1,
            user_avatar: 1,
            status: 1,
            claimed_by_name: 1,
            claimed_by: 1,
            closed_by: 1,
            closed_by_name: 1,
            opened_at: 1,
            last_message_at: 1,
            closed_at: 1,
            close_reason: 1,
            message_count: 1,
            createdAt: 1
        })
            .sort({ last_message_at: -1, createdAt: -1 }).limit(30).lean()
    ]);

    const collectionNames = new Map(collections.map((entry) => [String(entry._id), entry.name]));
    const facets = result[0] || {};
    const totals = facets.totals?.[0] || {
        total: 0, open: 0, claimed: 0, closed: 0, dmFailed: 0,
        averageFirstResponseMs: null, averageResolutionMs: null
    };
    const staffMap = new Map();
    for (const entry of facets.staffClaims || []) {
        const key = `${entry._id.collectionId}:${entry._id.staffId}`;
        staffMap.set(key, {
            collectionId: entry._id.collectionId,
            collectionName: collectionNames.get(String(entry._id.collectionId)) || 'Archived collection',
            staffId: entry._id.staffId,
            staffName: entry.staffName || entry._id.staffId,
            staffAvatar: entry.staffAvatar || null,
            claimed: entry.claimed,
            closed: 0,
            averageFirstResponseMs: entry.averageFirstResponseMs,
            averageResolutionMs: entry.averageResolutionMs
        });
    }
    for (const entry of facets.staffClosed || []) {
        const key = `${entry._id.collectionId}:${entry._id.staffId}`;
        const current = staffMap.get(key) || {
            collectionId: entry._id.collectionId,
            collectionName: collectionNames.get(String(entry._id.collectionId)) || 'Archived collection',
            staffId: entry._id.staffId,
            staffName: entry.staffName || entry._id.staffId,
            staffAvatar: null,
            claimed: 0,
            averageFirstResponseMs: null,
            averageResolutionMs: null
        };
        current.closed = entry.closed;
        if (!current.staffName) current.staffName = entry.staffName || entry._id.staffId;
        staffMap.set(key, current);
    }

    return {
        range: { start: start.toISOString(), end: end.toISOString(), bucket },
        totals,
        timeline: (facets.timeline || []).map((entry) => ({ bucket: entry._id, count: entry.count, open: entry.open, closed: entry.closed })),
        collections: (facets.perCollection || []).map((entry) => ({
            collectionId: entry._id,
            collectionName: collectionNames.get(String(entry._id)) || 'Archived collection',
            total: entry.total,
            open: entry.open,
            claimed: entry.claimed,
            closed: entry.closed,
            dmFailed: entry.dmFailed,
            averageFirstResponseMs: entry.averageFirstResponseMs,
            averageResolutionMs: entry.averageResolutionMs
        })),
        staff: [...staffMap.values()].sort((left, right) => (right.closed - left.closed) || (right.claimed - left.claimed)),
        recent: recent.map((ticket) => ({
            id: String(ticket._id),
            collectionId: ticket.collection_id,
            collectionName: ticket.collection_name || collectionNames.get(String(ticket.collection_id)) || 'DM collection',
            member: ticket.user_name || ticket.user_id,
            memberId: ticket.user_id,
            memberAvatar: ticket.user_avatar || null,
            status: ticket.status,
            staff: ticket.claimed_by_name || ticket.closed_by_name || null,
            staffId: ticket.claimed_by || ticket.closed_by || null,
            assignedStaff: ticket.claimed_by_name || null,
            assignedStaffId: ticket.claimed_by || null,
            closedBy: ticket.closed_by_name || null,
            closedById: ticket.closed_by || null,
            openedAt: ticket.opened_at || ticket.createdAt,
            updatedAt: ticket.last_message_at || ticket.createdAt,
            closedAt: ticket.closed_at || null,
            closeReason: ticket.close_reason || null,
            messageCount: Number(ticket.message_count) || 0
        }))
    };
}

module.exports = {
    getDmAnalytics,
    resolveRange,
    analyticsCollectionIds
};
