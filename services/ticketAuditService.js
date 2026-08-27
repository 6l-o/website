const TicketAuditLog = require('../../models/ticketAudit');

const RANGE_TO_DAYS = {
    day: 1,
    week: 7,
    month: 30,
    quarter: 90,
    half: 180,
    year: 365
};

function buildAvatarUrl(userId, avatarHash) {
    if (!userId || !avatarHash) return null;
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.png`;
}

function normalizeUser(user) {
    if (!user) return {};
    const id = user.id || user.userId || user.user_id || null;
    const username = user.username || user.user_name || null;
    const discriminator = user.discriminator || user.user_discriminator || null;
    const globalName = user.globalName || user.global_name || null;
    const avatarHash = user.avatar || user.user_avatar_hash || null;
    const avatar = user.avatarUrl || user.user_avatar || buildAvatarUrl(id, avatarHash) || null;

    return {
        id,
        name: globalName || username || id,
        discriminator,
        global_name: globalName,
        avatar,
        avatar_hash: avatarHash
    };
}

function normalizeChanges(changes) {
    if (!Array.isArray(changes)) return [];
    return changes
        .filter((entry) => entry && entry.field)
        .map((entry) => ({
            field: String(entry.field),
            before: entry.before ?? null,
            after: entry.after ?? null
        }));
}

async function logAuditEvent({ guildId, user, type = 'login', summary = '', details = '', changes = [] }) {
    if (!guildId || !user || !user.id) {
        throw new Error('guildId and user are required to log audit events');
    }

    const userId = String(user.id);
    const userName = user.globalName || user.global_name || user.username || user.user_name || userId;
    const avatarHash = user.avatar || user.user_avatar_hash || null;

    const doc = await TicketAuditLog.create({
        guild_id: String(guildId),
        user_id: userId,
        user_name: userName,
        user_discriminator: user.discriminator || user.user_discriminator || null,
        user_global_name: user.globalName || user.global_name || null,
        user_avatar: user.avatarUrl || user.user_avatar || buildAvatarUrl(userId, avatarHash) || null,
        user_avatar_hash: avatarHash,
        event_type: type === 'edit' ? 'edit' : 'login',
        summary,
        details,
        changes: normalizeChanges(changes)
    });

    return doc;
}

function resolveRange(rangeKey, start, end) {
    const now = new Date();
    let upper = end ? new Date(end) : now;
    let lower = start ? new Date(start) : null;

    if (!Number.isFinite(upper?.getTime?.())) {
        return { start: null, end: null };
    }

    if (!lower || !Number.isFinite(lower.getTime())) {
        const days = RANGE_TO_DAYS[rangeKey] || RANGE_TO_DAYS.month;
        lower = new Date(upper.getTime() - days * 24 * 60 * 60 * 1000);
    }

    if (lower > upper) {
        const swap = lower;
        lower = upper;
        upper = swap;
    }

    return { start: lower, end: upper };
}

async function getAuditLog(guildId, { limit = 15, page = 1, range = 'month', start = null, end = null, type = null } = {}) {
    if (!guildId) {
        return { events: [], page: 1, pages: 1, total: 0, limit, rangeKey: range, rangeStart: start, rangeEnd: end };
    }

    const size = Math.max(1, Math.min(Number(limit) || 15, 100));
    const pageNumber = Math.max(1, Number(page) || 1);
    const filter = { guild_id: guildId };

    if (type && ['login', 'edit'].includes(type)) {
        filter.event_type = type;
    }

    const { start: startDate, end: endDate } = resolveRange(range, start, end);
    if (startDate || endDate) {
        filter.createdAt = {};
        if (startDate) filter.createdAt.$gte = startDate;
        if (endDate) filter.createdAt.$lte = endDate;
    }

    const total = await TicketAuditLog.countDocuments(filter).exec();
    const pages = Math.max(1, Math.ceil(total / size));
    const skip = (pageNumber - 1) * size;

    const records = await TicketAuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(size)
        .lean()
        .exec();

    const events = records.map((record) => ({
        id: record._id?.toString?.() || record.id || record._id,
        type: record.event_type || 'login',
        user: normalizeUser(record),
        summary: record.summary || '',
        details: record.details || '',
        changes: normalizeChanges(record.changes),
        timestamp: record.createdAt || record.updatedAt || null
    }));

    return {
        events,
        page: pageNumber,
        pages,
        total,
        limit: size,
        rangeKey: range,
        rangeStart: startDate ? startDate.toISOString() : null,
        rangeEnd: endDate ? endDate.toISOString() : null
    };
}

module.exports = {
    getAuditLog,
    logAuditEvent
};