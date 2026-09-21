const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
    botType: { type: String, required: true },
    duration: { type: String, required: true },
    price: { type: Number, required: true },
    basePrice: { type: Number },
    discountPercent: { type: Number, default: 0 },
    discountedPrice: { type: Number },
    guildId: { type: String, default: '' },
    quantity: { type: Number, default: 1 }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    orderId: { type: String, required: true, unique: true, index: true },
    tapChargeId: { type: String, default: '' },
    paypalInvoiceId: { type: String, default: '', index: true },
    paymentProvider: { type: String, default: 'paypal' },
    paymentMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    userId: { type: String, required: true, index: true },
    username: { type: String, default: '' },
    items: [orderItemSchema],
    subtotalAmount: { type: Number },
    discountAmount: { type: Number, default: 0 },
    discountPercent: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    currency: { type: String, default: 'SAR' },
    paymentAmount: { type: Number },
    paymentCurrency: { type: String, default: 'USD' },
    status: {
        type: String,
        default: 'pending',
        enum: ['pending', 'paid', 'failed', 'expired', 'cancelled', 'processing', 'completed', 'test_completed']
    },
    paymentUrl: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    paidAt: { type: Date },
    completedAt: { type: Date },
    results: { type: mongoose.Schema.Types.Mixed, default: [] },
    error: { type: String, default: '' }
}, { versionKey: false });

orderSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('vice-orders', orderSchema);
