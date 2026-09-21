const express = require('express');
const { getAccessibleGuilds, assertGuildAccess } = require('../services/guildService');
const {
    getGuildOverview,
    getGuildConfigSummary,
    updateGuildPrefix,
    getModuleSettings
} = require('../services/systemService');
const {
    getGuildCommands,
    updateGuildCommand
} = require('../services/commandService');
const { getGuildResources } = require('../services/resourceService');
const {
    getGuildColorSettings,
    updateGuildColorSettings
} = require('../services/colorSettingsService');
const {
    getGuildLogging,
    updateGuildLogModule
} = require('../services/loggingService');
const {
    getGuildWelcome,
    updateGuildWelcome
} = require('../services/welcomeService');
const {
    getGuildNewAccounts,
    updateGuildNewAccounts
} = require('../services/newAccountsService');
const {
    getGuildRoleSettings,
    updateGuildRoleSettings
} = require('../services/roleSettingsService');
const {
    getGuildLevelingRoles,
    updateGuildLevelingRoles
} = require('../services/levelingService');
const {
    getGuildProtections,
    updateGuildProtections
} = require('../services/protectionService');
const {
    getGuildEmbedBuilders,
    createGuildEmbedBuilder,
    updateGuildEmbedBuilder,
    deleteGuildEmbedBuilder,
    sendEmbedBuilderToChannel
} = require('../services/embedBuilderService');
const {
    getGuildApplicationForms,
    getGuildApplicationPanels,
    createGuildApplicationForm,
    updateGuildApplicationForm,
    deleteGuildApplicationForm,
    sendGuildApplicationForm,
    createGuildApplicationPanel,
    updateGuildApplicationPanel,
    deleteGuildApplicationPanel,
    sendGuildApplicationPanel,
    listApplicationSubmissions,
    updateApplicationSubmission
} = require('../services/applicationFormService');
const {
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
} = require('../services/ticketDashboardService');
const { getAuditLog, logAuditEvent } = require('../services/ticketAuditService');
const { getTicketGuilds, assertTicketGuildAccess } = require('../services/ticketSubscriptionService');
const { invalidateTicketAccess } = require('../services/ticketAccessService');
const { listTickets, exportTicketsExcel } = require('../services/ticketTableService');
const {
    listAdminStats,
    listAdminFeedback,
    exportAdminStatsExcel
} = require('../services/adminStatsService');
const { invalidateAllowedUsersCache } = require('../config/allowedUsers');
const { imageUploadLimiter } = require('../middleware/security');
const { readMultipartImage, uploadImageToImgBb } = require('../services/imgbbUploadService');

const router = express.Router();

// Keep the ImgBB credential on the server. The browser only receives the
// resulting hosted URL after this authenticated upload is complete.
router.post('/uploads/imgbb', imageUploadLimiter, async (req, res, next) => {
    try {
        const image = await readMultipartImage(req);
        const url = await uploadImageToImgBb(image);
        res.json({ url });
    } catch (error) {
        if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
        next(error);
    }
});
 
function normalizeId(value) {
    if (typeof value === 'number') return String(value);
    if (typeof value === 'string') return value.trim();
    if (value && typeof value === 'object' && value.id) return normalizeId(value.id);
    return null;
}

function isGuildOwner(user, guildId) {
    if (!user || !guildId || !Array.isArray(user.guilds)) {
        return false;
    }
    return user.guilds.some((guild) => String(guild.id) === String(guildId) && Boolean(guild.owner));
}

function getTicketSubscriptionOwnerId(access) {
    if (!access) return null;
    const raw = access.raw || {};
    const candidate = raw.userId || raw.ownerId || raw.owner_id || raw.accountId || raw.owner;
    return normalizeId(candidate);
}

function hasTicketOwnerAuthority(user, access, guildId) {
    const userId = normalizeId(user?.id);
    if (!userId) {
        return false;
    }
    if (isGuildOwner(user, guildId)) {
        return true;
    }
    const subscriptionOwnerId = getTicketSubscriptionOwnerId(access);
    return Boolean(subscriptionOwnerId && subscriptionOwnerId === userId);
}

function buildTicketPermissionSnapshot(user, access, ownerGuardEnabled, guildId) {
    const ownerAuthority = hasTicketOwnerAuthority(user, access, guildId);
    return {
        canEditTickets: !ownerGuardEnabled || ownerAuthority,
        canToggleOwnerGuard: ownerAuthority,
        canViewOwnerPanel: ownerAuthority,
        canManageOwnerPanel: ownerAuthority
    };
}

async function ensureTicketWriteAccess(req, res, guildId, access, {
    currentSettings = null,
    requireOwnerAuthority = false
} = {}) {
    const settings = currentSettings || await getTicketSettings(guildId);
    if (!settings) {
        res.status(404).json({ error: 'Ticket settings not found.' });
        return null;
    }
    const hasAuthority = hasTicketOwnerAuthority(req.user, access, guildId);
    if (requireOwnerAuthority) {
        if (hasAuthority) {
            return settings;
        }
        res.status(403).json({ error: 'Only the server owner or subscription owner can perform this action.' });
        return null;
    }

    if (!settings.owner_guard) {
        return settings;
    }

    if (hasAuthority) {
        return settings;
    }

    res.status(403).json({ error: 'Owner guard is enabled. Only the server owner or subscription owner can perform this action.' });
    return null;
}

async function ensureTicketGuildAccess(req, res, guildId) {
    const access = await assertTicketGuildAccess(req.user, guildId);
    if (!access) {
        res.status(403).json({ error: 'Forbidden' });
        return null;
    }
    return access;
}

function formatAuditValue(value) {
    if (value === undefined) return '—';
    if (value === null) return 'null';
    if (Array.isArray(value)) return value.map((entry) => (typeof entry === 'object' ? JSON.stringify(entry) : String(entry))).join(', ');
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

function buildAuditChanges(previous, nextPayload) {
    if (!nextPayload || typeof nextPayload !== 'object') return [];
    const before = previous || {};
    return Object.keys(nextPayload).map((field) => ({
        field,
        before: formatAuditValue(before[field]),
        after: formatAuditValue(nextPayload[field])
    }));
}

async function recordAuditEvent(req, guildId, entry) {
    try {
        await logAuditEvent({
            guildId,
            user: req.user,
            type: entry.type || 'login',
            summary: entry.summary || '',
            details: entry.details || '',
            changes: entry.changes || []
        });
    } catch (error) {
        console.error('[audit-log] Failed to record audit event', error);
    }
}


router.get('/me', (req, res) => {
    const user = req.user;
    // Only expose display-safe fields — no email, no guilds, no tokens
    res.json({
        id: user.id,
        username: user.username,
        globalName: user.globalName,
        avatar: user.avatar
    });
});

router.get('/guilds', async (req, res, next) => {
    try {
        const guilds = await getAccessibleGuilds(req.user);
        res.json({ guilds });
    } catch (error) {
        next(error);
    }
});

router.get('/tickets/guilds', async (req, res, next) => {
    try {
        const guilds = await getTicketGuilds(req.user);
        res.json({ guilds });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/overview', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const overview = await getTicketOverview(guildId);
        if (overview) {
            const guardEnabled = Boolean(overview?.settings?.owner_guard);
            overview.permissions = buildTicketPermissionSnapshot(req.user, access, guardEnabled, guildId);
        }
        await recordAuditEvent(req, guildId, {
            type: 'login',
            summary: 'Dashboard login',
            details: 'Viewed ticket dashboard overview'
        });
        res.json({ overview });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/analytics', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const { range, start, end } = req.query;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const analytics = await getTicketAnalytics(guildId, range, { start, end });
        res.json({ analytics });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/menu-insights', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const { menuCollectionId, interactionType } = req.query;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }
        if (!menuCollectionId) {
            return res.status(400).json({ error: 'menuCollectionId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const summary = await getMenuInsights(guildId, menuCollectionId, interactionType);
        res.json({ summary });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/admin-stats', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const settings = await getTicketSettings(guildId);
        const supportRoles = Array.isArray(settings?.support_id) ? settings.support_id : [];
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
        const payload = await listAdminStats({
            guildId,
            range: req.query.range || null,
            start: req.query.start || null,
            end: req.query.end || null,
            limit,
            supportRoleIds: supportRoles,
            interactionFilter: {
                interactionType: req.query.interactionType || null,
                collectionId: req.query.collectionId || null,
                optionId: req.query.optionId || null
            }
        });

        res.json(payload);
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/admin-stats/:adminId/feedback', async (req, res, next) => {
    try {
        const { guildId, adminId } = req.params;
        if (!guildId || !adminId) {
            return res.status(400).json({ error: 'guildId and adminId are required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
        const range = req.query.range || null;

        const payload = await listAdminFeedback({
            guildId,
            adminId,
            page,
            limit,
            range,
            start: req.query.start || null,
            end: req.query.end || null,
            interactionFilter: {
                interactionType: req.query.interactionType || null,
                collectionId: req.query.collectionId || null,
                optionId: req.query.optionId || null
            }
        });

        res.json(payload);
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/admin-stats-export', async (req, res) => {
    try {
        const {
            range = 'month',
            start,
            end,
            limit = 200,
            interactionType,
            collectionId,
            optionId
        } = req.query;
        const { guildId } = req.params;

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const buffer = await exportAdminStatsExcel({
            guildId,
            range,
            start,
            end,
            limit,
            interactionFilter: { interactionType, collectionId, optionId }
        });
        res.setHeader('Content-Disposition', 'attachment; filename="admin-stats.xlsx"');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        return res.send(Buffer.from(buffer));
    } catch (error) {
        console.error('Error exporting admin stats:', error);
        return res.status(500).json({ error: 'Failed to export admin stats' });
    }
});
router.get('/guild/:guildId/tickets/list', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const data = await listTickets({
            guildId,
            search: req.query.search || undefined,
            status: req.query.status || undefined,
            menuCollectionId: req.query.menuCollectionId || undefined,
            menuOptionId: req.query.menuOptionId || undefined,
            buttonCollectionId: req.query.buttonCollectionId || undefined,
            buttonOptionId: req.query.buttonOptionId || undefined,
            page: req.query.page || 1,
            limit: req.query.limit || 20,
            start: req.query.start || undefined,
            end: req.query.end || undefined,
            sort: req.query.sort || 'createdAt'
        });

        res.json(data);
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/export', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const { filename, buffer } = await exportTicketsExcel({
            guildId,
            range: req.query.range || undefined,
            search: req.query.search || undefined,
            status: req.query.status || undefined,
            menuCollectionId: req.query.menuCollectionId || undefined,
            menuOptionId: req.query.menuOptionId || undefined,
            buttonCollectionId: req.query.buttonCollectionId || undefined,
            buttonOptionId: req.query.buttonOptionId || undefined,
            start: req.query.start || undefined,
            end: req.query.end || undefined
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        if (Buffer.isBuffer(buffer)) {
            res.setHeader('Content-Length', buffer.length);
        }

        return res.send(buffer);
    } catch (error) {
        return next(error);
    }
});

router.get('/guild/:guildId/tickets/menu-collections', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const collections = await getMenuCollections(guildId);
        res.json({ collections });
    } catch (error) {
        next(error);
    }
});

router.post('/guild/:guildId/tickets/menu-collections', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const payload = req.body || {};
        const collections = await createMenuCollection(guildId, payload);
        recordAuditEvent(req, guildId, {
            type: 'edit',
            summary: `Created menu collection${payload.name ? `: ${payload.name}` : ''}`,
            details: 'Dashboard menu collection created',
            changes: buildAuditChanges({}, payload)
        });
        res.status(201).json({ collections });
    } catch (error) {
        if (/required|invalid|name/i.test(error.message || '')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/tickets/menu-collections/:collectionId', async (req, res, next) => {
    try {
        const { guildId, collectionId } = req.params;
        if (!guildId || !collectionId) {
            return res.status(400).json({ error: 'guildId and collectionId are required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const payload = req.body || {};
        const collections = await updateMenuCollection(guildId, collectionId, payload);
        recordAuditEvent(req, guildId, {
            type: 'edit',
            summary: `Updated menu collection ${collectionId}`,
            details: payload?.name ? `Renamed or updated ${payload.name}` : 'Dashboard menu collection updated',
            changes: buildAuditChanges({}, payload)
        });
        res.json({ collections });
    } catch (error) {
        if (/not found|required|invalid/i.test(error.message || '')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.delete('/guild/:guildId/tickets/menu-collections/:collectionId', async (req, res, next) => {
    try {
        const { guildId, collectionId } = req.params;
        if (!guildId || !collectionId) {
            return res.status(400).json({ error: 'guildId and collectionId are required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const collections = await deleteMenuCollection(guildId, collectionId);
        recordAuditEvent(req, guildId, {
            type: 'edit',
            summary: `Deleted menu collection ${collectionId}`,
            details: 'Dashboard menu collection removed'
        });
        res.json({ collections });
    } catch (error) {
        if (/not found/i.test(error.message || '')) {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/tickets/button-collections', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const collections = await getButtonCollections(guildId);
        res.json({ collections });
    } catch (error) {
        next(error);
    }
});

router.post('/guild/:guildId/tickets/button-collections', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const payload = req.body || {};
        const collections = await createButtonCollection(guildId, payload);
        recordAuditEvent(req, guildId, {
            type: 'edit',
            summary: `Created button collection${payload.name ? `: ${payload.name}` : ''}`,
            details: 'Dashboard button collection created',
            changes: buildAuditChanges({}, payload)
        });
        res.status(201).json({ collections });
    } catch (error) {
        if (/required|invalid|name/i.test(error.message || '')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/tickets/button-collections/:collectionId', async (req, res, next) => {
    try {
        const { guildId, collectionId } = req.params;
        if (!guildId || !collectionId) {
            return res.status(400).json({ error: 'guildId and collectionId are required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const payload = req.body || {};
        const collections = await updateButtonCollection(guildId, collectionId, payload);
        recordAuditEvent(req, guildId, {
            type: 'edit',
            summary: `Updated button collection ${collectionId}`,
            details: payload?.name ? `Renamed or updated ${payload.name}` : 'Dashboard button collection updated',
            changes: buildAuditChanges({}, payload)
        });
        res.json({ collections });
    } catch (error) {
        if (/not found|required|invalid/i.test(error.message || '')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.delete('/guild/:guildId/tickets/button-collections/:collectionId', async (req, res, next) => {
    try {
        const { guildId, collectionId } = req.params;
        if (!guildId || !collectionId) {
            return res.status(400).json({ error: 'guildId and collectionId are required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const collections = await deleteButtonCollection(guildId, collectionId);
        recordAuditEvent(req, guildId, {
            type: 'edit',
            summary: `Deleted button collection ${collectionId}`,
            details: 'Dashboard button collection removed'
        });
        res.json({ collections });
    } catch (error) {
        if (/not found/i.test(error.message || '')) {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.post('/guild/:guildId/tickets/menu-collections/send', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const result = await sendMenuCollectionsMessage(guildId, req.body || {});
        const status = result.strippedEmojis ? 200 : 201;
        res.status(status).json({ result, warning: result.strippedEmojis ? 'Some emojis were invalid and have been removed from the message.' : undefined });
    } catch (error) {
        const discordError = error?.response?.data;
        if (discordError?.code === 50035) {
            return res.status(400).json({ error: 'Discord rejected the message. Some emojis or fields may be invalid.', details: discordError.errors });
        }
        if (/required|choose|token|select/i.test(error.message || '')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/tickets/audit-log', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const range = req.query.range || 'month';
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.max(Math.min(parseInt(req.query.limit, 10) || 15, 100), 1);
        const type = req.query.type || null;
        const start = req.query.start || null;
        const end = req.query.end || null;

        const result = await getAuditLog(guildId, { range, page, limit, type, start, end });
        res.json(result);
    } catch (error) {
        next(error);
    }
});

router.post('/guild/:guildId/tickets/button-collections/send', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access);
        if (!guardSettings) {
            return;
        }

        const result = await sendButtonCollectionMessage(guildId, req.body || {});
        const status = result.strippedEmojis ? 200 : 201;
        res.status(status).json({ result, warning: result.strippedEmojis ? 'Some emojis were invalid and have been removed from the message.' : undefined });
    } catch (error) {
        const discordError = error?.response?.data;
        if (discordError?.code === 50035) {
            return res.status(400).json({ error: 'Discord rejected the message. Some emojis or fields may be invalid.', details: discordError.errors });
        }
        if (/required|choose|token|select|button collection/i.test(error.message || '')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/tickets/resources', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const resources = await getGuildResources(guildId);
        res.json({ resources });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/tickets/settings', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const settings = await getTicketSettings(guildId);
        res.json({ settings });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/tickets/settings', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const access = await ensureTicketGuildAccess(req, res, guildId);
        if (!access) {
            return;
        }

        const payload = req.body || {};

        // Strip owner-only fields when the caller is not the guild/subscription owner
        const callerIsOwner = hasTicketOwnerAuthority(req.user, access, guildId);
        if (!callerIsOwner) {
            delete payload.manager_users_id;
            delete payload.owner_guard;
        }

        const ownerOnlyUpdate = Object.prototype.hasOwnProperty.call(payload, 'manager_users_id')
            || Object.prototype.hasOwnProperty.call(payload, 'owner_guard');

        const guardSettings = await ensureTicketWriteAccess(req, res, guildId, access, {
            requireOwnerAuthority: ownerOnlyUpdate
        });
        if (!guardSettings) {
            return;
        }

        const baselineSettings = guardSettings ? JSON.parse(JSON.stringify(guardSettings)) : null;

        const settings = await updateTicketSettings(guildId, payload);
        if (Object.prototype.hasOwnProperty.call(payload, 'manager_users_id')) {
            invalidateTicketAccess(guildId);
        }
        const changes = buildAuditChanges(baselineSettings, payload);
        recordAuditEvent(req, guildId, {
            type: 'edit',
            summary: 'Updated ticket settings',
            details: changes.length ? `Fields changed: ${changes.map((c) => c.field).join(', ')}` : 'Updated ticket settings',
            changes
        });
        res.json({ success: true, settings });
    } catch (error) {
        if (error.statusCode === 400) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/overview', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const overview = await getGuildOverview(guildId);
        res.json({ overview });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/config', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const summary = await getGuildConfigSummary(guildId);
        res.json({ config: summary });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/settings/prefix', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const { prefix } = req.body;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }
        if (!prefix || typeof prefix !== 'string') {
            return res.status(400).json({ error: 'prefix is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const updated = await updateGuildPrefix(guildId, prefix);
        res.json({ success: true, prefix: updated?.prefix || prefix });
    } catch (error) {
        if (error.message && error.message.includes('Prefix must')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/modules', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const modules = await getModuleSettings(guildId);
        res.json({ modules });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/commands', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const commands = await getGuildCommands(guildId);
        res.json({ commands });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/resources', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const resources = await getGuildResources(guildId);
        res.json({ resources });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/embed-builders', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const builders = await getGuildEmbedBuilders(guildId);
        res.json({ builders });
    } catch (error) {
        next(error);
    }
});

router.post('/guild/:guildId/embed-builders', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const payload = req.body;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const builder = await createGuildEmbedBuilder(guildId, payload);
        res.status(201).json({ builder });
    } catch (error) {
        if (error.message && error.message.includes('Maximum')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/embed-builders/:builderId', async (req, res, next) => {
    try {
        const { guildId, builderId } = req.params;
        const payload = req.body;

        if (!guildId || !builderId) {
            return res.status(400).json({ error: 'guildId and builderId are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const builder = await updateGuildEmbedBuilder(guildId, builderId, payload);
        res.json({ builder });
    } catch (error) {
        if (error.message && error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.delete('/guild/:guildId/embed-builders/:builderId', async (req, res, next) => {
    try {
        const { guildId, builderId } = req.params;

        if (!guildId || !builderId) {
            return res.status(400).json({ error: 'guildId and builderId are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        await deleteGuildEmbedBuilder(guildId, builderId);
        res.status(204).send();
    } catch (error) {
        if (error.message && error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.post('/guild/:guildId/embed-builders/:builderId/send', async (req, res, next) => {
    try {
        const { guildId, builderId } = req.params;
        const { channelId } = req.body || {};

        if (!guildId || !builderId) {
            return res.status(400).json({ error: 'guildId and builderId are required' });
        }
        if (!channelId) {
            return res.status(400).json({ error: 'channelId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const result = await sendEmbedBuilderToChannel(guildId, builderId, channelId);
        res.json({ success: true, result });
    } catch (error) {
        if (error.message && (error.message.includes('not found') || error.message.includes('required'))) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/colors', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) return res.status(400).json({ error: 'guildId is required' });
        const config = await assertGuildAccess(req.user, guildId);
        if (!config) return res.status(403).json({ error: 'Forbidden' });

        const colors = await getGuildColorSettings(guildId);
        res.json({ colors });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/colors', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) return res.status(400).json({ error: 'guildId is required' });
        const config = await assertGuildAccess(req.user, guildId);
        if (!config) return res.status(403).json({ error: 'Forbidden' });

        const colors = await updateGuildColorSettings(guildId, req.body || {});
        res.json({ success: true, colors });
    } catch (error) {
        if (error.statusCode === 404) return res.status(404).json({ error: error.message });
        if (/channel|image|shape|guild/i.test(error.message || '')) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/application-forms', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ forms: await getGuildApplicationForms(guildId) });
    } catch (error) { next(error); }
});

router.get('/guild/:guildId/application-panels', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ panels: await getGuildApplicationPanels(guildId) });
    } catch (error) { next(error); }
});

router.post('/guild/:guildId/application-panels', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.status(201).json({ panel: await createGuildApplicationPanel(guildId, req.body || {}) });
    } catch (error) { if (/panel|form|channel/i.test(error.message || '')) return res.status(400).json({ error: error.message }); next(error); }
});

router.put('/guild/:guildId/application-panels/:panelId', async (req, res, next) => {
    try {
        const { guildId, panelId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ panel: await updateGuildApplicationPanel(guildId, panelId, req.body || {}) });
    } catch (error) { if (/panel|form|channel/i.test(error.message || '')) return res.status(400).json({ error: error.message }); next(error); }
});

router.delete('/guild/:guildId/application-panels/:panelId', async (req, res, next) => {
    try {
        const { guildId, panelId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json(await deleteGuildApplicationPanel(guildId, panelId));
    } catch (error) { next(error); }
});

router.post('/guild/:guildId/application-panels/:panelId/publish', async (req, res, next) => {
    try {
        const { guildId, panelId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ panel: await sendGuildApplicationPanel(guildId, panelId) });
    } catch (error) { if (/panel|form|channel|system bot|access|webhook|embed/i.test(error.message || '')) return res.status(400).json({ error: error.message }); next(error); }
});

router.post('/guild/:guildId/application-forms', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.status(201).json({ form: await createGuildApplicationForm(guildId, req.body || {}) });
    } catch (error) {
        if (/form|question|option|guild/i.test(error.message || '')) return res.status(400).json({ error: error.message });
        next(error);
    }
});

router.put('/guild/:guildId/application-forms/:formId', async (req, res, next) => {
    try {
        const { guildId, formId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ form: await updateGuildApplicationForm(guildId, formId, req.body || {}) });
    } catch (error) {
        if (/form|question|option/i.test(error.message || '')) return res.status(400).json({ error: error.message });
        next(error);
    }
});

router.delete('/guild/:guildId/application-forms/:formId', async (req, res, next) => {
    try {
        const { guildId, formId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json(await deleteGuildApplicationForm(guildId, formId));
    } catch (error) { next(error); }
});

router.post('/guild/:guildId/application-forms/:formId/send', async (req, res, next) => {
    try {
        const { guildId, formId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ form: await sendGuildApplicationForm(guildId, formId) });
    } catch (error) {
        if (/channel|form|system bot|token|webhook|permissions|cannot access|embed/i.test(error.message || '')) return res.status(400).json({ error: error.message });
        next(error);
    }
});

router.get('/guild/:guildId/application-submissions', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ submissions: await listApplicationSubmissions(guildId, req.query) });
    } catch (error) { next(error); }
});

router.patch('/guild/:guildId/application-submissions/:submissionId', async (req, res, next) => {
    try {
        const { guildId, submissionId } = req.params;
        if (!(await assertGuildAccess(req.user, guildId))) return res.status(403).json({ error: 'You do not have access to this guild.' });
        res.json({ submission: await updateApplicationSubmission(guildId, submissionId, req.body?.status, req.user?.id, req.body?.reason) });
    } catch (error) {
        if (/submission|status/i.test(error.message || '')) return res.status(400).json({ error: error.message });
        next(error);
    }
});

router.get('/guild/:guildId/logging', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const logging = await getGuildLogging(guildId);
        res.json({ logging });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/welcome', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const welcome = await getGuildWelcome(guildId);
        res.json({ welcome });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/new-accounts', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const newAccounts = await getGuildNewAccounts(guildId);
        res.json({ newAccounts });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const { roles, reasons } = await getGuildRoleSettings(guildId);
        res.json({ roles, reasons });
    } catch (error) {
        next(error);
    }
});

router.get('/guild/:guildId/leveling/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const roleRewards = await getGuildLevelingRoles(guildId);
        res.json({ roleRewards });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/leveling/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        const payload = req.body;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const roleRewards = await updateGuildLevelingRoles(guildId, payload);
        res.json({ roleRewards });
    } catch (error) {
        if (error.message && /level|role|configure/i.test(error.message)) {
            return res.status(400).json({ error: error.message });
        }
        next(error);
    }
});

router.get('/guild/:guildId/protections', async (req, res, next) => {
    try {
        const { guildId } = req.params;
        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const protections = await getGuildProtections(guildId);
        res.json({ protections });
    } catch (error) {
        next(error);
    }
});

router.put('/guild/:guildId/commands/:commandName', async (req, res, next) => {
    try {
        const { guildId, commandName } = req.params;

        if (!guildId || !commandName) {
            return res.status(400).json({ error: 'guildId and commandName are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const updated = await updateGuildCommand(guildId, commandName, req.body || {});
        res.json({ success: true, command: updated });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/logging/:moduleName', async (req, res, next) => {
    try {
        const { guildId, moduleName } = req.params;

        if (!guildId || !moduleName) {
            return res.status(400).json({ error: 'guildId and moduleName are required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const module = await updateGuildLogModule(guildId, moduleName, req.body || {});
        res.json({ success: true, module });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/welcome', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const welcome = await updateGuildWelcome(guildId, req.body || {});
        res.json({ success: true, welcome });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/new-accounts', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const newAccounts = await updateGuildNewAccounts(guildId, req.body || {});
        res.json({ success: true, newAccounts });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/roles', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const { roles, reasons } = await updateGuildRoleSettings(guildId, req.body || {});
        res.json({ success: true, roles, reasons });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        if (error.message === 'Guild configuration not found') {
            return res.status(404).json({ error: error.message });
        }
        next(error);
    }
});

router.put('/guild/:guildId/protections', async (req, res, next) => {
    try {
        const { guildId } = req.params;

        if (!guildId) {
            return res.status(400).json({ error: 'guildId is required' });
        }

        const config = await assertGuildAccess(req.user, guildId);
        if (!config) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        if (config.protections?.ownerprot && !config.__access?.isOwner) {
            return res.status(403).json({ error: 'Only the guild owner can modify protections while owner guard is enabled' });
        }

    const protections = await updateGuildProtections(guildId, req.body || {});
    invalidateAllowedUsersCache();
        res.json({ success: true, protections });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        next(error);
    }
});

module.exports = router;
