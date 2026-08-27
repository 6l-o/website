/**
 * Showcase Guild Context
 * Extracts guildId from the URL and provides API helper functions.
 * URL pattern: /showcase/:guildId/page
 */
(function () {
    const pathParts = window.location.pathname.split('/');
    // Expected: ['', 'showcase', '<guildId>', 'page?']
    const showcaseIdx = pathParts.indexOf('showcase');
    const guildId = showcaseIdx !== -1 ? pathParts[showcaseIdx + 1] : null;

    if (!guildId) {
        document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#ff4444;font-size:1.5rem;font-family:sans-serif;">Missing guild context. Please access via dashboard.</div>';
        throw new Error('No guildId found in URL');
    }

    const API_BASE = `/api/showcase/${guildId}`;

    // Helper: fetch with JSON
    async function scFetch(path, options = {}) {
        const url = path.startsWith('/') ? `${API_BASE}${path}` : `${API_BASE}/${path}`;
        const defaults = {
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        };
        const merged = { ...defaults, ...options };
        if (options.headers) merged.headers = { ...defaults.headers, ...options.headers };
        const res = await fetch(url, merged);
        if (res.status === 401) {
            // On landing page, don't redirect — user may be a public visitor
            const isLandingPage = window.location.pathname.replace(/\/+$/, '') === `/showcase/${guildId}`;
            if (!isLandingPage) {
                window.location.href = '/auth/discord';
                throw new Error('Not authenticated');
            }
            return res;
        }
        if (res.status === 403) {
            document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#ff4444;font-size:1.5rem;font-family:sans-serif;">Access denied to this guild showcase.</div>';
            throw new Error('Forbidden');
        }
        return res;
    }

    async function scFetchJSON(path, options = {}) {
        const res = await scFetch(path, options);
        return res.json();
    }

    // Navigation helper
    function scNavigate(page) {
        if (!page || page === 'index') {
            window.location.href = `/showcase/${guildId}`;
        } else {
            window.location.href = `/showcase/${guildId}/${page}`;
        }
    }

    // Back to dashboard
    function scBackToDashboard() {
        window.location.href = '/dashboard';
    }

    // Expose globally
    window.SC_GUILD_ID = guildId;
    window.SC_API_BASE = API_BASE;
    window.scFetch = scFetch;
    window.scFetchJSON = scFetchJSON;
    window.scNavigate = scNavigate;
    window.scBackToDashboard = scBackToDashboard;
})();
