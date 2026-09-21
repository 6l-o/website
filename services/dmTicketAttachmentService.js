const mongoose = require('mongoose');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');
const DmTicket = require('../models/dmTicket');
const DmTicketMessage = require('../models/dmTicketMessage');
const { canViewTicket } = require('./dmTicketManagementService');

const BUCKET_NAME = 'dm_ticket_attachments';
const MAX_STAFF_ATTACHMENT_BYTES = 8 * 1024 * 1024;

function safeFileName(value) {
    const name = String(value || 'attachment').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
    return (name || 'attachment').slice(0, 180);
}

async function storeStaffAttachment(stream, { guildId, ticketId, actorId, fileName, contentType, declaredSize } = {}) {
    if (!mongoose.isValidObjectId(ticketId)) {
        const error = new Error('Ticket not found.');
        error.statusCode = 404;
        throw error;
    }
    if (Number(declaredSize || 0) > MAX_STAFF_ATTACHMENT_BYTES) {
        const error = new Error('Attachments must be 8 MB or smaller.');
        error.statusCode = 413;
        throw error;
    }
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET_NAME });
    const upload = bucket.openUploadStream(safeFileName(fileName), {
        metadata: {
            guildId: String(guildId),
            ticketId: String(ticketId),
            actorId: String(actorId || ''),
            source: 'ticket-management',
            contentType: String(contentType || 'application/octet-stream').slice(0, 120)
        }
    });
    let received = 0;
    const limiter = new Transform({
        transform(chunk, encoding, callback) {
            received += chunk.length;
            if (received > MAX_STAFF_ATTACHMENT_BYTES) return callback(new Error('Attachments must be 8 MB or smaller.'));
            return callback(null, chunk);
        }
    });
    try {
        await pipeline(stream, limiter, upload);
    } catch (error) {
        await upload.abort().catch(() => null);
        error.statusCode = error.statusCode || (String(error.message || '').includes('8 MB') ? 413 : 400);
        throw error;
    }
    return {
        id: String(upload.id),
        storageId: String(upload.id),
        name: safeFileName(fileName),
        contentType: String(contentType || 'application/octet-stream').slice(0, 120),
        size: received,
        archiveStatus: 'stored'
    };
}

async function resolveAttachment(storageId, guildId, access) {
    if (!mongoose.isValidObjectId(storageId)) return null;
    const message = await DmTicketMessage.findOne({
        guild_id: String(guildId),
        'attachments.storage_id': String(storageId)
    }).lean();
    if (!message) return null;
    const ticket = await DmTicket.findOne({ _id: message.ticket_id, guild_id: String(guildId) }).lean();
    if (!ticket || !canViewTicket(access, ticket)) return null;
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET_NAME });
    const files = await bucket.find({ _id: new mongoose.Types.ObjectId(storageId) }).limit(1).toArray();
    if (!files.length) return null;
    return { bucket, file: files[0] };
}

module.exports = { BUCKET_NAME, MAX_STAFF_ATTACHMENT_BYTES, resolveAttachment, storeStaffAttachment };
