/**
 * Showcase Customize App (guild-scoped)
 * Handles site name, description, colors, images, staff categories
 */

let customizeData = {};
let hasUnsavedChanges = false;
const MAX_CATEGORIES = 5;

// ── Init ──
document.addEventListener('DOMContentLoaded', async () => {
    const hasAccess = await checkAccess();
    if (!hasAccess) return;
    await loadCustomization();
    initEvents();
    hideLoader();
});

async function checkAccess() {
    try {
        const me = await scFetchJSON('/me');
        if (!me.authenticated) { window.location.href = '/auth/discord'; return false; }
        if (!me.isAdmin && !me.isGuildOwner && !me.isSuperAdmin) {
            document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#ff6b6b;font-size:1.2rem;font-family:Inter,sans-serif;">You need admin access to customize the showcase.</div>';
            return false;
        }
        return true;
    } catch (err) {
        console.error('Access check failed:', err);
        return false;
    }
}

async function loadCustomization() {
    try {
        customizeData = await scFetchJSON('/customize');
        populateForm();
        updatePreview();
    } catch (err) {
        console.error('Failed to load customization:', err);
        showToast('Failed to load settings', 'error');
    }
}

function populateForm() {
    const d = customizeData;
    document.getElementById('siteName').value = d.siteName || 'Showcase';
    document.getElementById('siteDescription').value = d.siteDescription || '';
    document.getElementById('primaryColor').value = d.primaryColor || '#a78bfa';
    document.getElementById('primaryColorText').value = d.primaryColor || '#a78bfa';
    document.getElementById('secondaryColor').value = d.secondaryColor || '#7c3aed';
    document.getElementById('secondaryColorText').value = d.secondaryColor || '#7c3aed';
    document.getElementById('accentColor').value = d.accentColor || '#6d28d9';
    document.getElementById('accentColorText').value = d.accentColor || '#6d28d9';
    document.getElementById('bannerImage').value = d.bannerImage || '';
    document.getElementById('logoImage').value = d.logoImage || '';
    renderCategories(d.staffCategories || []);

    // Title Sequence
    const titleSeq = d.titleSequence || [];
    for (let i = 0; i < 3; i++) {
        const el = document.getElementById(`titleSeq${i}`);
        if (el) el.value = titleSeq[i] || '';
    }

    // Hero Texts
    const heroTexts = d.heroTexts || [];
    for (let i = 0; i < 3; i++) {
        const el = document.getElementById(`heroText${i}`);
        if (el) el.value = heroTexts[i] || '';
    }

    // Access Control
    const mode = d.accessMode || 'all';
    const radio = document.querySelector(`input[name="accessMode"][value="${mode}"]`);
    if (radio) radio.checked = true;
    document.getElementById('accessRoleId').value = d.accessRoleId || '';
    toggleAccessRoleGroup(mode);
}

// ── Events ──
function initEvents() {
    // Color sync
    ['primary', 'secondary', 'accent'].forEach(name => {
        const picker = document.getElementById(`${name}Color`);
        const text = document.getElementById(`${name}ColorText`);
        picker.addEventListener('input', () => { text.value = picker.value; markChanged(); updatePreview(); });
        text.addEventListener('input', () => {
            if (/^#[0-9a-fA-F]{6}$/.test(text.value)) { picker.value = text.value; markChanged(); updatePreview(); }
        });
        text.addEventListener('blur', () => {
            if (!/^#[0-9a-fA-F]{6}$/.test(text.value)) text.value = picker.value;
        });
    });

    // Text inputs
    document.getElementById('siteName').addEventListener('input', () => { markChanged(); updatePreview(); });
    document.getElementById('siteDescription').addEventListener('input', () => { markChanged(); });
    document.getElementById('bannerImage').addEventListener('input', () => { markChanged(); updatePreview(); });
    document.getElementById('logoImage').addEventListener('input', () => { markChanged(); updatePreview(); });

    // Image upload buttons
    document.getElementById('uploadBannerBtn').addEventListener('click', () => triggerUpload('banner'));
    document.getElementById('uploadLogoBtn').addEventListener('click', () => triggerUpload('logo'));

    // Title sequence inputs
    for (let i = 0; i < 3; i++) {
        const el = document.getElementById(`titleSeq${i}`);
        if (el) el.addEventListener('input', () => markChanged());
    }

    // Hero text inputs
    for (let i = 0; i < 3; i++) {
        const el = document.getElementById(`heroText${i}`);
        if (el) el.addEventListener('input', () => markChanged());
    }

    // Access mode radios
    document.querySelectorAll('input[name="accessMode"]').forEach(radio => {
        radio.addEventListener('change', () => {
            markChanged();
            toggleAccessRoleGroup(radio.value);
        });
    });

    // Access role id
    document.getElementById('accessRoleId').addEventListener('input', () => markChanged());

    // Save
    document.getElementById('saveBtn').addEventListener('click', saveCustomization);
    document.getElementById('saveFloatBtn').addEventListener('click', saveCustomization);

    // Reset
    document.getElementById('resetBtn').addEventListener('click', () => {
        populateForm();
        updatePreview();
        hasUnsavedChanges = false;
        toggleSaveBar(false);
        showToast('Changes discarded', 'info');
    });

    // Add category
    document.getElementById('addCategoryBtn').addEventListener('click', addCategory);

    // Back
    document.getElementById('backBtn').addEventListener('click', () => {
        if (hasUnsavedChanges && !confirm('You have unsaved changes. Leave anyway?')) return;
        scNavigate('admin');
    });

    // Warn on leave
    window.addEventListener('beforeunload', (e) => {
        if (hasUnsavedChanges) { e.preventDefault(); e.returnValue = ''; }
    });
}

function markChanged() {
    hasUnsavedChanges = true;
    toggleSaveBar(true);
}

function toggleSaveBar(show) {
    const bar = document.getElementById('saveBar');
    if (show) bar.classList.add('visible'); else bar.classList.remove('visible');
}

function toggleAccessRoleGroup(mode) {
    const group = document.getElementById('accessRoleGroup');
    if (group) group.style.display = mode === 'role' ? '' : 'none';
}

// ── Image Upload (imgbb) ──
const IMGBB_KEY = '52b007523f9da40d532e57a3a52b84be'; 

function triggerUpload(type) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/gif,image/webp';
    input.onchange = async () => {
        const file = input.files[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) return showToast('Image must be under 10MB', 'error');

        const targetInput = document.getElementById(type === 'banner' ? 'bannerImage' : 'logoImage');
        const btn = document.getElementById(type === 'banner' ? 'uploadBannerBtn' : 'uploadLogoBtn');
        const origText = btn.textContent;
        btn.textContent = 'Uploading...';
        btn.disabled = true;

        try {
            const fd = new FormData();
            fd.append('image', file);
            const resp = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_KEY}`, { method: 'POST', body: fd });
            const data = await resp.json();
            if (data.success) {
                targetInput.value = data.data.url;
                markChanged();
                updatePreview();
                showToast('Image uploaded!', 'success');
            } else {
                showToast('Upload failed', 'error');
            }
        } catch (err) {
            showToast('Upload error', 'error');
        } finally {
            btn.textContent = origText;
            btn.disabled = false;
        }
    };
    input.click();
}

// ── Staff Categories ──
function renderCategories(categories) {
    const container = document.getElementById('categoriesList');
    const addBtn = document.getElementById('addCategoryBtn');
    container.innerHTML = '';

    categories.forEach((cat, index) => {
        const el = document.createElement('div');
        el.className = 'category-item';
        el.setAttribute('draggable', 'true');
        el.dataset.index = index;
        el.innerHTML = `
            <div class="category-drag" title="Drag to reorder">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg>
            </div>
            <div class="category-fields">
                <input type="text" class="category-key" value="${escapeAttr(cat.key)}" placeholder="key_name" maxlength="30" data-idx="${index}">
                <input type="text" class="category-label" value="${escapeAttr(cat.label)}" placeholder="Display Label" maxlength="40" data-idx="${index}">
            </div>
            <button type="button" class="category-remove" title="Remove" data-idx="${index}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        `;
        container.appendChild(el);

        // Events
        el.querySelector('.category-key').addEventListener('input', () => markChanged());
        el.querySelector('.category-label').addEventListener('input', () => markChanged());
        el.querySelector('.category-remove').addEventListener('click', () => removeCategory(index));

        // Drag events
        el.addEventListener('dragstart', handleDragStart);
        el.addEventListener('dragover', handleDragOver);
        el.addEventListener('drop', handleDrop);
        el.addEventListener('dragend', handleDragEnd);
    });

    addBtn.style.display = categories.length >= MAX_CATEGORIES ? 'none' : '';
    document.getElementById('catCount').textContent = `${categories.length} / ${MAX_CATEGORIES}`;
}

function getCategories() {
    const items = document.querySelectorAll('.category-item');
    return Array.from(items).map(el => ({
        key: el.querySelector('.category-key').value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'),
        label: el.querySelector('.category-label').value.trim()
    })).filter(c => c.key && c.label);
}

function addCategory() {
    const current = getCategories();
    if (current.length >= MAX_CATEGORIES) return showToast(`Maximum ${MAX_CATEGORIES} categories`, 'error');
    current.push({ key: '', label: '' });
    renderCategories(current);
    markChanged();
    // Focus the new key input
    const inputs = document.querySelectorAll('.category-key');
    inputs[inputs.length - 1]?.focus();
}

function removeCategory(index) {
    const current = getCategories();
    // Re-read to include empty ones for correct index
    const items = document.querySelectorAll('.category-item');
    const raw = Array.from(items).map(el => ({
        key: el.querySelector('.category-key').value,
        label: el.querySelector('.category-label').value
    }));
    raw.splice(index, 1);
    renderCategories(raw);
    markChanged();
}

// Drag & Drop
let dragIdx = null;
function handleDragStart(e) {
    dragIdx = parseInt(this.dataset.index);
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
}
function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');
}
function handleDrop(e) {
    e.preventDefault();
    this.classList.remove('drag-over');
    const dropIdx = parseInt(this.dataset.index);
    if (dragIdx === null || dragIdx === dropIdx) return;
    const items = document.querySelectorAll('.category-item');
    const raw = Array.from(items).map(el => ({
        key: el.querySelector('.category-key').value,
        label: el.querySelector('.category-label').value
    }));
    const [moved] = raw.splice(dragIdx, 1);
    raw.splice(dropIdx, 0, moved);
    renderCategories(raw);
    markChanged();
}
function handleDragEnd() {
    document.querySelectorAll('.category-item').forEach(el => {
        el.classList.remove('dragging', 'drag-over');
    });
}

// ── Preview ──
function updatePreview() {
    const name = document.getElementById('siteName').value || 'Showcase';
    const primary = document.getElementById('primaryColor').value;
    const secondary = document.getElementById('secondaryColor').value;
    const accent = document.getElementById('accentColor').value;
    const banner = document.getElementById('bannerImage').value;
    const logo = document.getElementById('logoImage').value;

    // Preview card
    const previewEl = document.getElementById('livePreview');
    previewEl.style.setProperty('--prev-primary', primary);
    previewEl.style.setProperty('--prev-secondary', secondary);
    previewEl.style.setProperty('--prev-accent', accent);

    document.getElementById('prevName').textContent = name;
    const bannerEl = document.getElementById('prevBanner');
    if (banner) {
        bannerEl.style.backgroundImage = `url(${banner})`;
        bannerEl.classList.add('has-image');
    } else {
        bannerEl.style.backgroundImage = '';
        bannerEl.classList.remove('has-image');
    }
    const logoEl = document.getElementById('prevLogo');
    logoEl.src = logo || '/showcase/assets/logo.png';

    // Color swatches in preview
    document.getElementById('prevSwatch1').style.background = primary;
    document.getElementById('prevSwatch2').style.background = secondary;
    document.getElementById('prevSwatch3').style.background = accent;
}

// ── Save ──
async function saveCustomization() {
    // Collect title sequence (filter empties)
    const titleSequence = [];
    for (let i = 0; i < 3; i++) {
        const v = (document.getElementById(`titleSeq${i}`)?.value || '').trim();
        if (v) titleSequence.push(v);
    }

    // Collect hero texts (filter empties)
    const heroTexts = [];
    for (let i = 0; i < 3; i++) {
        const v = (document.getElementById(`heroText${i}`)?.value || '').trim();
        if (v) heroTexts.push(v);
    }

    // Access mode
    const accessMode = document.querySelector('input[name="accessMode"]:checked')?.value || 'all';
    const accessRoleId = document.getElementById('accessRoleId')?.value.trim() || '';

    if (heroTexts.length === 0) return showToast('At least 1 hero text is required', 'error');
    if (accessMode === 'role' && !accessRoleId) return showToast('Role ID is required for role-based access', 'error');

    const payload = {
        siteName: document.getElementById('siteName').value.trim(),
        siteDescription: document.getElementById('siteDescription').value.trim(),
        primaryColor: document.getElementById('primaryColor').value,
        secondaryColor: document.getElementById('secondaryColor').value,
        accentColor: document.getElementById('accentColor').value,
        bannerImage: document.getElementById('bannerImage').value.trim(),
        logoImage: document.getElementById('logoImage').value.trim(),
        staffCategories: getCategories(),
        titleSequence,
        heroTexts,
        accessMode,
        accessRoleId
    };

    if (!payload.siteName) return showToast('Site name is required', 'error');

    const saveBtn = document.getElementById('saveBtn');
    const saveFloat = document.getElementById('saveFloatBtn');
    saveBtn.disabled = true;
    saveFloat.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
        const res = await scFetch('/customize', {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success) {
            showToast('Customization saved!', 'success');
            hasUnsavedChanges = false;
            toggleSaveBar(false);
            customizeData = { ...customizeData, ...payload };
        } else {
            showToast(data.error || 'Save failed', 'error');
        }
    } catch (err) {
        showToast('Save failed', 'error');
    } finally {
        saveBtn.disabled = false;
        saveFloat.disabled = false;
        saveBtn.textContent = 'Save Changes';
    }
}

// ── Utilities ──
function hideLoader() {
    const loader = document.getElementById('loader');
    if (loader) loader.style.display = 'none';
}

function escapeAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = {
        success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };
    toast.innerHTML = `${icons[type] || icons.info}<span>${message}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}
