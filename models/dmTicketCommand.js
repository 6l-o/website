const mongoose = require('mongoose');

const dmTicketCommandSchema = new mongoose.Schema({
    guild_id: { type: String, required: true },
    bot_client_id: { type: String, required: true, index: true },
    collection_id: { type: String, required: true },
    ticket_id: { type: mongoose.Schema.Types.ObjectId, required: true },
    type: { type: String, enum: ['claim', 'reply', 'close', 'transfer', 'archive'], required: true },
    actor_id: { type: String, required: true },
    actor_name: { type: String, default: null },
    actor_avatar: { type: String, default: null },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    idempotency_key: { type: String, required: true, unique: true },
    status: { type: String, enum: ['queued', 'processing', 'succeeded', 'failed'], default: 'queued' },
    attempts: { type: Number, default: 0 },
    next_attempt_at: { type: Date, default: Date.now },
    lease_until: { type: Date, default: null },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    error: { type: String, default: null },
    completed_at: { type: Date, default: null }
}, { timestamps: true, versionKey: false });

dmTicketCommandSchema.index({ status: 1, next_attempt_at: 1, lease_until: 1, createdAt: 1 });
dmTicketCommandSchema.index({ guild_id: 1, ticket_id: 1, createdAt: -1 });

module.exports = mongoose.models.DmTicketCommand
    || mongoose.model('DmTicketCommand', dmTicketCommandSchema, 'dm_ticket_commands');
