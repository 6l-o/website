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
                window.location.href = '/auth/discord';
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
        userMenu: document.querySelector('[data-user-menu]'),
        userName: document.querySelector('[data-user-name]'),
        userAvatar: document.querySelector('[data-user-avatar]'),
        logoutButtons: Array.from(document.querySelectorAll('[data-action="logout"]')),
        navLinks: Array.from(document.querySelectorAll('[data-route-link]'))
    };
}

function applyUserToNavbar(user) {
    const { loginButton, userMenu, userName, userAvatar } = getNavbarElements();
    if (!loginButton || !userMenu) return;

    if (user) {
        loginButton.classList.add('hidden');
        userMenu.classList.remove('hidden');
        if (userName) {
            userName.textContent = user.globalName || user.username || 'Unknown user';
        }
        if (userAvatar) {
            userAvatar.src = buildAvatarUrl(user.id, user.avatar);
            userAvatar.alt = `${user.globalName || user.username || 'User'} avatar`;
        }
    } else {
        loginButton.classList.remove('hidden');
        userMenu.classList.add('hidden');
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

    const { loginButton, logoutButtons } = getNavbarElements();
    loginButton?.addEventListener('click', () => {
        window.location.href = '/auth/discord';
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
