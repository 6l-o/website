const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema({
    id: { type: String, default: null },
    name: { type: String, default: null },
    content_type: { type: String, default: null },
    size: { type: Number, default: 0 },
    source_url: { type: String, default: null },
    storage_id: { type: String, default: null },
    // Shared with TicketV2: self-contained data URL for a small raster image.
    inline_data: { type: String, default: null },
    archive_status: { type: String, enum: ['stored', 'remote', 'failed'], default: 'remote' }
}, { _id: false });

const dmTicketMessageSchema = new mongoose.Schema({
    ticket_id: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    guild_id: { type: String, required: true },
    collection_id: { type: String, required: true },
    direction: { type: String, enum: ['user', 'staff', 'system'], required: true },
    author_id: { type: String, default: null },
    author_name: { type: String, default: null },
    author_avatar: { type: String, default: null },
    content: { type: String, default: '', maxlength: 12000 },
    attachments: { type: [attachmentSchema], default: [] },
    source_discord_message_id: { type: String, default: undefined },
    command_id: { type: mongoose.Schema.Types.ObjectId, default: undefined },
    discord_message_ids: { type: [String], default: [] },
    delivery_status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'sent' },
    delivery_error: { type: String, default: null },
    state_applied_at: { type: Date, default: null },
    edited_at: { type: Date, default: null },
    deleted_at: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

dmTicketMessageSchema.index({ ticket_id: 1, createdAt: -1, _id: -1 });
dmTicketMessageSchema.index({ guild_id: 1, collection_id: 1, createdAt: -1 });
dmTicketMessageSchema.index({ source_discord_message_id: 1 }, { unique: true, sparse: true });
dmTicketMessageSchema.index({ command_id: 1 }, { unique: true, sparse: true });

module.exports = mongoose.models.DmTicketMessage
    || mongoose.model('DmTicketMessage', dmTicketMessageSchema, 'dm_ticket_messages');
