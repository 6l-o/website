import { bootstrapGlobal, fetchJSON, buildGuildIconUrl, buildAvatarUrl, setupMobileSidebar } from './global.js';

const params = new URLSearchParams(window.location.search);
const normalizeGuildId = (value) => {
    if (value === undefined || value === null) return null;
    const trimmed = String(value).trim();
    return /^\d{15,22}$/.test(trimmed) ? trimmed : null;
};

const pathMatch = window.location.pathname.match(/\/dashboard\/tickets\/([^/?#]+)/);
const guildIdFromPath = pathMatch && pathMatch[1] ? normalizeGuildId(decodeURIComponent(pathMatch[1])) : null;
const guildIdFromQuery = normalizeGuildId(params.get('guildId'));
let guildId = guildIdFromPath || guildIdFromQuery;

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

let ticketTableRequestToken = 0;
 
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
const ticketAuditElements = {
    panel: document.getElementById('ticketAuditPanel'),
    dmPanel: document.getElementById('ticketDmAuditPanel'),
    filter: document.getElementById('auditFilter'),
    range: document.getElementById('auditRange'),
    tableBody: document.getElementById('auditTableBody'),
    status: document.getElementById('auditStatus'),
    dmTableBody: document.getElementById('dmAuditTableBody'),
    dmStatus: document.getElementById('dmAuditStatus'),
    dmRefresh: document.getElementById('dmAuditRefresh'),
    refresh: document.getElementById('auditRefresh'),
    prev: document.getElementById('auditPrev'),
    next: document.getElementById('auditNext'),
    pageInfo: document.getElementById('auditPageInfo'),
    modal: document.getElementById('auditModal'),
    modalClose: document.getElementById('auditModalClose'),
    modalFields: {
        avatar: document.getElementById('auditUserAvatar'),
        name: document.getElementById('auditUserName'),
        id: document.getElementById('auditUserId'),
        type: document.getElementById('auditEventType'),
        detail: document.getElementById('auditDetail'),
        changes: document.getElementById('auditChanges'),
        timestamp: document.getElementById('auditTimestamp')
    }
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
    pageInfo: document.getElementById('ticketTablePageInfo'),
    searchInsight: document.getElementById('ticketSearchInsight')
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
const feedbackDesignerCanvas = document.getElementById('feedbackDesignerCanvas');
const feedbackSettingsJsonInput = document.getElementById('feedbackSettingsJson');
const feedbackUploadTriggerButtons = Array.from(document.querySelectorAll('[data-feedback-upload-trigger]'));
const feedbackClearImageButtons = Array.from(document.querySelectorAll('[data-feedback-clear-image]'));
const feedbackFileInputs = Array.from(document.querySelectorAll('[data-feedback-file-input]'));
const ticketOwnersInput = document.getElementById('ticketOwnerIds');
const ticketOwnerSave = document.getElementById('ticketOwnerSave');
const ticketOwnerGuardToggle = document.getElementById('ticketOwnerGuardToggle');
const ticketOwnerGuardStatus = document.getElementById('ticketOwnerGuardStatus');
const ticketOwnerGuardWarning = document.querySelector('[data-owner-guard-warning]');
const menuList = document.getElementById('ticketMenuList');
const menuSavedPanelsList = document.getElementById('ticketMenuSavedPanels');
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
const menuFormSystem = document.getElementById('ticketMenuFormSystem');
const menuFormToggleStatus = document.querySelector('[data-menu-form-toggle-status]');
const buttonList = document.getElementById('ticketButtonList');
const buttonSavedPanelsList = document.getElementById('ticketButtonSavedPanels');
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
const buttonFormSystem = document.getElementById('ticketButtonFormSystem');
const dmCollectionList = document.getElementById('ticketDmCollectionList');
const dmPanelList = document.getElementById('ticketDmPanelList');
const dmWorkspace = document.getElementById('ticketDmWorkspace');
const dmCollectionEditor = document.getElementById('ticketDmCollectionEditor');
const dmCollectionForm = document.getElementById('ticketDmCollectionForm');
const dmCollectionTitle = document.getElementById('ticketDmCollectionTitle');
const dmNewCollection = document.getElementById('ticketDmNewCollection');
const dmSendButton = document.getElementById('ticketDmSend');
const dmDeleteCollection = document.getElementById('ticketDmDeleteCollection');
const ticketCollectionFormDrafts = { menu: null, button: null };
let ticketCollectionFormPopup = null;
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
const TICKET_EMBED_MEDIA_UPLOAD_ENDPOINT = '/api/uploads/imgbb';
const TICKET_EMBED_MEDIA_MAX_SIZE = 8 * 1024 * 1024; // 8 MB
const TICKET_EMBED_MEDIA_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];

const FEEDBACK_DESIGNER_DEFAULTS = {
    backgroundImage: null,
    emptyStarImage: null,
    fullStarImage: null,
    lineImage: null,
    canvas: { width: 900, height: 460 },
    message: {
        x: 225,
        y: 300,
        width: 560,
        height: 120,
        fontSize: 24,
        color: '#ffffff',
        placeholder: ''
    },
    avatar: { x: 110, y: 88, size: 110 },
    stars: { x: 225, y: 220, size: 34, gap: 10, max: 5 },
    meta: { x: 225, y: 98, color: '#c6d0ea', fontSize: 20 }
};

let feedbackDesignerState = JSON.parse(JSON.stringify(FEEDBACK_DESIGNER_DEFAULTS));
let feedbackFabricCanvas = null;
const feedbackFabricObjects = {
    avatar: null,
    messageGuide: null,
    message: null,
    meta: null,
    stars: null
};

function normalizeFeedbackDesignerSettings(raw = {}) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const toNumber = (value, fallback) => {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : fallback;
    };
    const toColor = (value, fallback) => {
        if (typeof value !== 'string') return fallback;
        const trimmed = value.trim();
        if (!/^#?[0-9A-Fa-f]{6}$/.test(trimmed)) return fallback;
        return trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    };

    return {
        backgroundImage: typeof source.backgroundImage === 'string' && source.backgroundImage.trim() ? source.backgroundImage.trim() : null,
        emptyStarImage: typeof source.emptyStarImage === 'string' && source.emptyStarImage.trim() ? source.emptyStarImage.trim() : null,
        fullStarImage: typeof source.fullStarImage === 'string' && source.fullStarImage.trim() ? source.fullStarImage.trim() : null,
        lineImage: typeof source.lineImage === 'string' && source.lineImage.trim() ? source.lineImage.trim() : null,
        canvas: {
            width: Math.max(320, Math.min(1800, Math.round(toNumber(source?.canvas?.width, FEEDBACK_DESIGNER_DEFAULTS.canvas.width)))),
            height: Math.max(220, Math.min(1200, Math.round(toNumber(source?.canvas?.height, FEEDBACK_DESIGNER_DEFAULTS.canvas.height))))
        },
        message: {
            x: Math.round(toNumber(source?.message?.x, FEEDBACK_DESIGNER_DEFAULTS.message.x)),
            y: Math.round(toNumber(source?.message?.y, FEEDBACK_DESIGNER_DEFAULTS.message.y)),
            width: Math.max(180, Math.min(1400, Math.round(toNumber(source?.message?.width, FEEDBACK_DESIGNER_DEFAULTS.message.width)))),
            height: Math.max(48, Math.min(900, Math.round(toNumber(source?.message?.height, FEEDBACK_DESIGNER_DEFAULTS.message.height)))),
            fontSize: Math.max(12, Math.min(72, Math.round(toNumber(source?.message?.fontSize, FEEDBACK_DESIGNER_DEFAULTS.message.fontSize)))),
            color: toColor(source?.message?.color, FEEDBACK_DESIGNER_DEFAULTS.message.color),
            placeholder: typeof source?.message?.placeholder === 'string' && source.message.placeholder.trim()
                ? source.message.placeholder.trim().slice(0, 240)
                : FEEDBACK_DESIGNER_DEFAULTS.message.placeholder
        },
        avatar: {
            x: Math.round(toNumber(source?.avatar?.x, FEEDBACK_DESIGNER_DEFAULTS.avatar.x)),
            y: Math.round(toNumber(source?.avatar?.y, FEEDBACK_DESIGNER_DEFAULTS.avatar.y)),
            size: Math.max(32, Math.min(360, Math.round(toNumber(source?.avatar?.size, FEEDBACK_DESIGNER_DEFAULTS.avatar.size))))
        },
        stars: {
            x: Math.round(toNumber(source?.stars?.x, FEEDBACK_DESIGNER_DEFAULTS.stars.x)),
            y: Math.round(toNumber(source?.stars?.y, FEEDBACK_DESIGNER_DEFAULTS.stars.y)),
            size: Math.max(10, Math.min(120, Math.round(toNumber(source?.stars?.size, FEEDBACK_DESIGNER_DEFAULTS.stars.size)))),
            gap: Math.max(0, Math.min(80, Math.round(toNumber(source?.stars?.gap, FEEDBACK_DESIGNER_DEFAULTS.stars.gap)))),
            max: Math.max(1, Math.min(5, Math.round(toNumber(source?.stars?.max, FEEDBACK_DESIGNER_DEFAULTS.stars.max))))
        },
        meta: {
            x: Math.round(toNumber(source?.meta?.x, FEEDBACK_DESIGNER_DEFAULTS.meta.x)),
            y: Math.round(toNumber(source?.meta?.y, FEEDBACK_DESIGNER_DEFAULTS.meta.y)),
            color: toColor(source?.meta?.color, FEEDBACK_DESIGNER_DEFAULTS.meta.color),
            fontSize: Math.max(10, Math.min(56, Math.round(toNumber(source?.meta?.fontSize, FEEDBACK_DESIGNER_DEFAULTS.meta.fontSize))))
        }
    };
}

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
    auditLog: [],
    auditLogLoading: false,
    auditLogError: '',
    dmAuditLog: [],
    dmAuditLogLoading: false,
    dmAuditLogError: '',
    dmAuditTotal: 0,
    auditLogFilter: 'all',
    auditRangeKey: 'month',
    auditRangeStart: '',
    auditRangeEnd: '',
    auditPage: 1,
    auditPages: 1,
    auditTotal: 0,
    auditLimit: 15,
    menuCollections: [],
    selectedCollectionId: null,
    buttonCollections: [],
    selectedButtonCollectionId: null,
    dmCollections: [],
    dmPanels: [],
    selectedDmCollectionId: null,
    selectedDmPanelId: null,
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
    auditRangeDialog: null,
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
        end: null,
        searchStats: null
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
let sendModalEditingMessageId = null;
let dmSendModalEl = null;
let dmSendForm = null;
let dmSendStatus = null;
let dmSendEmbedRow = null;
let dmSendEmbedState = createEmptyTicketEmbed();
let dmSendPanelId = null;
let dmSendSaving = false;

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

function openAuditModal(eventId) {
    const { modal, modalFields } = ticketAuditElements;
    if (!modal || !modalFields) return;
    ensureAuditModalStyles(modal);
    modal.classList.add('audit-modal-overlay');
    const event = (state.auditLog || []).find((entry) => String(entry.id || '') === String(eventId));
    if (!event) return;

    const avatar = event.user?.avatar
        ? escapeHtml(event.user.avatar)
        : buildAvatarUrl(event.user?.id, event.user?.avatar_hash || '');
    const name = escapeHtml(event.user?.name || 'Unknown user');
    const userId = escapeHtml(event.user?.id || '—');
    const typeLabel = event.type === 'edit' ? 'Edit' : 'Login';
    const timestamp = event.timestamp ? formatDateTime(event.timestamp) : '—';
    const detail = escapeHtml(event.details || event.summary || 'No additional details');
    const changes = Array.isArray(event.changes) ? event.changes : [];

    if (modalFields.avatar) {
        modalFields.avatar.style.backgroundImage = avatar ? `url('${avatar}')` : 'none';
    }
    if (modalFields.name) {
        modalFields.name.textContent = event.user?.name || 'Unknown user';
    }
    if (modalFields.id) {
        modalFields.id.textContent = event.user?.id || '—';
    }
    if (modalFields.type) {
        modalFields.type.textContent = typeLabel;
    }
    if (modalFields.detail) {
        modalFields.detail.textContent = event.details || event.summary || 'No additional details';
    }
    if (modalFields.timestamp) {
        modalFields.timestamp.textContent = timestamp;
    }
    if (modalFields.changes) {
        if (changes.length) {
            modalFields.changes.style.display = 'block';
            modalFields.changes.innerHTML = `
                <div class="audit-changes__header">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/></svg>
                    Field Changes
                    <span class="audit-changes__count">${changes.length}</span>
                </div>
                <div class="audit-changes__list">
                    ${changes.map((change) => {
                        const field = escapeHtml(change.field || 'Field');
                        const before = escapeHtml(String(change.before ?? '—'));
                        const after = escapeHtml(String(change.after ?? '—'));
                        return `
                            <div class="audit-change-item">
                                <div class="audit-change-item__field">
                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                    ${field}
                                </div>
                                <div class="audit-change-item__diff">
                                    <div class="audit-change-item__before">
                                        <div class="audit-change-item__badge">
                                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                            Before
                                        </div>
                                        <div class="audit-change-item__value">${before}</div>
                                    </div>
                                    <div class="audit-change-item__arrow">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                                    </div>
                                    <div class="audit-change-item__after">
                                        <div class="audit-change-item__badge">
                                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                            After
                                        </div>
                                        <div class="audit-change-item__value">${after}</div>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        } else {
            modalFields.changes.style.display = 'none';
            modalFields.changes.innerHTML = '';
        }
    }

    modal.style.display = 'flex';
    modal.setAttribute('aria-hidden', 'false');
}

function closeAuditModal() {
    const { modal } = ticketAuditElements;
    if (!modal) return;
    modal.style.display = 'none';
    modal.setAttribute('aria-hidden', 'true');
}

function ensureAuditModalStyles(modalEl) {
    const styleId = 'audit-modal-overlay-styles';
    if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            .audit-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.55); backdrop-filter: blur(6px); display: none; align-items: flex-start; justify-content: center; z-index: 1200; padding: 1.5rem; overflow-y: auto; }
            .audit-modal-overlay .modal-content { max-width: 760px; width: min(760px, 96vw); max-height: none; margin: auto; }
            .audit-modal-overlay .modal-body { max-height: 80vh; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.12) transparent; }
            .audit-modal-overlay .modal-body::-webkit-scrollbar { width: 5px; }
            .audit-modal-overlay .modal-body::-webkit-scrollbar-track { background: transparent; }
            .audit-modal-overlay .modal-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 999px; }

            /* Changes section header */
            .audit-changes__header {
                display: flex; align-items: center; gap: 0.45rem;
                font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em;
                color: rgba(130,177,255,0.7); margin-bottom: 0.75rem;
                padding-bottom: 0.55rem; border-bottom: 1px solid rgba(76,139,253,0.1);
            }
            .audit-changes__count {
                margin-left: auto; padding: 0.12rem 0.55rem; border-radius: 999px;
                background: rgba(76,139,253,0.12); color: #82b1ff;
                font-size: 0.68rem; font-weight: 800; letter-spacing: 0.04em;
            }

            /* Change item list */
            .audit-changes__list { display: flex; flex-direction: column; gap: 0.55rem; }

            .audit-change-item {
                border-radius: 12px; overflow: hidden;
                border: 1px solid rgba(255,255,255,0.06);
            }

            /* Field name bar */
            .audit-change-item__field {
                display: flex; align-items: center; gap: 0.4rem;
                padding: 0.45rem 0.85rem;
                background: rgba(255,255,255,0.025);
                border-bottom: 1px solid rgba(255,255,255,0.05);
                font-size: 0.76rem; font-weight: 700;
                color: var(--text-secondary); text-transform: capitalize;
                letter-spacing: 0.01em;
            }
            .audit-change-item__field svg { opacity: 0.5; flex-shrink: 0; }

            /* Before / arrow / after layout */
            .audit-change-item__diff {
                display: grid; grid-template-columns: 1fr 28px 1fr;
                align-items: stretch; min-height: 56px;
            }

            .audit-change-item__before,
            .audit-change-item__after { padding: 0.6rem 0.85rem; }

            .audit-change-item__before {
                background: rgba(239,68,68,0.06);
                border-right: 1px solid rgba(239,68,68,0.1);
            }
            .audit-change-item__after {
                background: rgba(74,222,128,0.05);
                border-left: 1px solid rgba(74,222,128,0.1);
            }

            /* Arrow divider */
            .audit-change-item__arrow {
                display: flex; align-items: center; justify-content: center;
                background: rgba(255,255,255,0.01);
                color: var(--text-secondary); opacity: 0.35;
            }

            /* Before / After label badge */
            .audit-change-item__badge {
                display: inline-flex; align-items: center; gap: 0.25rem;
                font-size: 0.64rem; font-weight: 800; text-transform: uppercase;
                letter-spacing: 0.07em; margin-bottom: 0.3rem;
            }
            .audit-change-item__before .audit-change-item__badge { color: #f87171; }
            .audit-change-item__after  .audit-change-item__badge { color: #4ade80; }

            /* Value text */
            .audit-change-item__value {
                font-size: 0.87rem; color: var(--text-primary);
                word-break: break-all; line-height: 1.45;
            }
            .audit-change-item__before .audit-change-item__value { opacity: 0.85; }
        `;
        document.head.appendChild(style);
    }
    if (modalEl && !modalEl.classList.contains('audit-modal-overlay')) {
        modalEl.classList.add('audit-modal-overlay');
    }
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

    if (panel === 'settings' && feedbackFabricCanvas && feedbackDesignerState?.canvas) {
        window.requestAnimationFrame(() => {
            applyFeedbackCanvasResponsiveSize(
                feedbackFabricCanvas,
                feedbackDesignerState.canvas.width,
                feedbackDesignerState.canvas.height
            );
            feedbackFabricCanvas.renderAll();
        });
    }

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

function renderTicketSearchInsight(stats) {
    const container = ticketTableElements.searchInsight;
    const searchTerm = (state.table.search || '').trim();
    if (!container) return;

    if (!searchTerm || !stats || !stats.targetId) {
        container.classList.add('hidden');
        container.innerHTML = '';
        return;
    }

    const profile = stats.profile || {};
    const displayName = profile.globalName || profile.username || `User ${stats.targetId}`;
    const avatar = profile.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png';
    const counts = stats.counts || {};
    const latestLabel = stats.latest?.createdAt ? formatDateTime(stats.latest.createdAt) : '—';

    const renderMetric = (label, data = {}) => {
        const all = data.all ?? 0;
        const asAdmin = data.asAdmin ?? 0;
        const asUser = data.asUser ?? 0;
        return `
            <div class="tsi-metric">
                <div class="tsi-metric-label">${escapeHtml(label)}</div>
                <div class="tsi-metric-value">${all}</div>
                <div class="tsi-metric-sub">admin: ${asAdmin} • user: ${asUser}</div>
            </div>
        `;
    };

    container.innerHTML = `
        <div class="tsi-header">
            <div class="tsi-user">
                <div class="tsi-avatar"><img src="${escapeHtml(avatar)}" alt="User avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'" /></div>
                <div>
                    <div class="tsi-title">${escapeHtml(displayName)}</div>
                    <div class="tsi-sub">ID: ${escapeHtml(stats.targetId)}</div>
                </div>
            </div>
            <div class="tsi-chips">
                <span class="info-tag">Total ${counts.total?.all ?? 0}</span>
                <span class="info-tag subtle">Admin ${counts.total?.asAdmin ?? 0}</span>
                <span class="info-tag subtle">User ${counts.total?.asUser ?? 0}</span>
            </div>
        </div>
        <div class="tsi-grid">
            ${renderMetric('Last 24h', counts.day)}
            ${renderMetric('Last 7d', counts.week)}
            ${renderMetric('Last 30d', counts.month)}
            ${renderMetric('All time', counts.total)}
        </div>
        <div class="tsi-footer">Last activity: ${escapeHtml(latestLabel)}</div>
    `;

    container.classList.remove('hidden');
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
    if (!state.overview) return;

    const { totals } = state.overview;
    if (ticketTotals.total) {
        ticketTotals.total.textContent = totals?.total?.toLocaleString?.() || '0';
    }
    if (ticketTotals.open) {
        ticketTotals.open.textContent = totals?.open?.toLocaleString?.() || '0';
    }
    if (ticketTotals.closed) {
        ticketTotals.closed.textContent = totals?.closed?.toLocaleString?.() || '0';
    }

    if (ticketOwnersInput) {
        ticketOwnersInput.value = joinIdList(state.owners);
        syncTicketOwnersBaseline();
    }

    renderTicketSettingsForm();
}

function renderAuditLog() {
    const { tableBody, status, pageInfo, prev, next } = ticketAuditElements;
    if (!tableBody) return;

    const loading = state.auditLogLoading;
    const error = state.auditLogError;
    const events = Array.isArray(state.auditLog) ? state.auditLog : [];
    const filter = state.auditLogFilter || 'all';
    const total = Number.isFinite(state.auditTotal) ? state.auditTotal : events.length;
    const page = Math.max(1, Number(state.auditPage) || 1);
    const pages = Math.max(1, Number(state.auditPages) || 1);

    if (status) {
        const rangeLabel = getAuditRangeLabel(state.auditRangeKey);
        const prefix = loading ? 'Loading…' : error ? 'Error' : `${total} events`;
        status.textContent = `${prefix} • ${rangeLabel}`;
        status.classList.toggle('error', Boolean(error));
    }

    if (pageInfo) {
        pageInfo.textContent = `Page ${page} of ${pages}`;
    }
    if (prev) {
        prev.disabled = loading || page <= 1;
    }
    if (next) {
        next.disabled = loading || page >= pages;
    }

    let visible = events;
    if (filter !== 'all') {
        visible = events.filter((entry) => entry.type === filter);
    }

    if (loading) {
        tableBody.innerHTML = `<tr><td colspan="5"><div class="empty-state">Loading audit log…</div></td></tr>`;
        return;
    }

    if (error) {
        tableBody.innerHTML = `<tr><td colspan="5"><div class="empty-state">${escapeHtml(error)}</div></td></tr>`;
        return;
    }

    if (!visible.length) {
        tableBody.innerHTML = `<tr><td colspan="5"><div class="empty-state">No audit events yet. Actions will appear here automatically.</div></td></tr>`;
        return;
    }

    tableBody.innerHTML = visible.map((event) => {
        const avatar = event.user?.avatar
            ? escapeHtml(event.user.avatar)
            : buildAvatarUrl(event.user?.id, event.user?.avatar_hash || '');
        const name = escapeHtml(event.user?.name || 'Unknown user');
        const userId = escapeHtml(event.user?.id || '—');
        const typeLabel = event.type === 'edit' ? 'Edit' : 'Login';
        const detail = escapeHtml(event.summary || event.details || '—');
        const timestamp = event.timestamp ? formatDateTime(event.timestamp) : '—';
        return `
            <tr data-audit-id="${escapeHtml(event.id || '')}">
                <td>
                    <div class="user-pill">
                        <span class="avatar" style="background-image:url('${avatar || ''}');"></span>
                        <span title="${name}">${name}</span>
                    </div>
                    <div class="muted" style="font-size:0.85rem; margin-top:0.25rem;">${userId}</div>
                </td>
                <td><span class="badge subtle">${typeLabel}</span></td>
                <td>${detail}</td>
                <td>${escapeHtml(timestamp)}</td>
                <td><button type="button" class="ghost" data-audit-view>View</button></td>
            </tr>
        `;
    }).join('');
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

const AUDIT_RANGE_LABELS = {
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

function getAuditRangeLabel(rangeKey) {
    return AUDIT_RANGE_LABELS[rangeKey] || 'Selected range';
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

function getDefaultAuditCustomRange() {
    const maxIso = nowIsoLocal();
    const endDate = new Date(maxIso);
    const startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
    return {
        start: state.auditRangeStart || formatLocalDateTimeInput(startDate),
        end: state.auditRangeEnd || formatLocalDateTimeInput(endDate)
    };
}

function normalizeAuditCustomRange(startVal, endVal) {
    const maxIso = nowIsoLocal();
    const maxDate = new Date(maxIso);
    let startDate = startVal ? new Date(startVal) : null;
    let endDate = endVal ? new Date(endVal) : null;
    if (!startDate || Number.isNaN(startDate.getTime())) return null;
    if (!endDate || Number.isNaN(endDate.getTime())) {
        endDate = maxDate;
    }
    if (startDate > maxDate) startDate = maxDate;
    if (endDate > maxDate) endDate = maxDate;
    if (endDate < startDate) endDate = startDate;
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

function promptAuditCustomRange() {
    const defaults = getDefaultAuditCustomRange();
    const dialog = ensureAuditCustomRangeDialog();
    return openAuditCustomRangeDialog(dialog, defaults);
}

/* ── Reusable confirmation dialog ─────────────────────────── */
function showConfirmDialog({ title = 'Are you sure?', message = '', confirmLabel = 'Delete', confirmStyle = 'danger' } = {}) {
    return new Promise((resolve) => {
        const styleId = 'confirm-dialog-styles';
        if (!document.getElementById(styleId)) {
            const s = document.createElement('style');
            s.id = styleId;
            s.textContent = `
                .confirm-dialog { border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 0; background: linear-gradient(145deg, rgba(15,19,28,0.97), rgba(12,15,24,0.93)); color: var(--text-primary); width: min(420px, 92vw); box-shadow: 0 22px 48px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.02); animation: confirmDialogIn 0.2s ease; }
                .confirm-dialog::backdrop { background: rgba(0,0,0,0.55); backdrop-filter: blur(8px); }
                @keyframes confirmDialogIn { from { opacity: 0; transform: scale(0.96) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
                .confirm-dialog__body { display: flex; flex-direction: column; gap: 0.6rem; padding: 1.6rem 1.6rem 0.8rem; }
                .confirm-dialog__icon { width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 0.2rem; }
                .confirm-dialog__icon--danger { background: rgba(239,68,68,0.12); color: #ef4444; }
                .confirm-dialog__icon--warning { background: rgba(255,183,77,0.12); color: #ffb74d; }
                .confirm-dialog__title { margin: 0; font-size: 1.15rem; font-weight: 700; }
                .confirm-dialog__message { margin: 0; color: var(--text-secondary); font-size: 0.92rem; line-height: 1.45; }
                .confirm-dialog__actions { display: flex; justify-content: flex-end; gap: 0.65rem; padding: 0.8rem 1.6rem 1.4rem; }
                .confirm-dialog__btn { padding: 0.58rem 1.15rem; border-radius: 10px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.05); color: var(--text-primary); font-weight: 700; font-size: 0.88rem; cursor: pointer; transition: transform 0.08s ease, filter 0.12s ease, background 0.15s ease; }
                .confirm-dialog__btn:hover { filter: brightness(1.06); background: rgba(255,255,255,0.08); }
                .confirm-dialog__btn:active { transform: translateY(1px); }
                .confirm-dialog__btn--danger { background: linear-gradient(135deg, #dc2626, #ef4444); border-color: transparent; color: #fff; box-shadow: 0 8px 20px rgba(239,68,68,0.3); }
                .confirm-dialog__btn--danger:hover { filter: brightness(1.08); background: linear-gradient(135deg, #dc2626, #ef4444); }
                .confirm-dialog__btn--warning { background: linear-gradient(135deg, #e6a020, #ffb74d); border-color: transparent; color: #1a1a2e; box-shadow: 0 8px 20px rgba(255,183,77,0.3); }
                .confirm-dialog__btn--warning:hover { filter: brightness(1.08); background: linear-gradient(135deg, #e6a020, #ffb74d); }
            `;
            document.head.appendChild(s);
        }

        const iconSvg = confirmStyle === 'danger'
            ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>'
            : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

        const dialog = document.createElement('dialog');
        dialog.className = 'confirm-dialog';
        dialog.innerHTML = `
            <div class="confirm-dialog__body">
                <div class="confirm-dialog__icon confirm-dialog__icon--${confirmStyle}">${iconSvg}</div>
                <h3 class="confirm-dialog__title">${title}</h3>
                ${message ? `<p class="confirm-dialog__message">${message}</p>` : ''}
            </div>
            <div class="confirm-dialog__actions">
                <button type="button" class="confirm-dialog__btn" data-action="cancel">Cancel</button>
                <button type="button" class="confirm-dialog__btn confirm-dialog__btn--${confirmStyle}" data-action="confirm">${confirmLabel}</button>
            </div>
        `;
        document.body.appendChild(dialog);

        const cleanup = () => {
            dialog.removeEventListener('cancel', handleCancel);
            dialog.remove();
        };
        const handleCancel = () => { cleanup(); resolve(false); };
        const handleConfirm = () => { cleanup(); resolve(true); };

        dialog.querySelector('[data-action="cancel"]').addEventListener('click', handleCancel);
        dialog.querySelector('[data-action="confirm"]').addEventListener('click', handleConfirm);
        dialog.addEventListener('cancel', handleCancel, { once: true });
        dialog.showModal();
    });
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

function ensureAuditCustomRangeDialog() {
    ensureAdminRangeDialogStyles();
    if (state.auditRangeDialog) return state.auditRangeDialog;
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

    state.auditRangeDialog = { dialog, form, startInput, endInput, cancelButton };
    return state.auditRangeDialog;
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

function openAuditCustomRangeDialog(dialogRefs, defaults) {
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
            const normalized = normalizeAuditCustomRange(startInput.value, endInput.value);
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

async function setAuditRange(rangeKey, { skipLoad = false } = {}) {
    const normalized = AUDIT_RANGE_LABELS[rangeKey] ? rangeKey : 'month';
    const previous = state.auditRangeKey;
    if (normalized === previous && normalized !== 'custom') {
        if (ticketAuditElements.range && ticketAuditElements.range.value !== normalized) {
            ticketAuditElements.range.value = normalized;
        }
        return;
    }

    if (normalized === 'custom') {
        const customRange = await promptAuditCustomRange();
        if (!customRange) {
            if (ticketAuditElements.range) {
                ticketAuditElements.range.value = previous;
            }
            return;
        }
        state.auditRangeStart = customRange.start;
        state.auditRangeEnd = customRange.end;
    } else {
        state.auditRangeStart = '';
        state.auditRangeEnd = '';
    }

    state.auditRangeKey = normalized;
    state.auditPage = 1;
    if (ticketAuditElements.range && ticketAuditElements.range.value !== normalized) {
        ticketAuditElements.range.value = normalized;
    }

    if (!skipLoad && state.view === 'detail' && state.guildId) {
        await loadAuditLog();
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

function getFeedbackDesignerFieldElements() {
    if (!ticketSettingsForm?.elements) return null;
    const elements = ticketSettingsForm.elements;
    return {
        canvasWidth: elements.feedback_canvas_width,
        canvasHeight: elements.feedback_canvas_height,
        avatarX: elements.feedback_avatar_x,
        avatarY: elements.feedback_avatar_y,
        avatarSize: elements.feedback_avatar_size,
        starsX: elements.feedback_stars_x,
        starsY: elements.feedback_stars_y,
        starsSize: elements.feedback_stars_size,
        starsGap: elements.feedback_stars_gap,
        messageX: elements.feedback_message_x,
        messageY: elements.feedback_message_y,
        messageWidth: elements.feedback_message_width,
        messageHeight: elements.feedback_message_height,
        messageFontSize: elements.feedback_message_font_size,
        messageColor: elements.feedback_message_color,
        messagePlaceholder: elements.feedback_message_placeholder,
        metaX: elements.feedback_meta_x,
        metaY: elements.feedback_meta_y,
        metaColor: elements.feedback_meta_color,
        metaFontSize: elements.feedback_meta_font_size,
        backgroundImage: elements.feedback_background_image,
        emptyStarImage: elements.feedback_empty_star_image,
        fullStarImage: elements.feedback_full_star_image,
        lineImage: elements.feedback_line_image
    };
}

function setFeedbackImageStatus(path, value, mode = 'value') {
    const el = document.querySelector(`[data-feedback-image-status="${path}"]`);
    if (!el) return;
    if (mode === 'message') {
        el.textContent = value || 'No image selected.';
        return;
    }
    if (value) {
        try {
            const url = new URL(value);
            const shortPath = `${url.origin}${url.pathname}`;
            el.textContent = `Selected: ${shortPath.slice(0, 80)}${shortPath.length > 80 ? '…' : ''}`;
        } catch (_error) {
            el.textContent = `Selected: ${String(value).slice(0, 80)}`;
        }
    } else {
        el.textContent = 'No image selected.';
    }
}

function applyFeedbackDesignerToForm(settings) {
    const normalized = normalizeFeedbackDesignerSettings(settings);
    feedbackDesignerState = normalized;
    const fields = getFeedbackDesignerFieldElements();
    if (!fields) return;

    if (fields.canvasWidth) fields.canvasWidth.value = normalized.canvas.width;
    if (fields.canvasHeight) fields.canvasHeight.value = normalized.canvas.height;
    if (fields.avatarX) fields.avatarX.value = normalized.avatar.x;
    if (fields.avatarY) fields.avatarY.value = normalized.avatar.y;
    if (fields.avatarSize) fields.avatarSize.value = normalized.avatar.size;
    if (fields.starsX) fields.starsX.value = normalized.stars.x;
    if (fields.starsY) fields.starsY.value = normalized.stars.y;
    if (fields.starsSize) fields.starsSize.value = normalized.stars.size;
    if (fields.starsGap) fields.starsGap.value = normalized.stars.gap;
    if (fields.messageX) fields.messageX.value = normalized.message.x;
    if (fields.messageY) fields.messageY.value = normalized.message.y;
    if (fields.messageWidth) fields.messageWidth.value = normalized.message.width;
    if (fields.messageHeight) fields.messageHeight.value = normalized.message.height;
    if (fields.messageFontSize) fields.messageFontSize.value = normalized.message.fontSize;
    if (fields.messageColor) fields.messageColor.value = normalized.message.color;
    if (fields.messagePlaceholder) fields.messagePlaceholder.value = normalized.message.placeholder;
    if (fields.metaX) fields.metaX.value = normalized.meta.x;
    if (fields.metaY) fields.metaY.value = normalized.meta.y;
    if (fields.metaColor) fields.metaColor.value = normalized.meta.color;
    if (fields.metaFontSize) fields.metaFontSize.value = normalized.meta.fontSize;
    if (fields.backgroundImage) fields.backgroundImage.value = normalized.backgroundImage || '';
    if (fields.emptyStarImage) fields.emptyStarImage.value = normalized.emptyStarImage || '';
    if (fields.fullStarImage) fields.fullStarImage.value = normalized.fullStarImage || '';
    if (fields.lineImage) fields.lineImage.value = normalized.lineImage || '';

    setFeedbackImageStatus('backgroundImage', normalized.backgroundImage);
    setFeedbackImageStatus('emptyStarImage', normalized.emptyStarImage);
    setFeedbackImageStatus('fullStarImage', normalized.fullStarImage);
    setFeedbackImageStatus('lineImage', normalized.lineImage);

    if (feedbackSettingsJsonInput) {
        feedbackSettingsJsonInput.value = JSON.stringify(normalized);
    }
    drawFeedbackDesignerCanvas(normalized);
}

function readFeedbackDesignerFromForm() {
    const fields = getFeedbackDesignerFieldElements();
    if (!fields) return normalizeFeedbackDesignerSettings(FEEDBACK_DESIGNER_DEFAULTS);

    const raw = {
        backgroundImage: fields.backgroundImage?.value || null,
        emptyStarImage: fields.emptyStarImage?.value || null,
        fullStarImage: fields.fullStarImage?.value || null,
        lineImage: fields.lineImage?.value || null,
        canvas: {
            width: fields.canvasWidth?.value,
            height: fields.canvasHeight?.value
        },
        avatar: {
            x: fields.avatarX?.value,
            y: fields.avatarY?.value,
            size: fields.avatarSize?.value
        },
        stars: {
            x: fields.starsX?.value,
            y: fields.starsY?.value,
            size: fields.starsSize?.value,
            gap: fields.starsGap?.value,
            max: 5
        },
        message: {
            x: fields.messageX?.value,
            y: fields.messageY?.value,
            width: fields.messageWidth?.value,
            height: fields.messageHeight?.value,
            fontSize: fields.messageFontSize?.value,
            color: fields.messageColor?.value,
            placeholder: fields.messagePlaceholder?.value
        },
        meta: {
            x: fields.metaX?.value,
            y: fields.metaY?.value,
            color: fields.metaColor?.value,
            fontSize: fields.metaFontSize?.value
        }
    };

    const normalized = normalizeFeedbackDesignerSettings(raw);
    if (feedbackSettingsJsonInput) {
        feedbackSettingsJsonInput.value = JSON.stringify(normalized);
    }
    feedbackDesignerState = normalized;
    return normalized;
}

async function loadImageSafe(url) {
    if (!url) return null;
    return new Promise((resolve) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = url;
    });
}

function clampFeedbackObjectInCanvas(obj, canvas) {
    if (!obj || !canvas) return;
    const width = canvas.getWidth();
    const height = canvas.getHeight();
    const bounds = obj.getBoundingRect(true);

    if (bounds.left < 0) {
        obj.left -= bounds.left;
    } else if (bounds.left + bounds.width > width) {
        obj.left -= (bounds.left + bounds.width - width);
    }

    if (bounds.top < 0) {
        obj.top -= bounds.top;
    } else if (bounds.top + bounds.height > height) {
        obj.top -= (bounds.top + bounds.height - height);
    }
}

function syncFeedbackMessageGuideRect(messageObj) {
    const guide = feedbackFabricObjects.messageGuide;
    if (!guide || !messageObj) return;

    const left = Math.round(messageObj.left || 0);
    const top = Math.round(messageObj.top || 0);
    const width = Math.max(1, Math.round(messageObj.getScaledWidth?.() || messageObj.width || 1));
    const height = Math.max(1, Math.round(messageObj.getScaledHeight?.() || messageObj.height || 1));

    guide.set({ left, top, width, height });
    guide.setCoords();
}

function initFeedbackFabricCanvas() {
    if (!feedbackDesignerCanvas || !window.fabric) return null;
    if (feedbackFabricCanvas) {
        feedbackFabricCanvas.dispose();
    }

    feedbackFabricCanvas = new window.fabric.Canvas(feedbackDesignerCanvas, {
        selection: true,
        preserveObjectStacking: true
    });

    window.fabric.Object.prototype.transparentCorners = false;
    window.fabric.Object.prototype.cornerColor = '#4C8BFD';
    window.fabric.Object.prototype.cornerStyle = 'circle';
    window.fabric.Object.prototype.cornerSize = 10;

    feedbackFabricCanvas.on('object:moving', (event) => {
        const target = event?.target;
        clampFeedbackObjectInCanvas(target, feedbackFabricCanvas);
        if (target?.data?.key === 'message') {
            syncFeedbackMessageGuideRect(target);
            feedbackFabricCanvas?.renderAll();
        }
    });

    feedbackFabricCanvas.on('object:scaling', (event) => {
        const target = event?.target;
        clampFeedbackObjectInCanvas(target, feedbackFabricCanvas);
        if (target?.data?.key === 'message') {
            syncFeedbackMessageGuideRect(target);
            feedbackFabricCanvas?.renderAll();
        }
    });

    feedbackFabricCanvas.on('object:modified', (event) => {
        const obj = event?.target;
        if (!obj?.data?.key) return;
        const key = obj.data.key;
        const fields = getFeedbackDesignerFieldElements();
        if (!fields) return;

        const left = Math.round(obj.left || 0);
        const top = Math.round(obj.top || 0);

        if (key === 'avatar') {
            const scaledSize = Math.round(obj.getScaledWidth());
            if (fields.avatarX) fields.avatarX.value = left;
            if (fields.avatarY) fields.avatarY.value = top;
            if (fields.avatarSize) fields.avatarSize.value = scaledSize;
            obj.scaleX = 1;
            obj.scaleY = 1;
            obj.set({ radius: Math.max(16, Math.floor(scaledSize / 2)) });
        }

        if (key === 'message') {
            const transformAction = String(event?.transform?.action || '').toLowerCase();
            const isResizeAction = transformAction.includes('scale') || transformAction.includes('resize');

            if (fields.messageX) fields.messageX.value = left;
            if (fields.messageY) fields.messageY.value = top;

            if (isResizeAction) {
                const scaledWidth = Math.max(180, Math.min(1400, Math.round(obj.getScaledWidth())));
                const scaledHeight = Math.max(48, Math.min(900, Math.round(obj.getScaledHeight())));
                if (fields.messageWidth) fields.messageWidth.value = scaledWidth;
                if (fields.messageHeight) fields.messageHeight.value = scaledHeight;
                obj.set({ width: scaledWidth, height: scaledHeight, scaleX: 1, scaleY: 1 });
                obj.clipPath = new window.fabric.Rect({
                    left: 0,
                    top: 0,
                    width: scaledWidth,
                    height: scaledHeight,
                    originX: 'left',
                    originY: 'top'
                });
            } else {
                obj.set({ scaleX: 1, scaleY: 1 });
            }

            syncFeedbackMessageGuideRect(obj);
        }

        if (key === 'meta') {
            const baseFont = Number(obj.fontSize) || FEEDBACK_DESIGNER_DEFAULTS.meta.fontSize;
            const scaledFont = Math.max(10, Math.min(56, Math.round(baseFont * (obj.scaleY || 1))));
            if (fields.metaX) fields.metaX.value = left;
            if (fields.metaY) fields.metaY.value = top;
            if (fields.metaFontSize) fields.metaFontSize.value = scaledFont;
            obj.set({ fontSize: scaledFont, scaleX: 1, scaleY: 1 });
        }

        if (key === 'stars') {
            if (fields.starsX) fields.starsX.value = left;
            if (fields.starsY) fields.starsY.value = top;
            const currentSize = Number(fields.starsSize?.value || FEEDBACK_DESIGNER_DEFAULTS.stars.size);
            const currentGap = Number(fields.starsGap?.value || FEEDBACK_DESIGNER_DEFAULTS.stars.gap);
            const scale = Math.max(0.1, Number(obj.scaleX || obj.scaleY || 1));
            const nextSize = Math.max(10, Math.min(120, Math.round(currentSize * scale)));
            const nextGap = Math.max(0, Math.min(80, Math.round(currentGap * scale)));

            if (fields.starsSize) fields.starsSize.value = nextSize;
            if (fields.starsGap) fields.starsGap.value = nextGap;

            obj.scaleX = 1;
            obj.scaleY = 1;

            drawFeedbackDesignerCanvas(readFeedbackDesignerFromForm());
            return;
        }

        feedbackFabricCanvas?.renderAll();
        handleTicketSettingsChange();
    });

    return feedbackFabricCanvas;
}

function applyFeedbackCanvasResponsiveSize(canvas, sourceWidth, sourceHeight) {
    if (!canvas || !feedbackDesignerCanvas) return;

    const wrap = feedbackDesignerCanvas.closest('.feedback-designer-preview-wrap');
    if (!wrap) return;

    const baseWidth = Math.max(1, Number(sourceWidth) || Number(canvas.getWidth()) || 1);
    const baseHeight = Math.max(1, Number(sourceHeight) || Number(canvas.getHeight()) || 1);
    const wrapRect = wrap.getBoundingClientRect();
    const measuredWrapWidth = Math.floor(wrapRect.width || wrap.clientWidth || 0);

    // When settings tab is hidden, width can be near 0. Do not shrink to tiny size.
    if (measuredWrapWidth < 260) {
        canvas.setDimensions({ width: baseWidth, height: baseHeight }, { cssOnly: true });

        if (canvas.wrapperEl) {
            canvas.wrapperEl.style.width = `${baseWidth}px`;
            canvas.wrapperEl.style.height = `${baseHeight}px`;
            canvas.wrapperEl.style.maxWidth = '100%';
            canvas.wrapperEl.style.marginInline = 'auto';
        }
        if (canvas.lowerCanvasEl) {
            canvas.lowerCanvasEl.style.width = `${baseWidth}px`;
            canvas.lowerCanvasEl.style.height = `${baseHeight}px`;
        }
        if (canvas.upperCanvasEl) {
            canvas.upperCanvasEl.style.width = `${baseWidth}px`;
            canvas.upperCanvasEl.style.height = `${baseHeight}px`;
        }

        canvas.calcOffset();
        return;
    }

    const style = window.getComputedStyle(wrap);
    const horizontalPadding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
    const availableWidth = Math.max(1, Math.floor(measuredWrapWidth - horizontalPadding));

    const viewportCap = Math.min(Math.floor(window.innerHeight * 0.72), 680);
    const verticalPadding = (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0);
    const availableHeight = Math.max(220, viewportCap - Math.floor(verticalPadding));

    const widthScale = availableWidth / baseWidth;
    const heightScale = availableHeight / baseHeight;
    const rawScale = Math.min(widthScale, heightScale);
    const scale = Number.isFinite(rawScale) && rawScale > 0 ? rawScale : 1;

    const cssWidth = Math.max(1, Math.round(baseWidth * scale));
    const cssHeight = Math.max(1, Math.round(baseHeight * scale));

    canvas.setDimensions({ width: cssWidth, height: cssHeight }, { cssOnly: true });

    if (canvas.wrapperEl) {
        canvas.wrapperEl.style.width = `${cssWidth}px`;
        canvas.wrapperEl.style.height = `${cssHeight}px`;
        canvas.wrapperEl.style.maxWidth = '100%';
        canvas.wrapperEl.style.marginInline = 'auto';
    }
    if (canvas.lowerCanvasEl) {
        canvas.lowerCanvasEl.style.width = `${cssWidth}px`;
        canvas.lowerCanvasEl.style.height = `${cssHeight}px`;
    }
    if (canvas.upperCanvasEl) {
        canvas.upperCanvasEl.style.width = `${cssWidth}px`;
        canvas.upperCanvasEl.style.height = `${cssHeight}px`;
    }

    canvas.calcOffset();
}

function drawFeedbackDesignerCanvasFallback(settings = feedbackDesignerState) {
    if (!feedbackDesignerCanvas) return;
    const normalized = normalizeFeedbackDesignerSettings(settings);
    const ctx = feedbackDesignerCanvas.getContext('2d');
    if (!ctx) return;

    feedbackDesignerCanvas.width = normalized.canvas.width;
    feedbackDesignerCanvas.height = normalized.canvas.height;

    ctx.clearRect(0, 0, normalized.canvas.width, normalized.canvas.height);
    const gradient = ctx.createLinearGradient(0, 0, normalized.canvas.width, normalized.canvas.height);
    gradient.addColorStop(0, '#1b2840');
    gradient.addColorStop(1, '#0a0f18');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, normalized.canvas.width, normalized.canvas.height);

    const avatarRadius = normalized.avatar.size / 2;
    ctx.beginPath();
    ctx.arc(normalized.avatar.x + avatarRadius, normalized.avatar.y + avatarRadius, avatarRadius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();

    for (let i = 0; i < normalized.stars.max; i += 1) {
        const x = normalized.stars.x + i * (normalized.stars.size + normalized.stars.gap);
        const y = normalized.stars.y;
        ctx.font = `${normalized.stars.size}px Inter, sans-serif`;
        ctx.fillStyle = i < 4 ? '#facc15' : '#4b5563';
        ctx.fillText('★', x, y + normalized.stars.size);
    }

    ctx.fillStyle = normalized.meta.color;
    ctx.font = `${normalized.meta.fontSize}px Inter, sans-serif`;
    ctx.fillText('@username', normalized.meta.x, normalized.meta.y);

    ctx.fillStyle = normalized.message.color;
    ctx.font = `${normalized.message.fontSize}px Inter, sans-serif`;
    const lineHeight = Math.max(16, Math.round(normalized.message.fontSize * 1.3));
    const maxLines = Math.max(1, Math.floor(normalized.message.height / lineHeight));

    const radius = Math.max(8, Math.min(24, Math.round(Math.min(normalized.message.width, normalized.message.height) * 0.12)));
    const x = normalized.message.x;
    const y = normalized.message.y;
    const w = normalized.message.width;
    const h = normalized.message.height;

    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(76, 139, 253, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(76, 139, 253, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = normalized.message.color;
    const paragraph = (normalized.message.placeholder || '').trim();
    if (paragraph) {
        const words = paragraph.split(/\s+/g);
        const lines = [];
        let currentLine = '';
        for (let i = 0; i < words.length; i += 1) {
            const next = currentLine ? `${currentLine} ${words[i]}` : words[i];
            if (ctx.measureText(next).width <= normalized.message.width || !currentLine) {
                currentLine = next;
            } else {
                lines.push(currentLine);
                currentLine = words[i];
                if (lines.length >= maxLines) break;
            }
        }
        if (currentLine && lines.length < maxLines) {
            lines.push(currentLine);
        }
        lines.slice(0, maxLines).forEach((line, index) => {
            ctx.fillText(line, normalized.message.x, normalized.message.y + (index * lineHeight));
        });
    }
}

async function drawFeedbackDesignerCanvas(settings = feedbackDesignerState) {
    if (!feedbackDesignerCanvas) return;
    const normalized = normalizeFeedbackDesignerSettings(settings);
    feedbackDesignerState = normalized;

    if (!window.fabric) {
        drawFeedbackDesignerCanvasFallback(normalized);
        return;
    }

    const canvas = feedbackFabricCanvas || initFeedbackFabricCanvas();
    if (!canvas) {
        drawFeedbackDesignerCanvasFallback(normalized);
        return;
    }

    canvas.off('object:moving');
    canvas.off('object:modified');
    canvas.clear();
    canvas.setWidth(normalized.canvas.width);
    canvas.setHeight(normalized.canvas.height);
    feedbackDesignerCanvas.width = normalized.canvas.width;
    feedbackDesignerCanvas.height = normalized.canvas.height;
    applyFeedbackCanvasResponsiveSize(canvas, normalized.canvas.width, normalized.canvas.height);

    canvas.setBackgroundColor('#0b111c', canvas.renderAll.bind(canvas));
    canvas.setBackgroundImage(null, canvas.renderAll.bind(canvas));

    if (normalized.backgroundImage) {
        await new Promise((resolve) => {
            window.fabric.Image.fromURL(normalized.backgroundImage, (img) => {
                if (img) {
                    const scaleX = canvas.getWidth() / img.width;
                    const scaleY = canvas.getHeight() / img.height;
                    img.set({ selectable: false, evented: false });
                    canvas.setBackgroundImage(img, canvas.renderAll.bind(canvas), { scaleX, scaleY });
                }
                resolve();
            }, { crossOrigin: 'anonymous' });
        });
    }

    const avatar = new window.fabric.Circle({
        radius: Math.max(16, Math.floor(normalized.avatar.size / 2)),
        left: normalized.avatar.x,
        top: normalized.avatar.y,
        fill: 'rgba(76, 139, 253, 0.35)',
        stroke: '#4C8BFD',
        strokeWidth: 3,
        originX: 'left',
        originY: 'top',
        data: { key: 'avatar' }
    });
    avatar.lockRotation = true;
    avatar.lockScalingFlip = true;
    avatar.hasRotatingPoint = false;

    const message = new window.fabric.Textbox((normalized.message.placeholder || '').trim() || ' ', {
        left: normalized.message.x,
        top: normalized.message.y,
        width: normalized.message.width,
        height: normalized.message.height,
        fill: normalized.message.color,
        fontSize: normalized.message.fontSize,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 500,
        editable: false,
        backgroundColor: 'transparent',
        data: { key: 'message' }
    });
    message.clipPath = new window.fabric.Rect({
        left: 0,
        top: 0,
        width: normalized.message.width,
        height: normalized.message.height,
        originX: 'left',
        originY: 'top'
    });
    message.lockRotation = true;
    message.lockScalingFlip = true;
    message.hasRotatingPoint = false;

    const messageGuide = new window.fabric.Rect({
        left: normalized.message.x,
        top: normalized.message.y,
        width: normalized.message.width,
        height: normalized.message.height,
        rx: 14,
        ry: 14,
        fill: 'rgba(76, 139, 253, 0.12)',
        stroke: 'rgba(76, 139, 253, 0.9)',
        strokeWidth: 2,
        strokeDashArray: [8, 6],
        selectable: false,
        evented: false,
        excludeFromExport: true,
        objectCaching: false
    });

    const meta = new window.fabric.Textbox('@username', {
        left: normalized.meta.x,
        top: normalized.meta.y,
        fill: normalized.meta.color,
        fontSize: normalized.meta.fontSize,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 700,
        editable: false,
        data: { key: 'meta' }
    });
    meta.lockRotation = true;
    meta.lockScalingFlip = true;
    meta.hasRotatingPoint = false;

    const starObjects = [];
    const starCount = Math.max(1, Math.min(5, normalized.stars.max || 5));
    for (let i = 0; i < starCount; i += 1) {
        const useFilled = i < 4;
        const sourceUrl = useFilled ? normalized.fullStarImage : normalized.emptyStarImage;

        if (sourceUrl) {
            // eslint-disable-next-line no-await-in-loop
            const imageObj = await new Promise((resolve) => {
                window.fabric.Image.fromURL(sourceUrl, (img) => resolve(img || null), { crossOrigin: 'anonymous' });
            });
            if (imageObj) {
                const scale = normalized.stars.size / Math.max(imageObj.width, imageObj.height, 1);
                imageObj.set({
                    left: i * (normalized.stars.size + normalized.stars.gap),
                    top: 0,
                    scaleX: scale,
                    scaleY: scale,
                    selectable: false,
                    evented: false
                });
                starObjects.push(imageObj);
                continue;
            }
        }

        starObjects.push(new window.fabric.Text('★', {
            left: i * (normalized.stars.size + normalized.stars.gap),
            top: 0,
            fontSize: normalized.stars.size,
            fill: useFilled ? '#facc15' : '#4b5563',
            fontFamily: 'Inter, sans-serif',
            selectable: false,
            evented: false
        }));
    }

    const stars = new window.fabric.Group(starObjects, {
        left: normalized.stars.x,
        top: normalized.stars.y,
        originX: 'left',
        originY: 'top',
        data: { key: 'stars' }
    });
    stars.lockScalingX = false;
    stars.lockScalingY = false;
    stars.lockRotation = true;
    stars.lockUniScaling = true;
    stars.lockScalingFlip = true;
    stars.hasRotatingPoint = false;

    [avatar, message, meta, stars].forEach((obj) => {
        obj.set({ borderColor: '#4C8BFD', cornerColor: '#4C8BFD', cornerStyle: 'circle', cornerSize: 10 });
        obj.setControlsVisibility({ mtr: false });
    });

    canvas.add(avatar, messageGuide, message, meta, stars);
    feedbackFabricObjects.avatar = avatar;
    feedbackFabricObjects.messageGuide = messageGuide;
    feedbackFabricObjects.message = message;
    feedbackFabricObjects.meta = meta;
    feedbackFabricObjects.stars = stars;

    canvas.on('object:moving', (event) => {
        clampFeedbackObjectInCanvas(event?.target, canvas);
    });
    canvas.on('object:modified', (event) => {
        const obj = event?.target;
        if (!obj?.data?.key) return;
        const key = obj.data.key;
        const fields = getFeedbackDesignerFieldElements();
        if (!fields) return;

        const left = Math.round(obj.left || 0);
        const top = Math.round(obj.top || 0);

        if (key === 'avatar') {
            const scaledSize = Math.round(obj.getScaledWidth());
            if (fields.avatarX) fields.avatarX.value = left;
            if (fields.avatarY) fields.avatarY.value = top;
            if (fields.avatarSize) fields.avatarSize.value = scaledSize;
            obj.scaleX = 1;
            obj.scaleY = 1;
            obj.set({ radius: Math.max(16, Math.floor(scaledSize / 2)) });
        }
        if (key === 'message') {
            const scaledWidth = Math.max(180, Math.min(1400, Math.round(obj.getScaledWidth())));
            const scaledHeight = Math.max(48, Math.min(900, Math.round(obj.getScaledHeight())));
            if (fields.messageX) fields.messageX.value = left;
            if (fields.messageY) fields.messageY.value = top;
            if (fields.messageWidth) fields.messageWidth.value = scaledWidth;
            if (fields.messageHeight) fields.messageHeight.value = scaledHeight;
            obj.set({ width: scaledWidth, height: scaledHeight, scaleX: 1, scaleY: 1 });
            obj.clipPath = new window.fabric.Rect({
                left: 0,
                top: 0,
                width: scaledWidth,
                height: scaledHeight,
                originX: 'left',
                originY: 'top'
            });
        }
        if (key === 'meta') {
            const baseFont = Number(obj.fontSize) || FEEDBACK_DESIGNER_DEFAULTS.meta.fontSize;
            const scaledFont = Math.max(10, Math.min(56, Math.round(baseFont * (obj.scaleY || 1))));
            if (fields.metaX) fields.metaX.value = left;
            if (fields.metaY) fields.metaY.value = top;
            if (fields.metaFontSize) fields.metaFontSize.value = scaledFont;
            obj.set({ fontSize: scaledFont, scaleX: 1, scaleY: 1 });
        }
        if (key === 'stars') {
            if (fields.starsX) fields.starsX.value = left;
            if (fields.starsY) fields.starsY.value = top;
            const currentSize = Number(fields.starsSize?.value || FEEDBACK_DESIGNER_DEFAULTS.stars.size);
            const currentGap = Number(fields.starsGap?.value || FEEDBACK_DESIGNER_DEFAULTS.stars.gap);
            const scale = Math.max(0.1, Number(obj.scaleX || obj.scaleY || 1));
            const nextSize = Math.max(10, Math.min(120, Math.round(currentSize * scale)));
            const nextGap = Math.max(0, Math.min(80, Math.round(currentGap * scale)));

            if (fields.starsSize) fields.starsSize.value = nextSize;
            if (fields.starsGap) fields.starsGap.value = nextGap;

            obj.scaleX = 1;
            obj.scaleY = 1;

            drawFeedbackDesignerCanvas(readFeedbackDesignerFromForm());
            return;
        }

        canvas.renderAll();
        handleTicketSettingsChange();
    });

    canvas.renderAll();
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
    setTicketSelectorFieldValue('feedback_channel_id', settings?.feedback_channel_id || '');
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
    if (elements.feedback_enabled) {
        elements.feedback_enabled.checked = settings?.feedback_enabled !== false;
    }
    applyFeedbackDesignerToForm(settings?.feedback_settings || FEEDBACK_DESIGNER_DEFAULTS);
    syncTicketSettingsBaseline();
}

function renderMenuCollections() {
    const collections = state.menuCollections || [];
    renderSavedTicketPanels('menu');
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
    menuList.innerHTML = collections.map((collection, index) => {
        const collectionId = String(collection.id);
        const isActive = String(state.selectedCollectionId) === collectionId;
        const helperCopy = collection.placeholder || 'Members select a ticket topic.';
        const ticketSystemLabel = formatTicketSystemLabel(collection.ticket_system);
        const optionCount = collection.options?.length || 0;
        return `
        <article class="menu-collection-card ${isActive ? 'active' : ''}" data-menu-id="${collectionId}" tabindex="0">
            <div class="menu-collection-card__accent"></div>
            <div class="menu-collection-card__body">
                <div class="menu-collection-card__header">
                    ${buildCollectionEmojiBadge(collection.emoji)}
                    <div>
                        <div class="menu-collection-card__title">${escapeHtml(collection.name || 'Untitled collection')}</div>
                        <p class="menu-collection-card__meta">${escapeHtml(helperCopy)}</p>
                    </div>
                </div>
                <footer class="menu-collection-card__footer">
                    <span class="menu-collection-card__pill">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
                        ${optionCount} option${optionCount !== 1 ? 's' : ''}
                    </span>
                    <span class="menu-collection-card__pill menu-collection-card__pill--subtle">${escapeHtml(ticketSystemLabel)}</span>
                </footer>
            </div>
            <div class="menu-collection-card__actions">
                <button type="button" class="menu-card-action menu-card-action--edit" data-action="edit-collection" data-menu-id="${collectionId}" title="Edit collection">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    Edit
                </button>
                <button type="button" class="menu-card-action menu-card-action--delete" data-action="delete-collection" data-menu-id="${collectionId}" title="Delete collection">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    Delete
                </button>
            </div>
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
    renderSavedTicketPanels('button');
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
            <div class="menu-collection-card__accent"></div>
            <div class="menu-collection-card__body">
                <div class="menu-collection-card__header">
                    ${buildCollectionEmojiBadge(collection.emoji)}
                    <div>
                        <div class="menu-collection-card__title">${escapeHtml(collection.name || 'Untitled panel')}</div>
                        <p class="menu-collection-card__meta">${escapeHtml(`${collection.options?.length || 0} buttons`)}</p>
                    </div>
                </div>
                <footer class="menu-collection-card__footer">
                    <span class="menu-collection-card__pill">${escapeHtml(systemLabel)}</span>
                    <span class="menu-collection-card__pill menu-collection-card__pill--subtle">${escapeHtml(formLabel)}</span>
                </footer>
            </div>
            <div class="menu-collection-card__actions">
                <button type="button" class="menu-card-action menu-card-action--edit" data-action="edit-button-collection" data-button-id="${collectionId}" title="Edit collection">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    Edit
                </button>
                <button type="button" class="menu-card-action menu-card-action--delete" data-action="delete-button-collection" data-button-id="${collectionId}" title="Delete collection">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    Delete
                </button>
            </div>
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

function createTicketCollectionForm(value = null) {
    const source = value && typeof value === 'object' ? value : {};
    return {
        title: String(source.title || 'Ticket details').slice(0, 45) || 'Ticket details',
        questions: Array.isArray(source.questions) ? source.questions.slice(0, 5).map((question, index) => ({
            label: String(question?.label || `Question ${index + 1}`).slice(0, 45),
            description: String(question?.description || '').slice(0, 100),
            type: ['short', 'paragraph', 'dropdown', 'multi'].includes(question?.type) ? question.type : 'short',
            required: question?.required !== false,
            options: Array.isArray(question?.options) ? question.options.slice(0, 25).map((option) => {
                const label = String(option?.label || option?.value || '').slice(0, 100);
                return { label, value: label };
            }).filter((option) => option.label) : [],
            minValues: Math.max(0, Math.min(25, Number(question?.minValues) || 1)),
            maxValues: Math.max(1, Math.min(25, Number(question?.maxValues) || 1))
        })) : []
    };
}

function getTicketCollectionFormDraft(mode) {
    if (!ticketCollectionFormDrafts[mode]) ticketCollectionFormDrafts[mode] = createTicketCollectionForm();
    return ticketCollectionFormDrafts[mode];
}

function markTicketCollectionFormDirty(mode) {
    if (mode === 'menu') handleMenuFormChange();
    else handleButtonFormChange();
}

function syncTicketCollectionFormToggle(mode) {
    const form = mode === 'menu' ? menuForm : buttonForm;
    const system = mode === 'menu' ? menuFormSystem : buttonFormSystem;
    const status = mode === 'menu' ? menuFormToggleStatus : buttonFormToggleStatus;
    if (!form || !system) return;
    const enabled = Boolean(form.elements.form_system?.checked);
    system.hidden = false;
    system.classList.toggle('is-enabled', enabled);
    if (status) {
        status.textContent = enabled ? 'Enabled' : 'Disabled';
        status.classList.toggle('is-enabled', enabled);
    }
    renderTicketCollectionFormBuilder(mode);
}

function renderTicketCollectionFormBuilder(mode) {
    const system = mode === 'menu' ? menuFormSystem : buttonFormSystem;
    const form = mode === 'menu' ? menuForm : buttonForm;
    const host = system?.querySelector('[data-ticket-form-builder]');
    if (!host || !form) return;
    const enabled = Boolean(form.elements.form_system?.checked);
    const draft = getTicketCollectionFormDraft(mode);
    if (!enabled) {
        host.innerHTML = '<p class="ticket-form-system__empty">Enable the form to configure the questions members answer before their ticket opens.</p>';
        return;
    }
    const questions = draft.questions || [];
    host.innerHTML = `
        <div class="ticket-form-system__intro">
            <label class="ticket-form-system__title">Form title<input type="text" data-ticket-form-title="${mode}" maxlength="45" value="${escapeHtml(draft.title)}" placeholder="Ticket details"></label>
            <span>${questions.length}/5 questions</span>
        </div>
        <div class="ticket-form-system__questions">
            ${questions.map((question, index) => `<article class="ticket-form-question-card">
                <div class="ticket-form-question-card__number">${String(index + 1).padStart(2, '0')}</div>
                <div class="ticket-form-question-card__copy"><strong>${escapeHtml(question.label || `Question ${index + 1}`)}</strong><small>${escapeHtml(question.type || 'short')} · ${question.required !== false ? 'Required' : 'Optional'}${['dropdown', 'multi'].includes(question.type) ? ` · ${question.options?.length || 0} options` : ''}</small></div>
                <button type="button" class="command-button ghost" data-ticket-form-action="edit-question" data-ticket-form-mode="${mode}" data-ticket-form-question-index="${index}">Edit</button>
                <button type="button" class="command-button ghost ticket-form-question-card__remove" data-ticket-form-action="remove-question" data-ticket-form-mode="${mode}" data-ticket-form-question-index="${index}">Remove</button>
            </article>`).join('') || '<div class="ticket-form-system__empty">No questions yet. Add the first question to turn this into a custom ticket flow.</div>'}
        </div>
        <button type="button" class="command-button primary" data-ticket-form-action="add-question" data-ticket-form-mode="${mode}" ${questions.length >= 5 ? 'disabled' : ''}>＋ Add question</button>`;
}

function closeTicketCollectionFormPopup() {
    ticketCollectionFormPopup?.remove();
    ticketCollectionFormPopup = null;
}

function ticketCollectionQuestionModalMarkup(question, index) {
    const options = question.options || [];
    const answerTypes = [
        ['short', 'Short text', 'One-line response', 'T'],
        ['paragraph', 'Paragraph', 'Long response', '¶'],
        ['dropdown', 'Dropdown', 'Choose one option', '⌄'],
        ['multi', 'Multi-select', 'Choose several options', '☷']
    ];
    const answerTypeMarkup = answerTypes.map(([value, label, hint, icon]) => `<button type="button" class="ticket-question-type ${question.type === value ? 'is-selected' : ''}" data-ticket-popup-type="${value}" aria-pressed="${question.type === value}"><i aria-hidden="true">${icon}</i><span><b>${label}</b><small>${hint}</small></span></button>`).join('');
    return `<div class="application-modal-backdrop"><div class="application-modal ticket-form-question-modal" role="dialog" aria-modal="true"><header><div><span class="application-eyebrow">TICKET QUESTION ${String(index + 1).padStart(2, '0')}</span><h3>Edit question</h3><p>Members answer this before their ticket is created.</p></div><button type="button" class="application-modal-close" data-ticket-popup-action="cancel">×</button></header><div class="application-modal__body"><label>Question name<input data-ticket-popup-field="label" maxlength="45" value="${escapeHtml(question.label || '')}" placeholder="Question title"></label><label>Helper text <input data-ticket-popup-field="description" maxlength="100" value="${escapeHtml(question.description || '')}" placeholder="Optional guidance for the member"></label><div class="ticket-question-type-picker"><div class="ticket-question-type-picker__heading"><b>Answer type</b><small>Choose how Discord collects this answer.</small></div><div class="ticket-question-type-picker__grid">${answerTypeMarkup}</div></div><label class="application-modal-check ticket-question-required"><input type="checkbox" data-ticket-popup-field="required" ${question.required !== false ? 'checked' : ''}><span>Require an answer</span></label><div class="ticket-question-options" data-ticket-popup-options ${['dropdown', 'multi'].includes(question.type) ? '' : 'hidden'}><div class="ticket-question-options__heading"><div><b>Choice options</b><small>Each label is saved as the submitted answer.</small></div><span>${options.length}/25</span><button type="button" class="command-button ghost" data-ticket-popup-action="add-option">＋ Add option</button></div><div class="ticket-question-options__list">${options.map((option, optionIndex) => `<div class="application-option-row"><span class="application-option-index">${optionIndex + 1}</span><input data-ticket-popup-option="label" data-ticket-popup-option-index="${optionIndex}" value="${escapeHtml(option.label || '')}" placeholder="Option label"><button type="button" class="command-button ghost" data-ticket-popup-action="remove-option" data-ticket-popup-option-index="${optionIndex}" aria-label="Remove option">×</button></div>`).join('') || '<div class="application-empty-options">Add the first option.</div>'}</div></div><div class="application-modal-minmax" data-ticket-popup-multi ${question.type === 'multi' ? '' : 'hidden'}><label>Minimum<input type="number" min="0" max="25" data-ticket-popup-field="minValues" value="${question.minValues ?? 1}"></label><label>Maximum<input type="number" min="1" max="25" data-ticket-popup-field="maxValues" value="${question.maxValues ?? 1}"></label></div></div><footer><button type="button" class="command-button" data-ticket-popup-action="cancel">Cancel</button><button type="button" class="command-button primary" data-ticket-popup-action="save">Save question</button></footer></div></div>`;
}

function openTicketCollectionQuestionModal(mode, index) {
    const form = getTicketCollectionFormDraft(mode);
    const question = form.questions?.[index];
    if (!question) return;
    const draft = JSON.parse(JSON.stringify(question));
    ticketCollectionFormPopup = document.createElement('div');
    ticketCollectionFormPopup.innerHTML = ticketCollectionQuestionModalMarkup(draft, index);
    document.body.appendChild(ticketCollectionFormPopup);
    const redraw = () => { ticketCollectionFormPopup.innerHTML = ticketCollectionQuestionModalMarkup(draft, index); };
    ticketCollectionFormPopup.addEventListener('click', (event) => {
        const typeButton = event.target.closest('[data-ticket-popup-type]');
        if (typeButton) {
            draft.type = typeButton.dataset.ticketPopupType;
            draft.options ||= [];
            redraw();
            return;
        }
        const action = event.target.closest('[data-ticket-popup-action]')?.dataset.ticketPopupAction;
        if (action === 'cancel' || event.target === ticketCollectionFormPopup.firstElementChild) return closeTicketCollectionFormPopup();
        if (action === 'add-option' && draft.options.length < 25) { draft.options.push({ label: `Option ${draft.options.length + 1}`, value: `Option ${draft.options.length + 1}` }); redraw(); }
        if (action === 'remove-option') { draft.options.splice(Number(event.target.closest('[data-ticket-popup-action]').dataset.ticketPopupOptionIndex), 1); redraw(); }
        if (action === 'save') {
            draft.label = String(draft.label || `Question ${index + 1}`).trim().slice(0, 45);
            draft.options = (draft.options || []).map((option) => ({ label: String(option.label || '').trim().slice(0, 100), value: String(option.label || '').trim().slice(0, 100) })).filter((option) => option.label);
            draft.maxValues = Math.max(1, Math.min(draft.options.length || 1, Number(draft.maxValues) || 1));
            draft.minValues = Math.max(0, Math.min(draft.maxValues, Number(draft.minValues) || 1));
            form.questions[index] = draft;
            closeTicketCollectionFormPopup();
            renderTicketCollectionFormBuilder(mode);
            markTicketCollectionFormDirty(mode);
        }
    });
    ticketCollectionFormPopup.addEventListener('input', (event) => {
        const target = event.target;
        if (target.dataset.ticketPopupField) draft[target.dataset.ticketPopupField] = target.type === 'checkbox' ? target.checked : target.type === 'number' ? Number(target.value) : target.value;
        if (target.dataset.ticketPopupOption) {
            const option = draft.options[Number(target.dataset.ticketPopupOptionIndex)];
            if (option) { option.label = target.value; option.value = target.value; }
        }
    });
    ticketCollectionFormPopup.addEventListener('change', (event) => {
        if (event.target.dataset.ticketPopupField === 'type') { draft.type = event.target.value; draft.options ||= []; redraw(); }
    });
}

function handleTicketCollectionFormAction(event) {
    const button = event.target.closest('[data-ticket-form-action]');
    if (!button) return;
    const mode = button.dataset.ticketFormMode;
    const form = getTicketCollectionFormDraft(mode);
    const index = Number(button.dataset.ticketFormQuestionIndex);
    if (button.dataset.ticketFormAction === 'add-question' && form.questions.length < 5) {
        form.questions.push({ label: `Question ${form.questions.length + 1}`, description: '', type: 'short', required: true, options: [], minValues: 1, maxValues: 1 });
        renderTicketCollectionFormBuilder(mode);
        markTicketCollectionFormDirty(mode);
    }
    if (button.dataset.ticketFormAction === 'edit-question') openTicketCollectionQuestionModal(mode, index);
    if (button.dataset.ticketFormAction === 'remove-question' && Number.isInteger(index)) {
        form.questions.splice(index, 1);
        renderTicketCollectionFormBuilder(mode);
        markTicketCollectionFormDirty(mode);
    }
}

function syncButtonFormToggleStatus() {
    syncTicketCollectionFormToggle('button');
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
        if (elements.reopen_cooldown_minutes) elements.reopen_cooldown_minutes.value = '0';
        setTicketSelectorFieldValue('ticket_system', [], 'button-collection');
        setTicketSelectorFieldValue('manager_roles_id', [], 'button-collection');
        renderButtonOptions([]);
        renderButtonPreview(null);
        renderButtonPreviewCollectionDropdown();
        if (elements.form_system) elements.form_system.checked = false;
        ticketCollectionFormDrafts.button = createTicketCollectionForm();
        syncButtonFormToggleStatus();
        buttonDeleteButton?.setAttribute('disabled', 'disabled');
        if (buttonEditorTitle) buttonEditorTitle.textContent = 'Create button collection';
        if (buttonEditorSubtitle) buttonEditorSubtitle.textContent = 'Define the buttons and their destinations.';
        syncButtonFormBaseline();
        return;
    }
    if (elements.collection_id) elements.collection_id.value = collection.id || '';
    if (elements.name) elements.name.value = collection.name || '';
    if (elements.reopen_cooldown_minutes) elements.reopen_cooldown_minutes.value = String(Number(collection.reopen_cooldown_minutes) || 0);
    if (elements.ticket_system) {
        elements.ticket_system.value = collection.ticket_system || '';
    }
    if (elements.form_system) {
        elements.form_system.checked = Boolean(collection.form_system);
    }
    ticketCollectionFormDrafts.button = createTicketCollectionForm(collection.ticket_form);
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
        const resolvedEmoji = resolveEmojiFromValue(option.emoji);
        const summaryEmoji = resolvedEmoji?.url
            ? `<img src="${escapeHtml(resolvedEmoji.url)}" alt="${escapeHtml(resolvedEmoji.name || 'emoji')}" loading="lazy">`
            : (resolvedEmoji?.name || '🔘');
        const summaryLabel = option.label || 'Untitled button';
        const summaryDesc = option.description || 'No description';
        return `
        <div class="menu-option-row" data-button-option-id="${escapeHtml(option.id || '')}" data-option-count="${ticketsOpened}" data-option-index="${index}">
            <input type="hidden" data-field="internalImage" value="${escapeHtml(option.internalImage || '')}">
            <div class="menu-option-summary" data-action="toggle-button-option">
                <div class="menu-option-summary__index">${index + 1}</div>
                <div class="menu-option-summary__emoji">${summaryEmoji}</div>
                <div class="menu-option-summary__info">
                    <div class="menu-option-summary__label">${escapeHtml(summaryLabel)}</div>
                    <div class="menu-option-summary__desc">${escapeHtml(summaryDesc)}</div>
                </div>
                <span class="menu-option-summary__style-badge" data-style-badge="${escapeHtml(styleValue)}">${escapeHtml(styleValue)}</span>
                <div class="menu-option-summary__actions">
                    <button type="button" class="menu-card-action menu-card-action--delete" data-action="remove-button-option" title="Delete button">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
                <div class="menu-option-summary__chevron" data-action="expand-button-option">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                </div>
            </div>
            <div class="menu-option-detail"><div class="menu-option-detail__inner">
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Basic info
                    </div>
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
                    <div class="menu-option-meta-grid" style="margin-top:0.7rem">
                        <label>
                            <span>Button style</span>
                            <select data-field="style">${styleOptions}</select>
                        </label>
                        <label>
                            <span>Emoji</span>
                            ${buildMenuEmojiPickerMarkup(emojiValue)}
                        </label>
                    </div>
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                        Access &amp; routing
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
                    <label class="form-field" style="margin-top:0.6rem">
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
                    <label class="form-field" style="margin-top:0.6rem">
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
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                        Display
                    </div>
                    ${renderTicketDisplayControls(option)}
                    <label class="form-field" style="margin-top:0.6rem">
                        <span>Inferior content</span>
                        <textarea rows="2" data-field="inferiorContent">${escapeHtml(option.inferiorContent || '')}</textarea>
                    </label>
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
                        Naming templates
                    </div>
                    <div class="menu-option-grid">
                        <label class="form-field">
                            <span>Ticket name</span>
                            <small class="field-hint">Supports {reason}, {user}, {count}.</small>
                            <input type="text" data-field="ticket_name" value="${escapeHtml(option.ticket_name || '')}" placeholder="tc-{count}-{user}">
                        </label>
                        <label class="form-field">
                            <span>Claim name</span>
                            <small class="field-hint">Supports {reason}, {user}, {count}, {admin}, {server}.</small>
                            <input type="text" data-field="claim_ticket_name" value="${escapeHtml(option.claim_ticket_name || '')}" placeholder="claim-{count}-{admin}">
                        </label>
                    </div>
                    <label class="form-field" style="margin-top:0.6rem">
                        <span>Close name</span>
                        <small class="field-hint">Uses same aliases; falls back to ticket template.</small>
                        <input type="text" data-field="close_ticket_name" value="${escapeHtml(option.close_ticket_name || '')}" placeholder="closed-{count}-{admin}">
                    </label>
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                        Preferences
                    </div>
                    ${buildOptionToggleRow(option)}
                </div>
            </div></div>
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
        reopen_cooldown_minutes: Number(elements.reopen_cooldown_minutes?.value) || 0,
        form_system: Boolean(elements.form_system?.checked),
        ticket_form: getTicketCollectionFormDraft('button'),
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
        reopen_cooldown_minutes: Number(elements.reopen_cooldown_minutes?.value) || 0,
        form_system: Boolean(elements.form_system?.checked),
        ticket_form: getTicketCollectionFormDraft('menu'),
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
    const feedbackSettings = readFeedbackDesignerFromForm();
    const payload = {
        accept_channel_id: formData.get('accept_channel_id') || '',
        save_category_id: formData.get('save_category_id') || '',
        create_category_id: formData.get('create_category_id') || '',
        log_channel_id: formData.get('log_channel_id') || '',
        feedback_channel_id: formData.get('feedback_channel_id') || '',
        support_id: normalizeList(formData.get('support_id')),
        manager_roles_id: normalizeList(formData.get('manager_roles_id')),
        manager_users_id: normalizeList(formData.get('manager_users_id')),
        supperior_content: formData.get('supperior_content') || '',
        inferior_content: formData.get('inferior_content') || '',
        ticket_system: formData.get('ticket_system') || '',
        ticket_name: formData.get('ticket_name') || '',
        form_system: ticketSettingsForm.elements.form_system?.checked || false,
        feedback_enabled: ticketSettingsForm.elements.feedback_enabled?.checked !== false,
        feedback_settings: feedbackSettings
    };
    return JSON.stringify(payload);
}

function isFeedbackDesignerField(target) {
    if (!target) return false;
    const name = target.getAttribute?.('name') || '';
    return name.startsWith('feedback_');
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
    if (Object.prototype.hasOwnProperty.call(payload, 'searchStats')) {
        state.table.searchStats = payload.searchStats;
    }
    if (payload.tickets) {
        state.table.tickets = tickets;
        state.table.page = Number(pagination.page) || state.table.page || 1;
        state.table.pages = Number(pagination.pages) || state.table.pages || 1;
        state.table.total = Number(pagination.total) || state.table.total || tickets.length;
    }

    renderTicketSearchInsight(state.table.searchStats);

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
    const currentGuildId = normalizeGuildId(state.guildId || guildId);
    if (!currentGuildId || !ticketTableElements.body) return;
    guildId = currentGuildId;
    state.guildId = currentGuildId;
    const requestToken = ++ticketTableRequestToken;
    if (options.showSkeleton !== false) {
        setTicketTableMessage('Loading tickets...');
    }
    try {
        const params = buildTicketTableQuery({ includePage: true });
        params.set('limit', state.table.limit);
        const fetchOptions = {
            ...(options.loaderMessage ? { loaderMessage: options.loaderMessage } : {}),
            ...(options.skipLoader ? { skipLoader: true } : {})
        };
        const response = await fetchJSON(`/api/guild/${currentGuildId}/tickets/list?${params.toString()}`, fetchOptions);

        if (requestToken !== ticketTableRequestToken) {
            return;
        }

        const responseTickets = Array.isArray(response?.tickets) ? response.tickets : [];
        const guildScopedTickets = responseTickets.filter((ticket) => {
            const ticketGuildId = normalizeGuildId(ticket?.guild?.id || ticket?.guildId || ticket?.guild_id);
            return ticketGuildId === currentGuildId;
        });

        const pagination = response?.pagination || {};
        renderTicketTable({
            ...response,
            tickets: guildScopedTickets,
            pagination: {
                ...pagination,
                total: Number(pagination.total) || guildScopedTickets.length
            }
        });
    } catch (error) {
        if (requestToken !== ticketTableRequestToken) {
            return;
        }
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
        menuForm.elements.reopen_cooldown_minutes.value = '0';
        if (menuForm.elements.emoji) {
            menuForm.elements.emoji.value = '';
        }
        setTicketSelectorFieldValue('ticket_system', '', 'collection');
        setTicketSelectorFieldValue('collection_manager_roles_id', [], 'collection');
        setMenuCollectionEmojiValue('');
        if (menuForm.elements.form_system) menuForm.elements.form_system.checked = false;
        ticketCollectionFormDrafts.menu = createTicketCollectionForm();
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
        syncTicketCollectionFormToggle('menu');
        syncMenuFormBaseline();
        return;
    }
    const elements = menuForm.elements;
    elements.collection_id.value = collection.id || '';
    elements.name.value = collection.name || '';
    elements.placeholder.value = collection.placeholder || 'Select a ticket topic';
    elements.min_values.value = collection.min_values || 1;
    elements.max_values.value = collection.max_values || 1;
    elements.reopen_cooldown_minutes.value = String(Number(collection.reopen_cooldown_minutes) || 0);
    if (elements.form_system) elements.form_system.checked = Boolean(collection.form_system);
    ticketCollectionFormDrafts.menu = createTicketCollectionForm(collection.ticket_form);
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
    syncTicketCollectionFormToggle('menu');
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
    closeAllTicketSelectors(controller);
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
        case 'dm-collections':
            return buildDmCollectionSelectorMarkup();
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
        if (controller.mode === 'single' && target.checked) {
            closeTicketSelector(controller);
        }
    }
}

function buildDmCollectionSelectorMarkup() {
    const collections = Array.isArray(state.dmCollections) ? state.dmCollections : [];
    if (!collections.length) {
        return '<div class="command-hint">No DM collections available.</div>';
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

function getSavedTicketPanels(mode) {
    const settings = state.overview?.settings || {};
    const records = mode === 'button' ? settings.button_messages : settings.menu_messages;
    return Array.isArray(records) ? records.filter((record) => record?.messageId && record?.channelId) : [];
}

function getSavedPanelCollectionLabel(mode, record) {
    const ids = Array.isArray(record?.collectionIds) ? record.collectionIds.map(String) : [];
    const source = mode === 'button' ? (state.buttonCollections || []) : (state.menuCollections || []);
    const names = ids.map((id) => source.find((collection) => String(collection.id) === id)?.name || 'Deleted collection');
    return names.length ? names.join(', ') : 'No collection selected';
}

function getSavedPanelChannelLabel(channelId) {
    const channel = (state.resources.channels || []).find((entry) => String(entry.id) === String(channelId));
    return channel?.name ? `#${channel.name}` : `Channel ${channelId}`;
}

function renderSavedTicketPanels(mode) {
    const host = mode === 'button' ? buttonSavedPanelsList : menuSavedPanelsList;
    if (!host) return;
    const records = getSavedTicketPanels(mode);
    if (!records.length) {
        host.innerHTML = '<p class="command-hint">No published panels saved yet. Send a panel once and it will appear here for future edits.</p>';
        return;
    }
    host.innerHTML = records.map((record) => {
        const collectionLabel = getSavedPanelCollectionLabel(mode, record);
        const typeLabel = record.displayType === 'image' ? 'Image' : 'Embed';
        const selectedCollections = Array.isArray(record.collectionIds) ? record.collectionIds.length : 0;
        const panelKind = mode === 'button' ? 'Button panel' : 'Dropdown panel';
        const panelIcon = mode === 'button' ? '▣' : '☷';
        return `
            <article class="menu-collection-card ticket-saved-panel-card">
                <div class="menu-collection-card__accent"></div>
                <div class="menu-collection-card__body">
                    <div class="menu-collection-card__header">
                        <span class="menu-collection-card__emoji ticket-saved-panel-card__emoji" aria-hidden="true"><span>${panelIcon}</span></span>
                        <div>
                            <div class="menu-collection-card__title">${escapeHtml(collectionLabel)}</div>
                            <p class="menu-collection-card__meta">${escapeHtml(getSavedPanelChannelLabel(record.channelId))}</p>
                        </div>
                    </div>
                    <footer class="menu-collection-card__footer">
                        <span class="menu-collection-card__pill">${selectedCollections} collection${selectedCollections !== 1 ? 's' : ''}</span>
                        <span class="menu-collection-card__pill menu-collection-card__pill--subtle">${escapeHtml(typeLabel)} · ${panelKind}</span>
                    </footer>
                </div>
                <div class="menu-collection-card__actions">
                    <button type="button" class="menu-card-action menu-card-action--edit" data-edit-saved-panel="${escapeHtml(String(record.messageId))}" title="Edit published panel">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Edit panel
                    </button>
                </div>
            </article>`;
    }).join('');
}

function renderDmAuditLog() {
    const { dmTableBody, dmStatus } = ticketAuditElements;
    if (!dmTableBody) return;

    const loading = state.dmAuditLogLoading;
    const error = state.dmAuditLogError;
    const records = Array.isArray(state.dmAuditLog) ? state.dmAuditLog : [];
    const collectionNames = new Map((state.dmCollections || []).map((collection) => [String(collection.id), collection.name]));

    if (dmStatus) {
        const prefix = loading ? 'Loading…' : error ? 'Error' : `${state.dmAuditTotal || records.length} actions`;
        dmStatus.textContent = prefix;
        dmStatus.classList.toggle('error', Boolean(error));
    }

    if (loading) {
        dmTableBody.innerHTML = '<tr><td colspan="5"><div class="empty-state">Loading DM ticket actions…</div></td></tr>';
        return;
    }
    if (error) {
        dmTableBody.innerHTML = `<tr><td colspan="5"><div class="empty-state">${escapeHtml(error)}</div></td></tr>`;
        return;
    }
    if (!records.length) {
        dmTableBody.innerHTML = '<tr><td colspan="5"><div class="empty-state">No DM ticket actions recorded yet.</div></td></tr>';
        return;
    }

    dmTableBody.innerHTML = records.map((entry) => `
        <tr>
            <td><span class="badge subtle">${escapeHtml(entry.action || '—')}</span></td>
            <td>${escapeHtml(entry.actor_name || entry.actor_id || 'Unknown staff')}</td>
            <td>${escapeHtml(collectionNames.get(String(entry.collection_id || '')) || entry.collection_id || 'All collections')}</td>
            <td>${escapeHtml(entry.target_id || entry.ticket_id || '—')}</td>
            <td>${escapeHtml(entry.createdAt ? formatDateTime(entry.createdAt) : '—')}</td>
        </tr>
    `).join('');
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

ticketAuditElements.filter?.addEventListener('change', (event) => {
    state.auditLogFilter = event.target.value || 'all';
    state.auditPage = 1;
    loadAuditLog();
});

ticketAuditElements.range?.addEventListener('change', (event) => {
    setAuditRange(event.target.value || 'month');
});

ticketAuditElements.refresh?.addEventListener('click', () => {
    state.auditPage = 1;
    loadAuditLog();
});

ticketAuditElements.dmRefresh?.addEventListener('click', () => {
    loadDmAuditLog();
});

ticketAuditElements.prev?.addEventListener('click', () => {
    if (state.auditPage <= 1 || state.auditLogLoading) return;
    state.auditPage -= 1;
    loadAuditLog();
});

ticketAuditElements.next?.addEventListener('click', () => {
    if (state.auditPage >= state.auditPages || state.auditLogLoading) return;
    state.auditPage += 1;
    loadAuditLog();
});

ticketAuditElements.tableBody?.addEventListener('click', (event) => {
    const viewBtn = event.target.closest('[data-audit-view]');
    if (!viewBtn) return;
    const row = viewBtn.closest('tr[data-audit-id]');
    if (!row) return;
    const eventId = row.getAttribute('data-audit-id');
    openAuditModal(eventId);
});

ticketAuditElements.modalClose?.addEventListener('click', closeAuditModal);
ticketAuditElements.modal?.addEventListener('click', (event) => {
    if (event.target === ticketAuditElements.modal) {
        closeAuditModal();
    }
});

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
    const rawColor = Number.isInteger(Number(embed.color)) && String(embed.color).trim() !== ''
        ? Number(embed.color).toString(16).padStart(6, '0').slice(-6)
        : String(embed.color || '');
    const safeColor = /^#?[0-9A-Fa-f]{6}$/.test(rawColor)
        ? rawColor.startsWith('#') ? rawColor : `#${rawColor}`
        : TICKET_EMBED_COLOR_FALLBACK;

    base.enabled = embed.enabled !== false;
    base.title = typeof embed.title === 'string' ? embed.title : '';
    base.description = typeof embed.description === 'string' ? embed.description : '';
    base.color = safeColor;
    base.footerText = typeof embed.footerText === 'string' ? embed.footerText : (embed.footer?.text || '');
    base.footerIcon = typeof embed.footerIcon === 'string' ? embed.footerIcon : (embed.footer?.icon_url || '');
    base.authorName = typeof embed.authorName === 'string' ? embed.authorName : (embed.author?.name || '');
    base.authorIcon = typeof embed.authorIcon === 'string' ? embed.authorIcon : (embed.author?.icon_url || '');
    base.thumbnail = typeof embed.thumbnail === 'string' ? embed.thumbnail : (embed.thumbnail?.url || '');
    base.image = typeof embed.image === 'string' ? embed.image : (embed.image?.url || '');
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

function renderTicketEmbedAliases() {
    const aliases = [
        ['[user]', 'Mentions the member who opened the ticket.'],
        ['[username]', 'The ticket opener’s Discord username.'],
        ['[servername]', 'The current Discord server name.'],
        ['[guildicon]', 'The current server icon URL.'],
        ['[guildbanner]', 'The current server banner URL.'],
        ['[useravatar]', 'The ticket opener’s avatar URL.'],
        ['[staff]', 'The staff member who claimed or closed a DM ticket.'],
        ['[reason]', 'The close reason for a DM ticket.']
    ];
    return `
        <aside class="ticket-embed-aliases" aria-label="Ticket embed aliases">
            <div class="ticket-embed-aliases__copy">
                <span>Aliases</span>
                <p>Ticket options resolve all aliases when a member opens a ticket. Published panels resolve guild aliases; member aliases use a safe placeholder.</p>
            </div>
            <div class="ticket-embed-aliases__tokens">
                ${aliases.map(([token, description]) => `<span title="${escapeHtml(description)}"><code>${token}</code><small>${escapeHtml(description)}</small></span>`).join('')}
            </div>
        </aside>
    `;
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
                        <input class="embed-input" type="text" inputmode="url" data-ticket-embed-input="${escapeHtml(field)}" value="${escapeHtml(value || '')}" placeholder="https://... or [guildicon]">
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
        const resolvedEmoji = resolveEmojiFromValue(option.emoji);
        const summaryEmoji = resolvedEmoji?.url
            ? `<img src="${escapeHtml(resolvedEmoji.url)}" alt="${escapeHtml(resolvedEmoji.name || 'emoji')}" loading="lazy">`
            : (resolvedEmoji?.name || '📋');
        const summaryLabel = option.label || 'Untitled option';
        const summaryDesc = option.description || 'No description';
        return `
        <div class="menu-option-row" data-option-id="${option.id || ''}" data-option-value="${escapeHtml(option.value || '')}" data-option-index="${index}">
            <input type="hidden" data-field="value" value="${escapeHtml(option.value || '')}">
            <div class="menu-option-summary" data-action="toggle-option">
                <div class="menu-option-summary__index">${index + 1}</div>
                <div class="menu-option-summary__emoji">${summaryEmoji}</div>
                <div class="menu-option-summary__info">
                    <div class="menu-option-summary__label">${escapeHtml(summaryLabel)}</div>
                    <div class="menu-option-summary__desc">${escapeHtml(summaryDesc)}</div>
                </div>
                <div class="menu-option-summary__actions">
                    <button type="button" class="menu-card-action menu-card-action--delete" data-action="remove-option" title="Delete option">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
                <div class="menu-option-summary__chevron" data-action="expand-option">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                </div>
            </div>
            <div class="menu-option-detail"><div class="menu-option-detail__inner">
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Basic info
                    </div>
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
                    <div class="menu-option-meta-grid" style="margin-top:0.7rem">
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
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                        Access &amp; routing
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
                    <label class="form-field" style="margin-top:0.6rem">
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
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                        Display
                    </div>
                    ${renderTicketDisplayControls(option)}
                    <label class="form-field" style="margin-top:0.6rem">
                        <span>Inferior content</span>
                        <textarea rows="2" data-field="inferiorContent">${escapeHtml(option.inferiorContent || '')}</textarea>
                    </label>
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
                        Naming templates
                    </div>
                    <div class="menu-option-grid">
                        <label class="form-field">
                            <span>Ticket name</span>
                            <small class="field-hint">Supports {reason}, {user}, {count}.</small>
                            <input type="text" data-field="ticket_name" value="${escapeHtml(option.ticket_name || '')}" placeholder="tc-{count}-{user}">
                        </label>
                        <label class="form-field">
                            <span>Claim name</span>
                            <small class="field-hint">Supports {reason}, {user}, {count}, {admin}, {server}.</small>
                            <input type="text" data-field="claim_ticket_name" value="${escapeHtml(option.claim_ticket_name || '')}" placeholder="claim-{count}-{admin}">
                        </label>
                    </div>
                    <label class="form-field" style="margin-top:0.6rem">
                        <span>Close name</span>
                        <small class="field-hint">Uses same aliases; falls back to ticket template.</small>
                        <input type="text" data-field="close_ticket_name" value="${escapeHtml(option.close_ticket_name || '')}" placeholder="closed-{count}-{admin}">
                    </label>
                </div>
                <div class="option-section">
                    <div class="option-section__header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                        Preferences
                    </div>
                    ${buildOptionToggleRow(option)}
                </div>
            </div></div>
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
    const deleteBtn = event.target.closest('[data-action="delete-collection"]');
    if (deleteBtn) {
        event.stopPropagation();
        const collectionId = deleteBtn.dataset.menuId;
        if (!collectionId) return;
        state.selectedCollectionId = collectionId;
        menuDeleteButton?.click();
        return;
    }
    const editBtn = event.target.closest('[data-action="edit-collection"]');
    if (editBtn) {
        event.stopPropagation();
        const collectionId = editBtn.dataset.menuId;
        if (!collectionId) return;
        selectMenuCollection(collectionId);
        const editorEl = document.getElementById('ticketMenuEditor');
        if (editorEl) {
            editorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
    }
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

menuSavedPanelsList?.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit-saved-panel]');
    if (!editButton) return;
    const record = getSavedTicketPanels('menu').find((entry) => String(entry.messageId) === String(editButton.dataset.editSavedPanel));
    if (record) openSendModal('menu', record);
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
    const allRows = menuOptionsContainer?.querySelectorAll('.menu-option-row');
    if (allRows?.length) {
        const lastRow = allRows[allRows.length - 1];
        lastRow.classList.add('is-expanded');
        lastRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
});

menuOptionsContainer?.addEventListener('click', (event) => {
    const expandBtn = event.target.closest('[data-action="expand-option"]');
    if (expandBtn) {
        event.stopPropagation();
        const row = expandBtn.closest('.menu-option-row');
        if (!row) return;
        const wasExpanded = row.classList.contains('is-expanded');
        menuOptionsContainer.querySelectorAll('.menu-option-row.is-expanded').forEach((r) => r.classList.remove('is-expanded'));
        if (!wasExpanded) {
            row.classList.add('is-expanded');
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
    }
    const toggleSummary = event.target.closest('[data-action="toggle-option"]');
    if (toggleSummary && !event.target.closest('button')) {
        const row = toggleSummary.closest('.menu-option-row');
        if (!row) return;
        const wasExpanded = row.classList.contains('is-expanded');
        menuOptionsContainer.querySelectorAll('.menu-option-row.is-expanded').forEach((r) => r.classList.remove('is-expanded'));
        if (!wasExpanded) {
            row.classList.add('is-expanded');
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
    }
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
    if (event.target.closest('[data-ticket-form-action]')) {
        handleTicketCollectionFormAction(event);
        return;
    }
    handleMenuEmojiInteractions(event);
});

menuForm?.addEventListener('input', (event) => {
    if (event.target.dataset.ticketFormTitle === 'menu') {
        getTicketCollectionFormDraft('menu').title = event.target.value.slice(0, 45);
    }
    if (event.target.matches('[data-menu-emoji-search]')) {
        const control = event.target.closest('[data-menu-emoji]');
        filterMenuEmojiGrid(control, event.target.value || '');
        return;
    }
    if (event.target.matches('[data-selector-search]')) {
        return;
    }
    const row = event.target.closest('.menu-option-row');
    if (row) {
        const field = event.target.getAttribute('data-field');
        if (field === 'label') {
            const summaryLabel = row.querySelector('.menu-option-summary__label');
            if (summaryLabel) summaryLabel.textContent = event.target.value || 'Untitled option';
        } else if (field === 'description') {
            const summaryDesc = row.querySelector('.menu-option-summary__desc');
            if (summaryDesc) summaryDesc.textContent = event.target.value || 'No description';
        }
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
    const deleteBtn = event.target.closest('[data-action="delete-button-collection"]');
    if (deleteBtn) {
        event.stopPropagation();
        const collectionId = deleteBtn.dataset.buttonId;
        if (!collectionId) return;
        state.selectedButtonCollectionId = collectionId;
        buttonDeleteButton?.click();
        return;
    }
    const editBtn = event.target.closest('[data-action="edit-button-collection"]');
    if (editBtn) {
        event.stopPropagation();
        const collectionId = editBtn.dataset.buttonId;
        if (!collectionId) return;
        selectButtonCollection(collectionId);
        const editorEl = document.getElementById('ticketButtonEditor');
        if (editorEl) {
            editorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
    }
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

buttonSavedPanelsList?.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit-saved-panel]');
    if (!editButton) return;
    const record = getSavedTicketPanels('button').find((entry) => String(entry.messageId) === String(editButton.dataset.editSavedPanel));
    if (record) openSendModal('button', record);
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
    const allRows = buttonOptionsContainer?.querySelectorAll('.menu-option-row');
    if (allRows?.length) {
        const lastRow = allRows[allRows.length - 1];
        lastRow.classList.add('is-expanded');
        lastRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
});

buttonOptionsContainer?.addEventListener('click', (event) => {
    const expandBtn = event.target.closest('[data-action="expand-button-option"]');
    if (expandBtn) {
        event.stopPropagation();
        const row = expandBtn.closest('.menu-option-row');
        if (!row) return;
        const wasExpanded = row.classList.contains('is-expanded');
        buttonOptionsContainer.querySelectorAll('.menu-option-row.is-expanded').forEach((r) => r.classList.remove('is-expanded'));
        if (!wasExpanded) {
            row.classList.add('is-expanded');
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
    }
    const toggleSummary = event.target.closest('[data-action="toggle-button-option"]');
    if (toggleSummary && !event.target.closest('button')) {
        const row = toggleSummary.closest('.menu-option-row');
        if (!row) return;
        const wasExpanded = row.classList.contains('is-expanded');
        buttonOptionsContainer.querySelectorAll('.menu-option-row.is-expanded').forEach((r) => r.classList.remove('is-expanded'));
        if (!wasExpanded) {
            row.classList.add('is-expanded');
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
    }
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
    if (event.target.matches('select[data-field="style"]')) {
        const row = event.target.closest('.menu-option-row');
        const badge = row?.querySelector('.menu-option-summary__style-badge');
        if (badge) {
            badge.textContent = event.target.value;
            badge.dataset.styleBadge = event.target.value;
        }
        handleButtonFormChange();
        return;
    }
    if (event.target.matches('input[data-field="category"], input[data-field="roles"], input[data-field="logchannel"]')) {
        handleButtonFormChange();
    }
});

buttonForm?.addEventListener('click', (event) => {
    if (event.target.closest('[data-ticket-form-action]')) {
        handleTicketCollectionFormAction(event);
        return;
    }
    if (handleMenuEmojiInteractions(event, handleButtonFormChange)) {
        return;
    }
});

buttonForm?.addEventListener('input', (event) => {
    if (event.target.dataset.ticketFormTitle === 'button') {
        getTicketCollectionFormDraft('button').title = event.target.value.slice(0, 45);
    }
    if (event.target.matches('[data-menu-emoji-search]') || event.target.matches('[data-selector-search]')) {
        return;
    }
    const row = event.target.closest('.menu-option-row');
    if (row) {
        const field = event.target.getAttribute('data-field');
        if (field === 'label') {
            const summaryLabel = row.querySelector('.menu-option-summary__label');
            if (summaryLabel) summaryLabel.textContent = event.target.value || 'Untitled button';
        } else if (field === 'description') {
            const summaryDesc = row.querySelector('.menu-option-summary__desc');
            if (summaryDesc) summaryDesc.textContent = event.target.value || 'No description';
        }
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
        reopen_cooldown_minutes: Number(elements.reopen_cooldown_minutes?.value) || 0,
        form_system: Boolean(elements.form_system?.checked),
        ticket_form: getTicketCollectionFormDraft('button'),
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
    const collection = state.buttonCollections?.find(c => String(c.id) === String(state.selectedButtonCollectionId));
    const collectionName = collection?.name || 'this collection';
    const confirmed = await showConfirmDialog({
        title: 'Delete collection?',
        message: `"${collectionName}" and all its buttons will be permanently deleted. This action cannot be undone.`,
        confirmLabel: 'Yes, delete',
        confirmStyle: 'danger'
    });
    if (!confirmed) return;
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
        reopen_cooldown_minutes: Number(elements.reopen_cooldown_minutes?.value) || 0,
        form_system: Boolean(elements.form_system?.checked),
        ticket_form: getTicketCollectionFormDraft('menu'),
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
    if (event.target.name === 'form_system') {
        syncTicketCollectionFormToggle('menu');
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
    if (isFeedbackDesignerField(event.target)) {
        drawFeedbackDesignerCanvas(readFeedbackDesignerFromForm());
    }
    handleTicketSettingsChange();
});

ticketSettingsForm?.addEventListener('change', (event) => {
    if (event.target.matches('[data-selector-search]')) return;
    if (isFeedbackDesignerField(event.target)) {
        drawFeedbackDesignerCanvas(readFeedbackDesignerFromForm());
    }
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

feedbackUploadTriggerButtons.forEach((button) => {
    button.addEventListener('click', () => {
        const path = button.dataset.feedbackUploadTrigger;
        const input = document.querySelector(`[data-feedback-file-input="${path}"]`);
        input?.click();
    });
});

feedbackClearImageButtons.forEach((button) => {
    button.addEventListener('click', () => {
        const path = button.dataset.feedbackClearImage;
        const hiddenInput = document.querySelector(`[data-feedback-image-input="${path}"]`);
        if (!hiddenInput) return;
        hiddenInput.value = '';
        setFeedbackImageStatus(path, null);
        drawFeedbackDesignerCanvas(readFeedbackDesignerFromForm());
        handleTicketSettingsChange();
    });
});

feedbackFileInputs.forEach((input) => {
    input.addEventListener('change', async () => {
        const path = input.dataset.feedbackFileInput;
        const file = input.files?.[0];
        input.value = '';
        if (!path || !file) return;

        if (file.size > TICKET_EMBED_MEDIA_MAX_SIZE) {
            setFeedbackImageStatus(path, 'File is too large (max 8 MB).', 'message');
            return;
        }

        if (file.type && TICKET_EMBED_MEDIA_ALLOWED_TYPES.length && !TICKET_EMBED_MEDIA_ALLOWED_TYPES.includes(file.type)) {
            setFeedbackImageStatus(path, 'Unsupported file type.', 'message');
            return;
        }

        const uploadedDimensions = await getImageDimensionsFromFile(file).catch(() => null);

        setFeedbackImageStatus(path, 'Uploading...', 'message');
        try {
            const url = await uploadTicketEmbedMedia(file);
            const hiddenInput = document.querySelector(`[data-feedback-image-input="${path}"]`);
            if (hiddenInput) {
                hiddenInput.value = url;
            }

            const fields = getFeedbackDesignerFieldElements();
            if (uploadedDimensions && fields) {
                if (path === 'backgroundImage') {
                    if (fields.canvasWidth) {
                        fields.canvasWidth.value = uploadedDimensions.width;
                    }
                    if (fields.canvasHeight) {
                        fields.canvasHeight.value = uploadedDimensions.height;
                    }
                }

                if ((path === 'emptyStarImage' || path === 'fullStarImage') && fields.starsSize) {
                    const suggestedStarSize = Math.max(10, Math.min(120, Math.round(Math.min(uploadedDimensions.width, uploadedDimensions.height))));
                    fields.starsSize.value = suggestedStarSize;
                }
            }

            setFeedbackImageStatus(path, url);
            drawFeedbackDesignerCanvas(readFeedbackDesignerFromForm());
            handleTicketSettingsChange();
        } catch (error) {
            console.error('[ticket-dashboard] Failed feedback image upload', error);
            setFeedbackImageStatus(path, error?.message || 'Upload failed.', 'message');
        }
    });
});

window.addEventListener('resize', () => {
    if (!feedbackFabricCanvas || !feedbackDesignerState?.canvas) return;
    applyFeedbackCanvasResponsiveSize(
        feedbackFabricCanvas,
        feedbackDesignerState.canvas.width,
        feedbackDesignerState.canvas.height
    );
    feedbackFabricCanvas.renderAll();
});

menuDeleteButton?.addEventListener('click', async () => {
    if (!guildId || !state.selectedCollectionId) return;
    if (!requireTicketEditPermission('delete menu collections')) {
        return;
    }
    const collection = state.menuCollections?.find(c => String(c.id) === String(state.selectedCollectionId));
    const collectionName = collection?.name || 'this collection';
    const confirmed = await showConfirmDialog({
        title: 'Delete collection?',
        message: `"${collectionName}" and all its options will be permanently deleted. This action cannot be undone.`,
        confirmLabel: 'Yes, delete',
        confirmStyle: 'danger'
    });
    if (!confirmed) return;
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
        feedback_channel_id: formData.get('feedback_channel_id') || '',
        support_id: parseIdList(formData.get('support_id')),
        manager_roles_id: parseIdList(formData.get('manager_roles_id')),
        manager_users_id: parseIdList(formData.get('manager_users_id')),
        supperior_content: formData.get('supperior_content') || '',
        inferior_content: formData.get('inferior_content') || '',
        ticket_system: formData.get('ticket_system') || '',
        form_system: Boolean(ticketSettingsForm.elements.form_system?.checked),
        feedback_enabled: Boolean(ticketSettingsForm.elements.feedback_enabled?.checked),
        feedback_settings: readFeedbackDesignerFromForm()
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

async function loadAnalytics(options = {}) {
    if (!guildId) return;
    const params = new URLSearchParams({ range: state.range || 'month' });
    if (state.range === 'custom' && state.analyticsCustomRange) {
        if (state.analyticsCustomRange.start) params.set('start', state.analyticsCustomRange.start);
        if (state.analyticsCustomRange.end) params.set('end', state.analyticsCustomRange.end);
    }
    const analyticsRes = await fetchJSON(`/api/guild/${guildId}/tickets/analytics?${params.toString()}`, {
        loaderMessage: 'Loading analytics...',
        skipLoader: Boolean(options.skipLoader)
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

function dmChannelLabel(channelId) {
    const channel = (state.resources.channels || []).find((entry) => String(entry.id) === String(channelId));
    return channel?.name ? `#${channel.name}` : (channelId ? `Channel ${channelId}` : 'No channel');
}

function renderDmCollections() {
    if (!dmCollectionList) return;
    if (!state.dmCollections.length) {
        dmCollectionList.innerHTML = '<div class="empty-state">No DM collections yet. Create a department for private support.</div>';
        return;
    }
    dmCollectionList.innerHTML = state.dmCollections.map((item) => `
        <article class="menu-collection-card${String(item.id) === String(state.selectedDmCollectionId) ? ' active' : ''}" data-dm-collection-id="${escapeHtml(item.id)}" tabindex="0">
            <div class="menu-collection-card__accent"></div>
            <div class="menu-collection-card__body">
                <div class="menu-collection-card__header">
                    ${renderDmCollectionEmoji(item)}
                    <div><div class="menu-collection-card__title">${escapeHtml(item.name)}</div><p class="menu-collection-card__meta">${escapeHtml(item.description || 'Private support collection')}</p></div>
                </div>
                <footer class="menu-collection-card__footer">
                    <span class="menu-collection-card__pill">${item.enabled ? 'Enabled' : 'Disabled'}</span>
                    <span class="menu-collection-card__pill menu-collection-card__pill--subtle">${item.support_role_ids?.length || 0} support · ${item.manager_role_ids?.length || 0} managers · ${Number(item.active_ticket_count) || 0}/${Number(item.max_open_tickets) || 20} open</span>
                </footer>
            </div>
            <div class="menu-collection-card__actions">
                <button type="button" class="menu-card-action menu-card-action--edit" data-dm-collection-edit="${escapeHtml(item.id)}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    Edit
                </button>
                <button type="button" class="menu-card-action menu-card-action--delete" data-dm-collection-delete="${escapeHtml(item.id)}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    Delete
                </button>
            </div>
        </article>`).join('');
}

function renderDmCollectionEmoji(item = {}) {
    const emoji = resolveEmojiFromValue(item.emoji);
    if (!emoji?.id) {
        return '<span class="menu-collection-card__emoji dm-collection-card__badge" aria-hidden="true"><span>DM</span></span>';
    }
    const url = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? 'gif' : 'png'}`);
    const name = escapeHtml(emoji.name || 'emoji');
    return `<span class="menu-collection-card__emoji dm-collection-card__emoji" title=":${name}:" aria-label="${name}"><img src="${url}" alt=":${name}:" loading="lazy"></span>`;
}

function renderDmPanels() {
    if (!dmPanelList) return;
    if (!state.dmPanels.length) {
        dmPanelList.innerHTML = '<p class="command-hint">No saved panels yet. Use Send panel to create a draft or publish a launcher.</p>';
        return;
    }
    dmPanelList.innerHTML = state.dmPanels.map((item) => {
        const names = (item.collection_ids || []).map((id) => state.dmCollections.find((entry) => String(entry.id) === String(id))?.name).filter(Boolean);
        return `
            <article class="menu-collection-card ticket-saved-panel-card">
                <div class="menu-collection-card__accent"></div>
                <div class="menu-collection-card__body">
                    <div class="menu-collection-card__header"><span class="menu-collection-card__emoji ticket-saved-panel-card__emoji" aria-hidden="true"><span>${item.trigger_type === 'select' ? 'MENU' : 'BTN'}</span></span><div><div class="menu-collection-card__title">${escapeHtml(item.name)}</div><p class="menu-collection-card__meta">${escapeHtml(dmChannelLabel(item.channel_id))}</p></div></div>
                    <footer class="menu-collection-card__footer"><span class="menu-collection-card__pill">${names.length} collection${names.length === 1 ? '' : 's'}</span><span class="menu-collection-card__pill menu-collection-card__pill--subtle">${item.message_id ? 'Published' : 'Draft'} · ${escapeHtml(item.trigger_type)}</span></footer>
                </div>
                <div class="menu-collection-card__actions">
                    <button type="button" class="menu-card-action menu-card-action--edit" data-dm-panel-edit="${escapeHtml(item.id)}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Edit panel
                    </button>
                </div>
            </article>`;
    }).join('');
}

function setDmChoice(group, value) {
    if (!group) return;
    const input = group.parentElement?.querySelector('input[type="hidden"]');
    if (input) {
        input.value = value;
        input.defaultValue = value;
    }
    group.querySelectorAll('[data-value]').forEach((button) => button.classList.toggle('is-active', button.dataset.value === value));
}

function showDmEditor(item = null) {
    dmWorkspace?.classList.remove('hidden');
    dmCollectionEditor?.classList.remove('hidden');
    populateDmCollectionForm(item);
    dmWorkspace?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeDmEditors() {
    dmWorkspace?.classList.add('hidden');
    dmCollectionEditor?.classList.add('hidden');
    state.selectedDmCollectionId = null;
    renderDmCollections();
}

function syncDmCollectionStatusToggle() {
    if (!dmCollectionForm) return;
    const input = dmCollectionForm.elements.dm_enabled;
    const toggle = dmCollectionForm.querySelector('[data-dm-collection-status-toggle]');
    const copy = dmCollectionForm.querySelector('[data-dm-collection-status-copy]');
    if (!input || !toggle) return;
    const enabled = Boolean(input.checked);
    toggle.setAttribute('aria-checked', String(enabled));
    toggle.classList.toggle('is-enabled', enabled);
    if (copy) copy.textContent = enabled ? 'Open to members' : 'New tickets paused';
}

function lifecycleEmbedFieldsToText(fields) {
    return (Array.isArray(fields) ? fields : []).map((field) => [field?.name || '', field?.value || '', field?.inline ? 'inline' : ''].join(' | ')).join('\n');
}

function parseLifecycleEmbedFields(value) {
    return String(value || '').split(/\r?\n/).map((line) => line.split('|').map((part) => part.trim()))
        .map(([name, fieldValue, inline]) => ({ name, value: fieldValue, inline: /^(inline|yes|true)$/i.test(inline || '') }))
        .filter((field) => field.name && field.value).slice(0, 25);
}

function syncDmLifecycleMessageEditor(name) {
    const editor = dmCollectionForm?.querySelector(`[data-dm-message-editor="${name}"]`);
    if (!editor) return;
    editor.classList.toggle('is-plain-message', dmCollectionForm.elements[`dm_${name}_mode`]?.value === 'message');
}

function populateDmLifecycleMessage(name, value, defaults) {
    const message = value || {};
    const embed = message.embed && typeof message.embed === 'object' ? message.embed : message;
    const fields = dmCollectionForm.elements;
    fields[`dm_${name}_mode`].value = message.mode === 'message' ? 'message' : 'embed';
    fields[`dm_${name}_content`].value = message.content || '';
    fields[`dm_${name}_title`].value = embed.title || defaults.title;
    fields[`dm_${name}_description`].value = embed.description || defaults.description;
    fields[`dm_${name}_color`].value = embed.color || defaults.color;
    fields[`dm_${name}_author_name`].value = embed.authorName || embed.author?.name || '';
    fields[`dm_${name}_author_icon`].value = embed.authorIcon || embed.author?.icon_url || '';
    fields[`dm_${name}_image`].value = embed.image?.url || embed.image || '';
    fields[`dm_${name}_thumbnail`].value = embed.thumbnail?.url || embed.thumbnail || '';
    fields[`dm_${name}_footer_text`].value = embed.footerText || embed.footer?.text || embed.footer || '';
    fields[`dm_${name}_footer_icon`].value = embed.footerIcon || embed.footer?.icon_url || '';
    fields[`dm_${name}_fields`].value = lifecycleEmbedFieldsToText(embed.fields);
    syncDmLifecycleMessageEditor(name);
    syncDmLifecycleBuilder(name);
}

function dmLifecycleMessagePayload(name) {
    const fields = dmCollectionForm.elements;
    return {
        mode: fields[`dm_${name}_mode`].value === 'message' ? 'message' : 'embed',
        content: fields[`dm_${name}_content`].value,
        embed: {
            title: fields[`dm_${name}_title`].value,
            description: fields[`dm_${name}_description`].value,
            color: fields[`dm_${name}_color`].value,
            authorName: fields[`dm_${name}_author_name`].value,
            authorIcon: fields[`dm_${name}_author_icon`].value,
            image: fields[`dm_${name}_image`].value,
            thumbnail: fields[`dm_${name}_thumbnail`].value,
            footerText: fields[`dm_${name}_footer_text`].value,
            footerIcon: fields[`dm_${name}_footer_icon`].value,
            fields: parseLifecycleEmbedFields(fields[`dm_${name}_fields`].value)
        }
    };
}

function lifecycleEmbedFromInputs(name) {
    const fields = dmCollectionForm.elements;
    return normalizeTicketEmbed({ enabled: true, title: fields[`dm_${name}_title`].value, description: fields[`dm_${name}_description`].value, color: fields[`dm_${name}_color`].value, authorName: fields[`dm_${name}_author_name`].value, authorIcon: fields[`dm_${name}_author_icon`].value, image: fields[`dm_${name}_image`].value, thumbnail: fields[`dm_${name}_thumbnail`].value, footerText: fields[`dm_${name}_footer_text`].value, footerIcon: fields[`dm_${name}_footer_icon`].value, fields: parseLifecycleEmbedFields(fields[`dm_${name}_fields`].value) });
}

function applyLifecycleEmbedToInputs(name, rawEmbed) {
    const fields = dmCollectionForm.elements;
    const embed = normalizeTicketEmbed(rawEmbed);
    fields[`dm_${name}_title`].value = embed.title || '';
    fields[`dm_${name}_description`].value = embed.description || '';
    fields[`dm_${name}_color`].value = embed.color || '#6874e8';
    fields[`dm_${name}_author_name`].value = embed.authorName || '';
    fields[`dm_${name}_author_icon`].value = embed.authorIcon || '';
    fields[`dm_${name}_image`].value = embed.image || '';
    fields[`dm_${name}_thumbnail`].value = embed.thumbnail || '';
    fields[`dm_${name}_footer_text`].value = embed.footerText || '';
    fields[`dm_${name}_footer_icon`].value = embed.footerIcon || '';
    fields[`dm_${name}_fields`].value = lifecycleEmbedFieldsToText(embed.fields);
}

function ensureDmLifecycleBuilder(name) {
    const editor = dmCollectionForm?.querySelector(`[data-dm-message-editor="${name}"]`);
    if (!editor || editor.querySelector('[data-dm-lifecycle-builder]')) return;
    editor.insertAdjacentHTML('beforeend', `<div class="dm-lifecycle-builder" data-dm-lifecycle-builder="${name}"><div class="dm-lifecycle-builder__top"><div><span>${name === 'open' ? 'Opening' : name === 'claimed' ? 'Claimed' : 'Closing'} message</span><p>Use a plain DM or the same complete embed builder used by menu collections.</p></div><label><span>Send as</span><select data-dm-lifecycle-mode><option value="embed">Discord embed</option><option value="message">Plain message</option></select></label></div><label class="dm-lifecycle-builder__plain"><span>Message</span><textarea rows="4" maxlength="2000" data-dm-lifecycle-content placeholder="Write the message the member receives."></textarea></label><div class="dm-lifecycle-builder__embed"><div><strong data-dm-lifecycle-embed-title>Embed not configured</strong><small data-dm-lifecycle-embed-summary>Add title, images, fields, author and footer.</small></div><button type="button" class="command-button primary" data-dm-lifecycle-edit-embed>Open embed builder</button></div></div>`);
}

function syncDmLifecycleBuilder(name) {
    ensureDmLifecycleBuilder(name);
    const builder = dmCollectionForm?.querySelector(`[data-dm-lifecycle-builder="${name}"]`);
    if (!builder) return;
    const fields = dmCollectionForm.elements;
    const mode = fields[`dm_${name}_mode`].value === 'message' ? 'message' : 'embed';
    const embed = lifecycleEmbedFromInputs(name);
    builder.classList.toggle('is-message', mode === 'message');
    builder.querySelector('[data-dm-lifecycle-mode]').value = mode;
    builder.querySelector('[data-dm-lifecycle-content]').value = fields[`dm_${name}_content`].value || '';
    builder.querySelector('[data-dm-lifecycle-embed-title]').textContent = embed.title || 'Embed not configured';
    builder.querySelector('[data-dm-lifecycle-embed-summary]').textContent = [embed.description ? 'Description' : null, embed.fields?.length ? `${embed.fields.length} fields` : null, embed.image ? 'Image' : null, embed.authorName ? 'Author' : null].filter(Boolean).join(' · ') || 'Add title, images, fields, author and footer.';
}

function populateDmCollectionForm(item = null) {
    if (!dmCollectionForm) return;
    dmCollectionForm.reset();
    state.selectedDmCollectionId = item?.id || null;
    dmCollectionTitle.textContent = item ? `Edit ${item.name}` : 'New DM collection';
    dmCollectionForm.elements.dm_collection_id.value = item?.id || '';
    dmCollectionForm.elements.dm_name.value = item?.name || '';
    dmCollectionForm.elements.dm_description.value = item?.description || '';
    dmCollectionForm.elements.dm_max_open_tickets.value = Number(item?.max_open_tickets) || 20;
    dmCollectionForm.elements.dm_reopen_cooldown_minutes.value = String(Number(item?.reopen_cooldown_minutes) || 0);
    dmCollectionForm.elements.dm_enabled.checked = item?.enabled !== false;
    dmCollectionForm.elements.dm_open_log_enabled.checked = item?.open_log_enabled !== false;
    const emojiPicker = dmCollectionForm.querySelector('[data-dm-collection-emoji-picker]');
    if (emojiPicker) {
        emojiPicker.innerHTML = buildMenuEmojiPickerMarkup(item?.emoji || '', { name: 'dm_emoji', dataset: 'dm-collection' });
    }
    syncDmCollectionStatusToggle();
    populateDmLifecycleMessage('open', item?.opening_message, { title: 'Ticket opened', description: 'Your ticket is open. A staff member will reply here soon.', color: '#6874e8' });
    populateDmLifecycleMessage('claimed', item?.claimed_message, { title: 'Ticket claimed', description: '[staff] has claimed your ticket.', color: '#22c55e' });
    populateDmLifecycleMessage('closed', item?.closed_message, { title: 'Ticket closed', description: 'Your ticket has been closed.\nReason: [reason]', color: '#ef4444' });
    setTicketSelectorFieldValue('dm_log_channel_id', item?.log_channel_id ? [item.log_channel_id] : [], 'dm-collection');
    setTicketSelectorFieldValue('dm_open_log_channel_id', item?.open_log_channel_id ? [item.open_log_channel_id] : [], 'dm-collection');
    setTicketSelectorFieldValue('dm_allowed_role_ids', item?.allowed_role_ids || [], 'dm-collection');
    setTicketSelectorFieldValue('dm_support_role_ids', item?.support_role_ids || [], 'dm-collection');
    setTicketSelectorFieldValue('dm_manager_role_ids', item?.manager_role_ids || [], 'dm-collection');
    dmDeleteCollection?.classList.toggle('hidden', !item);
    renderDmCollections();
}

function dmCollectionPayload() {
    const values = dmCollectionForm.elements;
    return {
        name: values.dm_name.value,
        description: values.dm_description.value,
        enabled: values.dm_enabled.checked,
        max_open_tickets: Number(values.dm_max_open_tickets.value),
        reopen_cooldown_minutes: Number(values.dm_reopen_cooldown_minutes.value) || 0,
        log_channel_id: values.dm_log_channel_id.value || null,
        open_log_channel_id: values.dm_open_log_channel_id.value || null,
        open_log_enabled: values.dm_open_log_enabled.checked,
        allowed_role_ids: parseIdList(values.dm_allowed_role_ids.value),
        support_role_ids: parseIdList(values.dm_support_role_ids.value),
        manager_role_ids: parseIdList(values.dm_manager_role_ids.value),
        emoji: normalizeEmojiPayloadFromInput(values.dm_emoji?.value),
        opening_message: dmLifecycleMessagePayload('open'),
        claimed_message: dmLifecycleMessagePayload('claimed'),
        closed_message: dmLifecycleMessagePayload('closed')
    };
}

async function loadDmConfiguration() {
    if (!guildId || !dmCollectionList) return;
    const response = await fetchJSON(`/api/guild/${guildId}/ticket-management/bootstrap`, { loaderMessage: 'Loading DM collections...', skipLoader: true });
    state.dmCollections = response?.collections || [];
    state.dmPanels = response?.panels || [];
    renderDmCollections();
    renderDmPanels();
    renderDmAuditLog();
    refreshTicketSelectors();
}

function ensureDmSendModal() {
    if (dmSendModalEl) return;
    const modal = document.createElement('div');
    modal.className = 'ticket-embed-modal ticket-send-modal dm-send-modal';
    modal.setAttribute('hidden', '');
    modal.innerHTML = `
        <div class="ticket-embed-modal__backdrop" data-dm-send-close></div>
        <section class="ticket-embed-modal__dialog dm-send-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="dmSendTitle">
            <header class="ticket-embed-modal__header">
                <div><p class="ticket-embed-modal__eyebrow">DM collections</p><h3 class="ticket-embed-modal__title" id="dmSendTitle">Send panel</h3><p class="ticket-embed-modal__hint" data-dm-send-subtitle>Create a reusable Discord launcher and keep the full editor saved.</p></div>
                <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-dm-send-close>Close</button>
            </header>
            <form class="dm-send-modal__form" data-dm-send-form>
                <div class="dm-send-modal__body">
                    <section class="dm-send-modal__section">
                        <div class="dm-send-modal__section-head"><span>Panel setup</span><p>Name it, choose its destination, then select the DM departments to display.</p></div>
                        <div class="dm-editor-grid">
                            <label class="form-field"><span>Panel name</span><input name="name" maxlength="80" required placeholder="Private support"></label>
                            <label class="form-field"><span>Discord channel</span>
                                <div class="ticket-selector" data-ticket-selector data-selector-scope="dm-send" data-selector-field="dm_send_channel_id" data-selector-type="channels" data-selector-mode="single" data-selector-placeholder="Select a channel">
                                    <input type="hidden" name="dm_send_channel_id"><div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0">Select a channel</div><div class="ticket-selector__header"><input class="ticket-selector__search" data-selector-search placeholder="Search channels" autocomplete="off"><button type="button" class="ticket-selector__clear" data-selector-clear>Clear</button></div><div class="ticket-selector__list" data-selector-list aria-hidden="true"></div>
                                </div>
                            </label>
                            <label class="form-field dm-full"><span>DM collections</span>
                                <div class="ticket-selector" data-ticket-selector data-selector-scope="dm-send" data-selector-field="dm_send_collection_ids" data-selector-type="dm-collections" data-selector-mode="multi" data-selector-placeholder="Choose DM collections">
                                    <input type="hidden" name="dm_send_collection_ids"><div class="ticket-selector__selection" data-selector-summary role="button" tabindex="0">Choose DM collections</div><div class="ticket-selector__header"><input class="ticket-selector__search" data-selector-search placeholder="Search DM collections" autocomplete="off"><button type="button" class="ticket-selector__clear" data-selector-clear>Clear</button></div><div class="ticket-selector__list" data-selector-list aria-hidden="true"></div>
                                </div>
                            </label>
                        </div>
                    </section>
                    <section class="dm-send-modal__section">
                        <div class="dm-send-modal__section-head"><span>Launcher</span><p>Use one button per collection or a single dropdown menu.</p></div>
                        <div class="dm-editor-grid">
                            <div class="form-field"><span>Launcher type</span><input type="hidden" name="trigger_type" value="button"><div class="dm-choice-row" data-dm-trigger-choices><button type="button" class="is-active" data-value="button">Buttons</button><button type="button" data-value="select">Select menu</button></div></div>
                            <div class="form-field" data-dm-button-style-field><span>Button style</span><input type="hidden" name="button_style" value="Primary"><div class="dm-choice-row dm-style-choices" data-dm-style-choices><button type="button" class="is-active" data-value="Primary">Primary</button><button type="button" data-value="Secondary">Secondary</button><button type="button" data-value="Success">Success</button><button type="button" data-value="Danger">Danger</button></div></div>
                            <label class="form-field dm-full hidden" data-dm-placeholder-field><span>Select placeholder</span><input type="text" name="placeholder" maxlength="150" value="Choose a department"></label>
                        </div>
                    </section>
                    <section class="dm-send-modal__section">
                        <div class="dm-send-modal__section-head"><span>Message</span><p>The message and full embed configuration are saved with this panel for future editing.</p></div>
                        <label class="form-field dm-full"><span>Message content</span><textarea name="content" rows="3" maxlength="2000" placeholder="Optional text above the panel"></textarea></label>
                        <div class="dm-panel-embed-studio" data-dm-embed-row>
                            <input type="hidden" data-field="embed">
                            <div class="dm-panel-embed-studio__copy"><b>Discord embed</b><small>Author, title, description, fields, thumbnail, image, and footer.</small></div>
                            <div data-dm-embed-summary></div>
                            <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-dm-edit-embed>Edit embed</button>
                            <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-dm-clear-embed>Remove embed</button>
                        </div>
                    </section>
                </div>
                <p class="ticket-send-status dm-send-modal__status" data-dm-send-status></p>
                <footer class="dm-send-modal__footer">
                    <button type="button" class="ticket-embed-button ticket-embed-button--danger hidden" data-dm-delete-panel>Delete saved panel</button>
                    <span></span>
                    <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-dm-save-draft>Save draft</button>
                    <button type="submit" class="ticket-embed-button" data-dm-publish>Publish panel</button>
                </footer>
            </form>
        </section>`;
    document.body.appendChild(modal);
    dmSendModalEl = modal;
    dmSendForm = modal.querySelector('[data-dm-send-form]');
    dmSendStatus = modal.querySelector('[data-dm-send-status]');
    dmSendEmbedRow = modal.querySelector('[data-dm-embed-row]');
    initTicketSelectors(modal);

    modal.addEventListener('click', async (event) => {
        if (event.target.closest('[data-dm-send-close]')) return closeDmSendModal();
        const choice = event.target.closest('.dm-choice-row [data-value]');
        if (choice) {
            setDmChoice(choice.closest('.dm-choice-row'), choice.dataset.value);
            syncDmSendFields();
            return;
        }
        if (event.target.closest('[data-dm-edit-embed]')) {
            openTicketEmbedModal(dmSendEmbedRow, { onSave: (embed) => { dmSendEmbedState = normalizeTicketEmbed(embed); updateDmSendEmbed(); } });
            return;
        }
        if (event.target.closest('[data-dm-clear-embed]')) {
            dmSendEmbedState = createEmptyTicketEmbed();
            dmSendEmbedState.enabled = false;
            updateDmSendEmbed();
            return;
        }
        if (event.target.closest('[data-dm-save-draft]')) {
            await saveDmSendPanel(false);
            return;
        }
        if (event.target.closest('[data-dm-delete-panel]')) await deleteDmPanel(dmSendPanelId);
    });
    dmSendForm.addEventListener('submit', async (event) => { event.preventDefault(); await saveDmSendPanel(true); });
}

function syncDmSendFields() {
    if (!dmSendForm) return;
    const type = dmSendForm.querySelector('[data-dm-trigger-choices] .is-active')?.dataset.value || 'button';
    dmSendForm.querySelector('[data-dm-button-style-field]')?.classList.toggle('hidden', type !== 'button');
    dmSendForm.querySelector('[data-dm-placeholder-field]')?.classList.toggle('hidden', type !== 'select');
}

function updateDmSendEmbed() {
    if (!dmSendEmbedRow) return;
    const input = dmSendEmbedRow.querySelector('input[data-field="embed"]');
    if (input) input.value = stringifyTicketEmbed(dmSendEmbedState);
    const summary = dmSendEmbedRow.querySelector('[data-dm-embed-summary]');
    const hasEmbed = dmSendEmbedState.enabled !== false && Boolean(dmSendEmbedState.title || dmSendEmbedState.description || dmSendEmbedState.authorName || dmSendEmbedState.image || dmSendEmbedState.thumbnail || dmSendEmbedState.footerText || dmSendEmbedState.fields?.length);
    if (summary) summary.innerHTML = `<span class="dm-panel-embed-status ${hasEmbed ? 'is-ready' : ''}">${hasEmbed ? 'Embed configured' : 'No embed'}</span>`;
}

function openDmSendModal(item = null) {
    ensureDmSendModal();
    dmSendPanelId = item?.id || null;
    dmSendForm.reset();
    dmSendForm.elements.name.value = item?.name || '';
    dmSendForm.elements.content.value = item?.content || '';
    dmSendForm.elements.placeholder.value = item?.placeholder || 'Choose a department';
    setDmChoice(dmSendForm.querySelector('[data-dm-trigger-choices]'), item?.trigger_type || 'button');
    setDmChoice(dmSendForm.querySelector('[data-dm-style-choices]'), item?.button_style || 'Primary');
    setTicketSelectorFieldValue('dm_send_channel_id', item?.channel_id ? [item.channel_id] : [], 'dm-send');
    setTicketSelectorFieldValue('dm_send_collection_ids', item?.collection_ids || [], 'dm-send');
    // A new panel has no embed yet, but opening the editor must be allowed to enable one.
    // Only an explicit "Remove embed" action sets enabled to false.
    dmSendEmbedState = item?.embed ? normalizeTicketEmbed(item.embed) : createEmptyTicketEmbed();
    updateDmSendEmbed();
    syncDmSendFields();
    dmSendModalEl.querySelector('#dmSendTitle').textContent = item ? 'Edit saved panel' : 'Send panel';
    dmSendModalEl.querySelector('[data-dm-send-subtitle]').textContent = item?.message_id ? 'Update the existing Discord message while keeping the same saved editor.' : 'Save a draft or publish a reusable DM ticket launcher.';
    dmSendModalEl.querySelector('[data-dm-delete-panel]').classList.toggle('hidden', !item);
    dmSendModalEl.querySelector('[data-dm-publish]').textContent = item?.message_id ? 'Update Discord' : 'Publish panel';
    if (dmSendStatus) dmSendStatus.textContent = '';
    dmSendModalEl.removeAttribute('hidden');
    document.body.classList.add('ticket-embed-modal-open');
    refreshTicketSelectors();
    setTicketSelectorFieldValue('dm_send_channel_id', item?.channel_id ? [item.channel_id] : [], 'dm-send');
    setTicketSelectorFieldValue('dm_send_collection_ids', item?.collection_ids || [], 'dm-send');
}

function closeDmSendModal() {
    dmSendModalEl?.setAttribute('hidden', '');
    document.body.classList.remove('ticket-embed-modal-open');
    dmSendSaving = false;
}

function dmSendPayload() {
    const values = dmSendForm.elements;
    const selectedValues = (field) => Array.from(dmSendForm.querySelectorAll(`[data-selector-field="${field}"] input[data-option-input]:checked`)).map((input) => input.value).filter(Boolean);
    return {
        name: values.name.value,
        channel_id: selectedValues('dm_send_channel_id')[0] || values.dm_send_channel_id.value,
        trigger_type: dmSendForm.querySelector('[data-dm-trigger-choices] .is-active')?.dataset.value || 'button',
        button_style: dmSendForm.querySelector('[data-dm-style-choices] .is-active')?.dataset.value || 'Primary',
        placeholder: values.placeholder.value,
        collection_ids: selectedValues('dm_send_collection_ids').length ? selectedValues('dm_send_collection_ids') : parseIdList(values.dm_send_collection_ids.value),
        content: values.content.value,
        embed: dmSendEmbedState.enabled === false ? null : dmSendEmbedState
    };
}

async function saveDmSendPanel(publish) {
    if (dmSendSaving) return;
    const payload = dmSendPayload();
    if (!payload.channel_id) return setDmSendStatus('Choose a Discord channel.', 'error');
    if (!payload.collection_ids.length) return setDmSendStatus('Choose at least one DM collection.', 'error');
    try {
        dmSendSaving = true;
        dmSendForm.querySelectorAll('button').forEach((button) => { button.disabled = true; });
        setDmSendStatus(publish ? 'Saving editor and publishing to Discord…' : 'Saving panel draft…');
        const response = await fetchJSON(`/api/guild/${guildId}/ticket-management/panels${dmSendPanelId ? `/${dmSendPanelId}` : ''}`, {
            method: dmSendPanelId ? 'PUT' : 'POST', body: JSON.stringify(payload), loader: false
        });
        dmSendPanelId = response?.panel?.id || dmSendPanelId;
        if (publish && dmSendPanelId) {
            await fetchJSON(`/api/guild/${guildId}/ticket-management/panels/${dmSendPanelId}/publish`, { method: 'POST', body: '{}', loader: false });
        }
        await loadDmConfiguration();
        closeDmSendModal();
    } catch (error) {
        setDmSendStatus(error?.message || 'Unable to save this panel.', 'error');
    } finally {
        dmSendSaving = false;
        dmSendForm?.querySelectorAll('button').forEach((button) => { button.disabled = false; });
    }
}

function setDmSendStatus(message, tone = '') {
    if (!dmSendStatus) return;
    dmSendStatus.textContent = message || '';
    dmSendStatus.classList.toggle('error', tone === 'error');
}

async function deleteDmPanel(id) {
    if (!id || !window.confirm('Delete this saved DM panel? The Discord message will remain.')) return;
    try {
        await fetchJSON(`/api/guild/${guildId}/ticket-management/panels/${id}`, { method: 'DELETE', loaderMessage: 'Deleting DM panel...' });
        await loadDmConfiguration();
        closeDmSendModal();
    } catch (error) { setDmSendStatus(error?.message || 'Unable to delete the DM panel.', 'error'); }
}

async function deleteDmCollection(id) {
    if (!id || !window.confirm('Delete this DM collection? Existing ticket history will be preserved.')) return;
    try { await fetchJSON(`/api/guild/${guildId}/ticket-management/collections/${id}`, { method: 'DELETE', loaderMessage: 'Deleting DM collection...' }); await loadDmConfiguration(); closeDmEditors(); } catch (error) { window.alert(error?.message || 'Unable to delete the DM collection.'); }
}

dmNewCollection?.addEventListener('click', () => showDmEditor());
dmSendButton?.addEventListener('click', () => openDmSendModal());
document.querySelectorAll('[data-dm-editor-close]').forEach((button) => button.addEventListener('click', closeDmEditors));
dmCollectionList?.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-dm-collection-delete]');
    if (remove) return deleteDmCollection(remove.dataset.dmCollectionDelete);
    const target = event.target.closest('[data-dm-collection-edit]') || event.target.closest('[data-dm-collection-id]');
    const id = target?.dataset.dmCollectionEdit || target?.dataset.dmCollectionId;
    const item = state.dmCollections.find((entry) => String(entry.id) === String(id));
    if (item) showDmEditor(item);
});
dmPanelList?.addEventListener('click', (event) => {
    const edit = event.target.closest('[data-dm-panel-edit]');
    const item = state.dmPanels.find((entry) => String(entry.id) === String(edit?.dataset.dmPanelEdit));
    if (item) openDmSendModal(item);
});
dmCollectionForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = dmCollectionForm.elements.dm_collection_id.value;
    try {
        await fetchJSON(`/api/guild/${guildId}/ticket-management/collections${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(dmCollectionPayload()), loaderMessage: 'Saving DM collection...' });
        await loadDmConfiguration();
        closeDmEditors();
    } catch (error) { window.alert(error?.message || 'Unable to save the DM collection.'); }
});
dmCollectionForm?.addEventListener('click', (event) => {
    const statusToggle = event.target.closest('[data-dm-collection-status-toggle]');
    if (statusToggle) {
        const input = dmCollectionForm.elements.dm_enabled;
        input.checked = !input.checked;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        syncDmCollectionStatusToggle();
        return;
    }
    const editEmbed = event.target.closest('[data-dm-lifecycle-edit-embed]');
    if (editEmbed) {
        const name = editEmbed.closest('[data-dm-lifecycle-builder]')?.dataset.dmLifecycleBuilder;
        if (!name) return;
        const proxy = document.createElement('div');
        proxy.innerHTML = `<input type="hidden" data-field="embed" value="${escapeHtml(stringifyTicketEmbed(lifecycleEmbedFromInputs(name)))}">`;
        openTicketEmbedModal(proxy, { onSave: (embed) => { applyLifecycleEmbedToInputs(name, embed); syncDmLifecycleBuilder(name); } });
        return;
    }
    handleMenuEmojiInteractions(event, () => {});
});
dmCollectionForm?.addEventListener('change', (event) => {
    if (event.target.name === 'dm_enabled') syncDmCollectionStatusToggle();
    if (event.target.matches('[data-dm-message-mode]')) {
        const name = event.target.closest('[data-dm-message-editor]')?.dataset.dmMessageEditor;
        if (name) syncDmLifecycleMessageEditor(name);
    }
    if (event.target.matches('[data-dm-lifecycle-mode]')) {
        const name = event.target.closest('[data-dm-lifecycle-builder]')?.dataset.dmLifecycleBuilder;
        if (!name) return;
        dmCollectionForm.elements[`dm_${name}_mode`].value = event.target.value;
        syncDmLifecycleMessageEditor(name);
        syncDmLifecycleBuilder(name);
    }
});
dmCollectionForm?.addEventListener('input', (event) => {
    if (event.target.matches('[data-menu-emoji-search]')) {
        filterMenuEmojiGrid(event.target.closest('[data-menu-emoji]'), event.target.value);
    }
    if (event.target.matches('[data-dm-lifecycle-content]')) {
        const name = event.target.closest('[data-dm-lifecycle-builder]')?.dataset.dmLifecycleBuilder;
        if (name) dmCollectionForm.elements[`dm_${name}_content`].value = event.target.value;
    }
});
dmDeleteCollection?.addEventListener('click', async () => {
    const id = dmCollectionForm?.elements.dm_collection_id.value;
    await deleteDmCollection(id);
});

async function loadMenuCollections() {
    if (!guildId) return;
    const menuRes = await fetchJSON(`/api/guild/${guildId}/tickets/menu-collections`, {
        loaderMessage: 'Loading menu collections...'
    });
    state.menuCollections = menuRes?.collections || [];
    renderMenuCollections();
    refreshTicketSelectors();
}

async function loadAuditLog(options = {}) {
    if (!guildId) return;
    state.auditLogLoading = true;
    state.auditLogError = '';
    renderAuditLog();
    try {
        const params = new URLSearchParams();
        const page = Math.max(1, Number(state.auditPage) || 1);
        const limit = Math.max(1, Number(state.auditLimit) || 15);
        params.set('page', String(page));
        params.set('limit', String(limit));
        const rangeKey = state.auditRangeKey || 'month';
        if (rangeKey) {
            params.set('range', rangeKey);
            if (rangeKey === 'custom') {
                if (state.auditRangeStart) params.set('start', state.auditRangeStart);
                if (state.auditRangeEnd) params.set('end', state.auditRangeEnd);
            }
        }
        if (state.auditLogFilter && state.auditLogFilter !== 'all') {
            params.set('type', state.auditLogFilter);
        }

        const response = await fetchJSON(`/api/guild/${guildId}/tickets/audit-log?${params.toString()}`, {
            loaderMessage: 'Loading audit log...',
            skipLoader: Boolean(options.skipLoader)
        });
        const events = Array.isArray(response?.events) ? response.events : [];
        state.auditLog = events.map((event, index) => ({
            id: event.id || `event_${index}`,
            type: event.type || 'login',
            user: event.user || {},
            summary: event.summary || event.details || '',
            details: event.details || '',
            changes: Array.isArray(event.changes) ? event.changes : [],
            timestamp: event.timestamp || event.createdAt || event.date || null
        }));
        state.auditPage = Number(response?.page) || page;
        state.auditPages = Math.max(1, Number(response?.pages) || 1);
        state.auditTotal = Number(response?.total) || events.length;
        state.auditLimit = Number(response?.limit) || limit;
        state.auditRangeStart = response?.rangeStart || state.auditRangeStart || '';
        state.auditRangeEnd = response?.rangeEnd || state.auditRangeEnd || '';
    } catch (error) {
        console.error('[ticket-dashboard] Failed to load audit log', error);
        state.auditLog = [];
        state.auditLogError = error?.message || 'Unable to load audit events.';
    } finally {
        state.auditLogLoading = false;
        renderAuditLog();
    }
}

async function loadDmAuditLog(options = {}) {
    if (!guildId || !ticketAuditElements.dmTableBody) return;
    state.dmAuditLogLoading = true;
    state.dmAuditLogError = '';
    renderDmAuditLog();
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/ticket-management/audit?limit=50`, {
            loaderMessage: 'Loading DM ticket action history...',
            skipLoader: Boolean(options.skipLoader)
        });
        state.dmAuditLog = Array.isArray(response?.records) ? response.records : [];
        state.dmAuditTotal = Number(response?.total) || state.dmAuditLog.length;
    } catch (error) {
        console.error('[ticket-dashboard] Failed to load DM audit history', error);
        state.dmAuditLog = [];
        state.dmAuditTotal = 0;
        state.dmAuditLogError = error?.message || 'Unable to load DM ticket actions.';
    } finally {
        state.dmAuditLogLoading = false;
        renderDmAuditLog();
    }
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

async function loadTicketResources(options = {}) {
    if (!guildId) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/tickets/resources`, {
            loaderMessage: 'Loading channels & roles...',
            skipLoader: Boolean(options.skipLoader)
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
                    ${renderTicketEmbedAliases()}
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

    const url = payload?.url;
    if (!url) {
        throw new Error('Upload failed. Please try again.');
    }

    return url;
}

async function getImageDimensionsFromFile(file) {
    if (!file) return null;

    return new Promise((resolve) => {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();

        image.onload = () => {
            const width = Number(image.naturalWidth) || Number(image.width) || 0;
            const height = Number(image.naturalHeight) || Number(image.height) || 0;
            URL.revokeObjectURL(objectUrl);
            if (width > 0 && height > 0) {
                resolve({ width, height });
                return;
            }
            resolve(null);
        };

        image.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(null);
        };

        image.src = objectUrl;
    });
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
    // Move modal to end of body to ensure it stacks above any other open overlays (e.g., send modal)
    if (ticketEmbedModalEl?.parentElement !== document.body) {
        document.body.appendChild(ticketEmbedModalEl);
    } else {
        document.body.appendChild(ticketEmbedModalEl); // re-append to raise stacking order
    }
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
    sendModalEditingMessageId = null;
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

function hydrateSendSelectors(savedPanel = null) {
    const defaultMenuId = state.selectedCollectionId || (state.menuCollections?.[0]?.id ?? '');
    const defaultButtonId = state.selectedButtonCollectionId || (state.buttonCollections?.[0]?.id ?? '');
    const savedCollectionIds = Array.isArray(savedPanel?.collectionIds) ? savedPanel.collectionIds.map(String) : [];
    setTicketSelectorFieldValue('send_channel', savedPanel?.channelId || '', 'send');
    setTicketSelectorFieldValue('send_collections', savedCollectionIds.length ? savedCollectionIds : (defaultMenuId ? [defaultMenuId] : []), 'send');
    setTicketSelectorFieldValue('send_button_collection', savedCollectionIds.length ? [savedCollectionIds[0]] : (defaultButtonId ? [defaultButtonId] : []), 'send');
}

function setSendModalStatus(message, tone = '') {
    if (!sendModalStatus) return;
    sendModalStatus.textContent = message || '';
    sendModalStatus.classList.toggle('error', tone === 'error');
    sendModalStatus.classList.toggle('success', tone === 'success');
}

function openSendModal(mode = 'menu', savedPanel = null) {
    ensureSendModal();
    resetSendModalState(mode);
    const isEditing = Boolean(savedPanel?.messageId);
    // Published panels return their original saved editor payload. Keep the
    // fallback for records created before that payload existed.
    const panelData = savedPanel?.panelPayload && typeof savedPanel.panelPayload === 'object'
        ? { ...savedPanel, ...savedPanel.panelPayload }
        : (savedPanel || {});
    sendModalEditingMessageId = isEditing ? String(savedPanel.messageId) : null;
    sendModalDisplayType = panelData.displayType === 'image' ? 'image' : 'embed';
    sendModalEmbedState = panelData.embed && typeof panelData.embed === 'object'
        ? { ...createEmptyTicketEmbed(), ...panelData.embed }
        : createEmptyTicketEmbed();
    if (sendModalMessageInput) sendModalMessageInput.value = panelData.message || '';
    if (sendModalImageInput) sendModalImageInput.value = panelData.imageUrl || '';
    renderSendDisplayControls();
    hydrateSendSelectors(panelData);
    syncSendDisplayState();
    toggleSendImageVisibility();
    if (sendModalEmbedSummary) {
        sendModalEmbedSummary.innerHTML = renderTicketEmbedSummary(sendModalEmbedState);
    }

    if (sendModalHeading) {
        sendModalHeading.textContent = isEditing
            ? (mode === 'button' ? 'Edit button panel' : 'Edit menu panel')
            : (mode === 'button' ? 'Send button panel' : 'Send menu collections');
    }
    if (sendModalDescription) {
        sendModalDescription.textContent = isEditing
            ? 'Update this saved Discord message without rebuilding its content.'
            : mode === 'button'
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
    if (sendModalSubmitButton) {
        sendModalSubmitButton.textContent = isEditing ? 'Save changes' : 'Send';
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
    if (sendModalEditingMessageId) {
        payload.messageId = sendModalEditingMessageId;
    }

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
        setSendModalStatus(sendModalEditingMessageId ? 'Updating Discord message...' : 'Sending via webhook...', '');
        const response = await fetchJSON(endpoint, {
            method: 'POST',
            body: JSON.stringify(payload),
            loaderMessage: 'Sending to Discord...'
        });
        if (response?.result && state.overview?.settings) {
            const settingsResponse = await fetchJSON(`/api/guild/${guildId}/tickets/settings`, { loader: false });
            state.overview.settings = settingsResponse?.settings || state.overview.settings;
            renderSavedTicketPanels(sendModalMode);
        }
        setSendModalStatus(sendModalEditingMessageId ? 'Panel updated successfully.' : 'Sent successfully.', 'success');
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

    const backgroundTasks = [
        loadTicketResources({ skipLoader: true }).catch((error) => {
            console.warn('[ticket-dashboard] Resources load failed:', error?.message || error);
        }),
        loadAuditLog({ skipLoader: true }).catch((error) => {
            console.warn('[ticket-dashboard] Audit log load failed:', error?.message || error);
        }),
        loadDmAuditLog({ skipLoader: true }).catch((error) => {
            console.warn('[ticket-dashboard] DM audit log load failed:', error?.message || error);
        }),
        loadAnalytics({ skipLoader: true }).catch((error) => {
            console.warn('[ticket-dashboard] Analytics load failed:', error?.message || error);
        }),
        loadDmConfiguration().catch((error) => {
            console.warn('[ticket-dashboard] DM collections load failed:', error?.message || error);
        })
    ];

    if (!state.menuCollections.length) {
        backgroundTasks.push(
            loadMenuCollections().catch((error) => {
                console.warn('[ticket-dashboard] Menu collections load failed:', error?.message || error);
            })
        );
    }

    if (!state.buttonCollections.length) {
        backgroundTasks.push(
            loadButtonCollections().catch((error) => {
                console.warn('[ticket-dashboard] Button collections load failed:', error?.message || error);
            })
        );
    }

    await loadTicketTable({ loaderMessage: 'Loading tickets...' });

    Promise.allSettled(backgroundTasks).catch(() => 0);
}

bootstrap().catch(async (error) => {
    await handleTicketDetailLoadError(error, 'Unable to load the ticket dashboard. Please choose a guild again.');
});
