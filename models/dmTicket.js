const mongoose = require('mongoose');

const dmTicketSchema = new mongoose.Schema({
    guild_id: { type: String, required: true },
    collection_id: { type: String, required: true },
    collection_name: { type: String, default: null },
    panel_id: { type: String, default: null },
    bot_client_id: { type: String, required: true, index: true },
    user_id: { type: String, required: true },
    user_name: { type: String, default: null },
    user_avatar: { type: String, default: null },
    status: { type: String, enum: ['opening', 'open', 'claimed', 'closed'], default: 'opening' },
    active_user_key: { type: String, default: undefined },
    open_interaction_id: { type: String, default: undefined },
    claimed_by: { type: String, default: null },
    claimed_by_name: { type: String, default: null },
    claimed_by_avatar: { type: String, default: null },
    claimed_at: { type: Date, default: null },
    opening_dm_message_id: { type: String, default: null },
    last_claimer_notification_at: { type: Date, default: null },
    opened_at: { type: Date, default: null },
    first_staff_message_at: { type: Date, default: null },
    last_message_at: { type: Date, default: null },
    closed_by: { type: String, default: null },
    closed_by_name: { type: String, default: null },
    closed_at: { type: Date, default: null },
    close_reason: { type: String, default: null },
    first_response_ms: { type: Number, default: null },
    resolution_ms: { type: Number, default: null },
    message_count: { type: Number, default: 0 },
    state_version: { type: Number, default: 0 },
    claim_command_id: { type: String, default: null },
    close_command_id: { type: String, default: null },
    transfer_command_id: { type: String, default: null },
    log_channel_id: { type: String, default: null },
    log_message_id: { type: String, default: null },
    log_archived_at: { type: Date, default: null },
    log_error: { type: String, default: null }
}, { timestamps: true, versionKey: false });

dmTicketSchema.index({ guild_id: 1, collection_id: 1, status: 1, claimed_by: 1, createdAt: -1 });
dmTicketSchema.index({ guild_id: 1, createdAt: -1 });
dmTicketSchema.index({ user_id: 1, status: 1, createdAt: -1 });
dmTicketSchema.index({ bot_client_id: 1, user_id: 1, status: 1 });
dmTicketSchema.index({ open_interaction_id: 1 }, { unique: true, sparse: true });
dmTicketSchema.index(
    { active_user_key: 1 },
    { unique: true, partialFilterExpression: { active_user_key: { $type: 'string' } } }
);

module.exports = mongoose.models.DmTicket
    || mongoose.model('DmTicket', dmTicketSchema, 'dm_tickets');
