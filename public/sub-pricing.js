/**
 * Pricing View Module — Bot Store + Cart + Checkout
 * Renders product cards, manages cart, and creates PayPal invoice checkouts
 */
import { fetchJSON } from './global.js';

let _containers = {};
let _products = [];
let _durations = {};
let _stock = null;
let _loaded = false;
let _cart = loadCartFromStorage();
let _activePaymentSession = null;
let _discountPercent = 0;

/* ── Music dynamic pricing (mirrors subsicription/interactions/auto_pay.js) ── */
function calcMusicPricePerBot(count) {
    if (count < 20)  return 2;
    if (count < 50)  return 35 / 20;   // 1.75
    if (count < 100) return 75 / 50;   // 1.50
    return 130 / 100;                  // 1.30
}
function calcMusicDurMultiplier(dur) {
    if (dur === '60d') return 1.835;
    if (dur === '90d') return 2.67;
    return 1;
}
function calcMusicTotal(count, dur) {
    const perBot = calcMusicPricePerBot(count) * calcMusicDurMultiplier(dur);
    return Math.round(perBot * count * 100) / 100;
}

function getDiscountPercent(product = null) {
    const candidate = Number(product?.discountPercent ?? _discountPercent);
    return Number.isFinite(candidate) ? Math.min(100, Math.max(0, candidate)) : 0;
}

function discountedPrice(price, product = null) {
    return Math.round(Math.max(0, Number(price) || 0) * (1 - (getDiscountPercent(product) / 100)) * 100) / 100;
}

function renderProductPrice(basePrice, product, duration) {
    const discountPercent = getDiscountPercent(product);
    const salePrice = discountedPrice(basePrice, product);
    const discountMarkup = discountPercent > 0
        ? `<span class="pc-price-original" data-price-original>﷼${Number(basePrice).toFixed(2)}</span><span class="pc-price-discount">−${discountPercent}%</span>`
        : '';
    return `<span class="pc-price-sale"><span class="pc-price-currency">﷼</span><span class="pc-price-amount">${salePrice.toFixed(2)}</span></span>${discountMarkup}<span class="pc-price-period"> / <span class="pc-price-dur">${duration.replace('d', '')}d</span></span>`;
}

function updateProductPrice(card, basePrice) {
    if (!card) return;
    const product = _products.find((entry) => entry.type === card.dataset.productType);
    const saleEl = card.querySelector('.pc-price-amount');
    const originalEl = card.querySelector('[data-price-original]');
    if (saleEl) saleEl.textContent = discountedPrice(basePrice, product).toFixed(2);
    if (originalEl) originalEl.textContent = `﷼${Number(basePrice).toFixed(2)}`;
}

/* ── Initialization ── */

export function initPricingView({
    productsContainer,
    cartOverlay,
    cartItems,
    cartTotal,
    cartBadge,
    cartToggle,
    cartClose,
    checkoutBtn,
    onBeforeCheckout = null
}) {
    _containers = { productsContainer, cartOverlay, cartItems, cartTotal, cartBadge, cartToggle, cartClose, checkoutBtn, onBeforeCheckout };

    // Cart toggle
    cartToggle?.addEventListener('click', () => toggleCart(true));
    cartClose?.addEventListener('click', () => toggleCart(false));
    cartOverlay?.addEventListener('click', (e) => {
        if (e.target === cartOverlay) toggleCart(false);
    });

    // Checkout
    checkoutBtn?.addEventListener('click', handleCheckout);

    // Product click delegation
    productsContainer?.addEventListener('click', handleProductClick);

    // Update badge on init
    updateCartBadge();
}

/* ── Load products ── */

export async function loadPricingView({ force = false } = {}) {
    const { productsContainer } = _containers;
    if (!productsContainer) return;
    if (!force && _loaded) { renderProducts(); return; }

    productsContainer.innerHTML = '<div class="loading-state">Loading products...</div>';

    try {
        const [pricingData, stockData] = await Promise.all([
            fetchJSON('/api/subscriptions/pricing', { loaderMessage: 'Loading store...', redirectOn401: false }),
            fetchJSON('/api/subscriptions/stock', { skipLoader: true, redirectOn401: false }).catch(() => ({ stock: null }))
        ]);

        _products = pricingData?.products || [];
        _durations = pricingData?.durations || {};
        _stock = stockData?.stock || null;
        _discountPercent = getDiscountPercent({ discountPercent: pricingData?.discountPercent });
        _loaded = true;

        // Show test-mode banner if in sandbox (only sent to authenticated users)
        if (pricingData?.testMode === true) {
            showTestModeBanner(productsContainer);
        }
        // Show unconfigured warning only inside the dashboard (only sent to authenticated users)
        if (pricingData?.paymentConfigured === false && document.body.dataset.route !== 'store') {
            showConfigWarning(productsContainer);
        }

        renderProducts();
    } catch (err) {
        console.error('[pricing] Failed to load products:', err);
        productsContainer.innerHTML = `<div class="empty-state">${escHtml(err.message || 'Failed to load products.')}</div>`;
    }
}

/* ── Render product cards ── */

function renderProducts() {
    const { productsContainer } = _containers;
    if (!productsContainer || !_products.length) return;

    productsContainer.innerHTML = _products.map(product => {
        const isAvailable  = product.available !== false;
        const durations    = Object.keys(product.prices || {});
        const defaultDur   = durations[0] || '30d';
        const defaultPrice = product.prices[defaultDur] || 0;

        const hasStock  = checkProductStock(product.type);
        const isMusic   = product.type === 'music';
        const isAdmin   = product.type === 'admin';
        const defaultQty = isMusic ? 5 : 1;
        const displayPrice = isMusic ? calcMusicTotal(defaultQty, defaultDur) : defaultPrice;

        const stockPill = !_stock || hasStock
            ? `<span class="pc-stock pc-stock--in">
                   <svg width="8" height="8" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="currentColor"/></svg>
                   In Stock
               </span>`
            : `<span class="pc-stock pc-stock--out">
                   <svg width="8" height="8" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="currentColor"/></svg>
                   Out of Stock
               </span>`;

        const durTabs = durations.map((d, i) => `
            <button class="pc-dur-tab ${i === 0 ? 'active' : ''}" data-duration="${d}" data-price="${product.prices[d]}">
                <span class="pc-dur-days">${d.replace('d', '')}</span>
                <span class="pc-dur-label">days</span>
            </button>`).join('');

        const musicQty = isMusic ? `
            <div class="pc-music-qty">
                <div class="pc-music-qty-label">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                    <span>﷼<span class="music-rate">${calcMusicPricePerBot(defaultQty).toFixed(2)}</span>/token</span>
                </div>
                <div class="pc-music-qty-ctrl">
                    <button class="pc-qty-btn" data-qty-decr="${product.type}">−</button>
                    <input  class="pc-qty-input" type="number" min="5" max="100" value="5" data-qty-input="${product.type}">
                    <button class="pc-qty-btn" data-qty-incr="${product.type}">+</button>
                </div>
            </div>` : '';

        const adminNotice = isAdmin ? `
            <div class="pc-admin-notice">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="flex-shrink:0;color:#7c5cfc"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                <span>Starting <strong>$45</strong> / 168 SAR/mo · Private domain included · Setup via Discord ticket after payment</span>
            </div>` : '';

        const comingSoon = !isAvailable ? `<div class="pc-coming-soon">Coming Soon</div>` : '';

        return `
        <article class="pc ${!isAvailable ? 'pc--unavailable' : ''}" data-product-type="${product.type}"
                 style="--pc-color:${product.color};">
            ${comingSoon}
            <div class="pc-glow-bar" style="background:linear-gradient(90deg,${product.color},${product.color}80);"></div>
            <div class="pc-body">
                <div class="pc-head">
                    <div class="pc-icon" style="background:${product.color}22; border:1.5px solid ${product.color}44;">
                        ${product.icon}
                    </div>
                    <div class="pc-head-info">
                        <h3 class="pc-name">${escHtml(product.name)}</h3>
                        <div class="pc-head-meta">
                            ${stockPill}
                            ${isMusic ? '<span class="pc-tag pc-tag--music">🎵 Multi-token</span>' : ''}
                        </div>
                    </div>
                </div>
                <p class="pc-desc">${escHtml(product.description)}</p>
                <div class="pc-dur-row" data-product-type="${product.type}">
                    ${durTabs}
                </div>
                ${musicQty}
                ${adminNotice}
                <div class="pc-foot">
                    <div class="pc-price" data-price-display="${product.type}">
                        ${renderProductPrice(displayPrice, product, defaultDur)}
                    </div>
                    <button class="pc-add-btn" data-add-type="${product.type}" data-add-duration="${defaultDur}" ${!isAvailable ? 'disabled' : ''}>
                        <svg class="pc-add-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
                        <span class="pc-add-label">Add to Cart</span>
                    </button>
                </div>
            </div>
        </article>`;
    }).join('');
}

/* ── Handle clicks on product cards ── */

function _updateMusicCardPrice(card) {
    const qtyInput = card.querySelector('[data-qty-input]');
    const durTab   = card.querySelector('.pc-dur-tab.active');
    const rateEl   = card.querySelector('.music-rate');
    if (!qtyInput || !durTab) return;
    const count  = Math.min(100, Math.max(5, parseInt(qtyInput.value, 10) || 5));
    const dur    = durTab.dataset.duration;
    const total  = calcMusicTotal(count, dur);
    const perBot = calcMusicPricePerBot(count).toFixed(2);
    updateProductPrice(card, total);
    if (rateEl) rateEl.textContent = perBot;
}

function handleProductClick(e) {
    // Qty decrement
    const decrBtn = e.target.closest('[data-qty-decr]');
    if (decrBtn) {
        const card = decrBtn.closest('.pc');
        const inp  = card?.querySelector('[data-qty-input]');
        if (inp) { inp.value = Math.max(5, (parseInt(inp.value, 10) || 5) - 1); _updateMusicCardPrice(card); }
        return;
    }
    // Qty increment
    const incrBtn = e.target.closest('[data-qty-incr]');
    if (incrBtn) {
        const card = incrBtn.closest('.pc');
        const inp  = card?.querySelector('[data-qty-input]');
        if (inp) { inp.value = Math.min(100, (parseInt(inp.value, 10) || 5) + 1); _updateMusicCardPrice(card); }
        return;
    }

    // Duration tab click
    const tab = e.target.closest('.pc-dur-tab');
    if (tab) {
        const row  = tab.closest('.pc-dur-row');
        row?.querySelectorAll('.pc-dur-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const card     = tab.closest('.pc');
        const duration = tab.dataset.duration;
        const price    = tab.dataset.price;
        const durEl    = card?.querySelector('.pc-price-dur');
        const addBtn   = card?.querySelector('[data-add-type]');

        if (card?.dataset.productType === 'music') {
            _updateMusicCardPrice(card);
        } else {
            updateProductPrice(card, Number(price));
        }
        if (durEl) durEl.textContent = duration.replace('d', '') + 'd';
        if (addBtn) addBtn.dataset.addDuration = duration;
        return;
    }

    // Add to cart
    const addBtn = e.target.closest('[data-add-type]');
    if (addBtn && !addBtn.disabled) {
        const botType  = addBtn.dataset.addType;
        const duration = addBtn.dataset.addDuration;
        addToCart(botType, duration);

        const label = addBtn.querySelector('.pc-add-label');
        const icon  = addBtn.querySelector('.pc-add-icon');
        addBtn.classList.add('pc-add-btn--added');
        if (label) label.textContent = 'Added!';
        if (icon) icon.style.display = 'none';
        setTimeout(() => {
            addBtn.classList.remove('pc-add-btn--added');
            if (label) label.textContent = 'Add to Cart';
            if (icon) icon.style.display = '';
        }, 1400);
        return;
    }
}

/* ── Cart management ── */

function addToCart(botType, duration) {
    const product = _products.find(p => p.type === botType);
    if (!product) return;

    let price, quantity;
    if (botType === 'music') {
        const qtyInput = document.querySelector(`[data-qty-input="${botType}"]`);
        quantity = Math.min(100, Math.max(5, parseInt(qtyInput?.value || '5', 10)));
        price    = calcMusicTotal(quantity, duration);
    } else {
        quantity = 1;
        price    = product.prices[duration];
    }
    if (!price && price !== 0) return;

    _cart.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        botType,
        typeName: product.name,
        typeIcon: product.icon,
        typeColor: product.color,
        duration,
        price,
        quantity,
        guildId: ''
    });

    saveCartToStorage();
    updateCartBadge();
    renderCartItems();
    toggleCart(true);
}

function removeFromCart(itemId) {
    _cart = _cart.filter(item => item.id !== itemId);
    saveCartToStorage();
    updateCartBadge();
    renderCartItems();
}

function clearCart() {
    _cart = [];
    saveCartToStorage();
    updateCartBadge();
    renderCartItems();
}

export function getCartCount() {
    return _cart.length;
}

function getCartSubtotal() {
    return _cart.reduce((sum, item) => sum + item.price, 0);
}

function _updateCartTotals(subtotal) {
    const TAX_RATE = 0.15;
    const discountPercent = getDiscountPercent();
    const discount = Math.round(subtotal * (discountPercent / 100) * 100) / 100;
    const discountedSubtotal = Math.round((subtotal - discount) * 100) / 100;
    const tax = Math.round(discountedSubtotal * TAX_RATE * 100) / 100;
    const total = Math.round((discountedSubtotal + tax) * 100) / 100;

    const elSub = document.getElementById('cartSubtotal');
    const elDiscount = document.getElementById('cartDiscount');
    const elTax = document.getElementById('cartTax');
    const elTot = document.getElementById('cartTotal');
    if (elSub) elSub.textContent = `﷼${subtotal.toFixed(2)}`;
    if (elDiscount) {
        elDiscount.textContent = `−﷼${discount.toFixed(2)}`;
        elDiscount.closest('.cart-totals__row')?.classList.toggle('hidden', discountPercent <= 0);
    }
    if (elTax) elTax.textContent = `﷼${tax.toFixed(2)}`;
    if (elTot) elTot.textContent = `﷼${total.toFixed(2)}`;

    // Update checkout button label
    const btn = _containers.checkoutBtn;
    if (btn && total > 0) {
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="flex-shrink:0"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            Pay ﷼${total.toFixed(2)}`;
    } else if (btn) {
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="flex-shrink:0"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            Checkout`;
    }
}

/* ── Cart UI ── */

function toggleCart(show) {
    const { cartOverlay } = _containers;
    if (!cartOverlay) return;

    if (show) {
        renderCartItems();
        cartOverlay.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    } else {
        cartOverlay.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

function updateCartBadge() {
    const { cartBadge, cartToggle, checkoutBtn } = _containers;
    const count = _cart.length;

    if (cartBadge) {
        cartBadge.textContent = count;
        cartBadge.classList.toggle('hidden', count === 0);
    }
    if (cartToggle) {
        cartToggle.dataset.cartCount = count;
    }
    if (checkoutBtn) {
        checkoutBtn.disabled = count === 0;
    }

    // Update header item-count label
    const countEl = document.getElementById('cartCount');
    if (countEl) countEl.textContent = count === 1 ? '1 item' : `${count} items`;
}

function renderCartItems() {
    const { cartItems, checkoutBtn } = _containers;
    if (!cartItems) return;

    if (!_cart.length) {
        cartItems.innerHTML = `
            <div class="ci-empty">
                <div class="ci-empty-icon">🛒</div>
                <p class="ci-empty-title">Your cart is empty</p>
                <p class="ci-empty-sub">Browse the store and add bots to get started.</p>
            </div>`;
        _updateCartTotals(0);
        if (checkoutBtn) checkoutBtn.disabled = true;
        return;
    }

    cartItems.innerHTML = _cart.map(item => {
        const isMusic  = item.botType === 'music';
        const durLabel = item.duration.replace('d', '') + ' days';
        const qtyChip  = `<span class="ci-chip ci-chip--music">${item.quantity} ${isMusic ? 'music slots' : item.quantity === 1 ? 'bot' : 'bots'}</span>`;
        const basePrice = Number(item.price) || 0;
        const salePrice = discountedPrice(basePrice);
        const discountPercent = getDiscountPercent();
        const priceMarkup = discountPercent > 0
            ? `<span class="ci-price ci-price--sale">﷼${salePrice.toFixed(2)}</span><span class="ci-price-original">﷼${basePrice.toFixed(2)}</span><span class="ci-discount-badge">−${discountPercent}%</span>`
            : `<span class="ci-price">﷼${basePrice.toFixed(2)}</span>`;
        return `
        <div class="ci" data-cart-id="${item.id}">
            <div class="ci-row">
                <div class="ci-left">
                    <div class="ci-icon" style="background:${item.typeColor}22; border:1.5px solid ${item.typeColor}44; color:${item.typeColor};">
                        ${item.typeIcon}
                    </div>
                    <div class="ci-info">
                        <div class="ci-name">${escHtml(item.typeName)}</div>
                        <div class="ci-meta">
                            <span class="ci-chip">${durLabel}</span>
                            ${qtyChip}
                        </div>
                    </div>
                </div>
                <div class="ci-right">
                    <span class="ci-price-stack">${priceMarkup}</span>
                    <button class="ci-remove" data-remove-id="${item.id}" title="Remove">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                </div>
            </div>
            <div class="ci-guild${isMusic ? ' ci-guild--required' : ''}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;opacity:.5"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/></svg>
                <input class="ci-guild-input" type="text"
                    placeholder="${isMusic ? 'Server (Guild) ID — required ✱' : 'Server (Guild) ID — optional'}"
                    data-guild-for="${item.id}"
                    value="${escHtml(item.guildId || '')}">
                ${isMusic ? '<span class="ci-guild-req-badge">Required</span>' : ''}
            </div>
        </div>`;
    }).join('');

    _updateCartTotals(getCartSubtotal());
    if (checkoutBtn) checkoutBtn.disabled = false;

    // Bind remove buttons
    cartItems.querySelectorAll('[data-remove-id]').forEach(btn => {
        btn.addEventListener('click', () => removeFromCart(btn.dataset.removeId));
    });

    // Bind guild ID inputs
    cartItems.querySelectorAll('[data-guild-for]').forEach(inp => {
        inp.addEventListener('input', () => {
            const id = inp.dataset.guildFor;
            const cartItem = _cart.find(i => i.id === id);
            if (cartItem) {
                cartItem.guildId = inp.value.trim();
                saveCartToStorage();
                // Clear error state as user types
                inp.classList.remove('ci-guild-input--error');
            }
        });
    });
}

/* ── Checkout ── */

function isSuccessfulPaymentStatus(status) {
    return ['paid', 'processing', 'completed', 'test_completed'].includes(String(status || '').toLowerCase());
}

function ensurePaymentModal() {
    let modal = document.querySelector('[data-paypal-payment-modal]');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.className = 'payment-status-overlay';
    modal.dataset.paypalPaymentModal = '';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'PayPal payment');
    document.body.appendChild(modal);
    return modal;
}

function paymentItemSummary(items) {
    return items.map((item) => {
        const count = Number(item.quantity) || 1;
        const unit = item.botType === 'music' ? 'music slots' : count === 1 ? 'bot' : 'bots';
        return `<li><span>${escHtml(item.typeName || item.botType || 'Bot')}</span><b>${count} ${unit}</b></li>`;
    }).join('');
}

function renderPaymentModal(session, { state = 'waiting', message } = {}) {
    const modal = ensurePaymentModal();
    const states = {
        waiting: { title: 'Complete your payment', text: 'Your secure PayPal payment window is open. Keep this page open while we confirm it.' },
        checking: { title: 'Checking payment…', text: 'We are confirming the payment with PayPal.' },
        success: { title: 'Payment confirmed', text: 'Your order is being processed. Your new bot details will appear in the dashboard shortly.' },
        cancelled: { title: 'Payment cancelled', text: 'The PayPal invoice was cancelled. Your cart is still saved.' },
        failed: { title: 'Payment needs attention', text: 'We could not complete this payment. Your cart is still saved.' }
    };
    const copy = states[state] || states.waiting;
    const isSuccess = state === 'success';
    const successGuide = isSuccess ? `
        <div class="payment-success-guide" role="status">
            <span class="payment-success-guide__pulse" aria-hidden="true">✦</span>
            <div><strong>Your subscription details are on the way</strong><small>Check your Discord DMs for your bot details, then manage every active subscription from your Dashboard.</small></div>
        </div>` : '';
    const actions = isSuccess ? `
        <button type="button" class="payment-status-modal__primary" data-payment-dashboard>Open My subscriptions</button>
        <button type="button" class="payment-status-modal__secondary" data-payment-cancel>Close</button>` : `
        <button type="button" class="payment-status-modal__primary" data-payment-open>Open PayPal</button>
        <button type="button" class="payment-status-modal__secondary" data-payment-cancel>Cancel payment</button>`;
    modal.innerHTML = `
        <section class="payment-status-modal payment-status-modal--${state}">
            <div class="payment-status-modal__mark">${isSuccess ? '<span>✓</span>' : state === 'cancelled' || state === 'failed' ? '!' : '↗'}</div>
            <div class="payment-status-modal__head"><p>PAYPAL CHECKOUT</p><h2>${copy.title}</h2><span>${message || copy.text}</span></div>
            <div class="payment-status-modal__order"><div><span>Order</span><b>${escHtml(session.orderId)}</b></div><ul>${paymentItemSummary(session.items)}</ul></div>
            ${successGuide}
            <div class="payment-status-modal__actions">
                ${actions}
            </div>
        </section>`;
    modal.classList.add('is-open');

    modal.querySelector('[data-payment-open]')?.addEventListener('click', () => {
        if (session.popup && !session.popup.closed) {
            session.popup.focus();
        } else {
            session.popup = window.open(session.paymentUrl, 'vice-paypal-payment', 'width=560,height=780,resizable=yes,scrollbars=yes');
        }
    });
    modal.querySelector('[data-payment-dashboard]')?.addEventListener('click', () => {
        window.location.href = '/dashboard?view=profile';
    });
    modal.querySelector('[data-payment-cancel]')?.addEventListener('click', () => {
        if (state === 'success') {
            modal.classList.remove('is-open');
            return;
        }
        cancelPaymentSession(session);
    });
}

function finishPaymentSession(session, status, message) {
    if (session.finished) return;
    session.finished = true;
    clearInterval(session.syncTimer);
    clearInterval(session.closeTimer);
    if (session.popup && !session.popup.closed) session.popup.close();
    renderPaymentModal(session, { state: status, message: message || (status === 'success' ? session.successMessage : undefined) });
    if (status === 'success') {
        clearCart();
        toggleCart(false);
        try {
            session.onSuccess?.();
        } catch (error) {
            console.warn('[pricing] Payment success callback failed:', error.message);
        }
    }
    // Leave the final result visible briefly, then return the customer to the store.
    setTimeout(() => {
        if (_activePaymentSession !== session) return;
        document.querySelector('[data-paypal-payment-modal]')?.classList.remove('is-open');
        _activePaymentSession = null;
    }, status === 'success' ? 6500 : 3000);
}

async function syncPaymentSession(session) {
    if (session.finished || session.syncing) return;
    session.syncing = true;
    try {
        const response = await fetch(`/api/subscriptions/order/${encodeURIComponent(session.orderId)}/sync`, { credentials: 'same-origin' });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'Unable to check payment status');
        const status = String(payload?.order?.status || 'pending').toLowerCase();
        if (isSuccessfulPaymentStatus(status)) {
            finishPaymentSession(session, 'success');
        } else if (['cancelled', 'expired', 'failed'].includes(status)) {
            finishPaymentSession(session, status === 'failed' ? 'failed' : 'cancelled', payload.order?.error || undefined);
        }
    } catch (error) {
        console.warn('[pricing] Payment status sync failed:', error.message);
    } finally {
        session.syncing = false;
    }
}

async function cancelPaymentSession(session) {
    if (session.finished || session.cancelling) return;
    session.cancelling = true;
    renderPaymentModal(session, { state: 'checking', message: 'Cancelling your unpaid PayPal invoice…' });
    try {
        const response = await fetch(`/api/subscriptions/order/${encodeURIComponent(session.orderId)}/cancel`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: '{}' 
        });
        const payload = await response.json().catch(() => ({}));
        const status = String(payload?.order?.status || '').toLowerCase();
        if (isSuccessfulPaymentStatus(status)) {
            finishPaymentSession(session, 'success');
        } else if (response.ok || ['cancelled', 'expired', 'failed'].includes(status)) {
            finishPaymentSession(session, status === 'failed' ? 'failed' : 'cancelled', payload?.order?.error || undefined);
        } else {
            session.cancelling = false;
            renderPaymentModal(session, { state: 'failed', message: payload.error || 'Unable to cancel the invoice. You can try again.' });
        }
    } catch (error) {
        session.cancelling = false;
        renderPaymentModal(session, { state: 'failed', message: 'Unable to cancel the invoice. You can try again.' });
    }
}

function beginPaymentSession({ orderId, paymentUrl, items, popup, onSuccess, successMessage }) {
    const session = { orderId, paymentUrl, items, popup, onSuccess, successMessage, finished: false, syncing: false, cancelling: false, syncTimer: null, closeTimer: null };
    _activePaymentSession = session;
    renderPaymentModal(session);
    if (popup && !popup.closed) popup.location.href = paymentUrl;
    session.syncTimer = setInterval(() => syncPaymentSession(session), 3000);
    session.closeTimer = setInterval(() => {
        if (!session.finished && session.popup?.closed) cancelPaymentSession(session);
    }, 800);
    syncPaymentSession(session);
}

// Reused by dashboard renewals so checkout stays in a PayPal popup rather than
// navigating away from the current dashboard view.
export function openPayPalPaymentSession({ orderId, paymentUrl, items, popup, onSuccess, successMessage }) {
    if (!orderId || !paymentUrl) throw new Error('Missing PayPal payment details');
    beginPaymentSession({ orderId, paymentUrl, items: Array.isArray(items) ? items : [], popup, onSuccess, successMessage });
}

async function handleCheckout() {
    if (!_cart.length) return;

    // Allow the host page to intercept checkout (e.g. to enforce login on the public store)
    const { onBeforeCheckout, checkoutBtn } = _containers;
    if (typeof onBeforeCheckout === 'function') {
        const allowed = onBeforeCheckout();
        if (allowed === false) return;
    }

    if (checkoutBtn) {
        checkoutBtn.disabled = true;
        checkoutBtn.textContent = 'Processing...';
    }
    let paymentPopup = null;

    try {
        // Validate: music bots require a guild ID
        const musicMissing = _cart.filter(item => item.botType === 'music' && !item.guildId?.trim());
        if (musicMissing.length) {
            toggleCart(true);
            // Highlight all missing guild inputs
            let firstInput = null;
            musicMissing.forEach(item => {
                const inp = document.querySelector(`[data-guild-for="${item.id}"]`);
                if (inp) {
                    inp.classList.add('ci-guild-input--error');
                    if (!firstInput) firstInput = inp;
                }
            });
            if (firstInput) setTimeout(() => firstInput.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
            if (checkoutBtn) {
                checkoutBtn.disabled = false;
                checkoutBtn.innerHTML = `Pay Now — <span id="checkoutTotal"></span>`;
                _updateCartTotals(getCartSubtotal());
            }
            alert('Please enter a Server (Guild) ID for each Music Bot in your cart.');
            return;
        }

        const items = _cart.map(item => ({
            botType:  item.botType,
            duration: item.duration,
            quantity: item.quantity || 1,
            guildId:  item.guildId  || ''
        }));
        // Open a blank window while this is still a direct user gesture; PayPal is loaded into it after the invoice exists.
        paymentPopup = window.open('', 'vice-paypal-payment', 'width=560,height=780,resizable=yes,scrollbars=yes');

        const resp = await fetchJSON('/api/subscriptions/checkout', {
            method: 'POST',
            body: JSON.stringify({ items }),
            loaderMessage: 'Creating payment...'
        });

        if (resp?.paymentUrl) {
            beginPaymentSession({ orderId: resp.orderId, paymentUrl: resp.paymentUrl, items: _cart.map((item) => ({ ...item })), popup: paymentPopup });
        } else {
            throw new Error('No payment URL received');
        }
    } catch (err) {
        if (paymentPopup && !paymentPopup.closed) paymentPopup.close();
        alert(err.message || 'Checkout failed. Please try again.');
        if (checkoutBtn) {
            checkoutBtn.disabled = false;
            checkoutBtn.innerHTML = `Pay Now — <span id="checkoutTotal"></span>`;
            _updateCartTotals(getCartSubtotal());
        }
    }
}

/* ── Stock check helper ── */

function checkProductStock(botType) {
    if (!_stock) return true; // Worker offline → assume available
    if (botType === 'music') {
        // Only show Out of Stock when we have live data confirming stock = 0
        const musicStock = _stock.music;
        return musicStock === undefined || musicStock === null || musicStock > 0;
    }
    return (_stock.general || 0) > 0;
}

/* ── Local storage persistence ── */

function saveCartToStorage() {
    try {
        localStorage.setItem('vice_cart', JSON.stringify(_cart));
    } catch { /* ignore */ }
}

function loadCartFromStorage() {
    try {
        const raw = localStorage.getItem('vice_cart');
        if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return [];
}

/* ── Test-mode / config banners ── */

function showTestModeBanner(container) {
    const existing = container?.previousElementSibling?.classList.contains('store-banner');
    if (existing) return;

    const banner = document.createElement('div');
    banner.className = 'store-banner store-banner--test';
    banner.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <span><strong>Sandbox Mode Active</strong> — Payments go through PayPal sandbox. No real charges will be made.</span>`;
    container?.parentNode?.insertBefore(banner, container);
}

function showConfigWarning(container) {
    const banner = document.createElement('div');
    banner.className = 'store-banner store-banner--warn';
    banner.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <span>PayPal invoicing is not configured. Set the PayPal credentials in your .env file to enable checkout.</span>`;
    container?.parentNode?.insertBefore(banner, container);
}

/* ── Helpers ── */
function escHtml(s = '') { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
