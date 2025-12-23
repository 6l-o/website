import { bootstrapGlobal, fetchJSON, buildGuildIconUrl, setupMobileSidebar } from './global.js';

const params = new URLSearchParams(window.location.search);
let guildId = params.get('guildId');

if (!guildId) {
    const pathMatch = window.location.pathname.match(/\/dashboard\/tickets\/(.+)$/);
    if (pathMatch && pathMatch[1]) {
        guildId = decodeURIComponent(pathMatch[1]);
    }
}

if (guildId && params.has('guildId')) {
    const basePath = window.location.pathname.replace(/\/+$/, '');
    let cleanPath = basePath;

    if (basePath.endsWith('/tickets')) {
        cleanPath = `${basePath}/${encodeURIComponent(guildId)}`;
    } else if (!basePath.includes('/dashboard/tickets/')) {
        cleanPath = `/dashboard/tickets/${encodeURIComponent(guildId)}`;
    }

    if (cleanPath !== window.location.pathname) {
        window.history.replaceState(null, '', cleanPath);
    }
}
 
const ticketSidebar = document.getElementById('ticketSidebar');
const ticketBack = document.getElementById('ticketBack');
const guildAvatar = document.getElementById('ticketGuildAvatar');
const guildName = document.getElementById('ticketGuildName');
const rangeDropdown = document.getElementById('ticketRangeDropdown');
const ticketTotals = {
    total: document.querySelector('[data-ticket-total]'),
    open: document.querySelector('[data-ticket-open]'),
    closed: document.querySelector('[data-ticket-closed]')
};
const ticketTableElements = {
    panel: document.getElementById('ticketTablePanel'),
    body: document.getElementById('ticketTableBody'),
    status: document.getElementById('ticketTableStatus'),
    menuCollection: document.getElementById('ticketTableMenuCollection'),
    menuOption: document.getElementById('ticketTableMenuOption'),
    buttonCollection: document.getElementById('ticketTableButtonCollection'),
    buttonOption: document.getElementById('ticketTableButtonOption'),
    search: document.getElementById('ticketTableSearch'),
    range: document.getElementById('ticketTableRange'),
    exportButton: document.getElementById('ticketTableExport'),
    prevButton: document.getElementById('ticketTablePrev'),
    nextButton: document.getElementById('ticketTableNext'),
    pageInfo: document.getElementById('ticketTablePageInfo')
};

const menuInsightsElements = {
    panel: document.getElementById('menuInsightsPanel'),
    meta: document.getElementById('menuInsightsMeta'),
    openChip: document.getElementById('menuInsightsOpenChip'),
    averageChip: document.getElementById('menuInsightsAverageChip'),
    body: document.getElementById('menuInsightsBody')
};
const ticketMenuBreakdown = document.getElementById('ticketMenuBreakdown');
const timelineChartTargets = {
    timeline: {
        canvas: document.getElementById('ticketTimelineCanvas'),
        empty: document.getElementById('ticketTimelineEmpty'),
        instance: null
    },
    preview: {
        canvas: document.getElementById('ticketGraphPreviewCanvas'),
        empty: document.getElementById('ticketGraphPreviewEmpty'),
        instance: null
    }
};
const chartColorTokens = {
    text: '#b1b8c7',
    grid: 'rgba(255, 255, 255, 0.08)'
};
const ticketPanels = Array.from(document.querySelectorAll('[data-ticket-panel-content]'));
const ticketNavButtons = Array.from(document.querySelectorAll('[data-ticket-panel]'));
const ticketSettingsForm = document.getElementById('ticketSettingsForm');
const ticketSettingsStatus = document.getElementById('ticketSettingsStatus');
const ticketOwnersInput = document.getElementById('ticketOwnerIds');
const ticketOwnerSave = document.getElementById('ticketOwnerSave');
const ticketOwnerGuardToggle = document.getElementById('ticketOwnerGuardToggle');
const ticketOwnerGuardStatus = document.getElementById('ticketOwnerGuardStatus');
const ticketOwnerGuardWarning = document.querySelector('[data-owner-guard-warning]');
const menuList = document.getElementById('ticketMenuList');
const menuForm = document.getElementById('ticketMenuForm');
const menuOptionAdd = document.getElementById('ticketMenuOptionAdd');
const menuOptionsContainer = document.getElementById('ticketMenuOptions');
const menuAddButton = document.getElementById('ticketMenuAdd');
const menuDeleteButton = document.getElementById('ticketMenuDelete');
const menuEditorTitle = document.getElementById('ticketMenuEditorTitle');
const menuEditorSubtitle = document.getElementById('ticketMenuEditorSubtitle');
const menuPreviewCard = document.getElementById('ticketMenuPreview');
const menuPreviewAvatar = document.getElementById('ticketMenuPreviewAvatar');
const menuPreviewGuildName = document.getElementById('ticketMenuPreviewGuildName');
const menuPreviewMessage = document.getElementById('ticketMenuPreviewMessage');
const menuPreviewImage = document.getElementById('ticketMenuPreviewImage');
const menuPreviewCollectionSelect = document.getElementById('ticketMenuPreviewCollection');
const menuPreviewCollectionDiscordSelectHost = document.getElementById('ticketMenuPreviewCollectionDiscordSelect');
const menuPreviewOptionSelect = document.getElementById('ticketMenuPreviewOption');
const menuPreviewDiscordSelectHost = document.getElementById('ticketMenuPreviewDiscordSelect');
const menuPreviewReply = document.getElementById('ticketMenuPreviewReply');
const menuPreviewReplyText = document.getElementById('ticketMenuPreviewReplyText');
const menuPreviewCollectionEmoji = document.getElementById('ticketMenuPreviewCollectionEmoji');
const menuPreviewOptionList = document.getElementById('ticketMenuPreviewOptionList');
const menuCollectionEmojiHost = document.getElementById('ticketMenuCollectionEmoji');
let menuCollectionEmojiControl = null;
const buttonList = document.getElementById('ticketButtonList');
const buttonForm = document.getElementById('ticketButtonForm');
const buttonOptionAdd = document.getElementById('ticketButtonOptionAdd');
const buttonOptionsContainer = document.getElementById('ticketButtonOptions');
const buttonAddButton = document.getElementById('ticketButtonAdd');
const buttonDeleteButton = document.getElementById('ticketButtonDelete');
const buttonEditorTitle = document.getElementById('ticketButtonEditorTitle');
const buttonEditorSubtitle = document.getElementById('ticketButtonEditorSubtitle');
const buttonPreviewCard = document.getElementById('ticketButtonPreview');
const buttonPreviewAvatar = document.getElementById('ticketButtonPreviewAvatar');
const buttonPreviewGuildName = document.getElementById('ticketButtonPreviewGuildName');
const buttonPreviewMessage = document.getElementById('ticketButtonPreviewMessage');
const buttonPreviewImage = document.getElementById('ticketButtonPreviewImage');
const buttonPreviewCollectionSelect = document.getElementById('ticketButtonPreviewCollection');
const buttonPreviewActions = document.getElementById('ticketButtonPreviewActions');
const buttonPreviewReply = document.getElementById('ticketButtonPreviewReply');
const buttonPreviewReplyText = document.getElementById('ticketButtonPreviewReplyText');
const buttonPreviewInferior = document.getElementById('ticketButtonPreviewInferior');
const buttonFormToggleStatus = document.querySelector('[data-button-form-toggle-status]');
const menuChangeBar = document.querySelector('[data-menu-change-bar]');
const menuChangeSave = document.querySelector('[data-menu-change-save]');
const menuChangeCancel = document.querySelector('[data-menu-change-cancel]');
const buttonChangeBar = document.querySelector('[data-button-change-bar]');
const buttonChangeSave = document.querySelector('[data-button-change-save]');
const buttonChangeCancel = document.querySelector('[data-button-change-cancel]');
const settingsChangeBar = document.querySelector('[data-settings-change-bar]');
const settingsChangeSave = document.querySelector('[data-settings-change-save]');
const settingsChangeCancel = document.querySelector('[data-settings-change-cancel]');
const ownersChangeBar = document.querySelector('[data-owners-change-bar]');
const ownersChangeCancel = document.querySelector('[data-owners-change-cancel]');
const menuSendButton = document.getElementById('ticketMenuSend');
const buttonSendButton = document.getElementById('ticketButtonSend');
const ticketGuildSelectView = document.getElementById('ticketGuildSelectView');
const ticketGuildList = document.getElementById('ticketGuildList');
const ticketGuildEmpty = document.getElementById('ticketGuildEmpty');
const ticketGuildLoading = document.getElementById('ticketGuildLoading');
const ticketGuildSearch = document.getElementById('ticketGuildSearch');
const ticketGuildCount = document.getElementById('ticketGuildCount');
const ticketRefreshGuilds = document.getElementById('ticketRefreshGuilds');
const ticketDetailView = document.getElementById('ticketDetailView');
const ticketAdminStatsPanel = document.getElementById('ticketAdminStatsPanel');
const ticketAdminTableBody = document.getElementById('ticketAdminStatsBody');
const ticketAdminStatsRange = document.getElementById('ticketAdminStatsRange');
const ticketAdminStatsHint = document.getElementById('ticketAdminStatsHint');
const ticketAdminStatsSearch = document.getElementById('ticketAdminStatsSearch');
const ticketAdminStatsFilter = document.getElementById('ticketAdminStatsFilter');
const ticketAdminStatsRangeSelect = document.getElementById('ticketAdminStatsRangeSelect');
const ticketAdminStatsExport = document.getElementById('ticketAdminStatsExport');
const ticketAdminTablePageInfo = document.getElementById('ticketAdminTablePageInfo');
const ticketAdminTablePrev = document.getElementById('ticketAdminTablePrev');
const ticketAdminTableNext = document.getElementById('ticketAdminTableNext');
const ticketAdminDetailsPanel = document.getElementById('ticketAdminDetailsPanel');
const ticketAdminDetailsBody = document.getElementById('ticketAdminDetailsBody');
const ticketAdminDetailsEmpty = document.getElementById('ticketAdminDetailsEmpty');
const ticketAdminDetailsAvatar = document.getElementById('ticketAdminDetailsAvatar');
const ticketAdminDetailsName = document.getElementById('ticketAdminDetailsName');
const ticketAdminDetailsMeta = document.getElementById('ticketAdminDetailsMeta');
const ticketAdminDetailsTickets = document.getElementById('ticketAdminDetailsTickets');
const ticketAdminDetailsAvgRating = document.getElementById('ticketAdminDetailsAvgRating');
const ticketAdminDetailsRatingSamples = document.getElementById('ticketAdminDetailsRatingSamples');
const ticketAdminDetailsAvgResponse = document.getElementById('ticketAdminDetailsAvgResponse');
const ticketAdminDetailsResponseSamples = document.getElementById('ticketAdminDetailsResponseSamples');
const ticketAdminDetailsLatestRating = document.getElementById('ticketAdminDetailsLatestRating');
const ticketAdminDetailsFeedback = document.getElementById('ticketAdminDetailsFeedback');
const ticketAdminDetailsFeedbackMeta = document.getElementById('ticketAdminDetailsFeedbackMeta');
const ticketAdminDetailsCollections = document.getElementById('ticketAdminDetailsCollections');
const ticketAdminDetailsCollectionsList = document.getElementById('ticketAdminDetailsCollectionsList');
const ticketAdminFeedbackBody = document.getElementById('ticketAdminFeedbackBody');
const ticketAdminFeedbackPrev = document.getElementById('ticketAdminFeedbackPrev');
const ticketAdminFeedbackNext = document.getElementById('ticketAdminFeedbackNext');
const ticketAdminFeedbackPageInfo = document.getElementById('ticketAdminFeedbackPageInfo');
const analyticsViewButtons = Array.from(document.querySelectorAll('[data-analytics-view]'));
const analyticsViewPanes = Array.from(document.querySelectorAll('[data-analytics-view-pane]'));
const nowIsoLocal = () => {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    const local = new Date(now.getTime() - tzOffset);
    return local.toISOString().slice(0, 16);
};
 
const ADMIN_TABLE_PAGE_LIMIT = 15;
const ADMIN_FEEDBACK_PAGE_LIMIT = 10;
const BUTTON_STYLE_CHOICES = ['Primary', 'Secondary', 'Success', 'Danger'];
const BUTTON_STYLE_CLASS_MAP = {
    Primary: 'discord-button--primary',
    Secondary: 'discord-button--secondary',
    Success: 'discord-button--success',
    Danger: 'discord-button--danger'
};
const BUTTON_COLLECTION_LIMIT = 15;
const BUTTON_OPTION_LIMIT = 10;
const MENU_COLLECTION_LIMIT = 25;
const MENU_OPTION_LIMIT = 25;
const TICKET_EMBED_FIELD_LIMIT = 25;
const TICKET_EMBED_COLOR_FALLBACK = '#2f3136';
const TICKET_EMBED_MEDIA_UPLOAD_ENDPOINT = 'https://api.imgbb.com/1/upload?key=b8b09a571e9f0181a07ec8759a45ff51';
const TICKET_EMBED_MEDIA_MAX_SIZE = 8 * 1024 * 1024; // 8 MB
const TICKET_EMBED_MEDIA_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];

function createAdminFeedbackState(overrides = {}) {
    return {
        adminId: null,
        entries: [],
        page: 1,
        pages: 1,
        total: 0,
        limit: ADMIN_FEEDBACK_PAGE_LIMIT,
        loading: false,
        error: null,
        ...overrides
    };
}

function resetAdminFeedbackState(overrides = {}) {
    const limit = state?.adminFeedback?.limit || ADMIN_FEEDBACK_PAGE_LIMIT;
    state.adminFeedback = createAdminFeedbackState({ limit, ...overrides });
}

const timeframeIndicators = {
    last24h: {
        open: document.querySelector('[data-timeframe-open="24h"]'),
        closed: document.querySelector('[data-timeframe-closed="24h"]')
    },
    last7d: {
        open: document.querySelector('[data-timeframe-open="7d"]'),
        closed: document.querySelector('[data-timeframe-closed="7d"]')
    },
    last30d: {
        open: document.querySelector('[data-timeframe-open="30d"]'),
        closed: document.querySelector('[data-timeframe-closed="30d"]')
    }
};

const mobileSidebarController = setupMobileSidebar({ sidebar: '#ticketSidebar' });

ticketNavButtons.forEach((button) => {
    button.addEventListener('click', () => mobileSidebarController.close?.({ restoreFocus: false }));
});

ticketBack?.addEventListener('click', () => {
    window.location.href = '/dashboard?view=tickets';
});

const state = {
    guildId: guildId || null,
    guild: null,
    range: 'month',
    overview: null,
    analytics: null,
    analyticsCustomRange: null,
    menuInsights: null,
    adminStats: null,
    selectedAdminId: null,
    menuCollections: [],
    selectedCollectionId: null,
    buttonCollections: [],
    selectedButtonCollectionId: null,
    owners: [],
    ticketGuilds: [],
    view: guildId ? 'detail' : 'select',
    ownerGuardEnabled: false,
    canEditTickets: true,
    canToggleOwnerGuard: false,
    canViewOwnerPanel: false,
    canManageOwnerPanel: false,
    analyticsView: 'activity',
    adminFilters: {
        page: 1,
        pages: 1,
        limit: ADMIN_TABLE_PAGE_LIMIT,
        search: '',
        interactionType: '',
        collectionId: null,
        optionId: null,
        sourceValue: '',
        rangeKey: 'month',
        start: '',
        end: ''
    },
    adminFeedback: createAdminFeedbackState(),
    adminRangeDialog: null,
    resources: {
        channels: [],
        categories: [],
        roles: [],
        emojis: []
    },
    resourcesLoaded: false,
    guildSearch: '',
    table: {
        tickets: [],
        page: 1,
        pages: 1,
        total: 0,
        limit: 15,
        status: '',
        search: '',
        menuCollectionId: null,
        menuOptionId: null,
        buttonCollectionId: null,
        buttonOptionId: null,
        range: ticketTableElements.range?.value || 'week',
        start: null,
        end: null
    }
};

syncOwnerGuardUI();

if (menuCollectionEmojiHost) {
    menuCollectionEmojiHost.innerHTML = buildMenuEmojiPickerMarkup('', { name: 'emoji', dataset: 'collection' });
    menuCollectionEmojiControl = menuCollectionEmojiHost.querySelector('[data-menu-emoji]');
}

setDashboardMode(state.view);
syncAdminSourceFilterOptions({ suppressReload: true });
if (ticketAdminStatsRangeSelect) {
    ticketAdminStatsRangeSelect.value = state.adminFilters.rangeKey;
}
const ticketSelectorControllers = new Map();
let menuPreviewOptionLookup = new Map();
let menuPreviewCollectionDiscordSelectElement = null;
let menuPreviewCollectionDiscordSelectHandlersBound = false;
let menuPreviewDiscordSelectElement = null;
let menuPreviewDiscordSelectHandlersBound = false;
let buttonPreviewOptionLookup = new Map();
let buttonPreviewActiveOptionId = '';
let menuFormBaseline = '';
let menuFormDirty = false;
let buttonFormBaseline = '';
let buttonFormDirty = false;
let ticketSettingsFormBaseline = '';
let ticketSettingsFormDirty = false;
let ticketOwnersBaselineValue = '';
let ticketOwnersBaselineNormalized = '';
let ticketOwnersDirty = false;
let menuInsightsRequestId = 0;
let sendModalEl = null;
let sendModalDialog = null;
let sendModalStatus = null;
let sendModalMessageInput = null;
let sendModalImageInput = null;
let sendModalMode = 'menu';
let sendModalDisplayRow = null;
let sendModalSending = false;
let sendModalHeading = null;
let sendModalDescription = null;
let sendModalCollectionSection = null;
let sendModalButtonSection = null;
let sendModalImageRow = null;
let sendModalSubmitButton = null;
let sendModalChannelLabel = null;
let sendModalCollectionLabel = null;
let sendModalEmbedSummary = null;
let sendModalImageHint = null;
let sendModalImageUploadInput = null;
let sendModalEmbedState = createEmptyTicketEmbed();
let sendModalDisplayType = 'embed';

const TICKET_SYSTEM_LABELS = {
    default: 'Default ticket flow',
    accept_ticket: 'Accept flow (approval)',
    claim_ticket: 'Claim flow (staff claim)'
};

const TICKET_SYSTEM_SELECTOR_OPTIONS = [
    {
        value: 'default',
        label: 'Default ticket flow',
        description: 'Opens a private channel instantly so support can reply right away.'
    },
    {
        value: 'accept_ticket',
        label: 'Accept flow (approval)',
        description: 'Tickets queue until staff accept or decline the request.'
    },
    {
        value: 'claim_ticket',
        label: 'Claim flow (staff claim)',
        description: 'Members wait until a staff member claims ownership before chatting.'
    }
];

initTicketSelectors();
initTicketTableEvents();

if (rangeDropdown) {
    rangeDropdown.value = state.range;
}

function resetToGuildSelector(message) {
    guildId = null;
    state.guildId = null;
    state.guild = null;
    state.adminStats = null;
    state.selectedAdminId = null;
    updateOwnerGuardStateFromOverview(null);
    setDashboardMode('select');
    updateGuildHeader(null);
    if (ticketGuildEmpty && message) {
        ticketGuildEmpty.textContent = message;
        ticketGuildEmpty.classList.remove('hidden');
    }
    if (ticketGuildList) {
        ticketGuildList.innerHTML = '';
    }
    if (ticketGuildCount) {
        ticketGuildCount.textContent = '0 guilds';
    }
    resetTicketTable('Select a guild to view tickets.');
    renderAdminStats();
    renderAdminDetails(null);
    const targetPath = '/dashboard?view=tickets';
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (currentPath !== targetPath) {
        window.location.href = targetPath;
    }
}

async function handleTicketDetailLoadError(error, message) {
    console.error('[ticket-dashboard] Failed to load ticket data', error);
    resetToGuildSelector(message || error?.message || 'Unable to load ticket dashboard for that server. Please choose another guild.');
    await loadTicketGuilds();
}

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeCssSelector(value) {
    if (typeof value !== 'string') return '';
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return CSS.escape(value);
    }
    return value.replace(/([\s!"#$%&'()*+,./:;<=>?@[\]^`{|}~])/g, '\\$1');
}

function parseIdList(value = '') {
    return value
        .split(/[\s,]+/)
        .map((entry) => entry.trim())
        .filter(Boolean);
}


function generateRandomNumericId(length = 16) {
    const digits = [];
    const cryptoObj = window.crypto || window.msCrypto;
    if (cryptoObj?.getRandomValues) {
        const buffer = new Uint32Array(length);
        cryptoObj.getRandomValues(buffer);
        for (let i = 0; i < length; i += 1) {
            digits.push(String(buffer[i] % 10));
        }
    } else {
        for (let i = 0; i < length; i += 1) {
            digits.push(String(Math.floor(Math.random() * 10)));
        }
    }
    if (digits[0] === '0') {
        digits[0] = String(((Number(digits[0]) || 0) + 1) % 10);
    }
    return digits.join('');
}

function joinIdList(list = []) {
    if (!Array.isArray(list) || !list.length) return '';
    return list.join(', ');
}

function isOwnerGuardEnabled() {
    return Boolean(state.ownerGuardEnabled);
}

function isOwnerGuardLocked() {
    return !state.canManageOwnerPanel;
}

function clearOwnerGuardWarning() {
    if (!ticketOwnerGuardWarning) return;
    ticketOwnerGuardWarning.textContent = '';
    ticketOwnerGuardWarning.classList.add('hidden');
}

function showOwnerGuardWarning(message = 'Owner guard is enabled. Only the server owner or subscription owner can make changes.') {
    const warningText = message || 'Owner guard is enabled. Only the server owner or subscription owner can make changes.';
    if (!ticketOwnerGuardWarning || !state.canViewOwnerPanel) {
        window.alert(warningText);
        return;
    }
    ticketOwnerGuardWarning.textContent = warningText;
    ticketOwnerGuardWarning.classList.remove('hidden');
}

function showOwnerPanelRestrictedMessage(message = '403 · Only the server owner or subscription owner can access the Ticket Owners panel.') {
    showOwnerGuardWarning(message);
}

function syncOwnerGuardUI() {
    const guardEnabled = isOwnerGuardEnabled();
    const canViewOwners = Boolean(state.canViewOwnerPanel);
    const canManageOwners = Boolean(state.canManageOwnerPanel);
    const locked = !canManageOwners;
    const ownerPanel = document.getElementById('ticket-owners');
    const ownerTab = document.querySelector('[data-ticket-panel="owners"]');
    if (!canViewOwners) {
        ownerPanel?.classList.add('hidden');
        ownerTab?.setAttribute('hidden', 'hidden');
    } else {
        ownerTab?.removeAttribute('hidden');
    }
    if (ticketOwnerGuardToggle) {
        ticketOwnerGuardToggle.checked = guardEnabled;
        ticketOwnerGuardToggle.disabled = !state.canToggleOwnerGuard;
    }
    if (ticketOwnerGuardStatus) {
        ticketOwnerGuardStatus.textContent = guardEnabled ? 'Owner guard enabled' : 'Owner guard disabled';
        ticketOwnerGuardStatus.classList.toggle('is-enabled', guardEnabled);
    }
    if (locked && canViewOwners) {
        if (ticketOwnerGuardWarning && !ticketOwnerGuardWarning.textContent) {
            showOwnerGuardWarning();
        }
    } else {
        clearOwnerGuardWarning();
    }
    if (ticketOwnersInput) {
        const readOnly = locked;
        ticketOwnersInput.readOnly = readOnly;
        ticketOwnersInput.classList.toggle('is-readonly', readOnly);
    }
}

function requireTicketEditPermission(actionLabel = 'perform this action') {
    if (!isOwnerGuardEnabled()) {
        return true;
    }
    if (state.canEditTickets) {
        return true;
    }
    showOwnerGuardWarning(`Owner guard is enabled. Only the server owner or subscription owner can ${actionLabel}.`);
    return false;
}

function requireOwnerPanelPermission(actionLabel = 'manage ticket owners') {
    if (state.canManageOwnerPanel) {
        return true;
    }
    showOwnerPanelRestrictedMessage(`Only the server owner or subscription owner can ${actionLabel}.`);
    return false;
}

function updateOwnerGuardStateFromOverview(overview) {
    if (!overview) {
        state.ownerGuardEnabled = false;
        state.canEditTickets = true;
        state.canToggleOwnerGuard = false;
        state.canViewOwnerPanel = false;
        state.canManageOwnerPanel = false;
        syncOwnerGuardUI();
        return;
    }
    state.ownerGuardEnabled = Boolean(overview?.settings?.owner_guard);
    const permissions = overview?.permissions || {};
    state.canEditTickets = permissions.canEditTickets !== false;
    state.canToggleOwnerGuard = permissions.canToggleOwnerGuard === true;
    state.canViewOwnerPanel = permissions.canViewOwnerPanel === true;
    state.canManageOwnerPanel = permissions.canManageOwnerPanel === true;
    syncOwnerGuardUI();
}

function applyOwnerGuardFromSettings(settings) {
    if (!settings) return;
    state.ownerGuardEnabled = Boolean(settings.owner_guard);
    if (state.overview && state.overview.settings) {
        state.overview.settings.owner_guard = state.ownerGuardEnabled;
    }
    syncOwnerGuardUI();
}

function setActivePanel(panel) {
    if (state.view !== 'detail') return;
    if (panel === 'owners' && !state.canViewOwnerPanel) {
        showOwnerPanelRestrictedMessage();
        return;
    }
    ticketNavButtons.forEach((button) => {
        button.classList.toggle('active', button.dataset.ticketPanel === panel);
    });
    ticketPanels.forEach((section) => {
        const isTarget = section.dataset.ticketPanelContent === panel;
        section.classList.toggle('hidden', !isTarget);
    });
    state.analyticsView = panel === 'admin-stats' ? 'support' : 'activity';
    syncAnalyticsViewVisibility();
    if (panel === 'admin-stats') {
        renderAdminStats();
        if (state.guildId && adminStatsNeedsReload()) {
            loadAdminStats();
        }
    }
}

ticketNavButtons.forEach((button) => {
    button.addEventListener('click', () => {
        if (state.view !== 'detail') return;
        setActivePanel(button.dataset.ticketPanel);
    });
});

ticketAdminTableBody?.addEventListener('click', (event) => {
    const row = event.target.closest('tr[data-admin-id]');
    if (!row) return;
    const adminId = row.getAttribute('data-admin-id');
    if (!adminId) return;
    selectAdmin(adminId);
});

ticketAdminTableBody?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const row = event.target.closest('tr[data-admin-id]');
    if (!row) return;
    event.preventDefault();
    const adminId = row.getAttribute('data-admin-id');
    if (!adminId) return;
    selectAdmin(adminId);
});

const handleAdminSearchInput = debounce((value) => {
    state.adminFilters.search = value.trim();
    state.adminFilters.page = 1;
    renderAdminStats();
}, 250);

ticketAdminStatsSearch?.addEventListener('input', (event) => {
    handleAdminSearchInput(event.target.value || '');
});

ticketAdminStatsFilter?.addEventListener('change', (event) => {
    const value = event.target.value || '';
    applyAdminSourceFilterValue(value);
});

ticketAdminStatsRangeSelect?.addEventListener('change', async (event) => {
    await setAdminRange(event.target.value || '');
});

ticketAdminTablePrev?.addEventListener('click', () => {
    if (state.adminFilters.page <= 1) return;
    state.adminFilters.page -= 1;
    renderAdminStats();
});

ticketAdminTableNext?.addEventListener('click', () => {
    if (state.adminFilters.page >= state.adminFilters.pages) return;
    state.adminFilters.page += 1;
    renderAdminStats();
});

ticketAdminFeedbackPrev?.addEventListener('click', () => changeAdminFeedbackPage(-1));
ticketAdminFeedbackNext?.addEventListener('click', () => changeAdminFeedbackPage(1));

function syncAnalyticsViewVisibility() {
    analyticsViewButtons.forEach((button) => {
        const isActive = button.dataset.analyticsView === state.analyticsView;
        button.classList.toggle('active', isActive);
        if (isActive) {
            button.setAttribute('aria-current', 'page');
        } else {
            button.removeAttribute('aria-current');
        }
    });
    analyticsViewPanes.forEach((pane) => {
        const isActive = pane.dataset.analyticsViewPane === state.analyticsView;
        pane.classList.toggle('hidden', !isActive);
    });
}

function setAnalyticsView(view) {
    const normalized = view === 'support' ? 'support' : 'activity';
    if (state.analyticsView === normalized) {
        syncAnalyticsViewVisibility();
        if (normalized === 'support') {
            renderAdminStats();
        }
        return;
    }
    state.analyticsView = normalized;
    syncAnalyticsViewVisibility();
    if (normalized === 'support') {
        renderAdminStats();
        if (state.guildId && adminStatsNeedsReload()) {
            loadAdminStats();
        }
    }
}

analyticsViewButtons.forEach((button) => {
    button.addEventListener('click', () => setAnalyticsView(button.dataset.analyticsView));
});

setAnalyticsView(state.analyticsView);

function setDashboardMode(mode) {
    state.view = mode;
    const isDetail = mode === 'detail';
    ticketDetailView?.classList.toggle('hidden', !isDetail);
    ticketGuildSelectView?.classList.toggle('hidden', isDetail);
    ticketNavButtons.forEach((button) => {
        button.toggleAttribute('disabled', !isDetail);
    });
    if (!isDetail) {
        guildName.textContent = 'Select a guild';
        guildAvatar.src = 'https://cdn.discordapp.com/embed/avatars/0.png';
    }
}

function renderTicketGuilds() {
    if (!ticketGuildList) return;
    const query = state.guildSearch.trim().toLowerCase();
    const filtered = state.ticketGuilds.filter((guild) => {
        if (!query) return true;
        return guild.name?.toLowerCase().includes(query) || guild.id?.includes(query);
    });
    if (ticketGuildCount) {
        ticketGuildCount.textContent = `${filtered.length} guild${filtered.length === 1 ? '' : 's'}`;
    }
    if (!filtered.length) {
        ticketGuildList.innerHTML = '';
        ticketGuildEmpty?.classList.remove('hidden');
        return;
    }
    ticketGuildEmpty?.classList.add('hidden');
    ticketGuildList.innerHTML = filtered.map((guild) => `
        <article class="ticket-guild-card" data-ticket-guild="${guild.id}" data-bot="${guild.botInGuild === false ? 'false' : 'true'}" role="button" tabindex="0">
            <header>
                <img src="${buildGuildIconUrl(guild.id, guild.icon)}" alt="${escapeHtml(guild.name)} icon" loading="lazy">
                <div class="ticket-guild-card__meta">
                    <strong>${escapeHtml(guild.name)}</strong>
                    <span>ID: ${escapeHtml(guild.id)}</span>
                </div>
            </header>
            <div class="ticket-guild-card__badges">
                <span class="info-tag">${escapeHtml(guild.plan || 'Ticket')}</span>
                ${guild.status ? `<span class="info-tag">${escapeHtml(guild.status)}</span>` : ''}
                ${guild.botInGuild === false ? '<span class="info-tag danger">Bot missing</span>' : ''}
                ${guild.expiresAt ? `<span class="info-tag">Expires ${new Date(guild.expiresAt).toLocaleDateString()}</span>` : ''}
            </div>
            <div class="ticket-guild-card__actions">
                ${guild.botInGuild === false
        ? '<button type="button" class="secondary" data-action="invite-bot">Invite bot</button>'
        : '<button type="button" data-action="open-dashboard">Open dashboard</button>'}
                <button type="button" class="secondary" data-action="copy-guild-id" data-guild-id="${guild.id}">Copy ID</button>
            </div>
        </article>
    `).join('');
}

function showGuildLoading(show) {
    ticketGuildLoading?.classList.toggle('hidden', !show);
}

async function fetchTicketGuilds({ silent = false } = {}) {
    const requestOptions = silent ? {} : { loaderMessage: 'Loading ticket guilds...' };
    const response = await fetchJSON('/api/tickets/guilds', requestOptions);
    state.ticketGuilds = response?.guilds || [];
    return state.ticketGuilds;
}

async function loadTicketGuilds() {
    if (!ticketGuildSelectView) return;
    showGuildLoading(true);
    ticketGuildEmpty?.classList.add('hidden');
    if (ticketGuildCount) {
        ticketGuildCount.textContent = '0 guilds';
    }
    try {
        await fetchTicketGuilds();
        renderTicketGuilds();
    } catch (error) {
        console.error('[ticket-dashboard] Failed to load ticket guilds', error);
        if (ticketGuildEmpty) {
            ticketGuildEmpty.textContent = error.message || 'Failed to load ticket guilds.';
            ticketGuildEmpty.classList.remove('hidden');
        }
    } finally {
        showGuildLoading(false);
    }
}

ticketRefreshGuilds?.addEventListener('click', () => loadTicketGuilds());

ticketGuildSearch?.addEventListener('input', (event) => {
    state.guildSearch = event.target.value || '';
    renderTicketGuilds();
});

ticketGuildList?.addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-action]');
    const card = event.target.closest('[data-ticket-guild]');
    const targetGuildId = card?.getAttribute('data-ticket-guild');

    if (actionButton) {
        const action = actionButton.dataset.action;
        if (action === 'copy-guild-id') {
            const id = actionButton.dataset.guildId || targetGuildId;
            if (id) {
                navigator.clipboard?.writeText(id).catch(() => {});
            }
            return;
        }
        if (!targetGuildId) {
            return;
        }
        if (action === 'invite-bot') {
            window.location.href = `/invite/${encodeURIComponent(targetGuildId)}`;
            return;
        }
        if (action === 'open-dashboard') {
            window.location.href = `/dashboard/tickets/${encodeURIComponent(targetGuildId)}`;
            return;
        }
    }

    if (!card || !targetGuildId) return;
    const botConnected = card.getAttribute('data-bot') !== 'false';
    if (!botConnected) {
        window.location.href = `/invite/${encodeURIComponent(targetGuildId)}`;
        return;
    }
    window.location.href = `/dashboard/tickets/${encodeURIComponent(targetGuildId)}`;
});

ticketGuildList?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('[data-ticket-guild]');
    if (!card) return;
    event.preventDefault();
    const targetGuildId = card.getAttribute('data-ticket-guild');
    if (!targetGuildId) return;
    const botConnected = card.getAttribute('data-bot') !== 'false';
    const targetUrl = botConnected
        ? `/dashboard/tickets/${encodeURIComponent(targetGuildId)}`
        : `/invite/${encodeURIComponent(targetGuildId)}`;
    window.location.href = targetUrl;
});

function updateGuildHeader(guild) {
    if (!guild) {
        guildName.textContent = 'Select a guild';
        guildAvatar.src = 'https://cdn.discordapp.com/embed/avatars/0.png';
        return;
    }
    guildName.textContent = guild.name;
    guildAvatar.src = buildGuildIconUrl(guild.id, guild.icon);
}

async function setRange(value) {
    if (!value) return;
    if (value === 'custom') {
        const result = await promptAdminCustomRange();
        if (!result) {
            rangeDropdown.value = state.range;
            return;
        }
        state.analyticsCustomRange = result;
        state.range = 'custom';
        state.table.range = 'custom';
        state.table.start = result.start;
        state.table.end = result.end;
    } else {
        state.range = value;
        state.analyticsCustomRange = null;
        state.table.range = value;
        state.table.start = null;
        state.table.end = null;
    }
    if (rangeDropdown) {
        rangeDropdown.value = state.range;
    }
    if (state.view === 'detail' && state.guildId) {
        loadAnalytics();
        loadTicketTable({ showSkeleton: false });
    }
}

rangeDropdown?.addEventListener('change', (event) => {
    setRange(event.target.value);
});

ticketAdminStatsExport?.addEventListener('click', async () => {
    if (!guildId) return;
    const params = new URLSearchParams();
    if (state.adminFilters.rangeKey) params.set('range', state.adminFilters.rangeKey);
    if (state.adminFilters.start) params.set('start', state.adminFilters.start);
    if (state.adminFilters.end) params.set('end', state.adminFilters.end);
    if (state.adminFilters.interactionType) {
        params.set('interactionType', state.adminFilters.interactionType);
        if (state.adminFilters.collectionId) params.set('collectionId', state.adminFilters.collectionId);
        if (state.adminFilters.optionId) params.set('optionId', state.adminFilters.optionId);
    }
    try {
        const res = await fetch(`/api/guild/${guildId}/tickets/admin-stats-export?${params.toString()}`, {
            method: 'GET'
        });
        if (!res.ok) {
            throw new Error('Export failed');
        }
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'admin-stats.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
    } catch (error) {
        console.error('Failed to export admin stats', error);
    }
});

function formatAxisLabel(dateString) {
    if (!dateString) return '';
    const resolution = state.analytics?.resolution || (state.range === 'day' ? 'hour' : 'day');
    try {
        if (resolution === 'hour') {
            const parsedHour = new Date(dateString);
            return parsedHour.toLocaleTimeString(undefined, {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
                timeZone: 'Asia/Riyadh'
            });
        }
        const parsedDay = new Date(dateString.length === 10 ? `${dateString}T00:00:00Z` : dateString);
        const label = parsedDay.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Riyadh' });
        return label.toUpperCase();
    } catch (error) {
        return dateString;
    }
}

function formatDateTime(value) {
    if (!value) return '–';
    try {
        return new Intl.DateTimeFormat(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Riyadh'
        }).format(new Date(value));
    } catch (error) {
        return String(value);
    }
}

function formatDurationMs(value) {
    if (!Number.isFinite(value) || value <= 0) return '—';
    const totalSeconds = Math.round(value / 1000);
    const totalMinutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const totalHours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const parts = [];
    if (days) parts.push(`${days}d`);
    if (hours) parts.push(`${hours}h`);
    if (minutes && parts.length < 2) parts.push(`${minutes}m`);
    if (!parts.length) parts.push(`${seconds}s`);
    return parts.slice(0, 2).join(' ');
}

function parseFilenameFromDisposition(headerValue) {
    if (!headerValue || typeof headerValue !== 'string') return null;
    const utf8Match = headerValue.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1]);
        } catch (error) {
            return utf8Match[1];
        }
    }
    const quotedMatch = headerValue.match(/filename="?([^";]+)"?/i);
    if (quotedMatch?.[1]) {
        return quotedMatch[1];
    }
    return null;
}

function getStatusBadgeClass(status) {
    const normalized = (status || '').toLowerCase();
    if (['opened', 'open', 'processing', 'accepted', 'claimed'].includes(normalized)) {
        return 'badge open';
    }
    if (['req', 'pending', 'awaiting', 'processing'].includes(normalized)) {
        return 'badge pending';
    }
    if (['closed', 'saved', 'deleted', 'resolved'].includes(normalized)) {
        return 'badge closed';
    }
    return 'badge subtle';
}

function buildStatusBadge(status) {
    const label = status ? status.toLowerCase() : 'unknown';
    return `<span class="${getStatusBadgeClass(status)}">${escapeHtml(label)}</span>`;
}

function buildUserPill(user) {
    if (!user) return '<span class="badge">—</span>';
    const displayName = escapeHtml(user.globalName || user.username || user.id || '—');
    const avatarStyle = user.avatar ? ` style="background-image:url('${encodeURI(user.avatar)}')"` : '';
    const idLabel = user.id ? ` (${escapeHtml(user.id)})` : '';
    return `
        <span class="user-pill">
            <span class="avatar"${avatarStyle}></span>
            <span title="${displayName}${idLabel}">${displayName}</span>
        </span>
    `;
}

function buildInteractionTag(menuCollection, menuOption, buttonCollection, buttonOption) {
    const entries = [];
    const menuParts = [];
    if (menuCollection?.name) menuParts.push(menuCollection.name);
    if (menuOption?.label) menuParts.push(menuOption.label);
    if (menuParts.length) {
        entries.push(`Dropdown: ${menuParts.join(' • ')}`);
    }
    const buttonParts = [];
    if (buttonCollection?.name) buttonParts.push(buttonCollection.name);
    if (buttonOption?.label) buttonParts.push(buttonOption.label);
    if (buttonParts.length) {
        entries.push(`Buttons: ${buttonParts.join(' • ')}`);
    }
    if (!entries.length) return '';
    return `<span class="menu-tag">${entries.map(escapeHtml).join(' • ')}</span>`;
}

function buildActiveFilterChips(menuCollection, menuOption, buttonCollection, buttonOption) {
    const chips = [];
    if (state.table.menuCollectionId && menuCollection?.name) {
        chips.push(`<span class="badge subtle">${escapeHtml(menuCollection.name)}</span>`);
    }
    if (state.table.menuOptionId && menuOption?.label) {
        chips.push(`<span class="badge subtle">${escapeHtml(menuOption.label)}</span>`);
    }
    if (state.table.buttonCollectionId && buttonCollection?.name) {
        chips.push(`<span class="badge subtle">${escapeHtml(buttonCollection.name)}</span>`);
    }
    if (state.table.buttonOptionId && buttonOption?.label) {
        chips.push(`<span class="badge subtle">${escapeHtml(buttonOption.label)}</span>`);
    }
    if (!chips.length) return '';
    return `<div class="menu-tag">${chips.join(' ')}</div>`;
}

function setTicketTableMessage(message) {
    if (!ticketTableElements.body) return;
    ticketTableElements.body.innerHTML = `<tr><td colspan="8">${escapeHtml(message)}</td></tr>`;
}

function getTicketFilterMenuCollection() {
    const collectionId = state.table.menuCollectionId ? String(state.table.menuCollectionId) : null;
    if (!collectionId) return null;
    return (state.menuCollections || []).find((collection) => String(collection.id) === collectionId) || null;
}

function getTicketFilterMenuOption() {
    const collection = getTicketFilterMenuCollection();
    const optionId = state.table.menuOptionId ? String(state.table.menuOptionId) : null;
    if (!collection || !optionId) return null;
    return (collection.options || []).find((option) => String(option.id) === optionId) || null;
}

function getTicketFilterButtonCollection() {
    const collectionId = state.table.buttonCollectionId ? String(state.table.buttonCollectionId) : null;
    if (!collectionId) return null;
    return (state.buttonCollections || []).find((collection) => String(collection.id) === collectionId) || null;
}

function getTicketFilterButtonOption() {
    const collection = getTicketFilterButtonCollection();
    const optionId = state.table.buttonOptionId ? String(state.table.buttonOptionId) : null;
    if (!collection || !optionId) return null;
    return (collection.options || []).find((option) => String(option.id) === optionId) || null;
}

function getActiveInteractionFilter() {
    if (state.table.menuCollectionId) {
        return {
            type: 'menu',
            collectionId: String(state.table.menuCollectionId),
            optionId: state.table.menuOptionId ? String(state.table.menuOptionId) : null,
            collection: getTicketFilterMenuCollection(),
            option: getTicketFilterMenuOption()
        };
    }
    if (state.table.buttonCollectionId) {
        return {
            type: 'button',
            collectionId: String(state.table.buttonCollectionId),
            optionId: state.table.buttonOptionId ? String(state.table.buttonOptionId) : null,
            collection: getTicketFilterButtonCollection(),
            option: getTicketFilterButtonOption()
        };
    }
    return null;
}

function setMenuInsightsMessage(message) {
    if (!menuInsightsElements.body) return;
    menuInsightsElements.body.innerHTML = `<tr><td colspan="6">${escapeHtml(message)}</td></tr>`;
}

function renderMenuInsights() {
    const panel = menuInsightsElements.panel;
    if (!panel) return;
    const activeFilter = getActiveInteractionFilter();
    if (!activeFilter) {
        panel.classList.add('hidden');
        setMenuInsightsMessage('Select a menu or button collection to view insights.');
        if (menuInsightsElements.openChip) menuInsightsElements.openChip.textContent = 'Open: —';
        if (menuInsightsElements.averageChip) menuInsightsElements.averageChip.textContent = 'Avg response: —';
        return;
    }

    panel.classList.remove('hidden');
    const descriptor = activeFilter.type === 'button' ? 'Button panel' : 'Menu';
    const fallbackLabel = activeFilter.type === 'button' ? 'Selected panel' : 'Selected menu';
    if (menuInsightsElements.meta) {
        const label = activeFilter.collection?.name || fallbackLabel;
        menuInsightsElements.meta.textContent = `${descriptor} insights for "${label}"`;
    }

    const insightsState = state.menuInsights;
    const matchesSelection = Boolean(
        insightsState
        && insightsState.collectionId === activeFilter.collectionId
        && insightsState.interactionType === activeFilter.type
    );

    if (!matchesSelection) {
        if (menuInsightsElements.openChip) menuInsightsElements.openChip.textContent = 'Open: —';
        if (menuInsightsElements.averageChip) menuInsightsElements.averageChip.textContent = 'Avg response: —';
        setMenuInsightsMessage('Loading interaction insights...');
        return;
    }

    if (insightsState.loading) {
        if (menuInsightsElements.openChip) menuInsightsElements.openChip.textContent = 'Open: —';
        if (menuInsightsElements.averageChip) menuInsightsElements.averageChip.textContent = 'Avg response: —';
        setMenuInsightsMessage('Loading interaction insights...');
        return;
    }

    if (insightsState.error) {
        if (menuInsightsElements.openChip) menuInsightsElements.openChip.textContent = 'Open: —';
        if (menuInsightsElements.averageChip) menuInsightsElements.averageChip.textContent = 'Avg response: —';
        setMenuInsightsMessage(insightsState.error);
        return;
    }

    const summary = insightsState.summary;
    if (menuInsightsElements.openChip) {
        const openValue = summary ? `${summary.openCount || 0} / ${summary.totalCount || 0}` : '—';
        menuInsightsElements.openChip.textContent = `Open: ${openValue}`;
    }
    if (menuInsightsElements.averageChip) {
        if (summary?.respondedCount) {
            menuInsightsElements.averageChip.textContent = `Avg response: ${formatDurationMs(summary.averageResponseMs)} (${summary.respondedCount} handled)`;
        } else {
            menuInsightsElements.averageChip.textContent = 'Avg response: —';
        }
    }

    if (!menuInsightsElements.body) return;
    const options = Array.isArray(summary?.options) ? summary.options : [];
    if (!options.length) {
        setMenuInsightsMessage('No ticket activity recorded for this selection yet.');
        return;
    }

    menuInsightsElements.body.innerHTML = options.map((option) => {
        const label = escapeHtml(option.label || 'Unassigned option');
        const subtitleParts = [];
        subtitleParts.push(`${option.totalCount || 0} total`);
        if (option.respondedCount) {
            subtitleParts.push(`${option.respondedCount} handled`);
        }
        const subtitle = subtitleParts.length ? `<small>${escapeHtml(subtitleParts.join(' • '))}</small>` : '';
        return `
            <tr>
                <td>
                    <div><strong>${label}</strong></div>
                    ${subtitle}
                </td>
                <td>${option.openCount ?? 0}</td>
                <td>${option.dayCount ?? 0}</td>
                <td>${option.weekCount ?? 0}</td>
                <td>${option.monthCount ?? 0}</td>
                <td>${formatDurationMs(option.averageResponseMs)}</td>
            </tr>
        `;
    }).join('');
}

function resetTicketTable(message = 'Select a guild to view tickets.') {
    state.table.tickets = [];
    state.table.page = 1;
    state.table.pages = 1;
    state.table.total = 0;
    state.table.status = '';
    state.table.search = '';
    state.table.menuCollectionId = null;
    state.table.menuOptionId = null;
    state.table.buttonCollectionId = null;
    state.table.buttonOptionId = null;
    if (ticketTableElements.status) ticketTableElements.status.value = '';
    if (ticketTableElements.menuCollection) ticketTableElements.menuCollection.value = '';
    if (ticketTableElements.menuOption) {
        ticketTableElements.menuOption.value = '';
        ticketTableElements.menuOption.disabled = true;
    }
    if (ticketTableElements.buttonCollection) ticketTableElements.buttonCollection.value = '';
    if (ticketTableElements.buttonOption) {
        ticketTableElements.buttonOption.value = '';
        ticketTableElements.buttonOption.disabled = true;
    }
    if (ticketTableElements.search) ticketTableElements.search.value = '';
    setTicketTableMessage(message);
    if (ticketTableElements.pageInfo) {
        ticketTableElements.pageInfo.textContent = 'Page 1 of 1';
    }
    state.menuInsights = null;
    renderMenuInsights();
}

function setChartEmptyState(chartKey, message = 'No activity for this range.') {
    const target = timelineChartTargets[chartKey];
    if (!target) return;
    if (target.instance) {
        target.instance.destroy();
        target.instance = null;
    }
    target.canvas?.classList.add('hidden');
    if (target.empty) {
        target.empty.textContent = message;
        target.empty.classList.remove('hidden');
    }
}

function buildTimelineDatasets(normalizedTimeline) {
    const styles = [
        {
            key: 'open',
            label: 'Opened',
            borderColor: 'rgba(59, 130, 246, 1)',
            backgroundColor: 'rgba(59, 130, 246, 0.2)',
            fill: 'origin'
        },
        {
            key: 'closed',
            label: 'Closed',
            borderColor: 'rgba(52, 211, 153, 1)',
            backgroundColor: 'rgba(52, 211, 153, 0.18)',
            fill: '-1'
        }
    ];

    return styles.map((style) => ({
        label: style.label,
        data: normalizedTimeline.map((entry) => entry[style.key]),
        borderColor: style.borderColor,
        backgroundColor: style.backgroundColor,
        fill: style.fill,
        pointBackgroundColor: style.borderColor,
        pointBorderColor: style.borderColor
    }));
}

function renderTimelineChart(chartKey, timeline = [], options = {}) {
    const { compact = false } = options;
    const showLegend = typeof options.showLegend === 'boolean' ? options.showLegend : !compact;
    const showAxes = typeof options.showAxes === 'boolean' ? options.showAxes : !compact;
    const lineWidth = options.lineWidth ?? (compact ? 1.5 : 2);
    const pointRadius = options.pointRadius ?? (compact ? 0 : 3);
    const pointHoverRadius = options.pointHoverRadius ?? (compact ? 3 : 5);
    const target = timelineChartTargets[chartKey];
    if (!target?.canvas) return;

    if (typeof window.Chart === 'undefined') {
        setChartEmptyState(chartKey, 'Chart.js failed to load.');
        return;
    }

    if (!timeline.length) {
        setChartEmptyState(chartKey, 'No activity for this range.');
        return;
    }

    const normalizedTimeline = timeline.map((entry) => ({
        date: entry.date,
        total: Number(entry.total ?? entry.count ?? 0),
        open: Number(entry.open ?? 0),
        closed: Number(entry.closed ?? 0)
    }));

    const labels = normalizedTimeline.map((entry) => formatAxisLabel(entry.date));
    const datasets = buildTimelineDatasets(normalizedTimeline);
    const resolution = state.analytics?.resolution || (state.range === 'day' ? 'hour' : 'day');
    const isHourly = resolution === 'hour';
    const xTickFont = {
        family: 'Inter, system-ui, sans-serif',
        size: isHourly ? 11 : 12,
        weight: isHourly ? '500' : '600'
    };
    const yTickFont = {
        family: 'Inter, system-ui, sans-serif',
        size: 12,
        weight: '500'
    };

    target.empty?.classList.add('hidden');
    target.canvas.classList.remove('hidden');

    if (target.instance) {
        target.instance.destroy();
    }

    const context = target.canvas.getContext('2d');
    if (!context) {
        setChartEmptyState(chartKey, 'Unable to draw chart.');
        return;
    }

    target.instance = new window.Chart(context, {
        type: 'line',
        data: {
            labels,
            datasets: datasets.map((dataset) => ({
                ...dataset,
                tension: 0.35,
                borderWidth: lineWidth,
                pointRadius,
                pointHoverRadius,
                fill: dataset.fill || false
            }))
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                intersect: false,
                mode: 'index'
            },
            plugins: {
                legend: {
                    display: showLegend,
                    labels: {
                        color: chartColorTokens.text,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(9, 12, 18, 0.92)',
                    borderColor: 'rgba(255, 255, 255, 0.08)',
                    borderWidth: 1,
                    titleColor: '#fff',
                    bodyColor: '#fff'
                }
            },
            scales: {
                x: {
                    display: showAxes,
                    ticks: {
                        color: chartColorTokens.text,
                        maxRotation: 0,
                        font: xTickFont,
                        autoSkip: !isHourly,
                        maxTicksLimit: isHourly ? 24 : undefined
                    },
                    grid: {
                        display: showAxes,
                        color: chartColorTokens.grid
                    }
                },
                y: {
                    beginAtZero: true,
                    display: showAxes,
                    ticks: {
                        color: chartColorTokens.text,
                        precision: 0,
                        font: yTickFont
                    },
                    grid: {
                        color: chartColorTokens.grid
                    }
                }
            }
        }
    });
}

function formatCount(value) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
        return '–';
    }
    return value.toLocaleString();
}

function buildUserAvatarUrl(userId, avatar) {
    if (avatar && userId) {
        return `https://cdn.discordapp.com/avatars/${encodeURIComponent(userId)}/${avatar}.png?size=128`;
    }
    const seed = String(userId || '0');
    const lastDigit = seed.charCodeAt(seed.length - 1) % 5;
    return `https://cdn.discordapp.com/embed/avatars/${Number.isFinite(lastDigit) ? lastDigit : 0}.png`;
}

function formatSupportTicketCount(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
        return '0 tickets';
    }
    const rounded = Math.round(numeric);
    return `${rounded.toLocaleString()} ticket${rounded === 1 ? '' : 's'}`;
}

function formatSupportRating(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
        return 'No rating yet';
    }
    return `${numeric.toFixed(2)} / 5`;
}

function formatAverageRating(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
        return '–';
    }
    return `${numeric.toFixed(1)} / 5`;
}

function formatAverageResponse(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric <= 0) {
        return '–';
    }
    if (numeric < 1000) {
        return `${Math.round(numeric)} ms`;
    }
    const seconds = numeric / 1000;
    if (seconds < 60) {
        return `${Math.round(seconds)} s`;
    }
    const minutes = seconds / 60;
    if (minutes < 60) {
        return minutes < 10 ? `${minutes.toFixed(1)} min` : `${Math.round(minutes)} min`;
    }
    const hours = minutes / 60;
    if (hours < 24) {
        return hours < 10 ? `${hours.toFixed(1)} hr` : `${Math.round(hours)} hr`;
    }
    const days = hours / 24;
    return days < 10 ? `${days.toFixed(1)} d` : `${Math.round(days)} d`;
}

function formatSampleHint(count, noun) {
    const numeric = Number(count);
    if (!Number.isFinite(numeric) || numeric <= 0) {
        return '';
    }
    const rounded = Math.round(numeric);
    return `Based on ${rounded.toLocaleString()} ${noun}${rounded === 1 ? '' : 's'}`;
}

function formatTicketSystemLabel(value) {
    if (!value) return 'Follow global system';
    return TICKET_SYSTEM_LABELS[value] || 'Follow global system';
}

function resolveRoleName(roleId) {
    if (!roleId) return null;
    const roles = state.resources?.roles || [];
    const match = roles.find((role) => String(role.id) === String(roleId));
    return match?.name || null;
}

function formatCollectionManagerSummary(roleIds = []) {
    if (!Array.isArray(roleIds) || !roleIds.length) {
        return 'Managers inherit global';
    }
    const names = roleIds
        .map((id) => resolveRoleName(id) || `Role ${id}`)
        .filter(Boolean);
    if (!names.length) {
        return roleIds.length === 1 ? 'Managers: 1 custom role' : `Managers: ${roleIds.length} custom roles`;
    }
    if (names.length === 1) {
        return `Managers: ${names[0]}`;
    }
    if (names.length === 2) {
        return `Managers: ${names[0]} + ${names[1]}`;
    }
    const overflow = names.length - 2;
    return `Managers: ${names[0]}, ${names[1]} +${overflow}`;
}

function normalizeButtonStyleInput(style) {
    if (!style) return 'Secondary';
    const normalized = BUTTON_STYLE_CHOICES.find((entry) => entry.toLowerCase() === String(style).toLowerCase());
    return normalized || 'Secondary';
}

function getButtonStyleClass(style) {
    const normalized = normalizeButtonStyleInput(style);
    return BUTTON_STYLE_CLASS_MAP[normalized] || 'discord-button--secondary';
}

function renderTimeframes() {
    const frames = state.analytics?.timeframes || {};
    Object.entries(timeframeIndicators).forEach(([key, nodes]) => {
        const data = frames[key] || {};
        if (nodes.open) {
            nodes.open.textContent = formatCount(data.open);
        }
        if (nodes.closed) {
            nodes.closed.textContent = formatCount(data.closed);
        }
    });
}

function renderMenuBreakdown(perMenu = []) {
    if (!ticketMenuBreakdown) return;
    if (!perMenu.length) {
        ticketMenuBreakdown.innerHTML = '<div class="empty-state">No menu selections in this range.</div>';
        return;
    }
    const sorted = [...perMenu].sort((a, b) => b.count - a.count).slice(0, 8);
    ticketMenuBreakdown.innerHTML = `
        <div class="menu-breakdown-grid">
            ${sorted.map((entry) => `
                <article class="menu-breakdown-card">
                    <h4>${escapeHtml(entry.label || 'Unknown option')}</h4>
                    <p>${escapeHtml(entry.collectionName || 'Unknown collection')}</p>
                    <strong>${entry.count}</strong>
                </article>
            `).join('')}
        </div>
    `;
}

function renderOverview() {
    if (!state.overview || !ticketTotals.total) return;
    const { totals } = state.overview;
    ticketTotals.total.textContent = totals?.total?.toLocaleString?.() || '0';
    ticketTotals.open.textContent = totals?.open?.toLocaleString?.() || '0';
    ticketTotals.closed.textContent = totals?.closed?.toLocaleString?.() || '0';
    ticketOwnersInput.value = joinIdList(state.owners);
    syncTicketOwnersBaseline();
    renderTicketSettingsForm();
}

function renderAnalytics() {
    if (!state.analytics) {
        setChartEmptyState('timeline', 'Loading analytics...');
        setChartEmptyState('preview', 'Loading analytics...');
        if (ticketMenuBreakdown) {
            ticketMenuBreakdown.innerHTML = '';
        }
        renderTimeframes();
        return;
    }

    // Update top-level ticket totals to reflect the analytics window (custom or preset)
    const totalsSource = state.analytics?.totals || state.overview?.totals || {};
    if (ticketTotals.total) {
        ticketTotals.total.textContent = (totalsSource.total ?? 0).toLocaleString();
    }
    if (ticketTotals.open) {
        ticketTotals.open.textContent = (totalsSource.open ?? 0).toLocaleString();
    }
    if (ticketTotals.closed) {
        ticketTotals.closed.textContent = (totalsSource.closed ?? 0).toLocaleString();
    }

    const timelineData = state.analytics.timeline || [];
    renderTimelineChart('timeline', timelineData);
    renderTimelineChart('preview', timelineData, { compact: false, showLegend: false });
    
    renderTimeframes();
}

function filterAdminsBySearch(admins = [], search = '') {
    if (!search) return admins;
    const needle = search.trim().toLowerCase();
    if (!needle) return admins;
    return admins.filter((admin) => {
        const candidates = [admin.displayName, admin.username, admin.globalName, admin.userId]
            .filter(Boolean)
            .map((value) => String(value).toLowerCase());
        return candidates.some((value) => value.includes(needle));
    });
}

function parseAdminSourceFilterValue(value) {
    if (!value) {
        return { interactionType: null, collectionId: null, optionId: null };
    }
    const [scope, collectionId, optionId] = String(value).split(':');
    switch (scope) {
        case 'menu':
            return { interactionType: 'menu', collectionId: null, optionId: null };
        case 'button':
            return { interactionType: 'button', collectionId: null, optionId: null };
        case 'menu-collection':
            return { interactionType: 'menu', collectionId: collectionId || null, optionId: null };
        case 'menu-option':
            return { interactionType: 'menu', collectionId: collectionId || null, optionId: optionId || null };
        case 'button-collection':
            return { interactionType: 'button', collectionId: collectionId || null, optionId: null };
        case 'button-option':
            return { interactionType: 'button', collectionId: collectionId || null, optionId: optionId || null };
        default:
            return { interactionType: null, collectionId: null, optionId: null };
    }
}

function applyAdminSourceFilterValue(value, { skipReload = false } = {}) {
    const safeValue = typeof value === 'string' ? value : '';
    const parsed = parseAdminSourceFilterValue(safeValue);
    state.adminFilters.sourceValue = safeValue;
    state.adminFilters.interactionType = parsed.interactionType || '';
    state.adminFilters.collectionId = parsed.collectionId || null;
    state.adminFilters.optionId = parsed.optionId || null;
    state.adminFilters.page = 1;
    if (ticketAdminStatsFilter && ticketAdminStatsFilter.value !== safeValue) {
        ticketAdminStatsFilter.value = safeValue;
    }
    if (!skipReload && state.view === 'detail' && state.analyticsView === 'support') {
        loadAdminStats();
    }
}

function buildAdminSourceFilterOptionsMarkup() {
    const parts = [];
    parts.push('<option value="">All ticket sources</option>');
    parts.push('<option value="menu">Menu interactions (all)</option>');
    parts.push('<option value="button">Button interactions (all)</option>');

    const menuCollections = Array.isArray(state.menuCollections) ? state.menuCollections : [];
    if (menuCollections.length) {
        parts.push('<optgroup label="Menu collections">');
        menuCollections.forEach((collection) => {
            if (!collection?.id) return;
            const label = collection.name || 'Menu collection';
            const value = `menu-collection:${collection.id}`;
            parts.push(`<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`);
        });
        parts.push('</optgroup>');
    }
    const menuOptionOptions = [];
    menuCollections.forEach((collection) => {
        const options = Array.isArray(collection?.options) ? collection.options : [];
        options.forEach((option) => {
            if (!option?.id) return;
            const optionLabel = option.label || 'Menu option';
            const collectionLabel = collection.name || 'Menu collection';
            const value = `menu-option:${collection.id}:${option.id}`;
            menuOptionOptions.push(`<option value="${escapeHtml(value)}">${escapeHtml(`${optionLabel} - ${collectionLabel}`)}</option>`);
        });
    });
    if (menuOptionOptions.length) {
        parts.push('<optgroup label="Menu options">');
        parts.push(...menuOptionOptions);
        parts.push('</optgroup>');
    }

    const buttonCollections = Array.isArray(state.buttonCollections) ? state.buttonCollections : [];
    if (buttonCollections.length) {
        parts.push('<optgroup label="Button collections">');
        buttonCollections.forEach((collection) => {
            if (!collection?.id) return;
            const label = collection.name || 'Button panel';
            const value = `button-collection:${collection.id}`;
            parts.push(`<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`);
        });
        parts.push('</optgroup>');
    }
    const buttonOptionOptions = [];
    buttonCollections.forEach((collection) => {
        const options = Array.isArray(collection?.options) ? collection.options : [];
        options.forEach((option) => {
            if (!option?.id) return;
            const optionLabel = option.label || 'Button option';
            const collectionLabel = collection.name || 'Button panel';
            const value = `button-option:${collection.id}:${option.id}`;
            buttonOptionOptions.push(`<option value="${escapeHtml(value)}">${escapeHtml(`${optionLabel} - ${collectionLabel}`)}</option>`);
        });
    });
    if (buttonOptionOptions.length) {
        parts.push('<optgroup label="Button options">');
        parts.push(...buttonOptionOptions);
        parts.push('</optgroup>');
    }

    return parts.join('');
}

function syncAdminSourceFilterOptions({ suppressReload = false } = {}) {
    if (!ticketAdminStatsFilter) return;
    const previousValue = state.adminFilters.sourceValue || '';
    ticketAdminStatsFilter.innerHTML = buildAdminSourceFilterOptionsMarkup();
    const hasPrevious = Array.from(ticketAdminStatsFilter.options).some((option) => option.value === previousValue);
    const resolvedValue = hasPrevious ? previousValue : '';
    ticketAdminStatsFilter.value = resolvedValue;
    if (!hasPrevious && previousValue) {
        applyAdminSourceFilterValue('', { skipReload: suppressReload });
    }
}

const ADMIN_RANGE_LABELS = {
    day: 'Last 24 hours',
    week: 'Last 7 days',
    month: 'Last 30 days',
    quarter: 'Last 90 days',
    half: 'Last 180 days',
    year: 'Last 365 days',
    custom: 'Custom range'
};

function getAdminRangeLabel(rangeKey) {
    return ADMIN_RANGE_LABELS[rangeKey] || 'Selected range';
}

function formatLocalDateTimeInput(date) {
    const tzOffset = date.getTimezoneOffset() * 60000;
    const local = new Date(date.getTime() - tzOffset);
    return local.toISOString().slice(0, 16);
}

function getDefaultAdminCustomRange() {
    const maxIso = nowIsoLocal();
    const endDate = new Date(maxIso);
    const startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    return {
        start: state.adminFilters.start || formatLocalDateTimeInput(startDate),
        end: state.adminFilters.end || formatLocalDateTimeInput(endDate)
    };
}

function normalizeAdminCustomRange(startVal, endVal) {
    const maxIso = nowIsoLocal();
    const maxDate = new Date(maxIso);
    let startDate = startVal ? new Date(startVal) : null;
    let endDate = endVal ? new Date(endVal) : null;
    if (!startDate || Number.isNaN(startDate.getTime())) return null;
    if (!endDate || Number.isNaN(endDate.getTime())) {
        endDate = maxDate;
    }
    if (startDate > maxDate) {
        startDate = maxDate;
    }
    if (endDate > maxDate) {
        endDate = maxDate;
    }
    if (endDate < startDate) {
        endDate = startDate;
    }
    return {
        start: formatLocalDateTimeInput(startDate),
        end: formatLocalDateTimeInput(endDate)
    };
}

function promptAdminCustomRange() {
    const defaults = getDefaultAdminCustomRange();
    const dialog = ensureAdminCustomRangeDialog();
    return openAdminCustomRangeDialog(dialog, defaults);
}

function ensureAdminCustomRangeDialog() {
    ensureAdminRangeDialogStyles();
    if (state.adminRangeDialog) return state.adminRangeDialog;
    const dialog = document.createElement('dialog');
    dialog.className = 'admin-range-dialog';
    dialog.innerHTML = `
        <form method="dialog" class="admin-range-dialog__form">
            <header>
                <h3>Select custom range</h3>
                <p>Use your local time. Future dates are clamped to now.</p>
            </header>
            <label>
                <span>Start</span>
                <input type="datetime-local" name="start" required>
            </label>
            <label>
                <span>End</span>
                <input type="datetime-local" name="end" required>
            </label>
            <footer>
                <button type="button" data-action="cancel">Cancel</button>
                <button type="submit" data-action="confirm">Apply</button>
            </footer>
        </form>
    `;
    document.body.appendChild(dialog);
    const form = dialog.querySelector('form');
    const startInput = form.querySelector('input[name="start"]');
    const endInput = form.querySelector('input[name="end"]');
    const cancelButton = form.querySelector('[data-action="cancel"]');

    state.adminRangeDialog = { dialog, form, startInput, endInput, cancelButton };
    return state.adminRangeDialog;
}

function ensureAdminRangeDialogStyles() {
        const styleId = 'admin-range-dialog-styles';
        if (document.getElementById(styleId)) return;
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            .admin-range-dialog { border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 0; background: linear-gradient(145deg, rgba(15,19,28,0.96), rgba(12,15,24,0.92)); color: var(--text-primary); width: min(460px,94vw); box-shadow: 0 22px 48px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.02); }
            .admin-range-dialog::backdrop { background: rgba(0,0,0,0.55); backdrop-filter: blur(8px); }
            .admin-range-dialog__form { display: flex; flex-direction: column; gap: 1.1rem; padding: 1.6rem; }
            .admin-range-dialog__form header { display: flex; flex-direction: column; gap: 0.4rem; padding-bottom: 0.4rem; border-bottom: 1px solid rgba(255,255,255,0.06); }
            .admin-range-dialog__form h3 { margin: 0; font-size: 1.15rem; }
            .admin-range-dialog__form p { margin: 0; color: var(--text-secondary); }
            .admin-range-dialog__form label { display: flex; flex-direction: column; gap: 0.4rem; font-weight: 600; color: var(--text-secondary); }
            .admin-range-dialog__form input[type="datetime-local"] { padding: 0.65rem 0.75rem; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.04); color: var(--text-primary); font-size: 0.95rem; }
            .admin-range-dialog__form input[type="datetime-local"]:focus { outline: 2px solid var(--accent); border-color: transparent; box-shadow: 0 0 0 3px rgba(87,68,133,0.35); }
            .admin-range-dialog__form footer { display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 0.25rem; }
            .admin-range-dialog__form button { padding: 0.6rem 1.05rem; border-radius: 10px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.05); color: var(--text-primary); font-weight: 700; cursor: pointer; transition: transform 0.08s ease, filter 0.12s ease, border-color 0.12s ease; }
            .admin-range-dialog__form button[data-action="confirm"] { background: linear-gradient(135deg, #7c5fe0, #4f8dfd); border-color: transparent; color: #fff; box-shadow: 0 10px 22px rgba(79,141,253,0.35); }
            .admin-range-dialog__form button:hover { filter: brightness(1.04); }
            .admin-range-dialog__form button:active { transform: translateY(1px); }
        `;
        document.head.appendChild(style);
}

function openAdminCustomRangeDialog(dialogRefs, defaults) {
    const { dialog, form, startInput, endInput, cancelButton } = dialogRefs;
    return new Promise((resolve) => {
        const cleanup = () => {
            form.removeEventListener('submit', handleSubmit);
            cancelButton.removeEventListener('click', handleCancel);
            dialog.removeEventListener('cancel', handleCancel);
        };

        const handleCancel = () => {
            cleanup();
            dialog.close();
            resolve(null);
        };

        const handleSubmit = (event) => {
            event.preventDefault();
            const normalized = normalizeAdminCustomRange(startInput.value, endInput.value);
            if (!normalized) {
                window.alert('Enter a valid start and end time for the custom range.');
                return;
            }
            cleanup();
            dialog.close();
            resolve(normalized);
        };

        startInput.value = defaults.start;
        endInput.value = defaults.end;
        form.addEventListener('submit', handleSubmit);
        cancelButton.addEventListener('click', handleCancel);
        dialog.addEventListener('cancel', handleCancel, { once: true });
        dialog.showModal();
    });
}

async function setAdminRange(rangeKey, { skipLoad = false } = {}) {
    const normalized = ADMIN_RANGE_LABELS[rangeKey] ? rangeKey : 'month';
    const previous = state.adminFilters.rangeKey;
    if (normalized === previous && normalized !== 'custom') {
        if (ticketAdminStatsRangeSelect && ticketAdminStatsRangeSelect.value !== normalized) {
            ticketAdminStatsRangeSelect.value = normalized;
        }
        return;
    }
    if (normalized === 'custom') {
        const customRange = await promptAdminCustomRange();
        if (!customRange) {
            if (ticketAdminStatsRangeSelect) {
                ticketAdminStatsRangeSelect.value = previous;
            }
            return;
        }
        state.adminFilters.start = customRange.start;
        state.adminFilters.end = customRange.end;
    } else {
        state.adminFilters.start = '';
        state.adminFilters.end = '';
    }
    state.adminFilters.rangeKey = normalized;
    state.adminFilters.page = 1;
    if (ticketAdminStatsRangeSelect && ticketAdminStatsRangeSelect.value !== normalized) {
        ticketAdminStatsRangeSelect.value = normalized;
    }
    if (!skipLoad && state.view === 'detail' && state.analyticsView === 'support' && state.guildId) {
        loadAdminStats();
    }
}

function adminStatsNeedsReload() {
    if (!state.adminStats) return true;
    if (state.adminStats.guildId !== state.guildId) return true;
    if (state.adminStats.rangeKey !== state.adminFilters.rangeKey) return true;
    if (state.adminFilters.rangeKey === 'custom') {
        const start = state.adminFilters.start || '';
        const end = state.adminFilters.end || '';
        return state.adminStats.rangeStart !== start || state.adminStats.rangeEnd !== end;
    }
    return false;
}

function findMenuCollectionById(collectionId) {
    if (!collectionId) return null;
    return (state.menuCollections || []).find((collection) => String(collection.id) === String(collectionId)) || null;
}

function findButtonCollectionById(collectionId) {
    if (!collectionId) return null;
    return (state.buttonCollections || []).find((collection) => String(collection.id) === String(collectionId)) || null;
}

function getAdminSourceFilterSummaryText() {
    const type = state.adminFilters.interactionType;
    if (!type) return '';
    const collectionId = state.adminFilters.collectionId;
    const optionId = state.adminFilters.optionId;
    if (type === 'menu') {
        if (optionId) {
            const collection = findMenuCollectionById(collectionId);
            const option = collection?.options?.find((entry) => String(entry.id) === String(optionId));
            const optionLabel = option?.label || 'Menu option';
            const collectionLabel = collection?.name || 'menu collection';
            return `Filtering by menu option "${optionLabel}" in "${collectionLabel}".`;
        }
        if (collectionId) {
            const collection = findMenuCollectionById(collectionId);
            const label = collection?.name || 'menu collection';
            return `Filtering by menu collection "${label}".`;
        }
        return 'Filtering by all menu interactions.';
    }
    if (type === 'button') {
        if (optionId) {
            const collection = findButtonCollectionById(collectionId);
            const option = collection?.options?.find((entry) => String(entry.id) === String(optionId));
            const optionLabel = option?.label || 'Button option';
            const collectionLabel = collection?.name || 'button panel';
            return `Filtering by button option "${optionLabel}" in "${collectionLabel}".`;
        }
        if (collectionId) {
            const collection = findButtonCollectionById(collectionId);
            const label = collection?.name || 'button panel';
            return `Filtering by button panel "${label}".`;
        }
        return 'Filtering by all button interactions.';
    }
    return '';
}

function buildAdminTableRow(admin, isActive = false) {
    const avatarUrl = buildUserAvatarUrl(admin.userId, admin.avatar);
    const displayName = escapeHtml(admin.displayName || admin.username || admin.userId || 'Staff member');
    const idCopy = admin.userId ? `<span>${escapeHtml(admin.userId)}</span>` : '';
    const ticketCopy = formatCount(admin.ticketCount);
    const avgRatingCopy = formatAverageRating(admin.averageRating);
    const ratingHint = formatSampleHint(admin.ratingSamples, 'rating');
    const avgResponseCopy = formatAverageResponse(admin.averageResponseMs);
    const responseHint = formatSampleHint(admin.responseSamples, 'ticket');
    const latestRating = formatSupportRating(admin.feedbackRating);
    const latestMessage = admin.feedbackMessage
        ? `&ldquo;${escapeHtml(admin.feedbackMessage)}&rdquo;`
        : '<span class="muted">No feedback yet.</span>';
    const feedbackMeta = [];
    if (admin.feedbackUserId) {
        feedbackMeta.push(`From ID: ${escapeHtml(admin.feedbackUserId)}`);
    }
    if (admin.feedbackSubmittedAt) {
        feedbackMeta.push(formatDateTime(admin.feedbackSubmittedAt));
    }
    const feedbackMetaCopy = feedbackMeta.length ? `<span class="admin-table-hint">${escapeHtml(feedbackMeta.join(' • '))}</span>` : '';
    return `
        <tr data-admin-id="${escapeHtml(admin.userId || '')}" class="${isActive ? 'is-selected' : ''}" tabindex="0">
            <td>
                <div class="admin-table-identity">
                    <img src="${escapeHtml(avatarUrl)}" alt="${displayName} avatar" loading="lazy">
                    <div>
                        <strong>${displayName}</strong>
                        ${idCopy}
                    </div>
                </div>
            </td>
            <td>${escapeHtml(ticketCopy)}</td>
            <td>
                <span class="badge subtle">${escapeHtml(avgRatingCopy)}</span>
                ${ratingHint ? `<span class="admin-table-hint">${escapeHtml(ratingHint)}</span>` : ''}
            </td>
            <td>
                <span class="badge subtle">${escapeHtml(avgResponseCopy)}</span>
                ${responseHint ? `<span class="admin-table-hint">${escapeHtml(responseHint)}</span>` : ''}
            </td>
            <td>
                <span class="badge subtle">${escapeHtml(latestRating)}</span>
                <p>${latestMessage}</p>
                ${feedbackMetaCopy}
            </td>
        </tr>
    `;
}

function renderAdminStats() {
    if (!ticketAdminStatsPanel || state.analyticsView !== 'support') return;

    if (ticketAdminStatsRangeSelect && ticketAdminStatsRangeSelect.value !== state.adminFilters.rangeKey) {
        ticketAdminStatsRangeSelect.value = state.adminFilters.rangeKey;
    }

    const renderTableMessage = (message) => {
        if (ticketAdminTableBody) {
            ticketAdminTableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        <div class="empty-state">${escapeHtml(message)}</div>
                    </td>
                </tr>
            `;
        }
        state.adminFilters.page = 1;
        if (ticketAdminTablePageInfo) {
            ticketAdminTablePageInfo.textContent = 'Page 1 of 1';
        }
        ticketAdminTablePrev?.setAttribute('disabled', 'disabled');
        ticketAdminTableNext?.setAttribute('disabled', 'disabled');
    };

    const hasGuild = Boolean(state.guildId && state.view === 'detail');
    if (!hasGuild) {
        if (ticketAdminStatsRange) {
            ticketAdminStatsRange.textContent = getAdminRangeLabel(state.adminFilters.rangeKey);
        }
        if (ticketAdminStatsHint) {
            ticketAdminStatsHint.classList.add('hidden');
            ticketAdminStatsHint.textContent = '';
        }
        renderTableMessage('Select a guild to load support stats.');
        state.selectedAdminId = null;
        resetAdminFeedbackState();
        renderAdminDetails(null);
        renderAdminFeedback();
        return;
    }

    if (!state.adminStats) {
        if (ticketAdminStatsRange) {
            ticketAdminStatsRange.textContent = getAdminRangeLabel(state.adminFilters.rangeKey);
        }
        if (ticketAdminStatsHint) {
            ticketAdminStatsHint.classList.add('hidden');
            ticketAdminStatsHint.textContent = '';
        }
        renderTableMessage('Loading support stats...');
        renderAdminDetails(null);
        return;
    }

    const data = state.adminStats;
    if (ticketAdminStatsRange) {
        ticketAdminStatsRange.textContent = data.range?.label || getAdminRangeLabel(state.adminFilters.rangeKey);
    }

    if (ticketAdminStatsHint) {
        const hintMessages = [];
        if (data.requiresBotToken) {
            hintMessages.push('Invite the bot to filter stats by your Support roles.');
        } else if (data.filteredByRoles && !data.admins.length) {
            hintMessages.push('No members currently hold the configured Support roles.');
        }
        const filterSummary = getAdminSourceFilterSummaryText();
        if (filterSummary) {
            hintMessages.push(filterSummary);
        }
        if (hintMessages.length) {
            ticketAdminStatsHint.textContent = hintMessages.join(' ');
            ticketAdminStatsHint.classList.remove('hidden');
        } else {
            ticketAdminStatsHint.classList.add('hidden');
            ticketAdminStatsHint.textContent = '';
        }
    }

    const admins = Array.isArray(data.admins) ? data.admins : [];
    if (!admins.length) {
        const message = data.errorMessage
            ? data.errorMessage
            : data.filteredByRoles
                ? 'No staff matched your Support role filter in this range.'
                : state.adminFilters.interactionType
                    ? 'No ticket activity matches this ticket source filter in this range.'
                    : 'No ticket activity for your Support team in this range.';
        renderTableMessage(message);
        state.selectedAdminId = null;
        resetAdminFeedbackState();
        renderAdminDetails(null);
        renderAdminFeedback();
        return;
    }

    if (ticketAdminStatsSearch && ticketAdminStatsSearch.value !== state.adminFilters.search) {
        ticketAdminStatsSearch.value = state.adminFilters.search;
    }

    const filteredAdmins = filterAdminsBySearch(admins, state.adminFilters.search || '');
    if (!filteredAdmins.length) {
        renderTableMessage('No staff match this search.');
        state.selectedAdminId = null;
        resetAdminFeedbackState();
        renderAdminDetails(null);
        renderAdminFeedback();
        return;
    }

    const limit = Math.max(1, state.adminFilters.limit || ADMIN_TABLE_PAGE_LIMIT);
    const pages = Math.max(1, Math.ceil(filteredAdmins.length / limit));
    const clampedPage = Math.min(Math.max(state.adminFilters.page, 1), pages);
    state.adminFilters.page = clampedPage;
    state.adminFilters.pages = pages;

    if (ticketAdminTablePageInfo) {
        ticketAdminTablePageInfo.textContent = `Page ${clampedPage} of ${pages}`;
    }
    if (clampedPage > 1) {
        ticketAdminTablePrev?.removeAttribute('disabled');
    } else {
        ticketAdminTablePrev?.setAttribute('disabled', 'disabled');
    }
    if (clampedPage < pages) {
        ticketAdminTableNext?.removeAttribute('disabled');
    } else {
        ticketAdminTableNext?.setAttribute('disabled', 'disabled');
    }

    const offset = (clampedPage - 1) * limit;
    const pageAdmins = filteredAdmins.slice(offset, offset + limit);

    let selectedAdmin = null;
    if (state.selectedAdminId) {
        selectedAdmin = filteredAdmins.find((admin) => admin.userId === state.selectedAdminId) || null;
    }
    if (!selectedAdmin && pageAdmins.length) {
        selectedAdmin = pageAdmins[0];
        state.selectedAdminId = selectedAdmin?.userId || null;
    }

    if (ticketAdminTableBody) {
        ticketAdminTableBody.innerHTML = pageAdmins
            .map((admin) => buildAdminTableRow(admin, admin.userId === state.selectedAdminId))
            .join('');
    }

    renderAdminDetails(selectedAdmin || null);
}

function selectAdmin(adminId) {
    if (!state.adminStats || !adminId) return;
    if (state.selectedAdminId === adminId) return;
    state.selectedAdminId = adminId;
    renderAdminStats();
}

function renderAdminDetails(admin) {
    if (!ticketAdminDetailsPanel) return;
    ensureAdminFeedbackForSelection(admin || null);
    if (!admin) {
        ticketAdminDetailsBody?.classList.add('hidden');
        ticketAdminDetailsEmpty?.classList.remove('hidden');
        if (ticketAdminDetailsLatestRating) {
            ticketAdminDetailsLatestRating.textContent = '–';
        }
        if (ticketAdminDetailsFeedback) {
            ticketAdminDetailsFeedback.textContent = 'Select a staff member to see their latest feedback.';
        }
        if (ticketAdminDetailsFeedbackMeta) {
            ticketAdminDetailsFeedbackMeta.textContent = '';
        }
        if (ticketAdminDetailsCollectionsList) {
            ticketAdminDetailsCollectionsList.innerHTML = '<div class="empty-state">Select a staff member to view their top collections.</div>';
        }
        return;
    }

    ticketAdminDetailsEmpty?.classList.add('hidden');
    ticketAdminDetailsBody?.classList.remove('hidden');

    if (ticketAdminDetailsAvatar) {
        ticketAdminDetailsAvatar.src = buildUserAvatarUrl(admin.userId, admin.avatar);
        ticketAdminDetailsAvatar.alt = `${admin.displayName || admin.username || admin.userId || 'Staff member'} avatar`;
    }
    if (ticketAdminDetailsName) {
        ticketAdminDetailsName.textContent = admin.displayName || admin.username || admin.userId || 'Staff member';
    }
    if (ticketAdminDetailsMeta) {
        const metaParts = [];
        if (admin.username) {
            metaParts.push(`@${admin.username}`);
        }
        if (admin.userId) {
            metaParts.push(`ID: ${admin.userId}`);
        }
        ticketAdminDetailsMeta.textContent = metaParts.join(' • ') || '—';
    }
    if (ticketAdminDetailsTickets) {
        ticketAdminDetailsTickets.textContent = formatCount(admin.ticketCount) || '0';
    }
    if (ticketAdminDetailsAvgRating) {
        ticketAdminDetailsAvgRating.textContent = formatAverageRating(admin.averageRating);
    }
    if (ticketAdminDetailsRatingSamples) {
        const ratingHint = formatSampleHint(admin.ratingSamples, 'rating');
        ticketAdminDetailsRatingSamples.textContent = ratingHint;
        ticketAdminDetailsRatingSamples.classList.toggle('hidden', !ratingHint);
    }
    if (ticketAdminDetailsAvgResponse) {
        ticketAdminDetailsAvgResponse.textContent = formatAverageResponse(admin.averageResponseMs);
    }
    if (ticketAdminDetailsResponseSamples) {
        const responseHint = formatSampleHint(admin.responseSamples, 'ticket');
        ticketAdminDetailsResponseSamples.textContent = responseHint;
        ticketAdminDetailsResponseSamples.classList.toggle('hidden', !responseHint);
    }
    if (ticketAdminDetailsLatestRating) {
        ticketAdminDetailsLatestRating.textContent = formatSupportRating(admin.feedbackRating);
    }
    if (ticketAdminDetailsFeedback) {
        ticketAdminDetailsFeedback.textContent = admin.feedbackMessage || 'No feedback captured for this staff member.';
    }
    if (ticketAdminDetailsFeedbackMeta) {
        const feedbackMeta = [];
        if (admin.feedbackUserId) {
            feedbackMeta.push(`From ID: ${admin.feedbackUserId}`);
        }
        if (admin.feedbackSubmittedAt) {
            feedbackMeta.push(formatDateTime(admin.feedbackSubmittedAt));
        }
        const metaCopy = feedbackMeta.join(' • ');
        ticketAdminDetailsFeedbackMeta.textContent = metaCopy;
        ticketAdminDetailsFeedbackMeta.classList.toggle('hidden', !metaCopy);
    }
    if (ticketAdminDetailsCollectionsList) {
        const topCollections = Array.isArray(admin.topCollections) ? admin.topCollections.slice(0, 5) : [];
        if (!topCollections.length) {
            ticketAdminDetailsCollectionsList.innerHTML = '<div class="empty-state">No menu or button collections recorded for this staff member in this range.</div>';
        } else {
            ticketAdminDetailsCollectionsList.innerHTML = topCollections.map((collection, index) => `
                <div class="admin-collection-row">
                    <div class="admin-collection-row__info">
                        <span class="admin-collection-row__rank">${index + 1}</span>
                        <div>
                            <strong>${escapeHtml(collection.collectionName || 'Uncategorized')}</strong>
                            ${(() => {
                                const badges = [];
                                if (collection.collectionId) {
                                    badges.push(`<span class="admin-collection-row__meta">${escapeHtml(collection.collectionId)}</span>`);
                                }
                                if (collection.sourceType) {
                                    const label = collection.sourceType === 'button' ? 'Button panel' : 'Menu collection';
                                    badges.push(`<span class="admin-collection-row__meta">${escapeHtml(label)}</span>`);
                                }
                                return badges.join('');
                            })()}
                        </div>
                    </div>
                    <span class="badge subtle">${escapeHtml(formatCount(collection.count))}</span>
                </div>
            `).join('');
        }
    }
}

function ensureAdminFeedbackForSelection(admin) {
    if (!admin) {
        resetAdminFeedbackState();
        renderAdminFeedback();
        return;
    }
    if (state.adminFeedback.adminId !== admin.userId) {
        state.adminFeedback = createAdminFeedbackState({
            adminId: admin.userId,
            limit: state.adminFeedback?.limit || ADMIN_FEEDBACK_PAGE_LIMIT,
            loading: true
        });
        renderAdminFeedback();
        loadAdminFeedback({ adminId: admin.userId, page: 1 });
        return;
    }
    renderAdminFeedback();
}

function buildAdminFeedbackRow(entry) {
    const ratingValue = Number(entry?.rating);
    const ratingCopy = Number.isFinite(ratingValue) ? `${ratingValue.toFixed(2)} / 5` : '—';
    const messageCopy = entry?.message
        ? escapeHtml(entry.message).replace(/\n/g, '<br>')
        : '<span class="muted">No comments provided.</span>';
    const selectionCopy = (() => {
        const collection = entry?.collectionName;
        const option = entry?.optionLabel;
        const sourceType = entry?.sourceType === 'button'
            ? 'Button panel'
            : entry?.sourceType === 'menu'
                ? 'Menu dropdown'
                : null;
        if (!collection && !option && !sourceType) {
            return '<span class="muted">—</span>';
        }
        const lines = [];
        if (sourceType) {
            lines.push(`<span class="badge subtle">${escapeHtml(sourceType)}</span>`);
        }
        if (collection) {
            lines.push(`<strong>${escapeHtml(collection)}</strong>`);
        }
        if (option) {
            lines.push(`<span class="admin-collection-row__meta">${escapeHtml(option)}</span>`);
        }
        return lines.join('<br>');
    })();
    const submittedBy = entry?.userId
        ? `<code>${escapeHtml(entry.userId)}</code>`
        : '<span class="muted">Unknown member</span>';
    const submittedAt = entry?.submittedAt ? formatDateTime(entry.submittedAt) : '—';
    return `
        <tr>
            <td><span class="badge subtle">${escapeHtml(ratingCopy)}</span></td>
            <td>${messageCopy}</td>
            <td>${selectionCopy}</td>
            <td>${submittedBy}</td>
            <td>${escapeHtml(submittedAt)}</td>
        </tr>
    `;
}

function renderAdminFeedback() {
    if (!ticketAdminFeedbackBody) return;

    const setFeedbackMessage = (message) => {
        ticketAdminFeedbackBody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state">${escapeHtml(message)}</div>
                </td>
            </tr>
        `;
        if (ticketAdminFeedbackPageInfo) {
            ticketAdminFeedbackPageInfo.textContent = 'Page 1 of 1';
        }
        ticketAdminFeedbackPrev?.setAttribute('disabled', 'disabled');
        ticketAdminFeedbackNext?.setAttribute('disabled', 'disabled');
    };

    const selectedAdminId = state.selectedAdminId;
    const feedbackState = state.adminFeedback || createAdminFeedbackState();

    if (!selectedAdminId || feedbackState.adminId !== selectedAdminId) {
        setFeedbackMessage('Select a staff member to load feedback.');
        return;
    }

    if (feedbackState.loading) {
        setFeedbackMessage('Loading feedback...');
        return;
    }

    if (feedbackState.error) {
        setFeedbackMessage(feedbackState.error);
        return;
    }

    const entries = Array.isArray(feedbackState.entries) ? feedbackState.entries : [];
    const pages = Math.max(1, Number(feedbackState.pages) || 1);
    const page = Math.min(Math.max(Number(feedbackState.page) || 1, 1), pages);

    if (!entries.length) {
        ticketAdminFeedbackBody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state">No feedback recorded in this range.</div>
                </td>
            </tr>
        `;
    } else {
        ticketAdminFeedbackBody.innerHTML = entries.map((entry) => buildAdminFeedbackRow(entry)).join('');
    }

    if (ticketAdminFeedbackPageInfo) {
        ticketAdminFeedbackPageInfo.textContent = `Page ${page} of ${pages}`;
    }

    const hasPrev = page > 1;
    const hasNext = page < pages;
    if (hasPrev) {
        ticketAdminFeedbackPrev?.removeAttribute('disabled');
    } else {
        ticketAdminFeedbackPrev?.setAttribute('disabled', 'disabled');
    }
    if (hasNext) {
        ticketAdminFeedbackNext?.removeAttribute('disabled');
    } else {
        ticketAdminFeedbackNext?.setAttribute('disabled', 'disabled');
    }
}

function changeAdminFeedbackPage(delta) {
    if (!delta) return;
    if (state.adminFeedback.loading) return;
    const selectedAdminId = state.selectedAdminId;
    if (!selectedAdminId) return;
    const nextPage = (state.adminFeedback.page || 1) + delta;
    if (nextPage < 1 || nextPage > (state.adminFeedback.pages || 1)) return;
    state.adminFeedback = {
        ...state.adminFeedback,
        loading: true
    };
    renderAdminFeedback();
    loadAdminFeedback({ adminId: selectedAdminId, page: nextPage });
}

function renderTicketSettingsForm() {
    if (!ticketSettingsForm || !state.overview) return;
    const { settings } = state.overview;
    const elements = ticketSettingsForm.elements;
    if (!elements) return;
    setTicketSelectorFieldValue('accept_channel_id', settings?.accept_channel_id || '');
    setTicketSelectorFieldValue('save_category_id', settings?.save_category_id || '');
    setTicketSelectorFieldValue('create_category_id', settings?.create_category_id || '');
    setTicketSelectorFieldValue('log_channel_id', settings?.log_channel_id || '');
    setTicketSelectorFieldValue('support_id', settings?.support_id || []);
    setTicketSelectorFieldValue('manager_roles_id', settings?.manager_roles_id || []);
    elements.manager_users_id.value = joinIdList(settings?.manager_users_id);
    elements.supperior_content.value = settings?.supperior_content || '';
    elements.inferior_content.value = settings?.inferior_content || '';
    if (elements.ticket_system) {
        elements.ticket_system.value = settings?.ticket_system || '';
    }
    if (elements.ticket_name) {
        elements.ticket_name.value = typeof settings?.ticket_name === 'number' ? settings.ticket_name : '';
    }
    if (elements.form_system) {
        elements.form_system.checked = Boolean(settings?.form_system);
    }
    syncTicketSettingsBaseline();
}

function renderMenuCollections() {
    const collections = state.menuCollections || [];
    if (!menuList) {
        syncAdminSourceFilterOptions();
        return;
    }
    if (!collections.length) {
        menuList.innerHTML = '<div class="empty-state">No menu collections yet. Create your first one.</div>';
        if (menuForm) {
            menuForm.reset();
            menuForm.elements.collection_id.value = '';
        }
        renderMenuOptions([{ label: '', value: '', description: '', emoji: '', category: '', roles: [], inferiorContent: '', logchannel: '' }]);
        menuDeleteButton?.setAttribute('disabled', 'disabled');
        if (menuEditorTitle) {
            menuEditorTitle.textContent = 'Create menu collection';
        }
        if (menuEditorSubtitle) {
            menuEditorSubtitle.textContent = 'Define the dropdown label and routes.';
        }
        renderMenuPreview(null);
        renderMenuPreviewCollectionsDropdown();
        updateMenuCollectionLimitState(collections);
        syncMenuFormBaseline();
        syncAdminSourceFilterOptions();
        return;
    }
    menuList.innerHTML = collections.map((collection) => {
        const collectionId = String(collection.id);
        const isActive = String(state.selectedCollectionId) === collectionId;
        const helperCopy = collection.placeholder || 'Members select a ticket topic.';
        const ticketSystemLabel = formatTicketSystemLabel(collection.ticket_system);
        const managerSummary = formatCollectionManagerSummary(collection.manager_roles_id);
        const signalsMarkup = `
            <div class="menu-collection-card__signals">
                <span class="info-tag">System: ${escapeHtml(ticketSystemLabel)}</span>
                
            </div>
        `;
        return `
        <article class="menu-collection-card ${isActive ? 'active' : ''}" data-menu-id="${collectionId}" tabindex="0">
            <div class="menu-collection-card__header">
                ${buildCollectionEmojiBadge(collection.emoji)}
                <div>
                    <strong>${escapeHtml(collection.name || 'Untitled collection')}</strong>
                    <p class="menu-collection-card__meta">${escapeHtml(helperCopy)}</p>
                </div>
            </div>
            <footer class="menu-collection-card__footer">
                <span>${collection.options?.length || 0} options</span>
                
            </footer>
            ${signalsMarkup}
        </article>`;
    }).join('');
    const current = collections.find((collection) => String(collection.id) === String(state.selectedCollectionId)) || collections[0];
    state.selectedCollectionId = current?.id ? String(current.id) : null;
    populateMenuForm(current);
    populateTicketTableMenuFilters();
    renderMenuPreviewCollectionsDropdown();
    updateMenuCollectionLimitState(collections);
    syncAdminSourceFilterOptions();
}

function updateMenuCollectionLimitState(collections = state.menuCollections || []) {
    if (!menuAddButton) return;
    const atLimit = collections.length >= MENU_COLLECTION_LIMIT;
    menuAddButton.disabled = atLimit;
    if (atLimit) {
        menuAddButton.setAttribute('aria-disabled', 'true');
        menuAddButton.title = `You can create up to ${MENU_COLLECTION_LIMIT} menu collections.`;
    } else {
        menuAddButton.removeAttribute('aria-disabled');
        menuAddButton.removeAttribute('title');
    }
}

function renderButtonCollections() {
    const collections = state.buttonCollections || [];
    if (!buttonList) {
        syncAdminSourceFilterOptions();
        return;
    }
    if (!collections.length) {
        buttonList.innerHTML = '<div class="empty-state">No button collections yet. Create your first panel.</div>';
        if (buttonForm) {
            buttonForm.reset();
            if (buttonForm.elements.collection_id) {
                buttonForm.elements.collection_id.value = '';
            }
        }
        renderButtonOptions([]);
        setTicketSelectorFieldValue('ticket_system', [], 'button-collection');
        setTicketSelectorFieldValue('manager_roles_id', [], 'button-collection');
        buttonDeleteButton?.setAttribute('disabled', 'disabled');
        if (buttonEditorTitle) {
            buttonEditorTitle.textContent = 'Create button collection';
        }
        if (buttonEditorSubtitle) {
            buttonEditorSubtitle.textContent = 'Define the buttons and their destinations.';
        }
        renderButtonPreview(null);
        renderButtonPreviewCollectionDropdown();
        updateButtonCollectionLimitState(collections);
        syncButtonFormToggleStatus();
        syncButtonFormBaseline();
        populateTicketTableButtonFilters();
        syncAdminSourceFilterOptions();
        return;
    }
    buttonList.innerHTML = collections.map((collection) => {
        const collectionId = String(collection.id);
        const isActive = String(state.selectedButtonCollectionId) === collectionId;
        const helperCopy = `${collection.options?.length || 0} buttons`;
        const systemLabel = formatTicketSystemLabel(collection.ticket_system);
        const managerSummary = formatCollectionManagerSummary(collection.manager_roles_id);
        const formLabel = collection.form_system ? 'Form enabled' : 'Form disabled';
        return `
        <article class="menu-collection-card ${isActive ? 'active' : ''}" data-button-id="${collectionId}" tabindex="0">
            <div class="menu-collection-card__header">
                ${buildCollectionEmojiBadge(collection.emoji)}
                <div>
                    <strong>${escapeHtml(collection.name || 'Untitled panel')}</strong>
                    <p class="menu-collection-card__meta">${escapeHtml(helperCopy)}</p>
                </div>
            </div>
            <footer class="menu-collection-card__footer">
                <span>${escapeHtml(systemLabel)}</span>
                <span>${escapeHtml(managerSummary)}</span>
                <span>${escapeHtml(formLabel)}</span>
            </footer>
        </article>`;
    }).join('');
    const current = collections.find((collection) => String(collection.id) === String(state.selectedButtonCollectionId)) || collections[0];
    state.selectedButtonCollectionId = current?.id ? String(current.id) : null;
    populateButtonForm(current);
    renderButtonPreview(current);
    renderButtonPreviewCollectionDropdown(collections);
    updateButtonCollectionLimitState(collections);
    populateTicketTableButtonFilters();
    syncAdminSourceFilterOptions();
}

function updateButtonCollectionLimitState(collections = state.buttonCollections || []) {
    if (!buttonAddButton) return;
    const atLimit = collections.length >= BUTTON_COLLECTION_LIMIT;
    buttonAddButton.disabled = atLimit;
    if (atLimit) {
        buttonAddButton.setAttribute('aria-disabled', 'true');
    } else {
        buttonAddButton.removeAttribute('aria-disabled');
    }
    if (atLimit) {
        buttonAddButton.title = `You can create up to ${BUTTON_COLLECTION_LIMIT} button collections.`;
    } else {
        buttonAddButton.removeAttribute('title');
    }
}

function syncButtonFormToggleStatus() {
    if (!buttonFormToggleStatus || !buttonForm?.elements?.form_system) return;
    const isEnabled = Boolean(buttonForm.elements.form_system.checked);
    buttonFormToggleStatus.textContent = isEnabled ? 'Enabled' : 'Disabled';
    buttonFormToggleStatus.classList.toggle('is-enabled', isEnabled);
}

function renderButtonPreviewCollectionDropdown(collections = state.buttonCollections || []) {
    if (!buttonPreviewCollectionSelect) return;
    const selectedValue = state.selectedButtonCollectionId ? String(state.selectedButtonCollectionId) : '';
    if (!collections.length) {
        buttonPreviewCollectionSelect.innerHTML = '<option value="">No button collections yet</option>';
        buttonPreviewCollectionSelect.disabled = true;
        buttonPreviewCollectionSelect.value = '';
        return;
    }
    const options = collections.map((collection) => {
        const value = String(collection.id);
        const label = collection.name || 'Untitled panel';
        return `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;
    }).join('');
    buttonPreviewCollectionSelect.innerHTML = `<option value="">Select a collection</option>${options}`;
    buttonPreviewCollectionSelect.disabled = false;
    buttonPreviewCollectionSelect.value = selectedValue || '';
}

function selectButtonCollection(collectionId) {
    if (!collectionId) return;
    const normalized = String(collectionId);
    if (normalized === String(state.selectedButtonCollectionId)) return;
    state.selectedButtonCollectionId = normalized;
    renderButtonCollections();
}

function getSelectedButtonCollection() {
    if (!state.selectedButtonCollectionId) return null;
    return (state.buttonCollections || []).find((collection) => String(collection.id) === String(state.selectedButtonCollectionId)) || null;
}

function populateButtonForm(collection) {
    if (!buttonForm) return;
    const elements = buttonForm.elements;
    if (!elements) return;
    if (!collection) {
        buttonForm.reset();
        if (elements.collection_id) elements.collection_id.value = '';
        setTicketSelectorFieldValue('ticket_system', [], 'button-collection');
        setTicketSelectorFieldValue('manager_roles_id', [], 'button-collection');
        renderButtonOptions([]);
        renderButtonPreview(null);
        renderButtonPreviewCollectionDropdown();
        if (elements.form_system) elements.form_system.checked = false;
        syncButtonFormToggleStatus();
        buttonDeleteButton?.setAttribute('disabled', 'disabled');
        if (buttonEditorTitle) buttonEditorTitle.textContent = 'Create button collection';
        if (buttonEditorSubtitle) buttonEditorSubtitle.textContent = 'Define the buttons and their destinations.';
        syncButtonFormBaseline();
        return;
    }
    if (elements.collection_id) elements.collection_id.value = collection.id || '';
    if (elements.name) elements.name.value = collection.name || '';
    if (elements.ticket_system) {
        elements.ticket_system.value = collection.ticket_system || '';
    }
    if (elements.form_system) {
        elements.form_system.checked = Boolean(collection.form_system);
    }
    setTicketSelectorFieldValue('ticket_system', collection.ticket_system ? [collection.ticket_system] : [], 'button-collection');
    const managerRoles = Array.isArray(collection.manager_roles_id) ? collection.manager_roles_id : [];
    if (elements.manager_roles_id) {
        elements.manager_roles_id.value = managerRoles.join('\n');
    }
    setTicketSelectorFieldValue('manager_roles_id', managerRoles, 'button-collection');
    renderButtonOptions(collection.options || []);
    buttonDeleteButton?.removeAttribute('disabled');
    if (buttonEditorTitle) {
        buttonEditorTitle.textContent = collection.name || 'Button collection';
    }
    if (buttonEditorSubtitle) {
        buttonEditorSubtitle.textContent = `${collection.options?.length || 0} buttons configured.`;
    }
    renderButtonPreview(collection);
    renderButtonPreviewCollectionDropdown();
    syncButtonFormToggleStatus();
    syncButtonFormBaseline();
}

function renderButtonOptions(options = []) {
    if (!buttonOptionsContainer) return;
    const optionCount = Array.isArray(options) ? options.length : 0;
    const normalizedOptions = optionCount ? options : [{ label: '', description: '', style: 'Secondary', emoji: '', category: '', roles: [], logchannel: '', inferiorContent: '', internalImage: '', ticket_name: '', claim_ticket_name: '', close_ticket_name: '', count: 0 }];
    destroyTicketSelectors(buttonOptionsContainer);
    buttonOptionsContainer.innerHTML = normalizedOptions.map((option, index) => {
        const roles = Array.isArray(option.roles) ? option.roles : [];
        const emojiValue = formatEmojiValueForInput(option.emoji);
        const styleValue = normalizeButtonStyleInput(option.style);
        const styleOptions = BUTTON_STYLE_CHOICES.map((style) => {
            const selected = style === styleValue ? ' selected' : '';
            return `<option value="${escapeHtml(style)}"${selected}>${escapeHtml(style)}</option>`;
        }).join('');
        const rolesValue = stringifyRoleFieldValue(roles);
        const ticketsOpened = Number.isFinite(option.count) ? Number(option.count) : 0;
        return `
        <div class="menu-option-row" data-button-option-id="${escapeHtml(option.id || '')}" data-option-count="${ticketsOpened}" data-option-index="${index}">
            <input type="hidden" data-field="internalImage" value="${escapeHtml(option.internalImage || '')}">
            ${renderTicketDisplayControls(option)}
            <div class="menu-option-grid">
                <label>
                    <span>Label</span>
                    <input type="text" data-field="label" value="${escapeHtml(option.label || '')}" required>
                </label>
                <label>
                    <span>Description</span>
                    <input type="text" data-field="description" value="${escapeHtml(option.description || '')}">
                </label>
            </div>
            <div class="menu-option-meta-grid">
                <label>
                    <span>Button style</span>
                    <select data-field="style">${styleOptions}</select>
                </label>
                <label>
                    <span>Emoji</span>
                    ${buildMenuEmojiPickerMarkup(emojiValue)}
                </label>
            </div>
            <label class="form-field">
                <span>Creation category</span>
                <small class="field-hint">Leave empty to inherit the global category.</small>
                <div class="ticket-selector" data-ticket-selector data-selector-scope="button-option" data-selector-field="category" data-selector-type="categories" data-selector-mode="single" data-selector-placeholder="Follow global category">
                    <input type="hidden" data-field="category" value="${escapeHtml(option.category || '')}">
                    <div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0" aria-expanded="false">Follow global category</div>
                    <div class="ticket-selector__header">
                        <input type="text" class="ticket-selector__search" data-selector-search placeholder="Search categories" autocomplete="off">
                        <button type="button" class="ticket-selector__clear" data-selector-clear>Inherit global</button>
                    </div>
                    <div class="ticket-selector__list" data-selector-list aria-hidden="true">
                        <div class="command-hint">Categories will load shortly.</div>
                    </div>
                </div>
            </label>
            <label class="form-field">
                <span>Allowed roles (optional)</span>
                <div class="ticket-selector" data-ticket-selector data-selector-scope="button-option" data-selector-field="roles" data-selector-type="roles" data-selector-mode="multi" data-selector-storage="json" data-selector-placeholder="Everyone can press">
                    <input type="hidden" data-field="roles" value='${escapeHtml(rolesValue)}'>
                    <div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0" aria-expanded="false">Everyone can press</div>
                    <div class="ticket-selector__header">
                        <input type="text" class="ticket-selector__search" data-selector-search placeholder="Search roles" autocomplete="off">
                        <button type="button" class="ticket-selector__clear" data-selector-clear>Clear</button>
                    </div>
                    <div class="ticket-selector__list" data-selector-list aria-hidden="true">
                        <div class="command-hint">Roles will load shortly.</div>
                    </div>
                </div>
            </label>
            <label class="form-field">
                <span>Log channel override</span>
                <small class="field-hint">Leave empty to inherit the global log channel.</small>
                <div class="ticket-selector" data-ticket-selector data-selector-scope="button-option" data-selector-field="logchannel" data-selector-type="channels" data-selector-mode="single" data-selector-placeholder="Follow global log channel">
                    <input type="hidden" data-field="logchannel" value="${escapeHtml(option.logchannel || '')}">
                    <div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0" aria-expanded="false">Follow global log channel</div>
                    <div class="ticket-selector__header">
                        <input type="text" class="ticket-selector__search" data-selector-search placeholder="Search channels" autocomplete="off">
                        <button type="button" class="ticket-selector__clear" data-selector-clear>Inherit global</button>
                    </div>
                    <div class="ticket-selector__list" data-selector-list aria-hidden="true">
                        <div class="command-hint">Channels will load shortly.</div>
                    </div>
                </div>
            </label>
            <label class="form-field">
                <span>Inferior content</span>
                <textarea rows="2" data-field="inferiorContent">${escapeHtml(option.inferiorContent || '')}</textarea>
            </label>
            <label class="form-field">
                <span>Ticket name template (optional)</span>
                <small class="field-hint">Supports {reason}, {user}, {count}.</small>
                <input type="text" data-field="ticket_name" value="${escapeHtml(option.ticket_name || '')}" placeholder="tc-{count}-{user}">
            </label>
            <label class="form-field">
                <span>Claim name template (optional)</span>
                <small class="field-hint">Supports {reason}, {user}, {count}, {admin}, {server}.</small>
                <input type="text" data-field="claim_ticket_name" value="${escapeHtml(option.claim_ticket_name || '')}" placeholder="claim-{count}-{admin}">
            </label>
            <label class="form-field">
                <span>Close name template (optional)</span>
                <small class="field-hint">Uses same aliases; falls back to ticket template.</small>
                <input type="text" data-field="close_ticket_name" value="${escapeHtml(option.close_ticket_name || '')}" placeholder="closed-{count}-{admin}">
            </label>
            ${buildOptionToggleRow(option)}
            <div class="menu-option-actions">
                <button type="button" class="menu-action-button menu-action-button--danger" data-action="remove-button-option">Remove</button>
            </div>
        </div>`;
    }).join('');
    updateButtonOptionLimitState(normalizedOptions.length);
    refreshMenuEmojiControls(buttonOptionsContainer);
    initTicketSelectors(buttonOptionsContainer);
}

function getCurrentButtonOptionCount() {
    if (!buttonOptionsContainer) return 0;
    return buttonOptionsContainer.querySelectorAll('.menu-option-row').length;
}

function updateButtonOptionLimitState(optionCount = getCurrentButtonOptionCount()) {
    if (!buttonOptionAdd) return;
    const atLimit = optionCount >= BUTTON_OPTION_LIMIT;
    buttonOptionAdd.disabled = atLimit;
    if (atLimit) {
        buttonOptionAdd.setAttribute('aria-disabled', 'true');
    } else {
        buttonOptionAdd.removeAttribute('aria-disabled');
    }
    if (atLimit) {
        buttonOptionAdd.title = `You can add up to ${BUTTON_OPTION_LIMIT} buttons per collection.`;
    } else {
        buttonOptionAdd.removeAttribute('title');
    }
}

function extractButtonOptionFromRow(row) {
    if (!row) return null;
    const getValue = (selector) => row.querySelector(selector)?.value?.trim() || '';
    const emojiField = row.querySelector('input[data-field="emoji"]');
    const rolesField = row.querySelector('input[data-field="roles"]');
    const feedbackToggle = row.querySelector('input[data-field="sendFeedback"]');
    const logToggle = row.querySelector('input[data-field="sendLog"]');
    const displayTypeInput = row.querySelector('input[data-field="displayType"]');
    const embedInput = row.querySelector('input[data-field="embed"]');
    const displayType = displayTypeInput?.value === 'embed' ? 'embed' : 'image';
    const embed = displayType === 'embed' ? parseTicketEmbed(embedInput?.value) : null;
    return {
        id: row.dataset.buttonOptionId || undefined,
        label: getValue('[data-field="label"]'),
        description: getValue('[data-field="description"]'),
        style: getValue('[data-field="style"]') || 'Secondary',
        emoji: emojiField?.value?.trim() || '',
        category: getValue('input[data-field="category"]'),
        roles: parseRoleFieldValue(rolesField?.value || '[]'),
        logchannel: getValue('input[data-field="logchannel"]'),
        displayType,
        embed,
        inferiorContent: getValue('[data-field="inferiorContent"]'),
        internalImage: getValue('[data-field="internalImage"]'),
        ticket_name: getValue('[data-field="ticket_name"]'),
        claim_ticket_name: getValue('[data-field="claim_ticket_name"]'),
        close_ticket_name: getValue('[data-field="close_ticket_name"]'),
        sendFeedback: feedbackToggle ? feedbackToggle.checked : true,
        sendLog: logToggle ? logToggle.checked : true,
        count: Number(row.dataset.optionCount) || 0
    };
}

function collectButtonOptions() {
    return Array.from(buttonOptionsContainer?.querySelectorAll('.menu-option-row') || [])
        .map((row) => extractButtonOptionFromRow(row))
        .filter((option) => option && option.label?.trim());
}

function mapButtonOptionsForSave(options = []) {
    const limitedOptions = Array.isArray(options) ? options.slice(0, BUTTON_OPTION_LIMIT) : [];
    return limitedOptions.map((option) => {
        const label = option?.label?.trim();
        if (!label) return null;
        const description = typeof option.description === 'string' ? option.description.trim() : '';
        const inferiorContent = typeof option.inferiorContent === 'string' ? option.inferiorContent.trim() : '';
        const internalImage = typeof option.internalImage === 'string' ? option.internalImage.trim() : '';
        const normalizedRoles = Array.isArray(option.roles) ? option.roles.map((role) => String(role)).filter(Boolean) : [];
        const normalizedCategory = option.category?.trim() || '';
        const normalizedLogChannel = option.logchannel?.trim() || '';
        const displayType = option.displayType === 'embed' ? 'embed' : 'image';
        const embed = displayType === 'embed' ? normalizeTicketEmbed(option.embed) : null;
        return {
            id: option.id || generateRandomNumericId(),
            label,
            description: description || null,
            emoji: normalizeEmojiPayloadFromInput(option.emoji),
            style: normalizeButtonStyleInput(option.style),
            roles: normalizedRoles,
            category: normalizedCategory || null,
            logchannel: normalizedLogChannel || null,
            displayType,
            embed,
            inferiorContent: inferiorContent || null,
            internalImage: internalImage || null,
            ticket_name: option.ticket_name?.trim() ? option.ticket_name.trim() : null,
            claim_ticket_name: option.claim_ticket_name?.trim() ? option.claim_ticket_name.trim() : null,
            close_ticket_name: option.close_ticket_name?.trim() ? option.close_ticket_name.trim() : null,
            sendFeedback: option.sendFeedback === false ? false : true,
            sendLog: option.sendLog === false ? false : true,
            count: Number.isFinite(option.count) ? Number(option.count) : 0
        };
    }).filter(Boolean);
}

function serializeButtonForm() {
    if (!buttonForm) return '';
    const elements = buttonForm.elements;
    const managerRoles = parseIdList(elements.manager_roles_id?.value || '').map((entry) => String(entry));
    managerRoles.sort();
    const payload = {
        id: elements.collection_id?.value || '',
        name: elements.name?.value || '',
        ticket_system: elements.ticket_system?.value || '',
        form_system: Boolean(elements.form_system?.checked),
        manager_roles_id: managerRoles,
        options: collectButtonOptions()
    };
    return JSON.stringify(payload);
}

function setButtonFormDirty(nextDirty) {
    buttonFormDirty = Boolean(nextDirty);
    if (buttonChangeBar) {
        buttonChangeBar.classList.toggle('active', buttonFormDirty);
        buttonChangeBar.setAttribute('aria-hidden', String(!buttonFormDirty));
    }
    if (buttonChangeSave) {
        buttonChangeSave.disabled = !buttonFormDirty;
    }
    if (buttonChangeCancel) {
        buttonChangeCancel.disabled = !buttonFormDirty;
    }
}

function syncButtonFormBaseline() {
    buttonFormBaseline = serializeButtonForm();
    setButtonFormDirty(false);
}

function handleButtonFormChange() {
    const snapshot = serializeButtonForm();
    setButtonFormDirty(snapshot !== buttonFormBaseline);
    if (buttonForm) {
        const elements = buttonForm.elements;
        const draftCollection = {
            id: elements.collection_id?.value || 'draft',
            name: elements.name?.value || '',
            form_system: Boolean(elements.form_system?.checked),
            options: collectButtonOptions()
        };
        renderButtonPreview(draftCollection);
    }
}

function renderButtonPreview(collection) {
    if (!buttonPreviewCard) return;
    if (buttonPreviewGuildName) {
        buttonPreviewGuildName.textContent = state.guild?.name || 'Your server';
    }
    if (buttonPreviewAvatar) {
        const guildName = state.guild?.name || 'Your server';
        const avatarUrl = buildGuildIconUrl(state.guild?.id, state.guild?.icon);
        buttonPreviewAvatar.src = avatarUrl;
        buttonPreviewAvatar.alt = `${guildName} icon`;
    }
    if (!collection) {
        if (buttonPreviewMessage) {
            buttonPreviewMessage.textContent = 'Select a button collection to see how it will appear to members.';
        }
        if (buttonPreviewActions) {
            buttonPreviewActions.innerHTML = '';
        }
        if (buttonPreviewReply) {
            buttonPreviewReply.classList.add('hidden');
        }
        buttonPreviewOptionLookup.clear();
        buttonPreviewActiveOptionId = '';
        return;
    }
    if (buttonPreviewMessage) {
        buttonPreviewMessage.textContent = `Members will see the "${collection.name || 'button panel'}" buttons like this.`;
    }
    renderButtonPreviewActions(collection);
    if (buttonPreviewReply) {
        buttonPreviewReply.classList.add('hidden');
    }
}

function renderButtonPreviewActions(collection) {
    if (!buttonPreviewActions) return;
    const options = Array.isArray(collection?.options) ? collection.options.filter((option) => option && option.label) : [];
    buttonPreviewOptionLookup = new Map();
    buttonPreviewActiveOptionId = '';
    if (!options.length) {
        buttonPreviewActions.innerHTML = '<div class="empty-state">Add buttons to preview this panel.</div>';
        return;
    }
    buttonPreviewActions.innerHTML = options.map((option) => {
        const optionId = String(option.id || generateRandomNumericId());
        buttonPreviewOptionLookup.set(optionId, option);
        const label = escapeHtml(option.label || 'Button');
        const styleClass = getButtonStyleClass(option.style);
        const emojiMarkup = buildButtonPreviewEmojiMarkup(option.emoji);
        const labelMarkup = `<span class="discord-button__label">${label}</span>`;
        const content = emojiMarkup ? `${emojiMarkup}${labelMarkup}` : labelMarkup;
        return `<button type="button" class="discord-button ${styleClass}" data-preview-button="${escapeHtml(optionId)}">${content}</button>`;
    }).join('');
}

function handleButtonPreviewSelection(optionId) {
    if (!buttonPreviewReply) return;
    if (!optionId) {
        buttonPreviewReply.classList.add('hidden');
        buttonPreviewActiveOptionId = '';
        return;
    }
    const option = buttonPreviewOptionLookup.get(optionId);
    if (!option) {
        buttonPreviewReply.classList.add('hidden');
        buttonPreviewActiveOptionId = '';
        return;
    }
    buttonPreviewReply.classList.remove('hidden');
    if (buttonPreviewReplyText) {
        const summary = option.description?.trim() || 'Our support team will reply shortly.';
        buttonPreviewReplyText.textContent = `${option.label || 'Ticket'} • ${summary}`;
    }
    if (buttonPreviewInferior) {
        buttonPreviewInferior.textContent = formatInferiorContentForDisplay(option.inferiorContent);
    }
    buttonPreviewActiveOptionId = optionId;
    buttonPreviewActions?.querySelectorAll('[data-preview-button]').forEach((button) => {
        button.classList.toggle('active', button.dataset.previewButton === optionId);
    });
}

function buildCollectionEmojiBadge(value = '') {
    const emoji = resolveEmojiFromValue(value);
    if (emoji) {
        const url = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`);
        const name = escapeHtml(emoji.name || 'emoji');
        return `<span class="menu-collection-card__emoji"><img src="${url}" alt=":${name}:" loading="lazy"></span>`;
    }
    return '<span class="menu-collection-card__emoji"><span>?</span></span>';
}

function buildButtonPreviewEmojiMarkup(value) {
    const normalizedValue = formatEmojiValueForInput(value);
    if (!normalizedValue) return '';
    const emoji = resolveEmojiFromValue(value);
    if (emoji?.id) {
        const url = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`);
        const name = escapeHtml(emoji.name || 'emoji');
        return `<span class="discord-button__emoji"><img src="${url}" alt=":${name}:" loading="lazy"></span>`;
    }
    return `<span class="discord-button__emoji">${escapeHtml(normalizedValue)}</span>`;
}

function selectMenuCollection(collectionId) {
    if (!collectionId) return;
    const normalized = String(collectionId);
    if (normalized === String(state.selectedCollectionId)) return;
    state.selectedCollectionId = normalized;
    renderMenuCollections();
}

function getSelectedMenuCollection() {
    if (!state.selectedCollectionId) return null;
    return (state.menuCollections || []).find((collection) => String(collection.id) === String(state.selectedCollectionId)) || null;
}

function renderMenuPreviewCollectionsDropdown() {
    if (!menuPreviewCollectionSelect) return;
    const collections = state.menuCollections || [];
    const selectedValue = state.selectedCollectionId ? String(state.selectedCollectionId) : '';
    const emptyCopy = 'Add a collection to preview';
    if (!collections.length) {
        menuPreviewCollectionSelect.innerHTML = '<option value="">No menu collections yet</option>';
        menuPreviewCollectionSelect.disabled = true;
        renderMenuPreviewCollectionDiscordSelect([], '', emptyCopy);
        resetMenuPreviewOptionSelect(emptyCopy);
        return;
    }
    const options = collections.map((collection) => {
        const value = String(collection.id);
        const label = collection.name || 'Untitled collection';
        return `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;
    }).join('');
    menuPreviewCollectionSelect.innerHTML = `<option value="">Select a collection</option>${options}`;
    menuPreviewCollectionSelect.disabled = false;
    menuPreviewCollectionSelect.value = selectedValue || '';
    renderMenuPreviewCollectionDiscordSelect(collections, selectedValue);
}

function renderMenuPreviewCollectionDiscordSelect(collections = [], activeCollectionId = '', emptyCopy = 'Add a collection to preview') {
    if (!menuPreviewCollectionDiscordSelectHost) return;
    const placeholderText = 'Select a collection';
    const total = collections.length;
    const optionMarkup = collections
        .map((collection) => {
            const optionId = String(collection.id);
            const emojiMarkup = buildMenuPreviewEmojiImage(collection.emoji);
            const label = escapeHtml(collection.name || 'Untitled collection');
            return `
                <button type="button" class="discord-select__option" data-collection-select-option="${escapeHtml(optionId)}" role="option" aria-selected="false">
                    ${emojiMarkup ? `<span class="discord-select__option-emoji">${emojiMarkup}</span>` : ''}
                    <span class="discord-select__option-text">
                        <span class="discord-select__option-label">${label}</span>
                    </span>
                    <span class="discord-select__option-check" aria-hidden="true"></span>
                </button>
            `;
        })
        .join('');
    const disabledClass = total ? '' : ' is-disabled';
    const dropdownContent = optionMarkup || `<div class="discord-select__empty">${escapeHtml(emptyCopy)}</div>`;
    const metaValue = total > 0 ? `0/${total}` : '0/0';
    menuPreviewCollectionDiscordSelectHost.innerHTML = `
        <div class="discord-select${disabledClass}" data-collection-select data-collection-select-placeholder="${escapeHtml(placeholderText)}" data-collection-select-total="${total}">
            <button type="button" class="discord-select__trigger" data-collection-select-trigger aria-haspopup="listbox" aria-expanded="false">
                <span class="discord-select__value" data-collection-select-label>${escapeHtml(placeholderText)}</span>
                <span class="discord-select__chevron" aria-hidden="true"></span>
            </button>
            
            <div class="discord-select__dropdown" data-collection-select-dropdown hidden role="listbox">
                ${dropdownContent}
            </div>
        </div>
    `;
    menuPreviewCollectionDiscordSelectElement = menuPreviewCollectionDiscordSelectHost.querySelector('[data-collection-select]');
    ensureMenuPreviewCollectionDiscordSelectHandlers();
    setMenuPreviewCollectionDiscordSelection(activeCollectionId);
}

function ensureMenuPreviewCollectionDiscordSelectHandlers() {
    if (menuPreviewCollectionDiscordSelectHandlersBound || !menuPreviewCollectionDiscordSelectHost) return;
    menuPreviewCollectionDiscordSelectHost.addEventListener('click', handleMenuPreviewCollectionDiscordSelectClick);
    document.addEventListener('click', handleMenuPreviewCollectionDiscordSelectOutsideClick);
    document.addEventListener('keydown', handleMenuPreviewCollectionDiscordSelectKeydown);
    menuPreviewCollectionDiscordSelectHandlersBound = true;
}

function handleMenuPreviewCollectionDiscordSelectClick(event) {
    if (!menuPreviewCollectionDiscordSelectHost?.contains(event.target)) return;
    if (!menuPreviewCollectionDiscordSelectElement || menuPreviewCollectionDiscordSelectElement.classList.contains('is-disabled')) return;

    const trigger = event.target.closest('[data-collection-select-trigger]');
    if (trigger) {
        event.preventDefault();
        if (menuPreviewCollectionDiscordSelectElement.classList.contains('is-open')) {
            closeMenuPreviewCollectionDiscordSelect(menuPreviewCollectionDiscordSelectElement);
        } else {
            openMenuPreviewCollectionDiscordSelect(menuPreviewCollectionDiscordSelectElement);
        }
        return;
    }

    const optionButton = event.target.closest('[data-collection-select-option]');
    if (optionButton) {
        event.preventDefault();
        const optionId = optionButton.dataset.collectionSelectOption || '';
        setMenuPreviewCollectionDiscordSelection(optionId, { propagate: true });
        closeMenuPreviewCollectionDiscordSelect(menuPreviewCollectionDiscordSelectElement);
    }
}

function handleMenuPreviewCollectionDiscordSelectOutsideClick(event) {
    if (!menuPreviewCollectionDiscordSelectElement?.classList.contains('is-open')) return;
    if (menuPreviewCollectionDiscordSelectHost?.contains(event.target)) return;
    closeMenuPreviewCollectionDiscordSelect(menuPreviewCollectionDiscordSelectElement);
}

function handleMenuPreviewCollectionDiscordSelectKeydown(event) {
    if (event.key !== 'Escape') return;
    if (!menuPreviewCollectionDiscordSelectElement?.classList.contains('is-open')) return;
    closeMenuPreviewCollectionDiscordSelect(menuPreviewCollectionDiscordSelectElement);
}

function openMenuPreviewCollectionDiscordSelect(selectEl) {
    if (!selectEl || selectEl.classList.contains('is-disabled')) return;
    const dropdown = selectEl.querySelector('[data-collection-select-dropdown]');
    const trigger = selectEl.querySelector('[data-collection-select-trigger]');
    selectEl.classList.add('is-open');
    if (dropdown) dropdown.hidden = false;
    trigger?.setAttribute('aria-expanded', 'true');
}

function closeMenuPreviewCollectionDiscordSelect(selectEl) {
    if (!selectEl) return;
    const dropdown = selectEl.querySelector('[data-collection-select-dropdown]');
    const trigger = selectEl.querySelector('[data-collection-select-trigger]');
    selectEl.classList.remove('is-open');
    if (dropdown) dropdown.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
}

function setMenuPreviewCollectionDiscordSelection(collectionId, { propagate = false } = {}) {
    if (!menuPreviewCollectionDiscordSelectElement) return;
    const normalized = collectionId ? String(collectionId) : '';
    const options = menuPreviewCollectionDiscordSelectElement.querySelectorAll('[data-collection-select-option]');
    let matched = null;
    options.forEach((option) => {
        const isSelected = normalized && option.dataset.collectionSelectOption === normalized;
        option.classList.toggle('is-selected', isSelected);
        option.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        if (isSelected) {
            matched = option;
        }
    });

    const labelEl = menuPreviewCollectionDiscordSelectElement.querySelector('[data-collection-select-label]');
    const placeholder = menuPreviewCollectionDiscordSelectElement.dataset.collectionSelectPlaceholder || 'Select a collection';
    if (labelEl) {
        if (matched) {
            const labelText = matched.querySelector('.discord-select__option-label')?.textContent?.trim() || placeholder;
            labelEl.textContent = labelText;
            menuPreviewCollectionDiscordSelectElement.classList.add('has-selection');
        } else {
            labelEl.textContent = placeholder;
            menuPreviewCollectionDiscordSelectElement.classList.remove('has-selection');
        }
    }

    const metaEl = menuPreviewCollectionDiscordSelectElement.querySelector('[data-collection-select-meta]');
    if (metaEl) {
        const total = Number(menuPreviewCollectionDiscordSelectElement.dataset.collectionSelectTotal) || options.length || 0;
        const selectedCount = matched ? 1 : 0;
        metaEl.textContent = total > 0 ? `${selectedCount}/${total}` : '0/0';
    }

    if (propagate && menuPreviewCollectionSelect) {
        const shouldDispatch = menuPreviewCollectionSelect.value !== normalized;
        if (shouldDispatch) {
            menuPreviewCollectionSelect.value = normalized;
            menuPreviewCollectionSelect.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }
}

function resetMenuPreviewOptionSelect(message = 'Select a collection first', { skipDiscord = false } = {}) {
    if (!menuPreviewOptionSelect) return;
    menuPreviewOptionLookup = new Map();
    menuPreviewOptionSelect.innerHTML = `<option value="">${escapeHtml(message)}</option>`;
    menuPreviewOptionSelect.disabled = true;
    menuPreviewOptionSelect.value = '';
    if (menuPreviewOptionList) {
        menuPreviewOptionList.innerHTML = '';
        menuPreviewOptionList.classList.add('hidden');
    }
    if (!skipDiscord) {
        renderMenuPreviewDiscordSelect(null, [], '', message);
    }
    updateMenuPreviewReply('');
}

function formatPreviewEmojiText(value = '') {
    const emoji = resolveEmojiFromValue(value);
    if (emoji?.name) {
        return `:${emoji.name}: `;
    }
    if (typeof value === 'string' && value.trim()) {
        return `${value.trim()} `;
    }
    return '';
}

function formatPreviewOptionDisplay(option) {
    if (!option) return 'Untitled option';
    const emojiPart = option.emoji ? formatPreviewEmojiText(option.emoji) : '';
    const labelPart = option.label || 'Untitled option';
    const descriptionPart = option.description ? ` — ${option.description}` : '';
    return escapeHtml(`${emojiPart}${labelPart}${descriptionPart}`.trim());
}

function sanitizeCodeBlockContent(content = '') {
    return String(content || '').replace(/```/g, '`' + '\u200b' + '``');
}

function formatInferiorContentForDisplay(content) {
    if (!content) {
        return '\nافتراضية (لا توجد رسالة مخصصة)\n';
    }
    const sanitized = sanitizeCodeBlockContent(content);
    return `\n${sanitized}\n`;
}

function buildMenuPreviewEmojiIcon(value = '', fallbackSeed = '') {
    const emoji = resolveEmojiFromValue(value);
    if (emoji) {
        const url = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`);
        const name = escapeHtml(emoji.name || 'emoji');
        return `<img src="${url}" alt=":${name}:" loading="lazy">`;
    }
    const trimmed = String(fallbackSeed || '').trim();
    const firstChar = trimmed ? trimmed[0] : '?';
    const safeChar = /[A-Za-z0-9]/.test(firstChar) ? firstChar.toUpperCase() : '?';
    return `<span>${escapeHtml(safeChar)}</span>`;
}

function renderMenuPreviewCollectionEmoji(collection) {
    if (!menuPreviewCollectionEmoji) return;
    if (!collection) {
        menuPreviewCollectionEmoji.innerHTML = '<span>Select a collection to preview its emoji.</span>';
        return;
    }
    const emojiMarkup = buildMenuPreviewEmojiIcon(collection.emoji, collection.name || 'Collection');
    const label = escapeHtml(collection.name || 'Untitled collection');
    const helperCopy = collection.emoji
        ? 'Shown next to the dropdown label in Discord.'
        : 'Add an emoji to help members recognize this dropdown.';
    menuPreviewCollectionEmoji.innerHTML = `
        ${emojiMarkup}
        <div>
            <strong>${label}</strong>
            <p>${escapeHtml(helperCopy)}</p>
        </div>
    `;
}

function renderMenuPreviewOptionList(descriptors = [], activeOptionId = '') {
    if (!menuPreviewOptionList) return;
    if (!descriptors.length) {
        menuPreviewOptionList.innerHTML = '';
        menuPreviewOptionList.classList.add('hidden');
        return;
    }
    const normalized = activeOptionId ? String(activeOptionId) : '';
    menuPreviewOptionList.innerHTML = descriptors
        .map(({ option, optionId }) => {
            const hasEmoji = Boolean(option.emoji);
            const iconMarkup = hasEmoji
                ? `<span class="menu-preview-option__icon">${buildMenuPreviewEmojiIcon(option.emoji, option.label || option.value || 'Option')}</span>`
                : '';
            const description = option.description ? `<p class="menu-preview-option__description">${escapeHtml(option.description)}</p>` : '';
            const activeClass = optionId === normalized ? ' active' : '';
            return `
                <button type="button" class="menu-preview-option${activeClass}" data-preview-option="${escapeHtml(optionId)}">
                    ${iconMarkup}
                    <div class="menu-preview-option__body">
                        <span class="menu-preview-option__label">${escapeHtml(option.label || 'Untitled option')}</span>
                        ${description || ''}
                    </div>
                </button>
            `;
        })
        .join('');
    menuPreviewOptionList.classList.remove('hidden');
}

function setActivePreviewOptionCard(optionId) {
    if (!menuPreviewOptionList) return;
    const normalized = optionId ? String(optionId) : '';
    menuPreviewOptionList.querySelectorAll('[data-preview-option]').forEach((button) => {
        button.classList.toggle('active', button.dataset.previewOption === normalized);
    });
}

function renderMenuPreviewDiscordSelect(collection, descriptors = [], activeOptionId = '', emptyMessage = 'Select a collection first') {
    if (!menuPreviewDiscordSelectHost) return;
    const { min: minSelections, max: maxSelections } = getMenuValueRange(collection);
    const placeholderText = escapeHtml(collection?.placeholder || 'Select an option');
    const emptyText = escapeHtml(emptyMessage || placeholderText);
    const hasOptions = Boolean(collection && descriptors.length);

    if (!hasOptions) {
        const disabledPlaceholder = emptyText;
        menuPreviewDiscordSelectHost.innerHTML = `
            <div class="discord-select is-disabled" data-ticket-select data-ticket-select-placeholder="${disabledPlaceholder}" data-ticket-select-min="${minSelections}" data-ticket-select-max="${maxSelections}">
                <button type="button" class="discord-select__trigger" data-ticket-select-trigger disabled aria-haspopup="listbox" aria-expanded="false">
                    <span class="discord-select__value" data-ticket-select-label>${emptyText}</span>
                    <span class="discord-select__chevron" aria-hidden="true"></span>
                </button>
                
                <div class="discord-select__dropdown" data-ticket-select-dropdown hidden role="listbox">
                    <div class="discord-select__empty">${emptyText}</div>
                </div>
            </div>
        `;
        menuPreviewDiscordSelectElement = menuPreviewDiscordSelectHost.querySelector('[data-ticket-select]');
        ensureMenuPreviewDiscordSelectHandlers();
        return;
    }

    const optionMarkup = descriptors.map(({ option, optionId }) => {
        const emojiMarkup = buildMenuPreviewEmojiImage(option.emoji);
        const label = escapeHtml(option.label || 'Option');
        const description = option.description ? escapeHtml(option.description) : '';
        return `
            <button type="button" class="discord-select__option" data-ticket-select-option="${escapeHtml(optionId)}" role="option" aria-selected="false">
                ${emojiMarkup ? `<span class="discord-select__option-emoji">${emojiMarkup}</span>` : ''}
                <span class="discord-select__option-text">
                    <span class="discord-select__option-label">${label}</span>
                    ${description ? `<span class="discord-select__option-description">${description}</span>` : ''}
                </span>
                <span class="discord-select__option-check" aria-hidden="true"></span>
            </button>
        `;
    }).join('');

    menuPreviewDiscordSelectHost.innerHTML = `
        <div class="discord-select" data-ticket-select data-ticket-select-placeholder="${placeholderText}" data-ticket-select-min="${minSelections}" data-ticket-select-max="${maxSelections}">
            <button type="button" class="discord-select__trigger" data-ticket-select-trigger aria-haspopup="listbox" aria-expanded="false">
                <span class="discord-select__value" data-ticket-select-label>${placeholderText}</span>
                <span class="discord-select__chevron" aria-hidden="true"></span>
            </button>
            
            <div class="discord-select__dropdown" data-ticket-select-dropdown hidden role="listbox">
                ${optionMarkup || `<div class="discord-select__empty">${emptyText}</div>`}
            </div>
        </div>
    `;
    menuPreviewDiscordSelectElement = menuPreviewDiscordSelectHost.querySelector('[data-ticket-select]');
    ensureMenuPreviewDiscordSelectHandlers();
    setMenuPreviewDiscordSelectSelection(activeOptionId);
}

function ensureMenuPreviewDiscordSelectHandlers() {
    if (menuPreviewDiscordSelectHandlersBound || !menuPreviewDiscordSelectHost) return;
    menuPreviewDiscordSelectHost.addEventListener('click', handleMenuPreviewDiscordSelectClick);
    document.addEventListener('click', handleMenuPreviewDiscordSelectOutsideClick);
    document.addEventListener('keydown', handleMenuPreviewDiscordSelectKeydown);
    menuPreviewDiscordSelectHandlersBound = true;
}

function handleMenuPreviewDiscordSelectClick(event) {
    if (!menuPreviewDiscordSelectHost?.contains(event.target)) return;
    if (!menuPreviewDiscordSelectElement || menuPreviewDiscordSelectElement.classList.contains('is-disabled')) return;

    const trigger = event.target.closest('[data-ticket-select-trigger]');
    if (trigger) {
        event.preventDefault();
        if (menuPreviewDiscordSelectElement.classList.contains('is-open')) {
            closeMenuPreviewDiscordSelect(menuPreviewDiscordSelectElement);
        } else {
            openMenuPreviewDiscordSelect(menuPreviewDiscordSelectElement);
        }
        return;
    }

    const optionButton = event.target.closest('[data-ticket-select-option]');
    if (optionButton) {
        event.preventDefault();
        const optionId = optionButton.dataset.ticketSelectOption || '';
        setMenuPreviewDiscordSelectSelection(optionId, { propagate: true });
        closeMenuPreviewDiscordSelect(menuPreviewDiscordSelectElement);
    }
}

function handleMenuPreviewDiscordSelectOutsideClick(event) {
    if (!menuPreviewDiscordSelectElement?.classList.contains('is-open')) return;
    if (menuPreviewDiscordSelectHost?.contains(event.target)) return;
    closeMenuPreviewDiscordSelect(menuPreviewDiscordSelectElement);
}

function handleMenuPreviewDiscordSelectKeydown(event) {
    if (event.key !== 'Escape') return;
    if (!menuPreviewDiscordSelectElement?.classList.contains('is-open')) return;
    closeMenuPreviewDiscordSelect(menuPreviewDiscordSelectElement);
}

function openMenuPreviewDiscordSelect(selectEl) {
    if (!selectEl || selectEl.classList.contains('is-disabled')) return;
    const dropdown = selectEl.querySelector('[data-ticket-select-dropdown]');
    const trigger = selectEl.querySelector('[data-ticket-select-trigger]');
    selectEl.classList.add('is-open');
    if (dropdown) dropdown.hidden = false;
    trigger?.setAttribute('aria-expanded', 'true');
}

function closeMenuPreviewDiscordSelect(selectEl) {
    if (!selectEl) return;
    const dropdown = selectEl.querySelector('[data-ticket-select-dropdown]');
    const trigger = selectEl.querySelector('[data-ticket-select-trigger]');
    selectEl.classList.remove('is-open');
    if (dropdown) dropdown.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
}

function setMenuPreviewDiscordSelectSelection(optionId, { propagate = false } = {}) {
    if (!menuPreviewDiscordSelectElement) return;
    const normalized = optionId ? String(optionId) : '';
    const options = menuPreviewDiscordSelectElement.querySelectorAll('[data-ticket-select-option]');
    let matched = null;
    options.forEach((option) => {
        const isSelected = normalized && option.dataset.ticketSelectOption === normalized;
        option.classList.toggle('is-selected', isSelected);
        option.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        if (isSelected) {
            matched = option;
        }
    });

    const labelEl = menuPreviewDiscordSelectElement.querySelector('[data-ticket-select-label]');
    const placeholder = menuPreviewDiscordSelectElement.dataset.ticketSelectPlaceholder || 'Select an option';
    if (labelEl) {
        if (matched) {
            const labelText = matched.querySelector('.discord-select__option-label')?.textContent?.trim() || placeholder;
            labelEl.textContent = labelText;
            menuPreviewDiscordSelectElement.classList.add('has-selection');
        } else {
            labelEl.textContent = placeholder;
            menuPreviewDiscordSelectElement.classList.remove('has-selection');
        }
    }

    const metaEl = menuPreviewDiscordSelectElement.querySelector('[data-ticket-select-meta]');
    if (metaEl) {
        const max = Number(menuPreviewDiscordSelectElement.dataset.ticketSelectMax) || 1;
        const min = Number(menuPreviewDiscordSelectElement.dataset.ticketSelectMin) || 0;
        const selectedCount = matched ? 1 : 0;
        metaEl.textContent = `${selectedCount}/${max}`;
        metaEl.classList.toggle('is-warning', selectedCount < min);
    }

    if (propagate && menuPreviewOptionSelect) {
        if (menuPreviewOptionSelect.value !== normalized) {
            menuPreviewOptionSelect.value = normalized;
        }
        menuPreviewOptionSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

function renderMenuPreviewOptionSelect(collection) {
    if (!menuPreviewOptionSelect) return;
    menuPreviewOptionLookup = new Map();
    const options = Array.isArray(collection?.options)
        ? collection.options.filter((option) => option && option.label)
        : [];
    if (!options.length) {
        resetMenuPreviewOptionSelect('Add options to preview this dropdown', { skipDiscord: true });
        if (menuPreviewReplyText) {
            menuPreviewReplyText.textContent = 'Add at least one option to preview the member reply.';
        }
        renderMenuPreviewOptionList([], '');
        renderMenuPreviewDiscordSelect(collection, [], '', 'Add options to preview this dropdown');
        return;
    }
    const previousValue = menuPreviewOptionSelect.value;
    const descriptors = options.map((option, index) => {
        const optionId = String(option.id || option.value || `${collection?.id || 'option'}-${index}`);
        menuPreviewOptionLookup.set(optionId, option);
        return { option, optionId };
    });
    const markup = descriptors
        .map(({ option, optionId }) => `<option value="${escapeHtml(optionId)}">${formatPreviewOptionDisplay(option)}</option>`)
        .join('');
    menuPreviewOptionSelect.innerHTML = `<option value="">Select an option…</option>${markup}`;
    menuPreviewOptionSelect.disabled = false;
    const restoredValue = previousValue && menuPreviewOptionLookup.has(previousValue) ? previousValue : '';
    menuPreviewOptionSelect.value = restoredValue;
    renderMenuPreviewOptionList(descriptors, restoredValue);
    renderMenuPreviewDiscordSelect(collection, descriptors, restoredValue);
    updateMenuPreviewReply(restoredValue);
}

function renderMenuPreview(collection) {
    if (!menuPreviewCard) return;
    const guildName = state.guild?.name || 'Your server';
    if (menuPreviewGuildName) {
        menuPreviewGuildName.textContent = guildName;
    }
    if (menuPreviewAvatar) {
        menuPreviewAvatar.src = buildGuildIconUrl(state.guild?.id, state.guild?.icon);
        menuPreviewAvatar.alt = `${guildName} icon`;
    }
    if (menuPreviewImage) {
        menuPreviewImage.alt = `${guildName} preview image`;
    }

    const previewSource = collection || getSelectedMenuCollection();
    if (menuPreviewCollectionSelect) {
        const desiredValue = collection?.id || (state.selectedCollectionId ? String(state.selectedCollectionId) : '');
        const hasMatch = desiredValue && Array.from(menuPreviewCollectionSelect.options || []).some((option) => option.value === desiredValue);
        menuPreviewCollectionSelect.value = hasMatch ? desiredValue : '';
        setMenuPreviewCollectionDiscordSelection(menuPreviewCollectionSelect.value);
    }

    if (!previewSource) {
        if (menuPreviewMessage) {
            menuPreviewMessage.textContent = 'Select a menu collection to see how it will appear to members.';
        }
        renderMenuPreviewCollectionEmoji(null);
        resetMenuPreviewOptionSelect('Select a collection first');
        if (menuPreviewReply) {
            menuPreviewReply.classList.add('hidden');
        }
        return;
    }

    if (menuPreviewMessage) {
        menuPreviewMessage.textContent = previewSource.placeholder || 'Members will select an option below to open a ticket.';
    }

    renderMenuPreviewCollectionEmoji(previewSource);

    renderMenuPreviewOptionSelect(previewSource);
    if (menuPreviewReply) {
        menuPreviewReply.classList.remove('hidden');
    }
}

function updateMenuPreviewReply(optionId) {
    if (!menuPreviewReply) return;
    if (!optionId) {
        if (menuPreviewReplyText) {
            menuPreviewReplyText.textContent = 'Choose an option to preview the member handoff message.';
        }
        return;
    }
    const option = menuPreviewOptionLookup.get(optionId);
    if (!option) {
        if (menuPreviewReplyText) {
            menuPreviewReplyText.textContent = 'Choose an option to preview the member handoff message.';
        }
        return;
    }
    if (menuPreviewReplyText) {
        const summary = option.description?.trim() || 'Our support team will reply shortly.';
        menuPreviewReplyText.textContent = `${option.label || 'Ticket'} • ${summary}`;
    }
}

function serializeMenuForm() {
    if (!menuForm) return '';
    const elements = menuForm.elements;
    const managerRoles = parseIdList(elements.collection_manager_roles_id?.value || '').map((entry) => String(entry));
    managerRoles.sort();
    const payload = {
        id: elements.collection_id?.value || '',
        name: elements.name?.value || '',
        placeholder: elements.placeholder?.value || '',
        emoji: elements.emoji?.value || '',
        min_values: elements.min_values?.value || '',
        max_values: elements.max_values?.value || '',
        ticket_system: elements.ticket_system?.value || '',
        manager_roles_id: managerRoles,
        options: collectMenuOptions()
    };
    return JSON.stringify(payload);
}

function buildMenuPreviewPayloadFromForm() {
    if (!menuForm) return getSelectedMenuCollection();
    const elements = menuForm.elements;
    return {
        id: elements.collection_id?.value || '',
        name: elements.name?.value || '',
        emoji: elements.emoji?.value || '',
        placeholder: elements.placeholder?.value || '',
        options: collectMenuOptions()
    };
}

function serializeTicketSettingsForm() {
    if (!ticketSettingsForm) return '';
    const formData = new FormData(ticketSettingsForm);
    const normalizeList = (value) => parseIdList(value).map((entry) => String(entry)).filter(Boolean).sort();
    const payload = {
        accept_channel_id: formData.get('accept_channel_id') || '',
        save_category_id: formData.get('save_category_id') || '',
        create_category_id: formData.get('create_category_id') || '',
        log_channel_id: formData.get('log_channel_id') || '',
        support_id: normalizeList(formData.get('support_id')),
        manager_roles_id: normalizeList(formData.get('manager_roles_id')),
        manager_users_id: normalizeList(formData.get('manager_users_id')),
        supperior_content: formData.get('supperior_content') || '',
        inferior_content: formData.get('inferior_content') || '',
        ticket_system: formData.get('ticket_system') || '',
        ticket_name: formData.get('ticket_name') || '',
        form_system: ticketSettingsForm.elements.form_system?.checked || false
    };
    return JSON.stringify(payload);
}

function setTicketSettingsDirty(nextDirty) {
    ticketSettingsFormDirty = Boolean(nextDirty);
    if (settingsChangeBar) {
        settingsChangeBar.classList.toggle('active', ticketSettingsFormDirty);
        settingsChangeBar.setAttribute('aria-hidden', String(!ticketSettingsFormDirty));
    }
    if (settingsChangeSave) {
        settingsChangeSave.disabled = !ticketSettingsFormDirty;
    }
    if (settingsChangeCancel) {
        settingsChangeCancel.disabled = !ticketSettingsFormDirty;
    }
}

function syncTicketSettingsBaseline() {
    ticketSettingsFormBaseline = serializeTicketSettingsForm();
    setTicketSettingsDirty(false);
}

function handleTicketSettingsChange() {
    if (!ticketSettingsFormBaseline) {
        syncTicketSettingsBaseline();
        return;
    }
    const snapshot = serializeTicketSettingsForm();
    setTicketSettingsDirty(snapshot !== ticketSettingsFormBaseline);
}

function normalizeOwnersValue(value = '') {
    return JSON.stringify(parseIdList(value).map((entry) => String(entry)).filter(Boolean).sort());
}

function setTicketOwnersDirty(nextDirty) {
    ticketOwnersDirty = Boolean(nextDirty);
    const locked = isOwnerGuardLocked();
    if (ownersChangeBar) {
        ownersChangeBar.classList.toggle('active', ticketOwnersDirty && !locked);
        ownersChangeBar.setAttribute('aria-hidden', String(!ticketOwnersDirty || locked));
    }
    if (ticketOwnerSave) {
        ticketOwnerSave.disabled = locked || !ticketOwnersDirty;
    }
    if (ownersChangeCancel) {
        ownersChangeCancel.disabled = locked || !ticketOwnersDirty;
    }
}

function syncTicketOwnersBaseline() {
    ticketOwnersBaselineValue = ticketOwnersInput?.value || '';
    ticketOwnersBaselineNormalized = normalizeOwnersValue(ticketOwnersBaselineValue);
    setTicketOwnersDirty(false);
}

function handleTicketOwnersChange() {
    if (!ticketOwnersInput) return;
    const normalized = normalizeOwnersValue(ticketOwnersInput.value);
    setTicketOwnersDirty(normalized !== ticketOwnersBaselineNormalized);
}

function setMenuFormDirty(nextDirty) {
    menuFormDirty = Boolean(nextDirty);
    if (menuChangeBar) {
        menuChangeBar.classList.toggle('active', menuFormDirty);
        menuChangeBar.setAttribute('aria-hidden', String(!menuFormDirty));
    }
}

function syncMenuFormBaseline() {
    menuFormBaseline = serializeMenuForm();
    setMenuFormDirty(false);
}

function handleMenuFormChange() {
    const snapshot = serializeMenuForm();
    setMenuFormDirty(snapshot !== menuFormBaseline);
    renderMenuPreview(buildMenuPreviewPayloadFromForm());
}

function populateTicketTableMenuFilters() {
    if (!ticketTableElements.menuCollection) return;
    const select = ticketTableElements.menuCollection;
    const collections = Array.isArray(state.menuCollections)
        ? state.menuCollections.filter((collection) => collection?.id != null)
        : [];
    const previousSelection = state.table.menuCollectionId ? String(state.table.menuCollectionId) : null;
    const options = collections.map((collection) => {
        const label = collection.name || 'Untitled menu';
        return `<option value="${escapeHtml(String(collection.id))}">${escapeHtml(label)}</option>`;
    }).join('');
    select.innerHTML = `<option value="">All menu types</option>${options}`;
    select.disabled = !collections.length;
    if (previousSelection && collections.some((collection) => String(collection.id) === previousSelection)) {
        select.value = previousSelection;
        state.table.menuCollectionId = previousSelection;
    } else {
        select.value = '';
        state.table.menuCollectionId = null;
    }
    populateTicketTableMenuOptions();
    const currentSelection = state.table.menuCollectionId ? String(state.table.menuCollectionId) : null;
    if (previousSelection !== currentSelection) {
        if (currentSelection) {
            loadMenuInsights();
        } else {
            state.menuInsights = null;
            renderMenuInsights();
        }
    } else {
        renderMenuInsights();
    }
}

function populateTicketTableMenuOptions() {
    if (!ticketTableElements.menuOption) return;
    const select = ticketTableElements.menuOption;
    const collectionId = state.table.menuCollectionId ? String(state.table.menuCollectionId) : null;
    const collection = collectionId
        ? (state.menuCollections || []).find((entry) => String(entry.id) === collectionId)
        : null;
    const options = Array.isArray(collection?.options)
        ? collection.options.filter((option) => option?.id != null)
        : [];
    const previous = state.table.menuOptionId ? String(state.table.menuOptionId) : '';
    const markup = options.map((option) => {
        const value = String(option.id);
        const label = option.label || 'Untitled option';
        const countSuffix = Number.isFinite(Number(option.count)) && Number(option.count) > 0 ? ` (${option.count})` : '';
        return `<option value="${escapeHtml(value)}">${escapeHtml(label + countSuffix)}</option>`;
    }).join('');
    select.innerHTML = `<option value="">All options</option>${markup}`;
    select.disabled = !options.length;
    if (previous && options.some((option) => String(option.id) === previous)) {
        select.value = previous;
        state.table.menuOptionId = previous;
    } else {
        select.value = '';
        state.table.menuOptionId = null;
    }
}

function populateTicketTableButtonFilters() {
    if (!ticketTableElements.buttonCollection) return;
    const select = ticketTableElements.buttonCollection;
    const collections = Array.isArray(state.buttonCollections)
        ? state.buttonCollections.filter((collection) => collection?.id != null)
        : [];
    const previousSelection = state.table.buttonCollectionId ? String(state.table.buttonCollectionId) : null;
    const options = collections.map((collection) => {
        const label = collection.name || 'Untitled panel';
        return `<option value="${escapeHtml(String(collection.id))}">${escapeHtml(label)}</option>`;
    }).join('');
    select.innerHTML = `<option value="">All button panels</option>${options}`;
    select.disabled = !collections.length;
    if (previousSelection && collections.some((collection) => String(collection.id) === previousSelection)) {
        select.value = previousSelection;
        state.table.buttonCollectionId = previousSelection;
    } else {
        select.value = '';
        state.table.buttonCollectionId = null;
    }
    populateTicketTableButtonOptions();
    const currentSelection = state.table.buttonCollectionId ? String(state.table.buttonCollectionId) : null;
    if (previousSelection !== currentSelection) {
        if (currentSelection) {
            loadMenuInsights();
        } else {
            state.menuInsights = null;
            renderMenuInsights();
        }
    } else {
        renderMenuInsights();
    }
}

function populateTicketTableButtonOptions() {
    if (!ticketTableElements.buttonOption) return;
    const select = ticketTableElements.buttonOption;
    const collectionId = state.table.buttonCollectionId ? String(state.table.buttonCollectionId) : null;
    const collection = collectionId
        ? (state.buttonCollections || []).find((entry) => String(entry.id) === collectionId)
        : null;
    const options = Array.isArray(collection?.options)
        ? collection.options.filter((option) => option?.id != null)
        : [];
    const previous = state.table.buttonOptionId ? String(state.table.buttonOptionId) : '';
    const markup = options.map((option) => {
        const value = String(option.id);
        const label = option.label || 'Untitled button';
        const countSuffix = Number.isFinite(Number(option.count)) && Number(option.count) > 0 ? ` (${option.count})` : '';
        return `<option value="${escapeHtml(value)}">${escapeHtml(label + countSuffix)}</option>`;
    }).join('');
    select.innerHTML = `<option value="">All buttons</option>${markup}`;
    select.disabled = !options.length;
    if (previous && options.some((option) => String(option.id) === previous)) {
        select.value = previous;
        state.table.buttonOptionId = previous;
    } else {
        select.value = '';
        state.table.buttonOptionId = null;
    }
}

function clearMenuFilterSelection() {
    state.table.menuCollectionId = null;
    state.table.menuOptionId = null;
    if (ticketTableElements.menuCollection) {
        ticketTableElements.menuCollection.value = '';
    }
    populateTicketTableMenuOptions();
}

function clearButtonFilterSelection() {
    state.table.buttonCollectionId = null;
    state.table.buttonOptionId = null;
    if (ticketTableElements.buttonCollection) {
        ticketTableElements.buttonCollection.value = '';
    }
    populateTicketTableButtonOptions();
}

function buildTicketTableQuery({ includePage = true } = {}) {
    const params = new URLSearchParams();
    const tableState = state.table;
    if (includePage) {
        params.set('page', tableState.page);
        params.set('limit', tableState.limit);
    }
    if (tableState.status) params.set('status', tableState.status);
    if (tableState.search) params.set('search', tableState.search);
    if (tableState.menuCollectionId) params.set('menuCollectionId', tableState.menuCollectionId);
    if (tableState.menuOptionId) params.set('menuOptionId', tableState.menuOptionId);
    if (tableState.buttonCollectionId) params.set('buttonCollectionId', tableState.buttonCollectionId);
    if (tableState.buttonOptionId) params.set('buttonOptionId', tableState.buttonOptionId);
    if (tableState.start) params.set('start', tableState.start);
    if (tableState.end) params.set('end', tableState.end);
    return params;
}

function renderTicketTable(data) {
    if (!ticketTableElements.body) return;
    const payload = data || {};
    const tickets = Array.isArray(payload.tickets) ? payload.tickets : state.table.tickets;
    const pagination = payload.pagination || {};
    if (payload.tickets) {
        state.table.tickets = tickets;
        state.table.page = Number(pagination.page) || state.table.page || 1;
        state.table.pages = Number(pagination.pages) || state.table.pages || 1;
        state.table.total = Number(pagination.total) || state.table.total || tickets.length;
    }

    if (!tickets.length) {
        setTicketTableMessage('No tickets found for those filters.');
    } else {
        ticketTableElements.body.innerHTML = tickets.map((ticket) => {
            const channelId = ticket.channelId || '—';
            const guildName = ticket.guild?.name || ticket.guild?.id || 'Unknown guild';
            const statusBadge = buildStatusBadge(ticket.status);
            const menuTag = buildInteractionTag(
                ticket.menuCollection,
                ticket.menuOption,
                ticket.buttonCollection,
                ticket.buttonOption
            );
            const activeChips = buildActiveFilterChips(
                ticket.menuCollection,
                ticket.menuOption,
                ticket.buttonCollection,
                ticket.buttonOption
            );
            const requester = buildUserPill(ticket.requester);
            const assigned = ticket.admin ? buildUserPill(ticket.admin) : '<span class="badge subtle">Unassigned</span>';
            const actions = [];
            if (ticket.logUrl) {
                const safeLogUrl = escapeHtml(ticket.logUrl);
                actions.push(`<a href="${safeLogUrl}" class="action-button" target="_blank" rel="noopener noreferrer">Open Log</a>`);
            }
            return `
                <tr>
                    <td>
                        <div><strong>${escapeHtml(channelId)}</strong></div>
                        <small>${escapeHtml(ticket.reason || 'No reason provided')}</small>
                        ${menuTag}
                        ${activeChips}
                    </td>
                    <td>
                        <div><strong>${escapeHtml(guildName)}</strong></div>
                        <small>ID: ${escapeHtml(ticket.guild?.id || '—')}</small>
                    </td>
                    <td>${requester}</td>
                    <td>${assigned}</td>
                    <td>${statusBadge}</td>
                    <td class="actions">${actions.join(' ') || '—'}</td>
                    <td>${formatDateTime(ticket.createdAt)}</td>
                    <td>${formatDateTime(ticket.updatedAt)}</td>
                </tr>
            `;
        }).join('');
    }

    if (ticketTableElements.pageInfo) {
        ticketTableElements.pageInfo.textContent = `Page ${state.table.page} of ${state.table.pages}`;
    }
    ticketTableElements.prevButton?.toggleAttribute('disabled', state.table.page <= 1);
    ticketTableElements.nextButton?.toggleAttribute('disabled', state.table.page >= state.table.pages);
}

async function loadTicketTable(options = {}) {
    if (!guildId || !ticketTableElements.body) return;
    if (options.showSkeleton !== false) {
        setTicketTableMessage('Loading tickets...');
    }
    try {
        const params = buildTicketTableQuery({ includePage: true });
        params.set('limit', state.table.limit);
        const fetchOptions = options.loaderMessage ? { loaderMessage: options.loaderMessage } : undefined;
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/list?${params.toString()}`, fetchOptions);
        renderTicketTable(response || {});
    } catch (error) {
        console.error('[ticket-dashboard] Failed to load ticket list', error);
        setTicketTableMessage(error?.message || 'Failed to load tickets.');
    }
}

async function loadMenuInsights() {
    if (!guildId) return;
    const activeFilter = getActiveInteractionFilter();
    if (!activeFilter) {
        state.menuInsights = null;
        renderMenuInsights();
        return;
    }
    const collectionId = String(activeFilter.collectionId);
    const interactionType = activeFilter.type;
    const requestId = ++menuInsightsRequestId;
    state.menuInsights = {
        collectionId,
        interactionType,
        loading: true,
        error: null,
        summary: null
    };
    renderMenuInsights();
    try {
        const params = new URLSearchParams({
            menuCollectionId: collectionId,
            interactionType
        });
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/menu-insights?${params.toString()}`);
        if (requestId !== menuInsightsRequestId) {
            return;
        }
        state.menuInsights = {
            collectionId,
            interactionType,
            loading: false,
            error: null,
            summary: response?.summary || null
        };
    } catch (error) {
        if (requestId !== menuInsightsRequestId) {
            return;
        }
        state.menuInsights = {
            collectionId,
            interactionType,
            loading: false,
            error: error?.message || 'Failed to load interaction insights.',
            summary: null
        };
        console.error('[ticket-dashboard] Failed to load interaction insights', error);
    }
    renderMenuInsights();
}

async function exportTicketTable() {
    if (!guildId) return;
    const button = ticketTableElements.exportButton;
    if (button) {
        button.disabled = true;
        button.textContent = 'Exporting…';
    }
    try {
        const params = buildTicketTableQuery({ includePage: false });
        if (state.table.range) {
            params.set('range', state.table.range);
        }
        const response = await fetch(`/api/guild/${guildId}/tickets/export?${params.toString()}`, {
            credentials: 'include'
        });
        if (response.status === 401) {
            window.location.href = '/auth/discord';
            return;
        }
        if (!response.ok) {
            const text = await response.text();
            throw new Error(text || 'Failed to export tickets');
        }
        const blob = await response.blob();
        const disposition = response.headers.get('Content-Disposition');
        const filename = parseFilenameFromDisposition(disposition) || `tickets_${state.table.range || state.range || 'week'}.xlsx`;
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => window.URL.revokeObjectURL(url), 2000);
    } catch (error) {
        console.error('[ticket-dashboard] Failed to export tickets', error);
        alert(error?.message || 'Failed to export tickets');
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = 'Export Excel';
        }
    }
}

function debounce(fn, wait = 300) {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn(...args), wait);
    };
}

function populateMenuForm(collection) {
    if (!menuForm) return;
    if (!collection) {
        menuForm.reset();
        menuForm.elements.collection_id.value = '';
        menuForm.elements.placeholder.value = 'Select a ticket topic';
        menuForm.elements.min_values.value = 1;
        menuForm.elements.max_values.value = 1;
        if (menuForm.elements.emoji) {
            menuForm.elements.emoji.value = '';
        }
        setTicketSelectorFieldValue('ticket_system', '', 'collection');
        setTicketSelectorFieldValue('collection_manager_roles_id', [], 'collection');
        setMenuCollectionEmojiValue('');
        renderMenuOptions([{ label: '', value: '', description: '', emoji: '', category: '', roles: [], inferiorContent: '', logchannel: '' }]);
        menuDeleteButton?.setAttribute('disabled', 'disabled');
        if (menuEditorTitle) {
            menuEditorTitle.textContent = 'Create menu collection';
        }
        if (menuEditorSubtitle) {
            menuEditorSubtitle.textContent = 'Define the dropdown label and routes.';
        }
        renderMenuPreview(null);
        renderMenuPreviewCollectionsDropdown();
        syncMenuFormBaseline();
        return;
    }
    const elements = menuForm.elements;
    elements.collection_id.value = collection.id || '';
    elements.name.value = collection.name || '';
    elements.placeholder.value = collection.placeholder || 'Select a ticket topic';
    elements.min_values.value = collection.min_values || 1;
    elements.max_values.value = collection.max_values || 1;
    const emojiValue = formatEmojiValueForInput(collection.emoji);
    if (elements.emoji) {
        elements.emoji.value = emojiValue;
    }
    setTicketSelectorFieldValue('ticket_system', collection.ticket_system || '', 'collection');
    setTicketSelectorFieldValue('collection_manager_roles_id', collection.manager_roles_id || [], 'collection');
    setMenuCollectionEmojiValue(emojiValue);
    renderMenuOptions(collection.options || []);
    menuDeleteButton?.removeAttribute('disabled');
    if (menuEditorTitle) {
        menuEditorTitle.textContent = collection.name || 'Menu collection';
    }
    if (menuEditorSubtitle) {
        menuEditorSubtitle.textContent = 'Update the dropdown placeholder and ticket routes.';
    }
    renderMenuPreview(collection);
    renderMenuPreviewCollectionsDropdown();
    syncMenuFormBaseline();
}

function formatGuildEmojiValue(emoji) {
    if (!emoji?.id) return '';
    const rawName = typeof emoji.name === 'string' && emoji.name.trim().length ? emoji.name : 'emoji';
    const sanitizedName = rawName.replace(/[^a-zA-Z0-9_]/g, '') || 'emoji';
    return `${emoji.animated ? '<a:' : '<:'}${sanitizedName}:${emoji.id}>`;
}

function formatEmojiValueForInput(value) {
    if (!value) return '';
    if (typeof value === 'string') {
        return value.trim();
    }
    if (typeof value === 'object') {
        if (value.id) {
            return formatGuildEmojiValue({ id: String(value.id), name: value.name || 'emoji', animated: Boolean(value.animated) });
        }
        if (typeof value.name === 'string') {
            return value.name.trim();
        }
    }
    return '';
}

function matchesEmojiSelection(candidate, stored) {
    if (!candidate) return false;
    const normalizedStored = formatEmojiValueForInput(stored);
    if (!normalizedStored) return false;
    if (candidate === normalizedStored) return true;
    const idMatch = normalizedStored.match(/\d{5,}/);
    if (idMatch?.[0] && candidate.includes(idMatch[0])) {
        return true;
    }
    return false;
}

function extractEmojiId(value = '') {
    const match = String(value || '').match(/\d{5,}/);
    return match?.[0] || '';
}

function resolveEmojiFromValue(value) {
    if (!value) return null;
    if (typeof value === 'object') {
        const id = value.id ? String(value.id) : '';
        const animated = Boolean(value.animated);
        const name = typeof value.name === 'string' && value.name.trim().length ? value.name : id ? 'emoji' : '';
        if (!id && !name) return null;
        return {
            ...(id ? { id } : {}),
            ...(name ? { name } : {}),
            animated,
            url: value.url || (id ? `https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}` : null)
        };
    }
    const rawValue = String(value || '').trim();
    if (!rawValue) return null;
    const emojiId = extractEmojiId(rawValue);
    if (!emojiId) return null;
    const match = (state.resources.emojis || []).find((emoji) => String(emoji.id) === emojiId);
    if (match) return match;
    const isAnimated = rawValue.startsWith('<a:');
    const nameMatch = rawValue.match(/^<a?:([^:>]+):\d+>$/);
    const fallbackName = nameMatch?.[1] || 'emoji';
    return {
        id: emojiId,
        name: fallbackName,
        animated: isAnimated,
        url: `https://cdn.discordapp.com/emojis/${emojiId}.${isAnimated ? 'gif' : 'png'}`
    };
}

function normalizeEmojiPayloadFromInput(value) {
    const emoji = resolveEmojiFromValue(value);
    if (!emoji) return null;
    const id = emoji.id ? String(emoji.id) : null;
    const name = emoji.name ? String(emoji.name) : null;
    if (!id && !name) return null;
    return {
        ...(id ? { id } : {}),
        ...(name ? { name } : {}),
        animated: Boolean(emoji.animated)
    };
}

function getMenuValueRange(collection) {
    const minRaw = Number(collection?.min_values ?? collection?.minValues);
    const maxRaw = Number(collection?.max_values ?? collection?.maxValues);
    const normalizedMin = Number.isFinite(minRaw) && minRaw > 0 ? minRaw : 1;
    const normalizedMax = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : 1;
    return {
        min: Math.min(normalizedMin, normalizedMax),
        max: Math.max(normalizedMin, normalizedMax)
    };
}

function buildMenuEmojiPreviewMarkup(value) {
    const emoji = resolveEmojiFromValue(value);
    if (!emoji) {
        return '<span class="menu-emoji-picker__placeholder">No emoji selected</span>';
    }
    const url = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`);
    const name = escapeHtml(emoji.name || 'emoji');
    return `
        <span class="menu-emoji-picker__choice">
            <img src="${url}" alt=":${name}:" loading="lazy">
            <span>:${name}:</span>
        </span>
    `;
}

function buildMenuEmojiGridMarkup(selectedValue) {
    const normalizedSelected = formatEmojiValueForInput(selectedValue);
    const emojis = state.resources.emojis || [];
    if (!emojis.length) {
        return '<div class="menu-emoji-empty-state">No server emojis available.</div>';
    }
    return emojis.map((emoji) => {
        const value = formatGuildEmojiValue(emoji);
        const active = matchesEmojiSelection(value, normalizedSelected) ? ' active' : '';
        const url = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`);
        const name = escapeHtml(emoji.name || 'emoji');
        const searchAttr = escapeHtml(name.toLowerCase());
        return `
            <button type="button" class="menu-emoji-grid__item${active}" data-menu-emoji-value="${escapeHtml(value)}" data-menu-emoji-search="${searchAttr}">
                <img src="${url}" alt=":${name}:" loading="lazy">
                <span>${name}</span>
            </button>
        `;
    }).join('');
}

function buildMenuEmojiPickerMarkup(selectedValue = '', config = {}) {
    const normalizedValue = formatEmojiValueForInput(selectedValue);
    const hasEmojis = (state.resources.emojis?.length || 0) > 0;
    const gridMarkup = buildMenuEmojiGridMarkup(normalizedValue);
    const emptyCopy = hasEmojis ? 'No emojis match that search.' : 'No server emojis available.';
    const nameAttr = config.name ? ` name="${escapeHtml(config.name)}"` : '';
    const datasetAttr = config.dataset ? ` data-menu-emoji-${escapeHtml(config.dataset)}` : '';
    return `
        <div class="menu-emoji-picker" data-menu-emoji${datasetAttr}>
            <div class="menu-emoji-picker__header">
                <div class="menu-emoji-picker__preview" data-menu-emoji-preview>
                    ${buildMenuEmojiPreviewMarkup(normalizedValue)}
                </div>
                <div class="menu-emoji-picker__controls">
                    <button type="button" class="menu-emoji-picker__action" data-menu-emoji-toggle ${hasEmojis ? '' : 'disabled'}>
                        <span>Browse emoji</span>
                    </button>
                    <button type="button" class="menu-emoji-picker__action menu-emoji-picker__action--remove" data-menu-emoji-clear>
                        <span>Remove</span>
                    </button>
                </div>
            </div>
            <div class="menu-emoji-picker__dropdown hidden" data-menu-emoji-dropdown>
                <input type="text" class="menu-emoji-picker__search" placeholder="Search emoji" data-menu-emoji-search ${hasEmojis ? '' : 'disabled'}>
                <div class="menu-emoji-grid" data-menu-emoji-grid>
                    ${gridMarkup}
                </div>
                <div class="menu-emoji-picker__empty ${hasEmojis ? 'hidden' : ''}" data-menu-emoji-empty>${emptyCopy}</div>
            </div>
            <input type="hidden"${nameAttr} data-field="emoji" value="${escapeHtml(normalizedValue)}">
        </div>
    `;
}

function buildMenuPreviewEmojiImage(value = '') {
    const emoji = resolveEmojiFromValue(value);
    if (!emoji) return '';
    const url = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`);
    const name = escapeHtml(emoji.name || 'emoji');
    return `<img src="${url}" alt=":${name}:" loading="lazy">`;
}

function updateMenuEmojiControl(control, overrideValue) {
    if (!control) return;
    const hiddenInput = control.querySelector('input[data-field="emoji"]');
    if (hiddenInput && typeof overrideValue !== 'undefined') {
        hiddenInput.value = formatEmojiValueForInput(overrideValue);
    }
    const currentValue = hiddenInput?.value || '';
    const preview = control.querySelector('[data-menu-emoji-preview]');
    if (preview) {
        preview.innerHTML = buildMenuEmojiPreviewMarkup(currentValue);
    }
    const grid = control.querySelector('[data-menu-emoji-grid]');
    if (grid) {
        grid.innerHTML = buildMenuEmojiGridMarkup(currentValue);
    }
    const hasEmojis = (state.resources.emojis?.length || 0) > 0;
    const searchInput = control.querySelector('[data-menu-emoji-search]');
    if (searchInput) {
        searchInput.value = '';
        searchInput.disabled = !hasEmojis;
    }
    const toggleButton = control.querySelector('[data-menu-emoji-toggle]');
    toggleButton?.toggleAttribute('disabled', !hasEmojis);
    const emptyNotice = control.querySelector('[data-menu-emoji-empty]');
    if (emptyNotice) {
        emptyNotice.textContent = hasEmojis ? 'No emojis match that search.' : 'No server emojis available.';
        emptyNotice.classList.toggle('hidden', hasEmojis);
    }
}

function filterMenuEmojiGrid(control, query = '') {
    if (!control) return;
    const grid = control.querySelector('[data-menu-emoji-grid]');
    const emptyNotice = control.querySelector('[data-menu-emoji-empty]');
    if (!grid || !grid.querySelector('[data-menu-emoji-value]')) return;
    const normalized = query.trim().toLowerCase();
    let visible = 0;
    grid.querySelectorAll('[data-menu-emoji-value]').forEach((button) => {
        const term = button.dataset.menuEmojiSearch || '';
        const shouldShow = !normalized || term.includes(normalized);
        button.classList.toggle('hidden', !shouldShow);
        if (shouldShow) visible += 1;
    });
    if (emptyNotice) {
        if (visible > 0) {
            emptyNotice.classList.add('hidden');
        } else {
            const hasEmojis = (state.resources.emojis?.length || 0) > 0;
            emptyNotice.textContent = hasEmojis ? 'No emojis match that search.' : 'No server emojis available.';
            emptyNotice.classList.remove('hidden');
        }
    }
}

function closeAllMenuEmojiDropdowns(exceptControl = null) {
    document.querySelectorAll('[data-menu-emoji-dropdown]').forEach((dropdown) => {
        const parentControl = dropdown.closest('[data-menu-emoji]');
        if (exceptControl && parentControl === exceptControl) return;
        dropdown.classList.add('hidden');
    });
}

function refreshMenuEmojiControls(scope = document) {
    if (!scope) return;
    scope.querySelectorAll('[data-menu-emoji]').forEach((control) => updateMenuEmojiControl(control));
}

function setMenuCollectionEmojiValue(value = '') {
    if (!menuCollectionEmojiControl) return;
    updateMenuEmojiControl(menuCollectionEmojiControl, value || '');
}

function handleMenuEmojiInteractions(event, changeCallback = handleMenuFormChange) {
    const target = event?.target;
    if (!target) return false;

    const toggle = target.closest('[data-menu-emoji-toggle]');
    if (toggle) {
        event.preventDefault();
        if (toggle.disabled) return true;
        const control = toggle.closest('[data-menu-emoji]');
        if (!control) return true;
        const dropdown = control.querySelector('[data-menu-emoji-dropdown]');
        if (!dropdown) return true;
        const isHidden = dropdown.classList.contains('hidden');
        closeAllMenuEmojiDropdowns(isHidden ? control : null);
        dropdown.classList.toggle('hidden', !isHidden);
        return true;
    }

    const clearButton = target.closest('[data-menu-emoji-clear]');
    if (clearButton) {
        event.preventDefault();
        const control = clearButton.closest('[data-menu-emoji]');
        if (!control) return true;
        const hiddenInput = control.querySelector('input[data-field="emoji"]');
        if (hiddenInput) {
            hiddenInput.value = '';
            updateMenuEmojiControl(control, '');
            closeAllMenuEmojiDropdowns();
            changeCallback?.();
        }
        return true;
    }

    const emojiChoice = target.closest('[data-menu-emoji-value]');
    if (emojiChoice) {
        event.preventDefault();
        const control = emojiChoice.closest('[data-menu-emoji]');
        if (!control) return true;
        const value = emojiChoice.getAttribute('data-menu-emoji-value') || '';
        const hiddenInput = control.querySelector('input[data-field="emoji"]');
        if (hiddenInput) {
            hiddenInput.value = value;
            updateMenuEmojiControl(control);
            closeAllMenuEmojiDropdowns();
            changeCallback?.();
        }
        return true;
    }

    return false;
}

function stringifyRoleFieldValue(roles = []) {
    const normalized = Array.isArray(roles) ? roles.map((role) => String(role)).filter(Boolean) : [];
    try {
        return JSON.stringify(normalized);
    } catch (error) {
        return '[]';
    }
}

function parseRoleFieldValue(value) {
    if (!value) return [];
    try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
            return parsed.map((entry) => String(entry)).filter(Boolean);
        }
    } catch (error) {
        return parseIdList(value);
    }
    return parseIdList(value);
}

function findTicketSelectorControllerByField(field, scope = 'settings') {
    if (!field) return null;
    for (const controller of ticketSelectorControllers.values()) {
        if (controller.scope === scope && controller.key === field) {
            return controller;
        }
    }
    return null;
}

function normalizeSelectorValuesForController(controller, value) {
    if (!controller) return [];
    if (controller.mode === 'single') {
        const candidate = Array.isArray(value) ? value[0] : value;
        return candidate ? [String(candidate).trim()] : [];
    }
    if (Array.isArray(value)) {
        return value.map((entry) => String(entry).trim()).filter(Boolean);
    }
    if (controller.storage === 'json') {
        return parseRoleFieldValue(typeof value === 'string' ? value : '');
    }
    return parseIdList(typeof value === 'string' ? value : '');
}

function initTicketSelectors(root = document) {
    if (!root) return;
    root.querySelectorAll('[data-ticket-selector]').forEach((element) => {
        if (ticketSelectorControllers.has(element)) return;
        const controller = createTicketSelector(element);
        if (controller) {
            ticketSelectorControllers.set(element, controller);
        }
    });
}

function destroyTicketSelectors(root) {
    if (!root) return;
    ticketSelectorControllers.forEach((controller, element) => {
        if (!element.isConnected || root.contains(element)) {
            ticketSelectorControllers.delete(element);
        }
    });
}

function createTicketSelector(root) {
    if (!root) return null;
    const hiddenInput = root.querySelector('input[type="hidden"][name], input[type="hidden"][data-field]');
    const list = root.querySelector('[data-selector-list]');
    if (!hiddenInput || !list) return null;
    const controller = {
        root,
        list,
        field: root.dataset.selectorField || '',
        scope: root.dataset.selectorScope || '',
        type: root.dataset.selectorType || 'channels',
        mode: root.dataset.selectorMode === 'single' ? 'single' : 'multi',
        storage: root.dataset.selectorStorage === 'json' ? 'json' : 'csv',
        searchInput: root.querySelector('[data-selector-search]'),
        clearButton: root.querySelector('[data-selector-clear]'),
        summary: root.querySelector('[data-selector-summary]'),
        placeholder: root.dataset.selectorPlaceholder || 'Select an option',
        hiddenInput,
        key: hiddenInput.name || hiddenInput.dataset.field || root.dataset.selectorField || '',
        pointerHold: false,
        pointerHoldTimeout: null
    };

    controller.searchInput?.addEventListener('focus', () => openTicketSelector(controller));
    controller.root.addEventListener('focusin', () => openTicketSelector(controller));
    controller.root.addEventListener('focusout', () => {
        requestAnimationFrame(() => {
            if (controller.pointerHold) return;
            if (!controller.root.matches(':focus-within')) {
                closeTicketSelector(controller);
            }
        });
    });
    controller.root.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeTicketSelector(controller);
            controller.searchInput?.blur();
        }
    });
    if (controller.summary) {
        controller.summary.setAttribute('aria-expanded', 'false');
        const focusSelector = () => {
            openTicketSelector(controller);
            controller.summary?.setAttribute('aria-expanded', 'true');
            controller.searchInput?.focus();
        };
        controller.summary.addEventListener('click', (event) => {
            event.preventDefault();
            focusSelector();
        });
        controller.summary.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            focusSelector();
        });
    }
    controller.root.addEventListener('pointerdown', () => {
        controller.pointerHold = true;
        if (controller.pointerHoldTimeout) {
            clearTimeout(controller.pointerHoldTimeout);
        }
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((eventName) => {
        controller.root.addEventListener(eventName, () => {
            if (controller.pointerHoldTimeout) {
                clearTimeout(controller.pointerHoldTimeout);
            }
            controller.pointerHoldTimeout = setTimeout(() => {
                controller.pointerHold = false;
            }, 80);
        });
    });
    controller.root.addEventListener('input', (event) => {
        if (event.target.matches('[data-selector-search]')) {
            filterTicketSelectorOptions(controller, event.target.value || '');
        }
    });
    controller.root.addEventListener('change', (event) => handleTicketSelectorChange(event, controller));
    controller.clearButton?.addEventListener('click', (event) => {
        event.preventDefault();
        clearTicketSelector(controller);
    });

    renderTicketSelectorOptions(controller);
    hydrateTicketSelectorSelection(controller, { silent: true });
    return controller;
}

function openTicketSelector(controller) {
    if (!controller?.root) return;
    controller.root.classList.add('ticket-selector--open');
    controller.list?.setAttribute('aria-hidden', 'false');
    controller.summary?.setAttribute('aria-expanded', 'true');
}

function closeTicketSelector(controller) {
    if (!controller?.root) return;
    controller.root.classList.remove('ticket-selector--open');
    controller.list?.setAttribute('aria-hidden', 'true');
    controller.summary?.setAttribute('aria-expanded', 'false');
}

function closeAllTicketSelectors(exceptController = null) {
    ticketSelectorControllers.forEach((controller) => {
        if (!exceptController || controller !== exceptController) {
            closeTicketSelector(controller);
        }
    });
}

function renderTicketSelectorOptions(controller) {
    if (!controller?.list) return;
    controller.list.innerHTML = buildTicketSelectorMarkup(controller);
    hydrateTicketSelectorSelection(controller, { silent: true });
    if (controller.type === 'channels') {
        updateTicketSelectorCategoryCheckboxes(controller);
    }
}

function buildTicketSelectorMarkup(controller) {
    const type = controller?.type || 'channels';
    const requiresResources = ['categories', 'roles', 'channels'].includes(type);
    if (requiresResources && !state.resourcesLoaded) {
        return '<div class="command-hint">Loading guild data…</div>';
    }
    switch (type) {
        case 'categories':
            return buildCategorySelectorMarkup();
        case 'roles':
            return buildRoleSelectorMarkup();
        case 'ticket-system':
            return buildTicketSystemSelectorMarkup();
        case 'menu-collections':
            return buildMenuCollectionSelectorMarkup();
        case 'button-collections':
            return buildButtonCollectionSelectorMarkup();
        case 'channels':
        default:
            return buildChannelSelectorMarkup(controller);
    }
}

function buildChannelSelectorMarkup(controller) {
    const channels = state.resources.channels || [];
    if (!channels.length) {
        return '<div class="command-hint">No channels available.</div>';
    }
    const categories = state.resources.categories || [];
    const grouped = new Map();
    grouped.set('uncategorized', []);
    channels.forEach((channel) => {
        const key = channel.parentId || 'uncategorized';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(channel);
    });
    const categoryMarkup = categories
        .map((category) => buildChannelGroupMarkup(category, grouped.get(category.id) || [], controller))
        .filter(Boolean)
        .join('');
    const uncategorizedMarkup = buildChannelGroupMarkup(
        { id: 'uncategorized', name: 'No category' },
        grouped.get('uncategorized') || [],
        controller
    );
    const combined = [categoryMarkup, uncategorizedMarkup].filter(Boolean).join('');
    return combined || '<div class="command-hint">No channels available.</div>';
}

function buildChannelGroupMarkup(category, channels, controller) {
    if (!channels.length) return '';
    const categoryId = category.id || 'uncategorized';
    const categoryName = category.name || 'No category';
    const searchName = categoryName.toLowerCase();
    const canToggleGroup = controller.mode === 'multi' && categoryId !== 'uncategorized';
    const header = canToggleGroup
        ? `<label class="ticket-selector__option" style="padding:0;">
                <input type="checkbox" data-category-checkbox data-category-id="${escapeHtml(categoryId)}">
                <span>${escapeHtml(categoryName)}</span>
            </label>`
        : `<h4 class="ticket-selector__group-title">${escapeHtml(categoryName)}</h4>`;
    const options = channels.map((channel) => {
        const parentId = channel.parentId || 'uncategorized';
        const label = channel.name ? `#${channel.name}` : channel.id;
        const search = `${channel.name || ''} ${channel.id}`.toLowerCase();
        return `
            <label class="ticket-selector__option" data-option data-label="${escapeHtml(label)}" data-name="${escapeHtml(channel.name || '')}" data-search="${escapeHtml(search)}" data-parent="${escapeHtml(parentId)}">
                <input type="checkbox" data-option-input data-channel-id="${escapeHtml(channel.id)}" data-parent-id="${escapeHtml(parentId)}" value="${escapeHtml(channel.id)}">
                <span>${escapeHtml(label)}</span>
            </label>
        `;
    }).join('');
    return `
        <div class="ticket-selector__group" data-category="${escapeHtml(categoryId)}" data-category-name="${escapeHtml(searchName)}">
            <div class="ticket-selector__group-header">
                ${header}
                <span class="command-hint">${channels.length} channel${channels.length === 1 ? '' : 's'}</span>
            </div>
            <div class="ticket-selector__options">
                ${options}
            </div>
        </div>
    `;
}

function buildCategorySelectorMarkup() {
    const categories = state.resources.categories || [];
    if (!categories.length) {
        return '<div class="command-hint">No categories available.</div>';
    }
    const options = categories.map((category) => {
        const search = `${category.name || ''} ${category.id}`.toLowerCase();
        return `
            <label class="ticket-selector__option" data-option data-label="${escapeHtml(category.name || category.id)}" data-search="${escapeHtml(search)}">
                <input type="checkbox" data-option-input value="${escapeHtml(category.id)}">
                <span>${escapeHtml(category.name)}</span>
            </label>
        `;
    }).join('');
    return `<div class="ticket-selector__options" data-selector-options>${options}</div>`;
}

function buildRoleSelectorMarkup() {
    const roles = state.resources.roles || [];
    if (!roles.length) {
        return '<div class="command-hint">No roles available.</div>';
    }
    const options = roles.map((role) => {
        const search = `${role.name || ''} ${role.id}`.toLowerCase();
        const color = getRoleColorHex(role.id) || '#99a1ba';
        return `
            <label class="ticket-selector__option" data-option data-label="${escapeHtml(role.name || role.id)}" data-search="${escapeHtml(search)}">
                <input type="checkbox" data-option-input data-role-id="${escapeHtml(role.id)}" value="${escapeHtml(role.id)}">
                <span class="role-swatch" style="color:${color}">${escapeHtml(role.name || role.id)}</span>
            </label>
        `;
    }).join('');
    return `<div class="ticket-selector__options" data-selector-options>${options}</div>`;
}

function buildMenuCollectionSelectorMarkup() {
    const collections = Array.isArray(state.menuCollections) ? state.menuCollections : [];
    if (!collections.length) {
        return '<div class="command-hint">No menu collections available.</div>';
    }
    const options = collections.map((collection) => {
        const search = `${collection.name || ''} ${collection.id}`.toLowerCase();
        return `
            <label class="ticket-selector__option" data-option data-label="${escapeHtml(collection.name || collection.id)}" data-search="${escapeHtml(search)}">
                <input type="checkbox" data-option-input value="${escapeHtml(collection.id)}">
                <span>${escapeHtml(collection.name || collection.id)}</span>
            </label>
        `;
    }).join('');
    return `<div class="ticket-selector__options" data-selector-options>${options}</div>`;
}

function buildButtonCollectionSelectorMarkup() {
    const collections = Array.isArray(state.buttonCollections) ? state.buttonCollections : [];
    if (!collections.length) {
        return '<div class="command-hint">No button collections available.</div>';
    }
    const options = collections.map((collection) => {
        const search = `${collection.name || ''} ${collection.id}`.toLowerCase();
        return `
            <label class="ticket-selector__option" data-option data-label="${escapeHtml(collection.name || collection.id)}" data-search="${escapeHtml(search)}">
                <input type="checkbox" data-option-input value="${escapeHtml(collection.id)}">
                <span>${escapeHtml(collection.name || collection.id)}</span>
            </label>
        `;
    }).join('');
    return `<div class="ticket-selector__options" data-selector-options>${options}</div>`;
}

function buildTicketSystemSelectorMarkup() {
    const optionsMarkup = TICKET_SYSTEM_SELECTOR_OPTIONS.map((option) => {
        const search = `${option.label} ${option.description || ''}`.toLowerCase();
        return `
            <label class="ticket-selector__option" data-option data-label="${escapeHtml(option.label)}" data-search="${escapeHtml(search)}">
                <input type="checkbox" data-option-input value="${escapeHtml(option.value)}">
                <span class="ticket-selector__option-text">
                    <strong>${escapeHtml(option.label)}</strong>
                    ${option.description ? `<span class="ticket-selector__option-hint">${escapeHtml(option.description)}</span>` : ''}
                </span>
            </label>
        `;
    }).join('');
    return `
        <div class="command-hint">Override the global behaviour only when this collection needs something special.</div>
        <div class="ticket-selector__options" data-selector-options>
            ${optionsMarkup}
        </div>
    `;
}

function getTicketSelectorOptionLabel(controller, value) {
    if (!controller?.root || !value) return '';
    const inputs = controller.root.querySelectorAll('input[data-option-input]');
    const needle = String(value);
    for (const input of inputs) {
        if (String(input.value) !== needle) continue;
        const option = input.closest('[data-option]');
        if (!option) return needle;
        return option.dataset.label || option.dataset.name || option.textContent?.trim() || needle;
    }
    return needle;
}

function updateTicketSelectorSummary(controller, values = []) {
    if (!controller?.summary) return;
    const selection = controller.mode === 'single' ? values.slice(0, 1) : values;
    if (!selection.length) {
        controller.summary.innerHTML = `<span class="ticket-selector__placeholder">${escapeHtml(controller.placeholder || 'Select an option')}</span>`;
        controller.summary.setAttribute('data-selection-count', '0');
        return;
    }
    controller.summary.setAttribute('data-selection-count', String(selection.length));
    if (controller.mode === 'single') {
        const label = getTicketSelectorOptionLabel(controller, selection[0]) || selection[0];
        controller.summary.innerHTML = `<span class="ticket-selector__value">${escapeHtml(label)}</span>`;
        return;
    }
    const chips = selection.map((entry) => {
        const label = getTicketSelectorOptionLabel(controller, entry) || entry;
        return `<span class="ticket-selector__chip" data-value="${escapeHtml(entry)}">${escapeHtml(label)}</span>`;
    }).join('');
    controller.summary.innerHTML = chips;
}

function filterTicketSelectorOptions(controller, query) {
    if (!controller) return;
    const normalized = (query || '').trim().toLowerCase();
    controller.root.querySelectorAll('[data-option]').forEach((option) => {
        const haystack = option.dataset.search || '';
        const visible = !normalized || haystack.includes(normalized);
        option.classList.toggle('hidden', !visible);
    });
    controller.root.querySelectorAll('.ticket-selector__group').forEach((group) => {
        const groupName = group.dataset.categoryName || '';
        if (normalized && groupName.includes(normalized)) {
            group.classList.remove('hidden');
            group.querySelectorAll('[data-option]').forEach((option) => option.classList.remove('hidden'));
            return;
        }
        const hasVisible = group.querySelectorAll('[data-option]:not(.hidden)').length > 0;
        group.classList.toggle('hidden', !hasVisible);
    });
}

function updateTicketSelectorCategoryCheckboxes(controller) {
    if (!controller || controller.type !== 'channels') return;
    controller.root.querySelectorAll('[data-category-checkbox]').forEach((checkbox) => {
        const categoryId = checkbox.dataset.categoryId || '';
        const children = Array.from(controller.root.querySelectorAll('input[data-parent-id]')).filter((input) => input.dataset.parentId === categoryId);
        if (!children.length) {
            checkbox.checked = false;
            checkbox.indeterminate = false;
            checkbox.disabled = true;
            return;
        }
        const checkedCount = children.filter((input) => input.checked).length;
        checkbox.checked = checkedCount === children.length;
        checkbox.indeterminate = checkedCount > 0 && checkedCount < children.length;
        checkbox.disabled = false;
    });
}

function handleTicketSelectorChange(event, controller) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.matches('[data-category-checkbox]')) {
        const categoryId = target.dataset.categoryId || '';
        const children = Array.from(controller.root.querySelectorAll('input[data-parent-id]')).filter((input) => input.dataset.parentId === categoryId);
        children.forEach((input) => {
            input.checked = target.checked;
        });
        target.indeterminate = false;
        syncTicketSelectorValue(controller);
        updateTicketSelectorCategoryCheckboxes(controller);
        return;
    }
    if (target.matches('input[data-option-input]')) {
        if (controller.mode === 'single' && target.checked) {
            controller.root.querySelectorAll('input[data-option-input]').forEach((input) => {
                if (input !== target) {
                    input.checked = false;
                }
            });
        }
        if (controller.type === 'channels') {
            updateTicketSelectorCategoryCheckboxes(controller);
        }
        syncTicketSelectorValue(controller);
    }
}

function clearTicketSelector(controller) {
    if (!controller) return;
    controller.root.querySelectorAll('input[data-option-input]').forEach((input) => {
        input.checked = false;
    });
    controller.root.querySelectorAll('[data-category-checkbox]').forEach((checkbox) => {
        checkbox.checked = false;
        checkbox.indeterminate = false;
    });
    if (controller.searchInput) {
        controller.searchInput.value = '';
    }
    filterTicketSelectorOptions(controller, '');
    syncTicketSelectorValue(controller);
}

function readTicketSelectorStoredValues(controller) {
    if (!controller?.hiddenInput) return [];
    const rawValue = controller.hiddenInput.value || '';
    if (controller.mode === 'single') {
        return rawValue ? [String(rawValue).trim()] : [];
    }
    if (controller.storage === 'json') {
        return parseRoleFieldValue(rawValue);
    }
    return parseIdList(rawValue);
}

function setTicketSelectorStoredValues(controller, values, { silent = false } = {}) {
    if (!controller?.hiddenInput) return;
    let payload = '';
    if (controller.mode === 'single') {
        payload = values[0] || '';
    } else if (controller.storage === 'json') {
        payload = stringifyRoleFieldValue(values);
    } else {
        payload = joinIdList(values);
    }
    controller.hiddenInput.value = payload;
    if (!silent) {
        controller.hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

function applyTicketSelectorInputs(controller, values) {
    const normalized = Array.isArray(values) ? values.map((value) => String(value).trim()).filter(Boolean) : [];
    const selection = controller.mode === 'single' ? normalized.slice(0, 1) : Array.from(new Set(normalized));
    controller.root.querySelectorAll('input[data-option-input]').forEach((input) => {
        input.checked = selection.includes(input.value);
    });
    if (controller.type === 'channels') {
        updateTicketSelectorCategoryCheckboxes(controller);
    }
    return selection;
}

function hydrateTicketSelectorSelection(controller, { silent = false } = {}) {
    if (!controller) return;
    const stored = readTicketSelectorStoredValues(controller);
    const selection = applyTicketSelectorInputs(controller, stored);
    setTicketSelectorStoredValues(controller, selection, { silent: true });
    updateTicketSelectorSummary(controller, selection);
    if (!silent) {
        controller.hiddenInput?.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

function syncTicketSelectorValue(controller, { silent = false } = {}) {
    if (!controller) return;
    const selected = Array.from(controller.root.querySelectorAll('input[data-option-input]:checked')).map((input) => input.value).filter(Boolean);
    const normalized = controller.mode === 'single' ? (selected[0] ? [selected[0]] : []) : Array.from(new Set(selected));
    setTicketSelectorStoredValues(controller, normalized, { silent });
    updateTicketSelectorSummary(controller, normalized);
}

function refreshTicketSelectors() {
    ticketSelectorControllers.forEach((controller, element) => {
        if (!element.isConnected) {
            ticketSelectorControllers.delete(element);
            return;
        }
        renderTicketSelectorOptions(controller);
    });
}

function setTicketSelectorFieldValue(field, values, scope = 'settings') {
    const controller = findTicketSelectorControllerByField(field, scope);
    if (!controller) return;
    const normalized = normalizeSelectorValuesForController(controller, values);
    applyTicketSelectorInputs(controller, normalized);
    setTicketSelectorStoredValues(controller, normalized, { silent: true });
    updateTicketSelectorSummary(controller, normalized);
    if (controller.type === 'channels') {
        updateTicketSelectorCategoryCheckboxes(controller);
    }
}

function handleTicketSelectorPointerDown(event) {
    const element = event.target.closest('[data-ticket-selector]');
    if (!element) {
        closeAllTicketSelectors();
        return;
    }
    const controller = ticketSelectorControllers.get(element);
    closeAllTicketSelectors(controller || null);
    if (controller) {
        openTicketSelector(controller);
    }
}

document.addEventListener('pointerdown', handleTicketSelectorPointerDown);

function buildOptionToggleControl({ field, title, description, enabled = true, ariaLabel = '' }) {
    const checkedAttr = enabled ? ' checked' : '';
    const ariaAttr = ariaLabel ? ` aria-label="${escapeHtml(ariaLabel)}"` : '';
    const descriptionCopy = description
        ? `<small class="option-toggle__hint">${escapeHtml(description)}</small>`
        : '';
    return `
        <label class="option-toggle embed-switch">
            <div class="option-toggle__text">
                <span class="option-toggle__title">${escapeHtml(title)}</span>
                ${descriptionCopy}
            </div>
            <input type="checkbox" data-field="${escapeHtml(field)}"${checkedAttr}${ariaAttr}>
        </label>`;
}

function buildOptionToggleRow(option) {
    const toggles = [
        {
            field: 'sendFeedback',
            title: 'Send feedback request',
            description: 'DM members a short rating prompt after their ticket closes.',
            enabled: option?.sendFeedback !== false,
            ariaLabel: 'Toggle post-ticket feedback DM for this option'
        },
        {
            field: 'sendLog',
            title: 'DM log link',
            description: 'Send the dashboard log link via DM without attaching the HTML file.',
            enabled: option?.sendLog !== false,
            ariaLabel: 'Toggle DM log link for this option'
        }
    ];

    return `
        <div class="option-toggle-row">
            ${toggles.map((toggle) => buildOptionToggleControl(toggle)).join('')}
        </div>`;
}

function createEmptyTicketEmbed() {
    return {
        enabled: true,
        title: '',
        description: '',
        color: TICKET_EMBED_COLOR_FALLBACK,
        footerText: '',
        footerIcon: '',
        authorName: '',
        authorIcon: '',
        thumbnail: '',
        image: '',
        fields: []
    };
}

function normalizeTicketEmbed(rawEmbed) {
    const base = createEmptyTicketEmbed();
    const embed = rawEmbed && typeof rawEmbed === 'object' ? rawEmbed : {};
    const safeColor = /^#?[0-9A-Fa-f]{6}$/.test(embed.color || '')
        ? embed.color.startsWith('#') ? embed.color : `#${embed.color}`
        : TICKET_EMBED_COLOR_FALLBACK;

    base.enabled = embed.enabled !== false;
    base.title = typeof embed.title === 'string' ? embed.title : '';
    base.description = typeof embed.description === 'string' ? embed.description : '';
    base.color = safeColor;
    base.footerText = typeof embed.footerText === 'string' ? embed.footerText : '';
    base.footerIcon = typeof embed.footerIcon === 'string' ? embed.footerIcon : '';
    base.authorName = typeof embed.authorName === 'string' ? embed.authorName : '';
    base.authorIcon = typeof embed.authorIcon === 'string' ? embed.authorIcon : '';
    base.thumbnail = typeof embed.thumbnail === 'string' ? embed.thumbnail : '';
    base.image = typeof embed.image === 'string' ? embed.image : '';
    base.fields = Array.isArray(embed.fields)
        ? embed.fields.slice(0, TICKET_EMBED_FIELD_LIMIT).map((field) => ({
            name: typeof field?.name === 'string' ? field.name : '',
            value: typeof field?.value === 'string' ? field.value : '',
            inline: field?.inline === true
        }))
        : [];
    return base;
}

function parseTicketEmbed(value) {
    if (!value) return createEmptyTicketEmbed();
    try {
        const parsed = JSON.parse(value);
        return normalizeTicketEmbed(parsed);
    } catch (error) {
        return createEmptyTicketEmbed();
    }
}

function stringifyTicketEmbed(embed) {
    try {
        return JSON.stringify(embed || null);
    } catch (error) {
        return '';
    }
}

function renderTicketEmbedMediaControl({ field, value, heading, hint = '', buttonLabel = 'Upload image', aspect = 'square', shape = 'square' }) {
    const previewClasses = ['embed-media-preview'];
    if (aspect === 'landscape') {
        previewClasses.push('embed-media-preview--landscape');
    } else {
        previewClasses.push('embed-media-preview--square');
    }
    if (shape === 'circle') {
        previewClasses.push('embed-media-preview--circle');
    }

    const hasValue = Boolean(value);
    const previewHtml = hasValue
        ? `<img src="${escapeHtml(value)}" alt="${escapeHtml(heading)}" loading="lazy">`
        : '<span class="embed-media-preview__placeholder">No image selected</span>';

    return `
        <div class="embed-media-control" data-ticket-embed-media-field="${escapeHtml(field)}" data-ticket-embed-media-label="${escapeHtml(heading)}">
            <header class="embed-media-control__header">
                <span>${escapeHtml(heading)}</span>
                ${hint ? `<p>${escapeHtml(hint)}</p>` : ''}
            </header>
            <div class="embed-media-control__body">
                <div class="${previewClasses.join(' ')}" data-ticket-embed-media-preview ${hasValue ? '' : 'data-empty'}>
                    ${previewHtml}
                </div>
                <div class="embed-media-control__inputs">
                    <label class="embed-form-control">
                        <span class="embed-form-label">Image URL</span>
                        <input class="embed-input" type="url" data-ticket-embed-input="${escapeHtml(field)}" value="${escapeHtml(value || '')}" placeholder="https://...">
                    </label>
                    <div class="embed-media-actions">
                        <button type="button" class="embed-media-button" data-ticket-embed-action="trigger-upload" data-ticket-embed-path="${escapeHtml(field)}" data-upload-label="${escapeHtml(buttonLabel)}">${escapeHtml(buttonLabel)}</button>
                        <button type="button" class="embed-media-button embed-media-button--ghost" data-ticket-embed-action="clear-media" data-ticket-embed-path="${escapeHtml(field)}" ${hasValue ? '' : 'disabled'}>Remove</button>
                        <input type="file" accept="image/*" data-ticket-embed-upload-input data-ticket-embed-path="${escapeHtml(field)}" hidden>
                    </div>
                    <p class="embed-media-feedback" data-ticket-embed-media-feedback></p>
                </div>
            </div>
        </div>
    `;
}

function renderTicketImageSummary() {
    return `
        <div class="ticket-display-summary ticket-display-summary--image">
            <div>
                <p class="ticket-display-summary__title">Image mode</p>
                <p class="ticket-display-summary__hint">Uses the configured internal image for this option. Update the image in ticket assets if you need a custom look.</p>
            </div>
        </div>
    `;
}

function renderTicketEmbedSummary(embed) {
    const safe = normalizeTicketEmbed(embed);
    const title = safe.title || 'Embed title';
    const description = safe.description || 'Embed description';
    return `
        <div class="ticket-display-summary ticket-display-summary--embed">
            <div class="ticket-display-summary__header">
                <span class="ticket-display-pill">Embed</span>
                <button type="button" class="ticket-display-edit" data-action="edit-ticket-embed">Edit embed</button>
            </div>
            <div class="ticket-display-preview">
                <p class="ticket-display-summary__hint">Uses the configured internal Embed for this option. Update the embed in ticket assets if you need a custom look.</p>
            </div>
        </div>
    `;
} 

function renderTicketDisplayControls(option = {}) {
    const displayType = option?.displayType === 'embed' ? 'embed' : 'image';
    const embedValue = stringifyTicketEmbed(normalizeTicketEmbed(option?.embed));
    return `
        <div class="ticket-display" data-ticket-display>
            <input type="hidden" data-field="displayType" value="${displayType}">
            <input type="hidden" data-field="embed" value='${escapeHtml(embedValue)}'>
            <div class="ticket-display__toggle" role="group" aria-label="Choose image or embed">
                <button type="button" class="ticket-display__choice ${displayType === 'image' ? 'is-active' : ''}" data-ticket-display-choice="image">Image</button>
                <button type="button" class="ticket-display__choice ${displayType === 'embed' ? 'is-active' : ''}" data-ticket-display-choice="embed">Embed</button>
            </div>
            <div class="ticket-display__summary" data-ticket-display-summary>
                ${displayType === 'embed' ? renderTicketEmbedSummary(option?.embed) : renderTicketImageSummary()}
            </div>
        </div>
    `;
}

function getTicketEmbedFromRow(row) {
    const embedInput = row?.querySelector('input[data-field="embed"]');
    return parseTicketEmbed(embedInput?.value || '');
}

function setTicketEmbedOnRow(row, embed) {
    const embedInput = row?.querySelector('input[data-field="embed"]');
    if (embedInput) {
        embedInput.value = stringifyTicketEmbed(embed || createEmptyTicketEmbed());
    }
    updateTicketDisplaySummary(row);
}

function updateTicketDisplaySummary(row) {
    if (!row) return;
    const summary = row.querySelector('[data-ticket-display-summary]');
    const displayTypeInput = row.querySelector('input[data-field="displayType"]');
    const displayType = displayTypeInput?.value === 'embed' ? 'embed' : 'image';
    const embedValue = displayType === 'embed' ? getTicketEmbedFromRow(row) : null;
    if (summary) {
        summary.innerHTML = displayType === 'embed' ? renderTicketEmbedSummary(embedValue) : renderTicketImageSummary();
    }
    row.querySelectorAll('[data-ticket-display-choice]').forEach((button) => {
        const choice = button.dataset.ticketDisplayChoice;
        button.classList.toggle('is-active', choice === displayType);
    });
}

function setTicketDisplayType(row, nextType) {
    if (!row || !nextType) return;
    const normalized = nextType === 'embed' ? 'embed' : 'image';
    const input = row.querySelector('input[data-field="displayType"]');
    if (input) {
        input.value = normalized;
    }
    updateTicketDisplaySummary(row);
}

function renderMenuOptions(options = []) {
    if (!menuOptionsContainer) return;
    const normalizedOptions = Array.isArray(options) && options.length
        ? options.slice(0, MENU_OPTION_LIMIT)
        : [{ label: '', value: '', description: '', emoji: '', category: '', roles: [], inferiorContent: '', logchannel: '', ticket_name: '', claim_ticket_name: '', close_ticket_name: '', count: 0 }];
    destroyTicketSelectors(menuOptionsContainer);
    menuOptionsContainer.innerHTML = normalizedOptions.map((option, index) => {
        const roles = Array.isArray(option.roles) ? option.roles : [];
        const emojiValue = formatEmojiValueForInput(option.emoji);
        return `
        <div class="menu-option-row" data-option-id="${option.id || ''}" data-option-value="${escapeHtml(option.value || '')}" data-option-index="${index}">
            <input type="hidden" data-field="value" value="${escapeHtml(option.value || '')}">
            ${renderTicketDisplayControls(option)}
            <div class="menu-option-grid">
                <label>
                    <span>Label</span>
                    <input type="text" data-field="label" value="${escapeHtml(option.label || '')}" required>
                </label>
                <label>
                    <span>Description</span>
                    <input type="text" data-field="description" value="${escapeHtml(option.description || '')}">
                </label>
            </div>
            <div class="menu-option-meta-grid">
                <label>
                    <span>Emoji</span>
                    ${buildMenuEmojiPickerMarkup(emojiValue)}
                </label>
                <label>
                    <span>Category</span>
                    <div class="ticket-selector" data-ticket-selector data-selector-scope="menu" data-selector-field="category" data-selector-type="categories" data-selector-mode="single" data-selector-placeholder="Select a category">
                        <input type="hidden" data-field="category" value="${escapeHtml(option.category || '')}">
                        <div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0" aria-expanded="false">Select a category</div>
                        <div class="ticket-selector__header">
                            <input type="text" class="ticket-selector__search" data-selector-search placeholder="Search categories" autocomplete="off">
                            <button type="button" class="ticket-selector__clear" data-selector-clear>Clear</button>
                        </div>
                        <div class="ticket-selector__list" data-selector-list aria-hidden="true">
                            <div class="command-hint">Categories will load shortly.</div>
                        </div>
                    </div>
                </label>
            </div>
            <label class="form-field">
                <span>Roles</span>
                <small class="field-hint">Members must match one of these roles to see the option.</small>
                <div class="ticket-selector" data-ticket-selector data-selector-scope="menu" data-selector-field="roles" data-selector-type="roles" data-selector-mode="multi" data-selector-storage="json" data-selector-placeholder="Add allowed roles">
                    <input type="hidden" data-field="roles" value='${escapeHtml(stringifyRoleFieldValue(roles))}'>
                    <div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0" aria-expanded="false">Add allowed roles</div>
                    <div class="ticket-selector__header">
                        <input type="text" class="ticket-selector__search" data-selector-search placeholder="Search roles" autocomplete="off">
                        <button type="button" class="ticket-selector__clear" data-selector-clear>Clear</button>
                    </div>
                    <div class="ticket-selector__list" data-selector-list aria-hidden="true">
                        <div class="command-hint">Roles will load shortly.</div>
                    </div>
                </div>
            </label>
            <label class="form-field">
                <span>Log channel override</span>
                <small class="field-hint">Leave empty to inherit the global log channel.</small>
                <div class="ticket-selector" data-ticket-selector data-selector-scope="menu" data-selector-field="logchannel" data-selector-type="channels" data-selector-mode="single" data-selector-placeholder="Follow global log channel">
                    <input type="hidden" data-field="logchannel" value="${escapeHtml(option.logchannel || '')}">
                    <div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0" aria-expanded="false">Follow global log channel</div>
                    <div class="ticket-selector__header">
                        <input type="text" class="ticket-selector__search" data-selector-search placeholder="Search channels" autocomplete="off">
                        <button type="button" class="ticket-selector__clear" data-selector-clear>Inherit global</button>
                    </div>
                    <div class="ticket-selector__list" data-selector-list aria-hidden="true">
                        <div class="command-hint">Channels will load shortly.</div>
                    </div>
                </div>
            </label>
            <label class="form-field">
                <span>Inferior content</span>
                <textarea rows="2" data-field="inferiorContent">${escapeHtml(option.inferiorContent || '')}</textarea>
            </label>
            <label class="form-field">
                <span>Ticket name template (optional)</span>
                <small class="field-hint">Supports {reason}, {user}, {count}.</small>
                <input type="text" data-field="ticket_name" value="${escapeHtml(option.ticket_name || '')}" placeholder="tc-{count}-{user}">
            </label>
            <label class="form-field">
                <span>Claim name template (optional)</span>
                <small class="field-hint">Supports {reason}, {user}, {count}, {admin}, {server}.</small>
                <input type="text" data-field="claim_ticket_name" value="${escapeHtml(option.claim_ticket_name || '')}" placeholder="claim-{count}-{admin}">
            </label>
            <label class="form-field">
                <span>Close name template (optional)</span>
                <small class="field-hint">Uses same aliases; falls back to ticket template.</small>
                <input type="text" data-field="close_ticket_name" value="${escapeHtml(option.close_ticket_name || '')}" placeholder="closed-{count}-{admin}">
            </label>
            ${buildOptionToggleRow(option)}
            <div class="menu-option-actions">
                <button type="button" class="menu-action-button menu-action-button--danger" data-action="remove-option">Remove</button>
            </div>
        </div>`;
    }).join('');
    updateMenuOptionLimitState(normalizedOptions.length);
    refreshMenuEmojiControls(menuOptionsContainer);
    initTicketSelectors(menuOptionsContainer);
}

function getCurrentMenuOptionCount() {
    if (!menuOptionsContainer) return 0;
    return menuOptionsContainer.querySelectorAll('.menu-option-row').length;
}

function updateMenuOptionLimitState(optionCount = getCurrentMenuOptionCount()) {
    if (!menuOptionAdd) return;
    const atLimit = optionCount >= MENU_OPTION_LIMIT;
    menuOptionAdd.disabled = atLimit;
    if (atLimit) {
        menuOptionAdd.setAttribute('aria-disabled', 'true');
        menuOptionAdd.title = `You can add up to ${MENU_OPTION_LIMIT} options per collection.`;
    } else {
        menuOptionAdd.removeAttribute('aria-disabled');
        menuOptionAdd.removeAttribute('title');
    }
}

function getRoleColorHex(roleId) {
    if (!roleId) return '';
    const match = (state.resources.roles || []).find((role) => String(role.id) === String(roleId));
    const value = Number(match?.color);
    if (!Number.isFinite(value) || value <= 0) return '';
    return `#${value.toString(16).padStart(6, '0')}`.toUpperCase();
}

function initTicketTableEvents() {
    const searchHandler = debounce((value) => {
        state.table.search = value.trim();
        state.table.page = 1;
        if (state.guildId) {
            loadTicketTable({ showSkeleton: !state.table.tickets.length });
        }
    }, 400);

    ticketTableElements.status?.addEventListener('change', (event) => {
        state.table.status = event.target.value || '';
        state.table.page = 1;
        if (state.guildId) {
            loadTicketTable({ showSkeleton: !state.table.tickets.length });
        }
    });

    ticketTableElements.menuCollection?.addEventListener('change', (event) => {
        const nextValue = event.target.value || '';
        state.table.menuCollectionId = nextValue || null;
        state.table.menuOptionId = null;
        populateTicketTableMenuOptions();
        if (nextValue) {
            clearButtonFilterSelection();
        }
        state.table.page = 1;
        if (state.guildId) {
            loadTicketTable({ showSkeleton: !state.table.tickets.length });
        }
        loadMenuInsights();
    });

    ticketTableElements.menuOption?.addEventListener('change', (event) => {
        const value = event.target.value || '';
        state.table.menuOptionId = value || null;
        state.table.page = 1;
        if (state.guildId) {
            loadTicketTable({ showSkeleton: !state.table.tickets.length });
        }
    });

    ticketTableElements.buttonCollection?.addEventListener('change', (event) => {
        const nextValue = event.target.value || '';
        state.table.buttonCollectionId = nextValue || null;
        state.table.buttonOptionId = null;
        populateTicketTableButtonOptions();
        if (nextValue) {
            clearMenuFilterSelection();
        }
        state.table.page = 1;
        if (state.guildId) {
            loadTicketTable({ showSkeleton: !state.table.tickets.length });
        }
        loadMenuInsights();
    });

    ticketTableElements.buttonOption?.addEventListener('change', (event) => {
        const value = event.target.value || '';
        state.table.buttonOptionId = value || null;
        state.table.page = 1;
        if (state.guildId) {
            loadTicketTable({ showSkeleton: !state.table.tickets.length });
        }
    });

    ticketTableElements.search?.addEventListener('input', (event) => {
        searchHandler(event.target.value || '');
    });

    ticketTableElements.prevButton?.addEventListener('click', () => {
        if (!state.guildId || state.table.page <= 1) return;
        state.table.page -= 1;
        loadTicketTable({ showSkeleton: false });
    });

    ticketTableElements.nextButton?.addEventListener('click', () => {
        if (!state.guildId || state.table.page >= state.table.pages) return;
        state.table.page += 1;
        loadTicketTable({ showSkeleton: false });
    });

    ticketTableElements.range?.addEventListener('change', (event) => {
        const nextRange = event.target.value || 'week';
        state.table.range = nextRange;
        if (nextRange !== 'custom') {
            state.table.start = null;
            state.table.end = null;
        }
    });

    ticketTableElements.exportButton?.addEventListener('click', () => {
        exportTicketTable();
    });

}

menuList?.addEventListener('click', (event) => {
    const target = event.target.closest('[data-menu-id]');
    if (!target) return;
    selectMenuCollection(target.dataset.menuId);
});

menuList?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest('[data-menu-id]');
    if (!target) return;
    event.preventDefault();
    selectMenuCollection(target.dataset.menuId);
});

menuAddButton?.addEventListener('click', () => {
    if ((state.menuCollections?.length || 0) >= MENU_COLLECTION_LIMIT) {
        return;
    }
    state.selectedCollectionId = null;
    populateMenuForm(null);
});

menuSendButton?.addEventListener('click', () => {
    openSendModal('menu');
});

menuOptionAdd?.addEventListener('click', () => {
    if (getCurrentMenuOptionCount() >= MENU_OPTION_LIMIT) {
        return;
    }
    const currentOptions = Array.from(menuOptionsContainer?.querySelectorAll('.menu-option-row') || [])
        .map((row) => extractOptionFromRow(row))
        .filter(Boolean);
    renderMenuOptions([...currentOptions, { label: '', value: '', description: '', emoji: '', category: '', roles: [], inferiorContent: '', logchannel: '' }]);
    handleMenuFormChange();
});

menuOptionsContainer?.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action="remove-option"]');
    if (!button) return;
    const row = button.closest('.menu-option-row');
    row?.remove();
    updateMenuOptionLimitState();
    handleMenuFormChange();
});

menuOptionsContainer?.addEventListener('click', (event) => {
    const choiceButton = event.target.closest('[data-ticket-display-choice]');
    if (choiceButton) {
        const row = choiceButton.closest('.menu-option-row');
        const nextType = choiceButton.dataset.ticketDisplayChoice;
        setTicketDisplayType(row, nextType);
        handleMenuFormChange();
        return;
    }

    const editButton = event.target.closest('[data-action="edit-ticket-embed"]');
    if (editButton) {
        const row = editButton.closest('.menu-option-row');
        openTicketEmbedModal(row);
    }
});

menuForm?.addEventListener('click', (event) => {
    handleMenuEmojiInteractions(event);
});

menuForm?.addEventListener('input', (event) => {
    if (event.target.matches('[data-menu-emoji-search]')) {
        const control = event.target.closest('[data-menu-emoji]');
        filterMenuEmojiGrid(control, event.target.value || '');
        return;
    }
    if (event.target.matches('[data-selector-search]')) {
        return;
    }
    handleMenuFormChange();
});

menuOptionsContainer?.addEventListener('change', (event) => {
    if (event.target.matches('input[data-field="category"], input[data-field="roles"]')) {
        handleMenuFormChange();
    }
});

menuPreviewOptionSelect?.addEventListener('change', (event) => {
    const value = event.target.value;
    updateMenuPreviewReply(value);
    setActivePreviewOptionCard(value);
    setMenuPreviewDiscordSelectSelection(value);
});

menuPreviewOptionList?.addEventListener('click', (event) => {
    const optionButton = event.target.closest('[data-preview-option]');
    if (!optionButton) return;
    const optionId = optionButton.dataset.previewOption || '';
    if (!optionId) return;
    if (menuPreviewOptionSelect) {
        menuPreviewOptionSelect.value = optionId;
        menuPreviewOptionSelect.dispatchEvent(new Event('change', { bubbles: true }));
        return;
    }
    updateMenuPreviewReply(optionId);
    setActivePreviewOptionCard(optionId);
    setMenuPreviewDiscordSelectSelection(optionId);
});

menuPreviewCollectionSelect?.addEventListener('change', (event) => {
    const value = event.target.value;
    if (!value) {
        event.target.value = state.selectedCollectionId || '';
        return;
    }
    selectMenuCollection(value);
});

document.addEventListener('click', (event) => {
    if (event.target.closest('[data-menu-emoji]')) return;
    closeAllMenuEmojiDropdowns();
});

buttonList?.addEventListener('click', (event) => {
    const target = event.target.closest('[data-button-id]');
    if (!target) return;
    selectButtonCollection(target.dataset.buttonId);
});

buttonList?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest('[data-button-id]');
    if (!target) return;
    event.preventDefault();
    selectButtonCollection(target.dataset.buttonId);
});

buttonAddButton?.addEventListener('click', () => {
    if ((state.buttonCollections?.length || 0) >= BUTTON_COLLECTION_LIMIT) {
        return;
    }
    state.selectedButtonCollectionId = null;
    populateButtonForm(null);
});

buttonSendButton?.addEventListener('click', () => {
    openSendModal('button');
});

buttonOptionAdd?.addEventListener('click', () => {
    if (getCurrentButtonOptionCount() >= BUTTON_OPTION_LIMIT) {
        return;
    }
    const currentOptions = Array.from(buttonOptionsContainer?.querySelectorAll('.menu-option-row') || [])
        .map((row) => extractButtonOptionFromRow(row))
        .filter(Boolean);
    renderButtonOptions([...currentOptions, { label: '', description: '', style: 'Secondary', emoji: '', category: '', roles: [], logchannel: '', inferiorContent: '', internalImage: '', count: 0 }]);
    handleButtonFormChange();
});

buttonOptionsContainer?.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action="remove-button-option"]');
    if (!button) return;
    const row = button.closest('.menu-option-row');
    row?.remove();
    updateButtonOptionLimitState();
    handleButtonFormChange();
});

buttonOptionsContainer?.addEventListener('click', (event) => {
    const choiceButton = event.target.closest('[data-ticket-display-choice]');
    if (choiceButton) {
        const row = choiceButton.closest('.menu-option-row');
        const nextType = choiceButton.dataset.ticketDisplayChoice;
        setTicketDisplayType(row, nextType);
        handleButtonFormChange();
        return;
    }

    const editButton = event.target.closest('[data-action="edit-ticket-embed"]');
    if (editButton) {
        const row = editButton.closest('.menu-option-row');
        openTicketEmbedModal(row);
    }
});

buttonOptionsContainer?.addEventListener('change', (event) => {
    if (event.target.matches('input[data-field="category"], input[data-field="roles"], input[data-field="logchannel"]')) {
        handleButtonFormChange();
    }
});

buttonForm?.addEventListener('click', (event) => {
    if (handleMenuEmojiInteractions(event, handleButtonFormChange)) {
        return;
    }
});

buttonForm?.addEventListener('input', (event) => {
    if (event.target.matches('[data-menu-emoji-search]') || event.target.matches('[data-selector-search]')) {
        return;
    }
    handleButtonFormChange();
});

buttonForm?.addEventListener('change', (event) => {
    if (event.target.matches('[data-selector-search]')) return;
    if (event.target.name === 'form_system') {
        syncButtonFormToggleStatus();
    }
    handleButtonFormChange();
});

buttonForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!guildId) return;
    if (!requireTicketEditPermission('save button collections')) {
        return;
    }
    const elements = buttonForm.elements;
    const drafts = collectButtonOptions();
    const creatingNewCollection = !elements.collection_id.value;
    if (creatingNewCollection && (state.buttonCollections?.length || 0) >= BUTTON_COLLECTION_LIMIT) {
        window.alert(`You can create up to ${BUTTON_COLLECTION_LIMIT} button collections. Delete one before adding another.`);
        return;
    }
    if (getCurrentButtonOptionCount() > BUTTON_OPTION_LIMIT) {
        window.alert(`Button collections can include up to ${BUTTON_OPTION_LIMIT} buttons. Remove extras before saving.`);
        return;
    }
        const payload = {
        id: elements.collection_id.value || '',
        name: elements.name.value.trim(),
        ticket_system: elements.ticket_system?.value?.trim() || '',
            form_system: Boolean(elements.form_system?.checked),
        manager_roles_id: Array.from(new Set(parseIdList(elements.manager_roles_id?.value || ''))),
        options: mapButtonOptionsForSave(drafts)
    };
    if (!payload.id) {
        payload.id = generateRandomNumericId();
    }
    const collectionId = elements.collection_id.value;
    const previousIds = new Set(state.buttonCollections.map((collection) => collection.id));
    if (buttonChangeSave) {
        buttonChangeSave.disabled = true;
        buttonChangeSave.textContent = 'Saving…';
    }
    try {
        if (collectionId) {
            const response = await fetchJSON(`/api/guild/${guildId}/tickets/button-collections/${collectionId}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
                loaderMessage: 'Updating button collection...'
            });
            state.buttonCollections = response?.collections || [];
            state.selectedButtonCollectionId = collectionId ? String(collectionId) : null;
        } else {
            const response = await fetchJSON(`/api/guild/${guildId}/tickets/button-collections`, {
                method: 'POST',
                body: JSON.stringify(payload),
                loaderMessage: 'Creating button collection...'
            });
            state.buttonCollections = response?.collections || [];
            const created = state.buttonCollections.find((collection) => !previousIds.has(collection.id));
            state.selectedButtonCollectionId = created?.id
                ? String(created.id)
                : (state.buttonCollections[0]?.id ? String(state.buttonCollections[0].id) : null);
        }
        renderButtonCollections();
    } catch (error) {
        console.error('[ticket-dashboard] Failed to save button collection', error);
        if (error?.message && error.message.toLowerCase().includes('owner guard')) {
            showOwnerGuardWarning(error.message);
        }
    } finally {
        if (buttonChangeSave) {
            buttonChangeSave.disabled = false;
            buttonChangeSave.textContent = 'Save changes';
        }
    }
});

syncButtonFormToggleStatus();

buttonChangeSave?.addEventListener('click', (event) => {
    event.preventDefault();
    buttonForm?.requestSubmit();
});

buttonChangeCancel?.addEventListener('click', (event) => {
    event.preventDefault();
    const current = getSelectedButtonCollection();
    populateButtonForm(current);
    setButtonFormDirty(false);
});

buttonDeleteButton?.addEventListener('click', async () => {
    if (!guildId || !state.selectedButtonCollectionId) return;
    if (!requireTicketEditPermission('delete button collections')) {
        return;
    }
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/button-collections/${state.selectedButtonCollectionId}`, {
            method: 'DELETE',
            loaderMessage: 'Deleting button collection...'
        });
        state.buttonCollections = response?.collections || [];
        state.selectedButtonCollectionId = state.buttonCollections[0]?.id ? String(state.buttonCollections[0].id) : null;
        renderButtonCollections();
    } catch (error) {
        console.error('[ticket-dashboard] Failed to delete button collection', error);
        if (error?.message && error.message.toLowerCase().includes('owner guard')) {
            showOwnerGuardWarning(error.message);
        }
    }
});

buttonPreviewCollectionSelect?.addEventListener('change', (event) => {
    const value = event.target.value;
    if (!value) {
        event.target.value = state.selectedButtonCollectionId || '';
        return;
    }
    selectButtonCollection(value);
});

buttonPreviewActions?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-preview-button]');
    if (!button) return;
    event.preventDefault();
    handleButtonPreviewSelection(button.dataset.previewButton || '');
});

function extractOptionFromRow(row) {
    if (!row) return null;
    const getValue = (selector) => row.querySelector(selector)?.value?.trim() || '';
    const emojiSelect = row.querySelector('[data-field="emoji"]');
    const categorySelect = row.querySelector('[data-field="category"]');
    const rolesControl = row.querySelector('input[data-field="roles"]');
    const logChannelInput = row.querySelector('input[data-field="logchannel"]');
    const selectedRoles = parseRoleFieldValue(rolesControl?.value || '[]');
    const storedValue = getValue('[data-field="value"]') || row.dataset.optionValue || '';
    const feedbackToggle = row.querySelector('input[data-field="sendFeedback"]');
    const logToggle = row.querySelector('input[data-field="sendLog"]');
    const displayTypeInput = row.querySelector('input[data-field="displayType"]');
    const embedInput = row.querySelector('input[data-field="embed"]');
    const displayType = displayTypeInput?.value === 'embed' ? 'embed' : 'image';
    const embed = displayType === 'embed' ? parseTicketEmbed(embedInput?.value) : null;
    return {
        id: row.dataset.optionId || undefined,
        label: getValue('[data-field="label"]'),
        value: storedValue,
        description: getValue('[data-field="description"]'),
        emoji: emojiSelect?.value?.trim() || '',
        category: categorySelect?.value?.trim() || '',
        roles: selectedRoles,
        displayType,
        embed,
        inferiorContent: getValue('[data-field="inferiorContent"]'),
        logchannel: logChannelInput?.value?.trim() || '',
        ticket_name: getValue('[data-field="ticket_name"]'),
        claim_ticket_name: getValue('[data-field="claim_ticket_name"]'),
        close_ticket_name: getValue('[data-field="close_ticket_name"]'),
        sendFeedback: feedbackToggle ? feedbackToggle.checked : true,
        sendLog: logToggle ? logToggle.checked : true,
        count: undefined
    };
}

function generateOptionValue(label, index) {
    const fallback = `option_${index + 1}`;
    if (!label) return fallback;
    const slug = label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60);
    return slug || fallback;
}

function collectMenuOptions() {
    return Array.from(menuOptionsContainer?.querySelectorAll('.menu-option-row') || [])
        .map((row, index) => {
            const option = extractOptionFromRow(row);
            if (!option || !option.label) return null;
            if (!option.value) {
                option.value = generateOptionValue(option.label, index);
            }
            return option;
        })
        .filter(Boolean);
}

function mapMenuOptionsForSave(options = []) {
    const limitedOptions = Array.isArray(options) ? options.slice(0, MENU_OPTION_LIMIT) : [];
    return limitedOptions.map((option, index) => {
        if (!option || !option.label) return null;
        const label = option.label.trim();
        if (!label) return null;
        const value = option.value || generateOptionValue(label, index);
        const description = typeof option.description === 'string' ? option.description.trim() : '';
        const inferiorContent = typeof option.inferiorContent === 'string' ? option.inferiorContent.trim() : '';
        const normalizedRoles = Array.isArray(option.roles) ? option.roles.map((role) => String(role)).filter(Boolean) : [];
        const normalizedCategory = option.category?.trim() || '';
        const normalizedLogChannel = option.logchannel?.trim() || '';
        const optionId = option.id ? String(option.id) : generateRandomNumericId();
        const displayType = option.displayType === 'embed' ? 'embed' : 'image';
        const embed = displayType === 'embed' ? normalizeTicketEmbed(option.embed) : null;
        return {
            id: optionId,
            label,
            description: description || null,
            emoji: normalizeEmojiPayloadFromInput(option.emoji),
            value,
            category: normalizedCategory || null,
            roles: normalizedRoles,
            displayType,
            embed,
            inferiorContent: inferiorContent || null,
            logchannel: normalizedLogChannel || null,
            ticket_name: option.ticket_name?.trim() ? option.ticket_name.trim() : null,
            claim_ticket_name: option.claim_ticket_name?.trim() ? option.claim_ticket_name.trim() : null,
            close_ticket_name: option.close_ticket_name?.trim() ? option.close_ticket_name.trim() : null,
            sendFeedback: option.sendFeedback === false ? false : true,
            sendLog: option.sendLog === false ? false : true
        };
    }).filter(Boolean);
}

menuForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!guildId) return;
    if (!requireTicketEditPermission('save menu collections')) {
        return;
    }
    const elements = menuForm.elements;
    const drafts = collectMenuOptions();
    const creatingNewCollection = !elements.collection_id.value;
    if (creatingNewCollection && (state.menuCollections?.length || 0) >= MENU_COLLECTION_LIMIT) {
        window.alert(`You can create up to ${MENU_COLLECTION_LIMIT} menu collections. Delete one before adding another.`);
        return;
    }
    if (getCurrentMenuOptionCount() > MENU_OPTION_LIMIT) {
        window.alert(`Discord select menus support up to ${MENU_OPTION_LIMIT} options. Remove extras before saving.`);
        return;
    }
    const payload = {
        id: elements.collection_id.value || '',
        name: elements.name.value.trim(),
        placeholder: elements.placeholder.value.trim(),
        emoji: normalizeEmojiPayloadFromInput(elements.emoji?.value?.trim() || ''),
        min_values: Number(elements.min_values.value) || 1,
        max_values: Number(elements.max_values.value) || 1,
        ticket_system: elements.ticket_system?.value?.trim() || '',
        manager_roles_id: Array.from(new Set(parseIdList(elements.collection_manager_roles_id?.value || ''))),
        options: mapMenuOptionsForSave(drafts)
    };
    if (!payload.id) {
        payload.id = generateRandomNumericId();
    }
    const collectionId = elements.collection_id.value;
    const previousIds = new Set(state.menuCollections.map((collection) => collection.id));
    if (menuChangeSave) {
        menuChangeSave.disabled = true;
        menuChangeSave.textContent = 'Saving…';
    }
    try {
        if (collectionId) {
            const response = await fetchJSON(`/api/guild/${guildId}/tickets/menu-collections/${collectionId}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
                loaderMessage: 'Updating collection...'
            });
            state.menuCollections = response?.collections || [];
            state.selectedCollectionId = collectionId ? String(collectionId) : null;
        } else {
            const response = await fetchJSON(`/api/guild/${guildId}/tickets/menu-collections`, {
                method: 'POST',
                body: JSON.stringify(payload),
                loaderMessage: 'Creating collection...'
            });
            state.menuCollections = response?.collections || [];
            const created = state.menuCollections.find((collection) => !previousIds.has(collection.id));
            state.selectedCollectionId = created?.id
                ? String(created.id)
                : (state.menuCollections[0]?.id ? String(state.menuCollections[0].id) : null);
        }
        renderMenuCollections();
    } catch (error) {
        console.error('[ticket-dashboard] Failed to save collection', error);
        if (error?.message && error.message.toLowerCase().includes('owner guard')) {
            showOwnerGuardWarning(error.message);
        }
    } finally {
        if (menuChangeSave) {
            menuChangeSave.disabled = false;
            menuChangeSave.textContent = 'Save changes';
        }
    }
});

menuForm?.addEventListener('change', (event) => {
    if (event.target.matches('[data-selector-search], [data-menu-emoji-search]')) {
        return;
    }
    handleMenuFormChange();
});

menuChangeSave?.addEventListener('click', (event) => {
    event.preventDefault();
    if (!menuForm) return;
    menuForm.requestSubmit();
});

menuChangeCancel?.addEventListener('click', (event) => {
    event.preventDefault();
    const current = getSelectedMenuCollection();
    populateMenuForm(current);
    setMenuFormDirty(false);
});

ticketSettingsForm?.addEventListener('input', (event) => {
    if (event.target.matches('[data-selector-search]')) return;
    handleTicketSettingsChange();
});

ticketSettingsForm?.addEventListener('change', (event) => {
    if (event.target.matches('[data-selector-search]')) return;
    handleTicketSettingsChange();
});

settingsChangeSave?.addEventListener('click', (event) => {
    event.preventDefault();
    ticketSettingsForm?.requestSubmit();
});

settingsChangeCancel?.addEventListener('click', (event) => {
    event.preventDefault();
    renderTicketSettingsForm();
});

menuDeleteButton?.addEventListener('click', async () => {
    if (!guildId || !state.selectedCollectionId) return;
    if (!requireTicketEditPermission('delete menu collections')) {
        return;
    }
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/menu-collections/${state.selectedCollectionId}`, {
            method: 'DELETE',
            loaderMessage: 'Deleting collection...'
        });
        state.menuCollections = response?.collections || [];
        state.selectedCollectionId = state.menuCollections[0]?.id ? String(state.menuCollections[0].id) : null;
        renderMenuCollections();
    } catch (error) {
        console.error('[ticket-dashboard] Failed to delete collection', error);
        if (error?.message && error.message.toLowerCase().includes('owner guard')) {
            showOwnerGuardWarning(error.message);
        }
    }
});

ticketSettingsForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!guildId) return;
    if (!requireTicketEditPermission('update ticket settings')) {
        return;
    }
    const formData = new FormData(ticketSettingsForm);
    const payload = {
        accept_channel_id: formData.get('accept_channel_id') || '',
        save_category_id: formData.get('save_category_id') || '',
        create_category_id: formData.get('create_category_id') || '',
        log_channel_id: formData.get('log_channel_id') || '',
        support_id: parseIdList(formData.get('support_id')),
        manager_roles_id: parseIdList(formData.get('manager_roles_id')),
        manager_users_id: parseIdList(formData.get('manager_users_id')),
        supperior_content: formData.get('supperior_content') || '',
        inferior_content: formData.get('inferior_content') || '',
        ticket_system: formData.get('ticket_system') || '',
        form_system: Boolean(ticketSettingsForm.elements.form_system?.checked)
    };
    const ticketNameRaw = formData.get('ticket_name');
    const ticketNameValue = ticketNameRaw === null || ticketNameRaw === '' ? null : Number(ticketNameRaw);
    if (Number.isFinite(ticketNameValue)) {
        payload.ticket_name = ticketNameValue;
    }

    ticketSettingsStatus.textContent = 'Saving...';
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/settings`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            loaderMessage: 'Saving settings...'
        });
        if (response?.settings && state.overview) {
            state.overview.settings = response.settings;
            renderTicketSettingsForm();
            applyOwnerGuardFromSettings(response.settings);
        }
        ticketSettingsStatus.textContent = 'Saved!';
        if (state.analyticsView === 'support') {
            await loadAdminStats({ limit: 12 });
        } else {
            state.adminStats = null;
        }
    } catch (error) {
        ticketSettingsStatus.textContent = 'Error';
        console.error('[ticket-dashboard] Failed to save settings', error);
        if (error?.message && error.message.toLowerCase().includes('owner guard')) {
            showOwnerGuardWarning(error.message);
        }
    }
});

ticketOwnersInput?.addEventListener('input', () => {
    if (!requireOwnerPanelPermission('update ticket owners')) {
        ticketOwnersInput.value = ticketOwnersBaselineValue;
        return;
    }
    handleTicketOwnersChange();
});

ownersChangeCancel?.addEventListener('click', (event) => {
    event.preventDefault();
    if (!ticketOwnersInput) return;
    ticketOwnersInput.value = ticketOwnersBaselineValue;
    setTicketOwnersDirty(false);
});

ticketOwnerSave?.addEventListener('click', async () => {
    if (!guildId) return;
    if (!requireOwnerPanelPermission('update ticket owners')) {
        return;
    }
    const owners = parseIdList(ticketOwnersInput.value);
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/settings`, {
            method: 'PUT',
            body: JSON.stringify({ manager_users_id: owners }),
            loaderMessage: 'Saving owners...'
        });
        if (response?.settings && state.overview) {
            state.overview.settings = response.settings;
            applyOwnerGuardFromSettings(response.settings);
        }
        state.owners = owners;
        ticketOwnersInput.value = joinIdList(owners);
        syncTicketOwnersBaseline();
    } catch (error) {
        console.error('[ticket-dashboard] Failed to save owners', error);
        const message = error?.message || 'Failed to save ticket owners.';
        if (message.toLowerCase().includes('owner guard')) {
            showOwnerGuardWarning(message);
        } else if (message.toLowerCase().includes('only the server owner')) {
            showOwnerPanelRestrictedMessage(message);
        } else {
            window.alert('Failed to save ticket owners. Please try again.');
        }
    }
});

ticketOwnerGuardToggle?.addEventListener('change', async (event) => {
    if (!guildId) return;
    if (!state.canToggleOwnerGuard) {
        event.preventDefault();
        ticketOwnerGuardToggle.checked = isOwnerGuardEnabled();
        showOwnerPanelRestrictedMessage('Only the server owner or subscription owner can change owner guard.');
        return;
    }
    const nextValue = Boolean(event.target.checked);
    if (nextValue === isOwnerGuardEnabled()) {
        return;
    }
    try {
        ticketOwnerGuardToggle.disabled = true;
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/settings`, {
            method: 'PUT',
            body: JSON.stringify({ owner_guard: nextValue }),
            loaderMessage: nextValue ? 'Enabling owner guard...' : 'Disabling owner guard...'
        });
        if (response?.settings && state.overview) {
            state.overview.settings = response.settings;
        }
        applyOwnerGuardFromSettings(response?.settings);
    } catch (error) {
        ticketOwnerGuardToggle.checked = isOwnerGuardEnabled();
        console.error('[ticket-dashboard] Failed to update owner guard', error);
        const message = error?.message || 'Failed to update owner guard.';
        if (message.toLowerCase().includes('only the server owner')) {
            showOwnerPanelRestrictedMessage(message);
        } else {
            showOwnerGuardWarning(message);
        }
    } finally {
        ticketOwnerGuardToggle.disabled = !state.canToggleOwnerGuard;
    }
});

async function loadOverview() {
    if (!guildId) return;
    const overviewRes = await fetchJSON(`/api/guild/${guildId}/tickets/overview`, {
        loaderMessage: 'Loading overview...'
    });
    state.overview = overviewRes?.overview || null;
    updateOwnerGuardStateFromOverview(state.overview);
    state.menuCollections = state.overview?.settings?.menu_collections || [];
    state.buttonCollections = state.overview?.settings?.button_collections || [];
    state.owners = state.overview?.settings?.manager_users_id || [];
    renderOverview();
    renderMenuCollections();
    renderButtonCollections();
    renderMenuInsights();
}

async function loadAnalytics() {
    if (!guildId) return;
    const params = new URLSearchParams({ range: state.range || 'month' });
    if (state.range === 'custom' && state.analyticsCustomRange) {
        if (state.analyticsCustomRange.start) params.set('start', state.analyticsCustomRange.start);
        if (state.analyticsCustomRange.end) params.set('end', state.analyticsCustomRange.end);
    }
    const analyticsRes = await fetchJSON(`/api/guild/${guildId}/tickets/analytics?${params.toString()}`, {
        loaderMessage: 'Loading analytics...'
    });
    state.analytics = analyticsRes?.analytics || null;
    renderAnalytics();
}

async function loadAdminStats({ limit = 50 } = {}) {
    if (!guildId || !ticketAdminStatsPanel || state.analyticsView !== 'support') return;
    const currentGuildId = state.guildId;
    state.adminStats = null;
    state.adminFilters.page = 1;
    state.selectedAdminId = null;
    resetAdminFeedbackState();
    renderAdminFeedback();
    renderAdminStats();
    const params = new URLSearchParams();
    const rangeKey = state.adminFilters.rangeKey || 'month';
    if (rangeKey) {
        params.set('range', rangeKey);
    }
    if (state.adminFilters.start) {
        params.set('start', state.adminFilters.start);
    }
    if (state.adminFilters.end) {
        params.set('end', state.adminFilters.end);
    }
    params.set('limit', String(limit));
    if (state.adminFilters.interactionType) {
        params.set('interactionType', state.adminFilters.interactionType);
        if (state.adminFilters.collectionId) {
            params.set('collectionId', state.adminFilters.collectionId);
        }
        if (state.adminFilters.optionId) {
            params.set('optionId', state.adminFilters.optionId);
        }
    }
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/admin-stats?${params.toString()}`);
        if (state.guildId !== currentGuildId) {
            return;
        }
        state.adminStats = {
            admins: Array.isArray(response?.admins) ? response.admins : [],
            range: response?.range || null,
            supportRoles: Array.isArray(response?.supportRoles) ? response.supportRoles : [],
            filteredByRoles: Boolean(response?.filteredByRoles),
            requiresBotToken: Boolean(response?.requiresBotToken),
            totalMatching: Number.isFinite(response?.totalMatching) ? response.totalMatching : (response?.admins?.length || 0),
            rangeKey,
            rangeStart: state.adminFilters.start || '',
            rangeEnd: state.adminFilters.end || '',
            guildId: state.guildId,
            errorMessage: null
        };
    } catch (error) {
        console.error('[ticket-dashboard] Failed to load admin stats', error);
        state.adminStats = {
            admins: [],
            range: { label: '—' },
            filteredByRoles: false,
            requiresBotToken: false,
            rangeKey,
            rangeStart: state.adminFilters.start || '',
            rangeEnd: state.adminFilters.end || '',
            guildId: state.guildId,
            errorMessage: error?.message || 'Unable to load support stats.'
        };
    } finally {
        renderAdminStats();
    }
}

async function loadAdminFeedback({ adminId, page = 1 } = {}) {
    if (!guildId || !adminId) return;
    const limit = Math.max(1, state.adminFeedback?.limit || ADMIN_FEEDBACK_PAGE_LIMIT);
    const params = new URLSearchParams();
    params.set('page', String(Math.max(1, page)));
    params.set('limit', String(limit));
    const rangeKey = state.adminFilters.rangeKey || 'month';
    if (rangeKey) {
        params.set('range', rangeKey);
    }
    if (state.adminFilters.start) {
        params.set('start', state.adminFilters.start);
    }
    if (state.adminFilters.end) {
        params.set('end', state.adminFilters.end);
    }
    if (state.adminFilters.interactionType) {
        params.set('interactionType', state.adminFilters.interactionType);
        if (state.adminFilters.collectionId) {
            params.set('collectionId', state.adminFilters.collectionId);
        }
        if (state.adminFilters.optionId) {
            params.set('optionId', state.adminFilters.optionId);
        }
    }
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/admin-stats/${encodeURIComponent(adminId)}/feedback?${params.toString()}`);
        if (state.selectedAdminId !== adminId) {
            return;
        }
        state.adminFeedback = createAdminFeedbackState({
            adminId,
            entries: Array.isArray(response?.entries) ? response.entries : [],
            page: Number(response?.page) || 1,
            pages: Number(response?.pages) || 1,
            total: Number(response?.total) || 0,
            limit: Number(response?.limit) || limit,
            loading: false,
            error: null
        });
    } catch (error) {
        state.adminFeedback = {
            ...state.adminFeedback,
            adminId,
            loading: false,
            error: error?.message || 'Failed to load feedback.',
            entries: []
        };
    } finally {
        renderAdminFeedback();
    }
}

async function loadMenuCollections() {
    if (!guildId) return;
    const menuRes = await fetchJSON(`/api/guild/${guildId}/tickets/menu-collections`, {
        loaderMessage: 'Loading menu collections...'
    });
    state.menuCollections = menuRes?.collections || [];
    renderMenuCollections();
    refreshTicketSelectors();
}

async function loadButtonCollections() {
    if (!guildId) return;
    const buttonRes = await fetchJSON(`/api/guild/${guildId}/tickets/button-collections`, {
        loaderMessage: 'Loading button collections...'
    });
    state.buttonCollections = buttonRes?.collections || [];
    renderButtonCollections();
    refreshTicketSelectors();
}

async function loadTicketResources() {
    if (!guildId) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/resources`, {
            loaderMessage: 'Loading channels & roles...'
        });
        const resources = response?.resources || {};
        state.resources.categories = Array.isArray(resources.categories) ? resources.categories : [];
        state.resources.channels = Array.isArray(resources.channels) ? resources.channels : [];
        state.resources.roles = Array.isArray(resources.roles) ? resources.roles : [];
        state.resources.emojis = Array.isArray(resources.emojis) ? resources.emojis : [];
        state.resourcesLoaded = true;
    } catch (error) {
        console.error('[ticket-dashboard] Failed to load ticket resources', error);
        state.resources.categories = [];
        state.resources.channels = [];
        state.resources.roles = [];
        state.resources.emojis = [];
        state.resourcesLoaded = true;
    } finally {
        refreshTicketSelectors();
        refreshMenuEmojiControls(menuForm || document);
        refreshMenuEmojiControls(buttonForm || document);
        if (!menuFormDirty) {
            const current = getSelectedMenuCollection();
            populateMenuForm(current);
        }
        if (!buttonFormDirty) {
            const currentButton = getSelectedButtonCollection();
            populateButtonForm(currentButton);
        }
    }
}

// -----------------------------------------------------------------------------
// Ticket embed modal (per-option)
// -----------------------------------------------------------------------------

let ticketEmbedModalEl = null;
let ticketEmbedDialogEl = null;
let ticketEmbedFieldsEl = null;
let ticketEmbedPreviewEl = null;
let ticketEmbedState = {
    row: null,
    embed: createEmptyTicketEmbed(),
    onSave: null
};

function ensureTicketEmbedModal() {
    if (ticketEmbedModalEl) return;
    const modal = document.createElement('div');
    modal.className = 'ticket-embed-modal';
    modal.setAttribute('data-ticket-embed-modal', '');
    const mediaControlsHtml = [
        renderTicketEmbedMediaControl({
            field: 'thumbnail',
            value: '',
            heading: 'Thumbnail image',
            hint: 'Small image that sits beside the title.',
            buttonLabel: 'Upload thumbnail',
            aspect: 'square'
        }),
        renderTicketEmbedMediaControl({
            field: 'image',
            value: '',
            heading: 'Main image',
            hint: 'Appears below your embed description.',
            buttonLabel: 'Upload image',
            aspect: 'landscape'
        })
    ].join('');
    modal.innerHTML = `
        <div class="ticket-embed-modal__backdrop" data-ticket-embed-close></div>
        <div class="ticket-embed-modal__dialog" data-ticket-embed-dialog>
            <header class="ticket-embed-modal__header">
                <div>
                    <p class="ticket-embed-modal__eyebrow">Ticket option</p>
                    <h3 class="ticket-embed-modal__title">Embed builder</h3>
                    <p class="ticket-embed-modal__hint">Matches the system embed builder layout with a ticket-specific namespace.</p>
                </div>
                <div class="ticket-embed-modal__actions">
                    <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-ticket-embed-close>Cancel</button>
                    <button type="button" class="ticket-embed-button" data-ticket-embed-save>Save embed</button>
                </div>
            </header>
            <div class="ticket-embed-modal__body">
                <div class="ticket-embed-editor" data-ticket-embed-editor>
                    <section class="ticket-embed-panel">
                        <header class="ticket-embed-panel__header">
                            <div>
                                <span class="ticket-embed-panel__eyebrow">Embed</span>
                                <h4 class="ticket-embed-panel__title">Embed appearance</h4>
                                <p class="ticket-embed-panel__hint">Control the title, color, description, and metadata shown inside the embed.</p>
                            </div>
                        </header>
                        <div class="ticket-embed-panel__body">
                            <div class="ticket-embed-form-grid ticket-embed-form-grid--2">
                                <label class="ticket-embed-form-control">
                                    <span class="ticket-embed-form-label">Title</span>
                                    <input type="text" maxlength="256" data-ticket-embed-input="title">
                                </label>
                                <label class="ticket-embed-form-control">
                                    <span class="ticket-embed-form-label">Colour</span>
                                    <input type="color" data-ticket-embed-input="color">
                                </label>
                            </div>
                            <label class="ticket-embed-form-control ticket-embed-form-control--stack">
                                <span class="ticket-embed-form-label">Description</span>
                                <textarea rows="4" maxlength="4096" data-ticket-embed-input="description" placeholder="Embed description"></textarea>
                            </label>
                            <article class="embed-meta-card embed-meta-card--author">
                                <div class="embed-meta-card__header">
                                    <span class="embed-meta-card__title">Author</span>
                                    <p class="embed-meta-card__hint">Optional metadata that appears above your embed content.</p>
                                </div>
                                <div class="embed-meta-card__fields embed-meta-card__fields--split">
                                    <label class="embed-form-control">
                                        <span class="embed-form-label">Author name</span>
                                        <input class="embed-input" type="text" maxlength="256" data-ticket-embed-input="authorName">
                                    </label>
                                </div>
                                ${renderTicketEmbedMediaControl({
                                    field: 'authorIcon',
                                    value: '',
                                    heading: 'Author icon',
                                    hint: 'Shown to the left of the author name.',
                                    buttonLabel: 'Upload icon',
                                    aspect: 'square',
                                    shape: 'circle'
                                })}
                            </article>
                            <div class="ticket-embed-media-grid" data-ticket-embed-media>
                                ${mediaControlsHtml}
                            </div>
                            <article class="embed-meta-card embed-meta-card--footer">
                                <div class="embed-meta-card__header">
                                    <span class="embed-meta-card__title">Footer</span>
                                    <p class="embed-meta-card__hint">Displayed at the base of the embed to add signature text.</p>
                                </div>
                                <div class="embed-meta-card__fields">
                                    <label class="embed-form-control">
                                        <span class="embed-form-label">Footer text</span>
                                        <input class="embed-input" type="text" maxlength="2048" data-ticket-embed-input="footerText">
                                    </label>
                                </div>
                                ${renderTicketEmbedMediaControl({
                                    field: 'footerIcon',
                                    value: '',
                                    heading: 'Footer icon',
                                    hint: 'Sits beside the footer text in Discord.',
                                    buttonLabel: 'Upload icon',
                                    aspect: 'square',
                                    shape: 'circle'
                                })}
                            </article>
                        </div>
                    </section>

                    <section class="ticket-embed-panel ticket-embed-panel--fields">
                        <header class="ticket-embed-panel__header">
                            <div>
                                <span class="ticket-embed-panel__eyebrow">Fields</span>
                                <h4 class="ticket-embed-panel__title">Embed fields</h4>
                                <p class="ticket-embed-panel__hint">Add up to twenty-five title/value pairs. Inline fields sit next to each other.</p>
                            </div>
                            <button type="button" class="ticket-embed-add" data-ticket-embed-add-field>Add field</button>
                        </header>
                        <div class="ticket-embed-fields" data-ticket-embed-fields></div>
                    </section>
                </div>
                <div class="ticket-embed-preview" data-ticket-embed-preview></div>
            </div>
        </div>
    `;
    modal.setAttribute('hidden', '');
    document.body.appendChild(modal);

    ticketEmbedModalEl = modal;
    ticketEmbedDialogEl = modal.querySelector('[data-ticket-embed-dialog]');
    ticketEmbedFieldsEl = modal.querySelector('[data-ticket-embed-fields]');
    ticketEmbedPreviewEl = modal.querySelector('[data-ticket-embed-preview]');

    modal.addEventListener('click', (event) => {
        const actionButton = event.target.closest('[data-ticket-embed-action]');
        if (actionButton) {
            const action = actionButton.dataset.ticketEmbedAction;
            const path = actionButton.dataset.ticketEmbedPath;
            if (action === 'trigger-upload' && path) {
                const uploadCard = getTicketEmbedMediaCard(path);
                const inputEl = uploadCard?.querySelector('[data-ticket-embed-upload-input]');
                inputEl?.click();
                return;
            }
            if (action === 'clear-media' && path) {
                updateTicketEmbedDraft(path, '');
                updateTicketEmbedMediaCard(path, '');
                setTicketEmbedMediaFeedback(path, 'Media removed. Save to keep changes.');
                renderTicketEmbedPreview();
                return;
            }
        }

        if (event.target.closest('[data-ticket-embed-close]') || event.target === modal.querySelector('.ticket-embed-modal__backdrop')) {
            closeTicketEmbedModal();
        }
        if (event.target.matches('[data-ticket-embed-add-field]')) {
            event.preventDefault();
            addTicketEmbedField();
        }
        if (event.target.matches('[data-ticket-embed-remove-field]')) {
            event.preventDefault();
            const index = Number(event.target.dataset.ticketEmbedFieldIndex);
            removeTicketEmbedField(index);
        }
        if (event.target.matches('[data-ticket-embed-save]')) {
            event.preventDefault();
            saveTicketEmbedDraft();
        }
    });

    modal.addEventListener('change', (event) => {
        if (event.target.matches('[data-ticket-embed-upload-input]')) {
            handleTicketEmbedMediaUploadInput(event);
        }
    });

    modal.addEventListener('input', (event) => {
        const input = event.target.closest('[data-ticket-embed-input]');
        if (input) {
            const key = input.dataset.ticketEmbedInput;
            let value = input.value;
            if (input.type === 'checkbox') {
                value = input.checked;
            }
            updateTicketEmbedDraft(key, value);
            return;
        }

        const fieldInput = event.target.closest('[data-ticket-embed-field-input]');
        if (fieldInput) {
            const index = Number(fieldInput.dataset.ticketEmbedFieldIndex);
            const key = fieldInput.dataset.ticketEmbedFieldInput;
            const nextValue = fieldInput.type === 'checkbox' ? fieldInput.checked : fieldInput.value;
            updateTicketEmbedField(index, key, nextValue);
        }
    });
}

function renderTicketEmbedFields() {
    if (!ticketEmbedFieldsEl) return;
    const { embed } = ticketEmbedState;
    const fields = Array.isArray(embed.fields) ? embed.fields : [];
    if (!fields.length) {
        ticketEmbedFieldsEl.innerHTML = '<div class="ticket-embed-empty">No fields yet. Add up to 25.</div>';
        return;
    }
    const cards = fields.map((field, index) => `
        <article class="ticket-embed-field" data-ticket-embed-field-index="${index}">
            <header class="ticket-embed-field__header">
                <div>
                    <p class="ticket-embed-field__eyebrow">Field ${index + 1}</p>
                    <h5 class="ticket-embed-field__title">${escapeHtml(field.name || 'Field title')}</h5>
                </div>
                <button type="button" class="ticket-embed-field__remove" data-ticket-embed-remove-field data-ticket-embed-field-index="${index}">Remove</button>
            </header>
            <div class="ticket-embed-form-grid ticket-embed-form-grid--2">
                <label class="ticket-embed-form-control">
                    <span class="ticket-embed-form-label">Title</span>
                    <input type="text" maxlength="256" data-ticket-embed-field-input="name" data-ticket-embed-field-index="${index}" value="${escapeHtml(field.name || '')}">
                </label>
                <label class="ticket-embed-form-control ticket-embed-form-control--inline">
                    <span class="ticket-embed-form-label">Display</span>
                    <label class="ticket-embed-inline">
                        <input type="checkbox" data-ticket-embed-field-input="inline" data-ticket-embed-field-index="${index}" ${field.inline ? 'checked' : ''}>
                        <span>Inline</span>
                    </label>
                </label>
            </div>
            <label class="ticket-embed-form-control ticket-embed-form-control--stack">
                <span class="ticket-embed-form-label">Value</span>
                <textarea rows="3" maxlength="1024" data-ticket-embed-field-input="value" data-ticket-embed-field-index="${index}" placeholder="Field value supports up to 1024 characters">${escapeHtml(field.value || '')}</textarea>
            </label>
        </article>
    `).join('');
    ticketEmbedFieldsEl.innerHTML = cards;
}

function renderTicketEmbedPreview() {
    if (!ticketEmbedPreviewEl) return;
    const embed = ticketEmbedState.embed || createEmptyTicketEmbed();
    const previewParts = [];
    if (embed.authorName || embed.authorIcon) {
        const authorIcon = embed.authorIcon ? `<img src="${escapeHtml(embed.authorIcon)}" alt="Author icon">` : '';
        previewParts.push(`<div class="ticket-preview__author">${authorIcon}<span>${escapeHtml(embed.authorName || '')}</span></div>`);
    }
    if (embed.title) {
        previewParts.push(`<div class="ticket-preview__title">${escapeHtml(embed.title)}</div>`);
    }
    if (embed.description) {
        previewParts.push(`<div class="ticket-preview__description">${escapeHtml(embed.description).replace(/\n/g, '<br>')}</div>`);
    }

    const fields = Array.isArray(embed.fields) ? embed.fields.filter((f) => f && (f.name || f.value)) : [];
    if (fields.length) {
        const rows = [];
        let inlineBuffer = [];
        const flushInline = () => {
            if (!inlineBuffer.length) return;
            const row = inlineBuffer.map((field) => `
                <div class="ticket-preview__field ticket-preview__field--inline">
                    <div class="ticket-preview__field-name">${escapeHtml(field.name)}</div>
                    <div class="ticket-preview__field-value">${escapeHtml(field.value).replace(/\n/g, '<br>')}</div>
                </div>
            `).join('');
            rows.push(`<div class="ticket-preview__field-row">${row}</div>`);
            inlineBuffer = [];
        };

        fields.forEach((field) => {
            const safeField = {
                name: typeof field.name === 'string' ? field.name : '',
                value: typeof field.value === 'string' ? field.value : '',
                inline: field.inline === true
            };
            if (safeField.inline) {
                inlineBuffer.push(safeField);
                if (inlineBuffer.length === 3) {
                    flushInline();
                }
            } else {
                flushInline();
                rows.push(`
                    <div class="ticket-preview__field">
                        <div class="ticket-preview__field-name">${escapeHtml(safeField.name || 'Field')}</div>
                        <div class="ticket-preview__field-value">${escapeHtml(safeField.value || '').replace(/\n/g, '<br>')}</div>
                    </div>
                `);
            }
        });
        flushInline();
        if (rows.length) {
            previewParts.push(`<div class="ticket-preview__fields">${rows.join('')}</div>`);
        }
    }

    if (embed.image) {
        previewParts.push(`<div class="ticket-preview__image"><img src="${escapeHtml(embed.image)}" alt="Embed image"></div>`);
    }

    if (embed.footerText || embed.footerIcon) {
        const footerIcon = embed.footerIcon ? `<img src="${escapeHtml(embed.footerIcon)}" alt="Footer icon">` : '';
        previewParts.push(`<div class="ticket-preview__footer">${footerIcon}<span>${escapeHtml(embed.footerText || '')}</span></div>`);
    }

    if (!embed.enabled) {
        ticketEmbedPreviewEl.innerHTML = '<div class="ticket-preview__placeholder">Embed disabled. Turn it on to see a preview.</div>';
        return;
    }

    ticketEmbedPreviewEl.innerHTML = `
        <div class="ticket-preview" style="--ticket-embed-accent:${escapeHtml(embed.color || TICKET_EMBED_COLOR_FALLBACK)};">
            <div class="ticket-preview__body">
                ${previewParts.join('') || '<div class="ticket-preview__placeholder">Add content to see your embed.</div>'}
            </div>
            ${embed.thumbnail ? `<div class="ticket-preview__thumb"><img src="${escapeHtml(embed.thumbnail)}" alt="Thumbnail"></div>` : ''}
        </div>
    `;
}

function getTicketEmbedMediaCard(path) {
    if (!ticketEmbedDialogEl || !path) return null;
    return ticketEmbedDialogEl.querySelector(`[data-ticket-embed-media-field="${escapeCssSelector(path)}"]`);
}

function setTicketEmbedMediaFeedback(path, message = '', tone = 'neutral') {
    const card = getTicketEmbedMediaCard(path);
    if (!card) return;
    const feedback = card.querySelector('[data-ticket-embed-media-feedback]');
    if (!feedback) return;
    feedback.textContent = message || '';
    feedback.classList.remove('is-success', 'is-error');
    if (tone === 'success') {
        feedback.classList.add('is-success');
    } else if (tone === 'error') {
        feedback.classList.add('is-error');
    }
}

function setTicketEmbedMediaUploading(path, uploading) {
    const card = getTicketEmbedMediaCard(path);
    if (!card) return;
    if (uploading) {
        card.dataset.uploading = 'true';
    } else {
        delete card.dataset.uploading;
    }

    const uploadButton = card.querySelector('[data-ticket-embed-action="trigger-upload"]');
    if (uploadButton) {
        if (!uploadButton.dataset.uploadLabel) {
            uploadButton.dataset.uploadLabel = uploadButton.textContent.trim();
        }
        uploadButton.textContent = uploading ? 'Uploading…' : uploadButton.dataset.uploadLabel;
    }

    const removeButton = card.querySelector('[data-ticket-embed-action="clear-media"]');
    if (removeButton) {
        removeButton.disabled = uploading ? true : !getTicketEmbedValue(path);
    }
}

function updateTicketEmbedMediaCard(path, value) {
    const card = getTicketEmbedMediaCard(path);
    if (!card) return;
    const resolvedValue = value !== undefined ? value : getTicketEmbedValue(path);
    const preview = card.querySelector('[data-ticket-embed-media-preview]');
    if (preview) {
        if (resolvedValue) {
            const label = card.dataset.ticketEmbedMediaLabel || 'Embed media preview';
            preview.innerHTML = `<img src="${escapeHtml(resolvedValue)}" alt="${escapeHtml(label)}" loading="lazy">`;
            preview.removeAttribute('data-empty');
        } else {
            preview.innerHTML = '<span class="embed-media-preview__placeholder">No image selected</span>';
            preview.setAttribute('data-empty', '');
        }
    }

    const removeButton = card.querySelector('[data-ticket-embed-action="clear-media"]');
    if (removeButton) {
        removeButton.disabled = !resolvedValue;
    }

    const uploadButton = card.querySelector('[data-ticket-embed-action="trigger-upload"]');
    if (uploadButton && uploadButton.dataset.uploadLabel) {
        uploadButton.textContent = uploadButton.dataset.uploadLabel;
    }
}

function getTicketEmbedValue(path) {
    const current = ticketEmbedState.embed || createEmptyTicketEmbed();
    return current?.[path] || '';
}

async function uploadTicketEmbedMedia(file) {
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(TICKET_EMBED_MEDIA_UPLOAD_ENDPOINT, {
        method: 'POST',
        body: formData
    });

    if (!response.ok) {
        throw new Error('Upload failed. Please try again.');
    }

    let payload;
    try {
        payload = await response.json();
    } catch (_error) {
        throw new Error('Upload failed. Please try again.');
    }

    const url = payload?.data?.url;
    if (!url) {
        throw new Error('Upload failed. Please try again.');
    }

    return url;
}

async function handleTicketEmbedMediaUploadInput(event) {
    const input = event.target;
    if (!input?.dataset?.ticketEmbedPath) return;

    const path = input.dataset.ticketEmbedPath;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (file.size > TICKET_EMBED_MEDIA_MAX_SIZE) {
        setTicketEmbedMediaFeedback(path, 'Image is too large. Choose a file under 8 MB.', 'error');
        return;
    }

    if (file.type && TICKET_EMBED_MEDIA_ALLOWED_TYPES.length && !TICKET_EMBED_MEDIA_ALLOWED_TYPES.includes(file.type)) {
        setTicketEmbedMediaFeedback(path, 'Unsupported file type. Use PNG, JPG, GIF, or WEBP.', 'error');
        return;
    }

    setTicketEmbedMediaFeedback(path, 'Uploading image...', 'neutral');
    setTicketEmbedMediaUploading(path, true);

    try {
        const url = await uploadTicketEmbedMedia(file);
        updateTicketEmbedDraft(path, url);
        updateTicketEmbedMediaCard(path, url);
        setTicketEmbedMediaFeedback(path, 'Image uploaded. Save to keep changes.', 'success');
    } catch (error) {
        console.error('[ticket-embed] Failed to upload media:', error);
        setTicketEmbedMediaFeedback(path, error?.message || 'Upload failed. Please try again.', 'error');
    } finally {
        setTicketEmbedMediaUploading(path, false);
    }
}

function renderTicketEmbedForm() {
    if (!ticketEmbedDialogEl) return;
    const embed = ticketEmbedState.embed || createEmptyTicketEmbed();
    const get = (name) => ticketEmbedDialogEl.querySelector(`[data-ticket-embed-input="${name}"]`);
    const setValue = (name, value) => {
        const input = get(name);
        if (!input) return;
        if (input.type === 'checkbox') {
            input.checked = Boolean(value);
        } else {
            input.value = value ?? '';
        }
    };

    setValue('title', embed.title || '');
    setValue('description', embed.description || '');
    setValue('color', embed.color || TICKET_EMBED_COLOR_FALLBACK);
    setValue('authorName', embed.authorName || '');
    setValue('authorIcon', embed.authorIcon || '');
    setValue('thumbnail', embed.thumbnail || '');
    setValue('image', embed.image || '');
    setValue('footerText', embed.footerText || '');
    setValue('footerIcon', embed.footerIcon || '');

    updateTicketEmbedMediaCard('thumbnail', embed.thumbnail || '');
    updateTicketEmbedMediaCard('image', embed.image || '');
    updateTicketEmbedMediaCard('authorIcon', embed.authorIcon || '');
    updateTicketEmbedMediaCard('footerIcon', embed.footerIcon || '');

    renderTicketEmbedFields();
    renderTicketEmbedPreview();
}

function updateTicketEmbedDraft(key, value) {
    if (!ticketEmbedState.embed) {
        ticketEmbedState.embed = createEmptyTicketEmbed();
    }
    if (key === 'enabled') {
        ticketEmbedState.embed.enabled = Boolean(value);
    } else if (key === 'color') {
        ticketEmbedState.embed.color = /^#?[0-9A-Fa-f]{6}$/.test(String(value))
            ? (String(value).startsWith('#') ? String(value) : `#${value}`)
            : TICKET_EMBED_COLOR_FALLBACK;
    } else if (['title', 'description', 'authorName', 'authorIcon', 'thumbnail', 'image', 'footerText', 'footerIcon'].includes(key)) {
        ticketEmbedState.embed[key] = typeof value === 'string' ? value : '';
        if (key === 'thumbnail' || key === 'image' || key === 'footerIcon' || key === 'authorIcon') {
            updateTicketEmbedMediaCard(key, ticketEmbedState.embed[key]);
        }
    }
    renderTicketEmbedPreview();
}

function addTicketEmbedField() {
    if (!ticketEmbedState.embed.fields) {
        ticketEmbedState.embed.fields = [];
    }
    if (ticketEmbedState.embed.fields.length >= TICKET_EMBED_FIELD_LIMIT) return;
    ticketEmbedState.embed.fields.push({ name: '', value: '', inline: false });
    renderTicketEmbedFields();
    renderTicketEmbedPreview();
}

function removeTicketEmbedField(index) {
    if (!ticketEmbedState.embed?.fields) return;
    ticketEmbedState.embed.fields.splice(index, 1);
    renderTicketEmbedFields();
    renderTicketEmbedPreview();
}

function updateTicketEmbedField(index, key, value) {
    if (!ticketEmbedState.embed?.fields || !ticketEmbedState.embed.fields[index]) return;
    const target = ticketEmbedState.embed.fields[index];
    if (key === 'inline') {
        target.inline = Boolean(value);
    } else if (key === 'name' || key === 'value') {
        target[key] = typeof value === 'string' ? value : '';
    }
    renderTicketEmbedPreview();
}

function openTicketEmbedModal(row, options = {}) {
    if (!row) return;
    ensureTicketEmbedModal();
    ticketEmbedState = {
        row,
        embed: getTicketEmbedFromRow(row),
        onSave: typeof options.onSave === 'function' ? options.onSave : null
    };
    renderTicketEmbedForm();
    ticketEmbedModalEl.removeAttribute('hidden');
    document.body.classList.add('ticket-embed-modal-open');
}

function closeTicketEmbedModal() {
    if (!ticketEmbedModalEl) return;
    ticketEmbedModalEl.setAttribute('hidden', '');
    document.body.classList.remove('ticket-embed-modal-open');
    ticketEmbedState = { row: null, embed: createEmptyTicketEmbed(), onSave: null };
}

function saveTicketEmbedDraft() {
    if (!ticketEmbedState.row) {
        closeTicketEmbedModal();
        return;
    }
    const normalized = normalizeTicketEmbed(ticketEmbedState.embed);
    if (typeof ticketEmbedState.onSave === 'function') {
        ticketEmbedState.onSave(normalized, ticketEmbedState.row);
    } else {
        setTicketEmbedOnRow(ticketEmbedState.row, normalized);
        setTicketDisplayType(ticketEmbedState.row, 'embed');

        const isButton = buttonOptionsContainer?.contains(ticketEmbedState.row);
        if (isButton) {
            handleButtonFormChange();
        } else {
            handleMenuFormChange();
        }
    }

    closeTicketEmbedModal();
}

// -----------------------------------------------------------------------------
// Send modal (menus & buttons)
// -----------------------------------------------------------------------------

function ensureSendModal() {
    if (sendModalEl) return;
    const modal = document.createElement('div');
    modal.className = 'ticket-embed-modal ticket-send-modal';
    modal.setAttribute('data-ticket-send-modal', '');

    const selectorSkeleton = (field, scope, type, mode, placeholder, clearLabel) => `
        <div class="ticket-selector" data-ticket-selector data-selector-scope="${scope}" data-selector-field="${field}" data-selector-type="${type}" data-selector-mode="${mode}" data-selector-placeholder="${escapeHtml(placeholder)}">
            <input type="hidden" name="${field}">
            <div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0" aria-expanded="false">${escapeHtml(placeholder)}</div>
            <div class="ticket-selector__header">
                <input type="text" class="ticket-selector__search" data-selector-search placeholder="Search" autocomplete="off">
                <button type="button" class="ticket-selector__clear" data-selector-clear>${escapeHtml(clearLabel)}</button>
            </div>
            <div class="ticket-selector__list" data-selector-list aria-hidden="true">
                <div class="command-hint">Options will appear here shortly.</div>
            </div>
        </div>`;

    modal.innerHTML = `
        <div class="ticket-embed-modal__backdrop" data-send-modal-dismiss></div>
        <div class="ticket-embed-modal__dialog" data-send-modal-dialog>
            <header class="ticket-embed-modal__header">
                <div>
                    <p class="ticket-embed-modal__eyebrow" data-send-modal-eyebrow>Send ticket assets</p>
                    <h3 class="ticket-embed-modal__title" data-send-modal-title>Send menus</h3>
                    <p class="ticket-embed-modal__hint" data-send-modal-description>Send menu or button collections to a channel using the assigned bot webhook.</p>
                </div>
                <div class="ticket-embed-modal__actions">
                    <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-send-modal-dismiss>Cancel</button>
                    <button type="button" class="ticket-embed-button" data-send-modal-submit>Send</button>
                </div>
            </header>
            <div class="ticket-embed-modal__body ticket-send-modal__body" data-send-modal-body>
                <div class="ticket-send-grid">
                    <div class="ticket-send-card">
                        <div class="ticket-send-field">
                            <label class="ticket-send-label" data-send-channel-label>Target channel</label>
                            ${selectorSkeleton('send_channel', 'send', 'channels', 'single', 'Select a channel', 'Clear')}
                        </div>
                        <div class="ticket-send-field" data-send-menu-collections>
                            <label class="ticket-send-label" data-send-collection-label>Menu collections</label>
                            <p class="ticket-send-hint">Pick one or more collections (up to 25) to bundle into a dropdown.</p>
                            ${selectorSkeleton('send_collections', 'send', 'menu-collections', 'multi', 'Choose menu collections', 'Clear')}
                        </div>
                        <div class="ticket-send-field" data-send-button-collection>
                            <label class="ticket-send-label">Button collection</label>
                            <p class="ticket-send-hint">Choose a single button panel to publish.</p>
                            ${selectorSkeleton('send_button_collection', 'send', 'button-collections', 'single', 'Choose a button collection', 'Clear')}
                        </div>
                        <label class="ticket-send-field">
                            <span class="ticket-send-label">Message (optional)</span>
                            <textarea id="ticketSendMessage" class="ticket-send-textarea" rows="3" placeholder="Add context above the menu or buttons"></textarea>
                        </label>
                        <div class="ticket-send-field" data-send-display></div>
                        <div class="ticket-send-field" data-send-image-row>
                            <label class="ticket-send-label">Image URL (shown when Image is selected)</label>
                            <div class="ticket-send-image-control">
                                <input type="url" class="ticket-send-image-input" data-send-image-input placeholder="https://...">
                                <div class="ticket-send-image-actions">
                                    <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-send-image-upload-trigger>Upload photo</button>
                                    <input type="file" accept="image/*" data-send-image-upload-input hidden>
                                </div>
                            </div>
                            <p class="ticket-send-hint" data-send-image-hint>Paste an image link or upload to host it.</p>
                        </div>
                    </div>
                    <div class="ticket-send-aside">
                        
                        <p class="ticket-send-status" data-send-status></p>
                    </div>
                </div>
            </div>
        </div>
    `;

    modal.setAttribute('hidden', '');
    document.body.appendChild(modal);

    sendModalEl = modal;
    sendModalDialog = modal.querySelector('[data-send-modal-dialog]');
    sendModalStatus = modal.querySelector('[data-send-status]');
    sendModalMessageInput = modal.querySelector('#ticketSendMessage');
    sendModalImageInput = modal.querySelector('[data-send-image-input]');
    sendModalHeading = modal.querySelector('[data-send-modal-title]');
    sendModalDescription = modal.querySelector('[data-send-modal-description]');
    sendModalCollectionSection = modal.querySelector('[data-send-menu-collections]');
    sendModalButtonSection = modal.querySelector('[data-send-button-collection]');
    sendModalImageRow = modal.querySelector('[data-send-image-row]');
    sendModalSubmitButton = modal.querySelector('[data-send-modal-submit]');
    sendModalChannelLabel = modal.querySelector('[data-send-channel-label]');
    sendModalCollectionLabel = modal.querySelector('[data-send-collection-label]');
    sendModalEmbedSummary = modal.querySelector('[data-send-embed-summary]');
    sendModalImageHint = modal.querySelector('[data-send-image-hint]');
    sendModalImageUploadInput = modal.querySelector('[data-send-image-upload-input]');

    modal.addEventListener('click', (event) => {
        if (event.target.closest('[data-send-modal-dismiss]') || event.target === modal.querySelector('.ticket-embed-modal__backdrop')) {
            closeSendModal();
            return;
        }

        const submitButton = event.target.closest('[data-send-modal-submit]');
        if (submitButton) {
            handleSendModalSubmit();
            return;
        }

        const choiceButton = event.target.closest('[data-ticket-display-choice]');
        if (choiceButton && sendModalDialog?.contains(choiceButton)) {
            const row = choiceButton.closest('[data-ticket-display]');
            const nextType = choiceButton.dataset.ticketDisplayChoice;
            setTicketDisplayType(row, nextType);
            syncSendDisplayState();
            toggleSendImageVisibility();
            return;
        }

        const editButton = event.target.closest('[data-action="edit-ticket-embed"]');
        if (editButton && sendModalDialog?.contains(editButton)) {
            const row = editButton.closest('[data-ticket-display]');
            openTicketEmbedModal(row, {
                onSave: (embed) => {
                    setTicketEmbedOnRow(row, embed);
                    setTicketDisplayType(row, 'embed');
                    syncSendDisplayState();
                    toggleSendImageVisibility();
                }
            });
            return;
        }

        if (event.target.closest('[data-send-image-upload-trigger]')) {
            sendModalImageUploadInput?.click();
        }
    });

    modal.addEventListener('input', (event) => {
        if (event.target === sendModalMessageInput) {
            sendModalMessageInput.value = sendModalMessageInput.value.slice(0, 2000);
        }
        if (event.target === sendModalImageInput) {
            sendModalEmbedSummary?.classList.remove('error');
        }
    });

    modal.addEventListener('change', async (event) => {
        if (event.target === sendModalImageUploadInput) {
            await handleSendImageUpload(event);
        }
    });

    initTicketSelectors(modal);
}

function resetSendModalState(mode = 'menu') {
    sendModalMode = mode === 'button' ? 'button' : 'menu';
    sendModalEmbedState = createEmptyTicketEmbed();
    sendModalDisplayType = 'embed';
    sendModalSending = false;
    if (sendModalMessageInput) sendModalMessageInput.value = '';
    if (sendModalImageInput) sendModalImageInput.value = '';
    setSendModalStatus('');
}

function renderSendDisplayControls() {
    if (!sendModalDialog) return;
    const displayHost = sendModalDialog.querySelector('[data-send-display]');
    if (!displayHost) return;
    displayHost.innerHTML = renderTicketDisplayControls({ displayType: sendModalDisplayType, embed: sendModalEmbedState });
    sendModalDisplayRow = displayHost.querySelector('[data-ticket-display]');
    updateTicketDisplaySummary(sendModalDisplayRow);
}

function syncSendDisplayState() {
    if (!sendModalDisplayRow) return;
    const typeInput = sendModalDisplayRow.querySelector('input[data-field="displayType"]');
    sendModalDisplayType = typeInput?.value === 'image' ? 'image' : 'embed';
    sendModalEmbedState = getTicketEmbedFromRow(sendModalDisplayRow);
    updateTicketDisplaySummary(sendModalDisplayRow);
    if (sendModalEmbedSummary) {
        sendModalEmbedSummary.innerHTML = renderTicketEmbedSummary(sendModalEmbedState);
    }
}

function toggleSendImageVisibility() {
    if (!sendModalImageRow) return;
    const useImage = sendModalDisplayType === 'image';
    sendModalImageRow.classList.toggle('hidden', !useImage);
    if (sendModalImageHint) {
        sendModalImageHint.textContent = useImage
            ? 'Provide an image URL or upload a file to include with this send.'
            : 'Switch to Image to attach a standalone visual.';
    }
}

function hydrateSendSelectors() {
    const defaultMenuId = state.selectedCollectionId || (state.menuCollections?.[0]?.id ?? '');
    const defaultButtonId = state.selectedButtonCollectionId || (state.buttonCollections?.[0]?.id ?? '');
    setTicketSelectorFieldValue('send_channel', '', 'send');
    setTicketSelectorFieldValue('send_collections', defaultMenuId ? [defaultMenuId] : [], 'send');
    setTicketSelectorFieldValue('send_button_collection', defaultButtonId ? [defaultButtonId] : [], 'send');
}

function setSendModalStatus(message, tone = '') {
    if (!sendModalStatus) return;
    sendModalStatus.textContent = message || '';
    sendModalStatus.classList.toggle('error', tone === 'error');
    sendModalStatus.classList.toggle('success', tone === 'success');
}

function openSendModal(mode = 'menu') {
    ensureSendModal();
    resetSendModalState(mode);
    renderSendDisplayControls();
    hydrateSendSelectors();
    syncSendDisplayState();
    toggleSendImageVisibility();
    if (sendModalEmbedSummary) {
        sendModalEmbedSummary.innerHTML = renderTicketEmbedSummary(sendModalEmbedState);
    }

    if (sendModalHeading) {
        sendModalHeading.textContent = mode === 'button' ? 'Send button panel' : 'Send menu collections';
    }
    if (sendModalDescription) {
        sendModalDescription.textContent = mode === 'button'
            ? 'Pick a button collection, choose a channel, and publish via webhook.'
            : 'Pick menu collections, choose a channel, and publish via webhook.';
    }
    if (sendModalCollectionSection) {
        sendModalCollectionSection.classList.toggle('hidden', mode === 'button');
    }
    if (sendModalButtonSection) {
        sendModalButtonSection.classList.toggle('hidden', mode !== 'button');
    }
    if (sendModalChannelLabel) {
        sendModalChannelLabel.textContent = mode === 'button' ? 'Target channel for panel' : 'Target channel for dropdown';
    }
    if (sendModalCollectionLabel) {
        sendModalCollectionLabel.textContent = mode === 'button' ? 'Menu collections' : 'Menu collections';
    }

    sendModalEl?.removeAttribute('hidden');
    document.body.classList.add('ticket-embed-modal-open');
    closeAllTicketSelectors();
    refreshTicketSelectors();
}

function closeSendModal() {
    if (!sendModalEl) return;
    sendModalEl.setAttribute('hidden', '');
    document.body.classList.remove('ticket-embed-modal-open');
    sendModalSending = false;
}

async function handleSendImageUpload(event) {
    const input = event.target;
    const file = input?.files?.[0];
    if (!file) return;
    input.value = '';

    try {
        setSendModalStatus('Uploading image...', '');
        const url = await uploadTicketEmbedMedia(file);
        if (sendModalImageInput) {
            sendModalImageInput.value = url;
        }
        sendModalEmbedState = { ...sendModalEmbedState, image: url };
        setSendModalStatus('Image uploaded. Ready to send.', 'success');
    } catch (error) {
        console.error('[ticket-send] Failed to upload image', error);
        setSendModalStatus(error?.message || 'Upload failed. Please try again.', 'error');
    }
}

function resolveSendSelections() {
    const channelController = findTicketSelectorControllerByField('send_channel', 'send');
    const collectionController = findTicketSelectorControllerByField('send_collections', 'send');
    const buttonController = findTicketSelectorControllerByField('send_button_collection', 'send');

    const channelId = channelController ? (readTicketSelectorStoredValues(channelController)[0] || '') : '';
    const menuCollectionIds = collectionController ? readTicketSelectorStoredValues(collectionController) : [];
    const buttonCollectionId = buttonController ? (readTicketSelectorStoredValues(buttonController)[0] || '') : '';

    return { channelId, menuCollectionIds, buttonCollectionId };
}

async function handleSendModalSubmit() {
    if (sendModalSending) return;
    const { channelId, menuCollectionIds, buttonCollectionId } = resolveSendSelections();

    if (!channelId) {
        setSendModalStatus('Choose a channel to send to.', 'error');
        return;
    }

    if (sendModalMode === 'menu') {
        if (!menuCollectionIds.length) {
            setSendModalStatus('Pick at least one menu collection (max 25).', 'error');
            return;
        }
        if (menuCollectionIds.length > 25) {
            setSendModalStatus('You can select up to 25 menu collections.', 'error');
            return;
        }
    } else if (!buttonCollectionId) {
        setSendModalStatus('Choose a button collection to send.', 'error');
        return;
    }

    const payload = {
        channelId,
        message: sendModalMessageInput?.value || '',
        displayType: sendModalDisplayType,
        embed: sendModalEmbedState,
        imageUrl: sendModalImageInput?.value || ''
    };

    if (sendModalMode === 'menu') {
        payload.collectionIds = menuCollectionIds;
    } else {
        payload.collectionId = buttonCollectionId;
    }

    const endpoint = sendModalMode === 'button'
        ? `/api/guild/${guildId}/tickets/button-collections/send`
        : `/api/guild/${guildId}/tickets/menu-collections/send`;

    try {
        sendModalSending = true;
        sendModalSubmitButton?.setAttribute('disabled', 'disabled');
        setSendModalStatus('Sending via webhook...', '');
        await fetchJSON(endpoint, {
            method: 'POST',
            body: JSON.stringify(payload),
            loaderMessage: 'Sending to Discord...'
        });
        setSendModalStatus('Sent successfully.', 'success');
        closeSendModal();
    } catch (error) {
        console.error('[ticket-send] Failed to send menu/button', error);
        setSendModalStatus(error?.message || 'Failed to send. Please try again.', 'error');
    } finally {
        sendModalSending = false;
        sendModalSubmitButton?.removeAttribute('disabled');
    }
}

async function bootstrap() {
    const { user } = await bootstrapGlobal({ route: 'dashboard', requireAuth: true });
    if (!user) return;
    if (!state.guildId) {
        setDashboardMode('select');
        await loadTicketGuilds();
        return;
    }

    try {
        await fetchTicketGuilds({ silent: true });
    } catch (error) {
        console.error('[ticket-dashboard] Unable to fetch ticket guild access', error);
        setDashboardMode('select');
        await loadTicketGuilds();
        return;
    }

    const guild = state.ticketGuilds.find((entry) => entry.id === state.guildId);
    if (!guild) {
        console.warn('[ticket-dashboard] Guild not found in ticket subscriptions, returning to selector');
        resetToGuildSelector('Ticket access not found for that server. Choose another one below.');
        renderTicketGuilds();
        await loadTicketGuilds();
        return;
    }

    state.guild = guild;
    updateGuildHeader(guild);
    setDashboardMode('detail');
    try {
        await loadOverview();
    } catch (error) {
        await handleTicketDetailLoadError(error, 'Unable to load ticket overview for that server. Please choose another guild.');
        return;
    }

    await loadTicketResources();

    try {
        await loadAnalytics();
    } catch (error) {
        await handleTicketDetailLoadError(error, 'Unable to load ticket analytics for that server. Please choose another guild.');
        return;
    }

    await loadTicketTable({ loaderMessage: 'Loading tickets...' });

    if (!state.menuCollections.length) {
        try {
            await loadMenuCollections();
        } catch (error) {
            await handleTicketDetailLoadError(error, 'Unable to load ticket menu collections for that server. Please choose another guild.');
            return;
        }
    }

    if (!state.buttonCollections.length) {
        try {
            await loadButtonCollections();
        } catch (error) {
            await handleTicketDetailLoadError(error, 'Unable to load ticket button collections for that server. Please choose another guild.');
            return;
        }
    }
}

bootstrap().catch(async (error) => {
    await handleTicketDetailLoadError(error, 'Unable to load the ticket dashboard. Please choose a guild again.');
});
