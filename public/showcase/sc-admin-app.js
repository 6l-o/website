/**
 * Showcase Admin Panel JavaScript (guild-scoped)
 * Ported from viceshow admin-app.js — all API calls use scFetch/scFetchJSON
 */

// State
let users = [];
let roles = [];
let applications = [];
let appTemplates = [];
let settings = {};
let eventLogs = [];
let vacationRequests = [];
let resignationRequests = [];
let currentTab = 'users';
let isSuperAdmin = false;
let isLimitedAdmin = false;
let currentUserPermissions = {};

// Pagination state
let usersPage = 1;
let applicationsPage = 1;
let eventLogsPage = 1;
const ITEMS_PER_PAGE = 20;

// Image upload constants
const IMAGE_UPLOAD_ENDPOINT = 'https://api.imgbb.com/1/upload?key=52b007523f9da40d532e57a3a52b84be'; 
const IMAGE_MAX_SIZE = 8 * 1024 * 1024;
const IMAGE_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];

// DOM Elements
const sidebar = document.getElementById('sidebar');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const sidebarAvatar = document.getElementById('sidebarAvatar');
const sidebarUserName = document.getElementById('sidebarUserName');

// Modals
const userModal = document.getElementById('userModal');
const roleModal = document.getElementById('roleModal');
const assignRoleModal = document.getElementById('assignRoleModal');
const applicationModal = document.getElementById('applicationModal');

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    // Wait for sc-app.js to finish loading settings & applying theme
    if (window.scSettingsReady) await window.scSettingsReady;
    await checkAdminAccess();
    await loadAllData();
    initTabs();
    initModals();
    initEventListeners();
    hideLoader();
});

// ===== Access Check =====
async function checkAdminAccess() {
    try {
        const user = await scFetchJSON('/me');
        currentUserPermissions = user.permissions || {};

        const hasAdminUsersPermission = currentUserPermissions.canAccessAdminUsers === true;
        const hasApplicationsPermission = currentUserPermissions.canAccessApplications === true;
        const hasManageRulesPermission = currentUserPermissions.canManageRules === true;
        const hasAccessRulesPermission = currentUserPermissions.canAccessRules === true;
        const hasManageVacationsPermission = currentUserPermissions.canManageVacations === true;
        const hasManageResignationsPermission = currentUserPermissions.canManageResignations === true;
        const hasDeleteUsersPermission = currentUserPermissions.canDeleteUsers === true;
        const hasReviewApplicationsPermission = currentUserPermissions.canReviewApplications === true;

        const hasAnyAdminPermission = user.isAdmin
            || hasAdminUsersPermission
            || hasApplicationsPermission
            || hasReviewApplicationsPermission
            || hasManageVacationsPermission
            || hasManageResignationsPermission
            || hasManageRulesPermission
            || hasAccessRulesPermission
            || hasDeleteUsersPermission;

        if (!hasAnyAdminPermission) {
            scNavigate('dashboard');
            return;
        }

        isLimitedAdmin = !user.isAdmin;

        if (sidebarAvatar) sidebarAvatar.src = user.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png';
        if (sidebarUserName) sidebarUserName.textContent = user.username;

        isSuperAdmin = user.isSuperAdmin === true;
        if (isSuperAdmin) {
            const devsTab = document.getElementById('devsTab');
            if (devsTab) devsTab.classList.remove('hidden');
        }

        if (isLimitedAdmin) {
            const rolesTab = document.querySelector('[data-tab="roles"]');
            const applicationsTab = document.querySelector('[data-tab="applications"]');
            const settingsTab = document.querySelector('[data-tab="settings"]');
            const usersTab = document.querySelector('[data-tab="users"]');
            const clothingTab = document.querySelector('[data-tab="clothing"]');
            const showcaseTab = document.querySelector('[data-tab="showcase"]');
            const customizeTab = document.querySelector('[data-tab="customize"]');
            const eventLogsTab = document.querySelector('[data-tab="eventlogs"]');
            const devsTab = document.getElementById('devsTab');
            const departmentsTab = document.getElementById('departmentsTab');
            const rulesTab = document.getElementById('rulesTab');
            const vacationsTab = document.getElementById('vacationsTab');
            const resignationsTab = document.getElementById('resignationsTab');

            if (rolesTab) rolesTab.classList.add('hidden');
            if (applicationsTab && !hasApplicationsPermission && !hasReviewApplicationsPermission) applicationsTab.classList.add('hidden');
            if (settingsTab) settingsTab.classList.add('hidden');
            if (usersTab && !hasAdminUsersPermission && !hasDeleteUsersPermission) usersTab.classList.add('hidden');
            if (clothingTab) clothingTab.classList.add('hidden');
            if (showcaseTab) showcaseTab.classList.add('hidden');
            if (customizeTab) customizeTab.classList.add('hidden');
            if (eventLogsTab) eventLogsTab.classList.add('hidden');
            if (devsTab) devsTab.classList.add('hidden');
            if (departmentsTab) departmentsTab.classList.add('hidden');
            if (rulesTab && !hasManageRulesPermission && !hasAccessRulesPermission) rulesTab.classList.add('hidden');
            if (vacationsTab && !hasManageVacationsPermission) vacationsTab.classList.add('hidden');
            if (resignationsTab && !hasManageResignationsPermission) resignationsTab.classList.add('hidden');

            document.getElementById('sidebarAnalyticsSection')?.classList.add('hidden');

            // Navigate to the first visible tab
            const firstVisible = document.querySelector('.tab-btn:not(.hidden)');
            if (firstVisible) {
                switchTab(firstVisible.dataset.tab);
            }
        }
    } catch (err) {
        scNavigate('');
    }
}

// Permission helpers
function canAccessAdminUsers() {
    if (isSuperAdmin || !isLimitedAdmin) return true;
    return currentUserPermissions.canAccessAdminUsers === true;
}
function canDeleteUsers() {
    if (isSuperAdmin || !isLimitedAdmin) return true;
    return currentUserPermissions.canDeleteUsers === true;
}
function canAccessApplications() {
    if (isSuperAdmin || !isLimitedAdmin) return true;
    return currentUserPermissions.canAccessApplications === true;
}
function canReviewApplications() {
    if (isSuperAdmin || !isLimitedAdmin) return true;
    return currentUserPermissions.canReviewApplications === true;
}
function canManageRules() {
    if (isSuperAdmin || !isLimitedAdmin) return true;
    return currentUserPermissions.canManageRules === true;
}

// ===== Data Loading =====
let staffCategories = [];

async function loadStaffCategories() {
    try {
        const data = await scFetchJSON('/customize/staff-categories');
        staffCategories = data.categories || [];
        const select = document.getElementById('userStaffCategory');
        if (!select) return;
        const current = select.value;
        select.innerHTML = '<option value="none">None</option>' +
            staffCategories.map(c => `<option value="${c.key}">${c.label}</option>`).join('');
        if (current) select.value = current;
    } catch (err) { console.error('Failed to load staff categories:', err); }
}

async function loadAllData() {
    const requests = [loadStaffCategories()];
    if (!isLimitedAdmin || canAccessAdminUsers()) requests.push(loadUsers());
    if (!isLimitedAdmin || canAccessApplications()) requests.push(loadApplications());
    if (!isLimitedAdmin) {
        requests.push(loadRoles());
        requests.push(loadSettings());
        requests.push(loadAppTemplates());
        requests.push(loadDepartments());
        requests.push(loadVacationRequests());
        requests.push(loadResignationRequests());
    }
    if (!isLimitedAdmin || canManageRules()) requests.push(loadAdminRules());
    await Promise.all(requests);
    renderCurrentTab();
}

let currentEarningsPeriod = 'all';

async function loadUsers() {
    try {
        const period = currentEarningsPeriod;
        let url = `/admin/users?earningsPeriod=${period}&limit=1000`;
        if (period === 'custom') {
            const startDate = document.getElementById('customStartDate')?.value;
            const endDate = document.getElementById('customEndDate')?.value;
            if (startDate) url += `&customStart=${startDate}`;
            if (endDate) url += `&customEnd=${endDate}`;
        }
        const data = await scFetchJSON(url);
        users = data.users || data;
    } catch (err) {
        console.error('Failed to load users:', err);
    }
}

async function loadRoles() {
    try {
        const data = await scFetchJSON('/admin/roles');
        roles = data.roles || data || [];
        populateRoleFilters();
    } catch (err) {
        console.error('Failed to load roles:', err);
    }
}

async function loadApplications() {
    try {
        const data = await scFetchJSON('/admin/applications?limit=1000');
        applications = data.applications || data || [];
        updatePendingCount();
    } catch (err) {
        console.error('Failed to load applications:', err);
    }
}

// ===== Week Config State =====
let weekConfigAllMonths = {};   // { "2026-04": [{name, startDay, endDay}, ...], ... }
let wcDefaultConfig     = null;
let wcSelectedMonthKey  = (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}`; })();

const DEFAULT_WEEK_CONFIG_CLIENT = [
    { name: 'Week 1', startDay: 1,  endDay: 7  },
    { name: 'Week 2', startDay: 8,  endDay: 14 },
    { name: 'Week 3', startDay: 15, endDay: 21 },
    { name: 'Week 4', startDay: 22, endDay: 28 },
    { name: 'Week 5', startDay: 29, endDay: 31 }
];

function getDefaultWeekConfig() { return (wcDefaultConfig && wcDefaultConfig.length > 0) ? wcDefaultConfig : DEFAULT_WEEK_CONFIG_CLIENT; }
function getEffectiveWeekConfigForMonth(key) { const s = weekConfigAllMonths[key]; return (s && s.length > 0) ? s : getDefaultWeekConfig(); }
function getEffectiveWeekConfig() { return getEffectiveWeekConfigForMonth(wcSelectedMonthKey); }
function getDeptEffectiveWeekConfig(year, month) { return getEffectiveWeekConfigForMonth(`${year}-${String(month).padStart(2,'0')}`); }

// ===== WEEK CONFIG HELPERS =====
function dayToDateValue(day, yearMonthKey) {
    const [y, m] = (yearMonthKey || wcSelectedMonthKey).split('-');
    return `${y}-${m}-${String(day).padStart(2,'0')}`;
}
function dateValueToDay(val) { if (!val) return NaN; return parseInt(val.split('-')[2], 10); }

function escapeHtml(text) { if (!text) return ''; return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function buildWcMonthOptions() {
    const now = new Date(); let html = '';
    for (let offset = -3; offset <= 3; offset++) {
        const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
        const y = d.getFullYear(); const m = d.getMonth() + 1;
        const key = `${y}-${String(m).padStart(2,'0')}`;
        const label = d.toLocaleString('en', { month: 'short' });
        const hasCustom = !!(weekConfigAllMonths[key] && weekConfigAllMonths[key].length > 0);
        const active = key === wcSelectedMonthKey ? ' active' : '';
        html += `<button class="wc-month-pill${active}" onclick="wcChangeMonth('${key}')">${hasCustom ? '<span class="wc-month-dot"></span>' : ''}${label}</button>`;
    }
    return html;
}

function renderWeekConfigSettings() {
    const container = document.getElementById('weekConfigList');
    if (!container) return;
    const config = getEffectiveWeekConfig();
    const isCustom = !!(weekConfigAllMonths[wcSelectedMonthKey] && weekConfigAllMonths[wcSelectedMonthKey].length > 0);
    const [selYear, selMon] = wcSelectedMonthKey.split('-');
    const monthLabel = new Date(+selYear, +selMon - 1, 1).toLocaleString('en', { month: 'long', year: 'numeric' });
    const statusText = isCustom ? `Custom config saved for ${monthLabel}` : `Using default config for ${monthLabel}`;
    container.innerHTML = `
        <div class="wc-month-selector">
            <div class="wc-month-selector-header">
                <label class="form-label" style="margin:0;">Editing month</label>
                <span class="wc-month-status ${isCustom ? 'custom' : ''}">
                    <span class="wc-status-dot ${isCustom ? 'custom' : 'default'}"></span>
                    ${statusText}
                    ${isCustom ? `<button class="wc-clear-btn" onclick="wcClearMonth('${wcSelectedMonthKey}')">Clear</button>` : ''}
                </span>
            </div>
            <div class="wc-month-pills">${buildWcMonthOptions()}</div>
        </div>
        <div id="wcWeekRows">${config.map((w, i) => buildWcWeekRow(w, i)).join('')}</div>`;
}

function buildWcWeekRow(w, i) {
    return `
    <div class="week-config-row" data-index="${i}">
        <div class="wc-row-header">
            <div style="display:flex;align-items:center;gap:0.75rem;flex:1;min-width:0;">
                <span class="wc-week-badge">W${i+1}</span>
                <input type="text" class="form-input wc-name" value="${escapeHtml(w.name)}" maxlength="40"
                       placeholder="Week ${i+1}" oninput="syncWeekConfigName(${i}, this.value)">
            </div>
            <button class="btn btn-danger btn-sm" onclick="removeWeekConfigRow(${i})" title="Remove week">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
        </div>
        <div class="wc-date-inputs">
            <div class="wc-date-field">
                <label class="form-label">From Day</label>
                <input type="date" class="form-input wc-start-date" value="${dayToDateValue(w.startDay)}"
                       min="${wcSelectedMonthKey}-01" max="${wcSelectedMonthKey}-31"
                       onchange="syncWeekConfigDates(${i})">
            </div>
            <div class="wc-date-arrow"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg></div>
            <div class="wc-date-field">
                <label class="form-label">To Day</label>
                <input type="date" class="form-input wc-end-date" value="${dayToDateValue(w.endDay)}"
                       min="${wcSelectedMonthKey}-01" max="${wcSelectedMonthKey}-31"
                       onchange="syncWeekConfigDates(${i})">
            </div>
            <div class="wc-day-summary">Day <strong>${w.startDay}</strong> → <strong>${w.endDay}</strong></div>
        </div>
    </div>`;
}

function wcChangeMonth(key) { wcSelectedMonthKey = key; renderWeekConfigSettings(); }

async function wcClearMonth(key) {
    if (!confirm(`Clear custom config for ${key} and revert to default?`)) return;
    delete weekConfigAllMonths[key];
    const [y, m] = key.split('-').map(Number);
    await scFetch('/admin/week-config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ year: y, month: m, weekConfig: [] }) }).catch(() => {});
    renderWeekConfigSettings();
    showNotification(`Custom config for ${key} cleared.`, 'success');
}

function syncWeekConfigDates(idx) {
    const rows = document.querySelectorAll('#wcWeekRows .week-config-row');
    const row = rows[idx]; if (!row) return;
    const startDay = dateValueToDay(row.querySelector('.wc-start-date').value);
    const endDay   = dateValueToDay(row.querySelector('.wc-end-date').value);
    const summary = row.querySelector('.wc-day-summary');
    if (summary) summary.innerHTML = `Day <strong>${isNaN(startDay)?'?':startDay}</strong> → <strong>${isNaN(endDay)?'?':endDay}</strong>`;
    const config = getEffectiveWeekConfig();
    if (config[idx]) {
        if (!isNaN(startDay)) config[idx].startDay = startDay;
        if (!isNaN(endDay))   config[idx].endDay   = endDay;
        weekConfigAllMonths[wcSelectedMonthKey] = config;
    }
}

function syncWeekConfigName(idx, value) {
    const config = getEffectiveWeekConfig();
    if (config[idx]) { config[idx].name = value; weekConfigAllMonths[wcSelectedMonthKey] = config; }
}

function addWeekConfigRow() {
    const config = JSON.parse(JSON.stringify(getEffectiveWeekConfig()));
    const last = config[config.length - 1];
    const newStart = last ? Math.min(last.endDay + 1, 31) : 1;
    const newEnd = Math.min(newStart + 6, 31);
    config.push({ name: `Week ${config.length + 1}`, startDay: newStart, endDay: newEnd });
    weekConfigAllMonths[wcSelectedMonthKey] = config;
    renderWeekConfigSettings();
}

function removeWeekConfigRow(idx) {
    const config = JSON.parse(JSON.stringify(getEffectiveWeekConfig()));
    if (config.length <= 1) { showNotification('You must have at least one week.', 'danger'); return; }
    config.splice(idx, 1);
    weekConfigAllMonths[wcSelectedMonthKey] = config;
    renderWeekConfigSettings();
}

async function saveWeekConfig() {
    const rows = document.querySelectorAll('#wcWeekRows .week-config-row');
    const config = []; let valid = true;
    rows.forEach((row, i) => {
        const name     = row.querySelector('.wc-name').value.trim() || `Week ${i+1}`;
        const startDay = dateValueToDay(row.querySelector('.wc-start-date').value);
        const endDay   = dateValueToDay(row.querySelector('.wc-end-date').value);
        if (isNaN(startDay) || isNaN(endDay) || startDay < 1 || endDay > 31 || startDay > endDay) valid = false;
        config.push({ name, startDay, endDay });
    });
    if (!valid) { showNotification('Invalid week ranges. Ensure start ≤ end and values are 1–31.', 'danger'); return; }
    const [year, month] = wcSelectedMonthKey.split('-').map(Number);
    const statusEl = document.getElementById('weekConfigStatus');
    try {
        const res = await scFetch('/admin/week-config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ year, month, weekConfig: config }) });
        if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Save failed'); }
        weekConfigAllMonths[wcSelectedMonthKey] = config;
        renderWeekConfigSettings();
        if (statusEl) { statusEl.textContent = `✓ Saved for ${wcSelectedMonthKey}`; setTimeout(() => { statusEl.textContent = ''; }, 3000); }
        showNotification(`Week config saved for ${wcSelectedMonthKey}!`, 'success');
    } catch (err) {
        console.error('saveWeekConfig:', err);
        if (statusEl) statusEl.textContent = '✗ Error saving';
        showNotification('Failed to save week config: ' + err.message, 'danger');
    }
}

async function resetWeekConfigToDefault() {
    if (!confirm(`Reset week config for ${wcSelectedMonthKey} to default?`)) return;
    delete weekConfigAllMonths[wcSelectedMonthKey];
    const [year, month] = wcSelectedMonthKey.split('-').map(Number);
    await scFetch('/admin/week-config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ year, month, weekConfig: [] }) }).catch(() => {});
    renderWeekConfigSettings();
    showNotification(`Reset to default for ${wcSelectedMonthKey}.`, 'success');
}

async function loadWeekConfig() {
    try {
        const data = await scFetchJSON('/admin/week-config');
        weekConfigAllMonths = data.weekConfigMonthly || {};
        wcDefaultConfig     = data.defaultConfig    || null;
    } catch (err) { console.error('Failed to load week config:', err); }
}

async function loadSettings() {
    try {
        const data = await scFetchJSON('/admin/settings');
        settings = data.settings || data || {};
    } catch (err) {
        console.error('Failed to load settings:', err);
    }
    await loadWeekConfig();
}

// ===== Tabs =====
function initTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
}

function switchTab(tab) {
    if (isLimitedAdmin) {
        if (tab === 'users' && !canAccessAdminUsers()) return;
        if (tab === 'applications' && !canAccessApplications()) return;
        if (!['users', 'applications'].includes(tab)) return;
    }
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tab));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.toggle('active', content.id === `${tab}-tab`));
    renderCurrentTab();
}

function renderCurrentTab() {
    if (isLimitedAdmin) {
        if (currentTab === 'users' && !canAccessAdminUsers()) currentTab = canAccessApplications() ? 'applications' : 'users';
        if (currentTab === 'applications' && !canAccessApplications()) currentTab = canAccessAdminUsers() ? 'users' : 'applications';
    }
    switch (currentTab) {
        case 'users': renderUsersTable(); break;
        case 'roles': renderRolesList(); break;
        case 'applications': renderApplicationsList(); break;
        case 'settings': renderSettings(); break;
        case 'devs': renderDevsSettings(); break;
        case 'eventlogs': loadEventLogs(); break;
        case 'clothing': renderClothingTab(); break;
        case 'showcase': renderShowcaseTab(); break;
        case 'customize': renderCustomizeTab(); break;
        case 'departments': renderDepartmentsGrid(); break;
        case 'vacations': renderVacationsTable(); break;
        case 'resignations': renderResignationsTable(); break;
        case 'rules': renderAdminRules(); break;
    }
}

// ===== Users =====
function renderUsersTable() {
    const tbody = document.getElementById('usersTableBody');
    const search = document.getElementById('userSearch').value.toLowerCase();
    const statusFilter = document.getElementById('userStatusFilter').value;
    const roleFilter = document.getElementById('userRoleFilter').value;
    const isFiltered = currentEarningsPeriod !== 'all';

    let filtered = users.filter(user => {
        const matchSearch = !search || user.username?.toLowerCase().includes(search) || user.discordId?.includes(search);
        const matchStatus = !statusFilter || user.status === statusFilter;
        const matchRole = !roleFilter || user.roles?.some(r => (r._id || r.id) === roleFilter);
        return matchSearch && matchStatus && matchRole;
    });

    filtered.sort((a, b) => {
        if (!a.roles?.length && !b.roles?.length) return 0;
        if (!a.roles?.length) return 1;
        if (!b.roles?.length) return -1;
        return Math.min(...a.roles.map(r => r.order ?? 999)) - Math.min(...b.roles.map(r => r.order ?? 999));
    });

    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE) || 1;
    if (usersPage > totalPages) usersPage = totalPages;
    if (usersPage < 1) usersPage = 1;
    const startIndex = (usersPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const paginatedUsers = filtered.slice(startIndex, endIndex);

    const startNum = totalItems > 0 ? startIndex + 1 : 0;
    const endNum = Math.min(endIndex, totalItems);
    document.getElementById('usersTableInfo').textContent = `Showing ${startNum}-${endNum} of ${totalItems} users`;
    document.getElementById('usersPageInfo').textContent = `Page ${usersPage} of ${totalPages}`;

    const prevBtn = document.getElementById('usersPrevBtn');
    const nextBtn = document.getElementById('usersNextBtn');
    if (prevBtn) prevBtn.disabled = usersPage <= 1;
    if (nextBtn) nextBtn.disabled = usersPage >= totalPages;

    if (paginatedUsers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted" style="padding:40px;">No users found</td></tr>';
        return;
    }

    tbody.innerHTML = paginatedUsers.map(user => {
        const displayHours = user.dutyHours || 0;
        const displayEarnings = user.earnings || 0;
        const totalHours = user.totalDutyHours || user.dutyHours || 0;
        const totalEarnings = user.totalEarnings || user.earnings || 0;
        const hoursTitle = isFiltered ? `Total: ${formatDutyHours(totalHours)}` : '';
        const earningsTitle = isFiltered ? `Total: $${totalEarnings.toFixed(2)}` : '';

        return `
        <tr>
            <td>
                <div class="user-cell">
                    <img src="${user.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png'}" alt="">
                    <div class="user-cell-info">
                        <span class="user-cell-name">${user.username || 'Unknown'}${user.isAdmin ? ' 👑' : ''}</span>
                        ${user.characterName || user.citizenId ? `<span class="user-cell-character">${user.characterName || ''}${user.characterName && user.citizenId ? ' • ' : ''}${user.citizenId ? 'ID: ' + user.citizenId : ''}</span>` : ''}
                    </div>
                </div>
            </td>
            <td><code style="font-size:0.75rem;color:var(--text-muted);">${user.discordId}</code></td>
            <td>
                <div class="roles-cell">
                    ${user.roles?.map(role => `<span class="role-tag" style="background:${role.color}20;color:${role.color}">${role.name}</span>`).join('') || ''}
                    <button class="role-tag-add" onclick="openAssignRoleModal('${user._id}')" title="Assign Role">+</button>
                </div>
            </td>
            <td><span class="status-badge ${user.status}">${user.status}</span></td>
            <td title="${hoursTitle}">${formatDutyHours(displayHours)}${isFiltered && totalHours > displayHours ? ' <span class="text-muted" style="font-size:0.7rem">/ ' + formatDutyHours(totalHours) + '</span>' : ''}</td>
            <td title="${earningsTitle}"><span class="earnings-value">$${displayEarnings.toFixed(2)}</span>${isFiltered && totalEarnings > displayEarnings ? ' <span class="text-muted" style="font-size:0.7rem">/ $' + totalEarnings.toFixed(2) + '</span>' : ''}</td>
            <td>
                <div class="action-btns">
                    <button class="action-btn-small" onclick="editUser('${user._id}')" title="Edit">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    ${canDeleteUsers() ? `
                    <button class="action-btn-small danger" onclick="deleteUser('${user._id}')" title="Delete">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>` : ''}
                </div>
            </td>
        </tr>`;
    }).join('');
}

function populateRoleFilters() {
    const select = document.getElementById('userRoleFilter');
    if (!select) return;
    select.innerHTML = '<option value="">All Roles</option>';
    roles.forEach(role => { select.innerHTML += `<option value="${role.id || role._id}">${role.name}</option>`; });
}

function usersPrevPage() { if (usersPage > 1) { usersPage--; renderUsersTable(); } }
function usersNextPage() {
    const search = document.getElementById('userSearch')?.value?.toLowerCase() || '';
    const statusFilter = document.getElementById('userStatusFilter')?.value || '';
    const roleFilter = document.getElementById('userRoleFilter')?.value || '';
    let filteredCount = users.filter(user => {
        const matchSearch = !search || user.username?.toLowerCase().includes(search) || user.discordId?.includes(search);
        const matchStatus = !statusFilter || user.status === statusFilter;
        const matchRole = !roleFilter || user.roles?.some(r => (r._id || r.id) === roleFilter);
        return matchSearch && matchStatus && matchRole;
    }).length;
    const totalPages = Math.ceil(filteredCount / ITEMS_PER_PAGE) || 1;
    if (usersPage < totalPages) { usersPage++; renderUsersTable(); }
}

function appsPrevPage() { if (applicationsPage > 1) { applicationsPage--; renderApplicationsList(); } }
function appsNextPage() {
    const filter = document.getElementById('appStatusFilter')?.value || '';
    const search = document.getElementById('appSearch')?.value?.toLowerCase() || '';
    let filteredCount = applications.filter(a => {
        const matchStatus = !filter || a.status === filter;
        const matchSearch = !search || (a.username || '').toLowerCase().includes(search) || (a.discordId || '').toLowerCase().includes(search);
        return matchStatus && matchSearch;
    }).length;
    const totalPages = Math.ceil(filteredCount / ITEMS_PER_PAGE) || 1;
    if (applicationsPage < totalPages) { applicationsPage++; renderApplicationsList(); }
}

// ===== Roles =====
function renderRolesList() {
    const container = document.getElementById('rolesListAdmin');
    if (roles.length === 0) { container.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p>No roles created yet</p></div>'; return; }

    container.innerHTML = roles.map(role => {
        const roleId = role._id || role.id;
        const userCount = users.filter(u => u.roles?.some(r => (r._id || r.id) === roleId)).length;
        return `
            <div class="role-card-admin">
                <div class="role-card-icon" style="background:${role.color}20;color:${role.color}">${role.icon || '👤'}</div>
                <div class="role-card-content">
                    <div class="role-card-header"><span class="role-card-name">${role.name}</span><span class="role-card-rate">$${(role.hourlyRate || 0).toFixed(2)}/hr</span></div>
                    <p class="role-card-desc">${role.description || 'No description'}</p>
                    <div class="role-card-meta">
                        <span class="role-card-users">${userCount} user${userCount !== 1 ? 's' : ''}</span>
                        <div class="role-card-actions">
                            <button class="action-btn-small" onclick="editRole('${roleId}')" title="Edit"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
                            <button class="action-btn-small danger" onclick="deleteRole('${roleId}')" title="Delete"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
                        </div>
                    </div>
                </div>
            </div>`;
    }).join('');
}

// ===== Applications =====
function renderApplicationsList() {
    const container = document.getElementById('applicationsList');
    const filter = document.getElementById('appStatusFilter').value;

    const templateFilterSelect = document.getElementById('appTemplateFilter');
    if (templateFilterSelect && templateFilterSelect.options.length <= 1 && appTemplates.length > 0) {
        const currentVal = templateFilterSelect.value;
        templateFilterSelect.innerHTML = '<option value="">All Templates</option>' + appTemplates.map(t => `<option value="${t._id}">${t.name}</option>`).join('');
        templateFilterSelect.value = currentVal;
    }
    const templateFilter = templateFilterSelect?.value || '';
    const search = document.getElementById('appSearch')?.value?.toLowerCase() || '';

    let filtered = applications.filter(a => {
        const matchStatus = !filter || a.status === filter;
        const matchTemplate = !templateFilter || (a.templateId === templateFilter);
        const matchSearch = !search || (a.username || '').toLowerCase().includes(search) || (a.discordId || '').toLowerCase().includes(search);
        return matchStatus && matchSearch && matchTemplate;
    });

    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE) || 1;
    if (applicationsPage > totalPages) applicationsPage = totalPages;
    if (applicationsPage < 1) applicationsPage = 1;
    const startIndex = (applicationsPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const paginatedApps = filtered.slice(startIndex, endIndex);
    const startNum = totalItems > 0 ? startIndex + 1 : 0;
    const endNum = Math.min(endIndex, totalItems);

    document.getElementById('appsTableInfo').textContent = `Showing ${startNum}-${endNum} of ${totalItems} applications`;
    document.getElementById('appsPageInfo').textContent = `Page ${applicationsPage} of ${totalPages}`;
    document.getElementById('appsPrevBtn').disabled = applicationsPage <= 1;
    document.getElementById('appsNextBtn').disabled = applicationsPage >= totalPages;

    if (paginatedApps.length === 0) { container.innerHTML = '<div class="empty-state"><p>No applications found</p></div>'; return; }

    container.innerHTML = paginatedApps.map(app => {
        const appId = app.id || app._id;
        const submittedDate = app.createdAt ? new Date(app.createdAt).toLocaleString() : 'Unknown';
        const reviewedDate = app.reviewedAt ? new Date(app.reviewedAt).toLocaleString() : null;
        const statusIcon = app.status === 'approved' ? '✅' : app.status === 'rejected' ? '❌' : '⏳';
        return `
        <div class="application-card" onclick="viewApplication('${appId}')">
            <img src="${app.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png'}" alt="" class="application-avatar">
            <div class="application-info">
                <span class="application-name">${app.username || 'Unknown User'}</span>
                <span class="application-discord-id">ID: ${app.discordId || 'N/A'}${app.templateName ? ` • ${app.templateName}` : ''}</span>
                <span class="application-date">📅 Submitted: ${submittedDate}</span>
                ${app.status !== 'pending' && app.reviewedBy ? `<span class="application-reviewer">${statusIcon} ${app.status === 'approved' ? 'Approved' : 'Rejected'} by <strong>${app.reviewedBy}</strong>${reviewedDate ? ` on ${reviewedDate}` : ''}</span>` : ''}
                ${app.status === 'rejected' && app.notes ? `<span class="application-reason">💬 Reason: ${app.notes}</span>` : ''}
            </div>
            <span class="status-badge ${app.status}">${app.status}</span>
            ${app.status === 'pending' && canReviewApplications() ? `
                <div class="application-actions">
                    <button class="btn btn-success btn-sm" onclick="event.stopPropagation(); reviewApplication('${appId}', 'approved')">Approve</button>
                    <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); reviewApplication('${appId}', 'rejected')">Reject</button>
                </div>
            ` : ''}
        </div>`;
    }).join('');
}

function updatePendingCount() {
    const count = applications.filter(a => a.status === 'pending').length;
    const el = document.getElementById('pendingCount');
    if (el) el.textContent = count;
}

// ===== Settings =====
function renderSettings() {
    document.getElementById('dutyClockEnabled').checked = settings.dutyClockEnabled !== false;
    renderWeekConfigSettings();
    renderAppTemplatesSettings();
}

function renderAppTemplatesSettings() {
    const container = document.getElementById('appTemplatesList');
    if (!container) return;

    const templateFilterSelect = document.getElementById('appTemplateFilter');
    if (templateFilterSelect) {
        const currentVal = templateFilterSelect.value;
        templateFilterSelect.innerHTML = '<option value="">All Templates</option>' + appTemplates.map(t => `<option value="${t._id}">${t.name}</option>`).join('');
        templateFilterSelect.value = currentVal;
    }

    if (appTemplates.length === 0) { container.innerHTML = '<div class="empty-state"><p>No application templates yet. Create one to start accepting applications.</p></div>'; return; }

    container.innerHTML = appTemplates.map(t => {
        const tId = t._id || t.id;
        return `
            <div class="setting-item" style="flex-wrap:wrap;gap:0.75rem;">
                <div class="setting-info" style="flex:1;min-width:200px;">
                    <span class="setting-name">${t.name}</span>
                    <span class="setting-description">${t.questions?.length || 0} questions • ${t.isOpen ? '<span style="color:var(--success)">Open</span>' : '<span style="color:var(--text-muted)">Closed</span>'}</span>
                </div>
                <div style="display:flex;align-items:center;gap:0.5rem;">
                    <label class="toggle" title="${t.isOpen ? 'Close' : 'Open'} application">
                        <input type="checkbox" ${t.isOpen ? 'checked' : ''} onchange="toggleAppTemplate('${tId}', this.checked)">
                        <span class="toggle-slider"></span>
                    </label>
                    <button class="btn btn-outline btn-sm" onclick="openAppTemplateModal('${tId}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Edit
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="deleteAppTemplate('${tId}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg> Delete
                    </button>
                </div>
            </div>`;
    }).join('');
}

// ===== Devs Settings =====
function renderDevsSettings() {
    if (!isSuperAdmin) return;
    document.getElementById('webhookAppPending').value = settings.webhook_application_pending || '';
    document.getElementById('webhookAppApproved').value = settings.webhook_application_approved || '';
    document.getElementById('webhookAppRejected').value = settings.webhook_application_rejected || '';
    document.getElementById('webhookDutyClockIn').value = settings.webhook_duty_clockin || '';
    document.getElementById('webhookDutyClockOut').value = settings.webhook_duty_clockout || '';
    document.getElementById('webhookVacPending').value = settings.webhook_vacation_pending || '';
    document.getElementById('webhookVacApproved').value = settings.webhook_vacation_approved || '';
    document.getElementById('webhookVacRejected').value = settings.webhook_vacation_rejected || '';
    document.getElementById('webhookResPending').value = settings.webhook_resignation_pending || '';
    document.getElementById('webhookResApproved').value = settings.webhook_resignation_approved || '';
    document.getElementById('webhookResRejected').value = settings.webhook_resignation_rejected || '';
    loadDMTemplates();
}

// ===== DM Templates =====
let dmTemplates = {};
let dmAliases = {};
let dmLastFocusedField = null;
let dmCurrentEmbedFields = [];

const DM_TEMPLATE_LABELS = {
    dm_application_approved: { label: 'Application Approved', icon: '✅', category: 'Applications' },
    dm_application_rejected: { label: 'Application Rejected', icon: '❌', category: 'Applications' },
    dm_vacation_approved: { label: 'Vacation Approved', icon: '✅', category: 'Vacations' },
    dm_vacation_rejected: { label: 'Vacation Rejected', icon: '❌', category: 'Vacations' },
    dm_vacation_expired: { label: 'Vacation Expired', icon: '⏰', category: 'Vacations' },
    dm_vacation_cut: { label: 'Vacation Cut', icon: '✂️', category: 'Vacations' },
    dm_resignation_approved: { label: 'Resignation Approved', icon: '✅', category: 'Resignations' },
    dm_resignation_rejected: { label: 'Resignation Rejected', icon: '❌', category: 'Resignations' }
};

async function loadDMTemplates() {
    try {
        const data = await scFetchJSON('/admin/dm-templates');
        dmTemplates = data.templates || {};
        dmAliases = data.aliases || {};
        renderDMTemplatesGrid();
    } catch (err) { console.error('Failed to load DM templates:', err); }
}

function renderDMTemplatesGrid() {
    const grid = document.getElementById('dmTemplatesGrid');
    if (!grid) return;
    const categories = {};
    for (const [key, meta] of Object.entries(DM_TEMPLATE_LABELS)) {
        if (!categories[meta.category]) categories[meta.category] = [];
        categories[meta.category].push({ key, ...meta, template: dmTemplates[key] });
    }
    let html = '';
    for (const [catName, items] of Object.entries(categories)) {
        html += `<div class="dm-category"><h4 class="dm-category-title">${catName}</h4><div class="dm-cards-row">`;
        for (const item of items) {
            const tmpl = item.template || {};
            const isEnabled = tmpl.enabled === true;
            const hasEmbed = tmpl.embed?.enabled === true;
            const hasFields = Array.isArray(tmpl.embed?.fields) && tmpl.embed.fields.length > 0;
            const hasImages = !!(tmpl.embed?.thumbnail || tmpl.embed?.image);
            html += `
                <div class="dm-card ${isEnabled ? 'dm-card-enabled' : 'dm-card-disabled'}">
                    <div class="dm-card-header"><span class="dm-card-icon">${item.icon}</span><span class="dm-card-label">${item.label}</span></div>
                    <div class="dm-card-status">
                        <span class="dm-status-dot ${isEnabled ? 'active' : ''}"></span><span>${isEnabled ? 'Enabled' : 'Disabled'}</span>
                        ${hasEmbed ? '<span class="dm-badge-embed">Embed</span>' : ''}
                        ${hasFields ? `<span class="dm-badge-embed" style="background:rgba(155,89,182,0.15);color:#b39ddb;">${tmpl.embed.fields.length} Fields</span>` : ''}
                        ${hasImages ? '<span class="dm-badge-embed" style="background:rgba(0,188,212,0.15);color:#80deea;">Images</span>' : ''}
                    </div>
                    <button class="btn btn-outline btn-sm dm-card-edit" onclick="openDMTemplateEditor('${item.key}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Edit
                    </button>
                </div>`;
        }
        html += `</div></div>`;
    }
    grid.innerHTML = html;
}

function openDMTemplateEditor(key) {
    const meta = DM_TEMPLATE_LABELS[key];
    if (!meta) return;
    const tmpl = dmTemplates[key] || { enabled: false, content: '', embed: { enabled: false, title: '', description: '', color: '#0099FF', thumbnail: '', image: '', footer: { text: '', iconUrl: '' }, fields: [] } };

    document.getElementById('dmTemplateModalTitle').textContent = `Edit: ${meta.icon} ${meta.label}`;
    document.getElementById('dmTemplateKey').value = key;
    document.getElementById('dmTemplateEnabled').checked = tmpl.enabled;
    document.getElementById('dmTemplateContent').value = tmpl.content || '';
    document.getElementById('dmEmbedEnabled').checked = tmpl.embed?.enabled ?? false;
    document.getElementById('dmEmbedTitle').value = tmpl.embed?.title || '';
    document.getElementById('dmEmbedDescription').value = tmpl.embed?.description || '';
    const color = tmpl.embed?.color || '#0099FF';
    document.getElementById('dmEmbedColor').value = color;
    document.getElementById('dmEmbedColorHex').value = color;
    document.getElementById('dmEmbedThumbnail').value = tmpl.embed?.thumbnail || '';
    document.getElementById('dmEmbedImage').value = tmpl.embed?.image || '';
    document.getElementById('dmEmbedFooterText').value = tmpl.embed?.footer?.text || '';
    document.getElementById('dmEmbedFooterIcon').value = tmpl.embed?.footer?.iconUrl || '';

    dmCurrentEmbedFields = Array.isArray(tmpl.embed?.fields) ? JSON.parse(JSON.stringify(tmpl.embed.fields)) : [];
    renderDMEmbedFieldsList();
    toggleDMEmbedFields();
    renderDMAliasesList(key);

    dmLastFocusedField = null;
    ['dmTemplateContent', 'dmEmbedTitle', 'dmEmbedDescription', 'dmEmbedFooterText'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('focus', () => { dmLastFocusedField = el; });
    });
    document.getElementById('dmPreviewContainer')?.classList.add('hidden');
    openModal(document.getElementById('dmTemplateModal'));
}

function renderDMAliasesList(key) {
    const list = document.getElementById('dmAliasesList');
    if (!list) return;
    const isApp = key.includes('application'), isVac = key.includes('vacation'), isRes = key.includes('resignation');
    const commonAliases = ['{user}', '{username}', '{discordId}', '{status}', '{date}', '{reviewedBy}', '{note}'];
    const appAliases = ['{templateName}'];
    const vacAliases = ['{startDate}', '{endDate}', '{reason}', '{type}'];
    const resAliases = ['{resignReason}', '{reason}'];
    let relevantKeys = [...commonAliases];
    if (isApp) relevantKeys.push(...appAliases);
    if (isVac) relevantKeys.push(...vacAliases);
    if (isRes) relevantKeys.push(...resAliases);
    relevantKeys = [...new Set(relevantKeys)];
    list.innerHTML = relevantKeys.map(alias => {
        const desc = dmAliases[alias] || 'No description';
        return `<button type="button" class="dm-alias-btn" onclick="insertDMAlias('${alias}')" title="${desc}"><code>${alias}</code><span class="dm-alias-desc">${desc}</span></button>`;
    }).join('');
}

function insertDMAlias(alias) {
    if (!dmLastFocusedField) dmLastFocusedField = document.getElementById('dmTemplateContent');
    const el = dmLastFocusedField;
    if (!el) return;
    const start = el.selectionStart, end = el.selectionEnd, val = el.value;
    el.value = val.substring(0, start) + alias + val.substring(end);
    el.selectionStart = el.selectionEnd = start + alias.length;
    el.focus();
}

// Embed Fields
function addDMEmbedField() {
    if (dmCurrentEmbedFields.length >= 25) { showNotification('Maximum 25 fields allowed', 'danger'); return; }
    dmCurrentEmbedFields.push({ name: '', value: '', inline: false });
    renderDMEmbedFieldsList();
}
function removeDMEmbedField(index) { dmCurrentEmbedFields.splice(index, 1); renderDMEmbedFieldsList(); }
function updateDMEmbedField(index, property, value) { if (dmCurrentEmbedFields[index]) dmCurrentEmbedFields[index][property] = value; }

function renderDMEmbedFieldsList() {
    const container = document.getElementById('dmEmbedFieldsList');
    if (!container) return;
    if (dmCurrentEmbedFields.length === 0) { container.innerHTML = '<div class="dm-fields-empty">No fields added. Click "Add Field" to add embed fields.</div>'; return; }
    container.innerHTML = dmCurrentEmbedFields.map((field, i) => `
        <div class="dm-field-card">
            <div class="dm-field-card-header">
                <span class="dm-field-index">#${i + 1}</span>
                <label class="dm-field-inline-toggle" title="Display inline"><input type="checkbox" ${field.inline ? 'checked' : ''} onchange="updateDMEmbedField(${i}, 'inline', this.checked)"><span>Inline</span></label>
                <button type="button" class="btn btn-ghost btn-sm dm-field-remove" onclick="removeDMEmbedField(${i})" title="Remove field"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
            </div>
            <div class="dm-field-card-body">
                <div class="form-group" style="margin-bottom:0.5rem;"><input type="text" class="form-input form-input-sm" placeholder="Field Name" value="${escapeAttr(field.name)}" oninput="updateDMEmbedField(${i}, 'name', this.value)" onfocus="dmLastFocusedField=this"></div>
                <div class="form-group" style="margin-bottom:0;"><textarea class="form-input form-input-sm" placeholder="Field Value" rows="2" oninput="updateDMEmbedField(${i}, 'value', this.value)" onfocus="dmLastFocusedField=this">${escapeAttr(field.value)}</textarea></div>
            </div>
        </div>`).join('');
}

function escapeAttr(str) { if (!str) return ''; return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function toggleDMEmbedFields() {
    const enabled = document.getElementById('dmEmbedEnabled')?.checked;
    const fields = document.getElementById('dmEmbedFields');
    if (fields) fields.style.display = enabled ? 'block' : 'none';
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('dmEmbedEnabled')?.addEventListener('change', toggleDMEmbedFields);
    document.getElementById('dmEmbedColor')?.addEventListener('input', (e) => { document.getElementById('dmEmbedColorHex').value = e.target.value; });
    document.getElementById('dmEmbedColorHex')?.addEventListener('input', (e) => { if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value)) document.getElementById('dmEmbedColor').value = e.target.value; });
    document.querySelectorAll('.dm-color-btn').forEach(btn => { btn.addEventListener('click', () => { const color = btn.dataset.color; document.getElementById('dmEmbedColor').value = color; document.getElementById('dmEmbedColorHex').value = color; }); });

    document.getElementById('dmThumbnailUploadBtn')?.addEventListener('click', () => document.getElementById('dmThumbnailFile')?.click());
    document.getElementById('dmImageUploadBtn')?.addEventListener('click', () => document.getElementById('dmImageFile')?.click());
    document.getElementById('dmFooterIconUploadBtn')?.addEventListener('click', () => document.getElementById('dmFooterIconFile')?.click());
    document.getElementById('dmThumbnailFile')?.addEventListener('change', (e) => handleDMImageUpload(e, 'dmEmbedThumbnail', 'dmThumbnailUploadBtn', 'dmThumbnailUploadStatus'));
    document.getElementById('dmImageFile')?.addEventListener('change', (e) => handleDMImageUpload(e, 'dmEmbedImage', 'dmImageUploadBtn', 'dmImageUploadStatus'));
    document.getElementById('dmFooterIconFile')?.addEventListener('change', (e) => handleDMImageUpload(e, 'dmEmbedFooterIcon', 'dmFooterIconUploadBtn', 'dmFooterIconUploadStatus'));
});

async function handleDMImageUpload(event, urlInputId, uploadBtnId, statusId) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const statusEl = document.getElementById(statusId);
    const uploadBtn = document.getElementById(uploadBtnId);
    const urlInput = document.getElementById(urlInputId);
    if (file.size > IMAGE_MAX_SIZE) { if (statusEl) { statusEl.textContent = 'Image too large. Max 8 MB.'; statusEl.className = 'upload-status error'; } return; }
    if (!IMAGE_ALLOWED_TYPES.includes(file.type)) { if (statusEl) { statusEl.textContent = 'Invalid type.'; statusEl.className = 'upload-status error'; } return; }
    if (statusEl) { statusEl.textContent = 'Uploading...'; statusEl.className = 'upload-status uploading'; }
    if (uploadBtn) uploadBtn.disabled = true;
    try {
        const url = await uploadImageToImgbb(file);
        if (urlInput) urlInput.value = url;
        if (statusEl) { statusEl.textContent = 'Uploaded successfully!'; statusEl.className = 'upload-status success'; }
    } catch (error) {
        if (statusEl) { statusEl.textContent = error?.message || 'Upload failed.'; statusEl.className = 'upload-status error'; }
    } finally { if (uploadBtn) uploadBtn.disabled = false; }
}

function toggleDMPreview() {
    const container = document.getElementById('dmPreviewContainer');
    if (!container) return;
    if (container.classList.contains('hidden')) { renderDMPreview(); container.classList.remove('hidden'); }
    else container.classList.add('hidden');
}

function renderDMPreview() {
    const preview = document.getElementById('dmPreviewDiscord');
    if (!preview) return;
    const content = document.getElementById('dmTemplateContent')?.value || '';
    const embedEnabled = document.getElementById('dmEmbedEnabled')?.checked;
    const embedTitle = document.getElementById('dmEmbedTitle')?.value || '';
    const embedDesc = document.getElementById('dmEmbedDescription')?.value || '';
    const embedColor = document.getElementById('dmEmbedColorHex')?.value || '#0099FF';
    const embedThumbnail = document.getElementById('dmEmbedThumbnail')?.value || '';
    const embedImage = document.getElementById('dmEmbedImage')?.value || '';
    const footerText = document.getElementById('dmEmbedFooterText')?.value || '';
    const footerIcon = document.getElementById('dmEmbedFooterIcon')?.value || '';

    const sampleVars = { '{user}': '@6lou', '{username}': '6lou', '{discordId}': '281802393446776833', '{status}': 'approved', '{date}': new Date().toLocaleDateString(), '{reviewedBy}': '6lou', '{note}': 'Great application!', '{templateName}': 'Staff Application', '{startDate}': new Date().toLocaleDateString(), '{endDate}': new Date(Date.now() + 7*24*60*60*1000).toLocaleDateString(), '{reason}': 'Personal reasons', '{type}': 'vacation', '{resignReason}': 'Moving on' };
    function replaceSample(text) { let r = text; for (const [a, v] of Object.entries(sampleVars)) r = r.replaceAll(a, v); return r; }
    function escapeHtml(text) { return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function formatDiscordMd(text) { let h = escapeHtml(text); h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); h = h.replace(/\*(.+?)\*/g, '<em>$1</em>'); h = h.replace(/__(.+?)__/g, '<u>$1</u>'); h = h.replace(/~~(.+?)~~/g, '<s>$1</s>'); h = h.replace(/\n/g, '<br>'); return h; }

    let html = '<div class="dm-preview-msg">';
    if (content) html += `<div class="dm-preview-content">${formatDiscordMd(replaceSample(content))}</div>`;
    if (embedEnabled && (embedTitle || embedDesc || dmCurrentEmbedFields.length > 0 || embedThumbnail || embedImage)) {
        html += `<div class="dm-preview-embed" style="border-left-color:${embedColor};">`;
        const hasThumbnail = embedThumbnail.trim();
        html += `<div class="dm-preview-embed-body${hasThumbnail ? ' has-thumbnail' : ''}"><div class="dm-preview-embed-left">`;
        if (embedTitle) html += `<div class="dm-preview-embed-title">${formatDiscordMd(replaceSample(embedTitle))}</div>`;
        if (embedDesc) html += `<div class="dm-preview-embed-desc">${formatDiscordMd(replaceSample(embedDesc))}</div>`;
        if (dmCurrentEmbedFields.length > 0) {
            html += '<div class="dm-preview-fields">';
            for (const field of dmCurrentEmbedFields) { html += `<div class="dm-preview-field${field.inline ? ' inline' : ''}"><div class="dm-preview-field-name">${formatDiscordMd(replaceSample(field.name || '\u200b'))}</div><div class="dm-preview-field-value">${formatDiscordMd(replaceSample(field.value || '\u200b'))}</div></div>`; }
            html += '</div>';
        }
        html += '</div>';
        if (hasThumbnail) html += `<div class="dm-preview-thumbnail"><img src="${escapeHtml(embedThumbnail)}" alt="thumb" onerror="this.style.display='none'"></div>`;
        html += '</div>';
        if (embedImage.trim()) html += `<div class="dm-preview-image"><img src="${escapeHtml(embedImage)}" alt="image" onerror="this.style.display='none'"></div>`;
        const fText = footerText || 'ViceStore Dashboard';
        html += '<div class="dm-preview-embed-footer">';
        if (footerIcon.trim()) html += `<img src="${escapeHtml(footerIcon)}" alt="" class="dm-preview-footer-icon" onerror="this.style.display='none'">`;
        html += `<span>${escapeHtml(replaceSample(fText))} • ${new Date().toLocaleString()}</span></div></div>`;
    }
    if (!content && (!embedEnabled || (!embedTitle && !embedDesc && dmCurrentEmbedFields.length === 0))) html += '<div class="dm-preview-empty">No content to preview</div>';
    html += '</div>';
    preview.innerHTML = html;
}

async function handleSaveDMTemplate() {
    const key = document.getElementById('dmTemplateKey')?.value;
    if (!key) return;
    const payload = {
        enabled: document.getElementById('dmTemplateEnabled')?.checked ?? false,
        content: document.getElementById('dmTemplateContent')?.value || '',
        embed: {
            enabled: document.getElementById('dmEmbedEnabled')?.checked ?? false,
            title: document.getElementById('dmEmbedTitle')?.value || '',
            description: document.getElementById('dmEmbedDescription')?.value || '',
            color: document.getElementById('dmEmbedColorHex')?.value || '#0099FF',
            thumbnail: document.getElementById('dmEmbedThumbnail')?.value || '',
            image: document.getElementById('dmEmbedImage')?.value || '',
            footer: { text: document.getElementById('dmEmbedFooterText')?.value || '', iconUrl: document.getElementById('dmEmbedFooterIcon')?.value || '' },
            fields: dmCurrentEmbedFields.filter(f => f.name || f.value)
        }
    };
    try {
        const res = await scFetch(`/admin/dm-templates/${key}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (!res.ok) { const data = await res.json(); showNotification(data.error || 'Failed to save template', 'danger'); return; }
        dmTemplates[key] = payload;
        renderDMTemplatesGrid();
        closeModal(document.getElementById('dmTemplateModal'));
        showNotification('DM template saved!', 'success');
    } catch (err) { showNotification('Failed to save DM template', 'danger'); }
}

// ===== Modal Functions =====
function initModals() {
    document.querySelectorAll('[data-close-modal]').forEach(btn => { btn.addEventListener('click', () => closeModal(btn.closest('.modal'))); });
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => { backdrop.addEventListener('click', () => closeModal(backdrop.closest('.modal'))); });
}
function openModal(modal) { modal.classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
function closeModal(modal) { modal.classList.add('hidden'); document.body.style.overflow = ''; }

// ===== Event Listeners =====
function initEventListeners() {
    mobileMenuBtn?.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        let overlay = document.querySelector('.sidebar-overlay');
        if (!overlay) { overlay = document.createElement('div'); overlay.className = 'sidebar-overlay'; document.body.appendChild(overlay); overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('active'); }); }
        overlay.classList.toggle('active');
    });

    document.getElementById('userSearch')?.addEventListener('input', () => { usersPage = 1; renderUsersTable(); });
    document.getElementById('userStatusFilter')?.addEventListener('change', () => { usersPage = 1; renderUsersTable(); });
    document.getElementById('userRoleFilter')?.addEventListener('change', () => { usersPage = 1; renderUsersTable(); });

    const customRangeDialog = document.getElementById('customRangeDialog');
    document.getElementById('earningsPeriodFilter')?.addEventListener('change', async (e) => {
        currentEarningsPeriod = e.target.value;
        if (currentEarningsPeriod === 'custom') {
            const endDate = new Date(); const startDate = new Date(); startDate.setDate(startDate.getDate() - 30);
            document.getElementById('customStartDate').value = startDate.toISOString().split('T')[0];
            document.getElementById('customEndDate').value = endDate.toISOString().split('T')[0];
            customRangeDialog?.showModal();
        } else { await loadUsers(); renderUsersTable(); }
    });
    customRangeDialog?.querySelector('button[data-action="cancel"]')?.addEventListener('click', () => { customRangeDialog.close(); document.getElementById('earningsPeriodFilter').value = 'all'; currentEarningsPeriod = 'all'; });
    customRangeDialog?.querySelector('form')?.addEventListener('submit', async (e) => { e.preventDefault(); customRangeDialog.close(); await loadUsers(); renderUsersTable(); });
    customRangeDialog?.addEventListener('click', (e) => { if (e.target === customRangeDialog) { customRangeDialog.close(); document.getElementById('earningsPeriodFilter').value = 'all'; currentEarningsPeriod = 'all'; } });

    document.getElementById('appSearch')?.addEventListener('input', () => { applicationsPage = 1; renderApplicationsList(); });
    document.getElementById('appStatusFilter')?.addEventListener('change', () => { applicationsPage = 1; renderApplicationsList(); });
    document.getElementById('appTemplateFilter')?.addEventListener('change', () => { applicationsPage = 1; renderApplicationsList(); });

    document.getElementById('refreshUsersBtn')?.addEventListener('click', async () => {
        const btn = document.getElementById('refreshUsersBtn'); btn.disabled = true; btn.classList.add('spinning');
        await loadUsers(); renderUsersTable(); btn.disabled = false; btn.classList.remove('spinning'); showNotification('Users refreshed', 'success');
    });
    document.getElementById('refreshAppsBtn')?.addEventListener('click', async () => {
        const btn = document.getElementById('refreshAppsBtn'); btn.disabled = true; btn.classList.add('spinning');
        await loadApplications(); renderApplicationsList(); updatePendingCount(); btn.disabled = false; btn.classList.remove('spinning'); showNotification('Applications refreshed', 'success');
    });

    document.getElementById('addUserBtn')?.addEventListener('click', () => {
        document.getElementById('userModalTitle').textContent = 'Add User';
        document.getElementById('userForm').reset();
        document.getElementById('userId').value = '';
        document.getElementById('userWarningPoints').value = 0;
        document.getElementById('userStrikePoints').value = 0;
        window.currentEditUser = null;
        setDutyTimeInputs(0);
        openModal(userModal);
    });

    document.getElementById('userForm')?.addEventListener('submit', handleUserSubmit);
    ['userDutyDays', 'userDutyHoursInput', 'userDutyMinutes'].forEach(id => { document.getElementById(id)?.addEventListener('input', calculateUserEarnings); });

    document.getElementById('addRoleBtn')?.addEventListener('click', () => {
        document.getElementById('roleModalTitle').textContent = 'Create Role';
        document.getElementById('roleForm').reset();
        document.getElementById('roleId').value = '';
        document.getElementById('roleColor').value = '#d6cfc2';
        ['permAccessAdminUsers','permDeleteUsers','permAccessApplications','permReviewApplications','permManageVacations','permManageResignations','permAccessRules','permManageRules'].forEach(id => { const el = document.getElementById(id); if (el) el.checked = false; });
        openModal(roleModal);
    });

    document.getElementById('roleForm')?.addEventListener('submit', handleRoleSubmit);
    document.getElementById('saveRolesBtn')?.addEventListener('click', handleSaveRoles);
    document.getElementById('saveSettingsBtn')?.addEventListener('click', saveSettings);
    document.getElementById('saveWebhooksBtn')?.addEventListener('click', saveWebhooks);
    initEventLogFilters();
    initClothingEvents();

    document.getElementById('addShowcaseBtn')?.addEventListener('click', () => openShowcaseModal());
    document.getElementById('showcaseForm')?.addEventListener('submit', saveShowcase);
    initShowcaseUpload();

    document.getElementById('addDepartmentBtn')?.addEventListener('click', () => openDepartmentModal());
    document.getElementById('departmentForm')?.addEventListener('submit', handleDepartmentSubmit);
    document.getElementById('deptMonthSelect')?.addEventListener('change', () => loadDeptMembers());
    document.getElementById('deptWeekSelect')?.addEventListener('change', () => loadDeptMembers());
    document.getElementById('deptMembersSearch')?.addEventListener('input', () => renderDeptMembersTable());
    document.getElementById('deptMembersRoleFilter')?.addEventListener('change', () => renderDeptMembersTable());
    document.getElementById('deptLogSearch')?.addEventListener('input', () => loadDeptLogs());
    document.getElementById('wpMonthSelect')?.addEventListener('change', () => loadWeeklyPoints());
    document.getElementById('wpWeekSelect')?.addEventListener('change', () => loadWeeklyPoints());
    document.getElementById('wmMonthSelect')?.addEventListener('change', () => loadWeeklyManager());
    document.getElementById('aomMonthSelect')?.addEventListener('change', () => loadAdminOfMonth());

    document.getElementById('appTemplateForm')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        const submitBtn = this.querySelector('button[type="submit"]');
        if (submitBtn.disabled) return;
        submitBtn.disabled = true; submitBtn.textContent = 'Saving...';
        const id = document.getElementById('appTemplateId').value;
        const questions = Array.from(document.querySelectorAll('#appTemplateQuestionsList input')).map(inp => inp.value.trim()).filter(Boolean);
        const data = {
            name: document.getElementById('appTemplateName').value.trim(),
            isOpen: document.getElementById('appTemplateOpen').checked,
            autoAssignRoleId: document.getElementById('appTemplateAutoRole').value || null,
            questions,
            webhookPending: document.getElementById('appTemplateWebhookPending').value.trim(),
            webhookApproved: document.getElementById('appTemplateWebhookApproved').value.trim(),
            webhookRejected: document.getElementById('appTemplateWebhookRejected').value.trim()
        };
        if (!data.name) { showNotification('Template name is required', 'danger'); submitBtn.disabled = false; submitBtn.textContent = 'Save Template'; return; }
        try {
            const url = id ? `/admin/app-templates/${id}` : '/admin/app-templates';
            const method = id ? 'PUT' : 'POST';
            const res = await scFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
            if (res.ok) { showNotification(id ? 'Template updated!' : 'Template created!', 'success'); closeModal(document.getElementById('appTemplateModal')); await loadAppTemplates(); renderAppTemplatesSettings(); }
            else { const err = await res.json(); showNotification(err.error || 'Failed to save template', 'danger'); }
        } catch (err) { showNotification('Failed to save template', 'danger'); }
        finally { submitBtn.disabled = false; submitBtn.textContent = 'Save Template'; }
    });
}

// ===== CRUD Operations =====
async function handleUserSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('userId').value;
    const newDutyHours = getDutyTimeAsHours();
    const isEditing = !!id;
    const isFilteredPeriod = currentEarningsPeriod !== 'all';
    const originalUser = window.currentEditUser;
    const originalPeriodHours = originalUser?.dutyHours || 0;
    const dutyHoursChanged = isEditing && Math.abs(newDutyHours - originalPeriodHours) > 0.001;

    const data = {
        discordId: document.getElementById('userDiscordId').value,
        username: document.getElementById('userUsername').value,
        status: document.getElementById('userStatus').value,
        citizenId: document.getElementById('userCitizenId')?.value || '',
        characterName: document.getElementById('userCharacterName')?.value || '',
        warningPoints: parseInt(document.getElementById('userWarningPoints')?.value) || 0,
        strikePoints: parseInt(document.getElementById('userStrikePoints')?.value) || 0
    };
    // Only super admins can change admin access and staff category
    if (isSuperAdmin) {
        data.isAdmin = document.getElementById('userIsAdmin').checked;
        data.staffCategory = document.getElementById('userStaffCategory').value;
    }
    if (!isFilteredPeriod || !isEditing) {
        data.dutyHours = newDutyHours;
        data.earnings = parseFloat(document.getElementById('userEarnings').value) || 0;
    }

    try {
        const url = id ? `/admin/users/${id}` : '/admin/users';
        const method = id ? 'PUT' : 'POST';
        const res = await scFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) { const err = await res.json(); showNotification(err.error || 'Failed to save user', 'danger'); return; }

        if (isEditing && isFilteredPeriod && dutyHoursChanged) {
            const adjustData = { hours: newDutyHours, period: currentEarningsPeriod };
            if (currentEarningsPeriod === 'custom') { adjustData.customStart = document.getElementById('customStartDate')?.value; adjustData.customEnd = document.getElementById('customEndDate')?.value; }
            await scFetch(`/admin/users/${id}/adjust-duty`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(adjustData) });
        }
        await loadUsers(); renderUsersTable(); closeModal(userModal); showNotification(id ? 'User updated!' : 'User added!', 'success');
    } catch (err) { showNotification('An error occurred', 'danger'); }
}

function editUser(id) {
    const user = users.find(u => u._id === id);
    if (!user) return;
    let title = 'Edit User';
    if (currentEarningsPeriod !== 'all') {
        const periodLabels = { '7d': 'Last 7 Days', '14d': 'Last 14 Days', '30d': 'Last 30 Days', 'custom': 'Custom Period' };
        title += ` (${periodLabels[currentEarningsPeriod] || currentEarningsPeriod})`;
    }
    document.getElementById('userModalTitle').textContent = title;
    document.getElementById('userId').value = user._id;
    document.getElementById('userDiscordId').value = user.discordId;
    document.getElementById('userUsername').value = user.username || '';
    document.getElementById('userCitizenId').value = user.citizenId || '';
    document.getElementById('userCharacterName').value = user.characterName || '';
    document.getElementById('userStatus').value = user.status || 'pending';
    document.getElementById('userStaffCategory').value = user.staffCategory || 'none';
    document.getElementById('userIsAdmin').checked = user.isAdmin || false;
    // Only super admins can change admin access and staff category
    const adminToggle = document.getElementById('userIsAdmin');
    const staffCatSelect = document.getElementById('userStaffCategory');
    const adminGroup = adminToggle?.closest('.form-group');
    const staffCatGroup = staffCatSelect?.closest('.form-group');
    if (!isSuperAdmin) {
        adminToggle.disabled = true;
        staffCatSelect.disabled = true;
        if (adminGroup) adminGroup.style.opacity = '0.5';
        if (staffCatGroup) staffCatGroup.style.opacity = '0.5';
    } else {
        adminToggle.disabled = false;
        staffCatSelect.disabled = false;
        if (adminGroup) adminGroup.style.opacity = '1';
        if (staffCatGroup) staffCatGroup.style.opacity = '1';
    }
    document.getElementById('userWarningPoints').value = user.warningPoints || 0;
    document.getElementById('userStrikePoints').value = user.strikePoints || 0;
    setDutyTimeInputs(user.dutyHours || 0);
    document.getElementById('userEarnings').value = user.earnings || 0;
    window.currentEditUser = user;
    openModal(userModal);
}

function calculateUserEarnings() {
    const hours = getDutyTimeAsHours();
    const user = window.currentEditUser;
    if (!user || !user.roles || user.roles.length === 0) { document.getElementById('userEarnings').value = 0; return; }
    let highestRate = 0;
    user.roles.forEach(userRole => { const roleId = userRole._id || userRole.id; const role = roles.find(r => (r._id || r.id) === roleId); if (role && role.hourlyRate > highestRate) highestRate = role.hourlyRate; });
    document.getElementById('userEarnings').value = (hours * highestRate).toFixed(2);
}

async function deleteUser(id) {
    if (!confirm('Are you sure you want to delete this user?')) return;
    try { const res = await scFetch(`/admin/users/${id}`, { method: 'DELETE' }); if (res.ok) { await loadUsers(); renderUsersTable(); showNotification('User deleted', 'success'); } }
    catch (err) { showNotification('Failed to delete user', 'danger'); }
}

async function handleRoleSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('roleId').value;
    const data = {
        name: document.getElementById('roleName').value,
        color: document.getElementById('roleColor').value,
        icon: document.getElementById('roleIcon').value,
        hourlyRate: parseFloat(document.getElementById('roleRate').value) || 0,
        description: document.getElementById('roleDescription').value,
        permissions: {
            canAccessAdminUsers: document.getElementById('permAccessAdminUsers')?.checked || false,
            canDeleteUsers: document.getElementById('permDeleteUsers')?.checked || false,
            canAccessApplications: document.getElementById('permAccessApplications')?.checked || false,
            canReviewApplications: document.getElementById('permReviewApplications')?.checked || false,
            canManageVacations: document.getElementById('permManageVacations')?.checked || false,
            canManageResignations: document.getElementById('permManageResignations')?.checked || false,
            canAccessRules: document.getElementById('permAccessRules')?.checked || false,
            canManageRules: document.getElementById('permManageRules')?.checked || false
        }
    };
    try {
        const url = id ? `/admin/roles/${id}` : '/admin/roles';
        const method = id ? 'PUT' : 'POST';
        const res = await scFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (res.ok) { await loadRoles(); renderRolesList(); closeModal(roleModal); showNotification(id ? 'Role updated!' : 'Role created!', 'success'); }
        else { const err = await res.json(); showNotification(err.error || 'Failed to save role', 'danger'); }
    } catch (err) { showNotification('An error occurred', 'danger'); }
}

function editRole(id) {
    const role = roles.find(r => (r._id || r.id) === id);
    if (!role) return;
    const roleId = role._id || role.id;
    document.getElementById('roleModalTitle').textContent = 'Edit Role';
    document.getElementById('roleId').value = roleId;
    document.getElementById('roleName').value = role.name;
    document.getElementById('roleColor').value = role.color || '#d6cfc2';
    document.getElementById('roleIcon').value = role.icon || '';
    document.getElementById('roleRate').value = role.hourlyRate || '';
    document.getElementById('roleDescription').value = role.description || '';
    const perms = role.permissions || {};
    const permAccessAdminUsers = document.getElementById('permAccessAdminUsers');
    const permDeleteUsers = document.getElementById('permDeleteUsers');
    const permAccessApplications = document.getElementById('permAccessApplications');
    const permReviewApplications = document.getElementById('permReviewApplications');
    const permManageVacations = document.getElementById('permManageVacations');
    const permManageResignations = document.getElementById('permManageResignations');
    const permAccessRules = document.getElementById('permAccessRules');
    const permManageRules = document.getElementById('permManageRules');
    if (permAccessAdminUsers) permAccessAdminUsers.checked = perms.canAccessAdminUsers || false;
    if (permDeleteUsers) permDeleteUsers.checked = perms.canDeleteUsers || false;
    if (permAccessApplications) permAccessApplications.checked = perms.canAccessApplications || false;
    if (permReviewApplications) permReviewApplications.checked = perms.canReviewApplications || false;
    if (permManageVacations) permManageVacations.checked = perms.canManageVacations || false;
    if (permManageResignations) permManageResignations.checked = perms.canManageResignations || false;
    if (permAccessRules) permAccessRules.checked = perms.canAccessRules || false;
    if (permManageRules) permManageRules.checked = perms.canManageRules || false;
    openModal(roleModal);
}

async function deleteRole(id) {
    if (!confirm('Are you sure you want to delete this role?')) return;
    try { const res = await scFetch(`/admin/roles/${id}`, { method: 'DELETE' }); if (res.ok) { await loadRoles(); await loadUsers(); renderRolesList(); showNotification('Role deleted', 'success'); } }
    catch (err) { showNotification('Failed to delete role', 'danger'); }
}

function openAssignRoleModal(userId) {
    const user = users.find(u => u._id === userId);
    if (!user) return;
    document.getElementById('assignUserId').value = userId;
    document.getElementById('assignUserPreview').innerHTML = `<img src="${user.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png'}" alt=""><div class="user-preview-info"><h4>${user.username || 'Unknown'}</h4><span>${user.discordId}</span></div>`;
    const userRoleIds = user.roles?.map(r => r._id || r.id) || [];
    document.getElementById('rolesCheckboxes').innerHTML = roles.map(role => {
        const roleId = role.id || role._id;
        return `<label class="role-checkbox"><input type="checkbox" value="${roleId}" ${userRoleIds.includes(roleId) ? 'checked' : ''}><div class="role-checkbox-info"><span class="role-checkbox-name" style="color:${role.color}">${role.icon || ''} ${role.name}</span><span class="role-checkbox-rate">$${(role.hourlyRate || 0).toFixed(2)}/hr</span></div></label>`;
    }).join('');
    openModal(assignRoleModal);
}

async function handleSaveRoles() {
    const userId = document.getElementById('assignUserId').value;
    const roleIds = Array.from(document.querySelectorAll('#rolesCheckboxes input[type="checkbox"]:checked')).map(cb => cb.value);
    try {
        const res = await scFetch(`/admin/users/${userId}/roles`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roles: roleIds }) });
        if (res.ok) { await loadUsers(); renderUsersTable(); closeModal(assignRoleModal); showNotification('Roles updated!', 'success'); }
        else { const err = await res.json().catch(() => ({})); showNotification(err.error || 'Failed to update roles', 'danger'); }
    } catch (err) { showNotification('Failed to update roles', 'danger'); }
}

async function viewApplication(id) {
    const app = applications.find(a => a.id === id || a._id === id);
    if (!app) return;
    const appId = app.id || app._id;
    const questions = settings.applyFormQuestions || [];
    document.getElementById('applicationDetails').innerHTML = `
        <div class="app-detail-header"><img src="${app.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png'}" alt=""><div class="app-detail-info"><h3>${app.username || 'Unknown User'}</h3><span class="status-badge ${app.status}">${app.status}</span></div></div>
        <div class="app-answers">${app.answers?.map((answer, i) => `<div class="app-answer"><span class="app-answer-question">${questions[i] || `Question ${i + 1}`}</span><p class="app-answer-text">${typeof answer === 'object' ? answer.answer : answer}</p></div>`).join('') || '<p>No answers</p>'}</div>
        ${app.status === 'pending' && canReviewApplications() ? `<div class="app-detail-actions"><button class="btn btn-danger" onclick="reviewApplication('${appId}', 'rejected'); closeModal(applicationModal);">Reject</button><button class="btn btn-success" onclick="reviewApplication('${appId}', 'approved'); closeModal(applicationModal);">Approve</button></div>` : ''}`;
    openModal(applicationModal);
}

async function reviewApplication(id, status) {
    if (!canReviewApplications()) { showNotification('No permission to review applications', 'danger'); return; }
    let notes = null;
    if (status === 'rejected') { notes = prompt('Please enter a reason for rejection:'); if (notes === null) return; }
    try {
        const res = await scFetch(`/admin/applications/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, notes }) });
        if (res.ok) { await loadApplications(); renderApplicationsList(); showNotification(`Application ${status}!`, status === 'approved' ? 'success' : 'warning'); }
    } catch (err) { showNotification('Failed to review application', 'danger'); }
}

async function saveSettings() {
    const dutyClockEnabled = document.getElementById('dutyClockEnabled').checked;
    try { await scFetch('/admin/settings/dutyClockEnabled', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value: dutyClockEnabled }) }); showNotification('Duty settings saved!', 'success'); }
    catch (err) { showNotification('Failed to save settings', 'danger'); }
}

// ===== APPLICATION TEMPLATES =====
async function loadAppTemplates() {
    try { const data = await scFetchJSON('/admin/app-templates'); appTemplates = data.templates || []; }
    catch (err) { console.error('Failed to load app templates:', err); }
}

function openAppTemplateModal(templateId = null) {
    const modal = document.getElementById('appTemplateModal');
    const form = document.getElementById('appTemplateForm');
    const title = document.getElementById('appTemplateModalTitle');
    form.reset();
    document.getElementById('appTemplateId').value = '';
    document.getElementById('appTemplateQuestionsList').innerHTML = '';
    document.getElementById('appTemplateWebhookPending').value = '';
    document.getElementById('appTemplateWebhookApproved').value = '';
    document.getElementById('appTemplateWebhookRejected').value = '';
    const autoRoleSelect = document.getElementById('appTemplateAutoRole');
    autoRoleSelect.innerHTML = '<option value="">None</option>' + roles.map(r => `<option value="${r.id || r._id}">${r.icon || ''} ${r.name}</option>`).join('');
    if (templateId) {
        const template = appTemplates.find(t => (t._id || t.id) === templateId);
        if (!template) return;
        title.textContent = 'Edit Application Template';
        document.getElementById('appTemplateId').value = template._id || template.id;
        document.getElementById('appTemplateName').value = template.name || '';
        document.getElementById('appTemplateOpen').checked = template.isOpen || false;
        if (template.autoAssignRoleId) autoRoleSelect.value = template.autoAssignRoleId._id || template.autoAssignRoleId;
        document.getElementById('appTemplateWebhookPending').value = template.webhookPending || '';
        document.getElementById('appTemplateWebhookApproved').value = template.webhookApproved || '';
        document.getElementById('appTemplateWebhookRejected').value = template.webhookRejected || '';
        (template.questions || []).forEach(q => addAppTemplateQuestion(q));
    } else { title.textContent = 'Create Application Template'; }
    openModal(modal);
}

function addAppTemplateQuestion(value = '') {
    const list = document.getElementById('appTemplateQuestionsList');
    const row = document.createElement('div');
    row.className = 'dept-question-row';
    row.innerHTML = `<input type="text" class="form-input" placeholder="Enter question..." value="${value}"><button type="button" class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg></button>`;
    list.appendChild(row);
}

async function toggleAppTemplate(templateId, isOpen) {
    try {
        const res = await scFetch(`/admin/app-templates/${templateId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isOpen }) });
        if (res.ok) { const t = appTemplates.find(t => (t._id || t.id) === templateId); if (t) t.isOpen = isOpen; renderAppTemplatesSettings(); showNotification(`Application ${isOpen ? 'opened' : 'closed'}`, 'success'); }
    } catch (err) { showNotification('Failed to toggle template', 'danger'); }
}

async function deleteAppTemplate(templateId) {
    const template = appTemplates.find(t => (t._id || t.id) === templateId);
    if (!confirm(`Delete template "${template?.name || ''}"?`)) return;
    try {
        const res = await scFetch(`/admin/app-templates/${templateId}`, { method: 'DELETE' });
        if (res.ok) { showNotification('Template deleted', 'success'); await loadAppTemplates(); renderAppTemplatesSettings(); }
        else { const err = await res.json(); showNotification(err.error || 'Failed to delete template', 'danger'); }
    } catch (err) { showNotification('Failed to delete template', 'danger'); }
}

async function saveWebhooks() {
    if (!isSuperAdmin) { showNotification('Only super admins can modify webhooks', 'danger'); return; }
    const webhookMap = {
        webhook_application_pending: document.getElementById('webhookAppPending').value.trim(),
        webhook_application_approved: document.getElementById('webhookAppApproved').value.trim(),
        webhook_application_rejected: document.getElementById('webhookAppRejected').value.trim(),
        webhook_duty_clockin: document.getElementById('webhookDutyClockIn').value.trim(),
        webhook_duty_clockout: document.getElementById('webhookDutyClockOut').value.trim(),
        webhook_vacation_pending: document.getElementById('webhookVacPending').value.trim(),
        webhook_vacation_approved: document.getElementById('webhookVacApproved').value.trim(),
        webhook_vacation_rejected: document.getElementById('webhookVacRejected').value.trim(),
        webhook_resignation_pending: document.getElementById('webhookResPending').value.trim(),
        webhook_resignation_approved: document.getElementById('webhookResApproved').value.trim(),
        webhook_resignation_rejected: document.getElementById('webhookResRejected').value.trim()
    };
    try {
        const results = await Promise.all(
            Object.entries(webhookMap).map(([key, value]) =>
                scFetch(`/admin/settings/${key}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }) })
            )
        );
        const failedRequests = results.filter(r => !r.ok);
        if (failedRequests.length > 0) { const errorData = await failedRequests[0].json(); showNotification(errorData.error || 'Failed to save some webhooks', 'danger'); return; }
        Object.entries(webhookMap).forEach(([key, value]) => { settings[key] = value; });
        showNotification('Webhooks saved!', 'success');
    } catch (err) { showNotification('Failed to save webhooks', 'danger'); }
}

// ===== CUSTOMIZE TAB =====
let customizeData = {};
let customizeLoaded = false;

const CUSTOMIZE_DEFAULTS = {
    primaryColor: '#a78bfa',
    secondaryColor: '#7c3aed',
    accentColor: '#6d28d9',
    backgroundColor: '#1e1440',
    navbarColor: '#281e48',
    cardColor: '#30255a',
    textColor: '#ffffff'
};

async function renderCustomizeTab() {
    if (!customizeLoaded) {
        try {
            customizeData = await scFetchJSON('/customize');
            customizeLoaded = true;
        } catch (err) { console.error('Failed to load customize data:', err); return; }
    }
    const d = customizeData;
    document.getElementById('custSiteName').value = d.siteName || '';
    document.getElementById('custSiteDesc').value = d.siteDescription || '';
    document.getElementById('custLogoImage').value = d.logoImage || '';
    document.getElementById('custBannerImage').value = d.bannerImage || '';

    // Colors
    const colorFields = ['primaryColor', 'secondaryColor', 'accentColor', 'backgroundColor', 'navbarColor', 'cardColor', 'textColor'];
    colorFields.forEach(key => {
        const val = d[key] || CUSTOMIZE_DEFAULTS[key];
        const el = document.getElementById('cust' + key.charAt(0).toUpperCase() + key.slice(1));
        const hexEl = document.getElementById('cust' + key.charAt(0).toUpperCase() + key.slice(1) + 'Hex');
        if (el) el.value = val;
        if (hexEl) hexEl.value = val;
    });

    // Title sequence
    const seqList = document.getElementById('custTitleSeqList');
    seqList.innerHTML = '';
    (d.titleSequence || []).forEach(t => appendTagItem(seqList, t));

    // Hero texts
    const heroList = document.getElementById('custHeroTextsList');
    heroList.innerHTML = '';
    (d.heroTexts || []).forEach(t => appendTagItem(heroList, t));

    // Staff categories
    renderStaffCategoriesEditor(d.staffCategories || []);

    // Access
    document.getElementById('custAccessMode').value = d.accessMode || 'all';
    // Initialize multi-role picker
    const savedRoleIds = Array.isArray(d.accessRoleIds) ? d.accessRoleIds : (d.accessRoleIds ? [d.accessRoleIds] : []);
    window._accessRolePicker = { selected: [], allRoles: [] };
    const chipsEl = document.getElementById('custAccessRoleChips');
    const addSelect = document.getElementById('custAccessRoleAdd');
    if (chipsEl && addSelect) {
        addSelect.innerHTML = '<option value="">\u2014 loading Discord roles\u2026 \u2014</option>';
        scFetchJSON('/admin/discord-roles').then(data => {
            window._accessRolePicker.allRoles = data.roles || [];
            _rebuildAccessRoleDropdown();
            // restore saved
            savedRoleIds.forEach(id => {
                const role = window._accessRolePicker.allRoles.find(r => r.id === id);
                if (role && !window._accessRolePicker.selected.find(r => r.id === id)) {
                    window._accessRolePicker.selected.push(role);
                }
            });
            _renderAccessRoleChips();
        }).catch(() => {
            addSelect.innerHTML = '<option value="">\u2014 Failed to load roles \u2014</option>';
        });
        addSelect.addEventListener('change', () => {
            const val = addSelect.value;
            if (!val) return;
            const role = window._accessRolePicker.allRoles.find(r => r.id === val);
            if (role && !window._accessRolePicker.selected.find(r => r.id === val)) {
                window._accessRolePicker.selected.push(role);
                _renderAccessRoleChips();
                _rebuildAccessRoleDropdown();
            }
            addSelect.value = '';
        });
    }
    toggleAccessRoleGroup();

    // Update live preview
    updateCustomizePreview();

    // Init live preview events
    initCustomizeLiveEvents();
}

function initCustomizeLiveEvents() {
    // Color swatches sync with hex inputs
    document.querySelectorAll('.color-swatch.customize-live').forEach(el => {
        el.addEventListener('input', () => {
            const hexEl = document.getElementById(el.id + 'Hex');
            if (hexEl) hexEl.value = el.value;
            updateCustomizePreview();
        });
    });
    document.querySelectorAll('.color-hex.customize-live').forEach(el => {
        el.addEventListener('input', () => {
            const syncId = el.dataset.sync;
            if (syncId) {
                const colorEl = document.getElementById(syncId);
                if (colorEl && /^#[0-9a-fA-F]{6}$/.test(el.value)) colorEl.value = el.value;
            }
            updateCustomizePreview();
        });
    });
    // Text inputs
    document.querySelectorAll('#custSiteName, #custSiteDesc, #custLogoImage').forEach(el => {
        el.addEventListener('input', () => updateCustomizePreview());
    });
    // Access mode
    document.getElementById('custAccessMode')?.addEventListener('change', toggleAccessRoleGroup);
    // Logo file upload
    document.getElementById('custLogoFile')?.addEventListener('change', async (e) => {
        const file = e.target.files[0]; if (!file) return;
        const status = document.getElementById('custLogoUploadStatus');
        status.textContent = 'Uploading...'; status.className = 'upload-status uploading';
        try {
            const formData = new FormData(); formData.append('image', file);
            const res = await fetch(IMAGE_UPLOAD_ENDPOINT, { method: 'POST', body: formData });
            const data = await res.json();
            if (data.success) { document.getElementById('custLogoImage').value = data.data.url; status.textContent = 'Uploaded!'; status.className = 'upload-status success'; updateCustomizePreview(); }
            else { status.textContent = 'Failed'; status.className = 'upload-status error'; }
        } catch { status.textContent = 'Failed'; status.className = 'upload-status error'; }
    });
    // Banner file upload
    document.getElementById('custBannerFile')?.addEventListener('change', async (e) => {
        const file = e.target.files[0]; if (!file) return;
        const status = document.getElementById('custBannerUploadStatus');
        status.textContent = 'Uploading...'; status.className = 'upload-status uploading';
        try {
            const formData = new FormData(); formData.append('image', file);
            const res = await fetch(IMAGE_UPLOAD_ENDPOINT, { method: 'POST', body: formData });
            const data = await res.json();
            if (data.success) { document.getElementById('custBannerImage').value = data.data.url; status.textContent = 'Uploaded!'; status.className = 'upload-status success'; updateCustomizePreview(); }
            else { status.textContent = 'Failed'; status.className = 'upload-status error'; }
        } catch { status.textContent = 'Failed'; status.className = 'upload-status error'; }
    });
    // Reset colors
    document.getElementById('custResetColors')?.addEventListener('click', () => {
        Object.entries(CUSTOMIZE_DEFAULTS).forEach(([key, val]) => {
            const el = document.getElementById('cust' + key.charAt(0).toUpperCase() + key.slice(1));
            const hexEl = document.getElementById('cust' + key.charAt(0).toUpperCase() + key.slice(1) + 'Hex');
            if (el) el.value = val;
            if (hexEl) hexEl.value = val;
        });
        updateCustomizePreview();
        showNotification('Colors reset to defaults (not saved yet)', 'info');
    });
    // Refresh preview
    document.getElementById('custRefreshPreview')?.addEventListener('click', () => updateCustomizePreview());
    // Save
    document.getElementById('saveCustomizeBtn')?.addEventListener('click', saveCustomize);
    // Staff cat add
    document.getElementById('custAddStaffCat')?.addEventListener('click', () => {
        const container = document.getElementById('custStaffCatsList');
        const count = container.querySelectorAll('.staff-cat-row').length;
        if (count >= 5) { showNotification('Maximum 5 categories', 'warning'); return; }
        appendStaffCatRow(container, '', '');
    });
}

function toggleAccessRoleGroup() {
    const mode = document.getElementById('custAccessMode').value;
    document.getElementById('custAccessRoleGroup').style.display = mode === 'role' ? 'block' : 'none';
}

function _renderAccessRoleChips() {
    const chipsEl = document.getElementById('custAccessRoleChips');
    if (!chipsEl) return;
    const picker = window._accessRolePicker || { selected: [] };
    if (!picker.selected.length) {
        chipsEl.innerHTML = '<span class="access-role-empty">No roles selected — everyone will be denied</span>';
        return;
    }
    chipsEl.innerHTML = picker.selected.map(r => {
        const color = r.color ? `#${r.color.toString(16).padStart(6,'0')}` : 'var(--accent)';
        return `<span class="access-role-chip" data-rid="${r.id}" style="--chip-color:${color};">
            <span class="chip-dot"></span>
            <span class="chip-name">${escapeAttr(r.name)}</span>
            <button class="chip-remove" onclick="_removeAccessRole('${r.id}')" title="Remove">&times;</button>
        </span>`;
    }).join('');
}

function _rebuildAccessRoleDropdown() {
    const addSelect = document.getElementById('custAccessRoleAdd');
    if (!addSelect) return;
    const picker = window._accessRolePicker || { selected: [], allRoles: [] };
    const selectedIds = new Set(picker.selected.map(r => r.id));
    const available = picker.allRoles.filter(r => !selectedIds.has(r.id));
    addSelect.innerHTML = '<option value="">\u002B Add a Discord role\u2026</option>' +
        available.map(r => `<option value="${r.id}">${escapeAttr(r.name)}</option>`).join('');
}

function _removeAccessRole(id) {
    const picker = window._accessRolePicker;
    if (!picker) return;
    picker.selected = picker.selected.filter(r => r.id !== id);
    _renderAccessRoleChips();
    _rebuildAccessRoleDropdown();
}

function hexToRgbaPreview(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16) || 0;
    const g = parseInt(hex.slice(3, 5), 16) || 0;
    const b = parseInt(hex.slice(5, 7), 16) || 0;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function updateCustomizePreview() {
    const pc = document.getElementById('custPrimaryColor')?.value || CUSTOMIZE_DEFAULTS.primaryColor;
    const sc = document.getElementById('custSecondaryColor')?.value || CUSTOMIZE_DEFAULTS.secondaryColor;
    const bg = document.getElementById('custBackgroundColor')?.value || CUSTOMIZE_DEFAULTS.backgroundColor;
    const nav = document.getElementById('custNavbarColor')?.value || CUSTOMIZE_DEFAULTS.navbarColor;
    const card = document.getElementById('custCardColor')?.value || CUSTOMIZE_DEFAULTS.cardColor;
    const text = document.getElementById('custTextColor')?.value || CUSTOMIZE_DEFAULTS.textColor;
    const name = document.getElementById('custSiteName')?.value || 'Showcase';
    const desc = document.getElementById('custSiteDesc')?.value || 'Guild Showcase';
    const logo = document.getElementById('custLogoImage')?.value;

    // Scene bg
    const scene = document.getElementById('custPreviewScene');
    if (scene) scene.style.background = bg;

    // Navbar
    const navbar = document.getElementById('prevNavbar');
    if (navbar) { navbar.style.background = hexToRgbaPreview(nav, 0.85); navbar.style.borderBottomColor = hexToRgbaPreview(pc, 0.2); }

    // Logo
    const prevLogo = document.getElementById('prevLogo');
    if (prevLogo) { if (logo) prevLogo.src = logo; prevLogo.style.borderColor = pc; }

    // Brand
    const prevBrand = document.getElementById('prevBrand');
    if (prevBrand) { prevBrand.textContent = name; prevBrand.style.color = text; }

    // Accents
    document.querySelectorAll('.cust-prev-accent').forEach(el => { el.style.color = pc; });

    // Hero glow
    const glow = document.getElementById('prevHeroGlow');
    if (glow) glow.style.background = `radial-gradient(ellipse at center top, ${hexToRgbaPreview(pc, 0.25)} 0%, transparent 70%)`;

    // Badge
    const badge = document.getElementById('prevBadge');
    if (badge) { badge.style.color = pc; badge.style.background = hexToRgbaPreview(pc, 0.1); badge.style.borderColor = hexToRgbaPreview(pc, 0.3); }

    // Title text color
    const title = document.querySelector('.cust-prev-title');
    if (title) title.style.color = text;

    // Hero accent text
    const heroAccent = document.getElementById('prevHeroAccent');
    if (heroAccent) { heroAccent.textContent = name; heroAccent.style.color = pc; heroAccent.style.textShadow = `0 0 20px ${hexToRgbaPreview(pc, 0.5)}`; }

    // Description
    const descEl = document.getElementById('prevDesc');
    if (descEl) { descEl.textContent = desc; descEl.style.color = hexToRgbaPreview(text, 0.6); }

    // Buttons
    const btnPrimary = document.getElementById('prevBtnPrimary');
    if (btnPrimary) { btnPrimary.style.background = `linear-gradient(135deg, ${pc}, ${sc})`; btnPrimary.style.color = text; btnPrimary.style.boxShadow = `0 3px 12px ${hexToRgbaPreview(pc, 0.4)}`; }
    const btnGhost = document.getElementById('prevBtnGhost');
    if (btnGhost) { btnGhost.style.borderColor = hexToRgbaPreview(pc, 0.5); btnGhost.style.color = text; }

    // Card
    const prevCard = document.getElementById('prevCard');
    if (prevCard) { prevCard.style.background = hexToRgbaPreview(card, 0.9); prevCard.style.borderColor = hexToRgbaPreview(pc, 0.2); }

    // Mini cards
    ['prevMini1', 'prevMini2'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.style.background = hexToRgbaPreview(pc, 0.06); el.style.borderColor = hexToRgbaPreview(pc, 0.15); }
    });

    // Stat labels
    document.querySelectorAll('.cust-prev-stat-label').forEach(el => { el.style.color = hexToRgbaPreview(text, 0.5); });

    // Nav links
    document.querySelectorAll('.cust-prev-navlink').forEach(el => {
        if (!el.classList.contains('cust-prev-accent')) el.style.color = hexToRgbaPreview(text, 0.6);
    });
}

// Tag list helpers
function appendTagItem(container, text) {
    const tag = document.createElement('div');
    tag.className = 'tag-item';
    tag.innerHTML = `<span>${text}</span><button type="button" onclick="this.parentElement.remove()">&times;</button>`;
    container.appendChild(tag);
}

function addCustomizeListItem(listId, inputId, max) {
    const list = document.getElementById(listId);
    const input = document.getElementById(inputId);
    const val = input.value.trim();
    if (!val) return;
    if (list.children.length >= max) { showNotification(`Maximum ${max} items`, 'warning'); return; }
    appendTagItem(list, val);
    input.value = '';
}

function getTagValues(listId) {
    return Array.from(document.querySelectorAll(`#${listId} .tag-item span`)).map(el => el.textContent);
}

// Staff categories editor
function renderStaffCategoriesEditor(cats) {
    const container = document.getElementById('custStaffCatsList');
    container.innerHTML = '';
    cats.forEach(c => appendStaffCatRow(container, c.key, c.label));
}

function appendStaffCatRow(container, key, label) {
    const row = document.createElement('div');
    row.className = 'staff-cat-row';
    row.innerHTML = `
        <input type="text" class="form-input" placeholder="Key (e.g. support)" value="${key}" data-cat-key style="flex:0.6;">
        <input type="text" class="form-input" placeholder="Label (e.g. Support Team)" value="${label}" data-cat-label>
        <button type="button" class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
    `;
    container.appendChild(row);
}

async function saveCustomize() {
    const btn = document.getElementById('saveCustomizeBtn');
    btn.disabled = true; btn.textContent = 'Saving...';
    const payload = {
        siteName: document.getElementById('custSiteName').value.trim(),
        siteDescription: document.getElementById('custSiteDesc').value.trim(),
        logoImage: document.getElementById('custLogoImage').value.trim(),
        bannerImage: document.getElementById('custBannerImage').value.trim(),
        primaryColor: document.getElementById('custPrimaryColor').value,
        secondaryColor: document.getElementById('custSecondaryColor').value,
        accentColor: document.getElementById('custAccentColor').value,
        backgroundColor: document.getElementById('custBackgroundColor').value,
        navbarColor: document.getElementById('custNavbarColor').value,
        cardColor: document.getElementById('custCardColor').value,
        textColor: document.getElementById('custTextColor').value,
        titleSequence: getTagValues('custTitleSeqList'),
        heroTexts: getTagValues('custHeroTextsList'),
        accessMode: document.getElementById('custAccessMode').value,
        accessRoleIds: (window._accessRolePicker?.selected || []).map(r => r.id),
        staffCategories: Array.from(document.querySelectorAll('#custStaffCatsList .staff-cat-row')).map(row => ({
            key: row.querySelector('[data-cat-key]').value.trim(),
            label: row.querySelector('[data-cat-label]').value.trim()
        })).filter(c => c.key && c.label)
    };
    try {
        const res = await scFetch('/customize', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (res.ok) {
            showNotification('Customization saved! Changes are live.', 'success');
            customizeData = { ...customizeData, ...payload };
        } else {
            const data = await res.json();
            showNotification(data.error || 'Failed to save', 'danger');
        }
    } catch (err) { showNotification('Failed to save customization', 'danger'); }
    btn.disabled = false; btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Save All Changes';
}

// ===== Clothing Tab =====
function renderClothingTab() {
    const grid = document.getElementById('clothingGrid');
    if (!grid) return;
    if (!roles || roles.length === 0) { grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;padding:3rem;"><p>No roles found. Create roles first to manage clothing.</p></div>'; return; }

    grid.innerHTML = roles.map(role => {
        const hasMale = role.clothing?.maleImage;
        const hasFemale = role.clothing?.femaleImage;
        return `
            <div class="clothing-card" data-role-id="${role.id || role._id}">
                <div class="clothing-card-header"><div class="clothing-card-role"><span class="clothing-role-color" style="background-color:${role.color}"></span><span class="clothing-role-name">${role.name}</span></div></div>
                <div class="clothing-card-body"><div class="clothing-thumbnails">
                    <div class="clothing-thumb">${hasMale ? `<img src="${role.clothing.maleImage}" alt="Male uniform">` : '<div class="clothing-thumb-empty"><span>No image</span></div>'}<span class="clothing-thumb-label">Male</span></div>
                    <div class="clothing-thumb">${hasFemale ? `<img src="${role.clothing.femaleImage}" alt="Female uniform">` : '<div class="clothing-thumb-empty"><span>No image</span></div>'}<span class="clothing-thumb-label">Female</span></div>
                </div></div>
                <div class="clothing-card-actions"><button class="btn btn-outline" onclick="openClothingModal('${role.id || role._id}')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Edit Clothing</button></div>
            </div>`;
    }).join('');
}

function openClothingModal(roleId) {
    const role = roles.find(r => (r.id || r._id) === roleId);
    if (!role) return;
    const modal = document.getElementById('clothingModal');
    document.getElementById('clothingRoleId').value = roleId;
    document.getElementById('clothingRoleBadge').innerHTML = `<span style="width:12px;height:12px;border-radius:50%;background:${role.color};display:inline-block;"></span> ${role.name}`;
    document.getElementById('clothingRoleBadge').style.color = role.color;
    document.getElementById('clothingMaleUrl').value = role.clothing?.maleImage || '';
    document.getElementById('clothingFemaleUrl').value = role.clothing?.femaleImage || '';
    document.getElementById('clothingMaleCode').value = role.clothing?.maleCode || '';
    document.getElementById('clothingFemaleCode').value = role.clothing?.femaleCode || '';
    const maleStatus = document.getElementById('maleUploadStatus');
    const femaleStatus = document.getElementById('femaleUploadStatus');
    if (maleStatus) { maleStatus.textContent = ''; maleStatus.className = 'upload-status'; }
    if (femaleStatus) { femaleStatus.textContent = ''; femaleStatus.className = 'upload-status'; }
    updateClothingPreview('male', role.clothing?.maleImage || '');
    updateClothingPreview('female', role.clothing?.femaleImage || '');
    modal.classList.remove('hidden'); document.body.style.overflow = 'hidden';
}

function updateClothingPreview(type, url) {
    const img = document.getElementById(`${type}PreviewImg`);
    const placeholder = document.getElementById(`${type}Placeholder`);
    if (url) { img.src = url; img.classList.remove('hidden'); placeholder.classList.add('hidden'); }
    else { img.classList.add('hidden'); placeholder.classList.remove('hidden'); }
}

async function handleClothingSubmit(e) {
    e.preventDefault();
    const roleId = document.getElementById('clothingRoleId').value;
    const maleImage = document.getElementById('clothingMaleUrl').value.trim();
    const femaleImage = document.getElementById('clothingFemaleUrl').value.trim();
    const maleCode = document.getElementById('clothingMaleCode').value.trim();
    const femaleCode = document.getElementById('clothingFemaleCode').value.trim();
    try {
        const res = await scFetch(`/admin/roles/${roleId}/clothing`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ maleImage, femaleImage, maleCode, femaleCode }) });
        if (!res.ok) throw new Error('Failed to save clothing');
        const roleIndex = roles.findIndex(r => (r.id || r._id) === roleId);
        if (roleIndex !== -1) roles[roleIndex].clothing = { maleImage, femaleImage, maleCode, femaleCode };
        document.getElementById('clothingModal').classList.add('hidden'); document.body.style.overflow = '';
        renderClothingTab(); showNotification('Clothing saved successfully!', 'success');
    } catch (err) { showNotification('Failed to save clothing', 'danger'); }
}

function initClothingEvents() {
    document.getElementById('clothingForm')?.addEventListener('submit', handleClothingSubmit);
    document.getElementById('clothingMaleUrl')?.addEventListener('input', (e) => updateClothingPreview('male', e.target.value));
    document.getElementById('clothingFemaleUrl')?.addEventListener('input', (e) => updateClothingPreview('female', e.target.value));
    document.getElementById('clothingMaleUploadBtn')?.addEventListener('click', () => document.getElementById('clothingMaleFile')?.click());
    document.getElementById('clothingFemaleUploadBtn')?.addEventListener('click', () => document.getElementById('clothingFemaleFile')?.click());
    document.getElementById('clothingMaleFile')?.addEventListener('change', (e) => handleClothingImageUpload(e, 'male'));
    document.getElementById('clothingFemaleFile')?.addEventListener('change', (e) => handleClothingImageUpload(e, 'female'));
}

async function uploadImageToImgbb(file) {
    const formData = new FormData(); formData.append('image', file);
    const response = await fetch(IMAGE_UPLOAD_ENDPOINT, { method: 'POST', body: formData });
    if (!response.ok) throw new Error('Upload failed.');
    let payload; try { payload = await response.json(); } catch (_) { throw new Error('Upload failed.'); }
    const url = payload?.data?.url;
    if (!url) throw new Error('Upload failed.');
    return url;
}

async function handleClothingImageUpload(event, type) {
    const input = event.target; const file = input.files?.[0]; input.value = '';
    if (!file) return;
    const statusEl = document.getElementById(`${type}UploadStatus`);
    const uploadBtn = document.getElementById(`clothing${type.charAt(0).toUpperCase() + type.slice(1)}UploadBtn`);
    const urlInput = document.getElementById(`clothing${type.charAt(0).toUpperCase() + type.slice(1)}Url`);
    if (file.size > IMAGE_MAX_SIZE) { if (statusEl) { statusEl.textContent = 'Image too large. Max 8 MB.'; statusEl.className = 'upload-status error'; } return; }
    if (!IMAGE_ALLOWED_TYPES.includes(file.type)) { if (statusEl) { statusEl.textContent = 'Invalid type.'; statusEl.className = 'upload-status error'; } return; }
    if (statusEl) { statusEl.textContent = 'Uploading...'; statusEl.className = 'upload-status uploading'; }
    if (uploadBtn) uploadBtn.disabled = true;
    try {
        const url = await uploadImageToImgbb(file);
        if (urlInput) urlInput.value = url;
        updateClothingPreview(type, url);
        if (statusEl) { statusEl.textContent = 'Uploaded! Save to keep changes.'; statusEl.className = 'upload-status success'; }
    } catch (error) { if (statusEl) { statusEl.textContent = error?.message || 'Upload failed.'; statusEl.className = 'upload-status error'; } }
    finally { if (uploadBtn) uploadBtn.disabled = false; }
}

// ===== Event Logs =====
async function loadEventLogs() {
    try {
        const search = document.getElementById('eventLogSearch')?.value || '';
        const action = document.getElementById('eventLogActionFilter')?.value || '';
        const startDate = document.getElementById('eventLogStartDate')?.value || '';
        const endDate = document.getElementById('eventLogEndDate')?.value || '';
        let url = `/admin/event-logs?page=${eventLogsPage}&limit=${ITEMS_PER_PAGE}`;
        if (search) url += `&search=${encodeURIComponent(search)}`;
        if (action) url += `&action=${action}`;
        if (startDate) url += `&startDate=${startDate}`;
        if (endDate) url += `&endDate=${endDate}`;
        const data = await scFetchJSON(url);
        eventLogs = data.logs || [];
        renderEventLogsList(data.pagination);
    } catch (err) { console.error('Failed to load event logs:', err); }
}

function renderEventLogsList(pagination) {
    const container = document.getElementById('eventLogsList');
    const paginationContainer = document.getElementById('eventLogsPagination');
    if (!eventLogs.length) { container.innerHTML = '<div class="no-logs-message"><p>No event logs found</p></div>'; paginationContainer.innerHTML = ''; return; }
    container.innerHTML = eventLogs.map(log => {
        const iconClass = getEventLogIconClass(log.action);
        const icon = getEventLogIcon(log.action);
        const actionLabel = formatActionLabel(log.action);
        const changesPreview = log.changes?.slice(0, 3).map(c => c.field).join(', ') || '';
        return `
            <div class="event-log-item" data-log-id="${log._id}">
                <div class="event-log-icon ${iconClass}">${icon}</div>
                <div class="event-log-content">
                    <div class="event-log-header"><span class="event-log-action">${log.description || actionLabel}</span><span class="event-log-badge ${iconClass}">${actionLabel}</span></div>
                    <div class="event-log-description">Target: <strong>${log.targetName || 'Unknown'}</strong> (${log.targetDiscordId || 'N/A'})</div>
                    <div class="event-log-meta"><span>By: ${log.performedByName || 'System'}</span><span>${formatDateTime(log.createdAt)}</span>${log.changes?.length ? `<span>${log.changes.length} field(s) changed</span>` : ''}</div>
                    ${changesPreview ? `<div class="event-log-changes-preview">${log.changes.slice(0, 3).map(c => `<span class="change-preview-badge">${c.field}</span>`).join('')}${log.changes.length > 3 ? `<span class="change-preview-badge">+${log.changes.length - 3} more</span>` : ''}</div>` : ''}
                </div>
            </div>`;
    }).join('');
    container.querySelectorAll('.event-log-item').forEach(item => { item.addEventListener('click', () => showEventLogDetails(item.dataset.logId)); });
    renderEventLogsPagination(pagination);
}

function getEventLogIconClass(action) {
    const map = { 'user_created': 'created', 'user_updated': 'updated', 'user_deleted': 'deleted', 'user_approved': 'approved', 'user_rejected': 'rejected', 'role_assigned': 'role', 'role_removed': 'role', 'status_changed': 'status' };
    return map[action] || 'updated';
}
function getEventLogIcon(action) {
    const icons = { 'user_created': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>', 'user_updated': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' };
    return icons[action] || icons['user_updated'] || '';
}
function formatActionLabel(action) {
    const labels = { 'user_created': 'Created', 'user_updated': 'Updated', 'user_deleted': 'Deleted', 'user_approved': 'Approved', 'user_rejected': 'Rejected', 'role_assigned': 'Role Added', 'role_removed': 'Role Removed', 'status_changed': 'Status Changed' };
    return labels[action] || action;
}
function formatDateTime(dateString) { if (!dateString) return '-'; return new Date(dateString).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }

function renderEventLogsPagination(pagination) {
    const container = document.getElementById('eventLogsPagination');
    if (!pagination || pagination.pages <= 1) { container.innerHTML = ''; return; }
    const { page, pages, total } = pagination;
    let html = `<div class="pagination-info">Showing ${(page - 1) * ITEMS_PER_PAGE + 1}-${Math.min(page * ITEMS_PER_PAGE, total)} of ${total}</div><div class="pagination-buttons">`;
    html += `<button class="pagination-btn" ${page === 1 ? 'disabled' : ''} onclick="goToEventLogPage(${page - 1})">‹</button>`;
    const startPage = Math.max(1, page - 2); const endPage = Math.min(pages, page + 2);
    if (startPage > 1) { html += `<button class="pagination-btn" onclick="goToEventLogPage(1)">1</button>`; if (startPage > 2) html += '<span class="pagination-ellipsis">...</span>'; }
    for (let i = startPage; i <= endPage; i++) html += `<button class="pagination-btn ${i === page ? 'active' : ''}" onclick="goToEventLogPage(${i})">${i}</button>`;
    if (endPage < pages) { if (endPage < pages - 1) html += '<span class="pagination-ellipsis">...</span>'; html += `<button class="pagination-btn" onclick="goToEventLogPage(${pages})">${pages}</button>`; }
    html += `<button class="pagination-btn" ${page === pages ? 'disabled' : ''} onclick="goToEventLogPage(${page + 1})">›</button></div>`;
    container.innerHTML = html;
}

function goToEventLogPage(page) { eventLogsPage = page; loadEventLogs(); }

async function showEventLogDetails(logId) {
    try {
        const log = await scFetchJSON(`/admin/event-logs/${logId}`);
        const modal = document.getElementById('eventLogModal');
        const detailsContainer = document.getElementById('eventLogDetails');
        const iconClass = getEventLogIconClass(log.action);
        detailsContainer.innerHTML = `
            <div class="event-log-detail-section"><h4>Event Information</h4><div class="event-log-detail-grid"><div class="event-log-detail-item"><label>Action</label><span><span class="event-log-badge ${iconClass}">${formatActionLabel(log.action)}</span></span></div><div class="event-log-detail-item"><label>Date & Time</label><span>${formatDateTime(log.createdAt)}</span></div></div></div>
            <div class="event-log-detail-section"><h4>Target User</h4><div class="event-log-detail-grid"><div class="event-log-detail-item"><label>Username</label><span>${log.targetName || 'Unknown'}</span></div><div class="event-log-detail-item"><label>Discord ID</label><span>${log.targetDiscordId || 'N/A'}</span></div></div></div>
            <div class="event-log-detail-section"><h4>Performed By</h4><div class="event-log-detail-grid"><div class="event-log-detail-item"><label>Admin Username</label><span>${log.performedByName || 'System'}</span></div><div class="event-log-detail-item"><label>Admin Discord ID</label><span>${log.performedByDiscordId || 'N/A'}</span></div></div></div>
            ${log.description ? `<div class="event-log-detail-section"><h4>Description</h4><p style="color:var(--text-secondary);">${log.description}</p></div>` : ''}
            ${log.changes?.length ? `<div class="event-log-detail-section"><h4>Changes</h4><table class="changes-table"><thead><tr><th>Field</th><th>Previous Value</th><th>New Value</th></tr></thead><tbody>${log.changes.map(c => `<tr><td class="field">${c.field}</td><td class="old-value">${formatChangeValue(c.oldValue)}</td><td class="new-value">${formatChangeValue(c.newValue)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
        modal.classList.remove('hidden');
    } catch (err) { showNotification('Failed to load event details', 'danger'); }
}

function formatChangeValue(value) { if (value === null || value === undefined) return '<em>empty</em>'; if (typeof value === 'boolean') return value ? 'Yes' : 'No'; if (typeof value === 'object') return JSON.stringify(value); return String(value); }

function initEventLogFilters() {
    const clearBtn = document.getElementById('clearEventLogFilters');
    const searchInput = document.getElementById('eventLogSearch');
    const refreshBtn = document.getElementById('refreshEventLogsBtn');
    const actionFilter = document.getElementById('eventLogActionFilter');
    const startDateInput = document.getElementById('eventLogStartDate');
    const endDateInput = document.getElementById('eventLogEndDate');
    if (refreshBtn) refreshBtn.addEventListener('click', async () => { refreshBtn.disabled = true; refreshBtn.classList.add('spinning'); await loadEventLogs(); refreshBtn.disabled = false; refreshBtn.classList.remove('spinning'); showNotification('Event logs refreshed', 'success'); });
    if (actionFilter) actionFilter.addEventListener('change', () => { eventLogsPage = 1; loadEventLogs(); });
    if (startDateInput) startDateInput.addEventListener('change', () => { eventLogsPage = 1; loadEventLogs(); });
    if (endDateInput) endDateInput.addEventListener('change', () => { eventLogsPage = 1; loadEventLogs(); });
    if (clearBtn) clearBtn.addEventListener('click', () => { document.getElementById('eventLogSearch').value = ''; document.getElementById('eventLogActionFilter').value = ''; document.getElementById('eventLogStartDate').value = ''; document.getElementById('eventLogEndDate').value = ''; eventLogsPage = 1; loadEventLogs(); });
    if (searchInput) { let searchTimeout; searchInput.addEventListener('input', () => { clearTimeout(searchTimeout); searchTimeout = setTimeout(() => { eventLogsPage = 1; loadEventLogs(); }, 300); }); }
}

// ===== Helpers =====
function formatDutyHours(hours) {
    if (!hours || hours === 0) return '0m';
    const totalMinutes = Math.round(hours * 60);
    const days = Math.floor(totalMinutes / (24 * 60));
    const remainingAfterDays = totalMinutes % (24 * 60);
    const hrs = Math.floor(remainingAfterDays / 60);
    const mins = remainingAfterDays % 60;
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hrs > 0) parts.push(`${hrs}h`);
    if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);
    return parts.join(' ');
}

function setDutyTimeInputs(decimalHours) {
    const totalMinutes = Math.round((decimalHours || 0) * 60);
    const days = Math.floor(totalMinutes / (24 * 60));
    const remainingAfterDays = totalMinutes % (24 * 60);
    const hours = Math.floor(remainingAfterDays / 60);
    const minutes = remainingAfterDays % 60;
    document.getElementById('userDutyDays').value = days;
    document.getElementById('userDutyHoursInput').value = hours;
    document.getElementById('userDutyMinutes').value = minutes;
}

function getDutyTimeAsHours() {
    const days = parseInt(document.getElementById('userDutyDays')?.value) || 0;
    const hours = parseInt(document.getElementById('userDutyHoursInput')?.value) || 0;
    const minutes = parseInt(document.getElementById('userDutyMinutes')?.value) || 0;
    return ((days * 24 * 60) + (hours * 60) + minutes) / 60;
}

function formatDate(dateString) { if (!dateString) return '-'; return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }

// ===== Showcase =====
let showcaseItems = [];

async function renderShowcaseTab() {
    const grid = document.getElementById('showcaseGrid');
    grid.innerHTML = '<div class="loading-spinner">Loading...</div>';
    try {
        const data = await scFetchJSON('/admin/showcase');
        showcaseItems = data.showcase || [];
        if (showcaseItems.length === 0) { grid.innerHTML = '<div class="showcase-empty-state"><h3>No Showcase Images</h3><p>Add images to display in the showcase</p></div>'; return; }
        grid.innerHTML = showcaseItems.map(item => `
            <div class="showcase-item" data-id="${item._id}">
                <span class="showcase-item-order">${item.order}</span>
                <img src="${item.imageUrl}" alt="${item.title}" class="showcase-item-image" onerror="this.style.background='linear-gradient(135deg, #00A300, #39FF14)';">
                <div class="showcase-item-content">
                    <h4 class="showcase-item-title">${item.title}</h4>
                    <p class="showcase-item-desc">${item.description || 'No description'}</p>
                    <div class="showcase-item-actions">
                        <button class="btn btn-outline btn-sm" onclick="editShowcase('${item._id}')">Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="deleteShowcase('${item._id}')">Delete</button>
                    </div>
                </div>
            </div>`).join('');
    } catch (error) { grid.innerHTML = '<div class="error-message">Failed to load showcase items</div>'; }
}

function openShowcaseModal(item = null) {
    const modal = document.getElementById('showcaseModal');
    const title = document.getElementById('showcaseModalTitle');
    const form = document.getElementById('showcaseForm');
    const previewImg = document.getElementById('showcasePreviewImg');
    const placeholder = document.getElementById('showcaseUploadPlaceholder');
    form.reset(); document.getElementById('showcaseId').value = ''; document.getElementById('showcaseUploadStatus').textContent = '';
    previewImg.classList.add('hidden'); placeholder.classList.remove('hidden');
    if (item) {
        title.textContent = 'Edit Showcase Image';
        document.getElementById('showcaseId').value = item._id;
        document.getElementById('showcaseTitle').value = item.title || '';
        document.getElementById('showcaseDescription').value = item.description || '';
        document.getElementById('showcaseImageUrl').value = item.imageUrl || '';
        document.getElementById('showcaseOrder').value = item.order || 1;
        if (item.imageUrl) { previewImg.src = item.imageUrl; previewImg.classList.remove('hidden'); placeholder.classList.add('hidden'); }
    } else { title.textContent = 'Add Showcase Image'; document.getElementById('showcaseOrder').value = showcaseItems.length + 1; }
    openModal(modal);
}

function editShowcase(id) { const item = showcaseItems.find(s => s._id === id); if (item) openShowcaseModal(item); }

async function deleteShowcase(id) {
    if (!confirm('Delete this showcase item?')) return;
    try { const res = await scFetch(`/admin/showcase/${id}`, { method: 'DELETE' }); if (res.ok) { showNotification('Showcase item deleted', 'success'); renderShowcaseTab(); } else { const data = await res.json(); showNotification(data.error || 'Failed to delete', 'danger'); } }
    catch (error) { showNotification('Failed to delete showcase item', 'danger'); }
}

async function saveShowcase(e) {
    e.preventDefault();
    const id = document.getElementById('showcaseId').value;
    const title = document.getElementById('showcaseTitle').value.trim();
    const description = document.getElementById('showcaseDescription').value.trim();
    const imageUrl = document.getElementById('showcaseImageUrl').value.trim();
    const order = parseInt(document.getElementById('showcaseOrder').value) || 1;
    if (!title) { showNotification('Title is required', 'danger'); return; }
    if (!imageUrl) { showNotification('Image URL is required', 'danger'); return; }
    const payload = { title, description, imageUrl, order };
    try {
        const url = id ? `/admin/showcase/${id}` : '/admin/showcase';
        const method = id ? 'PUT' : 'POST';
        const res = await scFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        if (res.ok) { showNotification(id ? 'Showcase updated' : 'Showcase added', 'success'); closeModal(document.getElementById('showcaseModal')); renderShowcaseTab(); }
        else { const data = await res.json(); showNotification(data.error || 'Failed to save', 'danger'); }
    } catch (error) { showNotification('Failed to save showcase', 'danger'); }
}

function initShowcaseUpload() {
    const previewBox = document.getElementById('showcasePreviewBox');
    const fileInput = document.getElementById('showcaseImageFile');
    const urlInput = document.getElementById('showcaseImageUrl');
    const previewImg = document.getElementById('showcasePreviewImg');
    const placeholder = document.getElementById('showcaseUploadPlaceholder');
    if (!previewBox) return;
    previewBox.addEventListener('click', () => fileInput.click());
    previewBox.addEventListener('dragover', (e) => { e.preventDefault(); previewBox.style.borderColor = 'var(--accent-primary)'; });
    previewBox.addEventListener('dragleave', () => { previewBox.style.borderColor = ''; });
    previewBox.addEventListener('drop', (e) => { e.preventDefault(); previewBox.style.borderColor = ''; const file = e.dataTransfer.files[0]; if (file && file.type.startsWith('image/')) uploadShowcaseImage(file); });
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) uploadShowcaseImage(fileInput.files[0]); });
    urlInput.addEventListener('input', () => {
        const url = urlInput.value.trim();
        if (url) { previewImg.src = url; previewImg.onload = () => { previewImg.classList.remove('hidden'); placeholder.classList.add('hidden'); }; previewImg.onerror = () => { previewImg.classList.add('hidden'); placeholder.classList.remove('hidden'); }; }
        else { previewImg.classList.add('hidden'); placeholder.classList.remove('hidden'); }
    });
}

async function uploadShowcaseImage(file) {
    const previewImg = document.getElementById('showcasePreviewImg');
    const placeholder = document.getElementById('showcaseUploadPlaceholder');
    const urlInput = document.getElementById('showcaseImageUrl');
    const uploadStatus = document.getElementById('showcaseUploadStatus');
    uploadStatus.textContent = 'Uploading...'; uploadStatus.className = 'upload-status uploading';
    try {
        const formData = new FormData(); formData.append('image', file); 
        const res = await fetch('https://api.imgbb.com/1/upload?key=52b007523f9da40d532e57a3a52b84be', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.success) { urlInput.value = data.data.url; previewImg.src = data.data.url; previewImg.classList.remove('hidden'); placeholder.classList.add('hidden'); uploadStatus.textContent = 'Upload successful!'; uploadStatus.className = 'upload-status success'; }
        else { uploadStatus.textContent = 'Upload failed'; uploadStatus.className = 'upload-status error'; }
    } catch (error) { uploadStatus.textContent = 'Upload failed'; uploadStatus.className = 'upload-status error'; }
}

function hideLoader() { const loader = document.getElementById('loader'); setTimeout(() => loader?.classList.add('hidden'), 300); }

// ================================================================
// ===== DEPARTMENTS SYSTEM =====
// ================================================================

let departments = [];
let currentDeptId = null;
let currentSidebarView = 'admin-panel';
let deptMembers = [];
let deptLogs = [];
let deptLogsPage = 1;
let currentDeptData = null;
let deptCurrentYear = new Date().getFullYear();
let deptCurrentMonth = new Date().getMonth() + 1;
let deptCurrentWeek = getCurrentWeekNumber();

function getCurrentWeekNumber() { const day = new Date().getDate(); if (day <= 7) return 1; if (day <= 14) return 2; if (day <= 21) return 3; if (day <= 28) return 4; return 5; }

function switchSidebarView(view) {
    currentSidebarView = view;
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(item => item.classList.toggle('active', item.dataset.sidebarTab === view));
    const mainContent = document.querySelector('.content-body');
    const deptView = document.getElementById('departmentViewContainer');
    const wpView = document.getElementById('weeklyPointsContainer');
    const wmView = document.getElementById('weeklyManagerContainer');
    const aomView = document.getElementById('adminOfMonthContainer');
    [mainContent, deptView, wpView, wmView, aomView].forEach(el => { if (el) el.classList.add('hidden'); });

    if (view === 'admin-panel') { mainContent.classList.remove('hidden'); }
    else if (view === 'weeklyPoints') { wpView.classList.remove('hidden'); populateMonthWeekSelectors('wp'); loadWeeklyPoints(); }
    else if (view === 'weeklyManager') { wmView.classList.remove('hidden'); populateMonthSelector('wm'); loadWeeklyManager(); }
    else if (view === 'adminOfMonth') { aomView.classList.remove('hidden'); populateMonthSelector('aom'); loadAdminOfMonth(); }
    else if (view.startsWith('dept_')) { const deptId = view.replace('dept_', ''); deptView.classList.remove('hidden'); openDepartmentView(deptId); }

    sidebar?.classList.remove('open');
    document.querySelector('.sidebar-overlay')?.classList.remove('active');
}

async function loadDepartments() {
    try { const data = await scFetchJSON('/admin/departments'); departments = data.departments || []; renderDepartmentsSidebar(); }
    catch (err) { console.error('Failed to load departments:', err); }
}

function renderDepartmentsSidebar() {
    const section = document.getElementById('sidebarDeptSection');
    const container = document.getElementById('sidebarDeptItems');
    const analyticsSection = document.getElementById('sidebarAnalyticsSection');
    if (!section || !container) return;
    if (departments.length === 0) { section.classList.add('hidden'); analyticsSection?.classList.add('hidden'); return; }
    if (!isLimitedAdmin) { section.classList.remove('hidden'); analyticsSection?.classList.remove('hidden'); }
    container.innerHTML = departments.map(dept => `
        <a href="#" class="nav-item ${currentSidebarView === 'dept_' + dept._id ? 'active' : ''}" data-sidebar-tab="dept_${dept._id}" onclick="switchSidebarView('dept_${dept._id}'); return false;">
            <span style="font-size:1.1em;">${dept.icon || '📋'}</span><span>${dept.name}</span>
        </a>`).join('');
}

function renderDepartmentsGrid() {
    const grid = document.getElementById('departmentsGrid');
    if (!grid) return;
    if (departments.length === 0) { grid.innerHTML = '<div class="empty-state"><div class="empty-icon">📋</div><h3>No Departments</h3><p>Create your first department</p></div>'; return; }
    grid.innerHTML = departments.map(dept => {
        const roleNames = (dept.roles || []).map(r => `<span class="dept-card-role" style="border-color:${r.color || '#39FF14'};color:${r.color || '#39FF14'}">${r.icon || ''} ${r.name}</span>`).join('');
        const fieldCount = (dept.pointFields || []).length;
        return `
            <div class="dept-card" style="border-top:3px solid ${dept.color || '#39FF14'}">
                <div class="dept-card-header"><span class="dept-card-icon" style="background:${dept.color || '#39FF14'}20;color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span><div class="dept-card-info"><h4>${dept.name}</h4><p>${dept.description || 'No description'}</p></div></div>
                <div class="dept-card-body">
                    <div class="dept-card-stats"><div class="dept-stat"><span class="dept-stat-value">${(dept.roles || []).length}</span><span class="dept-stat-label">Roles</span></div><div class="dept-stat"><span class="dept-stat-value">${fieldCount}</span><span class="dept-stat-label">Point Fields</span></div><div class="dept-stat"><span class="dept-stat-value">${dept.applicationEnabled ? '✅' : '❌'}</span><span class="dept-stat-label">Applications</span></div></div>
                    <div class="dept-card-roles">${roleNames}</div>
                </div>
                <div class="dept-card-actions">
                    <button class="btn btn-outline btn-sm" onclick="editDepartment('${dept._id}')">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteDepartment('${dept._id}')">Delete</button>
                </div>
            </div>`;
    }).join('');
}

function openDepartmentModal(dept = null) {
    const modal = document.getElementById('departmentModal');
    const title = document.getElementById('deptModalTitle');
    const form = document.getElementById('departmentForm');
    form.reset(); document.getElementById('deptId').value = ''; document.getElementById('deptColor').value = '#39FF14'; document.getElementById('deptShowPointsOnProfile').checked = true;
    const checkboxContainer = document.getElementById('deptRolesCheckboxes');
    checkboxContainer.innerHTML = roles.map(r => {
        const rId = r.id || r._id;
        return `<label class="dept-role-checkbox"><input type="checkbox" value="${rId}" ${dept && dept.roles?.some(dr => (dr._id || dr.id || dr) === rId) ? 'checked' : ''}><span class="dept-role-badge" style="border-color:${r.color || '#39FF14'};color:${r.color || '#39FF14'}">${r.icon || ''} ${r.name}</span></label>`;
    }).join('');
    document.getElementById('deptPointFieldsList').innerHTML = '';
    if (dept) {
        title.textContent = 'Edit Department';
        document.getElementById('deptId').value = dept._id;
        document.getElementById('deptName').value = dept.name || '';
        document.getElementById('deptIcon').value = dept.icon || '';
        document.getElementById('deptColor').value = dept.color || '#39FF14';
        document.getElementById('deptDescription').value = dept.description || '';
        document.getElementById('deptShowPointsOnProfile').checked = dept.showPointsOnProfile !== false;
        (dept.pointFields || []).forEach(pf => addDeptPointField(pf.name, pf.key));
    } else { title.textContent = 'Create Department'; }
    openModal(modal);
}

function addDeptPointField(name = '', key = '') {
    const list = document.getElementById('deptPointFieldsList');
    const count = list.querySelectorAll('.dept-point-field-row').length;
    if (count >= 5) { showNotification('Maximum 5 point fields allowed', 'warning'); return; }
    const row = document.createElement('div'); row.className = 'dept-point-field-row';
    row.innerHTML = `<input type="text" class="form-input" placeholder="Field name" value="${name}" data-field="name"><input type="text" class="form-input" placeholder="Key (auto)" value="${key}" data-field="key" style="max-width:140px;"><button type="button" class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg></button>`;
    const nameInput = row.querySelector('[data-field="name"]');
    const keyInput = row.querySelector('[data-field="key"]');
    nameInput.addEventListener('input', () => { if (!keyInput.dataset.manual) keyInput.value = nameInput.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''); });
    keyInput.addEventListener('input', () => { keyInput.dataset.manual = '1'; });
    list.appendChild(row);
}

async function handleDepartmentSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('deptId').value;
    const selectedRoles = Array.from(document.querySelectorAll('#deptRolesCheckboxes input:checked')).map(cb => cb.value);
    const pointFields = Array.from(document.querySelectorAll('#deptPointFieldsList .dept-point-field-row')).map(row => ({ name: row.querySelector('[data-field="name"]').value.trim(), key: row.querySelector('[data-field="key"]').value.trim() || row.querySelector('[data-field="name"]').value.trim().toLowerCase().replace(/\s+/g, '_') })).filter(pf => pf.name);
    const data = { name: document.getElementById('deptName').value.trim(), icon: document.getElementById('deptIcon').value.trim() || '📋', color: document.getElementById('deptColor').value, description: document.getElementById('deptDescription').value.trim(), roles: selectedRoles, pointFields, showPointsOnProfile: document.getElementById('deptShowPointsOnProfile').checked };
    if (!data.name) { showNotification('Department name is required', 'danger'); return; }
    try {
        const url = id ? `/admin/departments/${id}` : '/admin/departments';
        const method = id ? 'PUT' : 'POST';
        const res = await scFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (res.ok) { showNotification(id ? 'Department updated!' : 'Department created!', 'success'); closeModal(document.getElementById('departmentModal')); await loadDepartments(); renderDepartmentsGrid(); }
        else { const err = await res.json(); showNotification(err.error || 'Failed to save department', 'danger'); }
    } catch (err) { showNotification('An error occurred', 'danger'); }
}

function editDepartment(id) { const dept = departments.find(d => d._id === id); if (dept) openDepartmentModal(dept); }

async function deleteDepartment(id) {
    const dept = departments.find(d => d._id === id);
    if (!confirm(`Delete "${dept?.name || 'this department'}"?`)) return;
    try { const res = await scFetch(`/admin/departments/${id}`, { method: 'DELETE' }); if (res.ok) { showNotification('Department deleted', 'success'); await loadDepartments(); renderDepartmentsGrid(); if (currentSidebarView === `dept_${id}`) switchSidebarView('admin-panel'); } else showNotification('Failed to delete department', 'danger'); }
    catch (err) { showNotification('Failed to delete department', 'danger'); }
}

async function openDepartmentView(deptId) {
    currentDeptId = deptId;
    const dept = departments.find(d => d._id === deptId);
    if (!dept) return;
    currentDeptData = dept;
    const header = document.getElementById('deptViewHeader');
    header.innerHTML = `<div class="dept-header-left"><span class="dept-header-icon" style="background:${dept.color || '#39FF14'}20;color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span><div><h2 style="color:${dept.color || '#39FF14'}">${dept.name}</h2><p>${dept.description || ''}</p></div></div><button class="btn btn-outline btn-sm" onclick="editDepartment('${dept._id}')">Edit Department</button>`;
    populateDeptMonthWeekSelectors();
    switchDeptViewTab('members');
    await loadDeptMembers();
}

function populateDeptMonthWeekSelectors() {
    const monthSelect = document.getElementById('deptMonthSelect');
    const weekSelect = document.getElementById('deptWeekSelect');
    if (!monthSelect || !weekSelect) return;
    const now = new Date(); const currentYear = now.getFullYear(); const currentMonth = now.getMonth() + 1;
    monthSelect.innerHTML = '';
    for (let i = 0; i < 12; i++) { let m = currentMonth - i; let y = currentYear; if (m <= 0) { m += 12; y--; } const monthName = new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' }); const selected = (y === deptCurrentYear && m === deptCurrentMonth) ? 'selected' : ''; monthSelect.innerHTML += `<option value="${y}-${m}" ${selected}>${monthName}</option>`; }
    populateDeptWeekSelect();
    monthSelect.onchange = () => { const [y, m] = monthSelect.value.split('-').map(Number); deptCurrentYear = y; deptCurrentMonth = m; populateDeptWeekSelect(); loadDeptMembers(); };
}

function populateDeptWeekSelect() {
    const weekSelect = document.getElementById('deptWeekSelect');
    if (!weekSelect) return;
    const daysInMonth = new Date(deptCurrentYear, deptCurrentMonth, 0).getDate();
    const config = getDeptEffectiveWeekConfig(deptCurrentYear, deptCurrentMonth);
    weekSelect.innerHTML = config.map((w, i) => { const end = Math.min(w.endDay, daysInMonth); const selected = (i + 1 === deptCurrentWeek) ? 'selected' : ''; return `<option value="${i + 1}" ${selected}>${w.name} (${w.startDay}-${end})</option>`; }).join('');
}

async function loadDeptMembers() {
    if (!currentDeptId) return;
    const weekSelect = document.getElementById('deptWeekSelect');
    const week = weekSelect ? parseInt(weekSelect.value) : deptCurrentWeek;
    try { const data = await scFetchJSON(`/admin/departments/${currentDeptId}/members?year=${deptCurrentYear}&month=${deptCurrentMonth}&week=${week}`); deptMembers = data.members || []; currentDeptData = data.department || currentDeptData; renderDeptMembersTable(); }
    catch (err) { console.error('Failed to load dept members:', err); }
}

function renderDeptMembersTable() {
    const thead = document.getElementById('deptMembersTableHead');
    const tbody = document.getElementById('deptMembersTableBody');
    if (!thead || !tbody) return;
    const dept = currentDeptData; const pointFields = dept?.pointFields || [];
    let headerHtml = '<tr><th>User</th><th>Role</th><th>Dept Role</th>';
    pointFields.forEach(pf => { headerHtml += `<th>${pf.name}</th>`; });
    headerHtml += '<th>Total</th><th>Actions</th></tr>';
    thead.innerHTML = headerHtml;

    const searchVal = (document.getElementById('deptMembersSearch')?.value || '').toLowerCase();
    const roleFilterOn = document.getElementById('deptMembersRoleFilter')?.checked || false;
    let filtered = deptMembers.filter(member => {
        if (searchVal) { const name = (member.globalName || member.username || '').toLowerCase(); const id = (member.discordId || '').toLowerCase(); const charName = (member.characterName || '').toLowerCase(); if (!name.includes(searchVal) && !id.includes(searchVal) && !charName.includes(searchVal)) return false; }
        if (roleFilterOn && !member.deptRole) return false;
        return true;
    });
    filtered.sort((a, b) => { const aRoles = a.roles || []; const bRoles = b.roles || []; if (!aRoles.length && !bRoles.length) return 0; if (!aRoles.length) return 1; if (!bRoles.length) return -1; return Math.min(...aRoles.map(r => r.order ?? 999)) - Math.min(...bRoles.map(r => r.order ?? 999)); });

    if (filtered.length === 0) { tbody.innerHTML = `<tr><td colspan="${4 + pointFields.length}" style="text-align:center;padding:2rem;color:var(--text-muted)">${deptMembers.length === 0 ? 'No approved users found' : 'No members match your search'}</td></tr>`; return; }

    tbody.innerHTML = filtered.map(member => {
        const role = member.deptRole;
        const roleBadge = role ? `<span class="role-badge" style="background:${role.color || '#39FF14'}20;color:${role.color || '#39FF14'};border:1px solid ${role.color || '#39FF14'}40">${role.icon || ''} ${role.name}</span>` : '<span style="color:var(--text-muted);font-size:0.8rem;">No dept role</span>';
        const globalRolesTags = (member.roles || []).sort((a, b) => (a.order ?? 999) - (b.order ?? 999)).map(r => `<span class="role-tag" style="background:${r.color}20;color:${r.color}">${r.name}</span>`).join('');
        let pointsCells = ''; let total = 0;
        pointFields.forEach(pf => { const val = member.points[pf.key] || 0; total += val; pointsCells += `<td class="points-cell">${val}</td>`; });
        return `<tr><td><div class="user-cell"><img src="${member.avatar}" alt="" class="user-cell-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'"><div><span class="user-cell-name">${member.globalName || member.username}</span><span class="user-cell-id">${member.discordId}</span></div></div></td><td><div class="roles-cell">${globalRolesTags}</div></td><td>${roleBadge}</td>${pointsCells}<td class="points-cell" style="font-weight:600;color:var(--primary)">${total}</td><td><button class="btn btn-outline btn-sm" onclick="openEditPointsModal('${member._id}')">Edit Points</button></td></tr>`;
    }).join('');
}

function openEditPointsModal(memberId) {
    const member = deptMembers.find(m => m._id === memberId);
    if (!member) return;
    const modal = document.getElementById('editPointsModal');
    document.getElementById('editPointsUserId').value = memberId;
    document.getElementById('editPointsUserPreview').innerHTML = `<div class="user-cell"><img src="${member.avatar}" alt="" class="user-cell-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'"><div><span class="user-cell-name">${member.globalName || member.username}</span><span class="user-cell-id">${member.discordId}</span></div></div>`;
    const weekSelect = document.getElementById('deptWeekSelect');
    const weekLabel = weekSelect?.options[weekSelect.selectedIndex]?.text || `Week ${deptCurrentWeek}`;
    document.getElementById('editPointsWeekInfo').innerHTML = `<span>📅 ${new Date(deptCurrentYear, deptCurrentMonth - 1).toLocaleString('en', { month: 'long', year: 'numeric' })} — ${weekLabel}</span>`;
    const dept = currentDeptData;
    document.getElementById('editPointsFields').innerHTML = (dept?.pointFields || []).map(pf => `<div class="form-group"><label class="form-label">${pf.name}</label><input type="number" class="form-input" id="pointField_${pf.key}" value="${member.points[pf.key] || 0}" min="0" step="1"></div>`).join('');
    openModal(modal);
}

async function handleSavePoints() {
    const userId = document.getElementById('editPointsUserId').value;
    const weekSelect = document.getElementById('deptWeekSelect');
    const week = weekSelect ? parseInt(weekSelect.value) : deptCurrentWeek;
    const dept = currentDeptData; const points = {};
    (dept?.pointFields || []).forEach(pf => { points[pf.key] = parseInt(document.getElementById(`pointField_${pf.key}`)?.value) || 0; });
    try {
        const res = await scFetch(`/admin/departments/${currentDeptId}/points`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, year: deptCurrentYear, month: deptCurrentMonth, week, points }) });
        if (res.ok) { showNotification('Points saved!', 'success'); closeModal(document.getElementById('editPointsModal')); await loadDeptMembers(); }
        else { const err = await res.json(); showNotification(err.error || 'Failed to save points', 'danger'); }
    } catch (err) { showNotification('Failed to save points', 'danger'); }
}

function switchDeptViewTab(tab) {
    document.querySelectorAll('.dept-tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.deptTab === tab));
    document.getElementById('deptMembersContent')?.classList.toggle('hidden', tab !== 'members');
    document.getElementById('deptMembersContent')?.classList.toggle('active', tab === 'members');
    document.getElementById('deptLogsContent')?.classList.toggle('hidden', tab !== 'deptLogs');
    document.getElementById('deptLogsContent')?.classList.toggle('active', tab === 'deptLogs');
    if (tab === 'members') loadDeptMembers();
    else if (tab === 'deptLogs') loadDeptLogs();
}

async function loadDeptLogs() {
    if (!currentDeptId) return;
    const search = document.getElementById('deptLogSearch')?.value || '';
    try { const data = await scFetchJSON(`/admin/departments/${currentDeptId}/logs?page=${deptLogsPage}&limit=20&search=${encodeURIComponent(search)}`); deptLogs = data.logs || []; renderDeptLogsList(data.pagination); }
    catch (err) { console.error('Failed to load dept logs:', err); }
}

function renderDeptLogsList(pagination) {
    const container = document.getElementById('deptLogsList');
    const pagContainer = document.getElementById('deptLogsPagination');
    if (!container) return;
    if (deptLogs.length === 0) { container.innerHTML = '<div class="empty-state"><p>No logs found</p></div>'; if (pagContainer) pagContainer.innerHTML = ''; return; }
    const actionIcons = { department_created: '📋', department_updated: '✏️', department_deleted: '🗑️', points_updated: '📊', member_added: '➕', member_removed: '➖', application_approved: '✅', application_rejected: '❌', weekly_manager_updated: '👔' };
    container.innerHTML = deptLogs.map(log => {
        const icon = actionIcons[log.action] || '📝';
        const date = new Date(log.createdAt).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        return `<div class="event-log-item" style="cursor:pointer;" onclick="showDeptLogDetails('${log._id}')"><div class="event-log-icon">${icon}</div><div class="event-log-content"><div class="event-log-title">${log.description || log.action.replace(/_/g, ' ')}</div><div class="event-log-meta"><span>by ${log.performedByName || 'System'}</span><span>${date}</span></div></div></div>`;
    }).join('');
    if (pagContainer && pagination && pagination.pages > 1) pagContainer.innerHTML = `<button class="btn btn-outline btn-sm" ${pagination.page <= 1 ? 'disabled' : ''} onclick="deptLogsPage=${pagination.page - 1}; loadDeptLogs();">Prev</button><span class="pagination-info">Page ${pagination.page} of ${pagination.pages}</span><button class="btn btn-outline btn-sm" ${pagination.page >= pagination.pages ? 'disabled' : ''} onclick="deptLogsPage=${pagination.page + 1}; loadDeptLogs();">Next</button>`;
    else if (pagContainer) pagContainer.innerHTML = '';
}

function showDeptLogDetails(logId) {
    const log = deptLogs.find(l => l._id === logId);
    if (!log) return;
    const modal = document.getElementById('deptLogDetailModal');
    const container = document.getElementById('deptLogDetailContent');
    if (!modal || !container) return;
    const iconClass = getEventLogIconClass(log.action);
    const actionLabel = formatActionLabel(log.action) || log.action.replace(/_/g, ' ');
    container.innerHTML = `
        <div class="event-log-detail-section"><h4>Event Information</h4><div class="event-log-detail-grid"><div class="event-log-detail-item"><label>Action</label><span><span class="event-log-badge ${iconClass}">${actionLabel}</span></span></div><div class="event-log-detail-item"><label>Date & Time</label><span>${formatDateTime(log.createdAt)}</span></div></div></div>
        ${log.targetName || log.targetDiscordId ? `<div class="event-log-detail-section"><h4>Target User</h4><div class="event-log-detail-grid"><div class="event-log-detail-item"><label>Username</label><span>${log.targetName || 'Unknown'}</span></div><div class="event-log-detail-item"><label>Discord ID</label><span>${log.targetDiscordId || 'N/A'}</span></div></div></div>` : ''}
        <div class="event-log-detail-section"><h4>Performed By</h4><div class="event-log-detail-grid"><div class="event-log-detail-item"><label>Admin Username</label><span>${log.performedByName || 'System'}</span></div><div class="event-log-detail-item"><label>Admin Discord ID</label><span>${log.performedByDiscordId || 'N/A'}</span></div></div></div>
        ${log.description ? `<div class="event-log-detail-section"><h4>Description</h4><p style="color:var(--text-secondary);">${log.description}</p></div>` : ''}
        ${log.changes?.length ? `<div class="event-log-detail-section"><h4>Changes</h4><table class="changes-table"><thead><tr><th>Field</th><th>Previous Value</th><th>New Value</th></tr></thead><tbody>${log.changes.map(c => `<tr><td class="field">${c.field}</td><td class="old-value">${formatChangeValue(c.oldValue)}</td><td class="new-value">${formatChangeValue(c.newValue)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    modal.classList.remove('hidden');
}

// ===== ANALYTICS =====
function populateMonthWeekSelectors(prefix) {
    const monthSelect = document.getElementById(`${prefix}MonthSelect`);
    const weekSelect = document.getElementById(`${prefix}WeekSelect`);
    if (!monthSelect) return;
    const now = new Date(); const currentYear = now.getFullYear(); const currentMonth = now.getMonth() + 1;
    monthSelect.innerHTML = '';
    for (let i = 0; i < 12; i++) { let m = currentMonth - i; let y = currentYear; if (m <= 0) { m += 12; y--; } const monthName = new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' }); monthSelect.innerHTML += `<option value="${y}-${m}"${i === 0 ? ' selected' : ''}>${monthName}</option>`; }
    if (weekSelect) {
        const populateWeeks = () => {
            const [y, m] = monthSelect.value.split('-').map(Number);
            const daysInMonth = new Date(y, m, 0).getDate();
            const config = getDeptEffectiveWeekConfig(y, m);
            const now = new Date(); const day = now.getDate();
            const isCurrentMonth = (m === now.getMonth() + 1 && y === now.getFullYear());
            const currentWeekIdx = config.findIndex(w => day >= w.startDay && day <= w.endDay);
            const curWeek = isCurrentMonth ? (currentWeekIdx >= 0 ? currentWeekIdx + 1 : config.length) : 1;
            weekSelect.innerHTML = config.map((w, i) => { const end = Math.min(w.endDay, daysInMonth); return `<option value="${i + 1}"${isCurrentMonth && i + 1 === curWeek ? ' selected' : ''}>${w.name} (${w.startDay}-${end})</option>`; }).join('');
        };
        populateWeeks();
        monthSelect.addEventListener('change', populateWeeks);
    }
}

function populateMonthSelector(prefix) {
    const monthSelect = document.getElementById(`${prefix}MonthSelect`);
    if (!monthSelect) return;
    const now = new Date(); const currentYear = now.getFullYear(); const currentMonth = now.getMonth() + 1;
    monthSelect.innerHTML = '';
    for (let i = 0; i < 12; i++) { let m = currentMonth - i; let y = currentYear; if (m <= 0) { m += 12; y--; } const monthName = new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' }); monthSelect.innerHTML += `<option value="${y}-${m}"${i === 0 ? ' selected' : ''}>${monthName}</option>`; }
}

async function loadWeeklyPoints() {
    const monthSelect = document.getElementById('wpMonthSelect'); const weekSelect = document.getElementById('wpWeekSelect');
    if (!monthSelect || !weekSelect) return;
    const [year, month] = monthSelect.value.split('-').map(Number); const week = parseInt(weekSelect.value);
    try { const data = await scFetchJSON(`/admin/departments/analytics/weekly-points?year=${year}&month=${month}&week=${week}`); renderWeeklyPointsGrid(data.results || []); }
    catch (err) { console.error('Failed to load weekly points:', err); }
}

function renderWeeklyPointsGrid(results) {
    const grid = document.getElementById('weeklyPointsGrid');
    if (!grid) return;
    if (results.length === 0) { grid.innerHTML = '<div class="empty-state"><p>No departments found</p></div>'; return; }
    const rankClasses = ['gold', 'silver', 'bronze'];
    grid.innerHTML = results.map(item => {
        const dept = item.department;
        const topHtml = item.topUsers.length === 0 ? '<div class="weekly-empty">No data for this week</div>' : item.topUsers.map((u, i) => `<div class="weekly-top-item"><span class="weekly-rank ${rankClasses[i] || ''}">${i + 1}</span><div class="weekly-top-user"><img src="${u.avatar}" alt="" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'"><div class="weekly-top-user-info"><span class="username">${u.username}</span></div></div><span class="weekly-top-points">${u.totalPoints} pts</span></div>`).join('');
        return `<div class="weekly-dept-card" style="border-top:3px solid ${dept.color || '#39FF14'}"><div class="weekly-dept-card-header"><div class="dept-info"><span class="dept-icon" style="color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span><span class="dept-name">${dept.name}</span></div></div><div class="weekly-top-list">${topHtml}</div></div>`;
    }).join('');
}

async function loadWeeklyManager() {
    const monthSelect = document.getElementById('wmMonthSelect');
    if (!monthSelect) return;
    const [year, month] = monthSelect.value.split('-').map(Number);
    try { const data = await scFetchJSON(`/admin/departments/analytics/weekly-manager?year=${year}&month=${month}&week=1`); renderWeeklyManagerGrid(data.results || []); }
    catch (err) { console.error('Failed to load month manager:', err); }
}

function renderWeeklyManagerGrid(results) {
    const grid = document.getElementById('weeklyManagerGrid');
    if (!grid) return;
    if (results.length === 0) { grid.innerHTML = '<div class="empty-state"><p>No departments found</p></div>'; return; }
    const rankClasses = ['gold', 'silver', 'bronze'];
    grid.innerHTML = results.map(item => {
        const dept = item.department;
        const managersHtml = item.managers.length === 0 ? '<div class="weekly-empty">Not set for this week</div>' : item.managers.map(mgr => `<div class="weekly-top-item"><span class="weekly-rank ${rankClasses[mgr.rank - 1] || ''}">${mgr.rank}</span><div class="weekly-top-user"><img src="${mgr.avatar}" alt="" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'"><div class="weekly-top-user-info"><span class="username">${mgr.username}</span></div></div></div>`).join('');
        return `<div class="weekly-dept-card" style="border-top:3px solid ${dept.color || '#39FF14'}"><div class="weekly-dept-card-header"><div class="dept-info"><span class="dept-icon" style="color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span><span class="dept-name">${dept.name}</span></div><button class="btn btn-outline btn-sm" onclick="openWeeklyManagerModal('${dept.id}')">Set</button></div><div class="weekly-top-list">${managersHtml}</div></div>`;
    }).join('');
}

async function openWeeklyManagerModal(deptId) {
    const modal = document.getElementById('weeklyManagerModal');
    document.getElementById('wmDeptId').value = deptId;
    const dept = departments.find(d => d._id === deptId);
    document.getElementById('wmModalTitle').textContent = `Set Month Manager — ${dept?.name || 'Department'}`;
    const monthSelect = document.getElementById('wmMonthSelect');
    const [year, month] = monthSelect.value.split('-').map(Number);
    try {
        const data = await scFetchJSON(`/admin/departments/${deptId}/members?year=${year}&month=${month}&week=1`);
        const members = (data.members || []).filter(m => m.deptRole);
        const wmData = await scFetchJSON(`/admin/departments/analytics/weekly-manager?year=${year}&month=${month}&week=1`);
        let existingManagers = []; const deptResult = wmData.results?.find(r => r.department.id === deptId); existingManagers = deptResult?.managers || [];
        for (let rank = 1; rank <= 3; rank++) {
            const select = document.getElementById(`wmRank${rank}`);
            if (!select) continue;
            const existing = existingManagers.find(m => m.rank === rank);
            select.innerHTML = '<option value="">— Select —</option>' + members.map(m => `<option value="${m._id}" ${existing?.userId === m._id ? 'selected' : ''}>${m.globalName || m.username}</option>`).join('');
        }
        openModal(modal);
    } catch (err) { showNotification('Failed to load members', 'danger'); }
}

async function handleSaveWeeklyManager() {
    const deptId = document.getElementById('wmDeptId').value;
    const monthSelect = document.getElementById('wmMonthSelect');
    const [year, month] = monthSelect.value.split('-').map(Number);
    const entries = [];
    for (let rank = 1; rank <= 3; rank++) { const select = document.getElementById(`wmRank${rank}`); const userId = select?.value; if (userId) entries.push({ userId, rank }); }
    try {
        const res = await scFetch('/admin/departments/analytics/weekly-manager', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ departmentId: deptId, year, month, week: 1, entries }) });
        if (res.ok) { showNotification('Month manager saved!', 'success'); closeModal(document.getElementById('weeklyManagerModal')); await loadWeeklyManager(); }
        else { const err = await res.json(); showNotification(err.error || 'Failed to save', 'danger'); }
    } catch (err) { showNotification('Failed to save month manager', 'danger'); }
}

async function loadAdminOfMonth() {
    const monthSelect = document.getElementById('aomMonthSelect');
    if (!monthSelect) return;
    const [year, month] = monthSelect.value.split('-').map(Number);
    try { const data = await scFetchJSON(`/admin/departments/analytics/admin-of-month?year=${year}&month=${month}`); renderAdminOfMonthLeaderboard(data.leaderboard || [], data.departments || {}); }
    catch (err) { console.error('Failed to load admin of month:', err); }
}

function renderAdminOfMonthLeaderboard(leaderboard, deptMap) {
    const container = document.getElementById('aomLeaderboard');
    if (!container) return;
    if (leaderboard.length === 0) { container.innerHTML = '<div class="aom-empty"><h3>🏆</h3><p>No data for this month</p></div>'; return; }
    const top3 = leaderboard.slice(0, 3); const rest = leaderboard.slice(3);
    const podiumOrder = [1, 0, 2]; const rankLabels = ['🥇', '🥈', '🥉']; const podiumClasses = ['first', 'second', 'third'];
    let podiumHtml = '<div class="aom-podium">';
    podiumOrder.forEach(idx => {
        const entry = top3[idx];
        if (!entry) { podiumHtml += '<div class="aom-podium-item"></div>'; return; }
        const breakdownHtml = Object.entries(entry.departmentBreakdown || {}).map(([did, pts]) => { const d = deptMap[did]; return d ? `<span class="aom-dept-tag" style="color:${d.color || '#39FF14'}">${d.icon || ''} ${d.name}: ${pts}</span>` : ''; }).join('');
        podiumHtml += `<div class="aom-podium-item ${podiumClasses[idx]}"><div class="aom-podium-rank">${rankLabels[idx]}</div><img src="${entry.avatar}" alt="" class="aom-podium-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'"><div class="aom-podium-name">${entry.username}</div><div class="aom-podium-points">${entry.totalPoints} pts</div><div class="aom-podium-label">Total Points</div><div class="aom-breakdown">${breakdownHtml}</div></div>`;
    });
    podiumHtml += '</div>';
    let listHtml = '';
    if (rest.length > 0) {
        listHtml = '<div class="aom-list">' + rest.map(entry => {
            const breakdownHtml = Object.entries(entry.departmentBreakdown || {}).map(([did, pts]) => { const d = deptMap[did]; return d ? `<span class="aom-dept-tag" style="color:${d.color || '#39FF14'}">${d.icon || ''} ${d.name}: ${pts}</span>` : ''; }).join('');
            return `<div class="aom-list-item"><span class="aom-list-rank">#${entry.rank}</span><img src="${entry.avatar}" alt="" class="aom-list-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'"><div class="aom-list-info"><span class="aom-list-name">${entry.username}</span><div class="aom-list-roles">${breakdownHtml}</div></div><span class="aom-list-points">${entry.totalPoints} pts</span></div>`;
        }).join('') + '</div>';
    }
    container.innerHTML = podiumHtml + listHtml;
}

// ===== VACATION REQUESTS (Admin) =====
async function loadVacationRequests() {
    try { const data = await scFetchJSON('/admin/vacations'); vacationRequests = data.requests || []; updatePendingVacationsCount(); }
    catch (err) { console.error('Failed to load vacation requests:', err); }
}

function updatePendingVacationsCount() { const count = vacationRequests.filter(r => r.status === 'pending').length; const badge = document.getElementById('pendingVacationsCount'); if (badge) badge.textContent = count; }

function renderVacationsTable() {
    const tbody = document.getElementById('vacationsTableBody');
    if (!tbody) return;
    const search = (document.getElementById('vacSearchAdmin')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('vacStatusFilter')?.value || '';
    let filtered = vacationRequests;
    if (search) filtered = filtered.filter(r => r.username.toLowerCase().includes(search) || r.discordId.includes(search));
    if (statusFilter) filtered = filtered.filter(r => r.status === statusFilter);
    if (filtered.length === 0) { tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text-muted);">No vacation requests found</td></tr>'; return; }
    tbody.innerHTML = filtered.map(r => {
        const start = new Date(r.startDate).toLocaleDateString(); const end = new Date(r.endDate).toLocaleDateString();
        const typeLabel = r.type === 'cut' ? '<span class="status-badge badge-warning">Cut</span>' : '<span class="status-badge badge-info">Vacation</span>';
        const statusBadge = r.status === 'approved' ? '<span class="status-badge badge-success">Approved</span>' : r.status === 'rejected' ? '<span class="status-badge badge-danger">Rejected</span>' : '<span class="status-badge badge-warning">Pending</span>';
        const actions = r.status === 'pending' ? `<button class="btn btn-outline btn-sm" onclick="openReviewModal('${r._id}', 'vacation')">Review</button>` : `<button class="btn btn-outline btn-sm btn-danger" onclick="deleteVacationRequest('${r._id}')">Delete</button>`;
        return `<tr><td><strong>${r.username}</strong><br><small style="color:var(--text-muted)">${r.discordId}</small></td><td>${typeLabel}</td><td>${start}</td><td>${end}</td><td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${r.reason}">${r.reason}</td><td>${statusBadge}</td><td>${actions}</td></tr>`;
    }).join('');
}

async function deleteVacationRequest(id) {
    if (!confirm('Delete this vacation request?')) return;
    try { const res = await scFetch(`/admin/vacations/${id}`, { method: 'DELETE' }); if (res.ok) { showNotification('Vacation request deleted', 'success'); await loadVacationRequests(); renderVacationsTable(); } }
    catch (err) { showNotification('Failed to delete', 'danger'); }
}

// ===== RESIGNATION REQUESTS (Admin) =====
async function loadResignationRequests() {
    try { const data = await scFetchJSON('/admin/resignations'); resignationRequests = data.requests || []; updatePendingResignationsCount(); }
    catch (err) { console.error('Failed to load resignation requests:', err); }
}

function updatePendingResignationsCount() { const count = resignationRequests.filter(r => r.status === 'pending').length; const badge = document.getElementById('pendingResignationsCount'); if (badge) badge.textContent = count; }

function renderResignationsTable() {
    const tbody = document.getElementById('resignationsTableBody');
    if (!tbody) return;
    const search = (document.getElementById('resSearchAdmin')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('resStatusFilter')?.value || '';
    let filtered = resignationRequests;
    if (search) filtered = filtered.filter(r => r.username.toLowerCase().includes(search) || r.discordId.includes(search));
    if (statusFilter) filtered = filtered.filter(r => r.status === statusFilter);
    if (filtered.length === 0) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--text-muted);">No resignation requests found</td></tr>'; return; }
    tbody.innerHTML = filtered.map(r => {
        const submitted = new Date(r.createdAt).toLocaleDateString();
        const statusBadge = r.status === 'approved' ? '<span class="status-badge badge-success">Approved</span>' : r.status === 'rejected' ? '<span class="status-badge badge-danger">Rejected</span>' : '<span class="status-badge badge-warning">Pending</span>';
        const actions = r.status === 'pending' ? `<button class="btn btn-outline btn-sm" onclick="openReviewModal('${r._id}', 'resignation')">Review</button>` : `<button class="btn btn-outline btn-sm btn-danger" onclick="deleteResignationRequest('${r._id}')">Delete</button>`;
        return `<tr><td><strong>${r.username}</strong><br><small style="color:var(--text-muted)">${r.discordId}</small></td><td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${r.reason}">${r.reason}</td><td>${statusBadge}</td><td>${submitted}</td><td>${actions}</td></tr>`;
    }).join('');
}

async function deleteResignationRequest(id) {
    if (!confirm('Delete this resignation request?')) return;
    try { const res = await scFetch(`/admin/resignations/${id}`, { method: 'DELETE' }); if (res.ok) { showNotification('Resignation request deleted', 'success'); await loadResignationRequests(); renderResignationsTable(); } }
    catch (err) { showNotification('Failed to delete', 'danger'); }
}

// ===== REVIEW MODAL =====
function openReviewModal(id, type) {
    document.getElementById('reviewRequestId').value = id;
    document.getElementById('reviewRequestType').value = type;
    document.getElementById('reviewRequestNote').value = '';
    let details = '';
    if (type === 'vacation') {
        const req = vacationRequests.find(r => r._id === id);
        if (req) { const start = new Date(req.startDate).toLocaleDateString(); const end = new Date(req.endDate).toLocaleDateString(); details = `<div style="background:rgba(255,255,255,0.05);border-radius:8px;padding:1rem;"><p><strong>User:</strong> ${req.username}</p><p><strong>Type:</strong> ${req.type === 'cut' ? 'Cut Vacation' : 'Vacation'}</p><p><strong>Dates:</strong> ${start} → ${end}</p><p><strong>Reason:</strong> ${req.reason}</p></div>`; }
        document.getElementById('reviewRequestTitle').textContent = 'Review Vacation Request';
    } else {
        const req = resignationRequests.find(r => r._id === id);
        if (req) details = `<div style="background:rgba(255,255,255,0.05);border-radius:8px;padding:1rem;"><p><strong>User:</strong> ${req.username}</p><p><strong>Reason:</strong> ${req.reason}</p><p><strong>Submitted:</strong> ${new Date(req.createdAt).toLocaleDateString()}</p></div>`;
        document.getElementById('reviewRequestTitle').textContent = 'Review Resignation Request';
    }
    document.getElementById('reviewRequestDetails').innerHTML = details;
    openModal(document.getElementById('reviewRequestModal'));
}

async function handleReviewRequest(status) {
    const id = document.getElementById('reviewRequestId').value;
    const type = document.getElementById('reviewRequestType').value;
    const reviewNote = document.getElementById('reviewRequestNote').value.trim();
    const endpoint = type === 'vacation' ? `/admin/vacations/${id}/review` : `/admin/resignations/${id}/review`;
    try {
        const res = await scFetch(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, reviewNote }) });
        if (res.ok) {
            showNotification(`Request ${status}!`, 'success'); closeModal(document.getElementById('reviewRequestModal'));
            if (type === 'vacation') { await loadVacationRequests(); renderVacationsTable(); } else { await loadResignationRequests(); renderResignationsTable(); }
        } else { const err = await res.json(); showNotification(err.error || 'Failed to review request', 'danger'); }
    } catch (err) { showNotification('Failed to review request', 'danger'); }
}

// ===== VACATION/RESIGNATION EVENT LISTENERS =====
document.getElementById('vacSearchAdmin')?.addEventListener('input', renderVacationsTable);
document.getElementById('vacStatusFilter')?.addEventListener('change', renderVacationsTable);
document.getElementById('refreshVacationsBtn')?.addEventListener('click', async () => { await loadVacationRequests(); renderVacationsTable(); });
document.getElementById('resSearchAdmin')?.addEventListener('input', renderResignationsTable);
document.getElementById('resStatusFilter')?.addEventListener('change', renderResignationsTable);
document.getElementById('refreshResignationsBtn')?.addEventListener('click', async () => { await loadResignationRequests(); renderResignationsTable(); });

// ===================================================
// =================== RULES ========================
// ===================================================

let adminRules = [];
let expandedRuleGroups = new Set();
let dragSrcRuleGroup = null;

async function loadAdminRules() {
    try {
        const data = await scFetchJSON('/admin/rules');
        adminRules = data.rules || [];
        renderAdminRules();
    } catch (err) {
        const container = document.getElementById('rulesListAdmin');
        if (container) container.innerHTML = `<div class="empty-state"><p>Failed to load rules.</p></div>`;
    }
}

function renderAdminRules() {
    const container = document.getElementById('rulesListAdmin');
    if (!container) return;
    const sorted = [...adminRules].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    if (sorted.length === 0) {
        container.innerHTML = `<div class="empty-state"><div style="font-size:3rem;margin-bottom:1rem;">📋</div><h3>No rule groups yet</h3><p>Create your first rule group to get started.</p></div>`;
        return;
    }
    container.innerHTML = sorted.map(group => {
        const isOpen = expandedRuleGroups.has(group._id || group.id);
        const items = group.rules || [];
        const colorBg = group.color ? group.color + '2e' : 'rgba(57,255,20,0.18)';
        return `
        <div class="admin-rule-group${isOpen ? ' open' : ''}" draggable="true" data-group-id="${group._id || group.id}">
            <div class="admin-rule-group-header" onclick="toggleScRuleGroup('${group._id || group.id}')">
                <span class="rule-drag-handle" onclick="event.stopPropagation()">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" opacity="0.4">
                        <circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/>
                        <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
                        <circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/>
                    </svg>
                </span>
                <span class="rule-group-icon" style="background:${colorBg};color:${group.color||'#39ff14'};">${group.icon || '📋'}</span>
                <div class="rule-group-info">
                    <span class="rule-group-name">${scEscHtml(group.name)}</span>
                    <span class="rule-group-count">${items.length} rule${items.length !== 1 ? 's' : ''}${group.isActive ? '' : ' · <em>hidden</em>'}</span>
                </div>
                <div class="rule-group-actions" onclick="event.stopPropagation()">
                    <button class="btn btn-sm btn-outline" onclick="openScRuleModal('${group._id || group.id}')" title="Edit group">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteScRuleGroup('${group._id || group.id}')" title="Delete group">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
                <span class="rule-group-chevron">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
                </span>
            </div>
            <div class="admin-rule-group-body">
                ${items.length > 0 ? `
                <table class="rules-items-table">
                    <thead><tr>
                        <th class="ri-col-num">#</th>
                        <th class="ri-col-name">Rule</th>
                        <th class="ri-col-desc">Description</th>
                        <th class="ri-col-actions">Actions</th>
                    </tr></thead>
                    <tbody>
                        ${items.map((item, idx) => `
                        <tr>
                            <td class="ri-col-num" style="color:${group.color||'#39ff14'};font-weight:700;">${String(idx+1).padStart(2,'0')}</td>
                            <td class="ri-col-name"><strong>${scEscHtml(item.name)}</strong></td>
                            <td class="ri-col-desc">${item.description ? scEscHtml(item.description).slice(0,120)+(item.description.length>120?'…':'') : '<span style="opacity:.4">—</span>'}</td>
                            <td class="ri-col-actions">
                                <button class="btn btn-sm btn-outline" onclick="openScRuleItemModal('${group._id||group.id}','${item._id||item.id}')" title="Edit">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                </button>
                                <button class="btn btn-sm btn-danger" onclick="deleteScRuleItem('${group._id||group.id}','${item._id||item.id}')" title="Delete">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                </button>
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>` : `<div style="padding:1rem 1.25rem;color:var(--text-muted);font-size:0.88rem;">No rules yet — add one below.</div>`}
                <div class="admin-rule-group-footer">
                    <button class="btn btn-sm btn-outline" onclick="openScRuleItemModal('${group._id||group.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Add Rule
                    </button>
                </div>
            </div>
        </div>`;
    }).join('');
    initScRuleGroupDragDrop();
}

function toggleScRuleGroup(groupId) {
    if (expandedRuleGroups.has(groupId)) expandedRuleGroups.delete(groupId);
    else expandedRuleGroups.add(groupId);
    renderAdminRules();
}

function openScRuleModal(groupId) {
    const isEdit = !!groupId;
    document.getElementById('scRuleModalTitle').textContent = isEdit ? 'Edit Rule Group' : 'Create Rule Group';
    document.getElementById('scRuleSubmitBtn').textContent = isEdit ? 'Save Changes' : 'Create Group';
    document.getElementById('scRuleEditId').value = groupId || '';
    if (isEdit) {
        const g = adminRules.find(r => (r._id || r.id) === groupId);
        if (g) {
            document.getElementById('scRuleNameInput').value = g.name || '';
            document.getElementById('scRuleIconInput').value = g.icon || '📋';
            document.getElementById('scRuleColorInput').value = g.color || '#39ff14';
            document.getElementById('scRuleIsActiveInput').checked = g.isActive !== false;
        }
    } else {
        document.getElementById('scRuleNameInput').value = '';
        document.getElementById('scRuleIconInput').value = '📋';
        document.getElementById('scRuleColorInput').value = '#39ff14';
        document.getElementById('scRuleIsActiveInput').checked = true;
    }
    document.getElementById('scRuleModal').classList.remove('hidden');
}

async function handleScRuleFormSubmit(e) {
    e.preventDefault();
    const groupId = document.getElementById('scRuleEditId').value;
    const name = document.getElementById('scRuleNameInput').value.trim();
    const icon = document.getElementById('scRuleIconInput').value.trim() || '📋';
    const color = document.getElementById('scRuleColorInput').value;
    const isActive = document.getElementById('scRuleIsActiveInput').checked;
    if (!name) return showNotification('Group name is required', 'danger');
    try {
        const url = groupId ? `/admin/rules/${groupId}` : '/admin/rules';
        const method = groupId ? 'PUT' : 'POST';
        const res = await scFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, icon, color, isActive }) });
        const data = await res.json();
        if (!res.ok) return showNotification(data.error || 'Failed to save', 'danger');
        document.getElementById('scRuleModal').classList.add('hidden');
        showNotification(groupId ? 'Rule group updated!' : 'Rule group created!', 'success');
        await loadAdminRules();
    } catch (err) { showNotification('Failed to save rule group', 'danger'); }
}

function openScRuleItemModal(groupId, itemId) {
    const isEdit = !!itemId;
    document.getElementById('scRuleItemModalTitle').textContent = isEdit ? 'Edit Rule' : 'Add Rule';
    document.getElementById('scRuleItemSubmitBtn').textContent = isEdit ? 'Save Changes' : 'Add Rule';
    document.getElementById('scRuleItemGroupId').value = groupId;
    document.getElementById('scRuleItemEditId').value = itemId || '';
    if (isEdit) {
        const group = adminRules.find(g => (g._id||g.id) === groupId);
        const item = group?.rules?.find(r => (r._id||r.id) === itemId);
        if (item) {
            document.getElementById('scRuleItemNameInput').value = item.name || '';
            document.getElementById('scRuleItemDescInput').value = item.description || '';
        }
    } else {
        document.getElementById('scRuleItemNameInput').value = '';
        document.getElementById('scRuleItemDescInput').value = '';
    }
    document.getElementById('scRuleItemModal').classList.remove('hidden');
}

async function handleScRuleItemFormSubmit(e) {
    e.preventDefault();
    const groupId = document.getElementById('scRuleItemGroupId').value;
    const itemId = document.getElementById('scRuleItemEditId').value;
    const name = document.getElementById('scRuleItemNameInput').value.trim();
    const description = document.getElementById('scRuleItemDescInput').value.trim();
    if (!name) return showNotification('Rule name is required', 'danger');
    try {
        const url = itemId ? `/admin/rules/${groupId}/items/${itemId}` : `/admin/rules/${groupId}/items`;
        const method = itemId ? 'PUT' : 'POST';
        const res = await scFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, description }) });
        const data = await res.json();
        if (!res.ok) return showNotification(data.error || 'Failed to save', 'danger');
        document.getElementById('scRuleItemModal').classList.add('hidden');
        showNotification(itemId ? 'Rule updated!' : 'Rule added!', 'success');
        const idx = adminRules.findIndex(g => (g._id||g.id) === groupId);
        if (idx !== -1) adminRules[idx] = data.rule;
        expandedRuleGroups.add(groupId);
        renderAdminRules();
    } catch (err) { showNotification('Failed to save rule', 'danger'); }
}

async function deleteScRuleGroup(groupId) {
    const group = adminRules.find(g => (g._id||g.id) === groupId);
    if (!confirm(`Delete rule group "${group?.name || groupId}"? This will also delete all rules inside it.`)) return;
    try {
        const res = await scFetch(`/admin/rules/${groupId}`, { method: 'DELETE' });
        if (!res.ok) { const d = await res.json(); return showNotification(d.error || 'Failed to delete', 'danger'); }
        expandedRuleGroups.delete(groupId);
        showNotification('Rule group deleted.', 'success');
        await loadAdminRules();
    } catch (err) { showNotification('Failed to delete rule group', 'danger'); }
}

async function deleteScRuleItem(groupId, itemId) {
    if (!confirm('Delete this rule?')) return;
    try {
        const res = await scFetch(`/admin/rules/${groupId}/items/${itemId}`, { method: 'DELETE' });
        if (!res.ok) { const d = await res.json(); return showNotification(d.error || 'Failed to delete', 'danger'); }
        showNotification('Rule deleted.', 'success');
        const group = adminRules.find(g => (g._id||g.id) === groupId);
        if (group) group.rules = (group.rules || []).filter(r => (r._id||r.id) !== itemId);
        expandedRuleGroups.add(groupId);
        renderAdminRules();
    } catch (err) { showNotification('Failed to delete rule', 'danger'); }
}

async function saveScRuleGroupOrder() {
    const container = document.getElementById('rulesListAdmin');
    if (!container) return;
    const orderedIds = [...container.querySelectorAll('.admin-rule-group[data-group-id]')].map(el => el.dataset.groupId);
    try {
        const res = await scFetch('/admin/rules/reorder', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderedIds }) });
        if (!res.ok) return;
        const data = await res.json();
        adminRules = data.rules || adminRules;
    } catch (err) { /* silently ignore */ }
}

function initScRuleGroupDragDrop() {
    const container = document.getElementById('rulesListAdmin');
    if (!container) return;
    const cards = container.querySelectorAll('.admin-rule-group[draggable]');
    cards.forEach(card => {
        card.addEventListener('dragstart', e => { dragSrcRuleGroup = card; e.dataTransfer.effectAllowed = 'move'; card.classList.add('dragging'); });
        card.addEventListener('dragend', () => { card.classList.remove('dragging'); container.querySelectorAll('.admin-rule-group').forEach(c => c.classList.remove('drag-over')); saveScRuleGroupOrder(); });
        card.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; });
        card.addEventListener('dragenter', e => { e.preventDefault(); if (card !== dragSrcRuleGroup) card.classList.add('drag-over'); });
        card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
        card.addEventListener('drop', e => {
            e.preventDefault(); e.stopPropagation();
            if (dragSrcRuleGroup && dragSrcRuleGroup !== card) {
                const allCards = [...container.querySelectorAll('.admin-rule-group')];
                const srcIdx = allCards.indexOf(dragSrcRuleGroup);
                const dstIdx = allCards.indexOf(card);
                if (srcIdx < dstIdx) card.after(dragSrcRuleGroup); else card.before(dragSrcRuleGroup);
            }
            card.classList.remove('drag-over');
        });
    });
}

function scEscHtml(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

