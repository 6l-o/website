/**
 * Store Page — Vice Store
 * ─────────────────────────────────────────────────────────────────
 * Public pricing page. Products are visible to everyone.
 * Cart is usable by everyone, but checkout is gated behind login.
 */
import { bootstrapGlobal } from './global.js';
import { initPricingView, loadPricingView } from './sub-pricing.js';

(async () => {
    // No requireAuth — guests can browse, but won't be redirected to login on 401
    const { user } = await bootstrapGlobal({ route: 'store', requireAuth: false });

    const loginGateBanner = document.getElementById('loginGateBanner');
    const cartLoginGate   = document.getElementById('cartLoginGate');
    const checkoutBtn     = document.getElementById('checkoutBtn');

    // Show in-cart login gate for guests (only visible when they open the cart)
    if (!user) {
        cartLoginGate?.classList.remove('hidden');
    }

    initPricingView({
        productsContainer: document.getElementById('productsContainer'),
        cartOverlay:       document.getElementById('cartOverlay'),
        cartItems:         document.getElementById('cartItems'),
        cartTotal:         document.getElementById('cartTotal'),
        cartBadge:         document.getElementById('cartBadge'),
        cartToggle:        document.getElementById('cartToggle'),
        cartClose:         document.getElementById('cartClose'),
        checkoutBtn:       checkoutBtn,
        // Intercept checkout for guests — show the in-cart login gate instead
        onBeforeCheckout: user ? null : () => {
            cartLoginGate?.classList.remove('hidden');
            cartLoginGate?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            return false; // abort checkout
        }
    });

    await loadPricingView();
})();
