const mongoose = require('mongoose');

const dmTicketEventSchema = new mongoose.Schema({
    guild_id: { type: String, required: true },
    collection_id: { type: String, default: null },
    ticket_id: { type: mongoose.Schema.Types.ObjectId, default: null },
    type: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    expires_at: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) }
}, { timestamps: true, versionKey: false });

dmTicketEventSchema.index({ guild_id: 1, _id: 1 });
dmTicketEventSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.models.DmTicketEvent
    || mongoose.model('DmTicketEvent', dmTicketEventSchema, 'dm_ticket_events');
