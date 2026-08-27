import { bootstrapGlobal, fetchJSON, buildGuildIconUrl, setupMobileSidebar } from '../global.js';

/* ═══════════════════════════════════════════════════════
   Showcase Dashboard – Frontend Controller
   ═══════════════════════════════════════════════════════ */

const mobileSidebarController = setupMobileSidebar({ sidebar: '#showcaseSidebar' });

/* ── state ───────────────────────────────────────────── */
const state = {
    guildId: null,
    config: null,
    roles: [],
    presets: {},
    user: null
};

/* ── DOM refs ────────────────────────────────────────── */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

/* ── helpers ─────────────────────────────────────────── */
function escapeHtml(v = '') {
    return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function toast(msg, type = 'success') {
    const el = document.createElement('div');
    el.className = `sc-toast sc-toast--${type}`;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
}

async function api(url, opts = {}) {
    try {
        const data = await fetchJSON(url, { loaderMessage: opts.loader || 'Saving...', ...opts });
        return data;
    } catch (err) {
        toast(err.message || 'Request failed', 'error');
        throw err;
    }
}

/* ── Panel navigation ────────────────────────────────── */
function switchPanel(name) {
    $$('.sc-nav__btn').forEach(btn => btn.classList.toggle('active', btn.dataset.panel === name));
    $$('.sc-panel').forEach(p => p.classList.toggle('active', p.dataset.panelContent === name));
    if (name === 'preview') refreshPreview();
}

$$('.sc-nav__btn[data-panel]').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        switchPanel(btn.dataset.panel);
        mobileSidebarController.close?.({ restoreFocus: false });
    });
});

/* ═══════════════════════════════════════════════════════
   Populate form fields from config
   ═══════════════════════════════════════════════════════ */

function populateGeneral(cfg) {
    const el = (id) => document.getElementById(id);
    if (!cfg) return;
    el('cfgSiteName').value = cfg.siteName || '';
    el('cfgLogoUrl').value = cfg.logoUrl || '';
    el('cfgDiscordInvite').value = cfg.discordInvite || '';
    el('cfgAboutText').value = cfg.aboutText || '';
    el('cfgEnabled').checked = Boolean(cfg.enabled);

    // Publish buttons
    const btnPub = el('btnPublish');
    const btnUnpub = el('btnUnpublish');
    if (cfg.enabled) {
        btnPub?.classList.add('hidden');
        btnUnpub?.classList.remove('hidden');
    } else {
        btnPub?.classList.remove('hidden');
        btnUnpub?.classList.add('hidden');
    }

    // Public URL
    const baseUrl = window.location.origin;
    const pubUrl = `${baseUrl}/site/${state.guildId}`;
    el('publicUrl').textContent = cfg.enabled ? pubUrl : 'Publish your website first';
    el('btnOpenUrl').href = pubUrl;
    el('btnOpenPreview').href = pubUrl;
}

function populateTheme(theme) {
    if (!theme) return;
    const colorMap = {
        bgPrimary: ['clrBgPrimary', 'txtBgPrimary'],
        bgSecondary: ['clrBgSecondary', 'txtBgSecondary'],
        bgCard: ['clrBgCard', 'txtBgCard'],
        accent: ['clrAccent', 'txtAccent'],
        accentHover: ['clrAccentHover', 'txtAccentHover'],
        textPrimary: ['clrTextPrimary', 'txtTextPrimary'],
        textSecondary: ['clrTextSecondary', 'txtTextSecondary'],
        success: ['clrSuccess', 'txtSuccess'],
        warning: ['clrWarning', 'txtWarning'],
        danger: ['clrDanger', 'txtDanger']
    };
    for (const [key, [clrId, txtId]] of Object.entries(colorMap)) {
        const val = theme[key] || '#000000';
        const clrEl = document.getElementById(clrId);
        const txtEl = document.getElementById(txtId);
        if (clrEl) clrEl.value = val.slice(0, 7);
        if (txtEl) txtEl.value = val;
    }
    document.getElementById('cfgBorderRadius').value = theme.borderRadius || '12px';
    document.getElementById('cfgFontFamily').value = theme.fontFamily || '';
    document.getElementById('cfgCustomCSS').value = theme.customCSS || '';

    // Highlight active preset
    $$('.sc-preset-card').forEach(card => {
        card.classList.toggle('active', card.dataset.preset === (theme.preset || 'default'));
    });
}

function populateHero(hero) {
    if (!hero) return;
    document.getElementById('heroTitle').value = hero.title || '';
    document.getElementById('heroSubtitle').value = hero.subtitle || '';
    document.getElementById('heroBgUrl').value = hero.backgroundUrl || '';
    document.getElementById('heroOverlay').value = hero.backgroundOverlay ?? 60;
    document.getElementById('heroOverlayValue').textContent = hero.backgroundOverlay ?? 60;
    document.getElementById('heroCtaLabel').value = hero.ctaLabel || '';
    document.getElementById('heroCtaUrl').value = hero.ctaUrl || '';
    document.getElementById('heroShowMembers').checked = hero.showMemberCount !== false;
    document.getElementById('heroShowOnline').checked = hero.showOnlineCount !== false;
    updateHeroPreview();
}

function populateSections(sec) {
    if (!sec) return;
    document.getElementById('secShowHero').checked = sec.showHero !== false;
    document.getElementById('secShowAbout').checked = sec.showAbout !== false;
    document.getElementById('secShowStaff').checked = sec.showStaff !== false;
    document.getElementById('secShowShowcase').checked = sec.showShowcase !== false;
    document.getElementById('secShowStats').checked = sec.showStats !== false;
    document.getElementById('secShowFooter').checked = sec.showFooter !== false;
    document.getElementById('secShowApplyForm').checked = Boolean(sec.showApplyForm);
}

function populateAccess(access) {
    if (!access) return;
    const mode = access.mode || 'public';
    const radio = document.querySelector(`input[name="accessMode"][value="${mode}"]`);
    if (radio) radio.checked = true;
    document.getElementById('accessRequireAuth').checked = Boolean(access.requireAuth);
    updateAccessVisibility(mode);
    renderAccessRoles(access.allowedRoles || []);
    document.getElementById('accessUsers').value = (access.allowedUsers || []).join('\n');
}

function populateSeo(seo) {
    if (!seo) return;
    document.getElementById('seoTitle').value = seo.pageTitle || '';
    document.getElementById('seoDesc').value = seo.metaDescription || '';
    document.getElementById('seoFavicon').value = seo.faviconUrl || '';
    document.getElementById('seoOgImage').value = seo.ogImage || '';
}

function populateFooter(footer) {
    if (!footer) return;
    document.getElementById('footerText').value = footer.text || '';
    document.getElementById('footerPowered').checked = footer.showPowered !== false;
}

function populateAll(cfg) {
    state.config = cfg;
    populateGeneral(cfg);
    populateTheme(cfg.theme);
    populateHero(cfg.hero);
    populateSections(cfg.sections);
    populateAccess(cfg.access);
    populateSeo(cfg.seo);
    populateFooter(cfg.footer);
    renderShowcaseItems(cfg.showcaseItems || []);
    renderStaffCards(cfg.staffCards || []);
}

/* ═══════════════════════════════════════════════════════
   Theme presets
   ═══════════════════════════════════════════════════════ */

function buildPresetGrid(presets) {
    const grid = document.getElementById('presetGrid');
    if (!grid) return;
    grid.innerHTML = Object.entries(presets).map(([name, colors]) => `
        <div class="sc-preset-card" data-preset="${name}">
            <div class="sc-preset-card__swatch">
                <span style="background:${colors.bgPrimary}"></span>
                <span style="background:${colors.accent}"></span>
                <span style="background:${colors.textPrimary}"></span>
                <span style="background:${colors.success}"></span>
            </div>
            <span class="sc-preset-card__name">${escapeHtml(name)}</span>
        </div>
    `).join('');

    grid.addEventListener('click', (e) => {
        const card = e.target.closest('.sc-preset-card');
        if (!card) return;
        const preset = card.dataset.preset;
        $$('.sc-preset-card').forEach(c => c.classList.toggle('active', c === card));
        if (presets[preset]) {
            const theme = { ...presets[preset], preset };
            populateTheme(theme);
        }
    });
}

/* ── Sync color picker ↔ text input ──────────────────── */
$$('.sc-color-wrap').forEach(wrap => {
    const clr = wrap.querySelector('input[type="color"]');
    const txt = wrap.querySelector('input[type="text"]');
    if (!clr || !txt) return;
    clr.addEventListener('input', () => { txt.value = clr.value; });
    txt.addEventListener('input', () => {
        if (/^#[0-9a-fA-F]{6}$/.test(txt.value)) clr.value = txt.value;
    });
});

/* ═══════════════════════════════════════════════════════
   Hero preview (live)
   ═══════════════════════════════════════════════════════ */

function updateHeroPreview() {
    const preview = document.getElementById('heroPreview');
    const overlay = document.getElementById('heroPreviewOverlay');
    const title = document.getElementById('heroPreviewTitle');
    const subtitle = document.getElementById('heroPreviewSubtitle');
    const cta = document.getElementById('heroPreviewCta');

    const bgUrl = document.getElementById('heroBgUrl')?.value;
    const overlayPct = document.getElementById('heroOverlay')?.value ?? 60;

    if (bgUrl) {
        preview.style.backgroundImage = `url(${bgUrl})`;
    } else {
        preview.style.backgroundImage = '';
    }
    overlay.style.background = `rgba(0,0,0,${overlayPct / 100})`;
    title.textContent = document.getElementById('heroTitle')?.value || 'Welcome';
    subtitle.textContent = document.getElementById('heroSubtitle')?.value || 'Subtitle';
    cta.textContent = document.getElementById('heroCtaLabel')?.value || 'Join';
}

['heroTitle', 'heroSubtitle', 'heroBgUrl', 'heroCtaLabel'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateHeroPreview);
});
document.getElementById('heroOverlay')?.addEventListener('input', (e) => {
    document.getElementById('heroOverlayValue').textContent = e.target.value;
    updateHeroPreview();
});

/* ═══════════════════════════════════════════════════════
   Access control visibility
   ═══════════════════════════════════════════════════════ */

function updateAccessVisibility(mode) {
    document.getElementById('accessRolesWrap').style.display = mode === 'roles' ? '' : 'none';
    document.getElementById('accessUsersWrap').style.display = mode === 'private' ? '' : 'none';
}

$$('input[name="accessMode"]').forEach(radio => {
    radio.addEventListener('change', () => updateAccessVisibility(radio.value));
});

function renderAccessRoles(selectedIds) {
    const list = document.getElementById('accessRolesList');
    const select = document.getElementById('accessRolesSelect');
    if (!list || !select) return;

    list.innerHTML = selectedIds.map(id => {
        const role = state.roles.find(r => r.id === id);
        return `<span class="sc-tag" data-role-id="${id}">${escapeHtml(role?.name || id)} <span class="sc-tag__remove" data-remove="${id}">×</span></span>`;
    }).join('');

    select.innerHTML = '<option value="">+ Add role...</option>' + state.roles
        .filter(r => !selectedIds.includes(r.id))
        .map(r => `<option value="${r.id}">${escapeHtml(r.name)}</option>`)
        .join('');

    // Remove handler
    list.querySelectorAll('.sc-tag__remove').forEach(btn => {
        btn.addEventListener('click', () => {
            const rid = btn.dataset.remove;
            const updated = selectedIds.filter(x => x !== rid);
            renderAccessRoles(updated);
        });
    });

    select.onchange = () => {
        if (!select.value) return;
        const updated = [...selectedIds, select.value];
        renderAccessRoles(updated);
        select.value = '';
    };
}

function getSelectedAccessRoles() {
    return [...document.querySelectorAll('#accessRolesList .sc-tag')].map(t => t.dataset.roleId).filter(Boolean);
}

/* ═══════════════════════════════════════════════════════
   Showcase items
   ═══════════════════════════════════════════════════════ */

let showcaseItems = [];

function renderShowcaseItems(items) {
    showcaseItems = [...items];
    const list = document.getElementById('showcaseItemsList');
    if (!list) return;

    if (!items.length) {
        list.innerHTML = '<div class="empty-state" style="padding:1rem;">No showcase items yet.</div>';
        return;
    }

    list.innerHTML = items.map((item, i) => `
        <div class="sc-item-card" data-idx="${i}">
            <img class="sc-item-card__thumb" src="${escapeHtml(item.imageUrl) || 'https://cdn.discordapp.com/embed/avatars/4.png'}" alt="">
            <div class="sc-item-card__info">
                <input type="text" data-field="title" value="${escapeHtml(item.title)}" placeholder="Title" maxlength="80">
                <input type="text" data-field="description" value="${escapeHtml(item.description)}" placeholder="Description" maxlength="300">
                <input type="url" data-field="imageUrl" value="${escapeHtml(item.imageUrl)}" placeholder="Image URL">
                <input type="url" data-field="linkUrl" value="${escapeHtml(item.linkUrl)}" placeholder="Link URL (optional)">
            </div>
            <div class="sc-item-card__actions">
                <button class="sc-btn sc-btn--small sc-btn--ghost" data-move="up" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button class="sc-btn sc-btn--small sc-btn--ghost" data-move="down" ${i === items.length - 1 ? 'disabled' : ''}>↓</button>
                <button class="sc-btn sc-btn--small sc-btn--danger" data-remove="${i}">✕</button>
            </div>
        </div>
    `).join('');

    list.querySelectorAll('.sc-item-card input').forEach(inp => {
        inp.addEventListener('input', () => {
            const idx = Number(inp.closest('.sc-item-card').dataset.idx);
            showcaseItems[idx][inp.dataset.field] = inp.value;
            if (inp.dataset.field === 'imageUrl') {
                inp.closest('.sc-item-card').querySelector('.sc-item-card__thumb').src = inp.value || 'https://cdn.discordapp.com/embed/avatars/4.png';
            }
        });
    });

    list.querySelectorAll('[data-remove]').forEach(btn => {
        btn.addEventListener('click', () => {
            showcaseItems.splice(Number(btn.dataset.remove), 1);
            renderShowcaseItems(showcaseItems);
        });
    });

    list.querySelectorAll('[data-move]').forEach(btn => {
        btn.addEventListener('click', () => {
            const card = btn.closest('.sc-item-card');
            const idx = Number(card.dataset.idx);
            const dir = btn.dataset.move === 'up' ? -1 : 1;
            const swap = idx + dir;
            if (swap < 0 || swap >= showcaseItems.length) return;
            [showcaseItems[idx], showcaseItems[swap]] = [showcaseItems[swap], showcaseItems[idx]];
            renderShowcaseItems(showcaseItems);
        });
    });
}

document.getElementById('btnAddShowcaseItem')?.addEventListener('click', () => {
    showcaseItems.push({ title: '', description: '', imageUrl: '', linkUrl: '', order: showcaseItems.length, active: true });
    renderShowcaseItems(showcaseItems);
});

/* ═══════════════════════════════════════════════════════
   Staff cards
   ═══════════════════════════════════════════════════════ */

let staffCards = [];

function renderStaffCards(cards) {
    staffCards = [...cards];
    const list = document.getElementById('staffCardsList');
    if (!list) return;

    if (!cards.length) {
        list.innerHTML = '<div class="empty-state" style="padding:1rem;">No staff cards yet.</div>';
        return;
    }

    list.innerHTML = cards.map((card, i) => `
        <div class="sc-item-card" data-idx="${i}">
            <div style="width:48px;height:48px;border-radius:50%;background:var(--bg-dark);display:grid;place-items:center;font-size:1.2rem;">👤</div>
            <div class="sc-item-card__info">
                <input type="text" data-field="discordId" value="${escapeHtml(card.discordId)}" placeholder="Discord User ID">
                <input type="text" data-field="label" value="${escapeHtml(card.label)}" placeholder="Display Name" maxlength="60">
                <input type="text" data-field="roleTag" value="${escapeHtml(card.roleTag)}" placeholder="Role Tag (e.g. Admin)" maxlength="40">
            </div>
            <div class="sc-item-card__actions">
                <button class="sc-btn sc-btn--small sc-btn--ghost" data-move="up" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button class="sc-btn sc-btn--small sc-btn--ghost" data-move="down" ${i === cards.length - 1 ? 'disabled' : ''}>↓</button>
                <button class="sc-btn sc-btn--small sc-btn--danger" data-remove="${i}">✕</button>
            </div>
        </div>
    `).join('');

    list.querySelectorAll('.sc-item-card input').forEach(inp => {
        inp.addEventListener('input', () => {
            const idx = Number(inp.closest('.sc-item-card').dataset.idx);
            staffCards[idx][inp.dataset.field] = inp.value;
        });
    });

    list.querySelectorAll('[data-remove]').forEach(btn => {
        btn.addEventListener('click', () => {
            staffCards.splice(Number(btn.dataset.remove), 1);
            renderStaffCards(staffCards);
        });
    });

    list.querySelectorAll('[data-move]').forEach(btn => {
        btn.addEventListener('click', () => {
            const card = btn.closest('.sc-item-card');
            const idx = Number(card.dataset.idx);
            const dir = btn.dataset.move === 'up' ? -1 : 1;
            const swap = idx + dir;
            if (swap < 0 || swap >= staffCards.length) return;
            [staffCards[idx], staffCards[swap]] = [staffCards[swap], staffCards[idx]];
            renderStaffCards(staffCards);
        });
    });
}

document.getElementById('btnAddStaffCard')?.addEventListener('click', () => {
    staffCards.push({ discordId: '', label: '', roleTag: '', order: staffCards.length, active: true });
    renderStaffCards(staffCards);
});

/* ═══════════════════════════════════════════════════════
   Save handlers
   ═══════════════════════════════════════════════════════ */

const saveHandlers = {
    async general() {
        const body = {
            siteName: document.getElementById('cfgSiteName').value,
            logoUrl: document.getElementById('cfgLogoUrl').value,
            discordInvite: document.getElementById('cfgDiscordInvite').value,
            aboutText: document.getElementById('cfgAboutText').value,
            enabled: document.getElementById('cfgEnabled').checked
        };
        const { config } = await api(`/api/website/${state.guildId}/general`, { method: 'PUT', body: JSON.stringify(body), loader: 'Saving general...' });
        populateGeneral(config);
        state.config = config;
        toast('General settings saved');
    },

    async theme() {
        const body = {
            preset: $$('.sc-preset-card.active').map(c => c.dataset.preset)[0] || 'custom',
            bgPrimary: document.getElementById('txtBgPrimary').value,
            bgSecondary: document.getElementById('txtBgSecondary').value,
            bgCard: document.getElementById('txtBgCard').value,
            accent: document.getElementById('txtAccent').value,
            accentHover: document.getElementById('txtAccentHover').value,
            textPrimary: document.getElementById('txtTextPrimary').value,
            textSecondary: document.getElementById('txtTextSecondary').value,
            success: document.getElementById('txtSuccess').value,
            warning: document.getElementById('txtWarning').value,
            danger: document.getElementById('txtDanger').value,
            borderRadius: document.getElementById('cfgBorderRadius').value,
            fontFamily: document.getElementById('cfgFontFamily').value,
            customCSS: document.getElementById('cfgCustomCSS').value
        };
        const { config } = await api(`/api/website/${state.guildId}/theme`, { method: 'PUT', body: JSON.stringify(body), loader: 'Saving theme...' });
        populateTheme(config.theme);
        state.config = config;
        toast('Theme saved');
    },

    async hero() {
        const body = {
            title: document.getElementById('heroTitle').value,
            subtitle: document.getElementById('heroSubtitle').value,
            backgroundUrl: document.getElementById('heroBgUrl').value,
            backgroundOverlay: Number(document.getElementById('heroOverlay').value),
            ctaLabel: document.getElementById('heroCtaLabel').value,
            ctaUrl: document.getElementById('heroCtaUrl').value,
            showMemberCount: document.getElementById('heroShowMembers').checked,
            showOnlineCount: document.getElementById('heroShowOnline').checked
        };
        const { config } = await api(`/api/website/${state.guildId}/hero`, { method: 'PUT', body: JSON.stringify(body), loader: 'Saving hero...' });
        state.config = config;
        toast('Hero banner saved');
    },

    async sections() {
        const body = {
            showHero: document.getElementById('secShowHero').checked,
            showAbout: document.getElementById('secShowAbout').checked,
            showStaff: document.getElementById('secShowStaff').checked,
            showShowcase: document.getElementById('secShowShowcase').checked,
            showStats: document.getElementById('secShowStats').checked,
            showFooter: document.getElementById('secShowFooter').checked,
            showApplyForm: document.getElementById('secShowApplyForm').checked
        };
        const { config } = await api(`/api/website/${state.guildId}/sections`, { method: 'PUT', body: JSON.stringify(body), loader: 'Saving sections...' });
        state.config = config;
        toast('Sections saved');
    },

    async access() {
        const mode = document.querySelector('input[name="accessMode"]:checked')?.value || 'public';
        const body = {
            mode,
            allowedRoles: getSelectedAccessRoles(),
            allowedUsers: document.getElementById('accessUsers').value.split('\n').map(s => s.trim()).filter(Boolean),
            requireAuth: document.getElementById('accessRequireAuth').checked
        };
        const { config } = await api(`/api/website/${state.guildId}/access`, { method: 'PUT', body: JSON.stringify(body), loader: 'Saving access...' });
        state.config = config;
        toast('Access control saved');
    },

    async showcase() {
        const items = showcaseItems.map((item, i) => ({ ...item, order: i }));
        const { config } = await api(`/api/website/${state.guildId}/showcase-items`, { method: 'PUT', body: JSON.stringify({ items }), loader: 'Saving gallery...' });
        renderShowcaseItems(config.showcaseItems || []);
        state.config = config;
        toast('Showcase gallery saved');
    },

    async staff() {
        const cards = staffCards.map((card, i) => ({ ...card, order: i }));
        const { config } = await api(`/api/website/${state.guildId}/staff-cards`, { method: 'PUT', body: JSON.stringify({ cards }), loader: 'Saving staff...' });
        renderStaffCards(config.staffCards || []);
        state.config = config;
        toast('Staff cards saved');
    },

    async seo() {
        const body = {
            pageTitle: document.getElementById('seoTitle').value,
            metaDescription: document.getElementById('seoDesc').value,
            faviconUrl: document.getElementById('seoFavicon').value,
            ogImage: document.getElementById('seoOgImage').value
        };
        const { config } = await api(`/api/website/${state.guildId}/seo`, { method: 'PUT', body: JSON.stringify(body), loader: 'Saving SEO...' });
        state.config = config;
        toast('SEO settings saved');
    },

    async footer() {
        const body = {
            text: document.getElementById('footerText').value,
            showPowered: document.getElementById('footerPowered').checked
        };
        const { config } = await api(`/api/website/${state.guildId}/footer`, { method: 'PUT', body: JSON.stringify(body), loader: 'Saving footer...' });
        state.config = config;
        toast('Footer saved');
    }
};

$$('[data-save]').forEach(btn => {
    btn.addEventListener('click', async () => {
        const handler = saveHandlers[btn.dataset.save];
        if (handler) await handler().catch(() => {});
    });
});

/* ── Publish / Unpublish ─────────────────────────────── */
document.getElementById('btnPublish')?.addEventListener('click', async () => {
    const { config } = await api(`/api/website/${state.guildId}/publish`, { method: 'POST', loader: 'Publishing...' });
    populateGeneral(config);
    state.config = config;
    toast('Website published! 🎉');
});

document.getElementById('btnUnpublish')?.addEventListener('click', async () => {
    const { config } = await api(`/api/website/${state.guildId}/unpublish`, { method: 'POST', loader: 'Unpublishing...' });
    populateGeneral(config);
    state.config = config;
    toast('Website unpublished');
});

/* ── Copy URL ────────────────────────────────────────── */
document.getElementById('btnCopyUrl')?.addEventListener('click', () => {
    const url = document.getElementById('publicUrl')?.textContent;
    if (url && url !== '—') {
        navigator.clipboard.writeText(url).then(() => toast('URL copied!')).catch(() => {});
    }
});

/* ── Preview iframe ──────────────────────────────────── */
function refreshPreview() {
    const frame = document.getElementById('previewFrame');
    if (!frame) return;
    frame.src = `/site/${state.guildId}?_preview=1&_t=${Date.now()}`;
}

/* ═══════════════════════════════════════════════════════
   Init
   ═══════════════════════════════════════════════════════ */

(async () => {
    const { user } = await bootstrapGlobal({ route: 'website', requireAuth: true });
    state.user = user;

    // Extract guildId from URL
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const guildIdx = pathParts.indexOf('website');
    state.guildId = pathParts[guildIdx + 1] || new URLSearchParams(window.location.search).get('guildId');

    if (!state.guildId) {
        toast('No guild selected. Redirecting...', 'error');
        setTimeout(() => window.location.href = '/dashboard', 1500);
        return;
    }

    // Load presets, config, and roles in parallel
    const [presetsRes, configRes, rolesRes] = await Promise.all([
        api('/api/website/presets', { skipLoader: true }).catch(() => ({ presets: {} })),
        api(`/api/website/${state.guildId}/config`, { loader: 'Loading website config...' }),
        api(`/api/website/${state.guildId}/roles`, { skipLoader: true }).catch(() => ({ roles: [] }))
    ]);

    state.presets = presetsRes?.presets || {};
    state.roles = rolesRes?.roles || [];

    buildPresetGrid(state.presets);
    populateAll(configRes?.config || {});

    // Populate guild header
    const guildIcon = document.getElementById('scGuildIcon');
    const guildName = document.getElementById('scGuildName');
    if (configRes?.config?.siteName) {
        guildName.textContent = configRes.config.siteName;
    } else {
        guildName.textContent = state.guildId;
    }

    // Populate roles dropdown
    const rolesSelect = document.getElementById('accessRolesSelect');
    if (rolesSelect && state.roles.length) {
        rolesSelect.innerHTML = '<option value="">+ Add role...</option>' +
            state.roles.map(r => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join('');
    }
})();
