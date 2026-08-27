/**
 * Showcase Dashboard Application JavaScript (guild-scoped)
 * Ported from viceshow dashboard-app.js — all API calls use scFetch/scFetchJSON
 */

// DOM Elements
const sidebar = document.getElementById('sidebar');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const dutyStatus = document.getElementById('dutyStatus');
const clockInBtn = document.getElementById('clockInBtn');
const welcomeName = document.getElementById('welcomeName');
const sidebarAvatar = document.getElementById('sidebarAvatar');
const sidebarUserName = document.getElementById('sidebarUserName');
const sidebarUserRole = document.getElementById('sidebarUserRole');
const roleCount = document.getElementById('roleCount');
const joinDate = document.getElementById('joinDate');
const totalDutyHours = document.getElementById('totalDutyHours');
const totalEarnings = document.getElementById('totalEarnings');
const rolesList = document.getElementById('rolesList');
const navApplyBtn = document.getElementById('navApplyBtn');
const quickApplyBtn = document.getElementById('quickApplyBtn');

// State
let userProfile = null;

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
    // Fetch profile and week config in parallel
    await Promise.all([fetchProfile(), loadDeptWeekConfig()]);
    updateDashboardUI();
    initDashboardEvents();
    // Non-critical loads fire without blocking
    loadMyDepartments();
    loadPublicAnalytics();
    hideLoader();
});

// ===== API Functions =====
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
        if (res.ok) {
            const data = await res.json();
            userProfile.isOnDuty = data.isOnDuty;
            userProfile.dutyHours = data.dutyHours;
            updateDutyUI();
            showNotification(data.isOnDuty ? 'Clocked in successfully!' : 'Clocked out successfully!', 'success');
        } else if (res.status === 403) {
            const data = await res.json();
            showNotification(data.error || 'You must have a role assigned to clock in/out', 'warning');
        } else {
            showNotification('Failed to toggle duty status', 'danger');
        }
    } catch (err) {
        showNotification('Failed to toggle duty status', 'danger');
    }
}

// ===== UI Functions =====
function updateDashboardUI() {
    if (!userProfile) return;
    
    welcomeName.textContent = userProfile.username;
    sidebarAvatar.src = userProfile.avatar || '/showcase/assets/default-avatar.png';
    sidebarUserName.textContent = userProfile.username;
    sidebarUserRole.textContent = (userProfile.roles && userProfile.roles.length > 0) 
        ? userProfile.roles[0].name 
        : 'Member';
    
    roleCount.textContent = (userProfile.roles || []).length;
    joinDate.textContent = formatDate(userProfile.createdAt);
    
    if (totalDutyHours) totalDutyHours.textContent = formatDutyHours(userProfile.dutyHours || 0);
    if (totalEarnings) totalEarnings.textContent = `$${(userProfile.earnings || 0).toFixed(2)}`;
    
    updateRolesList();
    updateDutyUI();
    
    const adminLinks = document.querySelectorAll('[data-admin-only]');
    const canSeeAdminPanel = hasAdminPanelAccess(userProfile);
    adminLinks.forEach(link => {
        if (canSeeAdminPanel) {
            link.classList.remove('hidden');
            link.removeAttribute('hidden');
            link.style.display = link.tagName === 'DIV' ? 'block' : (link.tagName === 'SPAN' ? 'inline' : 'flex');
        } else {
            link.classList.add('hidden');
            link.style.display = 'none';
        }
    });
}

function updateDutyUI() {
    if (!userProfile) return;
    
    const indicator = dutyStatus.querySelector('.status-indicator');
    const text = dutyStatus.querySelector('span:last-child');
    const btnText = clockInBtn.querySelector('span');
    
    if (userProfile.isOnDuty) {
        indicator.classList.add('online');
        indicator.classList.remove('offline');
        text.textContent = 'On Duty';
        btnText.textContent = 'Clock Out';
        clockInBtn.classList.remove('btn-primary');
        clockInBtn.classList.add('btn-danger');
    } else {
        indicator.classList.remove('online');
        indicator.classList.add('offline');
        text.textContent = 'Off Duty';
        btnText.textContent = 'Clock In';
        clockInBtn.classList.add('btn-primary');
        clockInBtn.classList.remove('btn-danger');
    }
}

function updateRolesList() {
    if (!userProfile || !userProfile.roles || userProfile.roles.length === 0) {
        rolesList.innerHTML = `
            <div class="empty-state">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <p>No roles assigned yet</p>
            </div>
        `;
        return;
    }
    
    rolesList.innerHTML = userProfile.roles.map(role => `
        <div class="role-item">
            <div class="role-color" style="background: ${role.color || '#6b6560'}"></div>
            <span class="role-name">${role.name}</span>
            <span class="role-rate">$${(role.hourlyRate || 0).toFixed(2)}/hr</span>
        </div>
    `).join('');
}

// ===== Event Handlers =====
function initDashboardEvents() {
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
    
    clockInBtn?.addEventListener('click', toggleDuty);
    
    navApplyBtn?.addEventListener('click', async (e) => {
        e.preventDefault();
        await loadApplyQuestions();
        openModal(document.getElementById('applyModal'));
    });
    
    quickApplyBtn?.addEventListener('click', async () => {
        await loadApplyQuestions();
        openModal(document.getElementById('applyModal'));
    });
}

// ===== Helper Functions =====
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
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function hideLoader() {
    const loader = document.getElementById('loader');
    setTimeout(() => loader?.classList.add('hidden'), 300);
}

// ===== Tutorial Videos =====
const tutorialVideos = {
    burger: '/showcase/assets/burger.mp4',
    fries: '/showcase/assets/fries.mp4',
    drink: '/showcase/assets/drink.mp4'
};

function initTutorialVideos() {
    const videoPlaceholders = document.querySelectorAll('.video-placeholder');
    videoPlaceholders.forEach(placeholder => {
        placeholder.addEventListener('click', () => {
            const videoType = placeholder.dataset.video;
            const videoUrl = tutorialVideos[videoType];
            if (videoUrl) {
                const video = document.createElement('video');
                video.src = videoUrl;
                video.controls = true;
                video.autoplay = true;
                video.style.cssText = 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover;';
                placeholder.appendChild(video);
                placeholder.classList.add('playing');
                video.addEventListener('ended', () => {
                    video.remove();
                    placeholder.classList.remove('playing');
                });
            } else {
                showNotification('Video coming soon!', 'info');
            }
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initTutorialVideos();
});
