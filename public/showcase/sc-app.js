/**
 * Showcase Main Application JavaScript (guild-scoped)
 * Ported from viceshow app.js — all API calls use scFetch/scFetchJSON
 */

// Global state
let currentUser = null;
let publicSettings = {};

function hasAdminPanelAccess(user) {
    if (!user) return false;
    if (user.isAdmin || user.isSuperAdmin) return true;
    const perms = user.permissions || {};
    return perms.canAccessAdminUsers === true || perms.canAccessApplications === true;
}

// DOM Elements
const loaderOverlay = document.getElementById('loader');
const loginBtn = document.getElementById('loginBtn');
const userMenu = document.getElementById('userMenu');
const userTrigger = document.querySelector('.user-trigger');
const userAvatar = document.getElementById('userAvatar');
const userName = document.getElementById('userName');
const applyModal = document.getElementById('applyModal');
const applyBtn = document.getElementById('applyBtn');
const applyBtnNav = document.getElementById('applyBtnNav');
const applyForm = document.getElementById('applyForm');
const applyQuestions = document.getElementById('applyQuestions');
const closeModalBtns = document.querySelectorAll('[data-close-modal]');

// ===== Initialization =====
let _settingsReadyResolve;
const settingsReady = new Promise(r => { _settingsReadyResolve = r; });
window.scSettingsReady = settingsReady;

document.addEventListener('DOMContentLoaded', async () => {
    await Promise.all([
        fetchCurrentUser(),
        fetchPublicSettings()
    ]);
    applyThemeFromSettings();
    applyBrandFromSettings();
    updateUI();
    _settingsReadyResolve();
    window.dispatchEvent(new CustomEvent('scSettingsReady', { detail: publicSettings }));
    // Only hide loader on pages that don't have their own page-specific init
    // Dashboard, profile, and admin pages call hideLoader() themselves after their own fetches
    const path = window.location.pathname;
    const isSubPage = path.includes('/dashboard') || path.includes('/profile') || path.includes('/admin') || path.includes('/rules');
    if (!isSubPage) hideLoader();
    initEventListeners();
});

// ===== Theme & Branding =====
function hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function applyThemeFromSettings() {
    const s = publicSettings;
    if (!s || !s.primaryColor) return;
    const root = document.documentElement;
    root.style.setProperty('--ws-green', s.primaryColor);
    root.style.setProperty('--ws-green-dark', s.secondaryColor || s.primaryColor);
    root.style.setProperty('--ws-green-light', s.primaryColor);
    root.style.setProperty('--ws-green-glow', hexToRgba(s.primaryColor, 0.5));
    root.style.setProperty('--glow-primary', hexToRgba(s.primaryColor, 0.3));
    root.style.setProperty('--glow-accent', hexToRgba(s.primaryColor, 0.4));
    // For dashboard/profile/admin pages that use different var names
    root.style.setProperty('--accent', s.primaryColor);
    root.style.setProperty('--accent-glow', hexToRgba(s.primaryColor, 0.15));
    // Additional customizable colors
    if (s.backgroundColor) {
        root.style.setProperty('--ws-black', s.backgroundColor);
        root.style.setProperty('--bg-primary', s.backgroundColor);
    }
    if (s.navbarColor) {
        root.style.setProperty('--ws-navbar', s.navbarColor);
        root.style.setProperty('--ws-navbar-rgb', hexToRgba(s.navbarColor, 0.85));
        root.style.setProperty('--ws-navbar-scrolled', hexToRgba(s.navbarColor, 0.95));
    }
    if (s.cardColor) {
        root.style.setProperty('--ws-black-light', s.cardColor);
        root.style.setProperty('--ws-card', s.cardColor);
        root.style.setProperty('--ws-card-98', hexToRgba(s.cardColor, 0.98));
        root.style.setProperty('--ws-card-95', hexToRgba(s.cardColor, 0.95));
        root.style.setProperty('--ws-card-90', hexToRgba(s.cardColor, 0.9));
        root.style.setProperty('--ws-card-80', hexToRgba(s.cardColor, 0.8));
        root.style.setProperty('--ws-card-70', hexToRgba(s.cardColor, 0.7));
        root.style.setProperty('--ws-card-60', hexToRgba(s.cardColor, 0.6));
        root.style.setProperty('--ws-card-50', hexToRgba(s.cardColor, 0.5));
        root.style.setProperty('--ws-card-30', hexToRgba(s.cardColor, 0.3));
        root.style.setProperty('--ws-card-20', hexToRgba(s.cardColor, 0.2));
        root.style.setProperty('--ws-card-10', hexToRgba(s.cardColor, 0.1));
        // Card-related variables used by dashboard, profile, admin pages
        root.style.setProperty('--bg-card', hexToRgba(s.cardColor, 0.82));
        root.style.setProperty('--bg-card-hover', hexToRgba(s.cardColor, 0.9));
        root.style.setProperty('--bg-secondary', hexToRgba(s.cardColor, 0.78));
        // Sidebar gradient colors derived from cardColor
        root.style.setProperty('--sidebar-top', hexToRgba(s.cardColor, 0.98));
        root.style.setProperty('--sidebar-bottom', hexToRgba(s.backgroundColor || s.cardColor, 0.98));
    }
    if (s.textColor) {
        root.style.setProperty('--ws-white', s.textColor);
        root.style.setProperty('--text-primary', s.textColor);
    }
    // Accent-related variables derived from primaryColor
    root.style.setProperty('--accent-soft', hexToRgba(s.primaryColor, 0.15));
    root.style.setProperty('--accent-glow', hexToRgba(s.primaryColor, 0.3));
    // Accent with specific opacities for borders, shadows, hover
    root.style.setProperty('--accent-01', hexToRgba(s.primaryColor, 0.1));
    root.style.setProperty('--accent-02', hexToRgba(s.primaryColor, 0.2));
    root.style.setProperty('--accent-03', hexToRgba(s.primaryColor, 0.3));
    root.style.setProperty('--accent-04', hexToRgba(s.primaryColor, 0.4));
    root.style.setProperty('--accent-05', hexToRgba(s.primaryColor, 0.5));
    root.style.setProperty('--accent-005', hexToRgba(s.primaryColor, 0.05));
    root.style.setProperty('--accent-008', hexToRgba(s.primaryColor, 0.08));
    root.style.setProperty('--accent-012', hexToRgba(s.primaryColor, 0.12));
    root.style.setProperty('--accent-018', hexToRgba(s.primaryColor, 0.18));
}

function applyBrandFromSettings() {
    const s = publicSettings;
    if (!s || !s.siteName) return;
    const brandName = s.siteName;
    // Update all brand-text elements
    document.querySelectorAll('.brand-text').forEach(el => { el.textContent = brandName; });
    // Update preview-title
    const prevTitle = document.querySelector('.preview-title');
    if (prevTitle) prevTitle.textContent = brandName;
    // Update logo if custom
    if (s.logoImage) {
        document.querySelectorAll('.brand-logo').forEach(el => { el.src = s.logoImage; });
        // Update favicon to brand logo
        let favicon = document.querySelector('link[rel="icon"]');
        if (!favicon) {
            favicon = document.createElement('link');
            favicon.rel = 'icon';
            favicon.type = 'image/png';
            document.head.appendChild(favicon);
        }
        favicon.href = s.logoImage;
    }
}

// ===== API Functions =====
async function fetchCurrentUser() {
    try {
        const data = await scFetchJSON('/me');
        if (data.authenticated) {
            currentUser = data;
        } else {
            currentUser = null;
        }
    } catch (err) {
        console.error('Failed to fetch user:', err);
        currentUser = null;
    }
}

async function fetchPublicSettings() {
    try {
        publicSettings = await scFetchJSON('/settings/public');
    } catch (err) {
        console.error('Failed to fetch settings:', err);
    }
}

async function fetchOpenTemplates() {
    try {
        const data = await scFetchJSON('/app-templates/open');
        return data.templates || [];
    } catch (err) {
        console.error('Failed to fetch open templates:', err);
    }
    return [];
}

async function fetchApplyQuestions(templateId) {
    try {
        return await scFetchJSON(`/apply/questions?templateId=${templateId}`);
    } catch (err) {
        console.error('Failed to fetch apply questions:', err);
    }
    return [];
}

async function submitApplication(data) {
    const templateSelect = document.getElementById('applyTemplateSelect');
    const templateId = templateSelect ? templateSelect.value : '';
    if (templateId) data.templateId = templateId;
    const res = await scFetch('/apply', {
        method: 'POST',
        body: JSON.stringify(data)
    });
    return res;
}

// ===== UI Functions =====
function updateUI() {
    const isDashboardPage = window.location.pathname.includes('/dashboard') || 
                            window.location.pathname.includes('/profile') ||
                            window.location.pathname.includes('/admin');
    
    const heroLoginBtn = document.getElementById('heroLoginBtn');
    
    if (currentUser) {
        loginBtn?.classList.add('hidden');
        if (userMenu) {
            userMenu.classList.remove('hidden');
            userAvatar.src = currentUser.avatar || '/showcase/assets/default-avatar.png';
            userAvatar.alt = currentUser.username;
            userName.textContent = currentUser.username;
        }
        
        if (heroLoginBtn) {
            heroLoginBtn.innerHTML = `
                <svg class="btn-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                    <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
                </svg>
                Dashboard
            `;
        }
        
        if (!isDashboardPage) {
            const adminLinks = document.querySelectorAll('[data-admin-only]');
            const canSeeAdminPanel = hasAdminPanelAccess(currentUser);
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
    } else {
        loginBtn?.classList.remove('hidden');
        userMenu?.classList.add('hidden');
        
        if (heroLoginBtn) {
            heroLoginBtn.innerHTML = `
                <svg class="btn-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/>
                </svg>
                Login
            `;
        }
    }
    
    fetchOpenTemplates().then(templates => {
        const hasOpen = templates && templates.length > 0;
        if (applyBtn) applyBtn.style.display = hasOpen ? '' : 'none';
        if (applyBtnNav) applyBtnNav.style.display = hasOpen ? '' : 'none';
    });
}

function hideLoader() {
    setTimeout(() => {
        loaderOverlay?.classList.add('hidden');
    }, 500);
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <span>${message}</span>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
        </button>
    `;
    
    if (!document.getElementById('notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            .notification {
                position: fixed; bottom: 20px; right: 20px; padding: 12px 20px;
                background: var(--bg-card); border: 1px solid var(--border-color);
                border-radius: var(--radius-md); display: flex; align-items: center; gap: 12px;
                box-shadow: var(--shadow-lg); animation: slideInRight 0.3s ease; z-index: 1100;
            }
            .notification-success { border-color: var(--success); }
            .notification-danger { border-color: var(--danger); }
            .notification-warning { border-color: var(--warning); }
            .notification-close { background: none; border: none; color: var(--text-muted); cursor: pointer; padding: 4px; }
            .notification-close:hover { color: var(--text-primary); }
            @keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 5000);
}

// ===== Modal Functions =====
function openModal(modal) {
    modal?.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
    modal?.classList.add('hidden');
    document.body.style.overflow = '';
}

async function loadOpenTemplatesForSelect() {
    const templateSelect = document.getElementById('applyTemplateSelect');
    if (!templateSelect) return;
    const templates = await fetchOpenTemplates();
    templateSelect.innerHTML = '<option value="">-- Select Application --</option>';
    templates.forEach(t => {
        templateSelect.innerHTML += `<option value="${t._id}">${t.name}</option>`;
    });
    if (applyQuestions) applyQuestions.innerHTML = '';
    const submitBtn = document.getElementById('applySubmitBtn');
    if (submitBtn) submitBtn.disabled = true;
}

async function loadApplyQuestions() {
    if (!applyQuestions) return;
    
    const templateSelect = document.getElementById('applyTemplateSelect');
    const templateId = templateSelect ? templateSelect.value : '';
    const submitBtn = document.getElementById('applySubmitBtn');
    
    if (!templateId) {
        applyQuestions.innerHTML = '';
        if (submitBtn) submitBtn.disabled = true;
        return;
    }
    
    const response = await fetchApplyQuestions(templateId);
    const questions = response?.questions || response || [];
    applyQuestions.innerHTML = '';
    
    questions.forEach((q, index) => {
        const questionText = typeof q === 'string' ? q : q.question;
        const div = document.createElement('div');
        div.className = 'form-group';
        div.innerHTML = `
            <label class="form-label required">${questionText}</label>
            <textarea class="form-textarea" name="answer_${index}" placeholder="Your answer..." required rows="3"></textarea>
        `;
        applyQuestions.appendChild(div);
    });
    
    if (submitBtn) submitBtn.disabled = questions.length === 0;
}

// ===== Event Listeners =====
function initEventListeners() {
    loginBtn?.addEventListener('click', () => {
        window.location.href = '/auth/discord';
    });
    
    const heroLoginBtn = document.getElementById('heroLoginBtn');
    heroLoginBtn?.addEventListener('click', () => {
        if (currentUser) {
            scNavigate('dashboard');
        } else {
            window.location.href = '/auth/discord';
        }
    });
    
    const logoutBtn = document.getElementById('logoutBtn');
    logoutBtn?.addEventListener('click', () => {
        window.location.href = '/auth/logout';
    });
    
    userTrigger?.addEventListener('click', (e) => {
        e.stopPropagation();
        userMenu?.classList.toggle('open');
    });
    
    document.addEventListener('click', () => {
        userMenu?.classList.remove('open');
    });
    
    applyBtn?.addEventListener('click', async () => {
        if (!currentUser) {
            showNotification('Please login with Discord to apply', 'warning');
            return;
        }
        await loadOpenTemplatesForSelect();
        openModal(applyModal);
    });
    
    applyBtnNav?.addEventListener('click', async () => {
        if (!currentUser) {
            showNotification('Please login with Discord to apply', 'warning');
            return;
        }
        await loadOpenTemplatesForSelect();
        openModal(applyModal);
    });
    
    closeModalBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            closeModal(modal);
        });
    });
    
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', () => {
            const modal = backdrop.closest('.modal');
            closeModal(modal);
        });
    });
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal:not(.hidden)').forEach(closeModal);
        }
    });
    
    applyForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = new FormData(applyForm);
        const answers = [];
        
        for (let [key, value] of formData.entries()) {
            if (key.startsWith('answer_')) {
                answers.push(value);
            }
        }
        
        const submitBtn = applyForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';
        
        try {
            const res = await submitApplication({ answers });
            
            if (res.ok) {
                showNotification('Application submitted successfully!', 'success');
                closeModal(applyModal);
                applyForm.reset();
            } else {
                const data = await res.json();
                showNotification(data.error || 'Failed to submit application', 'danger');
            }
        } catch (err) {
            showNotification('An error occurred', 'danger');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    });
}

// ===== Export for global use =====
window.app = {
    get currentUser() { return currentUser; },
    get publicSettings() { return publicSettings; },
    showNotification,
    openModal,
    closeModal,
    hideLoader,
    loadApplyQuestions,
    loadOpenTemplatesForSelect
};

window.showNotification = showNotification;
window.hideLoader = hideLoader;
window.openModal = openModal;
window.closeModal = closeModal;
window.loadApplyQuestions = loadApplyQuestions;
window.loadOpenTemplatesForSelect = loadOpenTemplatesForSelect;

window.openApplyModal = async function() {
    if (!currentUser) {
        showNotification('Please login with Discord to apply', 'warning');
        return;
    }
    await loadOpenTemplatesForSelect();
    openModal(applyModal);
};
