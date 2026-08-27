const loaderOverlay = document.getElementById('globalLoader');
const loaderMessageEl = loaderOverlay?.querySelector('[data-loader-message]');
const loaderStack = [];

const explicitApiOrigin = (() => {
    if (typeof window === 'undefined') return '';
    if (typeof window.__DASHBOARD_API_ORIGIN === 'string' && window.__DASHBOARD_API_ORIGIN.trim()) {
        return window.__DASHBOARD_API_ORIGIN.trim();
    }
    const datasetOrigin = document?.body?.dataset?.apiOrigin;
    if (typeof datasetOrigin === 'string' && datasetOrigin.trim()) {
        return datasetOrigin.trim();
    }
    return '';
})();

const hasHttpProtocol = (url) => /^https?:\/\//i.test(url);

const normalizeOrigin = (origin) => {
    if (!origin) return '';
    return origin.endsWith('/') ? origin.slice(0, -1) : origin;
};

const resolveApiUrl = (url) => {
    if (!url) return url;
    if (hasHttpProtocol(url)) return url;
    if (explicitApiOrigin) {
        const base = normalizeOrigin(explicitApiOrigin);
        return `${base}${url.startsWith('/') ? url : `/${url}`}`;
    }
    return url;
};

const shouldTryLocalFallback = (url) => {
    if (!url || hasHttpProtocol(url) || explicitApiOrigin) return false;
    if (typeof window === 'undefined' || !window.location) return false;
    const { hostname, port, protocol } = window.location;
    if (!hostname || (hostname !== 'localhost' && hostname !== '127.0.0.1')) return false;
    if (!port || port === '4100') return false;
    return protocol === 'http:' || protocol === 'https:';
};

const buildLocalFallbackUrl = (url) => {
    if (!shouldTryLocalFallback(url)) return null;
    const { hostname, protocol } = window.location;
    const base = `${protocol}//${hostname}:4100`;
    return `${base}${url.startsWith('/') ? url : `/${url}`}`;
};

function updateLoaderState() {
    const active = loaderStack.length > 0;
    document.body.classList.toggle('is-loading', active);
    if (!loaderOverlay) return;

    loaderOverlay.classList.toggle('active', active);
    loaderOverlay.setAttribute('aria-hidden', String(!active));

    if (loaderMessageEl) {
        const message = loaderStack[loaderStack.length - 1] || 'Loading...';
        loaderMessageEl.textContent = message;
    }
}

export function pushLoader(message = 'Loading...') {
    loaderStack.push(message);
    updateLoaderState();
}

export function popLoader() {
    loaderStack.pop();
    updateLoaderState();
}

let toastRegion = null;

function ensureToastRegion() {
    if (toastRegion && document.body.contains(toastRegion)) return toastRegion;
    toastRegion = document.createElement('ol');
    toastRegion.className = 'vice-toast-region';
    toastRegion.setAttribute('role', 'region');
    toastRegion.setAttribute('aria-label', 'Notifications');
    document.body.appendChild(toastRegion);
    return toastRegion;
}

export function showToast({ title = '', description = '', variant = 'default', duration = 5000 } = {}) {
    if (typeof document === 'undefined') return;
    const region = ensureToastRegion();

    const toast = document.createElement('li');
    toast.className = `vice-toast vice-toast--${variant}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('tabindex', '0');
    toast.innerHTML = `
        <div class="vice-toast__body">
            ${title ? `<div class="vice-toast__title">${title}</div>` : ''}
            ${description ? `<div class="vice-toast__description">${description}</div>` : ''}
        </div>
        <button type="button" class="vice-toast__close" aria-label="Dismiss notification">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
        </button>
        <div class="vice-toast__progress"><div class="vice-toast__progress-bar" style="animation-duration:${duration}ms"></div></div>
    `;

    let dismissed = false;
    let timeoutId = null;

    const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        clearTimeout(timeoutId);
        toast.classList.add('is-closing');
        setTimeout(() => toast.remove(), 200);
    };

    toast.querySelector('.vice-toast__close')?.addEventListener('click', dismiss);
    timeoutId = setTimeout(dismiss, duration);

    region.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('is-open'));

    return dismiss;
}

let loginOverlayEl = null;
let loginOverlayResolvers = [];

function ensureLoginOverlay() {
    if (loginOverlayEl && document.body.contains(loginOverlayEl)) return loginOverlayEl;

    const overlay = document.createElement('div');
    overlay.className = 'vice-login-overlay';
    overlay.setAttribute('hidden', '');
    overlay.innerHTML = `
        <div class="vice-login-card">
            <div class="vice-login-card__icon">
                <svg width="28" height="28" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M26.393 6.465c-1.763-0.832-3.811-1.49-5.955-1.871l-0.149-0.022c-0.035 0-0.065 0.019-0.081 0.047-0.234 0.411-0.488 0.924-0.717 1.45l-0.043 0.111c-1.030-0.165-2.218-0.259-3.428-0.259s-2.398 0.094-3.557 0.275l0.129-0.017c-0.27-0.63-0.528-1.142-0.813-1.638l0.041 0.077c-0.017-0.029-0.048-0.047-0.083-0.047-0.005 0-0.011 0-0.016 0.001-2.293 0.403-4.342 1.060-6.256 1.957l0.151-0.064c-0.017 0.007-0.031 0.019-0.040 0.034-2.854 4.041-4.562 9.069-4.562 14.496 0 0.907 0.048 1.802 0.141 2.684-0.009-0.11 0.003 0.029 0.018 0.053 0.039 0.070 2.14 1.601 4.628 2.891 7.313 3.738l0.176 0.048c0.032 0 0.060-0.015 0.077-0.038 0.535-0.72 1.044-1.536 1.485-2.392l0.047-0.1c0.006-0.012 0.010-0.027 0.010-0.043 0-0.041-0.026-0.075-0.062-0.089-0.912-0.352-1.683-0.727-2.417-1.157l0.077 0.042c-0.029-0.017-0.048-0.048-0.048-0.083 0-0.031 0.015-0.059 0.038-0.076 0.157-0.118 0.315-0.24 0.465-0.364 0.016-0.013 0.037-0.021 0.059-0.021 0.014 0 0.027 0.003 0.038 0.008 2.208 1.061 4.8 1.681 7.536 1.681s5.329-0.62 7.643-1.727l-0.107 0.046c0.012-0.006 0.025-0.009 0.040-0.009 0.022 0 0.043 0.008 0.059 0.021 0.15 0.124 0.307 0.248 0.466 0.365 0.023 0.018 0.038 0.046 0.038 0.077 0 0.035-0.019 0.065-0.046 0.082-0.661 0.395-1.432 0.769-2.235 1.078l-0.105 0.036c-0.036 0.014-0.062 0.049-0.062 0.089 0 0.016 0.004 0.031 0.011 0.044 0.501 0.96 1.009 1.775 1.571 2.548l-0.040-0.057c0.017 0.024 0.046 0.040 0.077 0.040 0.010 0 0.020-0.002 0.029-0.004 2.865-0.892 5.358-2.182 7.566-3.832l-0.065 0.047c0.022-0.016 0.036-0.041 0.039-0.069 0.087-0.784 0.136-1.694 0.136-2.615 0-5.415-1.712-10.43-4.623-14.534l0.052 0.078c-0.008-0.016-0.022-0.029-0.038-0.036z"/></svg>
            </div>
            <h2 class="vice-login-card__title">Login required</h2>
            <p class="vice-login-card__desc">Sign in with Discord to view this page. You'll stay right here once you're authenticated.</p>
            <button type="button" class="vice-login-card__button" data-vice-login-trigger>
                <svg width="15" height="15" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M26.393 6.465c-1.763-0.832-3.811-1.49-5.955-1.871l-0.149-0.022c-0.035 0-0.065 0.019-0.081 0.047-0.234 0.411-0.488 0.924-0.717 1.45l-0.043 0.111c-1.030-0.165-2.218-0.259-3.428-0.259s-2.398 0.094-3.557 0.275l0.129-0.017c-0.27-0.63-0.528-1.142-0.813-1.638l0.041 0.077c-0.017-0.029-0.048-0.047-0.083-0.047-0.005 0-0.011 0-0.016 0.001-2.293 0.403-4.342 1.060-6.256 1.957l0.151-0.064c-0.017 0.007-0.031 0.019-0.040 0.034-2.854 4.041-4.562 9.069-4.562 14.496 0 0.907 0.048 1.802 0.141 2.684-0.009-0.11 0.003 0.029 0.018 0.053 0.039 0.070 2.14 1.601 4.628 2.891 7.313 3.738l0.176 0.048c0.032 0 0.060-0.015 0.077-0.038 0.535-0.72 1.044-1.536 1.485-2.392l0.047-0.1c0.006-0.012 0.010-0.027 0.010-0.043 0-0.041-0.026-0.075-0.062-0.089-0.912-0.352-1.683-0.727-2.417-1.157l0.077 0.042c-0.029-0.017-0.048-0.048-0.048-0.083 0-0.031 0.015-0.059 0.038-0.076 0.157-0.118 0.315-0.24 0.465-0.364 0.016-0.013 0.037-0.021 0.059-0.021 0.014 0 0.027 0.003 0.038 0.008 2.208 1.061 4.8 1.681 7.536 1.681s5.329-0.62 7.643-1.727l-0.107 0.046c0.012-0.006 0.025-0.009 0.040-0.009 0.022 0 0.043 0.008 0.059 0.021 0.15 0.124 0.307 0.248 0.466 0.365 0.023 0.018 0.038 0.046 0.038 0.077 0 0.035-0.019 0.065-0.046 0.082-0.661 0.395-1.432 0.769-2.235 1.078l-0.105 0.036c-0.036 0.014-0.062 0.049-0.062 0.089 0 0.016 0.004 0.031 0.011 0.044 0.501 0.96 1.009 1.775 1.571 2.548l-0.040-0.057c0.017 0.024 0.046 0.040 0.077 0.040 0.010 0 0.020-0.002 0.029-0.004 2.865-0.892 5.358-2.182 7.566-3.832l-0.065 0.047c0.022-0.016 0.036-0.041 0.039-0.069 0.087-0.784 0.136-1.694 0.136-2.615 0-5.415-1.712-10.43-4.623-14.534l0.052 0.078c-0.008-0.016-0.022-0.029-0.038-0.036z"/></svg>
                Login with Discord
            </button>
        </div>
    `;

    overlay.querySelector('[data-vice-login-trigger]')?.addEventListener('click', () => {
        openLoginPopup();
    });

    document.body.appendChild(overlay);
    loginOverlayEl = overlay;
    return overlay;
}

export function showLoginRequiredOverlay() {
    const overlay = ensureLoginOverlay();
    overlay.removeAttribute('hidden');
    requestAnimationFrame(() => overlay.classList.add('is-open'));
    document.body.classList.add('vice-login-overlay-open');
}

export function hideLoginRequiredOverlay() {
    if (!loginOverlayEl) return;
    loginOverlayEl.classList.remove('is-open');
    loginOverlayEl.setAttribute('hidden', '');
    document.body.classList.remove('vice-login-overlay-open');
}

let popupAuthWindow = null;
let popupAuthListenerBound = false;

function bindPopupAuthListener() {
    if (popupAuthListenerBound) return;
    popupAuthListenerBound = true;

    window.addEventListener('message', (event) => {
        if (event.origin !== window.location.origin) return;
        const type = event.data?.type;
        if (type !== 'vice-auth-success' && type !== 'vice-auth-failure') return;

        const resolvers = loginOverlayResolvers;
        loginOverlayResolvers = [];

        if (type === 'vice-auth-success') {
            hideLoginRequiredOverlay();
            showToast({
                title: 'Login Successful!',
                description: 'You have been successfully authenticated.',
                variant: 'success'
            });
            resolvers.forEach((resolve) => resolve(true));
            setTimeout(() => window.location.reload(), 600);
        } else {
            showToast({
                title: 'Login failed',
                description: 'We could not authenticate your Discord account. Please try again.',
                variant: 'error'
            });
            resolvers.forEach((resolve) => resolve(false));
        }
    });
}

export function openLoginPopup() {
    bindPopupAuthListener();

    return new Promise((resolve) => {
        loginOverlayResolvers.push(resolve);
        const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        const loginUrl = `/auth/discord?popup=1&returnTo=${encodeURIComponent(returnTo)}`;
        const fallbackUrl = `/auth/discord?returnTo=${encodeURIComponent(returnTo)}`;

        const width = 500;
        const height = 720;
        const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
        const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);

        if (popupAuthWindow && !popupAuthWindow.closed) {
            popupAuthWindow.focus();
            return;
        }

        popupAuthWindow = window.open(
            loginUrl,
            'vice-discord-login',
            `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
        );

        if (!popupAuthWindow) {
            // Popup blocked — fall back to a full navigation.
            window.location.href = fallbackUrl;
        }
    });
}

export function buildAvatarUrl(id, avatar) {
    if (!id || !avatar) {
        return 'https://cdn.discordapp.com/embed/avatars/0.png';
    }
    const format = avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${id}/${avatar}.${format}?size=128`;
}

export function buildGuildIconUrl(id, icon) {
    if (!id || !icon) {
        return 'https://cdn.discordapp.com/embed/avatars/4.png';
    }
    const format = icon.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/icons/${id}/${icon}.${format}?size=128`;
}

export async function fetchJSON(url, options = {}) {
    const {
        skipLoader = false,
        loaderMessage = 'Loading...',
        redirectOn401 = true,
        headers = {},
        ...fetchOptions
    } = options;

    if (!skipLoader) {
        pushLoader(loaderMessage);
    }

    try {
        const requestConfig = {
            credentials: 'include',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...headers
            },
            ...fetchOptions
        };

        const primaryUrl = resolveApiUrl(url);
        let response = await fetch(primaryUrl, requestConfig);

        if (response.status === 404) {
            const fallbackUrl = buildLocalFallbackUrl(url);
            if (fallbackUrl && fallbackUrl !== primaryUrl) {
                response = await fetch(fallbackUrl, requestConfig);
            }
        }

        if (response.status === 401) {
            if (redirectOn401) {
                showLoginRequiredOverlay();
            }
            return null;
        }

        if (response.status === 204) {
            return null;
        }

        if (!response.ok) {
            const text = await response.text();
            throw new Error(text || 'Request failed');
        }

        return response.json();
    } finally {
        if (!skipLoader) {
            popLoader();
        }
    }
}

function getNavbarElements() {
    return {
        loginButton: document.querySelector('[data-action="login"]'),
        dashboardButton: document.querySelector('[data-action="dashboard"]'),
        authCtas: Array.from(document.querySelectorAll('[data-auth-cta]')),
        userMenu: document.querySelector('[data-user-menu]'),
        userName: document.querySelector('[data-user-name]'),
        userAvatar: document.querySelector('[data-user-avatar]'),
        logoutButtons: Array.from(document.querySelectorAll('[data-action="logout"]')),
        navLinks: Array.from(document.querySelectorAll('[data-route-link]'))
    };
}

function applyUserToNavbar(user) {
    const { loginButton, dashboardButton, authCtas, userMenu, userName, userAvatar } = getNavbarElements();
    if (!loginButton && !dashboardButton && !authCtas.length && !userMenu) return;

    authCtas.forEach((cta) => {
        const label = user ? 'Dashboard' : 'Login';
        cta.href = user ? '/dashboard' : '/auth/discord';
        cta.dataset.authState = user ? 'authenticated' : 'anonymous';
        cta.innerHTML = `${label} <span>↗</span>`;
        cta.setAttribute('aria-label', label);
    });

    if (user) {
        loginButton?.classList.add('hidden');
        dashboardButton?.classList.remove('hidden');
        userMenu?.classList.remove('hidden');
        if (userName) {
            userName.textContent = user.globalName || user.username || 'Unknown user';
        }
        if (userAvatar) {
            userAvatar.src = buildAvatarUrl(user.id, user.avatar);
            userAvatar.alt = `${user.globalName || user.username || 'User'} avatar`;
        }
    } else {
        loginButton?.classList.remove('hidden');
        dashboardButton?.classList.add('hidden');
        userMenu?.classList.add('hidden');
    }
}

function highlightRoute(route) {
    const { navLinks } = getNavbarElements();
    const target = route || document.body.dataset.route;
    navLinks.forEach((link) => {
        link.classList.toggle('active', link.dataset.routeLink === target);
    });
}

async function handleLogout(event) {
    event.preventDefault();
    try {
        await fetchJSON('/logout', { method: 'POST', loaderMessage: 'Signing out...' });
    } catch (error) {
        console.warn('[global-ui] Logout failed:', error.message);
    } finally {
        window.location.href = '/';
    }
}

let navbarBound = false;

function bindNavbarEvents() {
    if (navbarBound) return;
    navbarBound = true;

    const { dashboardButton, logoutButtons } = getNavbarElements();
    document.querySelectorAll('[data-action="login"]').forEach((loginButton) => {
        loginButton.addEventListener('click', (event) => {
            event.preventDefault();
            openLoginPopup();
        });
    });

    dashboardButton?.addEventListener('click', () => {
        window.location.href = '/dashboard';
    });

    document.querySelectorAll('[data-auth-cta]').forEach((cta) => {
        cta.addEventListener('click', (event) => {
            if (cta.dataset.authState === 'authenticated') return;
            event.preventDefault();
            openLoginPopup();
        });
    });

    logoutButtons.forEach((button) => {
        button.addEventListener('click', handleLogout);
    });
}

export async function bootstrapGlobal({ route, requireAuth = false } = {}) {
    bindNavbarEvents();
    highlightRoute(route);

    let user = null;
    try {
        user = await fetchJSON('/api/me', {
            redirectOn401: requireAuth,
            loaderMessage: 'Loading profile...'
        });
    } catch (error) {
        console.warn('[global-ui] Failed to load profile:', error.message);
    }

    applyUserToNavbar(user);
    if (!user && requireAuth) {
        return { user: null };
    }

    return { user };
}

export function setupMobileSidebar({
    toggle = '[data-mobile-sidebar-toggle]',
    close = '[data-mobile-sidebar-close]',
    overlay = '[data-mobile-sidebar-overlay]',
    sidebar,
    breakpoint = '(max-width: 960px)',
    bodyClass = 'mobile-sidebar-open'
} = {}) {
    const resolveElement = (target) => {
        if (!target) return null;
        if (typeof target === 'string') {
            return document.querySelector(target);
        }
        if (target instanceof HTMLElement) {
            return target;
        }
        return null;
    };

    const resolveElements = (target) => {
        if (!target) return [];
        const items = Array.isArray(target) ? target : [target];
        return items.flatMap((entry) => {
            if (!entry) return [];
            if (typeof entry === 'string') {
                return Array.from(document.querySelectorAll(entry));
            }
            if (entry instanceof HTMLElement) {
                return [entry];
            }
            return [];
        });
    };

    const toggleEl = resolveElement(toggle);
    const sidebarEl = resolveElement(sidebar);
    const overlayEl = resolveElement(overlay);
    const closeEls = resolveElements(close);

    if (!toggleEl || !sidebarEl || !overlayEl) {
        return {
            isEnabled: () => false,
            open: () => false,
            close: () => false,
            destroy: () => {}
        };
    }

    const mediaQuery = window.matchMedia ? window.matchMedia(breakpoint) : null;
    const defaultOpenLabel = toggleEl.getAttribute('data-label-open') || toggleEl.getAttribute('aria-label') || 'Open sidebar';
    const defaultCloseLabel = toggleEl.getAttribute('data-label-close') || 'Close sidebar';

    let lastFocus = null;
    let isOpen = false;

    toggleEl.setAttribute('aria-expanded', 'false');
    toggleEl.setAttribute('aria-label', defaultOpenLabel);
    overlayEl.setAttribute('hidden', '');

    const isMobile = () => (mediaQuery ? mediaQuery.matches : true);

    const syncAria = () => {
        if (!isMobile()) {
            sidebarEl.removeAttribute('aria-hidden');
            return;
        }
        sidebarEl.setAttribute('aria-hidden', String(!isOpen));
    };

    const open = ({ focusCloseButton = true } = {}) => {
        if (!isMobile() || isOpen) {
            return false;
        }

        lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        isOpen = true;
        document.body.classList.add(bodyClass);
        toggleEl.setAttribute('aria-expanded', 'true');
        toggleEl.setAttribute('aria-label', defaultCloseLabel);
        overlayEl.removeAttribute('hidden');
        syncAria();

        if (focusCloseButton) {
            const firstFocusableClose = closeEls[0];
            firstFocusableClose?.focus({ preventScroll: true });
        }

        return true;
    };

    const closeSidebar = ({ restoreFocus = true } = {}) => {
        if (!isOpen) {
            syncAria();
            return false;
        }

        isOpen = false;
        document.body.classList.remove(bodyClass);
        toggleEl.setAttribute('aria-expanded', 'false');
        toggleEl.setAttribute('aria-label', defaultOpenLabel);
        overlayEl.setAttribute('hidden', '');
        syncAria();

        if (restoreFocus) {
            const target = lastFocus && document.contains(lastFocus) ? lastFocus : toggleEl;
            target?.focus({ preventScroll: true });
        }

        lastFocus = null;
        return true;
    };

    const handleToggleClick = (event) => {
        event.preventDefault();
        if (isOpen) {
            closeSidebar({ restoreFocus: true });
        } else {
            open();
        }
    };

    const handleOverlayClick = () => {
        closeSidebar({ restoreFocus: true });
    };

    const closeHandlers = closeEls.map(() => (event) => {
        event.preventDefault();
        closeSidebar({ restoreFocus: true });
    });

    const handleKeydown = (event) => {
        if (event.key === 'Escape' && isOpen && isMobile()) {
            event.preventDefault();
            closeSidebar({ restoreFocus: true });
        }
    };

    const handleMediaChange = (event) => {
        if (!event.matches) {
            if (isOpen) {
                closeSidebar({ restoreFocus: false });
            }
            overlayEl.setAttribute('hidden', '');
            document.body.classList.remove(bodyClass);
            toggleEl.setAttribute('aria-expanded', 'false');
            toggleEl.setAttribute('aria-label', defaultOpenLabel);
        }
        syncAria();
    };

    toggleEl.addEventListener('click', handleToggleClick);
    overlayEl.addEventListener('click', handleOverlayClick);
    document.addEventListener('keydown', handleKeydown);
    closeEls.forEach((element, index) => {
        element.addEventListener('click', closeHandlers[index]);
    });

    if (mediaQuery) {
        if (typeof mediaQuery.addEventListener === 'function') {
            mediaQuery.addEventListener('change', handleMediaChange);
        } else if (typeof mediaQuery.addListener === 'function') {
            mediaQuery.addListener(handleMediaChange);
        }
        handleMediaChange(mediaQuery);
    } else {
        syncAria();
    }

    return {
        isEnabled: () => true,
        open,
        close: closeSidebar,
        destroy: () => {
            closeSidebar({ restoreFocus: false });
            toggleEl.removeEventListener('click', handleToggleClick);
            overlayEl.removeEventListener('click', handleOverlayClick);
            document.removeEventListener('keydown', handleKeydown);
            closeEls.forEach((element, index) => {
                element.removeEventListener('click', closeHandlers[index]);
            });
            if (mediaQuery) {
                if (typeof mediaQuery.removeEventListener === 'function') {
                    mediaQuery.removeEventListener('change', handleMediaChange);
                } else if (typeof mediaQuery.removeListener === 'function') {
                    mediaQuery.removeListener(handleMediaChange);
                }
            }
        }
    };
}
