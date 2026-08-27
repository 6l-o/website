const crypto = require('crypto');

/* ── Tap API configuration (from environment) ── */
const TAP_API_BASE    = 'https://api.tap.company/v2';
const TAP_CURRENCY    = process.env.TAP_CURRENCY    || 'USD';
const TAP_WEBHOOK_URL = process.env.TAP_WEBHOOK_URL || '';
const TAP_REDIRECT_URL = process.env.TAP_REDIRECT_URL || '';
const TAP_MERCHANT_ID = process.env.TAP_MERCHANT_ID || '68036081';

// Test / Live mode toggle — set TAP_TEST_MODE=true in .env for sandbox
const TAP_TEST_MODE = (() => {
    const v = (process.env.TAP_TEST_MODE || 'true').toLowerCase();
    return v === 'true' || v === '1' || v === 'yes';
})();

// Key selection: use test keys when TAP_TEST_MODE=true, otherwise live
const TAP_SECRET_KEY = TAP_TEST_MODE
    ? (process.env.TAP_TEST_SECRET_KEY || '')
    : (process.env.TAP_LIVE_SECRET_KEY || '');

const TAP_PUBLIC_KEY = TAP_TEST_MODE
    ? (process.env.TAP_TEST_PUBLIC_KEY || '')
    : (process.env.TAP_LIVE_PUBLIC_KEY || '');

console.log(`[tap-payment] Mode: ${TAP_TEST_MODE ? 'TEST' : 'LIVE'} | Merchant: ${TAP_MERCHANT_ID} | Configured: ${Boolean(TAP_SECRET_KEY)}`);

function isConfigured() {
    return Boolean(TAP_SECRET_KEY && TAP_WEBHOOK_URL && TAP_REDIRECT_URL);
}

/* ── Create a Tap Charge ── */
async function createCharge({ amount, currency, metadata, customerName, customerEmail, description, orderId }) {
    if (!isConfigured()) throw new Error('Tap payment is not configured');

    const redirectUrl = new URL(TAP_REDIRECT_URL);
    if (orderId) redirectUrl.searchParams.set('orderId', orderId);

    const body = {
        amount,
        currency: currency || TAP_CURRENCY,
        customer_initiated: true,
        threeDSecure: true,
        save_card: false,
        description: description || 'Vice Store – Bot Subscription',
        metadata: metadata || {},
        receipt: { email: false, sms: false },
        customer: {
            first_name: customerName || 'Customer',
            ...(customerEmail ? { email: customerEmail } : {})
        },
        source: { id: process.env.TAP_SOURCE_ID || 'src_card' },
        post: { url: TAP_WEBHOOK_URL },
        redirect: { url: redirectUrl.toString() }
    };

    const response = await fetch(`${TAP_API_BASE}/charges`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${TAP_SECRET_KEY}`,
            'Content-Type': 'application/json',
            Accept: 'application/json'
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const errText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Tap createCharge failed (${response.status}): ${errText}`);
    }

    return response.json();
}

/* ── Retrieve a charge by ID ── */
async function getCharge(chargeId) {
    if (!TAP_SECRET_KEY) throw new Error('Tap payment is not configured');

    const response = await fetch(`${TAP_API_BASE}/charges/${encodeURIComponent(chargeId)}`, {
        method: 'GET',
        headers: {
            Authorization: `Bearer ${TAP_SECRET_KEY}`,
            Accept: 'application/json'
        }
    });

    if (!response.ok) {
        const errText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Tap getCharge failed (${response.status}): ${errText}`);
    }

    return response.json();
}

/* ── Verify webhook HMAC-SHA256 signature ── */
function verifyWebhookSignature(payload, hashstring) {
    if (!hashstring || !TAP_SECRET_KEY) return false;

    try {
        const gatewayRef  = payload?.reference?.gateway  || '';
        const paymentRef  = payload?.reference?.payment  || '';
        const created     = payload?.transaction?.created || '';

        const toHash = [
            `x_id${payload.id || ''}`,
            `x_amount${payload.amount ?? ''}`,
            `x_currency${payload.currency || ''}`,
            `x_gateway_reference${gatewayRef}`,
            `x_payment_reference${paymentRef}`,
            `x_status${payload.status || ''}`,
            `x_created${created}`
        ].join('');

        const computed = crypto.createHmac('sha256', TAP_SECRET_KEY).update(toHash).digest('hex');
        return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(hashstring, 'hex'));
    } catch {
        return false;
    }
}

module.exports = {
    isConfigured,
    createCharge,
    getCharge,
    verifyWebhookSignature,
    TAP_CURRENCY,
    TAP_TEST_MODE
};
