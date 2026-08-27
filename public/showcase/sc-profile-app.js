/**
 * Showcase Profile Page JavaScript (guild-scoped)
 * Ported from viceshow profile-app.js — all API calls use scFetch/scFetchJSON
 */

// DOM Elements
const sidebar = document.getElementById('sidebar');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const profileAvatar = document.getElementById('profileAvatar');
const profileStatus = document.getElementById('profileStatus');
const profileName = document.getElementById('profileName');
const profileId = document.getElementById('profileId');
const profileBadges = document.getElementById('profileBadges');
const profileClockBtn = document.getElementById('profileClockBtn');
const memberSince = document.getElementById('memberSince');
const roleCountBadge = document.getElementById('roleCountBadge');
const rolesGrid = document.getElementById('rolesGrid');
const activityList = document.getElementById('activityList');
const sidebarAvatar = document.getElementById('sidebarAvatar');
const sidebarUserName = document.getElementById('sidebarUserName');
const sidebarUserRole = document.getElementById('sidebarUserRole');

// Stats elements
const profileMonthSelect = document.getElementById('profileMonthSelect');
const profileWeekSelect = document.getElementById('profileWeekSelect');
const totalPointsValue = document.getElementById('totalPointsValue');
const totalPointsSubtitle = document.getElementById('totalPointsSubtitle');
const monthlyPointsValue = document.getElementById('monthlyPointsValue');
const monthlyPointsSubtitle = document.getElementById('monthlyPointsSubtitle');
const warningPointsValue = document.getElementById('warningPointsValue');
const strikePointsValue = document.getElementById('strikePointsValue');
const vacationStatusValue = document.getElementById('vacationStatusValue');
const vacationStatusSubtitle = document.getElementById('vacationStatusSubtitle');

// State
let userProfile = null;
let systemSettings = { dutyClockEnabled: true };

function hasAdminPanelAccess(profile) {
    if (!profile) return false;
    if (profile.isAdmin || profile.isSuperAdmin) return true;
    if (profile.permissions) {
        return Object.entries(profile.permissions).some(([k, v]) => v === true && k !== 'canAccessRules');
    }
    const rolePermissions = Array.isArray(profile.roles)
        ? profile.roles.some(role => role?.permissions?.canAccessAdminUsers || role?.permissions?.canAccessApplications)
        : false;
    return rolePermissions;
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    // Wait for sc-app.js to finish loading settings & applying theme
    if (window.scSettingsReady) await window.scSettingsReady;
    // Fetch core data in parallel
    await Promise.all([fetchSettings(), fetchProfile(), loadDeptWeekConfig()]);
    updateProfileUI();
    initProfileMonthWeek();
    // Fire non-critical loads concurrently — no await needed
    Promise.all([
        loadProfileMyPoints(),
        loadVacationStatus(),
        loadMonthlyTotalPoints()
    ]);
    initProfileEvents();
    initLightboxEvents();
    loadMyDepartments();
    loadPublicAnalytics();
    hideLoader();
});

// ===== API Functions =====
async function fetchSettings() {
    try {
        systemSettings = await scFetchJSON('/settings/public');
    } catch (err) {
        console.error('Failed to fetch settings:', err);
    }
}

async function fetchProfile() {
    try {
        userProfile = await scFetchJSON('/profile');
    } catch (err) {
        console.error('Failed to fetch profile:', err);
    }
}

async function toggleDuty() {
    try {
        const res = await scFetch('/duty/toggle', { method: 'POST' });
        const data = await res.json();
        
        if (res.ok) {
            userProfile.isOnDuty = data.isOnDuty;
            userProfile.dutyHours = data.dutyHours;
            updateDutyUI();
            showNotification(data.isOnDuty ? 'Clocked in!' : 'Clocked out!', 'success');
        } else {
            showNotification(data.error || 'Failed to toggle duty', 'danger');
        }
    } catch (err) {
        showNotification('Failed to toggle duty', 'danger');
    }
}

// ===== UI Functions =====
function updateProfileUI() {
    if (!userProfile) return;
    
    profileAvatar.src = userProfile.avatar || '/showcase/assets/default-avatar.png';
    profileName.textContent = userProfile.username;
    profileId.textContent = `Discord ID: ${userProfile.discordId}`;
    
    const profileCharacter = document.getElementById('profileCharacter');
    const profileCitizen = document.getElementById('profileCitizen');
    if (profileCharacter) {
        profileCharacter.textContent = userProfile.characterName || '';
        profileCharacter.style.display = userProfile.characterName ? '' : 'none';
    }
    if (profileCitizen) {
        profileCitizen.textContent = userProfile.citizenId ? `Citizen ID: ${userProfile.citizenId}` : '';
        profileCitizen.style.display = userProfile.citizenId ? '' : 'none';
    }
    
    sidebarAvatar.src = userProfile.avatar || '/showcase/assets/default-avatar.png';
    sidebarUserName.textContent = userProfile.username;
    sidebarUserRole.textContent = (userProfile.roles && userProfile.roles.length > 0) 
        ? userProfile.roles[0].name 
        : 'Member';
    
    updateBadges();
    updateStats();
    updateRolesGrid();
    updateClothingShowcase();
    updateDutyUI();
    
    const adminLinks = document.querySelectorAll('[data-admin-only]');
    const canSeeAdminPanel = hasAdminPanelAccess(userProfile);
    adminLinks.forEach(link => {
        if (canSeeAdminPanel) {
            link.classList.remove('hidden');
            link.style.display = link.tagName === 'A' ? 'flex' : 'block';
        } else {
            link.classList.add('hidden');
            link.style.display = 'none';
        }
    });
}

function updateBadges() {
    profileBadges.innerHTML = '';
    
    if (userProfile.isAdmin) {
        profileBadges.innerHTML += `<span class="profile-badge admin">Admin</span>`;
    }
    
    if (userProfile.status === 'approved') {
        profileBadges.innerHTML += `<span class="profile-badge staff">Staff</span>`;
    }
    
    (userProfile.roles || []).forEach(role => {
        profileBadges.innerHTML += `
            <span class="profile-badge" style="background: ${role.color}15; color: ${role.color}">
                ${role.name}
            </span>
        `;
    });
}

function updateStats() {
    memberSince.textContent = formatDate(userProfile.createdAt);
    roleCountBadge.textContent = (userProfile.roles || []).length;
    if (warningPointsValue) warningPointsValue.textContent = userProfile.warningPoints || 0;
    if (strikePointsValue) strikePointsValue.textContent = userProfile.strikePoints || 0;
}

function updateRolesGrid() {
    if (!userProfile.roles || userProfile.roles.length === 0) {
        rolesGrid.innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <p>No roles assigned</p>
            </div>
        `;
        return;
    }
    
    rolesGrid.innerHTML = userProfile.roles.map(role => `
        <div class="role-card">
            <div class="role-card-icon" style="background: ${role.color}20; color: ${role.color}">
                ${role.icon || '👤'}
            </div>
            <div class="role-card-info">
                <span class="role-card-name">${role.name}</span>
                <span class="role-card-rate">$${(role.hourlyRate || 0).toFixed(2)}/hr</span>
            </div>
        </div>
    `).join('');
}

function updateClothingShowcase() {
    const clothingSection = document.getElementById('clothingSection');
    const clothingShowcase = document.getElementById('clothingShowcase');
    
    if (!clothingSection || !clothingShowcase) return;
    
    const rolesWithClothing = (userProfile.roles || []).filter(role => 
        role.clothing && (role.clothing.maleImage || role.clothing.femaleImage)
    );
    
    if (rolesWithClothing.length === 0) {
        clothingSection.style.display = 'none';
        return;
    }
    
    clothingSection.style.display = 'block';
    
    clothingShowcase.innerHTML = rolesWithClothing.map(role => {
        const imageCount = (role.clothing.maleImage ? 1 : 0) + (role.clothing.femaleImage ? 1 : 0);
        return `
            <div class="clothing-showcase-card">
                <div class="clothing-showcase-header" style="background: ${role.color}12; border-bottom: 3px solid ${role.color}">
                    <span class="clothing-showcase-role" style="color: ${role.color}">${role.name}</span>
                    <span class="clothing-showcase-badge">${imageCount} Uniform${imageCount > 1 ? 's' : ''}</span>
                </div>
                <div class="clothing-showcase-images">
                    ${role.clothing.maleImage ? `
                        <div class="clothing-showcase-wrapper">
                            <div class="clothing-showcase-item" onclick="openLightbox('${role.clothing.maleImage}', '${role.name} - Male Uniform')">
                                <img src="${role.clothing.maleImage}" alt="${role.name} Male Uniform" 
                                     onerror="this.closest('.clothing-showcase-wrapper').style.display='none'" draggable="false">
                                <span class="clothing-showcase-label">Male</span>
                                <span class="clothing-showcase-expand">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/>
                                        <line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>
                                    </svg>
                                </span>
                            </div>
                            ${role.clothing.maleCode ? `
                                <div class="clothing-code-container" onclick="copyUniformCode('${role.clothing.maleCode}', this, event)">
                                    <span class="clothing-code-label">Code:</span>
                                    <span class="clothing-code-value">${role.clothing.maleCode}</span>
                                    <span class="clothing-code-copy">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                                        </svg>
                                    </span>
                                    <span class="clothing-code-copied">Copied!</span>
                                </div>
                            ` : ''}
                        </div>
                    ` : ''}
                    ${role.clothing.femaleImage ? `
                        <div class="clothing-showcase-wrapper">
                            <div class="clothing-showcase-item" onclick="openLightbox('${role.clothing.femaleImage}', '${role.name} - Female Uniform')">
                                <img src="${role.clothing.femaleImage}" alt="${role.name} Female Uniform"
                                     onerror="this.closest('.clothing-showcase-wrapper').style.display='none'" draggable="false">
                                <span class="clothing-showcase-label">Female</span>
                                <span class="clothing-showcase-expand">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/>
                                        <line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>
                                    </svg>
                                </span>
                            </div>
                            ${role.clothing.femaleCode ? `
                                <div class="clothing-code-container" onclick="copyUniformCode('${role.clothing.femaleCode}', this, event)">
                                    <span class="clothing-code-label">Code:</span>
                                    <span class="clothing-code-value">${role.clothing.femaleCode}</span>
                                    <span class="clothing-code-copy">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                                        </svg>
                                    </span>
                                    <span class="clothing-code-copied">Copied!</span>
                                </div>
                            ` : ''}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

// ===== Uniform Code Copy =====
function copyUniformCode(code, element, event) {
    event.stopPropagation();
    
    navigator.clipboard.writeText(code).then(() => {
        element.classList.add('copied');
        setTimeout(() => element.classList.remove('copied'), 2000);
    }).catch(err => {
        const textArea = document.createElement('textarea');
        textArea.value = code;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            element.classList.add('copied');
            setTimeout(() => element.classList.remove('copied'), 2000);
        } catch (e) { console.error('Fallback copy failed:', e); }
        document.body.removeChild(textArea);
    });
}

// ===== Lightbox Image Viewer =====
let lightboxState = {
    scale: 1, translateX: 0, translateY: 0,
    isDragging: false, startX: 0, startY: 0,
    lastTranslateX: 0, lastTranslateY: 0
};

const LIGHTBOX_MIN_SCALE = 0.5;
const LIGHTBOX_MAX_SCALE = 5;
const LIGHTBOX_ZOOM_STEP = 0.25;

function openLightbox(imageSrc, title) {
    const overlay = document.getElementById('lightboxOverlay');
    const image = document.getElementById('lightboxImage');
    const titleEl = document.getElementById('lightboxTitle');
    if (!overlay || !image) return;
    
    lightboxState = { scale: 1, translateX: 0, translateY: 0, isDragging: false, startX: 0, startY: 0, lastTranslateX: 0, lastTranslateY: 0 };
    image.src = imageSrc;
    if (titleEl) titleEl.textContent = title || 'Uniform Preview';
    updateLightboxTransform();
    updateZoomLevel();
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeLightbox() {
    const overlay = document.getElementById('lightboxOverlay');
    if (!overlay) return;
    overlay.classList.remove('active');
    document.body.style.overflow = '';
}

function updateLightboxTransform() {
    const image = document.getElementById('lightboxImage');
    if (!image) return;
    image.style.transform = `translate(${lightboxState.translateX}px, ${lightboxState.translateY}px) scale(${lightboxState.scale})`;
}

function updateZoomLevel() {
    const zoomEl = document.getElementById('lightboxZoomLevel');
    if (zoomEl) zoomEl.textContent = `${Math.round(lightboxState.scale * 100)}%`;
}

function lightboxZoom(delta) {
    const newScale = Math.max(LIGHTBOX_MIN_SCALE, Math.min(LIGHTBOX_MAX_SCALE, lightboxState.scale + delta));
    if (newScale !== lightboxState.scale) {
        const scaleFactor = newScale / lightboxState.scale;
        lightboxState.translateX *= scaleFactor;
        lightboxState.translateY *= scaleFactor;
        lightboxState.scale = newScale;
        updateLightboxTransform();
        updateZoomLevel();
    }
}

function lightboxReset() {
    lightboxState.scale = 1;
    lightboxState.translateX = 0;
    lightboxState.translateY = 0;
    updateLightboxTransform();
    updateZoomLevel();
}

function initLightboxEvents() {
    const overlay = document.getElementById('lightboxOverlay');
    const container = document.getElementById('lightboxContainer');
    const image = document.getElementById('lightboxImage');
    const closeBtn = document.getElementById('lightboxClose');
    const zoomInBtn = document.getElementById('lightboxZoomIn');
    const zoomOutBtn = document.getElementById('lightboxZoomOut');
    const resetBtn = document.getElementById('lightboxReset');
    
    if (!overlay || !container || !image) return;
    
    closeBtn?.addEventListener('click', closeLightbox);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target === container) closeLightbox();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('active')) closeLightbox();
    });
    
    zoomInBtn?.addEventListener('click', () => lightboxZoom(LIGHTBOX_ZOOM_STEP));
    zoomOutBtn?.addEventListener('click', () => lightboxZoom(-LIGHTBOX_ZOOM_STEP));
    resetBtn?.addEventListener('click', lightboxReset);
    
    container.addEventListener('wheel', (e) => {
        e.preventDefault();
        lightboxZoom(e.deltaY > 0 ? -LIGHTBOX_ZOOM_STEP : LIGHTBOX_ZOOM_STEP);
    }, { passive: false });
    
    image.addEventListener('dblclick', lightboxReset);
    
    container.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        lightboxState.isDragging = true;
        lightboxState.startX = e.clientX;
        lightboxState.startY = e.clientY;
        lightboxState.lastTranslateX = lightboxState.translateX;
        lightboxState.lastTranslateY = lightboxState.translateY;
        container.style.cursor = 'grabbing';
    });
    
    document.addEventListener('mousemove', (e) => {
        if (!lightboxState.isDragging) return;
        lightboxState.translateX = lightboxState.lastTranslateX + (e.clientX - lightboxState.startX);
        lightboxState.translateY = lightboxState.lastTranslateY + (e.clientY - lightboxState.startY);
        updateLightboxTransform();
    });
    
    document.addEventListener('mouseup', () => {
        if (lightboxState.isDragging) {
            lightboxState.isDragging = false;
            container.style.cursor = 'grab';
        }
    });
    
    // Touch support
    let lastTouchDistance = 0;
    
    container.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            lightboxState.isDragging = true;
            lightboxState.startX = e.touches[0].clientX;
            lightboxState.startY = e.touches[0].clientY;
            lightboxState.lastTranslateX = lightboxState.translateX;
            lightboxState.lastTranslateY = lightboxState.translateY;
        } else if (e.touches.length === 2) {
            lastTouchDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
        }
    }, { passive: true });
    
    container.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && lightboxState.isDragging) {
            lightboxState.translateX = lightboxState.lastTranslateX + (e.touches[0].clientX - lightboxState.startX);
            lightboxState.translateY = lightboxState.lastTranslateY + (e.touches[0].clientY - lightboxState.startY);
            updateLightboxTransform();
        } else if (e.touches.length === 2) {
            const currentDistance = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            if (lastTouchDistance > 0) lightboxZoom((currentDistance - lastTouchDistance) * 0.01);
            lastTouchDistance = currentDistance;
        }
    }, { passive: true });
    
    container.addEventListener('touchend', () => {
        lightboxState.isDragging = false;
        lastTouchDistance = 0;
    }, { passive: true });
}

function updateDutyUI() {
    const btnText = profileClockBtn.querySelector('span');
    const dutyClockEnabled = systemSettings.dutyClockEnabled !== false;
    
    if (!dutyClockEnabled && !userProfile.isOnDuty) {
        profileStatus.classList.remove('online');
        profileStatus.classList.add('offline');
        btnText.textContent = 'Clock Disabled';
        profileClockBtn.classList.remove('btn-primary', 'btn-danger');
        profileClockBtn.classList.add('btn-secondary');
        profileClockBtn.disabled = true;
        profileClockBtn.style.opacity = '0.6';
        profileClockBtn.style.cursor = 'not-allowed';
        return;
    }
    
    profileClockBtn.disabled = false;
    profileClockBtn.style.opacity = '';
    profileClockBtn.style.cursor = '';
    profileClockBtn.classList.remove('btn-secondary');
    
    if (userProfile.isOnDuty) {
        profileStatus.classList.add('online');
        profileStatus.classList.remove('offline');
        btnText.textContent = 'Clock Out';
        profileClockBtn.classList.remove('btn-primary');
        profileClockBtn.classList.add('btn-danger');
    } else {
        profileStatus.classList.remove('online');
        profileStatus.classList.add('offline');
        btnText.textContent = 'Clock In';
        profileClockBtn.classList.add('btn-primary');
        profileClockBtn.classList.remove('btn-danger');
    }
}

// ===== Event Handlers =====
function initProfileEvents() {
    mobileMenuBtn?.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        let overlay = document.querySelector('.sidebar-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'sidebar-overlay';
            document.body.appendChild(overlay);
            overlay.addEventListener('click', () => {
                sidebar.classList.remove('open');
                overlay.classList.remove('active');
            });
        }
        overlay.classList.toggle('active');
    });
    
    profileClockBtn?.addEventListener('click', toggleDuty);
}

// ===== Stats Functions =====
function initProfileMonthWeek() {
    if (!profileMonthSelect) return;
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    for (let i = 0; i < 12; i++) {
        let m = currentMonth - i; let y = currentYear;
        if (m <= 0) { m += 12; y--; }
        const name = new Date(y, m - 1).toLocaleString('en', { month: 'long', year: 'numeric' });
        profileMonthSelect.innerHTML += `<option value="${y}-${m}"${i === 0 ? ' selected' : ''}>${name}</option>`;
    }

    function populateWeeks() {
        if (!profileWeekSelect) return;
        const parts = profileMonthSelect.value.split('-');
        const y = parseInt(parts[0]); const m = parseInt(parts[1]);
        const daysInMonth = new Date(y, m, 0).getDate();
        const config = getDeptEffectiveWeekConfig(y, m);
        const day = now.getDate();
        const isCurrentMonth = (m === currentMonth && y === currentYear);
        const currentWeekIdx = config.findIndex(w => day >= w.startDay && day <= w.endDay);
        const curWeek = isCurrentMonth ? (currentWeekIdx >= 0 ? currentWeekIdx + 1 : config.length) : 1;
        profileWeekSelect.innerHTML = config.map((w, i) => {
            const end = Math.min(w.endDay, daysInMonth);
            const sel = (isCurrentMonth && i + 1 === curWeek) ? 'selected' : '';
            return `<option value="${i + 1}" ${sel}>${w.name} (${w.startDay}-${end})</option>`;
        }).join('');
    }

    populateWeeks();
    profileMonthSelect.addEventListener('change', () => { populateWeeks(); loadProfileMyPoints(); loadMonthlyTotalPoints(); });
    if (profileWeekSelect) profileWeekSelect.addEventListener('change', () => { loadProfileMyPoints(); });
}

async function loadProfileMyPoints() {
    if (!profileMonthSelect) return;
    const [year, month] = profileMonthSelect.value.split('-').map(Number);
    const week = profileWeekSelect ? parseInt(profileWeekSelect.value) : 1;

    const grid = document.getElementById('profileMyPointsGrid');
    if (grid) grid.innerHTML = '<div class="empty-state"><p>Loading...</p></div>';

    try {
        const data = await scFetchJSON(`/my-points?year=${year}&month=${month}&week=${week}`);
        const departments = data.departments || [];

        const grandTotal = departments.reduce((sum, d) => sum + (d.totalPoints || 0), 0);
        if (totalPointsValue) totalPointsValue.textContent = grandTotal;
        if (totalPointsSubtitle) totalPointsSubtitle.textContent = `Week ${week} · ${departments.length} dept${departments.length !== 1 ? 's' : ''}`;

        renderProfilePointsGrid(departments);
    } catch (err) {
        console.error('loadProfileMyPoints:', err);
        if (totalPointsValue) totalPointsValue.textContent = '0';
        if (grid) grid.innerHTML = '<div class="empty-state"><p>Failed to load points</p></div>';
    }
}

function renderProfilePointsGrid(departments) {
    const container = document.getElementById('profileMyPointsGrid');
    if (!container) return;
    if (departments.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>No departments found</p></div>';
        return;
    }
    container.innerHTML = departments.map(d => {
        const dept = d.department;
        const fields = dept.pointFields || [];
        const points = d.points || {};
        const pointsHtml = fields.length > 0
            ? '<div class="my-points-fields">' + fields.map(pf =>
                `<div class="my-points-field-item"><span class="my-points-field-value">${points[pf.key] || 0}</span><span class="my-points-field-label">${pf.name}</span></div>`
            ).join('') + '</div>'
            : '<p style="color:var(--text-muted);font-size:0.82rem;margin:0.75rem 0">No point fields</p>';

        return `<div class="my-points-dept-card" style="border-top: 3px solid ${dept.color || '#39FF14'}">
            <div class="my-points-dept-header">
                <span class="my-points-dept-icon" style="background:${dept.color || '#39FF14'}20;color:${dept.color || '#39FF14'}">${dept.icon || '📋'}</span>
                <div class="my-points-dept-info"><h4>${dept.name}</h4></div>
                <span class="my-points-total">${d.totalPoints} pts</span>
            </div>
            ${pointsHtml}
        </div>`;
    }).join('');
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

function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

function hideLoader() {
    const loader = document.getElementById('loader');
    setTimeout(() => loader?.classList.add('hidden'), 300);
}

// ===== VACATION STATUS =====
async function loadVacationStatus() {
    try {
        const data = await scFetchJSON('/my-vacation-status');
        if (data.active) {
            const daysLeft = Math.max(0, Math.ceil((new Date(data.active.endDate) - new Date()) / (1000 * 60 * 60 * 24)));
            if (vacationStatusValue) {
                vacationStatusValue.textContent = '🏖️ On Vacation';
                vacationStatusValue.classList.add('vacation-active');
            }
            if (vacationStatusSubtitle) vacationStatusSubtitle.textContent = `${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining`;
        } else {
            if (vacationStatusValue) {
                vacationStatusValue.textContent = '✅ Active';
                vacationStatusValue.classList.remove('vacation-active');
            }
            if (vacationStatusSubtitle) vacationStatusSubtitle.textContent = 'No active vacation';
        }
    } catch (err) {
        console.error('Failed to load vacation status:', err);
    }
}

// ===== MONTHLY TOTAL POINTS =====
async function loadMonthlyTotalPoints() {
    if (!profileMonthSelect) return;
    const [year, month] = profileMonthSelect.value.split('-').map(Number);
    const monthName = new Date(year, month - 1).toLocaleString('en', { month: 'long' });
    const daysInMonth = new Date(year, month, 0).getDate();
    const totalWeeks = daysInMonth > 28 ? 5 : 4;
    try {
        const promises = [];
        for (let w = 1; w <= totalWeeks; w++) {
            promises.push(scFetchJSON(`/my-points?year=${year}&month=${month}&week=${w}`).catch(() => ({ departments: [] })));
        }
        const results = await Promise.all(promises);
        let grandTotal = 0;
        results.forEach(data => {
            const depts = data.departments || [];
            grandTotal += depts.reduce((sum, d) => sum + (d.totalPoints || 0), 0);
        });
        if (monthlyPointsValue) monthlyPointsValue.textContent = grandTotal;
        if (monthlyPointsSubtitle) monthlyPointsSubtitle.textContent = `${monthName} ${year}`;
    } catch (err) {
        console.error('Failed to load monthly total points:', err);
    }
}
