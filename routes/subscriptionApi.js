const express = require('express');
const crypto = require('crypto');
const { ensureAuthenticated } = require('../middleware/auth');
const { checkoutLimiter } = require('../middleware/security');
const {
    getUserSubscriptions,
    getPricing,
    validateCartItems,
    calculateCartPricing,
    calculateMusicTotal,
    applyStoreDiscount,
    getStoreDiscountPercent,
    PRICES,
    BOT_TYPES,
    DURATION_LABELS,
    withTax
} = require('../services/subscriptionService');
const paypalInvoice = require('../services/paypalInvoiceService');
const Order = require('../models/order');
const subBridge = require('../services/subscriptionWsBridge');
const { sendOrderLog } = require('../services/discordLogService');

const router = express.Router();
const INVOICE_CREATE_COOLDOWN_MS = 60 * 1000;
const recentInvoiceAttempts = new Map();
const PROCESS_SANDBOX_ORDERS = process.env.NODE_ENV === 'development'
    && String(process.env.PAYPAL_SANDBOX_PROCESS_ORDERS || '').trim().toLowerCase() === 'true';

function recordInvoiceAttempt(userId, timestamp) {
    recentInvoiceAttempts.set(userId, timestamp);
    const cleanup = setTimeout(() => {
        if (recentInvoiceAttempts.get(userId) === timestamp) recentInvoiceAttempts.delete(userId);
    }, INVOICE_CREATE_COOLDOWN_MS);
    cleanup.unref?.();
}

async function reserveInvoiceCreation(userId, res) {
    const now = Date.now();
    const memoryAttempt = recentInvoiceAttempts.get(userId) || 0;
    if (memoryAttempt > now - INVOICE_CREATE_COOLDOWN_MS) {
        const retryAfter = Math.ceil((memoryAttempt + INVOICE_CREATE_COOLDOWN_MS - now) / 1000);
        res.set('Retry-After', String(retryAfter));
        res.status(429).json({ error: `Please wait ${retryAfter} seconds before creating another payment invoice.` });
        return false;
    }

    // Reserve first so simultaneous requests handled by this server process cannot both create invoices.
    recordInvoiceAttempt(userId, now);
    const recentOrder = await Order.findOne({
        userId,
        paymentProvider: 'paypal',
        createdAt: { $gte: new Date(now - INVOICE_CREATE_COOLDOWN_MS) }
    }).sort({ createdAt: -1 }).select({ createdAt: 1 }).lean();

    if (recentOrder?.createdAt) {
        const retryAfter = Math.max(1, Math.ceil((new Date(recentOrder.createdAt).getTime() + INVOICE_CREATE_COOLDOWN_MS - now) / 1000));
        recordInvoiceAttempt(userId, new Date(recentOrder.createdAt).getTime());
        res.set('Retry-After', String(retryAfter));
        res.status(429).json({ error: `Please wait ${retryAfter} seconds before creating another payment invoice.` });
        return false;
    }

    return true;
}

function buildPayPalInvoiceItems(orderItems, { renewal = false } = {}) {
    return (orderItems || []).map((item) => {
        const count = Math.max(1, Number(item.quantity) || 1);
        const label = BOT_TYPES[item.botType]?.name || item.botType || 'Vice Store subscription';
        const unit = item.botType === 'music' ? 'music slots' : count === 1 ? 'bot' : 'bots';
        const duration = DURATION_LABELS[item.duration] || item.duration || '';
        return {
            name: `${label} × ${count}`,
            description: `${renewal ? 'Renewal · ' : ''}${duration} · ${count} ${unit}`.trim(),
            sourceAmount: item.botType === 'music' ? Number(item.price) : Number(item.price) * count
        };
    });
}

/* ══════════════════════════════════════════
   GET /api/subscriptions/me
   Returns all subscriptions for the logged-in user
   ══════════════════════════════════════════ */
router.get('/me', ensureAuthenticated, async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ error: 'Not authenticated' });

        const subs = await getUserSubscriptions(userId);
        res.json({ subs });
    } catch (err) {
        console.error('[subscriptions] /me error:', err);
        res.status(500).json({ error: 'Failed to load subscriptions' });
    }
});

/* ══════════════════════════════════════════
   GET /api/subscriptions/pricing
   Returns all bot types with pricing info
   ══════════════════════════════════════════ */
router.get('/pricing', async (req, res) => {
    try {
        const products = getPricing();
        // Only expose testMode/paymentConfigured to authenticated dashboard users, not public store
        const isAuthenticated = req.isAuthenticated && req.isAuthenticated();
        const response = { products, durations: DURATION_LABELS, discountPercent: getStoreDiscountPercent() };
        if (isAuthenticated) {
            response.testMode = paypalInvoice.isSandbox();
            response.paymentConfigured = paypalInvoice.isConfigured();
        }
        res.json(response);
    } catch (err) {
        console.error('[subscriptions] /pricing error:', err);
        res.status(500).json({ error: 'Failed to load pricing' });
    }
});

/* ══════════════════════════════════════════
   GET /api/subscriptions/stock
   Check token availability via WS bridge
   ══════════════════════════════════════════ */
router.get('/stock', async (req, res) => {
    try {
        if (!subBridge.connected) {
            return res.json({ stock: null, message: 'Stock check unavailable' });
        }
        const stock = await subBridge.checkStock();
        res.json({ stock });
    } catch (err) {
        console.error('[subscriptions] /stock error:', err);
        res.json({ stock: null, message: 'Stock check failed' });
    }
});

/* ══════════════════════════════════════════
   POST /api/subscriptions/checkout
   Create and send a PayPal invoice for cart items
   Body: { items: [{ botType, duration, quantity?, guildId? }] }
   ══════════════════════════════════════════ */
router.post('/checkout', ensureAuthenticated, checkoutLimiter, async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ error: 'Not authenticated' });

        if (!paypalInvoice.isConfigured()) {
            return res.status(503).json({ error: 'PayPal invoicing is not configured' });
        }

        const { items } = req.body;
        const validation = validateCartItems(items);
        if (!validation.valid) {
            return res.status(400).json({ error: validation.error });
        }

        const cartPricing = calculateCartPricing(items);
        const totalAmount = cartPricing?.total;
        if (totalAmount === null || totalAmount <= 0) {
            return res.status(400).json({ error: 'Invalid cart total' });
        }
        const paymentAmount = paypalInvoice.calculateInvoiceAmount(totalAmount);

        const customerEmail = req.user._email || req.user.email || '';
        if (!customerEmail) {
            return res.status(400).json({ error: 'Your Discord email is required to create a PayPal invoice' });
        }
        if (!await reserveInvoiceCreation(userId, res)) return;

        // Build order items with resolved prices
        const orderItems = items.map(item => {
            const basePrice = item.botType === 'music'
                ? calculateMusicTotal(Number(item.quantity) || 5, item.duration)
                : PRICES[item.botType][item.duration];
            return {
                botType: item.botType,
                duration: item.duration,
                // Retain the pre-sale price for an accurate order audit while
                // the invoice total always uses the discounted server price.
                price: basePrice,
                basePrice,
                discountPercent: cartPricing.discountPercent,
                discountedPrice: applyStoreDiscount(basePrice, cartPricing.discountPercent),
                guildId: item.guildId || '',
                quantity: item.botType === 'music' ? (Number(item.quantity) || 5) : (item.quantity || 1)
            };
        });

        const orderId = `VO-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

        // Create order in DB
        const order = await Order.create({
            orderId,
            userId,
            username: req.user.globalName || req.user.username || '',
            items: orderItems,
            subtotalAmount: cartPricing.subtotal,
            discountAmount: cartPricing.discountAmount,
            discountPercent: cartPricing.discountPercent,
            totalAmount,
            currency: 'SAR',
            paymentAmount,
            paymentCurrency: paypalInvoice.PAYPAL_CURRENCY,
            status: 'pending',
            paymentProvider: 'paypal',
            paymentMetadata: { orderId, userId, itemCount: orderItems.length }
        });

        let invoice;
        try {
            invoice = await paypalInvoice.createAndSendInvoice({
                orderId,
                amount: paymentAmount,
                customerName: req.user.globalName || req.user.username || 'Customer',
                customerEmail,
                description: `Vice Store — ${orderItems.length} bot subscription${orderItems.length > 1 ? 's' : ''}`,
                items: buildPayPalInvoiceItems(orderItems)
            });
        } catch (error) {
            order.status = 'failed';
            order.error = `PayPal invoice creation failed: ${error.message}`;
            await order.save();
            sendOrderLog(order, 'failed').catch(() => {});
            throw error;
        }

        order.paypalInvoiceId = invoice.id;
        order.paymentUrl = invoice.paymentUrl;
        await order.save();

        // Log pending checkout to Discord
        sendOrderLog(order, 'pending_checkout').catch(() => {});

        res.json({
            orderId,
            paymentUrl: invoice.paymentUrl
        });
    } catch (err) {
        console.error('[subscriptions] /checkout error:', err);
        res.status(500).json({ error: 'Checkout failed. Please try again.' });
    }
});

/* ══════════════════════════════════════════
   POST /api/subscriptions/renew
   Create and send a PayPal invoice to renew an existing subscription
   Body: { botCode, botType, duration }
   ══════════════════════════════════════════ */
router.post('/renew', ensureAuthenticated, checkoutLimiter, async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ error: 'Not authenticated' });

        if (!paypalInvoice.isConfigured()) {
            return res.status(503).json({ error: 'PayPal invoicing is not configured' });
        }

        const { botCode, botType, duration } = req.body;
        if (!botCode || !botType || !duration) {
            return res.status(400).json({ error: 'Missing botCode, botType, or duration' });
        }

        // Always derive a Music renewal from the subscription record. Browser input must
        // never decide its price or the entitlement being renewed.
        const isMusic = botType === 'music';

        // Verify user owns this bot
        const subs = await getUserSubscriptions(userId);
        const sub = subs.find(s => s.botCode === botCode && s.botType === botType);
        if (!sub) {
            return res.status(403).json({ error: 'Subscription not found or not owned by you' });
        }
        const qty = isMusic ? Math.max(1, Math.min(100, Number(sub.tokens) || 1)) : 1;
        const basePrice = isMusic
            ? calculateMusicTotal(qty, duration)
            : PRICES[botType]?.[duration];
        if (!basePrice) {
            return res.status(400).json({ error: 'Invalid bot type or duration' });
        }
        const discountPercent = getStoreDiscountPercent();
        const discountedPrice = applyStoreDiscount(basePrice, discountPercent);
        const totalAmount = withTax(discountedPrice);
        const paymentAmount = paypalInvoice.calculateInvoiceAmount(totalAmount);
        const customerEmail = req.user._email || req.user.email || '';
        if (!customerEmail) {
            return res.status(400).json({ error: 'Your Discord email is required to create a PayPal invoice' });
        }
        if (!await reserveInvoiceCreation(userId, res)) return;

        const orderId = `VR-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
        const timeDays = parseInt(duration, 10);

        const order = await Order.create({
            orderId,
            userId,
            username: req.user.globalName || req.user.username || '',
            items: [{ botType, duration, price: basePrice, basePrice, discountPercent, discountedPrice, guildId: sub.guildId || '', quantity: qty }],
            subtotalAmount: basePrice,
            discountAmount: Math.round((basePrice - discountedPrice) * 100) / 100,
            discountPercent,
            totalAmount,
            currency: 'SAR',
            paymentAmount,
            paymentCurrency: paypalInvoice.PAYPAL_CURRENCY,
            status: 'pending',
            paymentProvider: 'paypal',
            paymentMetadata: {
                orderId,
                userId,
                action: 'renew',
                botCode,
                botType,
                additionalDays: timeDays
            }
        });

        let invoice;
        try {
            invoice = await paypalInvoice.createAndSendInvoice({
                orderId,
                amount: paymentAmount,
                customerName: req.user.globalName || req.user.username || 'Customer',
                customerEmail,
                description: `Vice Store — Renew ${BOT_TYPES[botType]?.name || botType} (${DURATION_LABELS[duration] || duration})`,
                items: buildPayPalInvoiceItems(order.items, { renewal: true })
            });
        } catch (error) {
            order.status = 'failed';
            order.error = `PayPal invoice creation failed: ${error.message}`;
            await order.save();
            sendOrderLog(order, 'failed').catch(() => {});
            throw error;
        }

        order.paypalInvoiceId = invoice.id;
        order.paymentUrl = invoice.paymentUrl;
        await order.save();

        // Log pending renewal to Discord
        sendOrderLog(order, 'pending_renew').catch(() => {});

        res.json({
            orderId,
            paymentUrl: invoice.paymentUrl
        });
    } catch (err) {
        console.error('[subscriptions] /renew error:', err);
        res.status(500).json({ error: 'Renewal failed. Please try again.' });
    }
});

/* ══════════════════════════════════════════
   GET /api/subscriptions/order/:orderId
   Check order status
   ══════════════════════════════════════════ */
router.get('/order/:orderId', ensureAuthenticated, async (req, res) => {
    try {
        const userId = req.user?.id;
        const order = await Order.findOne({ orderId: req.params.orderId, userId }).lean();
        if (!order) return res.status(404).json({ error: 'Order not found' });
        // Strip internal/sensitive fields before sending to client
        const safeOrder = {
            orderId: order.orderId,
            status: order.status,
            testMode: order.status === 'test_completed' ? true : undefined,
            items: (order.items || []).map(i => ({ botType: i.botType, duration: i.duration, price: i.price, quantity: i.quantity })),
            totalAmount: order.totalAmount,
            currency: order.currency,
            createdAt: order.createdAt,
            paidAt: order.paidAt,
            completedAt: order.completedAt,
            error: order.status === 'failed' || order.status === 'cancelled' ? (order.error || '') : undefined
        };
        res.json({ order: safeOrder });
    } catch (err) {
        console.error('[subscriptions] /order error:', err);
        res.status(500).json({ error: 'Failed to load order' });
    }
});

function serializeOrder(order) {
    const value = order.toObject ? order.toObject() : order;
    return {
        orderId: value.orderId,
        status: value.status,
        testMode: value.status === 'test_completed' ? true : undefined,
        items: (value.items || []).map((item) => ({ botType: item.botType, duration: item.duration, price: item.price, quantity: item.quantity })),
        totalAmount: value.totalAmount,
        currency: value.currency,
        paymentAmount: value.paymentAmount,
        paymentCurrency: value.paymentCurrency,
        createdAt: value.createdAt,
        paidAt: value.paidAt,
        completedAt: value.completedAt,
        error: ['failed', 'cancelled', 'expired'].includes(value.status) ? (value.error || '') : undefined
    };
}

async function markOrderPaidAndProcess(order) {
    const claimedOrder = await Order.findOneAndUpdate(
        { _id: order._id, status: 'pending' },
        { $set: { status: 'paid', paidAt: new Date() } },
        { new: true }
    );
    if (!claimedOrder) return false;

    sendOrderLog(claimedOrder, 'paid').catch(() => {});
    await processOrder(claimedOrder);
    return true;
}

async function syncOrderWithPayPal(order) {
    if (!order?.paypalInvoiceId || !['pending', 'paid', 'processing'].includes(order.status)) return order;

    const invoice = await paypalInvoice.getInvoice(order.paypalInvoiceId);
    const invoiceStatus = String(invoice?.status || '').toUpperCase();

    if (paypalInvoice.isPaidStatus(invoiceStatus)) {
        await markOrderPaidAndProcess(order);
        return Order.findById(order._id);
    }

    if (paypalInvoice.isCancelledStatus(invoiceStatus)) {
        const nextStatus = invoiceStatus.includes('REFUND') ? 'cancelled' : 'cancelled';
        const updated = await Order.findOneAndUpdate(
            { _id: order._id, status: 'pending' },
            { $set: { status: nextStatus, error: `PayPal invoice ${invoiceStatus.toLowerCase()}` } },
            { new: true }
        );
        if (updated) sendOrderLog(updated, 'cancelled').catch(() => {});
        return updated || order;
    }

    const expiresInHours = Math.max(1, Number(process.env.PAYPAL_INVOICE_EXPIRY_HOURS) || 12);
    const expiresAt = new Date(order.createdAt).getTime() + (expiresInHours * 60 * 60 * 1000);
    if (order.status === 'pending' && Date.now() >= expiresAt) {
        await paypalInvoice.cancelInvoice(order.paypalInvoiceId, 'Payment window expired').catch((error) => {
            console.warn(`[subscriptions] Could not cancel expired PayPal invoice ${order.paypalInvoiceId}:`, error.message);
        });
        const updated = await Order.findOneAndUpdate(
            { _id: order._id, status: 'pending' },
            { $set: { status: 'expired', error: 'PayPal invoice payment window expired' } },
            { new: true }
        );
        if (updated) sendOrderLog(updated, 'expired').catch(() => {});
        return updated || order;
    }

    return order;
}

/* ══════════════════════════════════════════
   GET /api/subscriptions/order/:orderId/sync
   Confirm an unresolved order against its live PayPal invoice.
   ══════════════════════════════════════════ */
router.get('/order/:orderId/sync', ensureAuthenticated, async (req, res) => {
    try {
        const order = await Order.findOne({ orderId: req.params.orderId, userId: req.user?.id });
        if (!order) return res.status(404).json({ error: 'Order not found' });

        const syncedOrder = await syncOrderWithPayPal(order).catch((error) => {
            console.warn(`[subscriptions] PayPal sync failed for ${order.orderId}:`, error.message);
            return order;
        });
        res.json({ order: serializeOrder(syncedOrder) });
    } catch (err) {
        console.error('[subscriptions] /order/sync error:', err);
        res.status(500).json({ error: 'Failed to sync order' });
    }
});

/* ══════════════════════════════════════════
   POST /api/subscriptions/order/:orderId/cancel
   Cancels an unpaid invoice when its payment window is closed.
   ══════════════════════════════════════════ */
router.post('/order/:orderId/cancel', ensureAuthenticated, async (req, res) => {
    try {
        const order = await Order.findOne({ orderId: req.params.orderId, userId: req.user?.id });
        if (!order) return res.status(404).json({ error: 'Order not found' });

        const currentOrder = await syncOrderWithPayPal(order).catch((error) => {
            console.warn(`[subscriptions] PayPal sync before cancellation failed for ${order.orderId}:`, error.message);
            return order;
        });
        if (currentOrder.status !== 'pending') {
            return res.status(409).json({ error: 'This payment is already resolved', order: serializeOrder(currentOrder) });
        }

        if (currentOrder.paypalInvoiceId) {
            await paypalInvoice.cancelInvoice(currentOrder.paypalInvoiceId, 'Customer closed the payment window');
        }

        const cancelled = await Order.findOneAndUpdate(
            { _id: currentOrder._id, status: 'pending' },
            { $set: { status: 'cancelled', error: 'Customer closed the PayPal payment window' } },
            { new: true }
        );
        if (cancelled) sendOrderLog(cancelled, 'cancelled').catch(() => {});
        res.json({ order: serializeOrder(cancelled || currentOrder) });
    } catch (error) {
        console.error('[subscriptions] /order/cancel error:', error);
        res.status(502).json({ error: 'Unable to cancel the PayPal invoice. Please try again.' });
    }
});

/* PayPal webhook handler. It is mounted with express.raw() in server.js. */
async function handlePayPalWebhook(req, res) {
    let event;
    try {
        event = JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body || ''));
    } catch {
        return res.status(400).json({ error: 'Invalid webhook payload' });
    }

    try {
        const verified = await paypalInvoice.verifyWebhookSignature(event, req.headers);
        if (!verified) {
            console.warn('[paypal-webhook] Signature verification failed');
            return res.status(403).json({ error: 'Invalid webhook signature' });
        }

        res.status(200).json({ received: true });

        const invoiceId = event?.resource?.id;
        if (!invoiceId) return;
        const order = await Order.findOne({ paypalInvoiceId: invoiceId });
        if (order) await syncOrderWithPayPal(order);
    } catch (error) {
        console.error('[paypal-webhook] Error processing webhook:', error);
        if (!res.headersSent) res.status(500).json({ error: 'Webhook processing failed' });
    }
}

let paypalInvoiceMonitorStarted = false;
function startPayPalInvoiceMonitor() {
    if (paypalInvoiceMonitorStarted || !paypalInvoice.isConfigured()) return;
    paypalInvoiceMonitorStarted = true;
    const reconcile = async () => {
        try {
            const pendingOrders = await Order.find({ status: 'pending', paypalInvoiceId: { $exists: true, $ne: '' } }).limit(100);
            await Promise.allSettled(pendingOrders.map((order) => syncOrderWithPayPal(order)));
        } catch (error) {
            console.warn('[subscriptions] PayPal invoice monitor failed:', error.message);
        }
    };
    reconcile();
    const timer = setInterval(reconcile, 5 * 60 * 1000);
    timer.unref?.();
}

/* ── Process a paid order — create bots via WS bridge ── */
async function processOrder(order) {
    try {
        // Sandbox payments are safe by default. Bot activation is available only in a
        // dedicated development environment with PAYPAL_SANDBOX_PROCESS_ORDERS=true.
        if (paypalInvoice.isSandbox() && !PROCESS_SANDBOX_ORDERS) {
            order.status = 'test_completed';
            order.completedAt = new Date();
            order.results = [{ testMode: true, message: 'PayPal sandbox — no bots activated' }];
            await order.save();
            sendOrderLog(order, 'test_completed').catch(() => {});
            console.log(`[subscriptions] Order ${order.orderId} — PayPal sandbox, skipping bot activation.`);
            return;
        }
        if (paypalInvoice.isSandbox() && PROCESS_SANDBOX_ORDERS) {
            console.warn(`[subscriptions] Order ${order.orderId} — sandbox bot activation override is enabled.`);
        }

        order.status = 'processing';
        await order.save();

        const results = [];
        const isRenewal = order.orderId.startsWith('VR-');

        for (const item of order.items) {
            const timeDays = parseInt(item.duration, 10);
            const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
            const isMusic = item.botType === 'music';

            // Music quantity represents the number of player tokens on one Music Bot
            // subscription, not the number of subscriptions to create or renew.
            // Creating it once also prevents a 10-token order from consuming 100 tokens.
            const fulfillmentCount = isMusic ? 1 : qty;

            // Admin Dashboard — manual fulfillment, no WS bridge needed
            if (item.botType === 'admin') {
                results.push({
                    botType: 'admin',
                    action: 'manual_setup',
                    success: true,
                    message: 'Admin Dashboard purchase confirmed — setup will be completed via Discord ticket'
                });
                continue;
            }

            for (let i = 0; i < fulfillmentCount; i++) {
                try {
                    if (isRenewal && order.items.length === 1) {
                        // Renewal metadata is saved with the order before the invoice is created.
                        const metadata = order.paymentMetadata || {};
                        const botCode = metadata?.botCode;
                        // Always parse to integer — metadata values from Tap arrive as strings
                        const additionalDays = parseInt(metadata?.additionalDays || timeDays, 10);

                        if (!botCode) {
                            results.push({ botType: item.botType, action: 'renew', success: false, error: 'Missing botCode in charge metadata' });
                            continue;
                        }
                        if (!additionalDays || additionalDays <= 0) {
                            results.push({ botType: item.botType, action: 'renew', success: false, error: `Invalid additionalDays: ${additionalDays}` });
                            continue;
                        }

                        if (subBridge.connected) {
                            const result = await subBridge.renewBot({
                                botCode,
                                botType: item.botType,
                                additionalDays
                            });
                            results.push({ botType: item.botType, action: 'renew', botCode, success: true, ...result });
                        } else {
                            results.push({ botType: item.botType, action: 'renew', success: false, error: 'Bridge not connected' });
                        }
                    } else {
                        // New bot creation
                        if (!subBridge.connected) {
                            results.push({ botType: item.botType, action: 'create', success: false, error: 'Bridge not connected' });
                            continue;
                        }

                        const result = await subBridge.createBot({
                            userId: order.userId,
                            botType: item.botType,
                            timeDays,
                            guildId: item.guildId || '',
                            musicLength: isMusic ? qty : 1
                        });

                        results.push({ botType: item.botType, action: 'create', success: true, ...result });
                    }
                } catch (err) {
                    results.push({ botType: item.botType, action: isRenewal ? 'renew' : 'create', success: false, error: err.message });
                }
            }
        }

        order.results = results;
        order.status = results.every(r => r.success) ? 'completed' : 'paid';
        order.completedAt = order.status === 'completed' ? new Date() : undefined;
        await order.save();

        // Log completed order to Discord
        sendOrderLog(order, 'completed').catch(() => {});

        console.log(`[subscriptions] Order ${order.orderId} processed:`, JSON.stringify(results));
    } catch (err) {
        console.error(`[subscriptions] Failed to process order ${order.orderId}:`, err);
        order.error = err.message;
        await order.save();
    }
}

module.exports = { router, handlePayPalWebhook, startPayPalInvoiceMonitor };
