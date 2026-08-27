/**
 * Showcase Rules Page — sc-rules-app.js
 * Guild-scoped: uses scFetch/scFetchJSON from guild-context.js
 */

let rulesData = [];
let activeGroup = '';
const expandedGroups = new Set();

// Global userProfile needed by sc-dept-public.js
var userProfile = null;

function hasAdminPanelAccess(profile) {
    if (!profile) return false;
    if (profile.isAdmin || profile.isSuperAdmin) return true;
    if (profile.permissions) {
        return Object.entries(profile.permissions).some(([k, v]) => v === true && k !== 'canAccessRules');
    }
    return false;
}

// ── init ──────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    // Wait for sc-app.js to finish loading settings & applying theme
    if (window.scSettingsReady) await window.scSettingsReady;

    try {
        userProfile = await scFetchJSON('/profile');
        if (!userProfile) { scNavigate(''); return; }
        const avatarEl = document.getElementById('sidebarAvatar');
        const nameEl   = document.getElementById('sidebarUserName');
        const roleEl   = document.getElementById('sidebarUserRole');
        if (avatarEl) avatarEl.src = userProfile.avatar || '/showcase/assets/default-avatar.png';
        if (nameEl)   nameEl.textContent = userProfile.username || 'User';
        if (roleEl)   roleEl.textContent = (userProfile.roles && userProfile.roles.length > 0)
            ? userProfile.roles[0].name
            : 'Member';

        // Show/hide admin nav items (same pattern as dashboard & profile)
        const adminLinks = document.querySelectorAll('[data-admin-only]');
        const canSeeAdmin = hasAdminPanelAccess(userProfile);
        adminLinks.forEach(el => {
            if (canSeeAdmin) {
                el.classList.remove('hidden');
                el.style.display = el.tagName === 'A' ? 'flex' : 'block';
            } else {
                el.classList.add('hidden');
                el.style.display = 'none';
            }
        });

    } catch (err) {
        console.error('[sc-rules] Auth check failed:', err);
        scNavigate('');
        return;
    }

    // Update brand name from public settings
    const brandEl = document.getElementById('siteBrandName');
    if (brandEl && window.app?.publicSettings?.siteName) brandEl.textContent = window.app.publicSettings.siteName;

    // Logout is handled by sc-app.js via id="logoutBtn"

    // Load dept sidebar and rules in parallel
    await Promise.all([loadDeptWeekConfig(), loadRules()]);
    loadMyDepartments();
    loadPublicAnalytics();
    document.getElementById('loader')?.classList.add('hidden');
});

// ── data ──────────────────────────────────────────────────────────────
async function loadRules() {
    try {
        const data = await scFetchJSON('/rules');
        rulesData = (data.rules || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        // start all expanded
        rulesData.forEach(g => expandedGroups.add(g._id || g.id));
        renderRulesStats();
        renderFilterBar();
        renderRules();
        const totalRules = rulesData.reduce((s, g) => s + (g.rules || []).length, 0);
        const metaEl = document.getElementById('rulesHeaderMeta');
        if (metaEl) metaEl.textContent =
            `${rulesData.length} section${rulesData.length !== 1 ? 's' : ''} · ${totalRules} rule${totalRules !== 1 ? 's' : ''}`;
    } catch (err) {
        document.getElementById('rulesContainer').innerHTML =
            `<div class="empty-state"><p>Failed to load rules. Please try again later.</p></div>`;
    }
}

// ── stats ─────────────────────────────────────────────────────────────
function renderRulesStats() {
    const el = document.getElementById('rulesStatsRow');
    if (!el) return;
    const totalGroups = rulesData.length;
    const totalRules  = rulesData.reduce((s, g) => s + (g.rules || []).length, 0);
    el.innerHTML = `
        <div class="stat-card">
            <div class="stat-icon" style="background:rgba(var(--primary-rgb,57,255,20),0.12);color:var(--primary,#39ff14);">📂</div>
            <div class="stat-content">
                <div class="stat-value">${totalGroups}</div>
                <div class="stat-label">Sections</div>
            </div>
        </div>
        <div class="stat-card">
            <div class="stat-icon" style="background:rgba(var(--primary-rgb,57,255,20),0.12);color:var(--primary,#39ff14);">📋</div>
            <div class="stat-content">
                <div class="stat-value">${totalRules}</div>
                <div class="stat-label">Total Rules</div>
            </div>
        </div>`;
}

// ── filter bar ────────────────────────────────────────────────────────
function renderFilterBar() {
    const el = document.getElementById('rulesFilterBar');
    if (!el || rulesData.length === 0) return;
    el.innerHTML = `
        <button class="rules-filter-btn${activeGroup === '' ? ' active' : ''}" onclick="filterByGroup('')">All</button>
        ${rulesData.map(g => `
        <button class="rules-filter-btn${activeGroup === (g._id||g.id) ? ' active' : ''}"
                onclick="filterByGroup('${g._id||g.id}')">
            <span>${g.icon || '📋'}</span> ${scRulesEscHtml(g.name)}
        </button>`).join('')}`;
}

function filterByGroup(groupId) {
    activeGroup = groupId;
    renderFilterBar();
    renderRules();
    if (groupId) {
        const el = document.querySelector(`.pub-rule-group[data-group-id="${groupId}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// ── render rules ─────────────────────────────────────────────────────
function renderRules() {
    const container = document.getElementById('rulesContainer');
    if (!container) return;
    const groups = activeGroup ? rulesData.filter(g => (g._id||g.id) === activeGroup) : rulesData;
    if (groups.length === 0) {
        container.innerHTML = `<div class="empty-state"><div style="font-size:3rem;margin-bottom:1rem;">📋</div><h3>No rules published yet</h3><p>Check back later.</p></div>`;
        return;
    }
    container.innerHTML = groups.map(group => {
        const gid    = group._id || group.id;
        const isOpen = expandedGroups.has(gid);
        const items  = (group.rules || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        const colorBg = group.color ? group.color + '22' : 'rgba(57,255,20,0.13)';
        return `
        <div class="pub-rule-group" data-group-id="${gid}" style="--group-color:${group.color||'#39ff14'}">
            <div class="pub-group-header" onclick="toggleRuleGroup('${gid}')">
                <span class="pub-group-icon" style="background:${colorBg};color:${group.color||'#39ff14'};">${group.icon||'📋'}</span>
                <div class="pub-group-meta">
                    <h3>${scRulesEscHtml(group.name)}</h3>
                    <span>${items.length} rule${items.length !== 1 ? 's' : ''}</span>
                </div>
                <span class="pub-group-chevron${isOpen ? ' open' : ''}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
                </span>
            </div>
            <div class="pub-group-body${isOpen ? ' open' : ''}">
                ${items.length > 0 ? `
                <table class="pub-rules-table">
                    <thead>
                        <tr>
                            <th class="pub-col-num">#</th>
                            <th class="pub-col-name">Rule</th>
                            <th class="pub-col-desc">Description</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map((item, idx) => `
                        <tr>
                            <td class="pub-col-num"><span class="pub-rule-num" style="color:var(--group-color)">${String(idx+1).padStart(2,'0')}</span></td>
                            <td class="pub-col-name"><strong>${scRulesEscHtml(item.name)}</strong></td>
                            <td class="pub-col-desc">${item.description ? scRulesFormatDesc(item.description) : '<span style="opacity:.4">—</span>'}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>` : `<div style="padding:1.25rem;color:var(--text-muted);font-size:0.9rem;">No rules in this section yet.</div>`}
            </div>
        </div>`;
    }).join('');
}

// ── toggle group ─────────────────────────────────────────────────────
function toggleRuleGroup(groupId) {
    const body    = document.querySelector(`.pub-rule-group[data-group-id="${groupId}"] .pub-group-body`);
    const chevron = document.querySelector(`.pub-rule-group[data-group-id="${groupId}"] .pub-group-chevron`);
    if (!body) return;
    if (expandedGroups.has(groupId)) {
        expandedGroups.delete(groupId);
        body.classList.remove('open');
        if (chevron) chevron.classList.remove('open');
    } else {
        expandedGroups.add(groupId);
        body.classList.add('open');
        if (chevron) chevron.classList.add('open');
    }
}

// ── helpers ───────────────────────────────────────────────────────────
function scRulesEscHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function scRulesFormatDesc(text) {
    return scRulesEscHtml(text)
        .replace(/\n/g, '<br>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>');
}
