const mongoose = require('mongoose');

const dmTicketPanelSchema = new mongoose.Schema({
    guild_id: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    channel_id: { type: String, required: true },
    trigger_type: { type: String, enum: ['button', 'select'], default: 'button' },
    collection_ids: { type: [String], default: [] },
    placeholder: { type: String, default: 'Choose a department', maxlength: 150 },
    button_style: { type: String, enum: ['Primary', 'Secondary', 'Success', 'Danger'], default: 'Primary' },
    content: { type: String, default: '', maxlength: 2000 },
    embed: { type: mongoose.Schema.Types.Mixed, default: null },
    message_id: { type: String, default: null },
    published_at: { type: Date, default: null },
    created_by: { type: String, default: null },
    updated_by: { type: String, default: null }
}, { timestamps: true, versionKey: false });

dmTicketPanelSchema.index({ guild_id: 1, createdAt: -1 });
dmTicketPanelSchema.index({ guild_id: 1, channel_id: 1, message_id: 1 });

module.exports = mongoose.models.DmTicketPanel
    || mongoose.model('DmTicketPanel', dmTicketPanelSchema, 'dm_ticket_panels');
