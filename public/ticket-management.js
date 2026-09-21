import { bootstrapGlobal, buildGuildIconUrl, buildAvatarUrl, setupMobileSidebar } from './global.js';

const pathMatch = window.location.pathname.match(/\/dashboard\/ticketmanagement\/([^/?#]+)/);
const guildId = pathMatch?.[1] ? decodeURIComponent(pathMatch[1]) : null;
const mobileSidebar = setupMobileSidebar({ sidebar: '#tmSidebar' });
const attachmentViewer = document.getElementById('tmAttachmentViewer');
const attachmentViewerImage = attachmentViewer?.querySelector('[data-tm-image-viewer-image]');
const attachmentViewerTitle = document.getElementById('tmAttachmentViewerTitle');
const attachmentViewerViewport = attachmentViewer?.querySelector('[data-tm-image-viewer-viewport]');
let attachmentViewerZoom = 1;
let attachmentViewerPan = { x: 0, y: 0 };
let attachmentViewerDrag = null;

const state = {
    user: null,
    access: null,
    collections: [],
    tickets: [],
    ticketPage: 1,
    ticketPages: 1,
    selectedTicket: null,
    messages: [],
    messageCursor: null,
    analytics: null,
    eventSource: null,
    refreshTimer: null,
    pendingCommands: new Set(),
    replyFiles: [],
    activeTab: 'live'
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function api(path, { headers = {}, ...options } = {}) {
    const isRawBody = options.body instanceof Blob || options.body instanceof FormData;
    const response = await fetch(path, {
        credentials: 'include',
        // Keep JSON parsing enabled when an action also provides Idempotency-Key.
        // Spreading the full options object after this used to replace these headers.
        headers: { Accept: 'application/json', ...(isRawBody ? {} : { 'Content-Type': 'application/json' }), ...headers },
        ...options
    });
    if (response.status === 204) return null;
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Request failed.');
    return payload;
}

function toast(message, type = 'success') {
    const node = document.createElement('div');
    node.className = `tm-toast${type === 'error' ? ' is-error' : ''}`;
    node.textContent = message;
    $('#tmToasts')?.append(node);
    setTimeout(() => node.remove(), 4200);
}

function can(permission, collectionId = null) {
    if (!state.access?.any) return false;
    if (state.access.isTicketOwner || state.access.isGuildAdmin) return true;
    if (!collectionId) return state.access.permissions?.includes(permission);
    return state.access.collections?.some((entry) => entry.collectionId === String(collectionId) && entry.permissions.includes(permission));
}

function avatarFor(user) {
    if (user?.avatar?.startsWith?.('http')) return user.avatar;
    return buildAvatarUrl(user?.id, user?.avatar) || 'https://cdn.discordapp.com/embed/avatars/0.png';
}

function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toLocaleString() : '—';
}

function formatDuration(value) {
    const ms = Number(value);
    if (!Number.isFinite(ms) || ms < 0) return '—';
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.round(minutes / 60);
    if (hours < 48) return `${hours}h`;
    return `${Math.round(hours / 24)}d`;
}

const analyticsTimelineTarget = {
    canvas: document.getElementById('tmTimelineCanvas'),
    empty: document.getElementById('tmTimelineEmpty'),
    instance: null
};

function formatAnalyticsAxisLabel(value) {
    const raw = String(value || '');
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw)
        ? new Date(`${raw}T00:00:00Z`)
        : /^\d{4}-\d{2}$/.test(raw)
            ? new Date(`${raw}-01T00:00:00Z`)
            : null;
    if (!parsed || Number.isNaN(parsed.getTime())) return raw;
    return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
        .format(parsed).replace(',', '').toUpperCase();
}

function setAnalyticsChartEmpty(message) {
    analyticsTimelineTarget.instance?.destroy();
    analyticsTimelineTarget.instance = null;
    analyticsTimelineTarget.canvas?.classList.add('hidden');
    if (analyticsTimelineTarget.empty) {
        analyticsTimelineTarget.empty.textContent = message;
        analyticsTimelineTarget.empty.classList.remove('hidden');
    }
}

function renderAnalyticsTimeline(entries = []) {
    const target = analyticsTimelineTarget;
    if (!target.canvas) return;
    if (typeof window.Chart === 'undefined') {
        setAnalyticsChartEmpty('Chart.js failed to load.');
        return;
    }
    if (!entries.length) {
        setAnalyticsChartEmpty('No activity for this range.');
        return;
    }

    target.empty?.classList.add('hidden');
    target.canvas.classList.remove('hidden');
    target.instance?.destroy();

    const labels = entries.map((entry) => formatAnalyticsAxisLabel(entry.bucket));
    const created = entries.map((entry) => Number(entry.count) || 0);
    const closed = entries.map((entry) => Number(entry.closed) || 0);
    const context = target.canvas.getContext('2d');
    if (!context) {
        setAnalyticsChartEmpty('Unable to draw chart.');
        return;
    }

    target.instance = new window.Chart(context, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Created',
                    data: created,
                    borderColor: 'rgba(59, 130, 246, 1)',
                    backgroundColor: 'rgba(59, 130, 246, 0.2)',
                    pointBackgroundColor: 'rgba(59, 130, 246, 1)',
                    pointBorderColor: 'rgba(59, 130, 246, 1)',
                    fill: 'origin'
                },
                {
                    label: 'Closed',
                    data: closed,
                    borderColor: 'rgba(52, 211, 153, 1)',
                    backgroundColor: 'rgba(52, 211, 153, 0.18)',
                    pointBackgroundColor: 'rgba(52, 211, 153, 1)',
                    pointBorderColor: 'rgba(52, 211, 153, 1)',
                    fill: '-1'
                }
            ].map((dataset) => ({
                ...dataset,
                tension: 0.35,
                borderWidth: 2,
                pointRadius: 3,
                pointHoverRadius: 5
            }))
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: { display: false, labels: { color: '#b1b8c7', usePointStyle: true } },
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
                    ticks: { color: '#b1b8c7', maxRotation: 0, autoSkip: true, maxTicksLimit: 16, font: { family: 'Inter, system-ui, sans-serif', size: 12, weight: '600' } },
                    grid: { color: 'rgba(255, 255, 255, 0.08)' }
                },
                y: {
                    beginAtZero: true,
                    ticks: { color: '#b1b8c7', precision: 0, font: { family: 'Inter, system-ui, sans-serif', size: 12, weight: '500' } },
                    grid: { color: 'rgba(255, 255, 255, 0.08)' }
                }
            }
        }
    });
}

function renderAttachmentViewerImage() {
    if (!attachmentViewerImage) return;
    attachmentViewerImage.style.transform = `translate(${attachmentViewerPan.x}px, ${attachmentViewerPan.y}px) scale(${attachmentViewerZoom})`;
}

function setAttachmentViewerZoom(value) {
    attachmentViewerZoom = Math.min(5, Math.max(0.25, Number(value) || 1));
    renderAttachmentViewerImage();
    attachmentViewer?.querySelector('[data-tm-image-viewer-zoom="reset"]')
        ?.replaceChildren(document.createTextNode(`${Math.round(attachmentViewerZoom * 100)}%`));
}

function resetAttachmentViewerView() {
    attachmentViewerPan = { x: 0, y: 0 };
    setAttachmentViewerZoom(1);
}

function openAttachmentViewer(url, name = 'Image attachment') {
    if (!attachmentViewer || !attachmentViewerImage || !url) return;
    attachmentViewerImage.src = url;
    attachmentViewerImage.alt = name;
    if (attachmentViewerTitle) attachmentViewerTitle.textContent = name;
    resetAttachmentViewerView();
    attachmentViewer.removeAttribute('hidden');
    document.body.classList.add('tm-attachment-viewer-open');
}

function closeAttachmentViewer() {
    if (!attachmentViewer) return;
    attachmentViewer.setAttribute('hidden', '');
    document.body.classList.remove('tm-attachment-viewer-open');
    attachmentViewerDrag = null;
    attachmentViewerPan = { x: 0, y: 0 };
    if (attachmentViewerImage) attachmentViewerImage.removeAttribute('src');
}

function randomRequestId(prefix) {
    return `${prefix}:${crypto.randomUUID()}`;
}

function setTab(tab) {
    const trigger = $(`[data-tm-tab="${tab}"]`);
    if (!trigger || trigger.hidden) return;
    state.activeTab = tab;
    $$('[data-tm-tab]').forEach((button) => button.classList.toggle('active', button === trigger));
    $$('[data-tm-panel]').forEach((panel) => panel.classList.toggle('is-active', panel.dataset.tmPanel === tab));
    const copy = {
        live: ['Live tickets', 'Read and answer member DMs as a Discord-style support channel.'],
        analytics: ['DM ticket analytics', 'Understand demand, response time and collection health.'],
        staff: ['Admin performance', 'Review staff activity separately for every DM collection.']
    }[tab];
    $('#tmPageTitle').textContent = copy[0];
    $('#tmPageDescription').textContent = copy[1];
    mobileSidebar.close?.({ restoreFocus: false });
    if (tab === 'analytics') loadAnalytics().catch(showError);
    if (tab === 'staff') loadAnalytics().catch(showError);
}

function showError(error) {
    console.error('[ticket-management]', error);
    toast(error?.message || 'Something went wrong.', 'error');
}

function applyAccess() {
    $$('[data-permission]').forEach((node) => {
        node.hidden = !can(node.dataset.permission);
    });
    $('#tmTransferTicket').hidden = true;
}

function closeManagementSelects(except = null) {
    $$('[data-tm-select]').forEach((root) => {
        if (root === except) return;
        root.classList.remove('ticket-selector--open');
        $('[data-tm-select-options]', root)?.setAttribute('aria-hidden', 'true');
        $('[data-tm-select-summary]', root)?.setAttribute('aria-expanded', 'false');
    });
}

function renderManagementSelect(root) {
    if (!root) return;
    const select = $(`#${root.dataset.tmSelect}`);
    const host = $('[data-tm-select-options]', root);
    const summary = $('[data-tm-select-summary]', root);
    if (!select || !host || !summary) return;
    const query = ($('[data-tm-select-search]', root)?.value || '').trim().toLowerCase();
    const options = [...select.options].filter((option) => !query || option.textContent.toLowerCase().includes(query));
    host.innerHTML = `<div class="ticket-selector__options">${options.map((option) => `<label class="ticket-selector__option" data-option data-label="${escapeHtml(option.textContent)}"><input type="checkbox" data-tm-select-value value="${escapeHtml(option.value)}" ${select.value === option.value ? 'checked' : ''}><span>${escapeHtml(option.textContent)}</span></label>`).join('')}</div>`;
    summary.innerHTML = `<span class="ticket-selector__value">${escapeHtml(select.selectedOptions[0]?.textContent || select.options[0]?.textContent || 'Select')}</span>`;
}

function refreshManagementSelects() {
    $$('[data-tm-select]').forEach(renderManagementSelect);
}

function initManagementSelects() {
    $$('[data-tm-select]').forEach((root) => {
        const select = $(`#${root.dataset.tmSelect}`);
        const summary = $('[data-tm-select-summary]', root);
        const search = $('[data-tm-select-search]', root);
        const clear = $('[data-tm-select-clear]', root);
        summary?.addEventListener('click', () => {
            const opening = !root.classList.contains('ticket-selector--open');
            closeManagementSelects(root);
            root.classList.toggle('ticket-selector--open', opening);
            $('[data-tm-select-options]', root)?.setAttribute('aria-hidden', opening ? 'false' : 'true');
            summary.setAttribute('aria-expanded', String(opening));
            if (opening) search?.focus();
        });
        search?.addEventListener('input', () => renderManagementSelect(root));
        clear?.addEventListener('click', () => {
            if (!select) return;
            select.value = [...select.options].some((option) => option.value === '') ? '' : (select.options[0]?.value || '');
            select.dispatchEvent(new Event('change', { bubbles: true }));
            renderManagementSelect(root);
            closeManagementSelects();
        });
        root.addEventListener('change', (event) => {
            const option = event.target.closest('[data-tm-select-value]');
            if (!option || !select) return;
            select.value = option.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            renderManagementSelect(root);
            closeManagementSelects();
        });
        renderManagementSelect(root);
    });
    document.addEventListener('pointerdown', (event) => {
        if (!event.target.closest('[data-tm-select]')) closeManagementSelects();
    });
}

function fillCollectionFilters() {
    const options = state.collections.map((item) => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join('');
    for (const select of [$('#tmTicketCollection'), $('#tmAnalyticsCollection')]) {
        if (!select) continue;
        const previous = select.value;
        const first = select.firstElementChild?.outerHTML || '<option value="">All collections</option>';
        select.innerHTML = first + options;
        select.value = state.collections.some((item) => item.id === previous) ? previous : '';
    }
    refreshManagementSelects();
}

async function loadBootstrap() {
    const data = await api(`/api/guild/${guildId}/ticket-management/bootstrap`);
    state.access = data.access;
    state.collections = data.collections || [];
    const guild = data.access.guild || {};
    $('#tmGuildName').textContent = guild.name || guildId;
    $('#tmGuildAvatar').src = buildGuildIconUrl(guild.id || guildId, guild.icon);
    applyAccess();
    fillCollectionFilters();
}

function ticketQuery() {
    const params = new URLSearchParams({ page: String(state.ticketPage), limit: '30' });
    const collectionId = $('#tmTicketCollection').value;
    const status = $('#tmTicketStatus').value;
    const search = $('#tmTicketSearch').value.trim();
    if (collectionId) params.set('collectionId', collectionId);
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    return params;
}

async function loadTickets({ preserveSelection = true } = {}) {
    const previousId = preserveSelection ? state.selectedTicket?.id : null;
    const data = await api(`/api/guild/${guildId}/ticket-management/tickets?${ticketQuery()}`);
    state.tickets = data.tickets || [];
    state.ticketPage = data.page || 1;
    state.ticketPages = data.pages || 1;
    renderTickets();
    if (previousId) {
        const latest = state.tickets.find((ticket) => ticket.id === previousId);
        if (latest) {
            state.selectedTicket = latest;
            await loadSession(previousId, { ticket: latest });
        } else {
            clearSession();
        }
    }
}

function renderTickets() {
    $('#tmTicketCount').textContent = String(state.tickets.length);
    $('#tmTicketPage').textContent = `${state.ticketPage} / ${state.ticketPages}`;
    $('#tmTicketPrev').disabled = state.ticketPage <= 1;
    $('#tmTicketNext').disabled = state.ticketPage >= state.ticketPages;
    const list = $('#tmTicketList');
    if (!state.tickets.length) {
        list.innerHTML = '<div class="empty-state">No DM tickets match these filters.</div>';
        return;
    }
    list.innerHTML = state.tickets.map((ticket) => `
        <button type="button" class="tm-ticket-card${state.selectedTicket?.id === ticket.id ? ' is-active' : ''}" data-ticket-id="${ticket.id}">
            <div class="tm-ticket-card__top"><div class="tm-ticket-card__user"><img src="${escapeHtml(avatarFor(ticket.user))}" alt=""><div><strong>${escapeHtml(ticket.user.name || ticket.user.id)}</strong><small>${escapeHtml(ticket.collectionName || 'DM collection')}</small></div></div><span class="tm-status ${ticket.status}">${escapeHtml(ticket.status)}</span></div>
            <div class="tm-ticket-card__meta"><span>${ticket.claimedBy ? `@${escapeHtml(ticket.claimedBy.name || ticket.claimedBy.id)}` : 'Waiting for staff'}</span><span>${escapeHtml(formatDate(ticket.lastMessageAt || ticket.openedAt))}</span></div>
        </button>`).join('');
}

function clearSession() {
    state.selectedTicket = null;
    state.messages = [];
    state.messageCursor = null;
    $('#tmSessionEmpty').classList.remove('hidden');
    $('#tmSessionActive').classList.add('hidden');
    renderTickets();
}

async function loadSession(ticketId, { ticket = null } = {}) {
    const [ticketResult, messageResult] = await Promise.all([
        ticket ? Promise.resolve({ ticket }) : api(`/api/guild/${guildId}/ticket-management/tickets/${ticketId}`),
        api(`/api/guild/${guildId}/ticket-management/tickets/${ticketId}/messages?limit=100`)
    ]);
    state.selectedTicket = ticketResult.ticket;
    state.messages = messageResult.messages || [];
    state.messageCursor = messageResult.nextCursor || null;
    renderSession();
    renderTickets();
}

function renderSession() {
    const ticket = state.selectedTicket;
    if (!ticket) return clearSession();
    // Treat every terminal ticket state as closed. The API may return a
    // legacy terminal state (saved/resolved/deleted) or a value with
    // surrounding whitespace, and those tickets must never expose live
    // controls again.
    const normalizedStatus = String(ticket.status || '').trim().toLowerCase();
    const isClosed = ['closed', 'saved', 'resolved', 'deleted', 'archived'].includes(normalizedStatus);
    $('#tmSessionEmpty').classList.add('hidden');
    $('#tmSessionActive').classList.remove('hidden');
    $('#tmSessionAvatar').src = avatarFor(ticket.user);
    $('#tmSessionName').textContent = ticket.user.name || ticket.user.id;
    $('#tmSessionMeta').textContent = `${ticket.collectionName || 'DM collection'} · ${ticket.user.id}`;
    $('#tmSessionState').textContent = ticket.status === 'open'
        ? 'Unclaimed · Messages are stored until a staff member claims this ticket.'
        : ticket.status === 'claimed'
            ? `Claimed by ${ticket.claimedBy?.name || ticket.claimedBy?.id || 'staff'} · ${formatDate(ticket.claimedAt)}`
            : `Closed · ${ticket.closeReason || 'No reason provided'} · ${formatDate(ticket.closedAt)}`;
    const isOpen = normalizedStatus === 'open';
    const isClaimed = normalizedStatus === 'claimed';
    const ownsTicket = ticket.claimedBy?.id === state.access.userId;
    const manager = can('ticket.view.all', ticket.collectionId);
    // Closed tickets keep only the transcript action. Explicitly clear both
    // the hidden property and the visual class so stale state cannot make a
    // previously rendered action reappear after selecting another ticket.
    const setActionVisibility = (selector, visible) => {
        const action = $(selector);
        if (!action) return;
        action.hidden = !visible;
        action.classList.toggle('hidden', !visible);
    };
    setActionVisibility('#tmClaimTicket', !isClosed && isOpen && can('ticket.claim', ticket.collectionId));
    setActionVisibility('#tmTransferTicket', !isClosed && isClaimed && can('ticket.transfer', ticket.collectionId));
    setActionVisibility('#tmCloseTicket', !isClosed && ['open', 'claimed'].includes(normalizedStatus) && can('ticket.close', ticket.collectionId) && (manager || ownsTicket));
    $('#tmTranscriptTicket').hidden = !can('ticket.transcript', ticket.collectionId) || (!manager && !ownsTicket);
    // Managers can assist an open ticket before anybody claims it. Support
    // members still need to claim the conversation they reply to.
    $('#tmComposer').classList.toggle('hidden', isClosed || !can('ticket.reply', ticket.collectionId) || (!manager && (!isClaimed || !ownsTicket)));
    renderMessages();
}

function renderMessages({ scrollToBottom = true } = {}) {
    const host = $('#tmMessageList');
    if (!state.messages.length) {
        host.innerHTML = '<div class="tm-thread-start"><span>New private conversation</span><p>Messages from the member and your staff will appear here.</p></div>';
        return;
    }
    const older = state.messageCursor ? '<button type="button" class="tm-load-older" data-load-older>Load older messages</button>' : '';
    let previousDay = '';
    let previousAuthor = '';
    const rows = state.messages.map((message) => {
        const author = message.author || {};
        const system = message.direction === 'system';
        const attachmentHtml = (message.attachments || []).map((attachment) => {
            if (!attachment.available) return `<span class="tm-message__attachment">${escapeHtml(attachment.name || 'Attachment')} is unavailable</span>`;
            const url = `/api/guild/${guildId}/ticket-management/attachments/${encodeURIComponent(attachment.storageId || attachment.id)}`;
            if (String(attachment.contentType || '').startsWith('image/')) return `<a class="tm-message__image" data-tm-image-attachment href="${url}" data-attachment-name="${escapeHtml(attachment.name || 'Image attachment')}"><img src="${url}" alt="${escapeHtml(attachment.name || 'Image attachment')}"></a>`;
            return `<a class="tm-message__attachment" target="_blank" rel="noopener" href="${url}">↗ ${escapeHtml(attachment.name || 'Attachment')} · ${Number(attachment.size || 0)} bytes</a>`;
        }).join('');
        const date = new Date(message.createdAt);
        const day = Number.isFinite(date.getTime()) ? date.toLocaleDateString() : '';
        const authorKey = `${message.direction}:${author.id || author.name || ''}`;
        const compact = !system && previousAuthor === authorKey && previousDay === day;
        const separator = day && day !== previousDay ? `<div class="tm-date-separator"><span>${escapeHtml(day)}</span></div>` : '';
        previousDay = day || previousDay;
        previousAuthor = system ? '' : authorKey;
        if (system) return `${separator}<article class="tm-message is-system"><div class="tm-message__bubble"><p>${escapeHtml(message.content || '').replace(/\n/g, '<br>')}</p></div></article>`;
        return `${separator}<article class="tm-message is-${message.direction}${compact ? ' is-compact' : ''}">${compact ? '<span class="tm-message__time">' + escapeHtml(date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })) + '</span>' : `<img src="${escapeHtml(avatarFor(author))}" alt="">`}<div class="tm-message__bubble">${compact ? '' : `<header><strong>${escapeHtml(author.name || author.id || 'Unknown')}</strong>${message.direction === 'staff' ? '<span class="tm-staff-badge">Staff</span>' : ''}<time>${escapeHtml(formatDate(message.createdAt))}</time></header>`}<p>${message.deletedAt ? '<em>Message deleted</em>' : escapeHtml(message.content || '').replace(/\n/g, '<br>')}</p>${attachmentHtml}</div></article>`;
    }).join('');
    host.innerHTML = `<div class="tm-thread-start"><span>Conversation started</span><p>Private support with <strong>${escapeHtml(state.selectedTicket?.user?.name || 'Member')}</strong></p></div>${older}${rows}`;
    if (scrollToBottom) requestAnimationFrame(() => { host.scrollTop = host.scrollHeight; });
}

async function loadOlderMessages() {
    const ticket = state.selectedTicket;
    if (!ticket || !state.messageCursor) return;
    const host = $('#tmMessageList');
    const previousHeight = host.scrollHeight;
    const result = await api(`/api/guild/${guildId}/ticket-management/tickets/${ticket.id}/messages?limit=100&before=${encodeURIComponent(state.messageCursor)}`);
    state.messages = [...(result.messages || []), ...state.messages];
    state.messageCursor = result.nextCursor || null;
    renderMessages({ scrollToBottom: false });
    requestAnimationFrame(() => { host.scrollTop = host.scrollHeight - previousHeight; });
}

async function performCommand(type, payload = {}) {
    const ticket = state.selectedTicket;
    if (!ticket || state.pendingCommands.has(type)) return;
    const endpoints = { claim: 'claim', reply: 'messages', close: 'close', transfer: 'transfer', archive: 'archive' };
    const control = {
        claim: $('#tmClaimTicket'),
        reply: $('#tmComposer button[type="submit"]'),
        close: $('#tmCloseForm button[type="submit"]'),
        transfer: $('#tmTransferForm button[type="submit"]')
    }[type];
    state.pendingCommands.add(type);
    if (control) control.disabled = true;
    try {
        const data = await api(`/api/guild/${guildId}/ticket-management/tickets/${ticket.id}/${endpoints[type]}`, {
            method: 'POST',
            headers: { 'Idempotency-Key': randomRequestId(type) },
            body: JSON.stringify(payload)
        });
        toast(data.status === 'queued' || data.status === 'processing' ? 'Action queued. The live view will update automatically.' : 'Ticket updated.');
        await loadTickets();
    } finally {
        state.pendingCommands.delete(type);
        if (control) control.disabled = false;
    }
}

function formatFileSize(bytes) {
    const value = Number(bytes) || 0;
    return value >= 1024 * 1024 ? `${(value / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.ceil(value / 1024))} KB`;
}

function renderReplyFiles() {
    const host = $('#tmReplyFilesList');
    if (!host) return;
    host.innerHTML = state.replyFiles.map((file, index) => `<span class="tm-composer__file"><i>📎</i>${escapeHtml(file.name)} <small>${formatFileSize(file.size)}</small><button type="button" data-remove-reply-file="${index}" aria-label="Remove ${escapeHtml(file.name)}">×</button></span>`).join('');
}

async function uploadReplyAttachments(ticket, files) {
    const attachments = [];
    for (const file of files) {
        if (file.size > 8 * 1024 * 1024) throw new Error(`${file.name} is larger than the 8 MB attachment limit.`);
        const filename = encodeURIComponent(file.name || 'attachment');
        const result = await api(`/api/guild/${guildId}/ticket-management/tickets/${ticket.id}/attachments`, {
            method: 'POST',
            headers: {
                'Content-Type': file.type || 'application/octet-stream',
                'X-Ticket-Filename': filename,
                'Idempotency-Key': randomRequestId('attachment')
            },
            body: file
        });
        attachments.push(result.attachment);
    }
    return attachments;
}

function analyticsParams() {
    const params = new URLSearchParams();
    for (const [id, key] of [['tmAnalyticsCollection', 'collectionId'], ['tmAnalyticsStart', 'start'], ['tmAnalyticsEnd', 'end'], ['tmAnalyticsBucket', 'bucket']]) {
        const value = $(`#${id}`).value;
        if (value) params.set(key, value);
    }
    return params;
}

async function loadAnalytics() {
    if (!can('analytics.view')) return;
    const data = await api(`/api/guild/${guildId}/ticket-management/analytics?${analyticsParams()}`);
    state.analytics = data.analytics;
    renderAnalytics();
}

function renderAnalytics() {
    const data = state.analytics;
    if (!data) return;
    const totals = data.totals || {};
    for (const key of ['total', 'open', 'claimed', 'closed', 'dmFailed']) {
        $(`[data-stat="${key}"]`).textContent = String(totals[key] || 0);
    }
    $('[data-stat="firstResponse"]').textContent = formatDuration(totals.averageFirstResponseMs);
    renderAnalyticsTimeline(data.timeline || []);
    $('#tmCollectionBreakdown').innerHTML = (data.collections || []).length
        ? data.collections.map((entry) => `<article class="tm-breakdown-row"><header><strong>${escapeHtml(entry.collectionName)}</strong><span>${entry.total} total · ${entry.closed} closed</span></header><div class="tm-breakdown-row__track"><i style="width:${entry.total ? Math.round((entry.closed / entry.total) * 100) : 0}%"></i></div></article>`).join('')
        : '<div class="empty-state">No collection data in this range.</div>';
    const isManager = state.access?.isTicketOwner || state.access?.isGuildAdmin || state.access?.collections?.some((entry) => entry.permissions.includes('ticket.view.all'));
    $('#tmAnalyticsScopeHint').textContent = isManager
        ? 'All tickets and staff activity from the collections you manage.'
        : 'Only tickets you claimed or closed in your support collections.';
    $('#tmAnalyticsTicketsBody').innerHTML = (data.recent || []).length
        ? data.recent.map((ticket) => {
            const ticketId = String(ticket.id || '—');
            const member = {
                id: ticket.memberId,
                name: ticket.member || ticket.memberId || 'Unknown member',
                avatar: ticket.memberAvatar
            };
            const assigned = ticket.assignedStaff || null;
            const status = String(ticket.status || 'unknown');
            const resolution = ticket.status === 'closed'
                ? `<strong>${escapeHtml(ticket.closeReason || 'Closed')}</strong><small>${escapeHtml(ticket.closedBy ? `By ${ticket.closedBy} · ` : '')}${escapeHtml(formatDate(ticket.closedAt))}</small>`
                : '<span class="tm-muted">—</span>';
            return `
                <tr>
                    <td><div class="tm-ticket-meta"><strong title="${escapeHtml(ticketId)}">#${escapeHtml(ticketId.slice(-12))}</strong><small>${Number(ticket.messageCount) || 0} message${Number(ticket.messageCount) === 1 ? '' : 's'}</small></div></td>
                    <td><div class="tm-staff-cell tm-member-cell"><img src="${escapeHtml(avatarFor(member))}" alt=""><div><strong>${escapeHtml(member.name)}</strong><small>${escapeHtml(member.id || '—')}</small></div></div></td>
                    <td><strong>${escapeHtml(ticket.collectionName || 'DM collection')}</strong><small>${escapeHtml(ticket.collectionId || '—')}</small></td>
                    <td>${assigned ? `<strong>${escapeHtml(assigned)}</strong><small>${escapeHtml(ticket.assignedStaffId || '—')}</small>` : '<span class="tm-muted">Unassigned</span>'}</td>
                    <td><span class="tm-status ${escapeHtml(status)}">${escapeHtml(status)}</span></td>
                    <td>${escapeHtml(formatDate(ticket.openedAt))}</td>
                    <td>${escapeHtml(formatDate(ticket.updatedAt))}</td>
                    <td>${resolution}</td>
                </tr>
            `;
        }).join('')
        : '<tr><td colspan="8"><div class="empty-state">No tickets match your role scope in this range.</div></td></tr>';
    renderStaff();
}

function renderStaff() {
    const rows = state.analytics?.staff || [];
    const max = Math.max(1, ...rows.map((entry) => Number(entry.claimed || 0) + Number(entry.closed || 0)));
    $('#tmStaffChart').innerHTML = rows.length
        ? rows.slice(0, 12).map((entry) => {
            const total = Number(entry.claimed || 0) + Number(entry.closed || 0);
            return `<div class="tm-bar" title="${escapeHtml(entry.staffName || entry.staffId)} · ${total} handled"><b>${total}</b><i style="height:${Math.max(8, (total / max) * 180)}px"></i><small>${escapeHtml((entry.staffName || entry.staffId || 'Staff').slice(0, 12))}</small></div>`;
        }).join('')
        : '<div class="empty-state">No staff activity in this range.</div>';
    $('#tmStaffBody').innerHTML = rows.length ? rows.map((entry) => `<tr><td><div class="tm-staff-cell"><img src="${escapeHtml(avatarFor({ id: entry.staffId, avatar: entry.staffAvatar }))}" alt=""><div><strong>${escapeHtml(entry.staffName || entry.staffId)}</strong><small>${escapeHtml(entry.staffId)}</small></div></div></td><td>${escapeHtml(entry.collectionName)}</td><td>${entry.claimed}</td><td>${entry.closed}</td><td>${formatDuration(entry.averageFirstResponseMs)}</td><td>${formatDuration(entry.averageResolutionMs)}</td></tr>`).join('') : '<tr><td colspan="6"><div class="empty-state">No staff activity in this range.</div></td></tr>';
}

function renderCollections() {
    $('#tmCollectionCount').textContent = `${state.collections.length} collection${state.collections.length === 1 ? '' : 's'}`;
    const host = $('#tmCollectionGrid');
    if (!host) return;
    host.innerHTML = state.collections.length ? state.collections.map((item) => `
        <article class="tm-config-card"><div class="tm-config-card__body"><div class="tm-config-card__top"><h3>${escapeHtml(item.name)}</h3><span class="tm-status ${item.enabled ? 'claimed' : 'closed'}">${item.enabled ? 'enabled' : 'disabled'}</span></div><p>${escapeHtml(item.description || 'No description configured.')}</p><div class="tm-config-card__chips"><span class="tm-chip">${item.support_role_ids?.length || 0} support roles</span><span class="tm-chip">${item.manager_role_ids?.length || 0} manager roles</span><span class="tm-chip">Discord transcript log</span></div></div><div class="tm-config-card__actions"><button type="button" data-edit-collection="${item.id}">Edit</button><button type="button" data-toggle-collection="${item.id}">${item.enabled ? 'Disable' : 'Enable'}</button><button type="button" class="danger" data-delete-collection="${item.id}">Delete</button></div></article>`).join('') : '<div class="empty-state">Create your first standalone DM collection.</div>';
    renderPanelCollectionChecks();
}

function renderPanels() {
    $('#tmPanelCount').textContent = `${state.panels.length} panel${state.panels.length === 1 ? '' : 's'}`;
    const host = $('#tmPanelGrid');
    if (!host) return;
    host.innerHTML = state.panels.length ? state.panels.map((item) => `
        <article class="tm-config-card"><div class="tm-config-card__body"><div class="tm-config-card__top"><h3>${escapeHtml(item.name)}</h3><span class="tm-status claimed">${escapeHtml(item.trigger_type)}</span></div><p>${item.message_id ? `Published in channel ${escapeHtml(item.channel_id)}` : 'Saved draft · not published yet'}</p><div class="tm-config-card__chips"><span class="tm-chip">${item.collection_ids?.length || 0} collections</span><span class="tm-chip">${item.message_id ? 'Updates existing message' : 'Ready to publish'}</span></div></div><div class="tm-config-card__actions"><button type="button" data-edit-panel="${item.id}">Edit</button><button type="button" data-publish-panel="${item.id}">${item.message_id ? 'Update Discord' : 'Publish'}</button><button type="button" class="danger" data-delete-panel="${item.id}">Delete</button></div></article>`).join('') : '<div class="empty-state">No DM panels saved yet.</div>';
}

function roleHex(color) {
    const number = Number(color) || 0x7f8aa8;
    return `#${number.toString(16).padStart(6, '0')}`;
}

function renderRolePickers() {
    $$('[data-role-picker]').forEach((picker) => {
        const key = picker.dataset.rolePicker;
        const search = $('input[type="search"]', picker)?.value.toLowerCase() || '';
        const options = $('[data-picker-options]', picker);
        const selected = state.roleSelections[key];
        const roles = (state.resources.roles || []).filter((role) => !search || role.name.toLowerCase().includes(search));
        options.innerHTML = roles.map((role) => `<label class="tm-role-option"><input type="checkbox" value="${role.id}" ${selected.has(String(role.id)) ? 'checked' : ''}><i style="--role-color:${roleHex(role.color)}"></i><span>${escapeHtml(role.name)}</span></label>`).join('') || '<div class="empty-state">No roles found.</div>';
        const names = (state.resources.roles || []).filter((role) => selected.has(String(role.id))).map((role) => role.name);
        $('[data-picker-summary]', picker).textContent = names.length ? (names.length <= 2 ? names.join(', ') : `${names.length} roles selected`) : (key === 'allowed' ? 'Everyone' : 'No roles selected');
    });
}

function renderPanelCollectionChecks(selectedIds = null) {
    const selected = selectedIds || new Set($$('#tmPanelCollections input:checked').map((input) => input.value));
    $('#tmPanelCollections').innerHTML = state.collections.map((item) => `<label class="tm-collection-check"><input type="checkbox" value="${item.id}" ${selected.has(item.id) ? 'checked' : ''}><span>${escapeHtml(item.name)}</span></label>`).join('') || '<div class="empty-state">Create a DM collection first.</div>';
}

function openModal(name) {
    $(`#tm${name[0].toUpperCase()}${name.slice(1)}Modal`).hidden = false;
    document.body.style.overflow = 'hidden';
}

function closeModal(name) {
    const modal = $(`#tm${name[0].toUpperCase()}${name.slice(1)}Modal`);
    if (modal) modal.hidden = true;
    if (!$$('.tm-modal:not([hidden])').length) document.body.style.overflow = '';
}

function populateCollectionForm(item = null) {
    $('#tmCollectionId').value = item?.id || '';
    $('#tmCollectionModalTitle').textContent = item ? `Edit ${item.name}` : 'New collection';
    $('#tmCollectionName').value = item?.name || '';
    $('#tmCollectionDescription').value = item?.description || '';
    $('#tmCollectionEnabled').value = item?.enabled === false ? 'false' : 'true';
    $('#tmCollectionLogChannel').value = item?.log_channel_id || '';
    state.roleSelections.allowed = new Set((item?.allowed_role_ids || []).map(String));
    state.roleSelections.support = new Set((item?.support_role_ids || []).map(String));
    state.roleSelections.manager = new Set((item?.manager_role_ids || []).map(String));
    $('#tmOpeningTitle').value = item?.opening_message?.title || 'Ticket opened';
    $('#tmOpeningDescription').value = item?.opening_message?.description || 'Your ticket is open. A staff member will reply here soon.';
    $('#tmOpeningColor').value = item?.opening_message?.color || '#6874e8';
    $('#tmClaimedTitle').value = item?.claimed_message?.title || 'Ticket claimed';
    $('#tmClaimedDescription').value = item?.claimed_message?.description || '[staff] has claimed your ticket.';
    $('#tmClaimedColor').value = item?.claimed_message?.color || '#22c55e';
    $('#tmClosedTitle').value = item?.closed_message?.title || 'Ticket closed';
    $('#tmClosedDescription').value = item?.closed_message?.description || 'Your ticket has been closed.\nReason: [reason]';
    $('#tmClosedColor').value = item?.closed_message?.color || '#ef4444';
    renderRolePickers();
    openModal('collection');
}

function collectionPayload() {
    return {
        name: $('#tmCollectionName').value,
        description: $('#tmCollectionDescription').value,
        enabled: $('#tmCollectionEnabled').value === 'true',
        allowed_role_ids: [...state.roleSelections.allowed],
        support_role_ids: [...state.roleSelections.support],
        manager_role_ids: [...state.roleSelections.manager],
        log_channel_id: $('#tmCollectionLogChannel').value || null,
        opening_message: { title: $('#tmOpeningTitle').value, description: $('#tmOpeningDescription').value, color: $('#tmOpeningColor').value },
        claimed_message: { title: $('#tmClaimedTitle').value, description: $('#tmClaimedDescription').value, color: $('#tmClaimedColor').value },
        closed_message: { title: $('#tmClosedTitle').value, description: $('#tmClosedDescription').value, color: $('#tmClosedColor').value }
    };
}

function populatePanelForm(item = null) {
    $('#tmPanelId').value = item?.id || '';
    $('#tmPanelModalTitle').textContent = item ? `Edit ${item.name}` : 'New DM panel';
    $('#tmPanelName').value = item?.name || '';
    $('#tmPanelChannel').value = item?.channel_id || '';
    $('#tmPanelType').value = item?.trigger_type || 'button';
    $('#tmPanelButtonStyle').value = item?.button_style || 'Primary';
    $('#tmPanelPlaceholder').value = item?.placeholder || 'Choose a department';
    $('#tmPanelContent').value = item?.content || '';
    $('#tmPanelEmbedTitle').value = item?.embed?.title || '';
    $('#tmPanelEmbedDescription').value = item?.embed?.description || '';
    const color = Number(item?.embed?.color);
    $('#tmPanelEmbedColor').value = Number.isFinite(color) ? `#${color.toString(16).padStart(6, '0')}` : '#6874e8';
    $('#tmPanelEmbedThumbnail').value = item?.embed?.thumbnail?.url || '';
    $('#tmPanelEmbedImage').value = item?.embed?.image?.url || '';
    $('#tmPanelEmbedFooter').value = item?.embed?.footer?.text || '';
    renderPanelCollectionChecks(new Set((item?.collection_ids || []).map(String)));
    openModal('panel');
}

function panelPayload() {
    return {
        name: $('#tmPanelName').value,
        channel_id: $('#tmPanelChannel').value,
        trigger_type: $('#tmPanelType').value,
        button_style: $('#tmPanelButtonStyle').value,
        placeholder: $('#tmPanelPlaceholder').value,
        collection_ids: $$('#tmPanelCollections input:checked').map((input) => input.value),
        content: $('#tmPanelContent').value,
        embed: {
            title: $('#tmPanelEmbedTitle').value,
            description: $('#tmPanelEmbedDescription').value,
            color: $('#tmPanelEmbedColor').value,
            thumbnail: $('#tmPanelEmbedThumbnail').value,
            image: $('#tmPanelEmbedImage').value,
            footer: $('#tmPanelEmbedFooter').value
        }
    };
}

async function reloadConfiguration() {
    const data = await api(`/api/guild/${guildId}/ticket-management/bootstrap`);
    state.access = data.access;
    state.collections = data.collections || [];
    state.panels = data.panels || [];
    fillCollectionFilters();
    renderCollections();
    renderPanels();
}

function connectEvents() {
    state.eventSource?.close();
    const source = new EventSource(`/api/guild/${guildId}/ticket-management/events`);
    state.eventSource = source;
    source.addEventListener('open', () => {
        $('#tmConnection').classList.remove('is-offline');
        $('span', $('#tmConnection')).textContent = 'Live updates connected';
        loadTickets().catch(() => null);
    });
    source.addEventListener('error', () => {
        $('#tmConnection').classList.add('is-offline');
        $('span', $('#tmConnection')).textContent = 'Reconnecting live updates…';
    });
    source.addEventListener('access-revoked', () => {
        source.close();
        window.location.href = '/dashboard?view=tickets';
    });
    source.addEventListener('ticket-update', (event) => {
        const payload = JSON.parse(event.data || '{}');
        clearTimeout(state.refreshTimer);
        state.refreshTimer = setTimeout(async () => {
            try {
                if (payload.type === 'command.failed') {
                    toast('A queued ticket action failed. The live ticket state has been refreshed.', 'error');
                }
                if (payload.type === 'rbac.changed') await loadBootstrap();
                await loadTickets();
                if (state.activeTab === 'analytics' || state.activeTab === 'staff') await loadAnalytics();
            } catch (error) {
                console.warn('[ticket-management] Live refresh failed:', error);
            }
        }, 180);
    });
}

function bindEvents() {
    $$('[data-tm-tab]').forEach((button) => button.addEventListener('click', () => setTab(button.dataset.tmTab)));
    $('#tmBack').addEventListener('click', () => { window.location.href = '/dashboard?view=tickets'; });
    $('#tmRefreshTickets').addEventListener('click', () => loadTickets().catch(showError));
    $('#tmTicketCollection').addEventListener('change', () => { state.ticketPage = 1; loadTickets({ preserveSelection: false }).catch(showError); });
    $('#tmTicketStatus').addEventListener('change', () => { state.ticketPage = 1; loadTickets({ preserveSelection: false }).catch(showError); });
    let searchTimer;
    $('#tmTicketSearch').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { state.ticketPage = 1; loadTickets({ preserveSelection: false }).catch(showError); }, 320); });
    $('#tmTicketPrev').addEventListener('click', () => { if (state.ticketPage > 1) { state.ticketPage -= 1; loadTickets().catch(showError); } });
    $('#tmTicketNext').addEventListener('click', () => { if (state.ticketPage < state.ticketPages) { state.ticketPage += 1; loadTickets().catch(showError); } });
    $('#tmTicketList').addEventListener('click', (event) => { const card = event.target.closest('[data-ticket-id]'); if (card) loadSession(card.dataset.ticketId).catch(showError); });
    $('#tmMessageList').addEventListener('click', (event) => {
        const imageAttachment = event.target.closest('[data-tm-image-attachment]');
        if (imageAttachment) {
            event.preventDefault();
            openAttachmentViewer(imageAttachment.href, imageAttachment.dataset.attachmentName || 'Image attachment');
            return;
        }
        if (event.target.closest('[data-load-older]')) loadOlderMessages().catch(showError);
    });
    $('#tmClaimTicket').addEventListener('click', () => performCommand('claim').catch(showError));
    $('#tmCloseTicket').addEventListener('click', () => openModal('close'));
    $('#tmTransferTicket').addEventListener('click', () => openModal('transfer'));
    $('#tmTranscriptTicket').addEventListener('click', () => { if (state.selectedTicket) window.open(`/api/guild/${guildId}/ticket-management/tickets/${state.selectedTicket.id}/transcript`, '_blank', 'noopener'); });
    $('#tmReplyFiles').addEventListener('change', (event) => {
        const next = [...(event.target.files || [])];
        const tooLarge = next.find((file) => file.size > 8 * 1024 * 1024);
        if (tooLarge) {
            event.target.value = '';
            return showError(new Error(`${tooLarge.name} is larger than the 8 MB attachment limit.`));
        }
        state.replyFiles = next.slice(0, 10);
        renderReplyFiles();
    });
    $('#tmReplyFilesList').addEventListener('click', (event) => {
        const button = event.target.closest('[data-remove-reply-file]');
        if (!button) return;
        state.replyFiles.splice(Number(button.dataset.removeReplyFile), 1);
        $('#tmReplyFiles').value = '';
        renderReplyFiles();
    });
    $('#tmComposer').addEventListener('submit', async (event) => {
        event.preventDefault();
        const ticket = state.selectedTicket;
        const content = $('#tmReplyContent').value.trim();
        if (!ticket || (!content && !state.replyFiles.length)) return;
        try {
            const attachments = await uploadReplyAttachments(ticket, state.replyFiles);
            await performCommand('reply', { content, attachments });
            $('#tmReplyContent').value = '';
            $('#tmReplyFiles').value = '';
            state.replyFiles = [];
            renderReplyFiles();
        } catch (error) { showError(error); }
    });
    $('#tmCloseForm').addEventListener('submit', async (event) => { event.preventDefault(); try { await performCommand('close', { reason: $('#tmCloseReason').value }); closeModal('close'); $('#tmCloseReason').value = ''; } catch (error) { showError(error); } });
    $('#tmTransferForm').addEventListener('submit', async (event) => { event.preventDefault(); try { await performCommand('transfer', { staffUserId: $('#tmTransferStaffId').value }); closeModal('transfer'); $('#tmTransferStaffId').value = ''; } catch (error) { showError(error); } });
    $('#tmRefreshAnalytics').addEventListener('click', () => loadAnalytics().catch(showError));
    $('#tmRefreshStaff').addEventListener('click', () => loadAnalytics().catch(showError));
    $$('[data-modal-close]').forEach((button) => button.addEventListener('click', () => closeModal(button.dataset.modalClose)));
    $$('[data-tm-image-viewer-close]').forEach((button) => button.addEventListener('click', closeAttachmentViewer));
    $$('[data-tm-image-viewer-zoom]').forEach((button) => button.addEventListener('click', () => {
        const action = button.dataset.tmImageViewerZoom;
        if (action === 'reset') return resetAttachmentViewerView();
        setAttachmentViewerZoom(action === 'in' ? attachmentViewerZoom + 0.25 : attachmentViewerZoom - 0.25);
    }));
    attachmentViewerViewport?.addEventListener('wheel', (event) => {
        event.preventDefault();
        setAttachmentViewerZoom(attachmentViewerZoom + (event.deltaY < 0 ? 0.15 : -0.15));
    }, { passive: false });
    attachmentViewerViewport?.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || !attachmentViewerImage?.src) return;
        attachmentViewerDrag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originX: attachmentViewerPan.x, originY: attachmentViewerPan.y };
        attachmentViewerViewport.setPointerCapture?.(event.pointerId);
        attachmentViewerViewport.classList.add('is-panning');
        event.preventDefault();
    });
    attachmentViewerViewport?.addEventListener('pointermove', (event) => {
        if (!attachmentViewerDrag || event.pointerId !== attachmentViewerDrag.pointerId) return;
        attachmentViewerPan = {
            x: attachmentViewerDrag.originX + event.clientX - attachmentViewerDrag.startX,
            y: attachmentViewerDrag.originY + event.clientY - attachmentViewerDrag.startY
        };
        renderAttachmentViewerImage();
    });
    const stopAttachmentPan = (event) => {
        if (!attachmentViewerDrag || (event?.pointerId != null && event.pointerId !== attachmentViewerDrag.pointerId)) return;
        if (attachmentViewerDrag?.pointerId != null) attachmentViewerViewport?.releasePointerCapture?.(attachmentViewerDrag.pointerId);
        attachmentViewerDrag = null;
        attachmentViewerViewport?.classList.remove('is-panning');
    };
    attachmentViewerViewport?.addEventListener('pointerup', stopAttachmentPan);
    attachmentViewerViewport?.addEventListener('pointercancel', stopAttachmentPan);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !attachmentViewer?.hidden) closeAttachmentViewer();
    });
}

async function bootstrap() {
    if (!guildId || !/^\d{15,22}$/.test(guildId)) {
        window.location.href = '/dashboard?view=tickets';
        return;
    }
    const { user } = await bootstrapGlobal({ route: 'dashboard', requireAuth: true });
    if (!user) return;
    state.user = user;
    initManagementSelects();
    bindEvents();
    await loadBootstrap();
    const today = new Date();
    const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    $('#tmAnalyticsEnd').value = today.toISOString().slice(0, 10);
    $('#tmAnalyticsStart').value = monthAgo.toISOString().slice(0, 10);
    await Promise.all([
        loadTickets({ preserveSelection: false }),
        can('analytics.view') ? loadAnalytics() : Promise.resolve()
    ]);
    connectEvents();
}

window.addEventListener('beforeunload', () => state.eventSource?.close());
bootstrap().catch(showError);
