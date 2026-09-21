/**
 * Profile View Module — My Subscriptions
 * Renders user's active bot subscriptions with status, expiry, and renewal
 */
import { fetchJSON } from './global.js';
import { openPayPalPaymentSession } from './sub-pricing.js';

/* ── Music tiered pricing (mirrors sub-pricing.js / subscriptionService.js) ── */
function _calcMusicPricePerBot(count) {
    if (count < 20)  return 2;
    if (count < 50)  return 35 / 20;
    if (count < 100) return 75 / 50;
    return 130 / 100;
}
function _calcMusicDurMultiplier(dur) {
    if (dur === '60d') return 1.835;
    if (dur === '90d') return 2.67;
    return 1;
}
function _calcMusicTotal(count, dur) {
    const perBot = _calcMusicPricePerBot(count) * _calcMusicDurMultiplier(dur);
    return Math.round(perBot * count * 100) / 100;
}

let _containers = {};
let _subs = [];
let _loaded = false;

export function initProfileView({
    subsContainer,
    subsCount,
    profileLoading,
    profileEmpty
}) {
    _containers = { subsContainer, subsCount, profileLoading, profileEmpty };
}

export async function loadProfileView({ force = false } = {}) {
    const { subsContainer, subsCount, profileLoading, profileEmpty } = _containers;
    if (!subsContainer) return;
    if (!force && _loaded) { renderProfileView(); return; }

    profileLoading?.classList.remove('hidden');
    subsContainer?.classList.add('hidden');
    profileEmpty?.classList.add('hidden');

    try {
        const data = await fetchJSON('/api/subscriptions/me', { loaderMessage: 'Loading subscriptions...' });
        _subs = data?.subs || [];
        _loaded = true;
        renderProfileView();
    } catch (err) {
        console.error('[profile] Failed to load subscriptions:', err);
        if (profileEmpty) {
            profileEmpty.textContent = err.message || 'Failed to load subscriptions.';
            profileEmpty.classList.remove('hidden');
        }
    } finally {
        profileLoading?.classList.add('hidden');
    }
}

export function renderProfileView() {
    const { subsContainer, subsCount, profileEmpty } = _containers;
    if (!subsContainer) return;

    const activeSubs = _subs.filter(s => !s.expired);
    const expiredSubs = _subs.filter(s => s.expired);
    const endingSoon = activeSubs.filter((sub) => Number(sub.daysRemaining) <= 7).length;
    const summary = document.getElementById('subscriptionSummary');
    if (summary) {
        summary.innerHTML = `
            <div><span>ACTIVE BOTS</span><b>${activeSubs.length}</b><small>Services currently running</small></div>
            <div><span>ENDING SOON</span><b>${endingSoon}</b><small>${endingSoon ? 'Renew before service stops' : 'Nothing needs attention'}</small></div>
            <div><span>EXPIRED</span><b>${expiredSubs.length}</b><small>Available to renew any time</small></div>`;
    }

    if (subsCount) {
        subsCount.textContent = `${activeSubs.length} active`;
    }

    if (!_subs.length) {
        subsContainer.classList.add('hidden');
        if (profileEmpty) {
            profileEmpty.innerHTML = `
                <div style="text-align:center; padding:2rem;">
                    <div style="font-size:3rem; margin-bottom:1rem;">📦</div>
                    <p>You don't have any subscriptions yet.</p>
                    <p style="color:var(--text-secondary); margin-top:0.5rem;">Visit the <strong>Bot Store</strong> to get started!</p>
                </div>`;
            profileEmpty.classList.remove('hidden');
        }
        return;
    }

    profileEmpty?.classList.add('hidden');
    subsContainer.classList.remove('hidden');

    const html = [];

    if (activeSubs.length) {
        html.push('<div class="subscription-group-head"><div><span>RUNNING NOW</span><h3>Active subscriptions</h3></div><p>Each service renews independently.</p></div>');
        html.push('<div class="subs-grid">');
        activeSubs.forEach(sub => html.push(renderSubCard(sub)));
        html.push('</div>');
    }

    if (expiredSubs.length) {
        html.push('<div class="subscription-group-head subscription-group-head--expired"><div><span>PAST DUE</span><h3>Expired subscriptions</h3></div><p>Renew to reactivate a service.</p></div>');
        html.push('<div class="subs-grid">');
        expiredSubs.forEach(sub => html.push(renderSubCard(sub)));
        html.push('</div>');
    }

    subsContainer.innerHTML = html.join('');
}

function renderSubCard(sub) {
    const progressPercent = sub.expired ? 0 : Math.min(100, Math.max(0, (sub.daysRemaining / sub.timeDays) * 100));
    const isWarning = !sub.expired && sub.daysRemaining <= 5;
    const statusClass = sub.expired ? 'expired' : (isWarning ? 'warning' : 'active');
    const statusLabel = sub.expired ? 'Expired' : (isWarning ? `${sub.daysRemaining}d left` : 'Active');

    const progressColor = sub.expired
        ? 'rgba(138,138,154,0.35)'
        : isWarning
            ? '#f59e0b'
            : sub.typeColor || '#10b981';

    const expiryStr = sub.expiryDate
        ? new Date(sub.expiryDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : '—';
    const startStr = sub.startDate
        ? new Date(sub.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : '—';

    const guildRow = sub.guildId
        ? `<div class="sc-meta-row">
               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/></svg>
               <span>${escHtml(sub.guildId)}</span>
           </div>`
        : '';
    const botIdRow = sub.clientId
        ? `<div class="sc-meta-row">
               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="10" r="1.5" fill="currentColor"/><circle cx="15" cy="10" r="1.5" fill="currentColor"/><path d="M9 15a4 4 0 0 0 6 0"/></svg>
               <span>ID: ${escHtml(sub.clientId)}</span>
           </div>`
        : '';

    const tokenRow = sub.botType === 'music' && sub.tokens
        ? `<div class="sc-meta-row sc-meta-row--music">
               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
               <span>${sub.tokens} music bot${sub.tokens !== 1 ? 's' : ''}</span>
           </div>`
        : '';

    return `
    <article class="sc subscription-card" data-sub-status="${statusClass}" style="--sc-color:${sub.typeColor || '#7c5cfc'};">
        <div class="sc-top">
            <div class="sc-icon" style="background:${sub.typeColor}22; border:1.5px solid ${sub.typeColor}44; color:${sub.typeColor};">
                ${sub.typeIcon}
            </div>
            <div class="sc-head-info">
                <div class="sc-name">${escHtml(sub.typeName)}</div>
                <div class="sc-code">${escHtml(sub.botCode)}</div>
            </div>
            <span class="sc-status sc-status--${statusClass}">${statusLabel}</span>
        </div>

        <div class="sc-progress">
            <div class="sc-progress-fill" style="width:${progressPercent}%; background:${progressColor};"></div>
        </div>
        <div class="sc-progress-label">
            <span>${sub.expired ? 'Expired' : `${Math.round(progressPercent)}% remaining`}</span>
            <span>${sub.daysRemaining != null ? `${sub.daysRemaining} / ${sub.timeDays} days` : ''}</span>
        </div>
        <div class="subscription-timeline" aria-label="Subscription timeline">
            <span><b>Started</b>${startStr}</span>
            <i style="--timeline-progress:${progressPercent}%; background:${progressColor};"></i>
            <span><b>${sub.expired ? 'Ended' : 'Ends'}</b>${expiryStr}</span>
        </div>

        <div class="sc-meta">
            <div class="sc-meta-row">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                <span>Started ${startStr}</span>
            </div>
            <div class="sc-meta-row">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                <span>${sub.expired ? 'Expired' : 'Expires'} ${expiryStr}</span>
            </div>
            ${botIdRow}
            ${tokenRow}
            ${guildRow}
        </div>

        <div class="sc-actions">
            <button class="sc-manage-btn" data-manage-code="${escAttr(sub.botCode)}" data-manage-type="${escAttr(sub.botType)}">Manage</button>
            <button class="sc-renew-btn" data-renew-code="${escAttr(sub.botCode)}" data-renew-type="${escAttr(sub.botType)}" data-renew-tokens="${sub.tokens || 1}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                Renew
            </button>
        </div>
    </article>`;
}

/* ── Renew handler — called from dashboard.js ── */
export function bindRenewHandler(container) {
    container?.addEventListener('click', (e) => {
        const manageButton = e.target.closest('[data-manage-code]');
        if (manageButton) {
            showSubscriptionManager(manageButton.dataset.manageCode, manageButton.dataset.manageType);
            return;
        }
        const btn = e.target.closest('[data-renew-code]');
        if (!btn) return;
        const botCode  = btn.dataset.renewCode;
        const botType  = btn.dataset.renewType;
        const tokens   = parseInt(btn.dataset.renewTokens, 10) || 1;
        showRenewModal(botCode, botType, tokens);
    });
}

function showSubscriptionManager(botCode, botType) {
    document.getElementById('subscriptionManageModal')?.remove();
    const sub = _subs.find((entry) => entry.botCode === botCode && entry.botType === botType);
    if (!sub) return;

    const expires = sub.expiryDate ? new Date(sub.expiryDate).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not available';
    const modal = document.createElement('div');
    modal.id = 'subscriptionManageModal';
    modal.className = 'modal-overlay subscription-manage-overlay';
    modal.innerHTML = `
        <section class="subscription-manage-modal">
            <header><div class="subscription-manage-modal__icon" style="color:${sub.typeColor}; background:${sub.typeColor}20;">${sub.typeIcon}</div><div><span>SUBSCRIPTION CONTROL</span><h3>${escHtml(sub.typeName)}</h3><small>${escHtml(sub.botCode)}</small></div><button type="button" data-sub-manage-close aria-label="Close">×</button></header>
            <div class="subscription-manage-modal__grid">
                <div><span>STATUS</span><b>${sub.expired ? 'Expired' : 'Active'}</b></div>
                <div><span>EXPIRES</span><b>${escHtml(expires)}</b></div>
                <div><span>SERVER</span><b>${escHtml(sub.guildId || 'Not assigned')}</b></div>
                <div><span>BOT ID</span><b>${escHtml(sub.clientId || 'Pending setup')}</b></div>
            </div>
            <p class="subscription-manage-modal__note">Renewals are handled here. Server reassignment and ownership transfer remain available through the Vice Store subscription bot so changes can be applied safely to the running service.</p>
            <footer><button type="button" class="subscription-manage-modal__close" data-sub-manage-close>Close</button><button type="button" class="sc-renew-btn" data-renew-code="${escAttr(sub.botCode)}" data-renew-type="${escAttr(sub.botType)}" data-renew-tokens="${sub.tokens || 1}">Renew subscription</button></footer>
        </section>`;
    document.body.appendChild(modal);
    modal.querySelectorAll('[data-sub-manage-close]').forEach((button) => button.addEventListener('click', () => modal.remove()));
    modal.addEventListener('click', (event) => { if (event.target === modal) modal.remove(); });
    modal.querySelector('[data-renew-code]')?.addEventListener('click', () => {
        modal.remove();
        showRenewModal(sub.botCode, sub.botType, sub.tokens || 1);
    });
}

function showRenewModal(botCode, botType, currentTokens = 1) {
    // Remove existing modal
    document.getElementById('renewModal')?.remove();

    const sub = _subs.find(s => s.botCode === botCode && s.botType === botType);
    if (!sub) return;

    const isMusic = botType === 'music';
    const initQty = currentTokens || 1; // use actual token count, no artificial minimum

    const modal = document.createElement('div');
    modal.id = 'renewModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
    <div class="modal-panel rmp" style="max-width:440px;">
        <div class="rmp-head">
            <div class="rmp-icon" style="background:${sub.typeColor}22; border:1.5px solid ${sub.typeColor}44; color:${sub.typeColor};">${sub.typeIcon}</div>
            <div class="rmp-title">
                <h3>Renew ${escHtml(sub.typeName)}</h3>
                <span class="rmp-code">${escHtml(botCode)}</span>
            </div>
            <button class="rmp-close" data-close-modal>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        </div>
        <div class="rmp-body">
            <p class="rmp-sub-label">Select renewal period</p>
            <div class="rmp-dur-row" id="renewDurationSelect">
                <button class="rmp-dur-btn active" data-duration="30d">
                    <span class="rmp-dur-num">30</span>
                    <span class="rmp-dur-lbl">days</span>
                </button>
                <button class="rmp-dur-btn" data-duration="60d">
                    <span class="rmp-dur-num">60</span>
                    <span class="rmp-dur-lbl">days</span>
                </button>
                <button class="rmp-dur-btn" data-duration="90d">
                    <span class="rmp-dur-num">90</span>
                    <span class="rmp-dur-lbl">days</span>
                </button>
            </div>
            <div class="rmp-price" id="renewPrice">
                <div class="rmp-price-main">
                    <span class="rmp-price-currency">﷼</span>
                    <span class="rmp-price-amount">—</span>
                </div>
                <div class="rmp-price-original" id="renewPriceOriginal" hidden></div>
                <span class="rmp-price-discount" id="renewPriceDiscount" hidden></span>
                <div class="rmp-price-sub" id="renewPriceSub"></div>
            </div>
        </div>
        <div class="rmp-foot">
            <button class="rmp-cancel-btn" data-close-modal>Cancel</button>
            <button id="confirmRenew" class="rmp-confirm-btn" style="background:linear-gradient(135deg,${sub.typeColor},color-mix(in srgb,${sub.typeColor} 70%,#000));">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                Pay &amp; Renew
            </button>
        </div>
    </div>`;

    document.body.appendChild(modal);

    // Price updater
    const priceEl    = modal.querySelector('#renewPrice');
    const priceSubEl = modal.querySelector('#renewPriceSub');
    const originalPriceEl = modal.querySelector('#renewPriceOriginal');
    const discountPriceEl = modal.querySelector('#renewPriceDiscount');
    const durationBtns = modal.querySelectorAll('.rmp-dur-btn');
    let selectedDuration = '30d';
    const selectedQty = initQty; // fixed — renew uses existing token count
    let pricingData = null;

    function getDiscountPercent() {
        const value = Number(pricingData?.discountPercent);
        return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
    }

    function renderRenewPrice(base) {
        const discountPercent = getDiscountPercent();
        const discountedBase = Math.round(base * (1 - discountPercent / 100) * 100) / 100;
        const tax = Math.round(discountedBase * 0.15 * 100) / 100;
        const total = Math.round((discountedBase + tax) * 100) / 100;
        const amtEl = priceEl?.querySelector('.rmp-price-amount');

        if (amtEl) amtEl.textContent = total.toFixed(2);
        if (originalPriceEl) {
            originalPriceEl.textContent = `﷼${base.toFixed(2)} before discount`;
            originalPriceEl.hidden = discountPercent <= 0;
        }
        if (discountPriceEl) {
            discountPriceEl.textContent = discountPercent > 0 ? `−${discountPercent}% · Save ﷼${(base - discountedBase).toFixed(2)}` : '';
            discountPriceEl.hidden = discountPercent <= 0;
        }
        if (priceSubEl) {
            priceSubEl.textContent = `15% VAT · ﷼${discountedBase.toFixed(2)} after discount · ﷼${tax.toFixed(2)} VAT${isMusic ? ` · ${selectedQty} tokens` : ''}`;
        }
    }

    function updatePrice() {
        let base;
        if (isMusic) {
            base  = _calcMusicTotal(selectedQty, selectedDuration);
            renderRenewPrice(base);
        } else {
            const product = pricingData?.products?.find(p => p.type === botType);
            base = Number(product?.prices?.[selectedDuration] || 0);
            if (base > 0) renderRenewPrice(base);
        }
    }

    // Use the same server-provided sale configuration as the store. The
    // renewal endpoint remains authoritative for the actual invoice amount.
    fetchJSON('/api/subscriptions/pricing', { skipLoader: true })
        .then(data => {
            pricingData = data || {};
            updatePrice();
        })
        .catch(() => {
            // Music can still render from its local tier table if pricing
            // metadata is temporarily unavailable; the server validates the
            // final renewal amount.
            updatePrice();
        });

    durationBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            durationBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedDuration = btn.dataset.duration;
            updatePrice();
        });
    });

    // Close handlers
    modal.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => modal.remove());
    });
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    // Confirm renew
    modal.querySelector('#confirmRenew').addEventListener('click', async () => {
        const btn = modal.querySelector('#confirmRenew');
        btn.disabled = true;
        btn.textContent = 'Processing...';
        // Open while handling the click so browsers do not block the PayPal popup.
        const paymentPopup = window.open('', 'vice-paypal-payment', 'width=560,height=780,resizable=yes,scrollbars=yes');

        try {
            const resp = await fetchJSON('/api/subscriptions/renew', {
                method: 'POST',
                body: JSON.stringify({
                    botCode,
                    botType,
                    duration: selectedDuration
                }),
                loaderMessage: 'Creating payment...'
            });

            if (resp?.paymentUrl && resp?.orderId) {
                modal.remove();
                openPayPalPaymentSession({
                    orderId: resp.orderId,
                    paymentUrl: resp.paymentUrl,
                    popup: paymentPopup,
                    items: [{
                        botType,
                        typeName: sub.typeName || botType,
                        quantity: isMusic ? selectedQty : 1
                    }],
                    successMessage: 'Your renewal payment is confirmed. Your subscription time will update shortly.',
                    onSuccess: () => setTimeout(() => loadProfileView({ force: true }), 1200)
                });
            } else {
                throw new Error('No payment URL received');
            }
        } catch (err) {
            if (paymentPopup && !paymentPopup.closed) paymentPopup.close();
            alert(err.message || 'Renewal failed');
            btn.disabled = false;
            btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> Pay &amp; Renew`;
        }
    });
}

/* ── Helpers ── */
function escHtml(s = '') { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function escAttr(s = '') { return String(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
