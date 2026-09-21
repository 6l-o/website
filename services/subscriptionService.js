const path = require('path');
const SubsModel = require(path.join(__dirname, '..', '..', 'models', 'userSub'));

/* ── Pricing data (mirrored from subsicription/interactions/auto_pay.js) ── */
const PRICES = {
    system:   { '30d': 20,  '60d': 35,  '90d': 50  },
    games:    { '30d': 20,  '60d': 30,  '90d': 50  },
    music:    { '30d': 2,   '60d': 2,   '90d': 2   },
    ticketv2: { '30d': 25,  '60d': 40,  '90d': 55  },
    groups:   { '30d': 20,  '60d': 35,  '90d': 50  },
    coins:    { '30d': 15,  '60d': 25,  '90d': 35  },
    admin:    { '30d': 168, '60d': 315, '90d': 470 }
};

const BOT_TYPES = {
    admin:    { name: 'Admin Dashboard', description: 'Dedicated web control panel — full admin management with points, leaves, resignations, custom departments, roles, webhooks & private domain.', icon: '🖥️', color: '#7c5cfc', available: true, manualFulfillment: true },
    system:   { name: 'System Bot',   description: 'Complete server management system with moderation, logging, auto-roles, and more',   icon: '⚙️', color: '#6366f1', available: true  },
    ticketv2: { name: 'TicketV2 Bot',  description: 'Next-gen advanced ticket system with logs, forms, and analytics',                icon: '🎫', color: '#8b5cf6', available: true  },
    games:    { name: 'Games Bot',     description: 'Full-featured entertainment bot with multiplayer games',                          icon: '🎮', color: '#ec4899', available: true  },
    groups:   { name: 'Groups Bot',    description: 'Complete group management system for organizing communities',                     icon: '👥', color: '#14b8a6', available: true  },
    coins:    { name: 'Coins Bot',     description: 'Full economy and coins system with shops and leaderboards',                       icon: '💰', color: '#f59e0b', available: true  },
    music:    { name: 'Music Bot',     description: 'Professional high-quality music player with queue management',                    icon: '🎵', color: '#10b981', available: true  },
};

const DATA_KEY = 'vice_subs';
const DURATION_LABELS = { '30d': '30 Days', '60d': '60 Days', '90d': '90 Days' };
const TAX_RATE = 0.15; // 15% VAT

function roundCurrency(amount) {
    return Math.round(Number(amount || 0) * 100) / 100;
}

function getStoreDiscountPercent() {
    const configured = Number.parseFloat(process.env.STORE_DISCOUNT_PERCENT || '0');
    // A discount is a store-wide sale setting, never trusted from the browser.
    return Number.isFinite(configured) ? Math.min(100, Math.max(0, configured)) : 0;
}

function applyStoreDiscount(amount, discountPercent = getStoreDiscountPercent()) {
    return roundCurrency(Math.max(0, Number(amount) || 0) * (1 - (discountPercent / 100)));
}

function withTax(amount) {
    return roundCurrency(amount * (1 + TAX_RATE));
}

/* ── Music token pricing (mirrors subsicription/interactions/auto_pay.js) ── */
function getMusicPricePerBot(count) {
    if (count < 20)  return 2;
    if (count < 50)  return 35 / 20;   // 1.75
    if (count < 100) return 75 / 50;   // 1.50
    return 130 / 100;                  // 1.30
}

function getMusicDurMultiplier(duration) {
    if (duration === '60d') return 1.835;
    if (duration === '90d') return 2.67;
    return 1; // 30d
}

function calculateMusicTotal(botCount, duration) {
    const perBot = getMusicPricePerBot(botCount) * getMusicDurMultiplier(duration);
    return Math.round(perBot * botCount * 100) / 100;
}

/* ── Expiry helpers ── */

function isSubscriptionExpired(startDate, timeDays) {
    if (!startDate || !timeDays) return true;
    const start = new Date(startDate);
    if (isNaN(start.getTime())) return true;
    const elapsed = (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24);
    return elapsed >= timeDays;
}

function getDaysRemaining(startDate, timeDays) {
    if (!startDate || !timeDays) return 0;
    const start = new Date(startDate);
    if (isNaN(start.getTime())) return 0;
    const elapsed = (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24);
    return Math.max(0, Math.ceil(timeDays - elapsed));
}

function getExpiryDate(startDate, timeDays) {
    if (!startDate || !timeDays) return null;
    const start = new Date(startDate);
    if (isNaN(start.getTime())) return null;
    return new Date(start.getTime() + timeDays * 24 * 60 * 60 * 1000).toISOString();
}

/* ── Query user subscriptions ── */

async function getUserSubscriptions(userId) {
    const doc = await SubsModel.findOne({ data_key: DATA_KEY }).lean();
    if (!doc) return [];

    const subs = [];
    const botTypes = Object.keys(BOT_TYPES);

    for (const type of botTypes) {
        const typeData = doc[type];
        if (!typeData || typeof typeData !== 'object') continue;

        for (const [botCode, entry] of Object.entries(typeData)) {
            if (!entry || typeof entry !== 'object') continue;
            const ownerId = String(entry.userId || entry.ownerId || '');
            if (ownerId !== String(userId)) continue;

            const rawTimeDays = entry.timeDays;
            // timeDays may be stored as a plain number (30) or a string with 'd' suffix ("30d")
            const timeDays = typeof rawTimeDays === 'string'
                ? parseInt(rawTimeDays, 10) || 0
                : Number(rawTimeDays) || 0;
            const expired = entry.expired === true || isSubscriptionExpired(entry.startDate, timeDays);
            const daysRemaining = getDaysRemaining(entry.startDate, timeDays);
            const expiryDate = getExpiryDate(entry.startDate, timeDays);

            subs.push({
                botCode,
                botType: type,
                typeName: BOT_TYPES[type]?.name || type,
                typeIcon: BOT_TYPES[type]?.icon || '🤖',
                typeColor: BOT_TYPES[type]?.color || '#6366f1',
                clientId: entry.clientId || null,
                guildId: entry.guildId || null,
                timeDays,
                startDate: entry.startDate || null,
                expired,
                warned: entry.warned || false,
                expiredNotified: entry.expiredNotified || false,
                daysRemaining,
                expiryDate,
                // Music-specific fields
                tokens: entry.tokens ? entry.tokens.length : (entry.token ? 1 : 0)
            });
        }
    }

    // Sort: active first (by urgency), then expired
    subs.sort((a, b) => {
        if (a.expired !== b.expired) return a.expired ? 1 : -1;
        return a.daysRemaining - b.daysRemaining;
    });

    return subs;
}

/* ── Pricing ── */

function getPricing() {
    const discountPercent = getStoreDiscountPercent();
    return Object.entries(BOT_TYPES).map(([type, info]) => ({
        type,
        ...info,
        prices: PRICES[type] || {},
        discountPercent,
        discountedPrices: Object.fromEntries(
            Object.entries(PRICES[type] || {}).map(([duration, price]) => [duration, applyStoreDiscount(price, discountPercent)])
        )
    }));
}

function getPrice(botType, duration) {
    return PRICES[botType]?.[duration] ?? null;
}

function validateCartItems(items) {
    if (!Array.isArray(items) || !items.length) return { valid: false, error: 'Cart is empty' };

    for (const item of items) {
        if (!item.botType || !BOT_TYPES[item.botType]) {
            return { valid: false, error: `Unknown bot type: ${item.botType}` };
        }
        if (!BOT_TYPES[item.botType].available) {
            return { valid: false, error: `${BOT_TYPES[item.botType].name} is currently unavailable` };
        }
        if (!item.duration || !PRICES[item.botType]?.[item.duration]) {
            return { valid: false, error: `Invalid duration for ${item.botType}: ${item.duration}` };
        }
        if (item.botType === 'music') {
            const qty = Number(item.quantity) || 0;
            if (qty < 5 || qty > 100) {
                return { valid: false, error: `Music token quantity must be between 5 and 100 (got ${qty})` };
            }
        } else {
            const qty = item.quantity || 1;
            if (qty < 1 || qty > 10) {
                return { valid: false, error: `Invalid quantity for ${item.botType}: ${qty}` };
            }
        }
    }

    return { valid: true };
}

function calculateCartPricing(items) {
    let subtotal = 0;
    for (const item of items) {
        if (item.botType === 'music') {
            const qty = Number(item.quantity) || 5;
            subtotal += calculateMusicTotal(qty, item.duration);
        } else {
            const price = getPrice(item.botType, item.duration);
            if (price === null) return null;
            subtotal += price * (item.quantity || 1);
        }
    }
    if (!Number.isFinite(subtotal)) return null;
    subtotal = roundCurrency(subtotal);
    const discountPercent = getStoreDiscountPercent();
    const discountedSubtotal = applyStoreDiscount(subtotal, discountPercent);
    const discountAmount = roundCurrency(subtotal - discountedSubtotal);
    const taxAmount = roundCurrency(discountedSubtotal * TAX_RATE);

    return {
        subtotal,
        discountPercent,
        discountAmount,
        discountedSubtotal,
        taxAmount,
        total: roundCurrency(discountedSubtotal + taxAmount)
    };
}

function calculateCartTotal(items) {
    return calculateCartPricing(items)?.total ?? null;
}

module.exports = {
    PRICES,
    BOT_TYPES,
    DATA_KEY,
    DURATION_LABELS,
    TAX_RATE,
    withTax,
    getStoreDiscountPercent,
    applyStoreDiscount,
    getUserSubscriptions,
    getPricing,
    getPrice,
    validateCartItems,
    calculateCartTotal,
    calculateCartPricing,
    calculateMusicTotal,
    isSubscriptionExpired,
    getDaysRemaining,
    getExpiryDate
};
