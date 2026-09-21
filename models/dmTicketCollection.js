const mongoose = require('mongoose');

const dmTicketCollectionSchema = new mongoose.Schema({
    guild_id: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    emoji: {
        id: { type: String, default: null },
        name: { type: String, default: null },
        animated: { type: Boolean, default: false }
    },
    enabled: { type: Boolean, default: true },
    archived: { type: Boolean, default: false },
    max_open_tickets: { type: Number, min: 1, max: 100, default: 20 },
    reopen_cooldown_minutes: { type: Number, min: 0, max: 20160, default: 0 },
    active_ticket_count: { type: Number, min: 0, default: 0 },
    allowed_role_ids: { type: [String], default: [] },
    support_role_ids: { type: [String], default: [] },
    manager_role_ids: { type: [String], default: [] },
    log_channel_id: { type: String, default: null },
    open_log_channel_id: { type: String, default: null },
    open_log_enabled: { type: Boolean, default: true },
    opening_message: {
        mode: { type: String, enum: ['embed', 'message'], default: 'embed' },
        content: { type: String, default: '', maxlength: 2000 },
        embed: { type: mongoose.Schema.Types.Mixed, default: null },
        title: { type: String, default: 'Ticket opened', maxlength: 256 },
        description: { type: String, default: 'Your ticket is open. A staff member will reply here soon.', maxlength: 4000 },
        color: { type: String, default: '#6874e8' }
    },
    claimed_message: {
        mode: { type: String, enum: ['embed', 'message'], default: 'embed' },
        content: { type: String, default: '', maxlength: 2000 },
        embed: { type: mongoose.Schema.Types.Mixed, default: null },
        title: { type: String, default: 'Ticket claimed', maxlength: 256 },
        description: { type: String, default: '[staff] has claimed your ticket.', maxlength: 4000 },
        color: { type: String, default: '#22c55e' }
    },
    closed_message: {
        mode: { type: String, enum: ['embed', 'message'], default: 'embed' },
        content: { type: String, default: '', maxlength: 2000 },
        embed: { type: mongoose.Schema.Types.Mixed, default: null },
        title: { type: String, default: 'Ticket closed', maxlength: 256 },
        description: { type: String, default: 'Your ticket has been closed.\nReason: [reason]', maxlength: 4000 },
        color: { type: String, default: '#ef4444' }
    },
    created_by: { type: String, default: null },
    updated_by: { type: String, default: null }
}, { timestamps: true, versionKey: false });

dmTicketCollectionSchema.index({ guild_id: 1, archived: 1, createdAt: -1 });
dmTicketCollectionSchema.index({ guild_id: 1, name: 1 });

module.exports = mongoose.models.DmTicketCollection
    || mongoose.model('DmTicketCollection', dmTicketCollectionSchema, 'dm_ticket_collections');
