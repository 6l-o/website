const TicketsDataModel = require('../../models/ticketsData');
const { getUser, getGuildMember, hasBotToken } = require('../lib/discordApi');

const RANGE_WINDOWS = new Map([
	['day', { key: 'day', days: 1, label: 'Last 1 day' }],
	['1d', { key: 'day', days: 1, label: 'Last 1 day' }],
	['week', { key: 'week', days: 7, label: 'Last 7 days' }],
	['1w', { key: 'week', days: 7, label: 'Last 7 days' }],
	['month', { key: 'month', days: 30, label: 'Last 30 days' }],
	['1m', { key: 'month', days: 30, label: 'Last 30 days' }],
	['3month', { key: 'quarter', days: 90, label: 'Last 90 days' }],
	['3m', { key: 'quarter', days: 90, label: 'Last 90 days' }],
	['6month', { key: 'half', days: 180, label: 'Last 180 days' }],
	['6m', { key: 'half', days: 180, label: 'Last 180 days' }],
	['year', { key: 'year', days: 365, label: 'Last 365 days' }],
	['1y', { key: 'year', days: 365, label: 'Last 365 days' }]
]);

function normalizeId(value) {
	if (typeof value === 'string') {
		const trimmed = value.trim();
		return trimmed || null;
	}
	if (typeof value === 'number' && Number.isFinite(value)) {
		return String(value);
	}
	if (value && typeof value === 'object' && value.id) {
		return normalizeId(value.id);
	}
	return null;
}

function normalizeInteractionFilter(filter) {
	if (!filter) {
		return { interactionType: null, collectionId: null, optionId: null };
	}
	const typeRaw = typeof filter.interactionType === 'string'
		? filter.interactionType.trim().toLowerCase()
		: '';
	const interactionType = typeRaw === 'menu' || typeRaw === 'button' ? typeRaw : null;
	if (!interactionType) {
		return { interactionType: null, collectionId: null, optionId: null };
	}
	return {
		interactionType,
		collectionId: normalizeId(filter.collectionId),
		optionId: normalizeId(filter.optionId)
	};
}

function getInteractionMatch(filter, targetType = null) {
	if (!filter || !filter.interactionType) {
		return { include: true, match: {} };
	}
	if (targetType && filter.interactionType !== targetType) {
		return { include: false, match: {} };
	}
	const match = {};
	if (filter.interactionType === 'menu') {
		if (filter.optionId) {
			match.menu_option_id = filter.optionId;
		} else if (filter.collectionId) {
			match.menu_collection_id = filter.collectionId;
		} else {
			match.menu_collection_id = { $nin: [null, ''] };
		}
	} else if (filter.interactionType === 'button') {
		if (filter.optionId) {
			match.button_option_id = filter.optionId;
		} else if (filter.collectionId) {
			match.button_collection_id = filter.collectionId;
		} else {
			match.button_collection_id = { $nin: [null, ''] };
		}
	}
	return { include: true, match };
}

function resolveRange(rangeKey) {
	if (!rangeKey) {
		const fallback = RANGE_WINDOWS.get('month');
		const end = new Date();
		const start = new Date(end.getTime() - fallback.days * 24 * 60 * 60 * 1000);
		return { key: fallback.key, label: fallback.label, start, end };
	}
	const normalized = String(rangeKey).toLowerCase();
	const match = RANGE_WINDOWS.get(normalized) || RANGE_WINDOWS.get('month');
	const end = new Date();
	const start = new Date(end.getTime() - match.days * 24 * 60 * 60 * 1000);
	return { key: match.key, label: match.label, start, end };
}

async function aggregateTicketLeaders({ guildId, rangeStart, limit, interactionFilter = null }) {
	const { match: interactionMatch } = getInteractionMatch(interactionFilter);
	const match = {
		guild_id: guildId,
		admin_id: { $nin: [null, ''] },
		...interactionMatch
	};
	if (rangeStart) {
		match.createdAt = { $gte: rangeStart };
	}
	const rows = await TicketsDataModel.aggregate([
		{ $match: match },
		{
			$group: {
				_id: '$admin_id',
				ticketCount: { $sum: 1 },
				latestTicketAt: { $max: '$createdAt' },
				averageResponseMs: { $avg: '$response_time_ms' },
				responseSamples: {
					$sum: {
						$cond: [{ $ne: ['$response_time_ms', null] }, 1, 0]
					}
				},
				averageFeedbackRating: { $avg: '$feedback_rating' },
				ratingSamples: {
					$sum: {
						$cond: [{ $ne: ['$feedback_rating', null] }, 1, 0]
					}
				}
			}
		},
		{ $sort: { ticketCount: -1, latestTicketAt: -1 } },
		{ $limit: Math.max(limit, 1) }
	]);
	return rows.map((row) => ({
		userId: normalizeId(row?._id),
		ticketCount: Number(row?.ticketCount) || 0,
		latestTicketAt: row?.latestTicketAt ? new Date(row.latestTicketAt) : null,
		averageResponseMs: typeof row?.averageResponseMs === 'number' ? row.averageResponseMs : null,
		responseSamples: Number(row?.responseSamples) || 0,
		averageFeedbackRating: typeof row?.averageFeedbackRating === 'number' ? row.averageFeedbackRating : null,
		ratingSamples: Number(row?.ratingSamples) || 0
	})).filter((entry) => entry.userId);
}

async function aggregateLatestFeedback({ guildId, rangeStart, adminIds, interactionFilter = null }) {
	if (!adminIds.length) return new Map();
	const { match: interactionMatch } = getInteractionMatch(interactionFilter);
	const match = {
		guild_id: guildId,
		admin_id: { $in: adminIds },
		feedback_rating: { $ne: null },
		...interactionMatch
	};
	if (rangeStart) {
		match.createdAt = { $gte: rangeStart };
	}
	const rows = await TicketsDataModel.aggregate([
		{ $match: match },
		{
			$addFields: {
				feedbackDate: {
					$ifNull: ['$feedback_submitted_at', '$updatedAt']
				}
			}
		},
		{ $sort: { feedbackDate: -1 } },
		{
			$group: {
				_id: '$admin_id',
				rating: { $first: '$feedback_rating' },
				message: { $first: '$feedback_message' },
				userId: { $first: '$user_id' },
				submittedAt: { $first: '$feedbackDate' }
			}
		}
	]);
	const map = new Map();
	rows.forEach((row) => {
		const adminId = normalizeId(row?._id);
		if (!adminId) return;
		map.set(adminId, {
			rating: Number(row?.rating) || null,
			message: row?.message || null,
			userId: normalizeId(row?.userId),
			submittedAt: row?.submittedAt ? new Date(row.submittedAt) : null
		});
	});
	return map;
}

async function aggregateAdminCollections({ guildId, rangeStart, adminIds, limitPerAdmin = 5, interactionFilter = null }) {
	const normalizedIds = Array.isArray(adminIds)
		? adminIds.map((id) => normalizeId(id)).filter(Boolean)
		: [];
	if (!normalizedIds.length) return new Map();
	const baseMatch = {
		guild_id: guildId,
		admin_id: { $in: normalizedIds }
	};
	if (rangeStart) {
		baseMatch.createdAt = { $gte: rangeStart };
	}

	const menuMatchMeta = getInteractionMatch(interactionFilter, 'menu');
	const buttonMatchMeta = getInteractionMatch(interactionFilter, 'button');

	const buildCollectionPipeline = (fields, interactionMatchOverride = {}) => {
		const matchStage = {
			...baseMatch,
			...interactionMatchOverride
		};
		if (!Object.prototype.hasOwnProperty.call(matchStage, fields.collectionId)) {
			matchStage[fields.collectionId] = { $nin: [null, ''] };
		}
		return [
			{ $match: matchStage },
			{
				$group: {
					_id: {
						adminId: '$admin_id',
						collectionId: `$${fields.collectionId}`
					},
					count: { $sum: 1 },
					collectionName: { $last: `$${fields.collectionName}` }
				}
			},
			{ $sort: { '_id.adminId': 1, count: -1 } }
		];
	};

	const menuRowsPromise = menuMatchMeta.include
		? TicketsDataModel.aggregate(buildCollectionPipeline({
			collectionId: 'menu_collection_id',
			collectionName: 'menu_collection_name'
		}, menuMatchMeta.match))
		: Promise.resolve([]);
	const buttonRowsPromise = buttonMatchMeta.include
		? TicketsDataModel.aggregate(buildCollectionPipeline({
			collectionId: 'button_collection_id',
			collectionName: 'button_collection_name'
		}, buttonMatchMeta.match))
		: Promise.resolve([]);

	const [menuRows, buttonRows] = await Promise.all([menuRowsPromise, buttonRowsPromise]);

	const map = new Map();
	const pushRow = (row, sourceType) => {
		const adminId = normalizeId(row?._id?.adminId);
		if (!adminId) return;
		if (!map.has(adminId)) {
			map.set(adminId, []);
		}
		const collectionId = normalizeId(row?._id?.collectionId);
		const name = row?.collectionName || collectionId || (sourceType === 'button' ? 'Button panel' : 'Uncategorized');
		map.get(adminId).push({
			collectionId,
			collectionName: name,
			count: Number(row?.count) || 0,
			sourceType
		});
	};

	menuRows.forEach((row) => pushRow(row, 'menu'));
	buttonRows.forEach((row) => pushRow(row, 'button'));

	normalizedIds.forEach((id) => {
		const list = map.get(id) || [];
		const sorted = list
			.sort((a, b) => b.count - a.count || (a.collectionName || '').localeCompare(b.collectionName || ''))
			.slice(0, limitPerAdmin);
		map.set(id, sorted);
	});

	return map;
}

async function fetchUserProfiles(userIds) {
	const map = new Map();
	const ids = Array.from(userIds).filter(Boolean);
	if (!ids.length || !hasBotToken) return map;
	for (const id of ids) {
		try {
			const profile = await getUser(id);
			if (profile) {
				map.set(id, {
					id: profile.id,
					username: profile.username,
					globalName: profile.global_name,
					avatar: profile.avatar || null
				});
			} else {
				map.set(id, null);
			}
		} catch (error) {
			map.set(id, null);
		}
	}
	return map;
}

async function filterBySupportRoles(guildId, admins, supportRoleIds) {
	if (!Array.isArray(admins) || !admins.length) {
		return {
			filteredAdmins: [],
			filteredByRoles: false
		};
	}
	const roles = Array.isArray(supportRoleIds)
		? supportRoleIds.map((roleId) => normalizeId(roleId)).filter(Boolean)
		: [];
	if (!roles.length || !hasBotToken) {
		return {
			filteredAdmins: admins,
			filteredByRoles: Boolean(roles.length && hasBotToken)
		};
	}
	const roleSet = new Set(roles);
	const filtered = [];
	for (const admin of admins) {
		try {
			const member = await getGuildMember(guildId, admin.userId);
			const memberRoles = Array.isArray(member?.roles)
				? member.roles.map((roleId) => normalizeId(roleId)).filter(Boolean)
				: [];
			if (memberRoles.some((roleId) => roleSet.has(roleId))) {
				filtered.push(admin);
			}
		} catch (error) {
			// ignore individual failures; fall back to skipping member
		}
	}
	return {
		filteredAdmins: filtered,
		filteredByRoles: true
	};
}

function formatRangeResponse(range) {
	return {
		key: range.key,
		label: range.label,
		start: range.start.toISOString(),
		end: range.end.toISOString()
	};
}

async function listAdminStats({ guildId, range, limit = 12, supportRoleIds = [], interactionFilter = null }) {
	if (!guildId) {
		throw new Error('guildId is required');
	}
	const normalizedLimit = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50);
	const resolvedRange = resolveRange(range);
	const normalizedFilter = normalizeInteractionFilter(interactionFilter);
	const scopedFilter = normalizedFilter.interactionType ? normalizedFilter : null;
	const leaders = await aggregateTicketLeaders({
		guildId,
		rangeStart: resolvedRange.start,
		limit: normalizedLimit * 3,
		interactionFilter: scopedFilter
	});
	const leaderIds = leaders.map((entry) => entry.userId);
	const feedbackMap = await aggregateLatestFeedback({
		guildId,
		rangeStart: resolvedRange.start,
		adminIds: leaderIds,
		interactionFilter: scopedFilter
	});
	const profileMap = await fetchUserProfiles(new Set(leaderIds));
	const collectionMap = await aggregateAdminCollections({
		guildId,
		rangeStart: resolvedRange.start,
		adminIds: leaderIds,
		limitPerAdmin: 5,
		interactionFilter: scopedFilter
	});
	const enriched = leaders.map((entry) => {
		const profile = profileMap.get(entry.userId);
		const feedback = feedbackMap.get(entry.userId);
		const topCollections = collectionMap.get(entry.userId) || [];
		return {
			userId: entry.userId,
			displayName: profile?.globalName || profile?.username || entry.userId,
			username: profile?.username || null,
			globalName: profile?.globalName || null,
			avatar: profile?.avatar || null,
			ticketCount: entry.ticketCount,
			averageResponseMs: entry.averageResponseMs,
			responseSamples: entry.responseSamples,
			averageRating: entry.averageFeedbackRating,
			ratingSamples: entry.ratingSamples,
			latestFeedback: feedback || null,
			feedbackRating: feedback?.rating || null,
			feedbackMessage: feedback?.message || null,
			feedbackUserId: feedback?.userId || null,
			feedbackSubmittedAt: feedback?.submittedAt ? feedback.submittedAt.toISOString() : null,
			topCollections
		};
	});

	const { filteredAdmins, filteredByRoles } = await filterBySupportRoles(
		guildId,
		enriched,
		supportRoleIds
	);

	const admins = filteredAdmins.slice(0, normalizedLimit);

	return {
		admins,
		totalMatching: filteredAdmins.length,
		range: formatRangeResponse(resolvedRange),
		supportRoles: Array.isArray(supportRoleIds)
			? supportRoleIds.map((roleId) => normalizeId(roleId)).filter(Boolean)
			: [],
		filteredByRoles,
		requiresBotToken: Boolean(supportRoleIds?.length && !hasBotToken)
	};
}

async function listAdminFeedback({ guildId, adminId, range, page = 1, limit = 10, interactionFilter = null }) {
	if (!guildId) {
		throw new Error('guildId is required');
	}
	if (!adminId) {
		throw new Error('adminId is required');
	}
	const resolvedRange = resolveRange(range);
	const normalizedFilter = normalizeInteractionFilter(interactionFilter);
	const { match: interactionMatch } = getInteractionMatch(normalizedFilter);
	const numericLimit = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
	const numericPage = Math.max(parseInt(page, 10) || 1, 1);
	const match = {
		guild_id: guildId,
		admin_id: adminId,
		feedback_rating: { $ne: null },
		...interactionMatch
	};
	if (resolvedRange?.start) {
		match.createdAt = { $gte: resolvedRange.start };
	}
	const skip = (numericPage - 1) * numericLimit;
	const [total, rows] = await Promise.all([
		TicketsDataModel.countDocuments(match),
		TicketsDataModel.find(match)
			.sort({ feedback_submitted_at: -1, updatedAt: -1, createdAt: -1 })
			.skip(skip)
			.limit(numericLimit)
			.lean()
	]);
	const entries = rows.map((row) => {
		const hasMenuMeta = Boolean(row?.menu_collection_name || row?.menu_option_label);
		const hasButtonMeta = Boolean(row?.button_collection_name || row?.button_option_label);
		let sourceType = null;
		if (normalizedFilter.interactionType === 'button' && hasButtonMeta) {
			sourceType = 'button';
		} else if (normalizedFilter.interactionType === 'menu' && hasMenuMeta) {
			sourceType = 'menu';
		} else if (hasMenuMeta) {
			sourceType = 'menu';
		} else if (hasButtonMeta) {
			sourceType = 'button';
		}
		const collectionName = sourceType === 'button'
			? (row?.button_collection_name || row?.menu_collection_name || null)
			: (row?.menu_collection_name || row?.button_collection_name || null);
		const optionLabel = sourceType === 'button'
			? (row?.button_option_label || row?.menu_option_label || null)
			: (row?.menu_option_label || row?.button_option_label || null);
		const submittedDate = row?.feedback_submitted_at || row?.updatedAt || row?.createdAt;
		const submittedAt = submittedDate instanceof Date
			? submittedDate.toISOString()
			: submittedDate
				? new Date(submittedDate).toISOString()
				: null;
		return {
			rating: typeof row?.feedback_rating === 'number' ? row.feedback_rating : null,
			message: row?.feedback_message || null,
			userId: normalizeId(row?.user_id),
			submittedAt,
			collectionName,
			optionLabel,
			sourceType
		};
	});
	return {
		entries,
		total,
		page: numericPage,
		pages: Math.max(1, Math.ceil((total || 0) / numericLimit)),
		limit: numericLimit,
		adminId: normalizeId(adminId),
		guildId,
		range: formatRangeResponse(resolvedRange)
	};
}

module.exports = {
	listAdminStats,
	listAdminFeedback
};
