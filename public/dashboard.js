import { bootstrapGlobal, fetchJSON, buildAvatarUrl, buildGuildIconUrl, setupMobileSidebar } from './global.js';
import { initProfileView, loadProfileView, bindRenewHandler } from './sub-profile.js';
import { initPricingView, loadPricingView, getCartCount } from './sub-pricing.js';

const profileAvatar = document.getElementById('profileAvatar');
const profileName = document.getElementById('profileName');
const profileTag = document.getElementById('profileTag');
const guildsContainer = document.getElementById('guildsContainer');
const guildsCount = document.getElementById('guildsCount');
const sidebarNav = document.querySelector('.sidebar nav');
const navSystemButton = document.getElementById('navSystem');
const navTicketButton = document.getElementById('navTicket');
const navWebsiteButton = document.getElementById('navWebsite');
const navShowcaseButton = document.getElementById('navShowcase');
const navProfileButton = document.getElementById('navProfile');
const navPricingButton = document.getElementById('navPricing');
const systemView = document.getElementById('systemView');
const ticketView = document.getElementById('ticketView');
const websiteView = document.getElementById('websiteView');
const showcaseView = document.getElementById('showcaseView');
const profileView = document.getElementById('profileView');
const pricingView = document.getElementById('pricingView');
const ticketGuildsContainer = document.getElementById('ticketGuildsContainer');
const ticketGuildEmpty = document.getElementById('ticketGuildEmpty');
const ticketGuildLoading = document.getElementById('ticketGuildLoading');
const ticketGuildRefresh = document.getElementById('ticketGuildRefresh');
const websiteGuildsContainer = document.getElementById('websiteGuildsContainer');
const websiteGuildEmpty = document.getElementById('websiteGuildEmpty');
const websiteGuildLoading = document.getElementById('websiteGuildLoading');
const showcaseGuildsContainer = document.getElementById('showcaseGuildsContainer');
const showcaseGuildEmpty = document.getElementById('showcaseGuildEmpty');
const showcaseGuildLoading = document.getElementById('showcaseGuildLoading');

const mobileSidebarController = setupMobileSidebar({ sidebar: '#dashboardSidebar' });
const dashboardParams = new URLSearchParams(window.location.search);
const TICKET_REDIRECT_STORAGE_KEY = 'ticketRedirectGuild';
const TICKET_REDIRECT_TTL = 10 * 60 * 1000; // 10 minutes

const state = {
    guilds: [],
    guildsLoaded: false,
    ticketGuilds: [],
    ticketLoaded: false,
    websiteGuilds: [],
    websiteLoaded: false,
    showcaseGuilds: [],
    showcaseLoaded: false,
    profileLoaded: false,
    pricingLoaded: false,
    view: 'system'
};

function getPendingTicketRedirectGuild() {
    try {
        const raw = localStorage.getItem(TICKET_REDIRECT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.guildId) {
            localStorage.removeItem(TICKET_REDIRECT_STORAGE_KEY);
            return null;
        }
        if (parsed.timestamp && Date.now() - parsed.timestamp > TICKET_REDIRECT_TTL) {
            localStorage.removeItem(TICKET_REDIRECT_STORAGE_KEY);
            return null;
        }
        return String(parsed.guildId);
    } catch (error) {
        localStorage.removeItem(TICKET_REDIRECT_STORAGE_KEY);
        return null;
    }
}

function setPendingTicketRedirectGuild(guildId) {
    if (!guildId) return;
    const payload = {
        guildId: String(guildId),
        timestamp: Date.now()
    };
    try {
        localStorage.setItem(TICKET_REDIRECT_STORAGE_KEY, JSON.stringify(payload));
    } catch (error) {
        console.warn('[dashboard] Unable to persist ticket redirect state', error);
    }
}

function clearPendingTicketRedirectGuild() {
    try {
        localStorage.removeItem(TICKET_REDIRECT_STORAGE_KEY);
    } catch (error) {
        console.warn('[dashboard] Unable to clear ticket redirect state', error);
    }
}

const initialViewParam = dashboardParams.get('view');
const inviteReturnGuildId = dashboardParams.get('guildId') || dashboardParams.get('guild_id');
if (inviteReturnGuildId) {
    setPendingTicketRedirectGuild(inviteReturnGuildId);
}
const pendingTicketRedirectGuild = getPendingTicketRedirectGuild();
if (initialViewParam === 'tickets') {
    state.view = 'ticket';
} else if (initialViewParam === 'website') {
    state.view = 'website';
} else if (initialViewParam === 'showcase') {
    state.view = 'showcase';
} else if (initialViewParam === 'profile') {
    state.view = 'profile';
} else if (initialViewParam === 'pricing') {
    state.view = 'pricing';
}

sidebarNav?.addEventListener('click', () => {
    mobileSidebarController.close?.({ restoreFocus: false });
});

async function setView(targetView = 'system') {
    if (!targetView) return;
    state.view = targetView;
    systemView?.classList.toggle('hidden', targetView !== 'system');
    ticketView?.classList.toggle('hidden', targetView !== 'ticket');
    websiteView?.classList.toggle('hidden', targetView !== 'website');
    showcaseView?.classList.toggle('hidden', targetView !== 'showcase');
    profileView?.classList.toggle('hidden', targetView !== 'profile');
    pricingView?.classList.toggle('hidden', targetView !== 'pricing');
    navSystemButton?.classList.toggle('active', targetView === 'system');
    navTicketButton?.classList.toggle('active', targetView === 'ticket');
    navWebsiteButton?.classList.toggle('active', targetView === 'website');
    navShowcaseButton?.classList.toggle('active', targetView === 'showcase');
    navProfileButton?.classList.toggle('active', targetView === 'profile');
    navPricingButton?.classList.toggle('active', targetView === 'pricing');
    if (targetView === 'ticket') {
        await loadTicketGuilds();
    } else if (targetView === 'website') {
        await loadWebsiteGuilds();
    } else if (targetView === 'showcase') {
        await loadShowcaseGuilds();
    } else if (targetView === 'profile') {
        await loadProfileView();
    } else if (targetView === 'pricing') {
        await loadPricingView();
    }
}

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderGuilds() {
    if (!guildsContainer || !guildsCount) return;
    const guilds = state.guilds;
    guildsCount.textContent = `${guilds.length} guild${guilds.length === 1 ? '' : 's'}`;

    if (!guilds.length) {
        guildsContainer.innerHTML = '<div class="empty-state">No guilds with administrator access were found. Invite the bot to a server where you have Manage Server permissions.</div>';
        return;
    }

    guildsContainer.innerHTML = guilds.map((guild) => {
        const iconUrl = buildGuildIconUrl(guild.id, guild.icon);
        const actionLabel = guild.botInGuild ? 'Dashboard' : 'Invite Bot';
        const actionClass = guild.botInGuild ? '' : 'secondary';
        return `
            <article class="guild-card" data-guild-id="${guild.id}" data-bot="${guild.botInGuild}">
                <header>
                    <img src="${iconUrl}" alt="${escapeHtml(guild.name)} icon">
                    <div>
                        <h3 style="margin:0;">${escapeHtml(guild.name)}</h3>
                        <div style="color: var(--text-secondary); font-size: 0.9rem;">Prefix: <strong>${escapeHtml(guild.prefix || '-')}</strong></div>
                    </div>
                </header>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="info-tag">${guild.botInGuild ? 'Bot connected' : 'Bot not invited'}</span>
                    <button class="${actionClass}" data-action="${guild.botInGuild ? 'dashboard' : 'invite'}">${actionLabel}</button>
                </div>
            </article>
        `;
    }).join('');
}

function handleGuildClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const card = button.closest('.guild-card');
    if (!card) return;

    const guildId = card.getAttribute('data-guild-id');
    const action = button.getAttribute('data-action');

    if (action === 'invite') {
        window.location.href = `/invite/${guildId}`;
        return;
    }

    if (action === 'dashboard') {
        const url = new URL('/dashboard/guild', window.location.origin);
        url.searchParams.set('guildId', guildId);
        window.location.href = url.toString();
    }
}

guildsContainer?.addEventListener('click', handleGuildClick);

navTicketButton?.addEventListener('click', () => {
    setView('ticket');
});

navSystemButton?.addEventListener('click', () => {
    setView('system');
});

navWebsiteButton?.addEventListener('click', () => {
    setView('website');
});

navShowcaseButton?.addEventListener('click', () => {
    setView('showcase');
});

navProfileButton?.addEventListener('click', () => {
    setView('profile');
});

navPricingButton?.addEventListener('click', () => {
    setView('pricing');
});

function showTicketLoading(show) {
    ticketGuildLoading?.classList.toggle('hidden', !show);
}

function renderTicketGuilds() {
    if (!ticketGuildsContainer) return;
    const guilds = state.ticketGuilds;
    if (!guilds.length) {
        ticketGuildsContainer.classList.add('hidden');
        if (ticketGuildEmpty) {
            ticketGuildEmpty.textContent = 'No ticket-enabled guilds found for your account.';
            ticketGuildEmpty.classList.remove('hidden');
        }
        return;
    }
    const systemGuildMap = new Map(state.guilds.map((guild) => [String(guild.id), guild]));
    ticketGuildEmpty?.classList.add('hidden');
    ticketGuildsContainer.classList.remove('hidden');
    ticketGuildsContainer.innerHTML = guilds.map((guild) => {
        const systemGuild = systemGuildMap.get(String(guild.id));
        const resolvedBotFlag = systemGuild?.botInGuild ?? guild.botInGuild;
        const botStatusKnown = typeof resolvedBotFlag === 'boolean';
        const botConnected = botStatusKnown ? resolvedBotFlag : true;
        const statusLabel = escapeHtml(guild.status || 'Active');
        const planLabel = escapeHtml(guild.plan || 'Ticket plan');
        const missingBotBadge = botStatusKnown && !botConnected ? '<span class="info-tag danger">Bot missing</span>' : '';
        let actionButton = '<button type="button" class="secondary" data-action="invite">Invite bot</button>';
        if (!botStatusKnown || botConnected) {
            const actions = [];
            if (guild.canConfigureTickets !== false) {
                actions.push('<button type="button" class="secondary" data-action="open">Configure</button>');
            }
            if (guild.canManageDmTickets) {
                actions.push('<button type="button" data-action="dm-manage">Manage DM tickets</button>');
            }
            actionButton = actions.join('') || '<button type="button" data-action="open">Open</button>';
        }
        return `
        <article class="guild-card" data-ticket-guild="${guild.id}">
            <header>
                <img src="${buildGuildIconUrl(guild.id, guild.icon)}" alt="${escapeHtml(guild.name)} icon">
                <div>
                    <h3 style="margin:0;">${escapeHtml(guild.name)}</h3>
                    <div style="color: var(--text-secondary); font-size: 0.9rem;">
                        ${planLabel}
                    </div>
                </div>
            </header>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.65rem; flex-wrap:wrap;">
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap; align-items:center;">
                    <span class="info-tag">${statusLabel}</span>
                    ${missingBotBadge}
                </div>
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                    ${actionButton}
                </div>
            </div>
        </article>
    `;
    }).join('');
    maybeRedirectToTicketDashboard();
}

function redirectToTicketDashboard(guildId) {
    clearPendingTicketRedirectGuild();
    const targetGuildId = encodeURIComponent(guildId);
    window.location.href = `/dashboard/tickets/${targetGuildId}`;
}

function maybeRedirectToTicketDashboard() {
    const pendingGuildId = getPendingTicketRedirectGuild();
    if (!pendingGuildId) return;
    const ticketGuild = state.ticketGuilds.find((guild) => String(guild.id) === String(pendingGuildId));
    if (!ticketGuild) return;
    const systemGuild = state.guilds.find((guild) => String(guild.id) === String(pendingGuildId));
    const resolvedBotFlag = systemGuild?.botInGuild ?? ticketGuild?.botInGuild;
    if (typeof resolvedBotFlag === 'boolean') {
        if (!resolvedBotFlag) {
            return;
        }
    } else if (!state.guildsLoaded) {
        return;
    }
    redirectToTicketDashboard(pendingGuildId);
}

async function loadTicketGuilds({ force = false } = {}) {
    if (!ticketGuildsContainer) return;
    if (!force && state.ticketLoaded) {
        renderTicketGuilds();
        maybeRedirectToTicketDashboard();
        return;
    }
    showTicketLoading(true);
    ticketGuildsContainer.classList.add('hidden');
    ticketGuildEmpty?.classList.add('hidden');
    try {
        const data = await fetchJSON('/api/tickets/guilds', { loaderMessage: 'Loading ticket guilds...' });
        state.ticketGuilds = data?.guilds || [];
        state.ticketLoaded = true;
        renderTicketGuilds();
        maybeRedirectToTicketDashboard();
    } catch (error) {
        console.error('[dashboard] Failed to fetch ticket guilds', error);
        if (ticketGuildEmpty) {
            ticketGuildEmpty.textContent = error.message || 'Failed to load ticket guilds.';
            ticketGuildEmpty.classList.remove('hidden');
        }
    } finally {
        showTicketLoading(false);
    }
}

ticketGuildRefresh?.addEventListener('click', () => {
    state.ticketLoaded = false;
    loadTicketGuilds({ force: true });
});

ticketGuildsContainer?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const card = button.closest('[data-ticket-guild]');
    const guild = card?.getAttribute('data-ticket-guild');
    if (!guild) return;
    const action = button.getAttribute('data-action');
    if (action === 'open') {
        redirectToTicketDashboard(guild);
        return;
    }
    if (action === 'dm-manage') {
        window.location.href = `/dashboard/ticketmanagement/${encodeURIComponent(guild)}`;
        return;
    }
    if (action === 'invite') {
        setPendingTicketRedirectGuild(guild);
        window.location.href = `/invite/${encodeURIComponent(guild)}`;
    }
});

function showWebsiteLoading(show) {
    websiteGuildLoading?.classList.toggle('hidden', !show);
}

async function loadWebsiteGuilds({ force = false } = {}) {
    if (!websiteGuildsContainer) return;
    if (!force && state.websiteLoaded) {
        renderWebsiteGuilds();
        return;
    }
    showWebsiteLoading(true);
    websiteGuildsContainer.classList.add('hidden');
    websiteGuildEmpty?.classList.add('hidden');
    try {
        const data = await fetchJSON('/api/website/guilds', { loaderMessage: 'Loading website guilds...' });
        state.websiteGuilds = data?.guilds || [];
        state.websiteLoaded = true;
        renderWebsiteGuilds();
    } catch (error) {
        console.error('[dashboard] Failed to fetch website guilds', error);
        if (websiteGuildEmpty) {
            websiteGuildEmpty.textContent = error.message || 'Failed to load website guilds.';
            websiteGuildEmpty.classList.remove('hidden');
        }
    } finally {
        showWebsiteLoading(false);
    }
}

function renderWebsiteGuilds() {
    if (!websiteGuildsContainer) return;
    const guilds = state.websiteGuilds;
    if (!guilds.length) {
        websiteGuildsContainer.classList.add('hidden');
        if (websiteGuildEmpty) {
            websiteGuildEmpty.textContent = 'No website-enabled guilds found for your account.';
            websiteGuildEmpty.classList.remove('hidden');
        }
        return;
    }
    websiteGuildEmpty?.classList.add('hidden');
    websiteGuildsContainer.classList.remove('hidden');
    websiteGuildsContainer.innerHTML = guilds.map((guild) => {
        const published = guild.published ? '<span class="info-tag">Published</span>' : '<span class="info-tag" style="background:var(--bg-dark);color:var(--text-secondary)">Draft</span>';
        return `
        <article class="guild-card" data-website-guild="${guild.id}">
            <header>
                <img src="${buildGuildIconUrl(guild.id, guild.icon)}" alt="${escapeHtml(guild.name)} icon">
                <div>
                    <h3 style="margin:0;">${escapeHtml(guild.name)}</h3>
                    <div style="color: var(--text-secondary); font-size: 0.9rem;">Website Builder</div>
                </div>
            </header>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.65rem; flex-wrap:wrap;">
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap; align-items:center;">
                    ${published}
                </div>
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                    <button type="button" data-action="edit-website">Edit Website</button>
                </div>
            </div>
        </article>
    `;
    }).join('');
}

websiteGuildsContainer?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const card = button.closest('[data-website-guild]');
    const guildId = card?.getAttribute('data-website-guild');
    if (!guildId) return;
    const action = button.getAttribute('data-action');
    if (action === 'edit-website') {
        window.location.href = `/dashboard/website/${encodeURIComponent(guildId)}`;
    }
});

/* ── Showcase tab ── */

function showShowcaseLoading(show) {
    showcaseGuildLoading?.classList.toggle('hidden', !show);
}

async function loadShowcaseGuilds({ force = false } = {}) {
    if (!showcaseGuildsContainer) return;
    if (!force && state.showcaseLoaded) {
        renderShowcaseGuilds();
        return;
    }
    showShowcaseLoading(true);
    showcaseGuildsContainer.classList.add('hidden');
    showcaseGuildEmpty?.classList.add('hidden');
    try {
        const data = await fetchJSON('/api/showcase/guilds', { loaderMessage: 'Loading showcase guilds...' });
        state.showcaseGuilds = data?.guilds || [];
        state.showcaseLoaded = true;
        renderShowcaseGuilds();
    } catch (error) {
        console.error('[dashboard] Failed to fetch showcase guilds', error);
        if (showcaseGuildEmpty) {
            showcaseGuildEmpty.textContent = error.message || 'Failed to load showcase guilds.';
            showcaseGuildEmpty.classList.remove('hidden');
        }
    } finally {
        showShowcaseLoading(false);
    }
}

function renderShowcaseGuilds() {
    if (!showcaseGuildsContainer) return;
    const guilds = state.showcaseGuilds;
    if (!guilds.length) {
        showcaseGuildsContainer.classList.add('hidden');
        if (showcaseGuildEmpty) {
            showcaseGuildEmpty.textContent = 'No showcase-enabled guilds found for your account.';
            showcaseGuildEmpty.classList.remove('hidden');
        }
        return;
    }
    showcaseGuildEmpty?.classList.add('hidden');
    showcaseGuildsContainer.classList.remove('hidden');
    showcaseGuildsContainer.innerHTML = guilds.map((guild) => {
        const botTag = guild.botInGuild
            ? '<span class="info-tag">Active</span>'
            : '<span class="info-tag" style="background:var(--bg-dark);color:var(--text-secondary)">Bot Not Invited</span>';
        const publicTag = guild.accessMode === 'all'
            ? '<span class="info-tag" style="background:#0e7490;color:#fff">Public</span>'
            : '';
        const openBtn = guild.botInGuild
            ? '<button type="button" data-action="open-showcase">Open Showcase</button>'
            : '<button type="button" disabled style="opacity:0.4;cursor:not-allowed;">Open Showcase</button>';
        return `
        <article class="guild-card" data-showcase-guild="${guild.id}">
            <header>
                <img src="${buildGuildIconUrl(guild.id, guild.icon)}" alt="${escapeHtml(guild.name)} icon">
                <div>
                    <h3 style="margin:0;">${escapeHtml(guild.name)}</h3>
                    <div style="color: var(--text-secondary); font-size: 0.9rem;">Showcase Panel</div>
                </div>
            </header>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.65rem; flex-wrap:wrap;">
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap; align-items:center;">
                    ${botTag}${publicTag}
                </div>
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                    
                    ${openBtn}
                </div>
            </div>
        </article>
    `;
    }).join('');
}

showcaseGuildsContainer?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const card = button.closest('[data-showcase-guild]');
    const guildId = card?.getAttribute('data-showcase-guild');
    if (!guildId) return;
    const action = button.getAttribute('data-action');
    if (action === 'open-showcase') {
        window.location.href = `/showcase/${encodeURIComponent(guildId)}`;
    } 
});

function updateProfile(user) {
    if (!user) return;
    if (profileAvatar) {
        profileAvatar.src = buildAvatarUrl(user.id, user.avatar);
    }
    if (profileName) {
        profileName.textContent = user.globalName || user.username;
    }
    if (profileTag) {
        const discriminator = user.discriminator === '0' ? `@${user.username}` : `${user.username}#${user.discriminator}`;
        profileTag.textContent = discriminator;
    }
}

async function loadDashboard() {
    try {
        const data = await fetchJSON('/api/guilds', { loaderMessage: 'Fetching guilds...' });
        state.guilds = data?.guilds || [];
        state.guildsLoaded = true;
        renderGuilds();
        if (state.ticketGuilds.length) {
            renderTicketGuilds();
        }
        if (state.websiteGuilds.length) {
            renderWebsiteGuilds();
        }
        if (state.showcaseGuilds.length) {
            renderShowcaseGuilds();
        }
    } catch (error) {
        console.error('[dashboard] Failed to fetch guilds', error);
        if (guildsContainer) {
            guildsContainer.innerHTML = `<div class="empty-state">${escapeHtml(error.message || 'Failed to load data.')}</div>`;
        }
    }
}

(async () => {
    const { user } = await bootstrapGlobal({ route: 'dashboard', requireAuth: true });
    updateProfile(user);

    // Initialize subscription modules
    initProfileView({
        subsContainer: document.getElementById('subsContainer'),
        subsCount: document.getElementById('subsCount'),
        profileLoading: document.getElementById('profileLoading'),
        profileEmpty: document.getElementById('profileEmpty')
    });
    bindRenewHandler(document.getElementById('subsContainer'));
    document.getElementById('refreshSubscriptions')?.addEventListener('click', () => loadProfileView({ force: true }));

    initPricingView({
        productsContainer: document.getElementById('productsContainer'),
        cartOverlay: document.getElementById('cartOverlay'),
        cartItems: document.getElementById('cartItems'),
        cartTotal: document.getElementById('cartTotal'),
        cartBadge: document.getElementById('cartBadge'),
        cartToggle: document.getElementById('cartToggle'),
        cartClose: document.getElementById('cartClose'),
        checkoutBtn: document.getElementById('checkoutBtn')
    });

    await loadDashboard();
    await setView(state.view);

    // Check a PayPal invoice status when a dashboard URL includes an order ID.
    const orderIdParam = dashboardParams.get('orderId');
    if (orderIdParam) {
        try {
            // Confirm the live PayPal invoice status in addition to webhook processing.
            const orderData = await fetchJSON(`/api/subscriptions/order/${encodeURIComponent(orderIdParam)}/sync`, { skipLoader: true });
            if (orderData?.order) {
                const status = orderData.order.status;
                if (status === 'completed' || status === 'paid') {
                    showPaymentNotification('success', 'Payment successful! Your bots are being set up.');
                    setView('profile');
                } else if (status === 'cancelled' || status === 'expired') {
                    showPaymentNotification('cancelled', 'Payment was cancelled. You have not been charged.');
                } else if (status === 'failed') {
                    showPaymentNotification('error', 'Payment failed. Please try again.');
                } else {
                    showPaymentNotification('info', 'Payment is being processed. Check back shortly.');
                    setView('profile');
                }
            }
        } catch { /* ignore */ }
    }

    const paramsToClear = ['view', 'guildId', 'guild_id', 'permissions', 'code', 'scope', 'orderId'];
    let modified = false;
    paramsToClear.forEach((key) => {
        if (dashboardParams.has(key)) {
            dashboardParams.delete(key);
            modified = true;
        }
    });
    if (modified) {
        const remainder = dashboardParams.toString();
        const nextUrl = remainder ? `/dashboard?${remainder}` : '/dashboard';
        window.history.replaceState(null, '', nextUrl);
    }
})();

/* ── Payment return notification ── */
function showPaymentNotification(type, message) {
    const existing = document.querySelector('.payment-notification');
    if (existing) existing.remove();

    const colors = {
        success:   { bg: 'rgba(67, 209, 125, 0.15)',  border: '#43d17d', text: '#43d17d' },
        error:     { bg: 'rgba(239, 68, 68, 0.15)',   border: '#ef4444', text: '#ef4444' },
        cancelled: { bg: 'rgba(251, 146, 60, 0.15)',  border: '#fb923c', text: '#fb923c' },
        info:      { bg: 'rgba(76, 139, 253, 0.15)',  border: '#4c8bfd', text: '#4c8bfd' }
    };
    const c = colors[type] || colors.info;

    const el = document.createElement('div');
    el.className = 'payment-notification';
    el.style.cssText = `
        position:fixed; top:60px; right:20px; z-index:9999;
        background:${c.bg}; border:1px solid ${c.border}; color:${c.text};
        padding:1rem 1.5rem; border-radius:14px; font-weight:600;
        box-shadow:0 8px 32px rgba(0,0,0,0.3); max-width:400px;
        animation: slideInRight 0.3s ease;
    `;
    el.textContent = message;
    document.body.appendChild(el);

    setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.3s ease';
        setTimeout(() => el.remove(), 300);
    }, 6000);
}
