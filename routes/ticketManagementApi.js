const express = require('express');
const mongoose = require('mongoose');
const { rateLimit } = require('../middleware/security');
const {
    resolveTicketAccess,
    hasPermission,
    invalidateTicketAccess
} = require('../services/ticketAccessService');
const {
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
    canReplyToTicket
} = require('../services/dmTicketManagementService');
const { getDmAnalytics } = require('../services/dmTicketAnalyticsService');
const { subscribe } = require('../services/dmTicketRealtimeService');
const { MAX_STAFF_ATTACHMENT_BYTES, resolveAttachment, storeStaffAttachment } = require('../services/dmTicketAttachmentService');
const DmTicket = require('../models/dmTicket');

const router = express.Router();
const actionLimiter = rateLimit({
    windowMs: 60_000,
    max: 60,
    message: 'Too many ticket actions. Please slow down.'
});

function actorFromRequest(req, access) {
    return {
        id: String(req.user.id),
        name: access?.member?.displayName || req.user.globalName || req.user.username || String(req.user.id)
    };
}

function publicAccess(access) {
    return {
        guild: access.guild || null,
        userId: access.userId,
        isGuildAdmin: access.isGuildAdmin,
        isTicketOwner: access.isTicketOwner,
        canConfigure: access.canConfigure,
        permissions: access.permissions,
        collections: access.collections,
        any: access.any
    };
}

async function resolveAccess(req, res, { permission = null, collectionId = null, force = false } = {}) {
    const access = await resolveTicketAccess(req.user?.id, req.params.guildId, { force });
    if (!access.any || (permission && !hasPermission(access, permission, collectionId))) {
        res.status(403).json({ error: 'You do not have permission to access this ticket workspace.' });
        return null;
    }
    return access;
}

function sendRouteError(res, error) {
    const status = Number(error?.statusCode) || (error?.name === 'ValidationError' ? 400 : 500);
    if (status >= 500) console.error('[ticket-management]', error);
    return res.status(status).json({ error: status >= 500 ? 'Ticket management request failed.' : error.message });
}

router.get('/guild/:guildId/ticket-management/bootstrap', async (req, res) => {
    try {
        const access = await resolveAccess(req, res);
        if (!access) return;
        const allCollections = await listCollections(req.params.guildId);
        const visibleIds = new Set(access.collections.map((entry) => entry.collectionId));
        const collections = access.canConfigure
            ? allCollections
            : allCollections.filter((entry) => visibleIds.has(entry.id)).map((entry) => ({
                id: entry.id,
                name: entry.name,
                description: entry.description,
                enabled: entry.enabled
            }));
        const panels = hasPermission(access, 'rbac.manage') ? await listPanels(req.params.guildId) : [];
        res.json({ access: publicAccess(access), collections, panels });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/access', async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { force: true });
        if (!access) return;
        res.json({ access: publicAccess(access) });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/collections', async (req, res) => {
    try {
        const access = await resolveAccess(req, res);
        if (!access) return;
        const collections = await listCollections(req.params.guildId);
        if (access.canConfigure) return res.json({ collections });
        const allowed = new Set(access.collections.map((entry) => entry.collectionId));
        return res.json({ collections: collections.filter((entry) => allowed.has(entry.id)).map((entry) => ({ id: entry.id, name: entry.name, description: entry.description, enabled: entry.enabled })) });
    } catch (error) {
        return sendRouteError(res, error);
    }
});

router.post('/guild/:guildId/ticket-management/collections', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage', force: true });
        if (!access) return;
        const collection = await createCollection(req.params.guildId, req.body, actorFromRequest(req, access));
        res.status(201).json({ collection });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.put('/guild/:guildId/ticket-management/collections/:collectionId', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage', force: true });
        if (!access) return;
        if (!mongoose.isValidObjectId(req.params.collectionId)) return res.status(400).json({ error: 'Invalid collection.' });
        const collection = await updateCollection(req.params.guildId, req.params.collectionId, req.body, actorFromRequest(req, access));
        if (!collection) return res.status(404).json({ error: 'DM collection not found.' });
        res.json({ collection });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.delete('/guild/:guildId/ticket-management/collections/:collectionId', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage', force: true });
        if (!access) return;
        const removed = await archiveCollection(req.params.guildId, req.params.collectionId, actorFromRequest(req, access));
        if (!removed) return res.status(404).json({ error: 'DM collection not found.' });
        res.status(204).end();
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/panels', async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage' });
        if (!access) return;
        res.json({ panels: await listPanels(req.params.guildId) });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.post('/guild/:guildId/ticket-management/panels', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage', force: true });
        if (!access) return;
        const panel = await savePanel(req.params.guildId, null, req.body, actorFromRequest(req, access));
        res.status(201).json({ panel });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.put('/guild/:guildId/ticket-management/panels/:panelId', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage', force: true });
        if (!access) return;
        const panel = await savePanel(req.params.guildId, req.params.panelId, req.body, actorFromRequest(req, access));
        if (!panel) return res.status(404).json({ error: 'DM panel not found.' });
        res.json({ panel });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.delete('/guild/:guildId/ticket-management/panels/:panelId', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage', force: true });
        if (!access) return;
        const removed = await deletePanel(req.params.guildId, req.params.panelId);
        if (!removed) return res.status(404).json({ error: 'DM panel not found.' });
        res.status(204).end();
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.post('/guild/:guildId/ticket-management/panels/:panelId/publish', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'rbac.manage', force: true });
        if (!access) return;
        const panel = await publishPanel(req.params.guildId, req.params.panelId);
        if (!panel) return res.status(404).json({ error: 'DM panel not found.' });
        res.json({ panel });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/analytics', async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'analytics.view' });
        if (!access) return;
        const analytics = await getDmAnalytics(req.params.guildId, access, req.query);
        res.json({ analytics });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/admin-stats', async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { permission: 'analytics.view' });
        if (!access) return;
        const analytics = await getDmAnalytics(req.params.guildId, access, req.query);
        res.json({ range: analytics.range, staff: analytics.staff });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/tickets', async (req, res) => {
    try {
        const access = await resolveAccess(req, res);
        if (!access) return;
        res.json(await listTickets(req.params.guildId, access, req.query));
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/tickets/:ticketId', async (req, res) => {
    try {
        const access = await resolveAccess(req, res);
        if (!access) return;
        const ticket = await getTicket(req.params.guildId, req.params.ticketId, access);
        if (!ticket) return res.status(404).json({ error: 'Ticket not found or not visible to you.' });
        res.json({ ticket });
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/tickets/:ticketId/messages', async (req, res) => {
    try {
        const access = await resolveAccess(req, res);
        if (!access) return;
        const result = await listMessages(req.params.guildId, req.params.ticketId, access, req.query);
        if (!result) return res.status(404).json({ error: 'Ticket not found or not visible to you.' });
        res.json(result);
    } catch (error) {
        sendRouteError(res, error);
    }
});

// The dashboard streams an individual raw file here, rather than relying on
// a client-side URL. It is kept in the same private GridFS bucket as member
// attachments and the worker verifies the ticket metadata before sending it.
router.post('/guild/:guildId/ticket-management/tickets/:ticketId/attachments', actionLimiter, async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { force: true });
        if (!access) return;
        if (!mongoose.isValidObjectId(req.params.ticketId)) return res.status(404).json({ error: 'Ticket not found.' });
        const ticket = await DmTicket.findOne({ _id: req.params.ticketId, guild_id: String(req.params.guildId) }).lean();
        if (!ticket || !canReplyToTicket(access, ticket)) return res.status(403).json({ error: 'You do not have permission to attach files to this ticket.' });
        if (!['open', 'claimed'].includes(ticket.status)) return res.status(409).json({ error: 'This ticket is already closed.' });
        const declaredSize = Number(req.get('Content-Length') || 0);
        if (declaredSize > MAX_STAFF_ATTACHMENT_BYTES) return res.status(413).json({ error: 'Attachments must be 8 MB or smaller.' });
        const attachment = await storeStaffAttachment(req, {
            guildId: req.params.guildId,
            ticketId: ticket._id,
            actorId: req.user.id,
            fileName: (() => {
                const encoded = req.get('X-Ticket-Filename') || 'attachment';
                try { return decodeURIComponent(encoded); } catch (_) { return encoded; }
            })(),
            contentType: req.get('Content-Type'),
            declaredSize
        });
        return res.status(201).json({ attachment });
    } catch (error) {
        return sendRouteError(res, error);
    }
});

async function handleCommand(req, res, type) {
    try {
        const access = await resolveAccess(req, res, { force: true });
        if (!access) return;
        const command = await enqueueCommand({
            guildId: req.params.guildId,
            ticketId: req.params.ticketId,
            type,
            payload: req.body || {},
            user: req.user,
            access,
            idempotencyKey: req.get('Idempotency-Key') || req.body?.requestId
        });
        const completed = await waitForCommand(command._id);
        if (completed?.status === 'failed') {
            return res.status(409).json({ error: completed.error || 'The ticket action could not be completed.', commandId: String(completed._id) });
        }
        const status = completed?.status === 'succeeded' ? 200 : 202;
        return res.status(status).json({ commandId: String(command._id), status: completed?.status || 'queued', result: completed?.result || null });
    } catch (error) {
        return sendRouteError(res, error);
    }
}

router.post('/guild/:guildId/ticket-management/tickets/:ticketId/claim', actionLimiter, (req, res) => handleCommand(req, res, 'claim'));
router.post('/guild/:guildId/ticket-management/tickets/:ticketId/messages', actionLimiter, (req, res) => handleCommand(req, res, 'reply'));
router.post('/guild/:guildId/ticket-management/tickets/:ticketId/close', actionLimiter, (req, res) => handleCommand(req, res, 'close'));
router.post('/guild/:guildId/ticket-management/tickets/:ticketId/transfer', actionLimiter, (req, res) => handleCommand(req, res, 'transfer'));
router.post('/guild/:guildId/ticket-management/tickets/:ticketId/archive', actionLimiter, (req, res) => handleCommand(req, res, 'archive'));

router.get('/guild/:guildId/ticket-management/tickets/:ticketId/transcript', async (req, res) => {
    try {
        const access = await resolveAccess(req, res, { force: true });
        if (!access) return;
        const html = await buildTranscript(req.params.guildId, req.params.ticketId, access);
        if (!html) return res.status(404).json({ error: 'Transcript not found or not visible to you.' });
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="dm-ticket-${req.params.ticketId}.html"`);
        res.send(html);
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/attachments/:attachmentId', async (req, res) => {
    try {
        const access = await resolveAccess(req, res);
        if (!access) return;
        const resolved = await resolveAttachment(req.params.attachmentId, req.params.guildId, access);
        if (!resolved) return res.status(404).json({ error: 'Attachment not found or not visible to you.' });
        const safeName = String(resolved.file.filename || 'attachment').replace(/[^a-z0-9._-]/gi, '_').slice(0, 120);
        res.setHeader('Content-Type', resolved.file.metadata?.contentType || 'application/octet-stream');
        res.setHeader('Content-Length', resolved.file.length);
        res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
        resolved.bucket.openDownloadStream(resolved.file._id).on('error', () => {
            if (!res.headersSent) res.status(404).end();
            else res.destroy();
        }).pipe(res);
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/audit', async (req, res) => {
    try {
        const access = await resolveAccess(req, res);
        if (!access) return;
        res.json(await listAudits(req.params.guildId, access, req.query));
    } catch (error) {
        sendRouteError(res, error);
    }
});

router.get('/guild/:guildId/ticket-management/events', async (req, res) => {
    try {
        const initialAccess = await resolveAccess(req, res);
        if (!initialAccess) return;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write('event: ready\ndata: {}\n\n');

    const unsubscribe = subscribe(async (event) => {
        if (String(event.guild_id) !== String(req.params.guildId) || res.writableEnded) return;
        if (event.type === 'rbac.changed') invalidateTicketAccess(event.guild_id);
        const access = await resolveTicketAccess(req.user.id, req.params.guildId);
        if (!access.any) {
            res.write('event: access-revoked\ndata: {}\n\n');
            res.end();
            return;
        }
        if (event.collection_id && !access.canConfigure) {
            const scope = access.collections.find((entry) => entry.collectionId === String(event.collection_id));
            if (!scope) return;
        }
        const payload = JSON.stringify({
            id: String(event._id),
            type: event.type,
            collectionId: event.collection_id || null,
            ticketId: event.ticket_id ? String(event.ticket_id) : null,
            version: event.payload?.version || null
        });
        res.write(`id: ${event._id}\nevent: ticket-update\ndata: ${payload}\n\n`);
    });
    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 20_000);
    heartbeat.unref?.();
        req.on('close', () => {
            clearInterval(heartbeat);
            unsubscribe();
        });
    } catch (error) {
        if (!res.headersSent) sendRouteError(res, error);
        else res.end();
    }
});

module.exports = router;
