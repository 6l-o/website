/**
 * Discord Webhook Logger — Vice Store
 * ─────────────────────────────────────────────────────────────────
 * Supports a separate webhook URL per event type.
 * Configure any combination in your .env:
 *
 *   LOG_WEBHOOK_ALL         → fallback / catch-all for every event
 *   LOG_WEBHOOK_PENDING     → new checkout awaiting payment
 *   LOG_WEBHOOK_RENEW       → renewal awaiting payment
 *   LOG_WEBHOOK_PAID        → payment received  (PayPal invoice paid)
 *   LOG_WEBHOOK_COMPLETED   → bots successfully created
 *   LOG_WEBHOOK_CANCELLED   → payment cancelled / timed out
 *   LOG_WEBHOOK_FAILED      → payment declined / failed
 *   LOG_WEBHOOK_EXPIRED     → payment link expired
 *
 * If a per-event URL is not set, LOG_WEBHOOK_ALL is used as fallback.
 * STORE_LOG_WEBHOOK_URL is still accepted as an alias for LOG_WEBHOOK_ALL.
 */

const WEBHOOKS = {
    all:       process.env.LOG_WEBHOOK_ALL       || process.env.STORE_LOG_WEBHOOK_URL || '',
    pending:   process.env.LOG_WEBHOOK_PENDING   || '',
    renew:     process.env.LOG_WEBHOOK_RENEW     || '',
    paid:      process.env.LOG_WEBHOOK_PAID      || '',
    completed: process.env.LOG_WEBHOOK_COMPLETED || '',
    cancelled: process.env.LOG_WEBHOOK_CANCELLED || '',
    failed:    process.env.LOG_WEBHOOK_FAILED    || '',
    expired:   process.env.LOG_WEBHOOK_EXPIRED   || ''
};

const IS_TEST = (() => {
    return String(process.env.PAYPAL_MODE || 'sandbox').trim().toLowerCase() !== 'live';
})();

const STORE_ICON = process.env.STORE_ICON_URL || '';

const DURATION_LABELS = {
    '30d': '30 Days',
    '60d': '60 Days',
    '90d': '90 Days'
};

/* ─────────────────────────────────────────────────────────────────
   Helpers
───────────────────────────────────────────────────────────────── */

function sar(amount) {
    return `﷼ ${Number(amount || 0).toFixed(2)}`;
}

function cap(s = '') {
    return String(s).charAt(0).toUpperCase() + String(s).slice(1);
}

function discordTs(date) {
    const unix = Math.floor((date ? new Date(date) : new Date()).getTime() / 1000);
    return `<t:${unix}:f>`;
}

function resolveWebhook(event) {
    const keyMap = {
        pending_checkout: 'pending',
        pending_renew:    'renew',
        paid:             'paid',
        completed:        'completed',
        test_completed:   'completed',
        cancelled:        'cancelled',
        failed:           'failed',
        expired:          'expired'
    };
    const key = keyMap[event];
    return (key && WEBHOOKS[key]) || WEBHOOKS.all || '';
}

/* ─────────────────────────────────────────────────────────────────
   Embed config per event
───────────────────────────────────────────────────────────────── */

const EVENT_META = {
    pending_checkout: {
        color:  0xf59e0b,
        emoji:  '🛒',
        label:  'New Checkout',
        status: 'Awaiting Payment',
        badge:  '🟡  PENDING'
    },
    pending_renew: {
        color:  0x818cf8,
        emoji:  '🔄',
        label:  'Renewal Request',
        status: 'Awaiting Payment',
        badge:  '🟡  PENDING RENEWAL'
    },
    paid: {
        color:  0x3b82f6,
        emoji:  '💳',
        label:  'Payment Received',
        status: 'Captured — Processing',
        badge:  '🔵  PAID'
    },
    completed: {
        color:  0x22c55e,
        emoji:  '✅',
        label:  'Order Completed',
        status: 'Bots Activated',
        badge:  '🟢  COMPLETED'
    },
    test_completed: {
        color:  0xf59e0b,
        emoji:  '🧪',
        label:  'Test Order — Simulated',
        status: 'TEST MODE — No Bots Activated',
        badge:  '🧪  TEST COMPLETED'
    },
    cancelled: {
        color:  0x94a3b8,
        emoji:  '🚫',
        label:  'Payment Cancelled',
        status: 'Cancelled by User',
        badge:  '⚫  CANCELLED'
    },
    failed: {
        color:  0xef4444,
        emoji:  '❌',
        label:  'Payment Failed',
        status: 'Declined / Failed',
        badge:  '🔴  FAILED'
    },
    expired: {
        color:  0x64748b,
        emoji:  '⏰',
        label:  'Payment Expired',
        status: 'Link Expired',
        badge:  '⚫  EXPIRED'
    }
};

/* ─────────────────────────────────────────────────────────────────
   Build embed
───────────────────────────────────────────────────────────────── */

function buildEmbed(order, event) {
    const meta      = EVENT_META[event] || { color: 0x7c5cfc, emoji: '📦', label: cap(event), status: cap(event), badge: event.toUpperCase() };
    const isRenew   = String(order.orderId || '').startsWith('VR-');
    const orderType = isRenew ? '🔄  Renewal' : '🆕  New Order';
    const modeTag   = IS_TEST ? '🧪  TEST MODE' : '🔴  LIVE';

    const fields = [];

    /* ── Row 1: Customer · Order ID · Type ── */
    fields.push(
        {
            name:   '👤  Customer',
            value:  `**${order.username || 'Unknown'}**\n\`${order.userId || 'N/A'}\``,
            inline: true
        },
        {
            name:   '🆔  Order ID',
            value:  `\`${order.orderId || 'N/A'}\``,
            inline: true
        },
        {
            name:   '📋  Type',
            value:  orderType,
            inline: true
        }
    );

    /* ── Row 2: Amount · Date · Status ── */
    fields.push(
        {
            name:   '💰  Amount',
            value:  `**${sar(order.totalAmount)} SAR**`,
            inline: true
        },
        {
            name:   '📅  Created',
            value:  discordTs(order.createdAt),
            inline: true
        },
        {
            name:   '📊  Status',
            value:  `**${meta.badge}**`,
            inline: true
        }
    );

    if (order.paymentAmount && order.paymentCurrency) {
        fields.push({
            name: '💳  PayPal total',
            value: `**${Number(order.paymentAmount).toFixed(2)} ${order.paymentCurrency}**`,
            inline: true
        });
    }

    /* ── Divider ── */
    fields.push({ name: '\u200b', value: '\u200b', inline: false });

    /* ── Items breakdown ── */
    if (Array.isArray(order.items) && order.items.length) {
        const lines = order.items.map((item, i) => {
            const dur   = DURATION_LABELS[item.duration] || item.duration || '—';
            const price = sar(item.price);
            const qty   = item.quantity > 1 ? ` ×${item.quantity}` : '';
            const guild = item.guildId ? `\n  └ Server: \`${item.guildId}\`` : '';
            return `\`${String(i + 1).padStart(2, '0')}\`  **${cap(item.botType)} Bot**${qty}  ·  ${dur}  ·  ${price} SAR${guild}`;
        });

        fields.push({
            name:   `📦  Items  (${order.items.length})`,
            value:  lines.join('\n'),
            inline: false
        });
    }

    /* ── Bot results (completed orders only) ── */
    if (event === 'completed' && Array.isArray(order.results) && order.results.length) {
        const lines = order.results.map(r =>
            r.success
                ? `✅  **${cap(r.botType)} Bot**  ·  ${r.action}  ·  Code: \`${r.botCode || 'N/A'}\``
                : `❌  **${cap(r.botType)} Bot**  ·  ${r.action}  ·  ${r.error || 'Failed'}`
        );
        fields.push({
            name:   '🤖  Bot Results',
            value:  lines.join('\n'),
            inline: false
        });
    }

    /* ── PayPal invoice ID ── */
    if (order.paypalInvoiceId) {
        fields.push({
            name:   '🧾  PayPal Invoice',
            value:  `\`${order.paypalInvoiceId}\``,
            inline: true
        });
    }

    /* ── Paid at timestamp ── */
    if (order.paidAt && (event === 'paid' || event === 'completed')) {
        fields.push({
            name:   '🕐  Paid At',
            value:  discordTs(order.paidAt),
            inline: true
        });
    }

    /* ── Error / cancellation reason ── */
    if (order.error && ['failed', 'cancelled', 'expired'].includes(event)) {
        fields.push({
            name:   '⚠️  Reason',
            value:  `\`\`\`${order.error}\`\`\``,
            inline: false
        });
    }

    const embed = {
        author: {
            name:     `Vice Store  •  ${modeTag}`,
            icon_url: STORE_ICON || undefined
        },
        title:     `${meta.emoji}  ${meta.label}  —  ${meta.status}`,
        color:     meta.color,
        fields,
        footer: {
            text: `Vice Store Payments  •  ${new Date().toLocaleString('en-SA', { timeZone: 'Asia/Riyadh' })}  (Asia/Riyadh)`
        },
        timestamp: new Date().toISOString()
    };

    // Remove author icon_url if empty to avoid Discord API error
    if (!embed.author.icon_url) delete embed.author.icon_url;

    return embed;
}

/* ─────────────────────────────────────────────────────────────────
   Send helper
───────────────────────────────────────────────────────────────── */

async function post(url, embed) {
    try {
        const res = await fetch(url, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ embeds: [embed] })
        });
        if (!res.ok) {
            console.warn(`[discord-log] Webhook responded ${res.status}`);
        }
    } catch (err) {
        console.warn('[discord-log] Failed to send webhook:', err.message);
    }
}

/* ─────────────────────────────────────────────────────────────────
   Public API
───────────────────────────────────────────────────────────────── */

/**
 * Send an order event log to the appropriate Discord webhook.
 *
 * @param {object} order  Mongoose order document or plain object
 * @param {string} event  'pending_checkout' | 'pending_renew' | 'paid' |
 *                        'completed' | 'cancelled' | 'failed' | 'expired'
 */
async function sendOrderLog(order, event) {
    const url = resolveWebhook(event);
    if (!url) return;

    const embed = buildEmbed(order, event);
    await post(url, embed);
}

module.exports = { sendOrderLog };
