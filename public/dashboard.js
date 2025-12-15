import { bootstrapGlobal, fetchJSON, buildAvatarUrl, buildGuildIconUrl, setupMobileSidebar } from './global.js';

const profileAvatar = document.getElementById('profileAvatar');
const profileName = document.getElementById('profileName');
const profileTag = document.getElementById('profileTag');
const guildsContainer = document.getElementById('guildsContainer');
const guildsCount = document.getElementById('guildsCount');
const sidebarNav = document.querySelector('.sidebar nav');
const navSystemButton = document.getElementById('navSystem');
const navTicketButton = document.getElementById('navTicket');
const systemView = document.getElementById('systemView');
const ticketView = document.getElementById('ticketView');
const ticketGuildsContainer = document.getElementById('ticketGuildsContainer');
const ticketGuildEmpty = document.getElementById('ticketGuildEmpty');
const ticketGuildLoading = document.getElementById('ticketGuildLoading');
const ticketGuildRefresh = document.getElementById('ticketGuildRefresh');

const mobileSidebarController = setupMobileSidebar({ sidebar: '#dashboardSidebar' });
const dashboardParams = new URLSearchParams(window.location.search);
const TICKET_REDIRECT_STORAGE_KEY = 'ticketRedirectGuild';
const TICKET_REDIRECT_TTL = 10 * 60 * 1000; // 10 minutes

const state = {
    guilds: [],
    guildsLoaded: false,
    ticketGuilds: [],
    ticketLoaded: false,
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
}

sidebarNav?.addEventListener('click', () => {
    mobileSidebarController.close?.({ restoreFocus: false });
});

async function setView(targetView = 'system') {
    if (!targetView) return;
    state.view = targetView;
    const showSystem = targetView === 'system';
    systemView?.classList.toggle('hidden', !showSystem);
    ticketView?.classList.toggle('hidden', showSystem);
    navSystemButton?.classList.toggle('active', showSystem);
    navTicketButton?.classList.toggle('active', !showSystem);
    if (!showSystem) {
        await loadTicketGuilds();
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
        const actionButton = botStatusKnown && !botConnected
            ? '<button type="button" class="secondary" data-action="invite">Invite bot</button>'
            : '<button type="button" data-action="open">Open</button>';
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
    if (action === 'invite') {
        setPendingTicketRedirectGuild(guild);
        window.location.href = `/invite/${encodeURIComponent(guild)}`;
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
    await loadDashboard();
    await setView(state.view);
    const paramsToClear = ['view', 'guildId', 'guild_id', 'permissions', 'code', 'scope'];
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
