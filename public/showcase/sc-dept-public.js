/**
 * Showcase dept-public.js — Department & Analytics views for dashboard + profile (guild-scoped)
 * Ported from viceshow dept-public.js — all API calls use scFetch/scFetchJSON
 */

// ===== STATE =====
let myDeptData = [];
let pubCurrentDeptId = null;
let pubDeptMembers = [];
let pubCurrentDeptObj = null;
let pubDeptYear = new Date().getFullYear();
let pubDeptMonth = new Date().getMonth() + 1;
let pubDeptWeek = getPubCurrentWeek();
let pubDeptLogs = [];
let pubDeptLogsPage = 1;

// ===== GUILD WEEK CONFIG =====
let deptWeekConfigMonthly = {};  // { "2026-04": [{name, startDay, endDay}, ...] }
let deptWeekConfigDefault = null;

const _DEPT_WC_DEFAULT = [
    { name: 'Week 1', startDay: 1,  endDay: 7  },
    { name: 'Week 2', startDay: 8,  endDay: 14 },
    { name: 'Week 3', startDay: 15, endDay: 21 },
    { name: 'Week 4', startDay: 22, endDay: 28 },
    { name: 'Week 5', startDay: 29, endDay: 31 }
];

function getDeptEffectiveWeekConfig(year, month) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const stored = deptWeekConfigMonthly[key];
    const def = (deptWeekConfigDefault && deptWeekConfigDefault.length > 0) ? deptWeekConfigDefault : _DEPT_WC_DEFAULT;
    return (stored && stored.length > 0) ? stored : def;
}

async function loadDeptWeekConfig() {
    try {
        const data = await scFetchJSON('/analytics/week-config');
        deptWeekConfigMonthly = data.weekConfigMonthly || {};
        deptWeekConfigDefault = data.defaultConfig    || null;
    } catch (err) { console.error('loadDeptWeekConfig:', err); }
}
let pubAllRoles = [];

function getPubCurrentWeek() {
    const day = new Date().getDate();
    if (day <= 7) return 1;
    if (day <= 14) return 2;
    if (day <= 21) return 3;
    if (day <= 28) return 4;
    return 5;
}

// ===== PANEL IDS =====
const PUB_PANEL_IDS = [
    'userDeptPanel',
    'pubWeeklyPointsContainer',
    'pubWeeklyManagerContainer',
    'pubAdminOfMonthContainer',
    'requestVacationContainer',
    'cutVacationContainer',
    'requestResignationContainer'
];
const PUB_ANALYTICS_NAV = ['navWpLink', 'navWmLink', 'navAomLink'];
const PUB_MGMT_NAV = ['navVacationBtn', 'navCutVacationBtn', 'navResignationBtn'];

// ===== LOAD & BUILD SIDEBAR =====
async function loadMyDepartments() {
    try {
        const data = await scFetchJSON('/my-departments');
        myDeptData = data.departments || [];
        buildDeptSidebar();
    } catch (err) {
        console.error('Failed to load my departments:', err);
    }
}

async function loadPublicAnalytics() {
    buildAnalyticsSidebar();
}

function buildDeptSidebar() {
    const divider = document.getElementById('userDeptDivider');
    const label = document.getElementById('userDeptLabel');
    const container = document.getElementById('userSidebarDeptItems');
    if (!container) return;

    if (myDeptData.length === 0) {
        if (divider) divider.classList.add('hidden');
        if (label) label.classList.add('hidden');
        container.innerHTML = '';
        return;
    }

    if (divider) { divider.classList.remove('hidden'); divider.style.display = ''; }
    if (label) { label.classList.remove('hidden'); label.style.display = ''; }

    container.innerHTML = myDeptData.map(d => `
        <a href="#" class="nav-item" id="userDeptNav_${d.department._id}"
           onclick="switchPubView('dept_${d.department._id}'); return false;"
           style="padding-left:1.35rem">
            <span style="font-size:1rem;width:20px;text-align:center;flex-shrink:0;color:${d.department.color || 'var(--accent)'}">${d.department.icon || '📋'}</span>
            <span>${d.department.name}</span>
        </a>
    `).join('');
}

function buildAnalyticsSidebar() {
    const divider = document.getElementById('userAnalyticsDivider');
    const label = document.getElementById('userAnalyticsLabel');
    const wpLink = document.getElementById('navWpLink');
    const wmLink = document.getElementById('navWmLink');
    const aomLink = document.getElementById('navAomLink');

    if (divider) { divider.classList.remove('hidden'); divider.style.display = ''; }
    if (label) { label.classList.remove('hidden'); label.style.display = ''; }
    if (wpLink) { wpLink.classList.remove('hidden'); wpLink.style.display = 'flex'; }
    if (wmLink) { wmLink.classList.remove('hidden'); wmLink.style.display = 'flex'; }
    if (aomLink) { aomLink.classList.remove('hidden'); aomLink.style.display = 'flex'; }
}

// ===== VIEW SWITCHING =====
function switchPubView(view) {
    PUB_ANALYTICS_NAV.forEach(id => document.getElementById(id)?.classList.remove('active'));
    PUB_MGMT_NAV.forEach(id => document.getElementById(id)?.classList.remove('active'));
    document.querySelectorAll('#userSidebarDeptItems .nav-item').forEach(el => el.classList.remove('active'));

    document.querySelectorAll('.content-body').forEach(v => v.classList.add('hidden'));

    if (view.startsWith('dept_')) {
        const deptId = view.replace('dept_', '');
        document.getElementById('userDeptPanel')?.classList.remove('hidden');
        document.getElementById(`userDeptNav_${deptId}`)?.classList.add('active');
        openPubDepartmentView(deptId);

    } else if (view === 'weeklyPoints') {
        document.getElementById('pubWeeklyPointsContainer')?.classList.remove('hidden');
        document.getElementById('navWpLink')?.classList.add('active');
        populatePubMonthWeekSelectors('pubWp', loadPubWeeklyPoints);
        loadPubWeeklyPoints();

    } else if (view === 'weeklyManager') {
        document.getElementById('pubWeeklyManagerContainer')?.classList.remove('hidden');
        document.getElementById('navWmLink')?.classList.add('active');
        populatePubMonthSelector('pubWm', loadPubWeeklyManager);
        loadPubWeeklyManager();

    } else if (view === 'adminOfMonth') {
        document.getElementById('pubAdminOfMonthContainer')?.classList.remove('hidden');
        document.getElementById('navAomLink')?.classList.add('active');
        populatePubMonthSelector('pubAom', loadPubAdminOfMonth);
        loadPubAdminOfMonth();

    } else if (view === 'requestVacation') {
        document.getElementById('requestVacationContainer')?.classList.remove('hidden');
        document.getElementById('navVacationBtn')?.classList.add('active');
        loadMyVacations('vacation');

    } else if (view === 'cutVacation') {
        document.getElementById('cutVacationContainer')?.classList.remove('hidden');
        document.getElementById('navCutVacationBtn')?.classList.add('active');
        loadCutVacationView();

    } else if (view === 'requestResignation') {
        document.getElementById('requestResignationContainer')?.classList.remove('hidden');
        document.getElementById('navResignationBtn')?.classList.add('active');
        loadMyResignations();

    } else {
        const mainContent = document.querySelector('.content-body');
        if (mainContent) mainContent.classList.remove('hidden');
    }
}

function showUserPanel(type, deptId) {
    if (type === 'dept' && deptId) switchPubView('dept_' + deptId);
    else switchPubView(type);
}
function hideUserPanel() { switchPubView('default'); }

// ===== DEPARTMENT VIEW =====
async function openPubDepartmentView(deptId) {
    pubCurrentDeptId = deptId;
    const dData = myDeptData.find(x => x.department._id === deptId);
    if (dData) pubCurrentDeptObj = dData.department;

    renderPubDeptHeader();
    populatePubDeptMonthWeekSelectors();
    switchPubDeptViewTab('members');
    await loadPubDeptMembers();
}

function renderPubDeptHeader() {
    const header = document.getElementById('pubDeptViewHeader');
    if (!header || !pubCurrentDeptObj) return;
    const dept = pubCurrentDeptObj;
    const isFullAdmin = typeof userProfile !== 'undefined' && userProfile && (userProfile.isAdmin || userProfile.isSuperAdmin);
    const editBtn = isFullAdmin ? `
        <button class="btn btn-outline btn-sm" onclick="openPubDepartmentModal()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
            Edit Department
        </button>
    ` : '';
    header.innerHTML = `
        <div class="dept-header-left">
            <span class="dept-header-icon" style="background:${dept.color || '#39FF14'}20;color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span>
            <div>
                <h2 style="color:${dept.color || '#39FF14'}">${dept.name}</h2>
                <p>${dept.description || ''}</p>
            </div>
        </div>
        ${editBtn}
    `;
}

// ===== TAB SWITCHING =====
function switchPubDeptViewTab(tab) {
    document.querySelectorAll('#userDeptPanel .dept-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.deptTab === tab);
    });
    document.getElementById('pubDeptMembersContent')?.classList.toggle('hidden', tab !== 'members');
    document.getElementById('pubDeptMembersContent')?.classList.toggle('active', tab === 'members');
    document.getElementById('pubDeptLogsContent')?.classList.toggle('hidden', tab !== 'deptLogs');
    document.getElementById('pubDeptLogsContent')?.classList.toggle('active', tab === 'deptLogs');

    if (tab === 'members') loadPubDeptMembers();
    else if (tab === 'deptLogs') loadPubDeptLogs();
}

// ===== MONTH/WEEK SELECTORS =====
function populatePubDeptMonthWeekSelectors() {
    const monthSelect = document.getElementById('pubDeptMonthSelect');
    const weekSelect = document.getElementById('pubDeptWeekSelect');
    if (!monthSelect || !weekSelect) return;

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    monthSelect.innerHTML = '';
    for (let i = 0; i < 12; i++) {
        let m = currentMonth - i; let y = currentYear;
        if (m <= 0) { m += 12; y--; }
        const label = new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' });
        const sel = (y === pubDeptYear && m === pubDeptMonth) ? 'selected' : '';
        monthSelect.innerHTML += `<option value="${y}-${m}" ${sel}>${label}</option>`;
    }

    populatePubDeptWeekSelect();

    monthSelect.onchange = () => {
        const [y, m] = monthSelect.value.split('-').map(Number);
        pubDeptYear = y;
        pubDeptMonth = m;
        populatePubDeptWeekSelect();
        loadPubDeptMembers();
    };
    weekSelect.onchange = () => loadPubDeptMembers();
}

function populatePubDeptWeekSelect() {
    const weekSelect = document.getElementById('pubDeptWeekSelect');
    if (!weekSelect) return;
    const daysInMonth = new Date(pubDeptYear, pubDeptMonth, 0).getDate();
    const config = getDeptEffectiveWeekConfig(pubDeptYear, pubDeptMonth);
    weekSelect.innerHTML = config.map((w, i) => {
        const end = Math.min(w.endDay, daysInMonth);
        const sel = (i + 1 === pubDeptWeek) ? 'selected' : '';
        return `<option value="${i + 1}" ${sel}>${w.name} (${w.startDay}-${end})</option>`;
    }).join('');
}

// ===== DEPT MEMBERS =====
async function loadPubDeptMembers() {
    if (!pubCurrentDeptId) return;
    const weekSelect = document.getElementById('pubDeptWeekSelect');
    const week = weekSelect ? parseInt(weekSelect.value) : pubDeptWeek;
    const tbody = document.getElementById('pubDeptMembersBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="99" style="text-align:center;color:var(--text-muted);padding:2rem">Loading...</td></tr>';
    try {
        const data = await scFetchJSON(`/departments/${pubCurrentDeptId}/members?year=${pubDeptYear}&month=${pubDeptMonth}&week=${week}`);
        pubDeptMembers = data.members || [];
        pubCurrentDeptObj = data.department || pubCurrentDeptObj;
        renderPubDeptMembersTable();
    } catch (err) {
        console.error('loadPubDeptMembers:', err);
        if (tbody) tbody.innerHTML = '<tr><td colspan="99" style="text-align:center;color:var(--text-muted);padding:2rem">Failed to load members</td></tr>';
    }
}

function renderPubDeptMembersTable() {
    const thead = document.getElementById('pubDeptMembersHead');
    const tbody = document.getElementById('pubDeptMembersBody');
    if (!thead || !tbody) return;

    const dept = pubCurrentDeptObj;
    const pointFields = dept?.pointFields || [];

    let headerHtml = '<tr><th>User</th><th>Role</th><th>Dept Role</th>';
    pointFields.forEach(pf => { headerHtml += `<th class="points-cell">${pf.name}</th>`; });
    headerHtml += '<th class="points-cell">Total</th><th>Actions</th></tr>';
    thead.innerHTML = headerHtml;

    const searchVal = (document.getElementById('pubDeptMembersSearch')?.value || '').toLowerCase();
    const roleFilterOn = document.getElementById('pubDeptRoleFilter')?.checked || false;

    let filtered = pubDeptMembers.filter(member => {
        if (searchVal) {
            const name = (member.globalName || member.username || '').toLowerCase();
            const id = (member.discordId || '').toLowerCase();
            if (!name.includes(searchVal) && !id.includes(searchVal)) return false;
        }
        if (roleFilterOn && !member.deptRole) return false;
        return true;
    });

    filtered.sort((a, b) => {
        const aRoles = a.roles || [];
        const bRoles = b.roles || [];
        if (!aRoles.length && !bRoles.length) return 0;
        if (!aRoles.length) return 1;
        if (!bRoles.length) return -1;
        const aMin = Math.min(...aRoles.map(r => r.order ?? 999));
        const bMin = Math.min(...bRoles.map(r => r.order ?? 999));
        return aMin - bMin;
    });

    if (filtered.length === 0) {
        const msg = pubDeptMembers.length === 0 ? 'No members found' : 'No members match your search';
        tbody.innerHTML = `<tr><td colspan="${4 + pointFields.length}" style="text-align:center;padding:2rem;color:var(--text-muted)">${msg}</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(member => {
        const role = member.deptRole;
        const roleBadge = role
            ? `<span class="role-badge" style="background:${role.color || '#39FF14'}20;color:${role.color || '#39FF14'};border:1px solid ${role.color || '#39FF14'}40">${role.icon || ''} ${role.name}</span>`
            : '<span style="color:var(--text-muted);font-size:0.8rem;">No dept role</span>';

        const globalRolesTags = (member.roles || [])
            .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
            .map(r => `<span class="role-tag" style="background: ${r.color}20; color: ${r.color}">${r.name}</span>`)
            .join('');

        let pointsCells = '';
        let total = 0;
        pointFields.forEach(pf => {
            const val = (member.points && member.points[pf.key]) || 0;
            total += Number(val);
            pointsCells += `<td class="points-cell">${val}</td>`;
        });

        return `
            <tr>
                <td>
                    <div class="user-cell">
                        <img src="${member.avatar}" alt="" class="user-cell-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                        <div>
                            <span class="user-cell-name">${member.globalName || member.username}</span>
                            <span class="user-cell-id">${member.discordId}</span>
                        </div>
                    </div>
                </td>
                <td><div class="roles-cell">${globalRolesTags}</div></td>
                <td>${roleBadge}</td>
                ${pointsCells}
                <td class="points-cell" style="font-weight:600;color:var(--primary)">${total}</td>
                <td>
                    <button class="btn btn-outline btn-sm" onclick="openPubEditPointsModal('${member._id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                        Edit Points
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

// ===== EDIT POINTS MODAL =====
function openPubEditPointsModal(memberId) {
    const member = pubDeptMembers.find(m => m._id === memberId);
    if (!member) return;

    const modal = document.getElementById('pubEditPointsModal');
    document.getElementById('pubEditPointsUserId').value = memberId;

    document.getElementById('pubEditPointsUserPreview').innerHTML = `
        <div class="user-cell">
            <img src="${member.avatar}" alt="" class="user-cell-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
            <div>
                <span class="user-cell-name">${member.globalName || member.username}</span>
                <span class="user-cell-id">${member.discordId}</span>
            </div>
        </div>
    `;

    const weekSelect = document.getElementById('pubDeptWeekSelect');
    const weekLabel = weekSelect?.options[weekSelect.selectedIndex]?.text || `Week ${pubDeptWeek}`;
    document.getElementById('pubEditPointsWeekInfo').innerHTML = `
        <span>📅 ${new Date(pubDeptYear, pubDeptMonth - 1).toLocaleString('en', { month: 'long', year: 'numeric' })} — ${weekLabel}</span>
    `;

    const dept = pubCurrentDeptObj;
    const fieldsContainer = document.getElementById('pubEditPointsFields');
    fieldsContainer.innerHTML = (dept?.pointFields || []).map(pf => `
        <div class="form-group">
            <label class="form-label">${pf.name}</label>
            <input type="number" class="form-input" id="pubPointField_${pf.key}" value="${(member.points && member.points[pf.key]) || 0}" min="0" step="1">
        </div>
    `).join('');

    openModal(modal);
}

async function handlePubSavePoints() {
    const userId = document.getElementById('pubEditPointsUserId').value;
    const weekSelect = document.getElementById('pubDeptWeekSelect');
    const week = weekSelect ? parseInt(weekSelect.value) : pubDeptWeek;

    const dept = pubCurrentDeptObj;
    const points = {};
    (dept?.pointFields || []).forEach(pf => {
        const input = document.getElementById(`pubPointField_${pf.key}`);
        points[pf.key] = parseInt(input?.value) || 0;
    });

    try {
        const res = await scFetch(`/departments/${pubCurrentDeptId}/points`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, year: pubDeptYear, month: pubDeptMonth, week, points })
        });
        if (res.ok) {
            showNotification('Points saved!', 'success');
            closeModal(document.getElementById('pubEditPointsModal'));
            await loadPubDeptMembers();
        } else {
            const err = await res.json();
            showNotification(err.error || 'Failed to save points', 'danger');
        }
    } catch (err) {
        showNotification('Failed to save points', 'danger');
    }
}

// ===== EDIT DEPARTMENT MODAL =====
async function openPubDepartmentModal() {
    if (!pubCurrentDeptObj) return;

    if (pubAllRoles.length === 0) {
        try {
            const data = await scFetchJSON('/roles');
            pubAllRoles = data.roles || [];
        } catch (err) { console.error('Failed to load roles:', err); }
    }

    let dept = pubCurrentDeptObj;
    try {
        const d = await scFetchJSON(`/departments/${pubCurrentDeptId}/members?year=${pubDeptYear}&month=${pubDeptMonth}&week=1`);
        dept = d.department || dept;
        pubCurrentDeptObj = dept;
    } catch (e) {}

    const modal = document.getElementById('pubDepartmentModal');
    document.getElementById('pubDeptModalTitle').textContent = 'Edit Department';
    document.getElementById('pubDeptId').value = dept._id;
    document.getElementById('pubDeptName').value = dept.name || '';
    document.getElementById('pubDeptIcon').value = dept.icon || '';
    document.getElementById('pubDeptColor').value = dept.color || '#39FF14';
    document.getElementById('pubDeptDescription').value = dept.description || '';
    document.getElementById('pubDeptShowPointsOnProfile').checked = dept.showPointsOnProfile !== false;

    const cbContainer = document.getElementById('pubDeptRolesCheckboxes');
    const deptRoleIds = (dept.roles || []).map(r => (r._id || r).toString());
    cbContainer.innerHTML = pubAllRoles.map(r => {
        const rId = (r._id || r.id).toString();
        const checked = deptRoleIds.includes(rId) ? 'checked' : '';
        return `
        <label class="dept-role-checkbox">
            <input type="checkbox" value="${rId}" ${checked}>
            <span class="dept-role-badge" style="border-color:${r.color || '#39FF14'};color:${r.color || '#39FF14'}">
                ${r.icon || ''} ${r.name}
            </span>
        </label>`;
    }).join('');

    const pfList = document.getElementById('pubDeptPointFieldsList');
    pfList.innerHTML = '';
    (dept.pointFields || []).forEach(pf => addPubDeptPointField(pf.name, pf.key));

    openModal(modal);
}

function addPubDeptPointField(name, key) {
    const list = document.getElementById('pubDeptPointFieldsList');
    if (!list) return;
    const count = list.querySelectorAll('.dept-point-field-row').length;
    if (count >= 5) { showNotification('Maximum 5 point fields allowed', 'warning'); return; }

    const row = document.createElement('div');
    row.className = 'dept-point-field-row';
    row.innerHTML = `
        <input type="text" class="form-input" placeholder="Field name" value="${name || ''}" data-field="name">
        <input type="text" class="form-input" placeholder="Key (auto)" value="${key || ''}" data-field="key" style="max-width:140px;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
    `;
    const nameInput = row.querySelector('[data-field="name"]');
    const keyInput = row.querySelector('[data-field="key"]');
    nameInput.addEventListener('input', () => {
        if (!keyInput.dataset.manual) keyInput.value = nameInput.value.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
    });
    keyInput.addEventListener('input', () => { keyInput.dataset.manual = '1'; });
    list.appendChild(row);
}

async function handlePubDepartmentSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('pubDeptId').value;
    if (!id) return;

    const selectedRoles = Array.from(document.querySelectorAll('#pubDeptRolesCheckboxes input:checked')).map(cb => cb.value);
    const pointFields = Array.from(document.querySelectorAll('#pubDeptPointFieldsList .dept-point-field-row')).map(row => ({
        name: row.querySelector('[data-field="name"]').value.trim(),
        key: row.querySelector('[data-field="key"]').value.trim() || row.querySelector('[data-field="name"]').value.trim().toLowerCase().replace(/\s+/g, '_')
    })).filter(pf => pf.name);

    const data = {
        name: document.getElementById('pubDeptName').value.trim(),
        icon: document.getElementById('pubDeptIcon').value.trim() || '📋',
        color: document.getElementById('pubDeptColor').value,
        description: document.getElementById('pubDeptDescription').value.trim(),
        roles: selectedRoles,
        pointFields,
        showPointsOnProfile: document.getElementById('pubDeptShowPointsOnProfile').checked
    };

    if (!data.name) { showNotification('Department name is required', 'danger'); return; }

    try {
        const res = await scFetch(`/departments/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (res.ok) {
            showNotification('Department updated!', 'success');
            closeModal(document.getElementById('pubDepartmentModal'));
            await loadMyDepartments();
            const dData = myDeptData.find(x => x.department._id === id);
            if (dData) pubCurrentDeptObj = dData.department;
            renderPubDeptHeader();
            await loadPubDeptMembers();
        } else {
            const err = await res.json();
            showNotification(err.error || 'Failed to save department', 'danger');
        }
    } catch (err) {
        console.error('Department save error:', err);
        showNotification('An error occurred', 'danger');
    }
}

// ===== DEPARTMENT LOGS =====
async function loadPubDeptLogs() {
    if (!pubCurrentDeptId) return;
    const search = document.getElementById('pubDeptLogSearch')?.value || '';
    const page = pubDeptLogsPage;
    const container = document.getElementById('pubDeptLogsList');
    if (container) container.innerHTML = '<div class="empty-state"><p>Loading...</p></div>';
    try {
        const data = await scFetchJSON(`/departments/${pubCurrentDeptId}/logs?page=${page}&limit=20&search=${encodeURIComponent(search)}`);
        pubDeptLogs = data.logs || [];
        renderPubDeptLogsList(data.pagination);
    } catch (err) {
        console.error('Failed to load dept logs:', err);
        if (container) container.innerHTML = '<div class="empty-state"><p>Failed to load logs</p></div>';
    }
}

function renderPubDeptLogsList(pagination) {
    const container = document.getElementById('pubDeptLogsList');
    const pagContainer = document.getElementById('pubDeptLogsPagination');
    if (!container) return;

    if (pubDeptLogs.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No logs found</p></div>';
        if (pagContainer) pagContainer.innerHTML = '';
        return;
    }

    const actionIcons = {
        department_created: '📋', department_updated: '✏️', department_deleted: '🗑️',
        points_updated: '📊', member_added: '➕', member_removed: '➖',
        application_approved: '✅', application_rejected: '❌', weekly_manager_updated: '👔'
    };

    container.innerHTML = pubDeptLogs.map(log => {
        const icon = actionIcons[log.action] || '📝';
        const date = new Date(log.createdAt).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        return `
            <div class="event-log-item" style="cursor:pointer;" onclick="showPubDeptLogDetails('${log._id}')">
                <div class="event-log-icon">${icon}</div>
                <div class="event-log-content">
                    <div class="event-log-title">${log.description || log.action.replace(/_/g, ' ')}</div>
                    <div class="event-log-meta">
                        <span>by ${log.performedByName || 'System'}</span>
                        <span>${date}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    if (pagContainer && pagination && pagination.pages > 1) {
        pagContainer.innerHTML = `
            <button class="btn btn-outline btn-sm" ${pagination.page <= 1 ? 'disabled' : ''} onclick="pubDeptLogsPage=${pagination.page - 1}; loadPubDeptLogs();">Prev</button>
            <span class="pagination-info">Page ${pagination.page} of ${pagination.pages}</span>
            <button class="btn btn-outline btn-sm" ${pagination.page >= pagination.pages ? 'disabled' : ''} onclick="pubDeptLogsPage=${pagination.page + 1}; loadPubDeptLogs();">Next</button>
        `;
    } else if (pagContainer) {
        pagContainer.innerHTML = '';
    }
}

function pubDeptFormatDateTime(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function pubDeptFormatActionLabel(action) {
    const labels = {
        'department_created': 'Department Created', 'department_updated': 'Department Updated',
        'department_deleted': 'Department Deleted', 'points_updated': 'Points Updated',
        'member_added': 'Member Added', 'member_removed': 'Member Removed',
        'application_approved': 'Application Approved', 'application_rejected': 'Application Rejected',
        'weekly_manager_updated': 'Weekly Manager Updated'
    };
    return labels[action] || action.replace(/_/g, ' ');
}

function pubDeptFormatActionBadgeClass(action) {
    if (action.includes('approved')) return 'approved';
    if (action.includes('rejected')) return 'rejected';
    if (action.includes('created') || action.includes('added')) return 'created';
    if (action.includes('deleted') || action.includes('removed')) return 'deleted';
    if (action.includes('updated')) return 'updated';
    return 'updated';
}

function pubDeptFormatChangeValue(value) {
    if (value === null || value === undefined) return '<em>empty</em>';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

function showPubDeptLogDetails(logId) {
    const log = pubDeptLogs.find(l => l._id === logId);
    if (!log) return;

    const modal = document.getElementById('deptLogDetailModal');
    const container = document.getElementById('deptLogDetailContent');
    if (!modal || !container) return;

    const badgeClass = pubDeptFormatActionBadgeClass(log.action);
    const actionLabel = pubDeptFormatActionLabel(log.action);

    container.innerHTML = `
        <div class="event-log-detail-section">
            <h4>Event Information</h4>
            <div class="event-log-detail-grid">
                <div class="event-log-detail-item">
                    <label>Action</label>
                    <span><span class="event-log-badge ${badgeClass}">${actionLabel}</span></span>
                </div>
                <div class="event-log-detail-item">
                    <label>Date & Time</label>
                    <span>${pubDeptFormatDateTime(log.createdAt)}</span>
                </div>
            </div>
        </div>

        ${log.targetName || log.targetDiscordId ? `
        <div class="event-log-detail-section">
            <h4>Target User</h4>
            <div class="event-log-detail-grid">
                <div class="event-log-detail-item"><label>Username</label><span>${log.targetName || 'Unknown'}</span></div>
                <div class="event-log-detail-item"><label>Discord ID</label><span>${log.targetDiscordId || 'N/A'}</span></div>
            </div>
        </div>
        ` : ''}

        <div class="event-log-detail-section">
            <h4>Performed By</h4>
            <div class="event-log-detail-grid">
                <div class="event-log-detail-item"><label>Admin Username</label><span>${log.performedByName || 'System'}</span></div>
                <div class="event-log-detail-item"><label>Admin Discord ID</label><span>${log.performedByDiscordId || 'N/A'}</span></div>
            </div>
        </div>

        ${log.description ? `
        <div class="event-log-detail-section">
            <h4>Description</h4>
            <p style="color: var(--text-secondary);">${log.description}</p>
        </div>
        ` : ''}

        ${log.changes?.length ? `
        <div class="event-log-detail-section">
            <h4>Changes</h4>
            <table class="changes-table">
                <thead><tr><th>Field</th><th>Previous Value</th><th>New Value</th></tr></thead>
                <tbody>
                    ${log.changes.map(change => `
                        <tr>
                            <td class="field">${change.field}</td>
                            <td class="old-value">${pubDeptFormatChangeValue(change.oldValue)}</td>
                            <td class="new-value">${pubDeptFormatChangeValue(change.newValue)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        ` : ''}
    `;

    modal.classList.remove('hidden');
}

// ===== REUSABLE MONTH/WEEK SELECTORS =====
function populatePubMonthWeekSelectors(prefix, onChangeLoad) {
    const monthSelect = document.getElementById(prefix + 'MonthSelect');
    const weekSelect = document.getElementById(prefix + 'WeekSelect');
    if (!monthSelect) return;
    if (monthSelect.dataset.populated) return;
    monthSelect.dataset.populated = '1';

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    for (let i = 0; i < 12; i++) {
        let m = currentMonth - i; let y = currentYear;
        if (m <= 0) { m += 12; y--; }
        const name = new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' });
        monthSelect.innerHTML += `<option value="${y}-${m}"${i === 0 ? ' selected' : ''}>${name}</option>`;
    }

    if (weekSelect) {
        const populateWeeks = () => {
            const parts = monthSelect.value.split('-');
            const y = parseInt(parts[0]); const m = parseInt(parts[1]);
            const daysInMonth = new Date(y, m, 0).getDate();
            const config = getDeptEffectiveWeekConfig(y, m);
            const day = now.getDate();
            const isCurrentMonth = (m === currentMonth && y === currentYear);
            const currentWeekIdx = config.findIndex(w => day >= w.startDay && day <= w.endDay);
            const curWeek = currentWeekIdx >= 0 ? currentWeekIdx + 1 : config.length;
            weekSelect.innerHTML = config.map((w, i) => {
                const end = Math.min(w.endDay, daysInMonth);
                const sel = (isCurrentMonth && i + 1 === curWeek) ? 'selected' : '';
                return `<option value="${i + 1}" ${sel}>${w.name} (${w.startDay}-${end})</option>`;
            }).join('');
        };
        populateWeeks();
        monthSelect.addEventListener('change', () => { populateWeeks(); if (onChangeLoad) onChangeLoad(); });
        weekSelect.addEventListener('change', () => { if (onChangeLoad) onChangeLoad(); });
    }
}

function populatePubMonthSelector(prefix, onChangeLoad) {
    const monthSelect = document.getElementById(prefix + 'MonthSelect');
    if (!monthSelect) return;
    if (monthSelect.dataset.populated) return;
    monthSelect.dataset.populated = '1';
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    for (let i = 0; i < 12; i++) {
        let m = currentMonth - i; let y = currentYear;
        if (m <= 0) { m += 12; y--; }
        const name = new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' });
        monthSelect.innerHTML += `<option value="${y}-${m}"${i === 0 ? ' selected' : ''}>${name}</option>`;
    }
    monthSelect.addEventListener('change', () => { if (onChangeLoad) onChangeLoad(); });
}

// ===== ANALYTICS LOAD FUNCTIONS =====
async function loadPubWeeklyPoints() {
    const monthSelect = document.getElementById('pubWpMonthSelect');
    const weekSelect = document.getElementById('pubWpWeekSelect');
    if (!monthSelect || !weekSelect) return;
    const parts = monthSelect.value.split('-');
    const year = parseInt(parts[0]); const month = parseInt(parts[1]);
    const week = parseInt(weekSelect.value);
    const grid = document.getElementById('pubWeeklyPointsGrid');
    if (grid) grid.innerHTML = '<div class="empty-state"><p>Loading...</p></div>';
    try {
        const data = await scFetchJSON('/analytics/weekly-points?year=' + year + '&month=' + month + '&week=' + week);
        renderPubWeeklyPointsGrid(data.results || []);
    } catch (err) { console.error('loadPubWeeklyPoints:', err); }
}

async function loadPubWeeklyManager() {
    const monthSelect = document.getElementById('pubWmMonthSelect');
    if (!monthSelect) return;
    const parts = monthSelect.value.split('-');
    const year = parseInt(parts[0]); const month = parseInt(parts[1]);
    const grid = document.getElementById('pubWeeklyManagerGrid');
    if (grid) grid.innerHTML = '<div class="empty-state"><p>Loading...</p></div>';
    try {
        const data = await scFetchJSON('/analytics/weekly-manager?year=' + year + '&month=' + month + '&week=1');
        renderPubWeeklyManagerGrid(data.results || []);
    } catch (err) { console.error('loadPubWeeklyManager:', err); }
}

async function loadPubAdminOfMonth() {
    const monthSelect = document.getElementById('pubAomMonthSelect');
    if (!monthSelect) return;
    const parts = monthSelect.value.split('-');
    const year = parseInt(parts[0]); const month = parseInt(parts[1]);
    const container = document.getElementById('pubAomLeaderboard');
    if (container) container.innerHTML = '<div class="empty-state"><p>Loading...</p></div>';
    try {
        const data = await scFetchJSON('/analytics/admin-of-month?year=' + year + '&month=' + month);
        renderPubAdminOfMonthLeaderboard(data.leaderboard || [], data.departments || {});
    } catch (err) { console.error('loadPubAdminOfMonth:', err); }
}

// ===== ANALYTICS RENDER FUNCTIONS =====
function renderPubWeeklyPointsGrid(results) {
    const grid = document.getElementById('pubWeeklyPointsGrid');
    if (!grid) return;
    if (results.length === 0) { grid.innerHTML = '<div class="empty-state"><p>No departments found</p></div>'; return; }
    const rankClasses = ['gold', 'silver', 'bronze'];
    grid.innerHTML = results.map(item => {
        const dept = item.department;
        const topHtml = item.topUsers.length === 0
            ? '<div class="weekly-empty">No data for this week</div>'
            : item.topUsers.map((u, i) =>
                `<div class="weekly-top-item">
                    <span class="weekly-rank ${rankClasses[i] || ''}">${i + 1}</span>
                    <div class="weekly-top-user">
                        <img src="${u.avatar}" alt="" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                        <div class="weekly-top-user-info"><span class="username">${u.username}</span></div>
                    </div>
                    <span class="weekly-top-points">${u.totalPoints} pts</span>
                </div>`
            ).join('');
        return `<div class="weekly-dept-card" style="border-top: 3px solid ${dept.color || '#39FF14'}">
            <div class="weekly-dept-card-header"><div class="dept-info"><span class="dept-icon" style="color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span><span class="dept-name">${dept.name}</span></div></div>
            <div class="weekly-top-list">${topHtml}</div>
        </div>`;
    }).join('');
}

function renderPubWeeklyManagerGrid(results) {
    const grid = document.getElementById('pubWeeklyManagerGrid');
    if (!grid) return;
    if (results.length === 0) { grid.innerHTML = '<div class="empty-state"><p>No departments found</p></div>'; return; }
    const rankClasses = ['gold', 'silver', 'bronze'];
    grid.innerHTML = results.map(item => {
        const dept = item.department;
        const managersHtml = item.managers.length === 0
            ? '<div class="weekly-empty">Not set for this week</div>'
            : item.managers.map(mgr =>
                `<div class="weekly-top-item">
                    <span class="weekly-rank ${rankClasses[mgr.rank - 1] || ''}">${mgr.rank}</span>
                    <div class="weekly-top-user">
                        <img src="${mgr.avatar}" alt="" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                        <div class="weekly-top-user-info"><span class="username">${mgr.username}</span></div>
                    </div>
                </div>`
            ).join('');
        return `<div class="weekly-dept-card" style="border-top: 3px solid ${dept.color || '#39FF14'}">
            <div class="weekly-dept-card-header"><div class="dept-info"><span class="dept-icon" style="color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span><span class="dept-name">${dept.name}</span></div></div>
            <div class="weekly-top-list">${managersHtml}</div>
        </div>`;
    }).join('');
}

function renderPubAdminOfMonthLeaderboard(leaderboard, deptMap) {
    const container = document.getElementById('pubAomLeaderboard');
    if (!container) return;
    if (leaderboard.length === 0) { container.innerHTML = '<div class="aom-empty"><h3>🏆</h3><p>No data for this month</p></div>'; return; }

    const top3 = leaderboard.slice(0, 3);
    const rest = leaderboard.slice(3);
    const podiumOrder = [1, 0, 2];
    const rankLabels = ['🥇', '🥈', '🥉'];
    const podiumClasses = ['first', 'second', 'third'];

    let podiumHtml = '<div class="aom-podium">';
    podiumOrder.forEach(idx => {
        const entry = top3[idx];
        if (!entry) { podiumHtml += '<div class="aom-podium-item"></div>'; return; }
        const breakdown = Object.entries(entry.departmentBreakdown || {}).map(([did, pts]) => {
            const d = deptMap[did];
            return d ? `<span class="aom-dept-tag" style="color:${d.color || '#39FF14'}">${d.icon || ''} ${d.name}: ${pts}</span>` : '';
        }).join('');
        podiumHtml += `<div class="aom-podium-item ${podiumClasses[idx]}">
            <div class="aom-podium-rank">${rankLabels[idx]}</div>
            <img src="${entry.avatar}" alt="" class="aom-podium-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
            <div class="aom-podium-name">${entry.username}</div>
            <div class="aom-podium-points">${entry.totalPoints} pts</div>
            <div class="aom-podium-label">Total Points</div>
            <div class="aom-breakdown">${breakdown}</div>
        </div>`;
    });
    podiumHtml += '</div>';

    let listHtml = '';
    if (rest.length > 0) {
        listHtml = '<div class="aom-list">' + rest.map(entry => {
            const breakdown = Object.entries(entry.departmentBreakdown || {}).map(([did, pts]) => {
                const d = deptMap[did];
                return d ? `<span class="aom-dept-tag" style="color:${d.color || '#39FF14'}">${d.icon || ''} ${d.name}: ${pts}</span>` : '';
            }).join('');
            return `<div class="aom-list-item">
                <span class="aom-list-rank">#${entry.rank}</span>
                <img src="${entry.avatar}" alt="" class="aom-list-avatar" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                <div class="aom-list-info"><span class="aom-list-name">${entry.username}</span><div class="aom-list-roles">${breakdown}</div></div>
                <span class="aom-list-points">${entry.totalPoints} pts</span>
            </div>`;
        }).join('') + '</div>';
    }

    container.innerHTML = podiumHtml + listHtml;
}

// ===== MANAGEMENT: VACATION REQUESTS =====

async function loadMyVacations(type) {
    try {
        const data = await scFetchJSON('/my-vacations');
        const filtered = (data.requests || []).filter(r => r.type === type);
        const containerId = type === 'cut' ? 'myCutVacationsList' : 'myVacationsList';
        renderMyVacationsList(filtered, containerId);
    } catch (err) {
        console.error('Failed to load my vacations:', err);
    }
}

function renderMyVacationsList(requests, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (requests.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No requests found</p></div>';
        return;
    }
    container.innerHTML = requests.map(r => {
        const statusClass = r.status === 'approved' ? 'status-approved' : r.status === 'rejected' ? 'status-rejected' : 'status-pending';
        const start = new Date(r.startDate).toLocaleDateString();
        const end = new Date(r.endDate).toLocaleDateString();
        const submitted = new Date(r.createdAt).toLocaleDateString();
        return `<div class="mgmt-request-card ${statusClass}">
            <div class="mgmt-request-header">
                <span class="mgmt-request-status ${statusClass}">${r.status.toUpperCase()}</span>
                <span class="mgmt-request-date">Submitted: ${submitted}</span>
            </div>
            <div class="mgmt-request-body">
                <div class="mgmt-request-dates"><strong>${start}</strong> → <strong>${end}</strong></div>
                <div class="mgmt-request-reason">${r.reason}</div>
            </div>
            ${r.reviewedByName ? `<div class="mgmt-request-footer">Reviewed by: <strong>${r.reviewedByName}</strong>${r.reviewNote ? ` — ${r.reviewNote}` : ''}</div>` : ''}
        </div>`;
    }).join('');
}

async function handleSubmitVacation(e) {
    e.preventDefault();
    const startDate = document.getElementById('vacStartDate').value;
    const endDate = document.getElementById('vacEndDate').value;
    const reason = document.getElementById('vacReason').value.trim();
    if (!startDate || !endDate || !reason) return;
    try {
        const res = await scFetch('/vacations', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ startDate, endDate, reason })
        });
        if (res.ok) {
            showNotification('Vacation request submitted!', 'success');
            document.getElementById('vacationForm').reset();
            loadMyVacations('vacation');
        } else {
            const err = await res.json();
            showNotification(err.error || 'Failed to submit', 'danger');
        }
    } catch (err) {
        showNotification('Failed to submit vacation request', 'danger');
    }
}

async function loadCutVacationView() {
    const container = document.getElementById('cutVacationContent');
    if (!container) return;
    container.innerHTML = '<div class="empty-state"><p>Loading...</p></div>';
    try {
        const data = await scFetchJSON('/my-vacation-status');
        if (!data.active) {
            container.innerHTML = `<div class="cut-vac-empty">
                <div class="cut-vac-empty-icon">🏖️</div>
                <h3>No Active Vacation</h3>
                <p>You don't have any approved vacation that is currently active or upcoming.</p>
            </div>`;
            return;
        }
        const v = data.active;
        const start = new Date(v.startDate).toLocaleDateString();
        const end = new Date(v.endDate).toLocaleDateString();
        const daysLeft = Math.max(0, Math.ceil((new Date(v.endDate) - new Date()) / (1000 * 60 * 60 * 24)));
        container.innerHTML = `<div class="cut-vac-active-card">
            <div class="cut-vac-active-header">
                <span class="cut-vac-active-badge">🟢 Active Vacation</span>
                <span class="cut-vac-active-days">${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining</span>
            </div>
            <div class="cut-vac-active-dates">
                <div class="cut-vac-date-item"><span class="cut-vac-date-label">Start Date</span><span class="cut-vac-date-value">${start}</span></div>
                <div class="cut-vac-date-arrow">→</div>
                <div class="cut-vac-date-item"><span class="cut-vac-date-label">End Date</span><span class="cut-vac-date-value">${end}</span></div>
            </div>
            <div class="cut-vac-active-reason"><strong>Reason:</strong> ${v.reason}</div>
            <button class="btn btn-danger-solid btn-lg" style="width:100%;margin-top:1rem;" onclick="confirmCutVacation()">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>
                    <line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/>
                    <line x1="8.12" y1="8.12" x2="12" y2="12"/>
                </svg>
                Cut Vacation Now
            </button>
        </div>`;
    } catch (err) {
        container.innerHTML = '<div class="empty-state"><p>Failed to load vacation status</p></div>';
    }
}

function confirmCutVacation() {
    const overlay = document.createElement('div');
    overlay.className = 'cut-vac-confirm-overlay';
    overlay.innerHTML = `<div class="cut-vac-confirm-modal">
        <div class="cut-vac-confirm-icon">⚠️</div>
        <h3>Cut Your Vacation?</h3>
        <p>This will end your current vacation immediately. This action cannot be undone.</p>
        <div class="cut-vac-confirm-actions">
            <button class="btn btn-outline" onclick="this.closest('.cut-vac-confirm-overlay').remove()">No, Keep It</button>
            <button class="btn btn-danger-solid" onclick="executeCutVacation(this)">Yes, Cut It</button>
        </div>
    </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));
}

async function executeCutVacation(btn) {
    btn.disabled = true;
    btn.textContent = 'Cutting...';
    try {
        const res = await scFetch('/vacations/cut-active', { method: 'POST' });
        if (res.ok) {
            showNotification('Vacation cut successfully!', 'success');
            document.querySelector('.cut-vac-confirm-overlay')?.remove();
            loadCutVacationView();
        } else {
            const err = await res.json();
            showNotification(err.error || 'Failed to cut vacation', 'danger');
            btn.disabled = false;
            btn.textContent = 'Yes, Cut It';
        }
    } catch (err) {
        showNotification('Failed to cut vacation', 'danger');
        btn.disabled = false;
        btn.textContent = 'Yes, Cut It';
    }
}

// ===== MANAGEMENT: RESIGNATION REQUESTS =====

async function loadMyResignations() {
    try {
        const data = await scFetchJSON('/my-resignations');
        renderMyResignationsList(data.requests || []);
    } catch (err) {
        console.error('Failed to load my resignations:', err);
    }
}

function renderMyResignationsList(requests) {
    const container = document.getElementById('myResignationsList');
    if (!container) return;
    if (requests.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No resignation requests found</p></div>';
        return;
    }
    container.innerHTML = requests.map(r => {
        const statusClass = r.status === 'approved' ? 'status-approved' : r.status === 'rejected' ? 'status-rejected' : 'status-pending';
        const submitted = new Date(r.createdAt).toLocaleDateString();
        return `<div class="mgmt-request-card ${statusClass}">
            <div class="mgmt-request-header">
                <span class="mgmt-request-status ${statusClass}">${r.status.toUpperCase()}</span>
                <span class="mgmt-request-date">Submitted: ${submitted}</span>
            </div>
            <div class="mgmt-request-body">
                <div class="mgmt-request-reason">${r.reason}</div>
            </div>
            ${r.reviewedByName ? `<div class="mgmt-request-footer">Reviewed by: <strong>${r.reviewedByName}</strong>${r.reviewNote ? ` — ${r.reviewNote}` : ''}</div>` : ''}
        </div>`;
    }).join('');
}

async function handleSubmitResignation(e) {
    e.preventDefault();
    const reason = document.getElementById('resignReason').value.trim();
    if (!reason) return;
    try {
        const res = await scFetch('/resignations', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reason })
        });
        if (res.ok) {
            showNotification('Resignation request submitted!', 'success');
            document.getElementById('resignationForm').reset();
            loadMyResignations();
        } else {
            const err = await res.json();
            showNotification(err.error || 'Failed to submit', 'danger');
        }
    } catch (err) {
        showNotification('Failed to submit resignation request', 'danger');
    }
}
