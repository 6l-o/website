const mongoose = require('mongoose');

const dmTicketAuditSchema = new mongoose.Schema({
    guild_id: { type: String, required: true },
    collection_id: { type: String, default: null },
    ticket_id: { type: mongoose.Schema.Types.ObjectId, default: null },
    actor_id: { type: String, required: true },
    actor_name: { type: String, default: null },
    action: { type: String, required: true },
    target_id: { type: String, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false });

dmTicketAuditSchema.index({ guild_id: 1, collection_id: 1, createdAt: -1 });
dmTicketAuditSchema.index({ ticket_id: 1, createdAt: -1 });

module.exports = mongoose.models.DmTicketAudit
    || mongoose.model('DmTicketAudit', dmTicketAuditSchema, 'dm_ticket_audits');
