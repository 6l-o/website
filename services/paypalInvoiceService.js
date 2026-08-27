const crypto = require('crypto');

const PAYPAL_MODE = String(process.env.PAYPAL_MODE || 'sandbox').trim().toLowerCase() === 'live'
    ? 'live'
    : 'sandbox';
const PAYPAL_API_BASE = PAYPAL_MODE === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
const PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_ID || '';
const PAYPAL_CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET || '';
const PAYPAL_MERCHANT_EMAIL = process.env.PAYPAL_MERCHANT_EMAIL || '';
const PAYPAL_WEBHOOK_ID = process.env.PAYPAL_WEBHOOK_ID || '';
const PAYPAL_CURRENCY = String(process.env.PAYPAL_CURRENCY || 'USD').toUpperCase();
const PAYPAL_SAR_PER_USD = Math.max(0.01, Number(process.env.PAYPAL_SAR_PER_USD) || 3.88);
const PAYPAL_FEE_RATE = Math.max(0, Number(process.env.PAYPAL_FEE_RATE) || 0.049);
const PAYPAL_FIXED_FEE = Math.max(0, Number(process.env.PAYPAL_FIXED_FEE) || 0.30);
const PAYPAL_INVOICE_NOTE = process.env.PAYPAL_INVOICE_NOTE || 'Thank you for your Vice Store purchase.';
const PAYPAL_INVOICE_TERMS = process.env.PAYPAL_INVOICE_TERMS || 'Digital services are activated after payment is confirmed.';
const PAYPAL_INVOICE_LOGO_URL = process.env.PAYPAL_INVOICE_LOGO_URL || '';

let accessTokenCache = { token: '', expiresAt: 0 };

function isConfigured() {
    return Boolean(PAYPAL_CLIENT_ID && PAYPAL_CLIENT_SECRET && PAYPAL_MERCHANT_EMAIL);
}

function isSandbox() {
    return PAYPAL_MODE === 'sandbox';
}

// Mirrors the subscription worker: prices are shown in SAR, while the PayPal
// invoice is charged in USD with the PayPal processing fee included.
function calculateInvoiceAmount(amountInSar) {
    const sarAmount = Number(amountInSar);
    if (!Number.isFinite(sarAmount) || sarAmount <= 0) {
        throw new Error('Invalid invoice amount');
    }
    const usdAmount = sarAmount / PAYPAL_SAR_PER_USD;
    return Number((usdAmount + (usdAmount * PAYPAL_FEE_RATE) + PAYPAL_FIXED_FEE).toFixed(2));
}

async function parseResponse(response, context) {
    const body = await response.text();
    let payload = {};
    try {
        payload = body ? JSON.parse(body) : {};
    } catch {
        payload = { raw: body };
    }

    if (!response.ok) {
        const message = payload?.message || payload?.name || body || 'Unknown PayPal error';
        throw new Error(`${context} failed (${response.status}): ${message}`);
    }

    return {
        ...(payload && typeof payload === 'object' ? payload : {}),
        __paypalResponse: {
            location: response.headers.get('location') || '',
            requestId: response.headers.get('paypal-debug-id') || ''
        }
    };
}

async function getAccessToken() {
    if (!isConfigured()) throw new Error('PayPal invoicing is not configured');
    if (accessTokenCache.token && accessTokenCache.expiresAt > Date.now() + 60_000) {
        return accessTokenCache.token;
    }

    const credentials = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString('base64');
    const response = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
            Authorization: `Basic ${credentials}`,
            Accept: 'application/json',
            'Accept-Language': 'en_US',
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: 'grant_type=client_credentials'
    });
    const payload = await parseResponse(response, 'PayPal access token request');
    if (!payload.access_token) throw new Error('PayPal access token request returned no token');

    accessTokenCache = {
        token: payload.access_token,
        expiresAt: Date.now() + (Math.max(60, Number(payload.expires_in) || 300) * 1000)
    };
    return accessTokenCache.token;
}

async function paypalRequest(path, { method = 'GET', body, requestId } = {}) {
    const token = await getAccessToken();
    const headers = {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (requestId) headers['PayPal-Request-Id'] = requestId;

    const response = await fetch(`${PAYPAL_API_BASE}${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
    return parseResponse(response, `PayPal ${method} ${path}`);
}

function customerNameParts(customerName) {
    const parts = String(customerName || 'Vice Store customer').trim().split(/\s+/).filter(Boolean);
    return {
        given_name: parts[0] || 'Customer',
        ...(parts.slice(1).length ? { surname: parts.slice(1).join(' ') } : {})
    };
}

function getRecipientViewUrl(invoice) {
    const url = invoice?.detail?.metadata?.recipient_view_url
        || invoice?.metadata?.recipient_view_url
        || invoice?.links?.find((link) => /payer|recipient.*view/i.test(String(link?.rel || '')))?.href;
    if (url) return url;

    const invoiceId = invoice?.id || '';
    const host = isSandbox() ? 'https://www.sandbox.paypal.com' : 'https://www.paypal.com';
    return invoiceId ? `${host}/invoice/payerView/details/${encodeURIComponent(invoiceId)}` : '';
}

function getInvoiceId(response) {
    const directId = response?.id || response?.invoice_id || response?.invoiceId || response?.invoice?.id;
    if (directId) return String(directId);

    const href = response?.__paypalResponse?.location
        || response?.href
        || response?.links?.find((link) => String(link?.rel || '').toLowerCase() === 'self')?.href
        || '';
    const match = String(href).match(/\/invoices\/([^/?#]+)/i);
    return match ? decodeURIComponent(match[1]) : '';
}

function buildInvoiceItems(items, totalAmount, fallbackDescription) {
    const normalized = (Array.isArray(items) ? items : [])
        .map((item) => ({
            name: String(item?.name || 'Vice Store subscription').slice(0, 200),
            description: String(item?.description || '').slice(0, 1000),
            sourceAmount: Math.max(0, Number(item?.sourceAmount) || 0)
        }))
        .filter((item) => item.sourceAmount > 0);

    if (!normalized.length) {
        return [{
            name: 'Vice Store subscription',
            description: String(fallbackDescription || 'Vice Store subscription').slice(0, 1000),
            quantity: '1',
            unit_amount: { currency_code: PAYPAL_CURRENCY, value: Number(totalAmount).toFixed(2) },
            unit_of_measure: 'AMOUNT'
        }];
    }

    const totalCents = Math.round(Number(totalAmount) * 100);
    const sourceTotal = normalized.reduce((sum, item) => sum + item.sourceAmount, 0);
    let allocatedCents = 0;
    return normalized.map((item, index) => {
        const cents = index === normalized.length - 1
            ? totalCents - allocatedCents
            : Math.round(totalCents * (item.sourceAmount / sourceTotal));
        allocatedCents += cents;
        return {
            name: item.name,
            ...(item.description ? { description: item.description } : {}),
            quantity: '1',
            unit_amount: { currency_code: PAYPAL_CURRENCY, value: (cents / 100).toFixed(2) },
            unit_of_measure: 'AMOUNT'
        };
    });
}

async function createAndSendInvoice({ orderId, amount, description, customerEmail, customerName, items }) {
    if (!customerEmail) throw new Error('A Discord account email is required to create a PayPal invoice');

    const detail = {
        invoice_number: orderId,
        reference: orderId,
        currency_code: PAYPAL_CURRENCY,
        note: PAYPAL_INVOICE_NOTE,
        terms_and_conditions: PAYPAL_INVOICE_TERMS,
        payment_term: { term_type: 'DUE_ON_RECEIPT' }
    };

    const invoice = await paypalRequest('/v2/invoicing/invoices', {
        method: 'POST',
        requestId: `vice-${orderId}`,
        body: {
            detail,
            invoicer: {
                email_address: PAYPAL_MERCHANT_EMAIL,
                business_name: 'Vice Store',
                name: { given_name: 'Vice', surname: 'Store' },
                ...(PAYPAL_INVOICE_LOGO_URL ? { logo_url: PAYPAL_INVOICE_LOGO_URL } : {})
            },
            primary_recipients: [{
                billing_info: {
                    email_address: customerEmail,
                    name: customerNameParts(customerName)
                }
            }],
            items: buildInvoiceItems(items, amount, description)
        }
    });

    const invoiceId = getInvoiceId(invoice);
    if (!invoiceId) {
        console.error('[paypal] Invoice create response did not include an ID', {
            responseKeys: Object.keys(invoice || {}).filter((key) => key !== '__paypalResponse'),
            location: invoice?.__paypalResponse?.location || '',
            requestId: invoice?.__paypalResponse?.requestId || ''
        });
        throw new Error('PayPal created an invoice response without an invoice ID');
    }

    await paypalRequest(`/v2/invoicing/invoices/${encodeURIComponent(invoiceId)}/send`, {
        method: 'POST',
        requestId: `vice-${orderId}-send`,
        body: { send_to_invoicer: false, send_to_recipient: true }
    });

    const sentInvoice = await getInvoice(invoiceId);
    return {
        id: invoiceId,
        status: sentInvoice.status || 'SENT',
        paymentUrl: getRecipientViewUrl(sentInvoice)
    };
}

async function getInvoice(invoiceId) {
    return paypalRequest(`/v2/invoicing/invoices/${encodeURIComponent(invoiceId)}`);
}

async function cancelInvoice(invoiceId, reason = 'Payment window expired') {
    return paypalRequest(`/v2/invoicing/invoices/${encodeURIComponent(invoiceId)}/cancel`, {
        method: 'POST',
        requestId: `vice-cancel-${invoiceId}-${crypto.randomUUID()}`,
        body: { subject: 'Invoice cancelled', note: reason, send_to_invoicer: false, send_to_recipient: true }
    });
}

async function verifyWebhookSignature(event, headers) {
    if (!PAYPAL_WEBHOOK_ID) return false;

    const payload = {
        auth_algo: headers['paypal-auth-algo'],
        cert_url: headers['paypal-cert-url'],
        transmission_id: headers['paypal-transmission-id'],
        transmission_sig: headers['paypal-transmission-sig'],
        transmission_time: headers['paypal-transmission-time'],
        webhook_id: PAYPAL_WEBHOOK_ID,
        webhook_event: event
    };
    if (Object.values(payload).some((value) => !value)) return false;

    const result = await paypalRequest('/v1/notifications/verify-webhook-signature', {
        method: 'POST',
        body: payload
    });
    return result?.verification_status === 'SUCCESS';
}

function isPaidStatus(status) {
    return ['PAID', 'MARKED_AS_PAID', 'PAID_EXTERNAL'].includes(String(status || '').toUpperCase());
}

function isCancelledStatus(status) {
    return ['CANCELLED', 'AUTO_CANCELLED', 'REFUNDED', 'MARKED_AS_REFUNDED'].includes(String(status || '').toUpperCase());
}

module.exports = {
    PAYPAL_CURRENCY,
    isConfigured,
    isSandbox,
    calculateInvoiceAmount,
    createAndSendInvoice,
    getInvoice,
    cancelInvoice,
    verifyWebhookSignature,
    isPaidStatus,
    isCancelledStatus
};
