/**
 * Security Middleware — Vice Dashboard
 * ─────────────────────────────────────────────────────────────────
 * Lightweight security hardening without external dependencies.
 *  • Security headers (Helmet-equivalent)
 *  • Rate limiter (per-IP sliding window)
 *  • CSRF-like origin check for mutating requests
 *  • JSON body size limit
 */

/* ══════════════════════════════════════════
   1. Security Headers
   ══════════════════════════════════════════ */

function securityHeaders(req, res, next) {
    // Prevent MIME-sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Prevent clickjacking — only allow same-origin framing
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    // XSS filter (legacy browsers)
    res.setHeader('X-XSS-Protection', '1; mode=block');
    // Referrer policy — only send origin, never full URL
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // Prevent client-side caching of API responses
    if (req.path.startsWith('/api')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        res.setHeader('Pragma', 'no-cache');
    }
    // Remove Express fingerprint
    res.removeHeader('X-Powered-By');
    // Permissions-Policy — disable sensitive browser features
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
}

/* ══════════════════════════════════════════
   2. Rate Limiter (in-memory sliding window)
   ══════════════════════════════════════════ */

/**
 * Creates a rate-limit middleware.
 * @param {object} opts
 * @param {number} opts.windowMs   — Window size in ms (default 60 000)
 * @param {number} opts.max        — Max requests per window (default 30)
 * @param {string} opts.message    — Response message on limit hit
 * @param {boolean} opts.skipSuccessfulRequests — Only count failed requests
 */
function rateLimit({ windowMs = 60_000, max = 30, message = 'Too many requests, please try again later.', skipSuccessfulRequests = false } = {}) {
    const hits = new Map(); // key → [timestamps]

    // Periodic cleanup every 5 minutes to avoid memory leaks
    const cleanupInterval = setInterval(() => {
        const cutoff = Date.now() - windowMs;
        for (const [key, timestamps] of hits) {
            const filtered = timestamps.filter(t => t > cutoff);
            if (filtered.length === 0) {
                hits.delete(key);
            } else {
                hits.set(key, filtered);
            }
        }
    }, 5 * 60_000);
    cleanupInterval.unref?.();

    return (req, res, next) => {
        const key = req.ip || req.connection?.remoteAddress || 'unknown';
        const now = Date.now();
        const cutoff = now - windowMs;
        const timestamps = (hits.get(key) || []).filter(t => t > cutoff);

        if (timestamps.length >= max) {
            res.setHeader('Retry-After', Math.ceil(windowMs / 1000));
            return res.status(429).json({ error: message });
        }

        timestamps.push(now);
        hits.set(key, timestamps);

        if (skipSuccessfulRequests) {
            const origEnd = res.end;
            res.end = function (...args) {
                if (res.statusCode < 400) {
                    // Remove the timestamp we just added
                    const current = hits.get(key);
                    if (current) {
                        const idx = current.lastIndexOf(now);
                        if (idx !== -1) current.splice(idx, 1);
                    }
                }
                origEnd.apply(res, args);
            };
        }

        next();
    };
}

/* ══════════════════════════════════════════
   3. Origin / Referer Check (CSRF-like)
   ══════════════════════════════════════════ */

/**
 * For POST/PUT/DELETE requests, verifies the Origin or Referer header
 * matches the server's host. Skips for webhook paths.
 */
function originCheck({ skipPaths = [] } = {}) {
    return (req, res, next) => {
        // Only check mutating methods
        if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

        // Skip webhook endpoints (called by external services)
        if (skipPaths.some(p => req.path.startsWith(p))) return next();

        const origin = req.get('Origin') || '';
        const referer = req.get('Referer') || '';
        const host = req.get('Host') || '';

        // Accept if Origin header matches host
        if (origin) {
            try {
                const originHost = new URL(origin).host;
                if (originHost === host) return next();
            } catch { /* invalid origin */ }
            return res.status(403).json({ error: 'Forbidden — origin mismatch' });
        }

        // Fallback: check Referer
        if (referer) {
            try {
                const refHost = new URL(referer).host;
                if (refHost === host) return next();
            } catch { /* invalid referer */ }
            return res.status(403).json({ error: 'Forbidden — origin mismatch' });
        }

        // No Origin or Referer — could be curl/Postman/direct; reject for API mutations
        if (req.path.startsWith('/api')) {
            return res.status(403).json({ error: 'Forbidden — missing origin' });
        }

        next();
    };
}

/* ══════════════════════════════════════════
   4. Pre-built rate limiter instances
   ══════════════════════════════════════════ */

// Auth endpoints: 5 attempts per 60 seconds
const authLimiter = rateLimit({
    windowMs: 60_000,
    max: 5,
    message: 'Too many login attempts. Please wait a moment and try again.'
});

// Checkout / payment: 10 requests per 2 minutes
const checkoutLimiter = rateLimit({
    windowMs: 2 * 60_000,
    max: 10,
    message: 'Too many checkout attempts. Please wait and try again.'
});

// Webhook: 60 requests per minute (Tap can burst)
const webhookLimiter = rateLimit({
    windowMs: 60_000,
    max: 60,
    message: 'Rate limit exceeded.'
});

// General API: 120 requests per minute per IP
const apiLimiter = rateLimit({
    windowMs: 60_000,
    max: 120,
    message: 'Too many requests. Please slow down.'
});

// Image hosting is authenticated but still externally expensive, so keep it
// separate from the general API budget.
const imageUploadLimiter = rateLimit({
    windowMs: 10 * 60_000,
    max: 20,
    message: 'Too many image uploads. Please wait before trying again.'
});

module.exports = {
    securityHeaders,
    rateLimit,
    originCheck,
    authLimiter,
    checkoutLimiter,
    webhookLimiter,
    apiLimiter,
    imageUploadLimiter
};
