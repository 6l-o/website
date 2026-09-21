import { bootstrapGlobal, fetchJSON, buildGuildIconUrl, setupMobileSidebar } from './global.js';

const params = new URLSearchParams(window.location.search);
let guildId = params.get('guildId');

if (!guildId) {
    const pathMatch = window.location.pathname.match(/\/dashboard\/guild\/(.+)$/);
    if (pathMatch && pathMatch[1]) {
        guildId = decodeURIComponent(pathMatch[1]);
    }
}

if (guildId && params.has('guildId')) {
    const basePath = window.location.pathname.replace(/\/+$/, '');
    let cleanPath = basePath;

    if (basePath.endsWith('/guild')) {
        cleanPath = `${basePath}/${encodeURIComponent(guildId)}`;
    } else if (!basePath.includes('/dashboard/guild/')) {
        cleanPath = `/dashboard/guild/${encodeURIComponent(guildId)}`;
    }

    if (cleanPath !== window.location.pathname) {
        window.history.replaceState(null, '', cleanPath);
    }
}

const guildAvatar = document.getElementById('guildAvatar');
const guildName = document.getElementById('guildName');
const guildPrefix = document.getElementById('guildPrefix');
const guildBack = document.getElementById('guildBack');
const guildSwitcher = document.querySelector('[data-guild-switcher]');
const overviewStats = document.getElementById('overviewStats');
const prefixInput = document.getElementById('prefixInput');
const prefixSave = document.getElementById('prefixSave');
const prefixStatus = document.getElementById('prefixStatus');
const changeBar = document.querySelector('[data-change-bar]');
const changeCancel = document.querySelector('[data-change-cancel]');
const changeSave = document.querySelector('[data-change-save]');
const utilityCommandsContainer = document.getElementById('utilityCommands');
const moderationCommandsContainer = document.getElementById('moderationCommands');
const colorsPanel = document.getElementById('panel-colors');
const colorsChannelSelect = document.querySelector('[data-colors-channel]');
const colorsImageInput = document.querySelector('[data-colors-image]');
const colorsImageUpload = document.querySelector('[data-colors-upload]');
const colorsUploadTrigger = document.querySelector('[data-colors-upload-trigger]');
const colorsClearImageButton = document.querySelector('[data-colors-clear-image]');
const colorsShapeInputs = document.querySelectorAll('[data-colors-shape]');
const colorsPreviewStage = document.querySelector('[data-colors-preview-stage]');
const colorsPreviewImage = document.querySelector('[data-colors-preview-image]');
const colorsPreviewPlaceholder = document.querySelector('[data-colors-preview-placeholder]');
const colorsPreviewMarkers = document.querySelector('[data-colors-preview-markers]');
const colorsPreviewSize = document.querySelector('[data-colors-preview-size]');
const colorsTestColorButtons = document.querySelectorAll('[data-colors-test]');
const colorsCustomTestInput = document.querySelector('[data-colors-custom-test]');
const colorsToggleButton = document.querySelector('[data-colors-toggle]');
const colorsSaveButton = document.querySelector('[data-colors-save]');
const colorsStatusLabel = document.querySelector('[data-colors-status]');
const colorsFeedback = document.querySelector('[data-colors-feedback]');
const colorsDirtyLabel = document.querySelector('[data-colors-dirty-label]');
const logSettingsContainer = document.getElementById('logSettings');
const welcomeCanvasElement = document.getElementById('welcomeCanvas');
const welcomeChannelSelect = document.querySelector('[data-welcome-channel]');
const welcomeToggleButton = document.querySelector('[data-welcome-toggle]');
const welcomeStatusLabel = document.querySelector('[data-welcome-status]');
const welcomeFeedback = document.querySelector('[data-welcome-feedback]');
const welcomeTitleInput = document.querySelector('[data-welcome-title]');
const welcomeTitleColorInput = document.querySelector('[data-welcome-title-color]');
const welcomeUsernameColorInput = document.querySelector('[data-welcome-username-color]');
const welcomeMessageInput = document.querySelector('[data-welcome-message]');
const welcomeUploadInput = document.querySelector('[data-welcome-upload]');
const welcomeUploadTrigger = document.querySelector('[data-welcome-upload-trigger]');
const welcomeUploadName = document.querySelector('[data-welcome-upload-name]');
const welcomeProgressWrapper = document.querySelector('[data-welcome-progress]');
const welcomeProgressBar = document.querySelector('[data-welcome-progress-bar]');
const welcomeProgressText = document.querySelector('[data-welcome-progress-text]');
const welcomeResetButton = document.querySelector('[data-welcome-reset]');
const welcomePanel = document.getElementById('panel-welcome');
const welcomeModePicker = document.querySelector('[data-welcome-mode-picker]');
const welcomeImageEditor = document.querySelector('[data-welcome-image-editor]');
const welcomeEmbedEditor = document.querySelector('[data-welcome-embed-editor]');
const welcomeMessageCard = document.querySelector('.welcome-message-card');
const roleSettingsContainer = document.querySelector('[data-role-settings]');
const roleSettingsFeedback = document.querySelector('[data-role-feedback]');
const roleReasonsSection = document.querySelector('[data-role-reasons-section]');
const roleReasonsContainer = document.querySelector('[data-role-reasons]');
const roleReasonsFeedback = document.querySelector('[data-role-reasons-feedback]');
const protectionFeedback = document.querySelector('[data-protection-feedback]');
const protectionGrid = document.querySelector('[data-protection-grid]');
const newAccountsCard = document.querySelector('[data-new-accounts]');
const newAccountsFeedback = document.querySelector('[data-new-accounts-feedback]');
const ownerModeOptions = document.querySelectorAll('[data-owner-mode-option]');
const ownerModeInputs = document.querySelectorAll('[data-owner-mode]');
const ownerAllowsInput = document.querySelector('[data-owner-allows]');
const ownerAdminsInput = document.querySelector('[data-owner-admins]');
const ownerGuardToggle = document.querySelector('[data-owner-guard]');
const ownerGuardStatus = document.querySelector('[data-owner-guard-status]');
const ownerAllowsCount = document.querySelector('[data-owner-allows-count]');
const ownerAdminsCount = document.querySelector('[data-owner-admins-count]');
const ownerAccessFeedback = document.querySelector('[data-owner-feedback]');
const ownerSaveButton = document.querySelector('[data-owner-save]');
const ownerResetButton = document.querySelector('[data-owner-reset]');
const levelingStatusPill = document.querySelector('[data-leveling-status]');
const levelingToggleButton = document.querySelector('[data-leveling-toggle]');
const levelingTableWrapper = document.querySelector('[data-leveling-table]');
const levelingAddButton = document.querySelector('[data-leveling-add]');
const levelingCountLabel = document.querySelector('[data-leveling-count]');
const levelingFeedback = document.querySelector('[data-leveling-feedback]');
const embedPanel = document.getElementById('panel-embed-builder');
const embedListContainer = document.querySelector('[data-embed-list]');
const embedCountLabel = document.querySelector('[data-embed-count]');
const embedEditorContainer = document.querySelector('[data-embed-editor]');
const embedEditorPlaceholder = document.querySelector('[data-embed-editor-placeholder]');
const embedPreviewContainer = document.querySelector('[data-embed-preview]');
const embedPreviewAvatar = document.querySelector('[data-preview-avatar]');
const embedPreviewUsername = document.querySelector('[data-preview-username]');
const embedPreviewTimestamp = document.querySelector('[data-preview-timestamp]');
const embedPreviewContent = document.querySelector('[data-preview-content]');
const embedPreviewEmbed = document.querySelector('[data-preview-embed]');
const embedPreviewComponents = document.querySelector('[data-preview-components]');
const embedSendContainer = document.querySelector('[data-embed-send]');
const embedSendBuilderSelect = document.querySelector('[data-embed-send-builder]');
const embedSendChannelSelect = document.querySelector('[data-embed-send-channel]');
const embedSendButton = document.querySelector('[data-embed-action="send"]');
const embedSendFeedback = document.querySelector('[data-embed-send-feedback]');
const embedCreateButton = document.querySelector('[data-embed-action="create"]');
const mobileSidebarController = setupMobileSidebar({ sidebar: '#guildSidebar' });

const commandContainers = {
    utility: utilityCommandsContainer,
    moderation: moderationCommandsContainer
};

const EMPTY_STATE_MESSAGES = {
    utility: 'No utility commands found in this guild configuration.',
    moderation: 'No moderation commands found in this guild configuration.'
};

let commandEditorModal = null;

const COLORS_DEFAULT_STATE = {
    enabled: false,
    channel: null,
    image: null,
    shape: 'square'
};
let colorsState = { ...COLORS_DEFAULT_STATE };
let colorsBaseline = { ...COLORS_DEFAULT_STATE };
let colorsTestColor = '#8277ff';

function getAllCommandContainers() {
    return Object.values(commandContainers).filter(Boolean);
}

function getAllSelectorContainers() {
    const containers = getAllCommandContainers();
    if (roleSettingsContainer) {
        containers.push(roleSettingsContainer);
    }
    if (levelingTableWrapper) {
        containers.push(levelingTableWrapper);
    }
    if (featureModal) {
        containers.push(featureModal);
    }
    if (commandEditorModal) {
        containers.push(commandEditorModal);
    }
    return containers;
}

function getRoleSelectorContainers() {
    const containers = [];
    if (roleSettingsContainer) {
        containers.push(roleSettingsContainer);
    }
    if (levelingTableWrapper) {
        containers.push(levelingTableWrapper);
    }
    return containers;
}

function findRoleDropdown(roleKey) {
    if (!roleKey) return null;
    const safeKey = escapeCssSelector(String(roleKey));
    for (const container of getRoleSelectorContainers()) {
        const dropdown = container.querySelector(`.role-dropdown[data-role-selector="${safeKey}"]`);
        if (dropdown) return dropdown;
    }
    return null;
}

function findRoleTrigger(roleKey) {
    if (!roleKey) return null;
    const safeKey = escapeCssSelector(String(roleKey));
    for (const container of getRoleSelectorContainers()) {
        const trigger = container.querySelector(`[data-role-trigger="${safeKey}"]`);
        if (trigger) return trigger;
    }
    return null;
}

function getCommandContainer(category) {
    const normalized = (category || 'utility').toLowerCase();
    return commandContainers[normalized] || commandContainers.utility || getAllCommandContainers()[0] || null;
}

function findCommandCard(commandName) {
    return document.querySelector(`.command-card[data-command="${commandName}"]`);
}

function isElementInSelectorContainers(element) {
    if (!element) return false;
    return getAllSelectorContainers().some((container) => container.contains(element));
}

function removeCardFromOtherContainers(commandName, targetContainer) {
    if (!targetContainer) return;
    document.querySelectorAll(`.command-card[data-command="${commandName}"]`).forEach((card) => {
        const parentList = card.closest('.command-list');
        if (parentList && parentList !== targetContainer) {
            card.remove();
        }
    });
}

const panelButtons = Array.from(document.querySelectorAll('.guild-sidebar button[data-panel]'));
const panels = Array.from(document.querySelectorAll('.guild-panel'));

const closeSidebarForMobile = () => {
    mobileSidebarController.close?.({ restoreFocus: false });
};

const applicationFormsPanel = document.getElementById('panel-application-forms');
const applicationFormsLayout = document.querySelector('.application-forms-layout');
const applicationTabButtons = Array.from(document.querySelectorAll('[data-application-tab]'));
const applicationTabContents = Array.from(document.querySelectorAll('[data-application-tab-content]'));
const applicationFormsList = document.querySelector('[data-forms-list]');
const applicationPanelEditor = document.querySelector('[data-application-panel-editor]');
const applicationFormEditor = document.querySelector('[data-form-editor]');
const applicationSubmissionsList = document.querySelector('[data-submissions-list]');
const applicationSubmissionForm = document.querySelector('[data-submission-form]');
const applicationSubmissionStatus = document.querySelector('[data-submission-status]');
let applicationFormsState = [];
let applicationFormDraft = null;
let applicationPanelSelectedFormId = null;
let applicationPanelsState = [];
let applicationPanelDraft = null;
let applicationPanelEmojiPopover = null;
let applicationPanelEmojiOutsideHandler = null;
const applicationRolePickerOpen = new Set();

function setApplicationWorkspaceTab(tabName) {
    const tab = ['forms', 'panels', 'submissions'].includes(tabName) ? tabName : 'forms';
    applicationTabButtons.forEach((button) => { const active = button.dataset.applicationTab === tab; button.classList.toggle('is-active', active); button.setAttribute('aria-selected', active ? 'true' : 'false'); });
    if (applicationFormsLayout) applicationFormsLayout.hidden = tab !== 'forms';
    const submissions = document.querySelector('[data-submissions-panel]');
    if (submissions) submissions.hidden = tab !== 'submissions';
    applicationTabContents.forEach((content) => { content.hidden = content.dataset.applicationTabContent !== tab; });
}

function newApplicationPanel() {
    return { name: 'New application panel', channelId: '', style: 'button', placeholder: 'Select an application...', formIds: [], formEmojis: {}, formButtonStyles: {}, message: { enabled: true, content: 'Choose an application to get started.' }, embed: { enabled: true, title: 'Applications', description: 'Select an application below to begin.', color: '#5865f2', footerText: '' } };
}

const APPLICATION_PANEL_BUTTON_STYLES = [
    ['primary', 'Primary'],
    ['secondary', 'Secondary'],
    ['success', 'Success'],
    ['danger', 'Danger']
];

function formatDateTimeLocal(value) {
    const date = value ? new Date(value) : null;
    if (!date || !Number.isFinite(date.getTime())) return '';
    const pad = (number) => String(number).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function panelButtonStyleSelect(formId, style, disabled) {
    const selectedStyle = APPLICATION_PANEL_BUTTON_STYLES.some(([value]) => value === style) ? style : 'primary';
    const options = APPLICATION_PANEL_BUTTON_STYLES.map(([value, label]) => `<option value="${value}" ${value === selectedStyle ? 'selected' : ''}>${label}</option>`).join('');
    return `<span class="application-panel-button-style"><span>Button style</span><select data-panel-button-style="${escapeHtml(formId)}" ${disabled ? 'disabled' : ''}>${options}</select></span>`;
}

function panelEmojiTrigger(formId, emoji, disabled) {
    const image = emoji?.id && emoji?.name ? `<img src="https://cdn.discordapp.com/emojis/${escapeHtml(emoji.id)}.${emoji.animated ? 'gif' : 'png'}" alt=":${escapeHtml(emoji.name)}:" loading="lazy">` : '<span>🎫</span>';
    const title = emoji?.name ? `Change :${escapeHtml(emoji.name)}:` : 'Choose a server emoji';
    return `<button type="button" class="application-panel-emoji-trigger" data-panel-emoji-picker="${escapeHtml(formId)}" title="${title}" aria-label="${title}" ${disabled ? 'disabled' : ''}>${image}</button>`;
}

function closeApplicationPanelEmojiPicker() {
    applicationPanelEmojiPopover?.remove();
    applicationPanelEmojiPopover = null;
    if (applicationPanelEmojiOutsideHandler) document.removeEventListener('pointerdown', applicationPanelEmojiOutsideHandler, true);
    applicationPanelEmojiOutsideHandler = null;
}

function openApplicationPanelEmojiPicker(formId, trigger) {
    if (!applicationPanelDraft || !trigger) return;
    closeApplicationPanelEmojiPicker();
    const emojis = Array.isArray(guildResources.emojis) ? guildResources.emojis : [];
    const rect = trigger.getBoundingClientRect();
    const currentId = applicationPanelDraft.formEmojis?.[formId]?.id || '';
    const items = emojis.map((emoji) => {
        const name = String(emoji?.name || 'emoji');
        const id = String(emoji?.id || '');
        if (!id) return '';
        const url = emoji?.url || `https://cdn.discordapp.com/emojis/${id}.${emoji.animated ? 'gif' : 'png'}`;
        return `<button type="button" class="application-panel-emoji-option${id === currentId ? ' is-selected' : ''}" data-panel-emoji-select="${escapeHtml(id)}" data-emoji-name="${escapeHtml(name)}" data-emoji-animated="${emoji.animated ? '1' : '0'}" data-emoji-search="${escapeHtml(name.toLowerCase())}"><img src="${escapeHtml(url)}" alt=":${escapeHtml(name)}:" loading="lazy"><span>${escapeHtml(name)}</span></button>`;
    }).join('');
    applicationPanelEmojiPopover = document.createElement('div');
    applicationPanelEmojiPopover.className = 'application-panel-emoji-popover';
    applicationPanelEmojiPopover.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - 336))}px`;
    applicationPanelEmojiPopover.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 330)}px`;
    applicationPanelEmojiPopover.innerHTML = `<div class="application-panel-emoji-popover__header"><b>Choose server emoji</b><button type="button" data-panel-emoji-clear>Clear</button></div><label class="application-panel-emoji-search"><span>⌕</span><input type="search" placeholder="Search emoji" data-panel-emoji-search></label><div class="application-panel-emoji-options" data-panel-emoji-options>${items || '<p>No server emojis are available.</p>'}</div>`;
    document.body.appendChild(applicationPanelEmojiPopover);
    applicationPanelEmojiPopover.addEventListener('input', (event) => {
        if (!event.target.matches('[data-panel-emoji-search]')) return;
        const query = event.target.value.trim().toLowerCase();
        applicationPanelEmojiPopover.querySelectorAll('[data-panel-emoji-select]').forEach((item) => { item.hidden = Boolean(query) && !item.dataset.emojiSearch.includes(query); });
    });
    applicationPanelEmojiPopover.addEventListener('click', (event) => {
        const choice = event.target.closest('[data-panel-emoji-select]');
        if (choice) {
            applicationPanelDraft.formEmojis ||= {};
            applicationPanelDraft.formEmojis[formId] = { id: choice.dataset.panelEmojiSelect, name: choice.dataset.emojiName, animated: choice.dataset.emojiAnimated === '1' };
            closeApplicationPanelEmojiPicker();
            renderApplicationPanelEditor();
            return;
        }
        if (event.target.closest('[data-panel-emoji-clear]')) {
            if (applicationPanelDraft.formEmojis) delete applicationPanelDraft.formEmojis[formId];
            closeApplicationPanelEmojiPicker();
            renderApplicationPanelEditor();
        }
    });
    applicationPanelEmojiOutsideHandler = (event) => { if (!applicationPanelEmojiPopover?.contains(event.target) && event.target !== trigger) closeApplicationPanelEmojiPicker(); };
    setTimeout(() => document.addEventListener('pointerdown', applicationPanelEmojiOutsideHandler, true), 0);
}

function renderApplicationPanels() {
    const container = document.querySelector('[data-application-panels-list]');
    if (!container) return;
    container.innerHTML = applicationPanelsState.length ? applicationPanelsState.map((panel) => `<article class="application-panel-card${applicationPanelDraft?.id === panel.id ? ' is-selected' : ''}"><div class="application-panel-card__preview"><span class="application-panel-card__dot"></span><div><b>${escapeHtml(panel.name || 'Untitled panel')}</b><small>${panel.channelId ? 'Channel configured' : 'Choose a channel'}</small></div><span class="application-panel-card__status ${panel.lastMessage?.messageId ? 'is-live' : ''}">${panel.lastMessage?.messageId ? 'Published' : 'Draft'}</span></div><div class="application-panel-card__meta"><span>${panel.style === 'select' ? 'Select menu' : 'Buttons'}</span><span>${panel.formIds?.length || 0} applications</span><span>${panel.lastMessage?.messageId ? 'Message linked' : 'Not published'}</span></div><div class="application-panel-card__message"><small>Welcome message</small><p>${escapeHtml(panel.message?.content || 'No message configured.')}</p></div><div class="application-panel-card__actions"><button type="button" class="command-button ghost" data-panel-edit="${panel.id}">Edit</button><button type="button" class="command-button ghost" data-panel-delete="${panel.id}">Delete</button><button type="button" class="command-button primary" data-panel-publish="${panel.id}" ${panel.channelId ? '' : 'disabled'}>${panel.lastMessage?.messageId ? 'Publish update' : 'Publish'}</button></div></article>`).join('') : '<div class="empty-state">No panels yet. Create a panel to publish your applications.</div>';
    renderApplicationPanelEditor();
}

function renderApplicationPanelEditor() {
    if (!applicationPanelEditor) return;
    if (!applicationPanelDraft) { applicationPanelEditor.innerHTML = '<div class="application-panel-empty"><b>Select a panel to edit</b><span>Or create a new panel to choose its applications and publish a welcome message.</span></div>'; return; }
    const panel = applicationPanelDraft;
    const selected = new Set(panel.formIds || []);
    const applications = applicationFormsState.map((form) => `<div class="application-panel-application${selected.has(form.id) ? ' is-selected' : ''}"><label class="application-panel-application__toggle"><input type="checkbox" data-panel-form-id="${form.id}" ${selected.has(form.id) ? 'checked' : ''}><span class="application-panel-application__check">${selected.has(form.id) ? '✓' : ''}</span><span><b>${escapeHtml(form.name || 'Untitled form')}</b><small>${form.enabled ? 'Ready to publish' : 'Draft — enable it in Forms'}</small></span></label>${panelEmojiTrigger(form.id, panel.formEmojis?.[form.id], !selected.has(form.id))}${panel.style === 'button' ? panelButtonStyleSelect(form.id, panel.formButtonStyles?.[form.id], !selected.has(form.id)) : ''}</div>`).join('');
    applicationPanelEditor.innerHTML = `<div class="application-panel-editor__head"><div><span class="embed-panel__eyebrow">PANEL BUILDER</span><h3>${escapeHtml(panel.id ? 'Edit application panel' : 'Create application panel')}</h3><p>Configure the panel, choose one or more forms, edit the welcome embed, then save or publish.</p></div><span class="application-panel-editor__badge">${panel.lastMessage?.messageId ? 'Published' : 'Draft'}</span></div><div class="application-panel-editor__grid"><section class="application-panel-editor__setup"><div class="application-panel-editor__section-title"><span>01</span><div><b>Panel settings</b><small>Name, channel, and interaction style.</small></div></div><label class="embed-form-control"><span class="embed-form-label">Panel name</span><input class="embed-input" data-panel-field="name" maxlength="100" value="${escapeHtml(panel.name || '')}" placeholder="Staff applications"></label><label class="embed-form-control"><span class="embed-form-label">Send to channel</span><select class="application-combo combo-select__native" data-panel-field="channelId" data-form-single-combo data-combo-placeholder="Choose a channel">${applicationChannelOptions(panel.channelId)}</select></label><label class="embed-form-control"><span class="embed-form-label">Interaction style</span><select class="application-combo combo-select__native" data-panel-field="style" data-form-single-combo data-combo-placeholder="Choose a style"><option value="button" ${panel.style === 'button' ? 'selected' : ''}>Buttons</option><option value="select" ${panel.style === 'select' ? 'selected' : ''}>Select menu</option></select></label>${panel.style === 'select' ? '<label class="embed-form-control"><span class="embed-form-label">Select menu placeholder</span><input class="embed-input" data-panel-field="placeholder" maxlength="150" value="' + escapeHtml(panel.placeholder || '') + '" placeholder="Select an application..."></label>' : ''}</section><section class="application-panel-editor__applications"><div class="application-panel-editor__section-title"><span>02</span><div><b>Applications on this panel</b><small>Select one or many saved forms.</small></div></div><div class="application-panel-application-list">${applications || '<div class="empty-state">Create forms first, then select them here.</div>'}</div><small class="application-panel-editor__hint">${selected.size}/25 forms selected</small></section><section class="application-panel-editor__message"><div class="application-panel-editor__section-title"><span>03</span><div><b>Welcome message</b><small>Shown above the embed before members choose a form.</small></div></div><textarea class="embed-input embed-input--textarea" rows="4" maxlength="2000" data-panel-field="message.content" placeholder="Choose an application to get started.">${escapeHtml(panel.message?.content || '')}</textarea><label class="embed-switch"><input type="checkbox" data-panel-field="message.enabled" ${panel.message?.enabled !== false ? 'checked' : ''}><span>Enable welcome message</span></label><div class="application-panel-editor__actions"><button type="button" class="command-button ghost" data-panel-edit-embed>Edit welcome embed</button><button type="button" class="command-button" data-panel-save>${panel.id ? 'Save panel' : 'Create panel'}</button><button type="button" class="command-button primary" data-panel-publish ${panel.id && panel.channelId ? '' : 'disabled'}>${panel.lastMessage?.messageId ? 'Publish update' : 'Publish'}</button></div></section></div>`;
    applicationPanelEditor.querySelectorAll('[data-form-single-combo]').forEach((select) => enhanceSelectAsCombo(select, { kind: 'channel', searchPlaceholder: 'Search options...' }));
    const panelMessage = applicationPanelEditor.querySelector('[data-panel-field="message.content"]');
    if (panelMessage) panelMessage.insertAdjacentHTML('afterend', '<small class="application-panel-editor__alias-hint">Aliases: [user] · [servername] · [form] · [closetime] = full date · [closetime:relative] = countdown · [closetime:full] = full date</small>');
}

function newApplicationForm() {
    return { name: 'New application form', enabled: false, trigger: { type: 'button', label: 'Apply now', placeholder: 'Choose an application' }, channelId: '', logChannelId: '', acceptLogChannelId: '', rejectLogChannelId: '', applicantRoleIds: [], reviewerRoleIds: [], acceptanceRoleIds: [], allowMultiple: false, closeAt: '', questions: [{ label: 'Why should we accept you?', type: 'paragraph', required: true, options: [], minValues: 1, maxValues: 1 }], message: { enabled: true, content: 'Apply for [form] in [servername]. Closes: [closetime]' }, embed: { enabled: true, title: 'Application: [form]', description: 'Complete the application below.', color: '#5865f2', footerText: '' }, onSubmit: { enabled: true, content: 'Your application was submitted.' }, onAccept: { enabled: true, content: 'Your application for [form] was accepted.' }, onReject: { enabled: true, content: 'Your application for [form] was rejected.' } };
}

function getDiscordRoleColor(role) {
    const rawColor = role?.color;
    if (/^#[0-9a-f]{6}$/i.test(String(rawColor || ''))) return String(rawColor);
    const numericColor = Number(rawColor);
    if (Number.isFinite(numericColor) && numericColor > 0) {
        return `#${Math.trunc(numericColor).toString(16).padStart(6, '0').slice(-6)}`;
    }
    // Discord's default role colour is not a visible swatch in the API.
    return '#99a1ba';
}

function renderApplicationRoleAccess(form) {
    const roles = (guildResources.roles || []).filter((role) => role && !role.managed);
    const definitions = [
        ['applicantRoleIds', 'Roles to apply', 'Only members with these roles can submit.', form.applicantRoleIds],
        ['reviewerRoleIds', 'Roles to review', 'Only members with these roles can review.', form.reviewerRoleIds],
        ['acceptanceRoleIds', 'Give role on accept', 'Automatically grant these roles after approval.', form.acceptanceRoleIds]
    ];
    return `<section class="application-role-picker-v2"><header class="application-role-picker-v2__header"><div><span class="application-eyebrow">ROLE CONFIGURATION</span><h3>Permissions and rewards</h3><p>Choose one or more roles for each application action.</p></div></header><div class="application-role-picker-v2__grid">${definitions.map(([field, title, hint, selected]) => { const selectedSet = new Set(selected || []); return `<div class="application-role-picker-v2__control${applicationRolePickerOpen.has(field) ? ' is-open' : ''}" data-role-picker="${field}"><button type="button" class="application-role-picker-v2__title" data-role-toggle="${field}"><span><b>${title}</b><small>${hint}</small></span><strong data-role-count>${selectedSet.size}</strong><em>⌄</em></button><div class="application-role-picker-v2__body"><div class="application-role-picker-v2__toolbar"><span>⌕</span><input type="search" data-role-filter="${field}" placeholder="Search roles..."><button type="button" data-role-clear="${field}">Clear</button></div><div class="application-role-picker-v2__options" data-role-option-list="${field}">${roles.length ? roles.map((role) => { const color = getDiscordRoleColor(role); return `<button type="button" class="application-role-picker-v2__option${selectedSet.has(role.id) ? ' is-selected' : ''}" data-role-option="${role.id}" data-role-name="${escapeHtml(role.name.toLowerCase())}"><i style="--role-color:${color}"></i><span>${escapeHtml(role.name)}</span><em>✓</em></button>`; }).join('') : '<small class="application-role-config__tip">No roles available</small>'}</div></div></div>`; }).join('')}</div></section>`;
}

function applicationChannelOptions(selected = '') { return buildChannelOptions(selected); }

function applicationOptionRows(question, index) {
    return (question.options || []).map((option, optionIndex) => `<div class="application-option-row"><span class="application-option-index">${optionIndex + 1}</span><input data-option-field="label" data-question-index="${index}" data-option-index="${optionIndex}" value="${escapeHtml(option.label || '')}" placeholder="Option label"><input data-option-field="value" data-question-index="${index}" data-option-index="${optionIndex}" value="${escapeHtml(option.value || '')}" placeholder="Stored value"><button type="button" class="command-button ghost" data-form-action="remove-option" data-question-index="${index}" data-option-index="${optionIndex}" aria-label="Remove option">×</button></div>`).join('');
}

function renderApplicationFormsList() {
    if (!applicationFormsList) return;
    const cards = applicationFormsState.map((form) => `<article class="application-form-card${applicationFormDraft?.id === form.id ? ' is-active' : ''}" data-form-select="${form.id}"><div class="application-form-card__copy"><div><strong>${escapeHtml(form.name || 'New application')}</strong><small><i></i>${form.enabled ? 'In Discord' : 'Draft'} · ${form.questions?.length || 0} questions</small></div></div><div class="application-form-card__actions"><button type="button" class="application-form-card__icon-button" data-form-list-edit="${form.id}" aria-label="Edit ${escapeHtml(form.name || 'application')}" title="Edit">✎</button><button type="button" class="application-form-card__icon-button is-danger" data-form-list-delete="${form.id}" aria-label="Delete ${escapeHtml(form.name || 'application')}" title="Delete">♲</button></div></article>`).join('');
    applicationFormsList.innerHTML = `<div class="application-forms-list__items">${cards || '<div class="empty-state">No forms yet. Create your first application flow.</div>'}</div><button type="button" class="application-forms-list__new" data-form-action="new"><span>＋</span><b>New application</b></button><small class="application-forms-list__count">${applicationFormsState.length}/10 forms</small>`;
}

function renderApplicationEmbedSection(form) {
    const embed = form.embed || {};
    const fields = Array.isArray(embed.fields) ? embed.fields : [];
    const fieldMarkup = fields.map((field, index) => `<article class="embed-block-card embed-block-card--field"><header class="embed-block-card__header"><div class="embed-block-card__summary"><span class="embed-block-card__eyebrow">Field ${index + 1}</span><h4 class="embed-block-card__title">${escapeHtml(field.name || 'Untitled field')}</h4></div><div class="embed-block-toolbar"><button type="button" class="embed-block-toolbar__btn embed-block-toolbar__btn--danger" data-form-action="remove-embed-field" data-field-index="${index}" aria-label="Remove field"><span aria-hidden="true"></span></button></div></header><div class="embed-block-card__body"><div class="embed-form-grid embed-form-grid--2"><label class="embed-form-control"><span class="embed-form-label">Title</span><input class="embed-input" data-application-embed-field="name" data-field-index="${index}" value="${escapeHtml(field.name || '')}" placeholder="Field title"></label><label class="embed-form-control"><span class="embed-form-label">Display</span><button type="button" class="embed-inline-toggle ${field.inline ? 'is-active' : ''}" data-application-embed-inline="${index}">${field.inline ? 'Inline' : 'Full width'}</button></label></div><label class="embed-form-control embed-form-control--stack"><span class="embed-form-label">Value</span><textarea class="embed-input embed-input--textarea" rows="3" data-application-embed-field="value" data-field-index="${index}" placeholder="Field value">${escapeHtml(field.value || '')}</textarea></label></div></article>`).join('');
    return `<form class="embed-editor-layout application-embed-editor-layout" data-application-embed-form><section class="embed-panel embed-panel--general"><header class="embed-panel__header"><div><span class="embed-panel__eyebrow">General</span><h3 class="embed-panel__title">Message content</h3><p class="embed-panel__hint">Write the plain-text message that appears above the application embed.</p></div></header><div class="embed-panel__body"><label class="embed-form-control embed-form-control--stack"><span class="embed-form-label">Message content <span class="embed-form-hint">Supports [user], [servername], [form], and [closetime]</span></span><textarea class="embed-input embed-input--textarea" rows="4" maxlength="2000" data-form-field="message.content" placeholder="Apply for [form] in [servername]. Closes: [closetime]">${escapeHtml(form.message?.content || '')}</textarea></label><label class="embed-switch"><input type="checkbox" data-form-field="message.enabled" ${form.message?.enabled !== false ? 'checked' : ''}><span>Enable message content</span></label></div></section><section class="embed-panel embed-panel--embed"><header class="embed-panel__header"><div><span class="embed-panel__eyebrow">Embed</span><h3 class="embed-panel__title">Embed appearance</h3><p class="embed-panel__hint">Use the same author, media, footer, and field controls as Embed Builder.</p></div><label class="embed-switch"><input type="checkbox" data-form-field="embed.enabled" ${embed.enabled ? 'checked' : ''}><span>Enable embed</span></label></header><div class="embed-panel__body"><div class="embed-meta-grid"><article class="embed-meta-card embed-meta-card--content"><div class="embed-meta-card__header"><span class="embed-meta-card__title">Title & description</span><p class="embed-meta-card__hint">Shown at the top of the Discord embed.</p></div><div class="embed-meta-card__fields embed-meta-card__fields--split"><label class="embed-form-control"><span class="embed-form-label">Title</span><input class="embed-input" maxlength="256" data-form-field="embed.title" value="${escapeHtml(embed.title || '')}" placeholder="Application form"></label><label class="embed-form-control"><span class="embed-form-label">Colour</span><input class="embed-input embed-input--color" type="color" data-form-field="embed.color" value="${escapeHtml(embed.color || '#5865f2')}"></label></div><label class="embed-form-control embed-form-control--stack"><span class="embed-form-label">Description</span><textarea class="embed-input embed-input--textarea" rows="4" maxlength="4096" data-form-field="embed.description" placeholder="Create and manage applications">${escapeHtml(embed.description || '')}</textarea></label></article><article class="embed-meta-card embed-meta-card--author"><div class="embed-meta-card__header"><span class="embed-meta-card__title">Author</span><p class="embed-meta-card__hint">Optional author name and icon.</p></div><label class="embed-form-control"><span class="embed-form-label">Author name</span><input class="embed-input" maxlength="256" data-form-field="embed.authorName" value="${escapeHtml(embed.authorName || '')}" placeholder="Vice Store"></label>${renderEmbedMediaControl({ field: 'embed.authorIcon', value: embed.authorIcon, heading: 'Author icon', hint: 'Shown beside author name.', buttonLabel: 'Upload icon', aspect: 'square', shape: 'circle' })}</article><article class="embed-meta-card embed-meta-card--images"><div class="embed-meta-card__header"><span class="embed-meta-card__title">Images</span><p class="embed-meta-card__hint">Upload or paste image URLs.</p></div>${renderEmbedMediaControl({ field: 'embed.thumbnail', value: embed.thumbnail, heading: 'Thumbnail', hint: 'Right side image.', buttonLabel: 'Upload thumbnail', aspect: 'square' })}${renderEmbedMediaControl({ field: 'embed.image', value: embed.image, heading: 'Main image', hint: 'Large image below content.', buttonLabel: 'Upload image', aspect: 'landscape' })}</article><article class="embed-meta-card embed-meta-card--footer"><div class="embed-meta-card__header"><span class="embed-meta-card__title">Footer</span><p class="embed-meta-card__hint">Add a signature at the bottom.</p></div><label class="embed-form-control"><span class="embed-form-label">Footer text</span><input class="embed-input" maxlength="2048" data-form-field="embed.footerText" value="${escapeHtml(embed.footerText || '')}" placeholder="Vice Store · Applications"></label>${renderEmbedMediaControl({ field: 'embed.footerIcon', value: embed.footerIcon, heading: 'Footer icon', hint: 'Optional footer icon.', buttonLabel: 'Upload icon', aspect: 'square', shape: 'circle' })}</article></div></div></section><section class="embed-panel embed-panel--fields"><header class="embed-panel__header"><div><span class="embed-panel__eyebrow">Fields</span><h3 class="embed-panel__title">Embed fields</h3><p class="embed-panel__hint">Add up to twenty-five title/value pairs.</p></div><button type="button" class="embed-add-button" data-form-action="add-embed-field" ${fields.length >= 25 ? 'disabled' : ''}>Add field</button></header><div class="embed-panel__body"><fieldset class="embed-panel__fieldset embed-panel__fieldset--list">${fieldMarkup || '<div class="embed-empty-state">No fields yet. Add fields to show structured application information.</div>'}</fieldset></div></section></form>`;
}

function renderApplicationFormEditor() {
    if (!applicationFormEditor) return;
    const form = applicationFormDraft;
    if (!form) { applicationFormEditor.innerHTML = '<div class="empty-state"></div>'; return; }
    const questions = Array.isArray(form.questions) ? form.questions : [];
    applicationFormEditor.innerHTML = `<div class="application-builder-hero"><div><span class="application-eyebrow">SYSTEM BOT / FORM STUDIO</span><h2>${escapeHtml(form.name || 'Untitled form')}</h2><p>Design the experience members see in Discord, then publish it when you are ready.</p></div><div class="application-builder-hero__actions"><button type="button" class="command-button ghost" data-form-action="back-to-forms">← Forms</button><span class="application-status ${form.enabled ? 'is-open' : ''}"><i></i>${form.enabled ? 'Live' : 'Draft'}</span></div></div>
    <div class="application-form-grid application-form-grid--hero">
        <label class="full">Form name<input data-form-field="name" value="${escapeHtml(form.name || '')}" placeholder="Staff application"></label>
        <label>Form channel<select class="application-combo" data-form-single-combo data-combo-placeholder="Choose a channel" data-form-field="channelId">${applicationChannelOptions(form.channelId)}</select></label>
        <label>Submission log channel<select class="application-combo" data-form-single-combo data-combo-placeholder="Choose a log channel" data-form-field="logChannelId">${applicationChannelOptions(form.logChannelId)}</select></label>
        <label>Accept log channel <small>Optional review result log</small><select class="application-combo" data-form-single-combo data-combo-placeholder="No accept log" data-form-field="acceptLogChannelId">${applicationChannelOptions(form.acceptLogChannelId)}</select></label>
        <label>Reject log channel <small>Optional review result log</small><select class="application-combo" data-form-single-combo data-combo-placeholder="No reject log" data-form-field="rejectLogChannelId">${applicationChannelOptions(form.rejectLogChannelId)}</select></label>
        <label>Close time<input type="datetime-local" data-form-field="closeAt" value="${formatDateTimeLocal(form.closeAt)}"><small>Use [closetime] in messages.</small></label>
        <label>Trigger style<select class="application-combo" data-form-single-combo data-combo-placeholder="Choose trigger" data-form-field="trigger.type"><option value="button" ${form.trigger?.type === 'button' ? 'selected' : ''}>Button</option><option value="select" ${form.trigger?.type === 'select' ? 'selected' : ''}>Select menu</option></select></label>
        <label>Button label / placeholder<input data-form-field="trigger.label" value="${escapeHtml(form.trigger?.label || form.trigger?.placeholder || '')}" placeholder="Apply now"><button type="button" class="application-inline-edit" data-form-action="edit-trigger">Open trigger editor</button></label>
        <div class="full application-toggle-row"><label class="application-switch"><input type="checkbox" data-form-field="enabled" ${form.enabled ? 'checked' : ''}><span></span><b>Open applications</b></label><label class="application-switch"><input type="checkbox" data-form-field="allowMultiple" ${form.allowMultiple ? 'checked' : ''}><span></span><b>Allow multiple applications</b></label></div>
        ${renderApplicationRoleAccess(form)}
    </div>
    <section class="application-design-card application-welcome-card"><div class="application-section-heading"><div><span class="application-step">01</span><div><h3>Welcome message</h3><p>Set the message and embed members see before applying.</p></div></div><label class="application-switch"><input type="checkbox" data-form-field="message.enabled" ${form.message?.enabled !== false ? 'checked' : ''}><span></span></label></div><div class="application-composer-tabs"><span>Message</span><span class="is-active">Embed</span></div><div class="application-form-grid"><label class="full application-composer-message">Message<textarea rows="4" data-form-field="message.content" placeholder="Apply for [form] in [servername]. Closes: [closetime]">${escapeHtml(form.message?.content || '')}</textarea></label><div class="application-embed-composer full"><div class="application-embed-color-row"><span>Color</span><button type="button" style="--swatch:#ff3b30"></button><button type="button" style="--swatch:#ff9500"></button><button type="button" style="--swatch:#ffcc00"></button><button type="button" style="--swatch:#34c759"></button><button type="button" style="--swatch:#32ade6"></button><input type="color" data-form-field="embed.color" value="${/^#[0-9a-f]{6}$/i.test(form.embed?.color || '') ? form.embed.color : '#5865f2'}"></div><div class="application-embed-composer-grid"><label>Author name<input data-form-field="embed.authorName" value="${escapeHtml(form.embed?.authorName || '')}" placeholder="Vice Store"></label><label>Author icon URL<input data-form-field="embed.authorIcon" value="${escapeHtml(form.embed?.authorIcon || '')}" placeholder="https://..."></label><div class="full application-media-grid">${renderEmbedMediaControl({ field: 'embed.authorIcon', value: form.embed?.authorIcon, heading: 'Author icon', hint: 'Shown beside the author name.', buttonLabel: 'Upload icon', aspect: 'square', shape: 'circle' })}${renderEmbedMediaControl({ field: 'embed.thumbnail', value: form.embed?.thumbnail, heading: 'Thumbnail', hint: 'Shown on the right side.', buttonLabel: 'Upload thumbnail', aspect: 'square' })}${renderEmbedMediaControl({ field: 'embed.image', value: form.embed?.image, heading: 'Main image', hint: 'Large image below the embed.', buttonLabel: 'Upload image', aspect: 'landscape' })}</div><label>Title<input data-form-field="embed.title" value="${escapeHtml(form.embed?.title || '')}" placeholder="Application title"></label><label><span>Enable embed <input type="checkbox" data-form-field="embed.enabled" ${form.embed?.enabled ? 'checked' : ''}></span></label><label class="full">Description<textarea rows="4" data-form-field="embed.description" placeholder="Create and manage applications">${escapeHtml(form.embed?.description || '')}</textarea></label><label>Footer text<input data-form-field="embed.footerText" value="${escapeHtml(form.embed?.footerText || '')}" placeholder="Vice Store · Applications"></label><div>${renderEmbedMediaControl({ field: 'embed.footerIcon', value: form.embed?.footerIcon, heading: 'Footer icon', hint: 'Optional footer icon.', buttonLabel: 'Upload icon', aspect: 'square', shape: 'circle' })}</div><div class="full application-inline-fields"><div class="application-field-heading"><b>Fields</b><small>${form.embed?.fields?.length || 0}/25</small><button type="button" class="command-button ghost" data-form-action="add-embed-field">＋ Add field</button></div>${(form.embed?.fields || []).map((field, fieldIndex) => `<div class="application-inline-field"><input data-application-embed-field="name" data-field-index="${fieldIndex}" value="${escapeHtml(field.name || '')}" placeholder="Field name"><input data-application-embed-field="value" data-field-index="${fieldIndex}" value="${escapeHtml(field.value || '')}" placeholder="Field value"><button type="button" class="command-button ghost" data-form-action="remove-embed-field" data-field-index="${fieldIndex}">×</button></div>`).join('')}</div></div></div></div></section>
    <section class="application-design-card"><div class="application-section-heading"><div><span class="application-step">02</span><div><h3>Questions</h3><p>Add up to 5 questions per application modal. Dropdown and multi-select questions support up to 25 options.</p></div></div><button type="button" class="command-button primary" data-form-action="add-question" ${questions.length >= 5 ? 'disabled' : ''}>＋ Add question</button></div>${questions.map((question, index) => `<article class="application-question-card"><div class="application-question-card__head"><div class="application-question-number">${String(index + 1).padStart(2, '0')}</div><div><strong>${escapeHtml(question.label || `Question ${index + 1}`)}</strong><small>${question.type || 'short'} · ${question.required !== false ? 'Required' : 'Optional'}${['dropdown','multi'].includes(question.type) ? ` · ${question.options?.length || 0} options` : ''}</small></div><button type="button" class="command-button primary" data-form-action="edit-question" data-question-index="${index}">Edit question</button><button type="button" class="command-button ghost" data-form-action="remove-question" data-question-index="${index}">Remove</button></div><div class="application-question-card__summary"><span>${question.type === 'multi' ? 'Members can choose multiple options' : question.type === 'dropdown' ? 'Members choose one option' : question.type === 'paragraph' ? 'Long paragraph response' : 'Short text response'}</span><span>${question.required !== false ? 'Required' : 'Optional'}</span></div></article>`).join('')}</section>
    <section class="application-design-card"><div class="application-section-heading"><div><span class="application-step">03</span><div><h3>Outcome messages</h3><p>Use [user], [servername], [form], and [closetime] aliases.</p></div></div></div><div class="application-form-grid"><label>After submit<textarea rows="2" data-form-field="onSubmit.content">${escapeHtml(form.onSubmit?.content || '')}</textarea></label><label>After accept<textarea rows="2" data-form-field="onAccept.content">${escapeHtml(form.onAccept?.content || '')}</textarea></label><label>After reject<textarea rows="2" data-form-field="onReject.content">${escapeHtml(form.onReject?.content || '')}</textarea></label><label class="application-check"><input type="checkbox" data-form-field="onSubmit.enabled" ${form.onSubmit?.enabled !== false ? 'checked' : ''}><span>Enable submit message</span></label><label class="application-check"><input type="checkbox" data-form-field="onAccept.enabled" ${form.onAccept?.enabled !== false ? 'checked' : ''}><span>Enable accept message</span></label><label class="application-check"><input type="checkbox" data-form-field="onReject.enabled" ${form.onReject?.enabled !== false ? 'checked' : ''}><span>Enable reject message</span></label></div></section>
    <div class="application-form-actions"><button type="button" class="command-button" data-form-action="delete">Delete</button><button type="button" class="command-button" data-form-action="send">Send / update Discord message</button><button type="button" class="command-button primary" data-form-action="save">Save form</button></div>`;
    const legacyWelcomePanel = applicationFormEditor.querySelector('.application-welcome-card');
    if (legacyWelcomePanel) legacyWelcomePanel.remove();
    applicationFormEditor.querySelectorAll('[data-form-field="trigger.type"], [data-form-field="trigger.label"]').forEach((field) => field.closest('label')?.remove());
    applicationFormEditor.querySelectorAll('[data-form-single-combo]').forEach((select) => enhanceSelectAsCombo(select, { kind: 'channel', searchPlaceholder: 'Search options...' }));
    renderApplicationFormPreview();
}

function renderApplicationFormPreview(source = applicationFormDraft) {
    const preview = document.querySelector('[data-form-preview]');
    if (!preview || !source) return;
    const replacePreviewAliases = (value) => String(value || '').replaceAll('[form]', source.name || 'Application').replaceAll('[servername]', 'Your server').replaceAll('[closetime]', source.closeAt ? new Date(source.closeAt).toLocaleString() : 'not specified').replaceAll('[user]', '@applicant');
    const content = preview.querySelector('[data-form-preview-content]');
    const embed = preview.querySelector('[data-form-preview-embed]');
    const components = preview.querySelector('[data-form-preview-components]');
    if (content) content.innerHTML = source.message?.enabled === false || !source.message?.content ? '<p class="discord-message__placeholder">No message content</p>' : `<p>${escapeHtml(replacePreviewAliases(source.message.content)).replace(/\n/g, '<br>')}</p>`;
    if (embed) {
        const embedEnabled = source.embed?.enabled && (source.embed.title || source.embed.description || source.embed.authorName || source.embed.image || source.embed.thumbnail || source.embed.fields?.length);
        embed.hidden = !embedEnabled;
        embed.innerHTML = embedEnabled ? `<div class="application-preview-embed" style="--preview-color:${escapeHtml(source.embed.color || '#5865f2')}">${source.embed.authorName || source.embed.authorIcon ? `<div class="application-preview-author">${source.embed.authorIcon ? `<img src="${escapeHtml(source.embed.authorIcon)}" alt="Author">` : ''}<span>${escapeHtml(replacePreviewAliases(source.embed.authorName || 'Application'))}</span></div>` : ''}<strong>${escapeHtml(replacePreviewAliases(source.embed.title || 'Application form'))}</strong><p>${escapeHtml(replacePreviewAliases(source.embed.description || ''))}</p>${source.embed.fields?.length ? `<div class="application-preview-fields">${source.embed.fields.map((field) => `<div><b>${escapeHtml(replacePreviewAliases(field.name || 'Field'))}</b><span>${escapeHtml(replacePreviewAliases(field.value || ''))}</span></div>`).join('')}</div>` : ''}${source.embed.image ? `<img class="application-preview-image" src="${escapeHtml(source.embed.image)}" alt="Embed image">` : ''}${source.embed.footerText || source.embed.footerIcon ? `<small class="application-preview-footer">${source.embed.footerIcon ? `<img src="${escapeHtml(source.embed.footerIcon)}" alt="Footer">` : ''}${escapeHtml(replacePreviewAliases(source.embed.footerText || 'Application'))}</small>` : ''}${source.embed.thumbnail ? `<img class="application-preview-thumbnail" src="${escapeHtml(source.embed.thumbnail)}" alt="Thumbnail">` : ''}</div>` : '';
    }
    if (components) {
        components.hidden = false;
        components.innerHTML = source.trigger?.type === 'select' ? `<div class="application-preview-select">${escapeHtml(source.trigger?.placeholder || 'Choose an application')} <span>⌄</span></div>` : `<button class="application-preview-button">${escapeHtml(source.trigger?.label || 'Apply now')}</button>`;
    }
}

function getApplicationMediaCard(path) { const safe = escapeCssSelector(path); return applicationFormEditor?.querySelector(`[data-embed-media-field="${safe}"]`); }
function updateApplicationMediaCard(path, value) { const card = getApplicationMediaCard(path); if (!card) return; const preview = card.querySelector('[data-embed-media-preview]'); const remove = card.querySelector('[data-embed-action="clear-media"]'); if (preview) { preview.innerHTML = value ? `<img src="${escapeHtml(value)}" alt="Embed media" loading="lazy">` : '<span class="embed-media-preview__placeholder">No image selected</span>'; preview.toggleAttribute('data-empty', !value); } if (remove) remove.disabled = !value; }
async function handleApplicationMediaUploadInput(event) { const input = event.target; const path = input.dataset.embedPath; const file = input.files?.[0]; input.value = ''; if (!path || !file) return; if (file.size > EMBED_MEDIA_MAX_SIZE) return alert('Image is too large. Choose a file under 8 MB.'); if (file.type && !EMBED_MEDIA_ALLOWED_TYPES.includes(file.type)) return alert('Unsupported file type. Use PNG, JPG, GIF, or WEBP.'); try { const url = await uploadEmbedMedia(file); setApplicationFormValue(path, url); renderApplicationFormEditor(); } catch (error) { console.error('[application-form] media upload failed:', error); alert(error.message || 'Image upload failed.'); } }
function handleApplicationMediaClick(event) { const action = event.target.closest('[data-embed-action]'); if (!action) return; const path = action.dataset.embedPath; if (!path) return; if (action.dataset.embedAction === 'trigger-upload') { getApplicationMediaCard(path)?.querySelector('[data-embed-upload-input]')?.click(); } else if (action.dataset.embedAction === 'clear-media') { setApplicationFormValue(path, ''); renderApplicationFormEditor(); } }
function handleApplicationEmbedFieldClick(event) { const inline = event.target.closest('[data-application-embed-inline]'); if (inline && applicationFormDraft) { const index = Number(inline.dataset.applicationEmbedInline); applicationFormDraft.embed.fields ||= []; if (applicationFormDraft.embed.fields[index]) applicationFormDraft.embed.fields[index].inline = !applicationFormDraft.embed.fields[index].inline; renderApplicationFormEditor(); return; } const action = event.target.closest('[data-form-action]'); if (!action || !applicationFormDraft) return; if (action.dataset.formAction === 'add-embed-field') { applicationFormDraft.embed.fields ||= []; if (applicationFormDraft.embed.fields.length < 25) applicationFormDraft.embed.fields.push({ name: '', value: '', inline: false }); renderApplicationFormEditor(); } if (action.dataset.formAction === 'remove-embed-field') { applicationFormDraft.embed.fields.splice(Number(action.dataset.fieldIndex), 1); renderApplicationFormEditor(); } }

let applicationPopup = null;
function closeApplicationPopup() { applicationPopup?.remove(); applicationPopup = null; }
function applicationQuestionModalMarkup(question, index) {
    const options = question.options || [];
    return `<div class="application-modal-backdrop" data-application-popup><div class="application-modal" role="dialog" aria-modal="true"><header><div><span class="application-eyebrow">QUESTION ${String(index + 1).padStart(2, '0')}</span><h3>Edit question</h3><p>Configure exactly what members will see and answer in Discord.</p></div><button type="button" class="application-modal-close" data-popup-action="cancel">×</button></header><div class="application-modal__body"><label>Question name<input data-popup-field="label" value="${escapeHtml(question.label || '')}" placeholder="Question title"></label><label>Answer type<select data-popup-field="type"><option value="short" ${question.type === 'short' ? 'selected' : ''}>Short text</option><option value="paragraph" ${question.type === 'paragraph' ? 'selected' : ''}>Paragraph</option><option value="dropdown" ${question.type === 'dropdown' ? 'selected' : ''}>Dropdown</option><option value="multi" ${question.type === 'multi' ? 'selected' : ''}>Multi select</option></select></label><label class="application-modal-check"><input type="checkbox" data-popup-field="required" ${question.required !== false ? 'checked' : ''}><span>Require an answer</span></label><div data-popup-options ${['dropdown','multi'].includes(question.type) ? '' : 'hidden'}><div class="application-field-heading"><div><b>Choice options</b><small>Each label is also used as its submitted value.</small></div><small>${options.length}/25</small><button type="button" class="command-button ghost" data-popup-action="add-option">＋ Add option</button></div>${options.map((option, optionIndex) => `<div class="application-option-row"><span class="application-option-index">${optionIndex + 1}</span><input data-popup-option="label" data-option-index="${optionIndex}" value="${escapeHtml(option.label || option.value || '')}" placeholder="Option label"><button type="button" class="command-button ghost" data-popup-action="remove-option" data-option-index="${optionIndex}">×</button></div>`).join('') || '<div class="application-empty-options">Add the first option.</div>'}</div><div class="application-modal-minmax" data-popup-options ${question.type === 'multi' ? '' : 'hidden'}><label>Minimum<input type="number" min="0" max="25" data-popup-field="minValues" value="${question.minValues ?? 1}"></label><label>Maximum<input type="number" min="1" max="25" data-popup-field="maxValues" value="${question.maxValues ?? 1}"></label></div></div><footer><button type="button" class="command-button" data-popup-action="cancel">Cancel</button><button type="button" class="command-button primary" data-popup-action="save">Save question</button></footer></div></div>`;
}
function openApplicationQuestionModal(index) {
    const question = applicationFormDraft?.questions?.[index]; if (!question) return;
    const draft = JSON.parse(JSON.stringify(question));
    applicationPopup = document.createElement('div'); applicationPopup.innerHTML = applicationQuestionModalMarkup(draft, index); document.body.appendChild(applicationPopup);
    const modal = applicationPopup.firstElementChild;
    const redraw = () => { applicationPopup.innerHTML = applicationQuestionModalMarkup(draft, index); };
    applicationPopup.addEventListener('click', (event) => { const action = event.target.closest('[data-popup-action]')?.dataset.popupAction; if (action === 'cancel' || event.target === modal) return closeApplicationPopup(); if (action === 'add-option' && draft.options.length < 25) { draft.options.push({ label: `Option ${draft.options.length + 1}`, value: `option-${draft.options.length + 1}` }); redraw(); } if (action === 'remove-option') { draft.options.splice(Number(event.target.closest('[data-popup-action]').dataset.optionIndex), 1); redraw(); } if (action === 'save') { applicationFormDraft.questions[index] = draft; closeApplicationPopup(); renderApplicationFormsList(); renderApplicationFormEditor(); } });
    applicationPopup.addEventListener('input', (event) => { const target = event.target; if (target.dataset.popupField) draft[target.dataset.popupField] = target.type === 'checkbox' ? target.checked : target.type === 'number' ? Number(target.value) : target.value; if (target.dataset.popupOption) { const option = draft.options[Number(target.dataset.optionIndex)]; option.label = target.value; option.value = target.value; } });
    applicationPopup.addEventListener('change', (event) => { if (event.target.dataset.popupField === 'type') { draft.type = event.target.value; redraw(); } });
}
function openApplicationTriggerModal() {
    const draft = JSON.parse(JSON.stringify(applicationFormDraft.trigger || {}));
    applicationPopup = document.createElement('div'); applicationPopup.innerHTML = `<div class="application-modal-backdrop" data-application-popup><div class="application-modal application-modal--small" role="dialog" aria-modal="true"><header><div><span class="application-eyebrow">MESSAGE COMPONENT</span><h3>Edit trigger</h3><p>Choose how members begin this application.</p></div><button type="button" class="application-modal-close" data-popup-action="cancel">×</button></header><div class="application-modal__body"><label>Trigger type<select data-popup-field="type"><option value="button" ${draft.type === 'button' ? 'selected' : ''}>Button</option><option value="select" ${draft.type === 'select' ? 'selected' : ''}>Select menu</option></select></label><label>Button label<input data-popup-field="label" value="${escapeHtml(draft.label || '')}" placeholder="Apply now"></label><label>Menu placeholder<input data-popup-field="placeholder" value="${escapeHtml(draft.placeholder || '')}" placeholder="Choose an application"></label></div><footer><button type="button" class="command-button" data-popup-action="cancel">Cancel</button><button type="button" class="command-button primary" data-popup-action="save">Save trigger</button></footer></div></div>`; document.body.appendChild(applicationPopup); applicationPopup.addEventListener('click', (event) => { const action = event.target.closest('[data-popup-action]')?.dataset.popupAction; if (action === 'cancel' || event.target === applicationPopup.firstElementChild) return closeApplicationPopup(); if (action === 'save') { applicationFormDraft.trigger = draft; closeApplicationPopup(); renderApplicationFormsList(); renderApplicationFormEditor(); } }); applicationPopup.addEventListener('input', (event) => { const target = event.target; if (target.dataset.popupField) draft[target.dataset.popupField] = target.value; });
}

function setApplicationFormValue(path, value) { const parts = path.split('.'); let target = applicationFormDraft; for (let i = 0; i < parts.length - 1; i++) target = target[parts[i]] ||= {}; target[parts.at(-1)] = value; }
function readApplicationField(target) { if (target.type === 'checkbox') return target.checked; if (target.multiple) return [...target.selectedOptions].map((option) => option.value); return target.value; }

function handleApplicationFormInput(event) {
    const target = event.target;
    if (target.matches('[data-form-multi-search]')) { const query = target.value.trim().toLowerCase(); target.closest('[data-form-multi]')?.querySelectorAll('[data-form-multi-option]').forEach((option) => { option.hidden = Boolean(query) && !option.dataset.search.includes(query); }); return; }
    if (!applicationFormDraft) return;
    if (target.dataset.formField) {
        const value = target.dataset.formField === 'closeAt' && target.value
            ? new Date(target.value).toISOString()
            : readApplicationField(target);
        setApplicationFormValue(target.dataset.formField, value);
    }
    if (target.dataset.questionField) { const index = Number(target.dataset.questionIndex); const question = applicationFormDraft.questions[index]; if (!question) return; const value = readApplicationField(target); question[target.dataset.questionField] = target.dataset.questionField === 'minValues' || target.dataset.questionField === 'maxValues' ? Math.max(0, Math.min(25, Number(value) || 0)) : value; if (target.dataset.questionField === 'type') { question.options ||= []; renderApplicationFormEditor(); } }
    if (target.dataset.optionField) { const question = applicationFormDraft.questions[Number(target.dataset.questionIndex)]; const option = question?.options?.[Number(target.dataset.optionIndex)]; if (option) option[target.dataset.optionField] = target.value; }
    if (target.dataset.applicationEmbedField) { const field = applicationFormDraft.embed.fields?.[Number(target.dataset.fieldIndex)]; if (field) field[target.dataset.applicationEmbedField] = target.value; }
    renderApplicationFormPreview();
}

function setApplicationPanelValue(path, value) { const parts = path.split('.'); let target = applicationPanelDraft; for (let index = 0; index < parts.length - 1; index += 1) target = target[parts[index]] ||= {}; target[parts.at(-1)] = value; }
function handleApplicationPanelInput(event) {
    if (!applicationPanelDraft) return;
    const target = event.target;
    if (target.matches('[data-panel-button-style]')) {
        const allowed = new Set(APPLICATION_PANEL_BUTTON_STYLES.map(([value]) => value));
        applicationPanelDraft.formButtonStyles ||= {};
        applicationPanelDraft.formButtonStyles[target.dataset.panelButtonStyle] = allowed.has(target.value) ? target.value : 'primary';
        return;
    }
    if (target.matches('[data-panel-form-id]')) { applicationPanelDraft.formIds = [...applicationPanelEditor.querySelectorAll('[data-panel-form-id]:checked')].map((input) => input.dataset.panelFormId).slice(0, 25); renderApplicationPanelEditor(); return; }
    if (!target.dataset.panelField) return;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    setApplicationPanelValue(target.dataset.panelField, value);
    if (target.dataset.panelField === 'style') renderApplicationPanelEditor();
}

async function loadApplicationPanels() { const response = await fetchJSON(`/api/guild/${guildId}/application-panels`); applicationPanelsState = (response.panels || []).map((panel) => ({ ...panel, id: panel.id || panel._id })); renderApplicationPanels(); }
async function loadApplicationForms() { if (!applicationFormsPanel) return; const response = await fetchJSON(`/api/guild/${guildId}/application-forms`); applicationFormsState = (response.forms || []).map((form) => ({ ...form, id: form.id || form._id })); if (applicationSubmissionForm) applicationSubmissionForm.innerHTML = '<option value="">All forms</option>' + applicationFormsState.map((form) => `<option value="${form.id}">${escapeHtml(form.name)}</option>`).join(''); renderApplicationFormsList(); await loadApplicationPanels(); renderApplicationFormEditor(); await loadApplicationSubmissions(); }
async function saveApplicationForm() { if (!applicationFormDraft) return; const response = await fetchJSON(`/api/guild/${guildId}/application-forms${applicationFormDraft.id ? `/${applicationFormDraft.id}` : ''}`, { method: applicationFormDraft.id ? 'PUT' : 'POST', body: JSON.stringify(applicationFormDraft) }); const saved = { ...(response.form || {}), id: response.form?.id || response.form?._id }; applicationFormsState = applicationFormsState.filter((form) => form.id !== saved.id).concat(saved); applicationFormDraft = saved; renderApplicationFormsList(); renderApplicationPanels(); renderApplicationFormEditor(); }
async function saveApplicationPanel() { if (!applicationPanelDraft) return; const response = await fetchJSON(`/api/guild/${guildId}/application-panels${applicationPanelDraft.id ? `/${applicationPanelDraft.id}` : ''}`, { method: applicationPanelDraft.id ? 'PUT' : 'POST', body: JSON.stringify(applicationPanelDraft) }); const saved = { ...(response.panel || {}), id: response.panel?.id || response.panel?._id }; applicationPanelsState = applicationPanelsState.filter((panel) => panel.id !== saved.id).concat(saved); applicationPanelDraft = saved; renderApplicationPanels(); }
async function loadApplicationSubmissions() { if (!applicationSubmissionsList) return; const query = new URLSearchParams(); if (applicationSubmissionForm?.value) query.set('formId', applicationSubmissionForm.value); if (applicationSubmissionStatus?.value) query.set('status', applicationSubmissionStatus.value); const response = await fetchJSON(`/api/guild/${guildId}/application-submissions?${query}`); applicationSubmissionsList.innerHTML = response.submissions?.length ? response.submissions.map((submission) => `<div class="application-submission-row"><span>${escapeHtml(submission.applicantTag || submission.applicantId)}</span><span>${escapeHtml(applicationFormsState.find((form) => form.id === String(submission.formId))?.name || 'Form')}</span><span class="info-tag">${submission.status}</span><small>${new Date(submission.createdAt).toLocaleString()}</small></div>`).join('') : '<div class="empty-state">No submissions match these filters.</div>'; }

function openApplicationFormEditor(form) {
    applicationFormDraft = form ? JSON.parse(JSON.stringify(form)) : newApplicationForm();
    setApplicationWorkspaceTab('forms');
    if (applicationFormsList) applicationFormsList.hidden = true;
    renderApplicationFormsList();
    renderApplicationFormEditor();
}

async function handleApplicationFormClick(event) {
    const target = event.target.closest('[data-form-action], [data-form-select], [data-form-list-edit], [data-form-multi-value], [data-form-multi-clear]');
    if (!target) return;

    const editId = target.dataset.formListEdit;
    if (editId) {
        const form = applicationFormsState.find((item) => item.id === editId);
        if (form) openApplicationFormEditor(form);
        return;
    }

    if (target.dataset.formSelect) {
        const form = applicationFormsState.find((item) => item.id === target.dataset.formSelect);
        if (form) openApplicationFormEditor(form);
        return;
    }
    if (target.dataset.formMultiValue) {
        const selector = target.closest('[data-form-multi]');
        const field = selector?.dataset.formMulti;
        const checked = [...selector.querySelectorAll('[data-form-multi-value]:checked')].map((input) => input.dataset.formMultiValue);
        setApplicationFormValue(field, checked);
        renderApplicationFormEditor();
        return;
    }
    if (target.dataset.formMultiClear) {
        const selector = target.closest('[data-form-multi]');
        setApplicationFormValue(selector.dataset.formMulti, []);
        renderApplicationFormEditor();
        return;
    }

    const action = target.dataset.formAction;
    if (action === 'new') {
        openApplicationFormEditor(null);
        return;
    }
    if (action === 'edit-question') return openApplicationQuestionModal(Number(target.dataset.questionIndex));
    if (action === 'edit-trigger') return openApplicationTriggerModal();
    if (action === 'add-question' && applicationFormDraft && applicationFormDraft.questions.length < 5) applicationFormDraft.questions.push({ label: `Question ${applicationFormDraft.questions.length + 1}`, type: 'short', required: true, options: [], minValues: 1, maxValues: 1 });
    if (action === 'remove-question' && applicationFormDraft) applicationFormDraft.questions.splice(Number(target.dataset.questionIndex), 1);
    if (action === 'add-option' && applicationFormDraft) {
        const question = applicationFormDraft.questions[Number(target.dataset.questionIndex)];
        if (question && question.options.length < 25) question.options.push({ label: `Option ${question.options.length + 1}`, value: `option-${question.options.length + 1}` });
    }
    if (action === 'remove-option' && applicationFormDraft) applicationFormDraft.questions[Number(target.dataset.questionIndex)]?.options.splice(Number(target.dataset.optionIndex), 1);
    if (action === 'save') await saveApplicationForm();
    if (action === 'send') {
        // Sending must use the current editor state (especially [closetime]),
        // not the previous value still stored in MongoDB.
        await saveApplicationForm();
        await fetchJSON(`/api/guild/${guildId}/application-forms/${applicationFormDraft.id}/send`, { method: 'POST' });
        alert('Form message sent or updated in Discord.');
    }
    if (action === 'delete' && applicationFormDraft?.id && confirm('Delete this application form and its submissions?')) {
        await fetchJSON(`/api/guild/${guildId}/application-forms/${applicationFormDraft.id}`, { method: 'DELETE' });
        applicationFormsState = applicationFormsState.filter((form) => form.id !== applicationFormDraft.id);
        applicationFormDraft = null;
    }
    renderApplicationFormsList();
    renderApplicationFormEditor();
}

panelButtons.forEach((button) => {
    button.addEventListener('click', closeSidebarForMobile);
});

guildBack?.addEventListener('click', closeSidebarForMobile);

if (!guildId) {
    window.location.href = '/dashboard';
}

let originalPrefix = '-';
const commandState = new Map();
const loggingState = new Map();
const loggingBaseline = new Map();
const loggingDirty = new Set();
const loggingOrder = [];
let welcomeState = null;
let welcomeBaseline = null;
let welcomeDirty = false;
let welcomeCanvas = null;
const welcomeObjects = {
    avatar: null,
    username: null,
    heading: null
};
let roleSettingsState = null;
let roleSettingsBaseline = null;
let roleReasonsState = null;
let roleReasonsBaseline = null;
const roleReasonsDrafts = {};
let protectionState = null;
let protectionBaseline = null;
let newAccountsState = null;
let newAccountsBaseline = null;
let newAccountsDirty = false;
const guildResources = {
    categories: [],
    channels: [],
    roles: [],
    emojis: []
};
const LEVEL_ROLE_LIMIT = 15;
const LEVEL_MIN = 1;
const LEVEL_MAX = 100;
const TEXT_LEVEL_BASE_XP = 103;
const TEXT_LEVEL_INCREMENT = 70;
const VOICE_LEVEL_BASE_XP = 103;
const VOICE_LEVEL_INCREMENT = 140;
const VOICE_SECONDS_PER_XP = 30;
const TEXT_XP_PER_MINUTE_ESTIMATE = 6;
let levelingRoleState = {
    toggle: false,
    rewards: []
};
let levelingRoleBaseline = {
    toggle: false,
    rewards: []
};
const EMBED_BUILDER_LIMIT = 8;
const EMBED_BUTTON_LIMIT = 5;
const EMBED_SELECT_LIMIT = 3;
const EMBED_SELECT_OPTIONS_LIMIT = 25;
const MODERATION_PERMISSION_FLAGS = [
    1n << 1n, // KICK_MEMBERS
    1n << 2n, // BAN_MEMBERS
    1n << 3n, // ADMINISTRATOR
    1n << 5n, // MANAGE_GUILD
    1n << 28n, // MANAGE_ROLES
    1n << 40n // MODERATE_MEMBERS
];
const EMBED_FIELD_LIMIT = 25;
const EMBED_COLOR_FALLBACK = '#2f3136';
const REPLY_EMBED_DEFAULT = {
    title: '',
    description: '',
    color: EMBED_COLOR_FALLBACK,
    footerText: '',
    footerIcon: '',
    authorName: '',
    authorIcon: '',
    thumbnail: '',
    image: '',
    fields: []
};
const EMBED_MEDIA_FIELDS = new Set(['embed.authorIcon', 'embed.thumbnail', 'embed.image', 'embed.footerIcon']);
const EMBED_MEDIA_ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];
let embedBuildersState = [];
let embedBuilderDraft = null;
let embedBuilderBaseline = null;
let embedBuilderActiveId = null;
let embedBuilderSaving = false;
let embedBuilderSending = false;
let embedPreviewSelectHandlersBound = false;
let replyEmbedModalEl = null;
let replyEmbedModalPath = null;
let replyEmbedModalFieldsEl = null;
let replyEmbedModalPreviewEl = null;
let replyEmbedDraft = null;
const OWNER_ACCESS_MODES = ['none', 'owneradmin', 'admins'];
let ownerAccessState = null;
let ownerAccessBaseline = null;
const ALIAS_LIMIT = 10;
const ALIAS_MIN_LENGTH = 2;
const ALIAS_MAX_LENGTH = 16;
const LOGGING_COLOR_FALLBACK = '#4C8BFD';
const WELCOME_DEFAULT_STATE = {
    toggle: false,
    mode: 'image',
    channel: null,
    msg: '',
    embed: {
        content: '', title: '', description: '', color: '#5865F2',
        authorName: '', authorIcon: '', thumbnail: '', image: '',
        footerText: '', footerIcon: '', fields: []
    },
    text: { text: 'Welcome to server', x: 160, y: 191, s: 24, c: '#FFFFFF' },
    user: { x: 223, y: 164, s: 24, c: '#FFFFFF' },
    avatar: { x: 185, y: 29, sx: 120, sy: 120 },
    back: { url: null, w: 500, h: 250 }
};
const WELCOME_CANVAS_MIN_WIDTH = 200;
const WELCOME_CANVAS_MAX_WIDTH = 4096;
const WELCOME_CANVAS_MIN_HEIGHT = 200;
const WELCOME_CANVAS_MAX_HEIGHT = 4096;
const WELCOME_UPLOAD_ENDPOINT = '/api/uploads/imgbb';
const WELCOME_UPLOAD_MAX_SIZE = 8 * 1024 * 1024; // 8 MB
const WELCOME_AVATAR_MIN_SIZE = 80;
const WELCOME_AVATAR_MAX_SIZE = 960;
const WELCOME_FONT_MIN = 12;
const WELCOME_FONT_MAX = 240;
const EMBED_MEDIA_UPLOAD_ENDPOINT = WELCOME_UPLOAD_ENDPOINT;
const EMBED_MEDIA_MAX_SIZE = WELCOME_UPLOAD_MAX_SIZE;
const ROLE_SETTINGS_FIELDS = [
    {
        key: 'mute_role',
        label: 'Mute role',
        hint: 'Assigned to members when a text mute is applied.'
    },
    {
        key: 'pris_role',
        label: 'Prison role',
        hint: 'Used for members placed in the prison system.'
    },
    {
        key: 'here_role',
        label: '@here role',
        hint: 'Role mentioned for here-style announcements.'
    },
    {
        key: 'live_role',
        label: 'Live role',
        hint: 'Granted when the live command highlights a member.'
    },
    {
        key: 'pic_role',
        label: 'Pictures role',
        hint: 'Used to gate image/picture commands.'
    },
    {
        key: 'auto_role',
        label: 'Auto role',
        hint: 'Automatically applied to new members on join.'
    }
];

const ROLE_REASON_COMMANDS = [
    {
        key: 'ban',
        label: 'Ban reasons',
        description: 'Visible when staff use the ban command. Helps set consistent messaging and timing.'
    },
    {
        key: 'mute',
        label: 'Text mute reasons',
        description: 'Preset durations for chat mutes so moderators can act quickly.'
    },
    {
        key: 'prison',
        label: 'Prison reasons',
        description: 'Guided reasons for sending members to the prison system.'
    },
    {
        key: 'vmute',
        label: 'Voice mute reasons',
        description: 'Voice mute presets that mirror your moderation policy.'
    }
];

const REASON_TEXT_MAX_LENGTH = 16;
const REASON_AMOUNT_MIN = 1;
const REASON_AMOUNT_MAX = 365;
const REASON_UNIT_OPTIONS = [
    { value: 'm', label: 'Minutes' },
    { value: 'h', label: 'Hours' },
    { value: 'd', label: 'Days' },
];

const REASON_UNIT_LABELS = {
    m: 'minute',
    h: 'hour',
    d: 'day'
};

ROLE_REASON_COMMANDS.forEach(({ key }) => {
    roleReasonsDrafts[key] = createDefaultReasonDraft();
});

function coerceInlineFlag(value) {
    if (typeof value === 'boolean') {
        return value;
    }
    if (typeof value === 'number') {
        return value === 1;
    }
    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        if (!normalized) {
            return false;
        }
        if (['false', '0', 'no', 'off', 'break', 'block'].includes(normalized)) {
            return false;
        }
        return ['true', '1', 'yes', 'on', 'inline'].includes(normalized);
    }
    return false;
}

const PROTECTION_LIMIT_MIN = 1;
const PROTECTION_LIMIT_MAX = 10;

const PROTECTION_LIMIT_FIELDS = [
    {
        key: 'banLimit',
        label: 'Ban limit',
        hint: 'Maximum bans allowed before the automatic action triggers. (1-10)',
        icon: 'gavel',
        logChannelKey: 'banLogChannel',
        enabledKey: 'banLimitEnabled',
        actionKey: 'banAction',
        priority: 'high',
        modalTitle: 'Bans',
        modalSubtitle: 'Punish when too many members are banned in a short window.'
    },
    {
        key: 'kickLimit',
        label: 'Kick limit',
        hint: 'Maximum kicks allowed before the automatic action triggers. (1-10)',
        icon: 'boot',
        logChannelKey: 'kickLogChannel',
        enabledKey: 'kickLimitEnabled',
        actionKey: 'kickAction',
        priority: 'high',
        modalTitle: 'Kicks',
        modalSubtitle: 'Punish when too many members are kicked in a short window.'
    },
    {
        key: 'rolesCreateLimit',
        label: 'Role create limit',
        hint: 'Creates allowed within the window before protections react. (1-10)',
        icon: 'role-plus',
        logChannelKey: 'rolesCreateLogChannel',
        enabledKey: 'rolesCreateLimitEnabled',
        actionKey: 'rolesCreateAction',
        priority: 'standard',
        modalTitle: 'Role creation',
        modalSubtitle: 'Punish when too many roles are created in a short window.'
    },
    {
        key: 'rolesDeleteLimit',
        label: 'Role delete limit',
        hint: 'Deletes allowed within the window before protections react. (1-10)',
        icon: 'role-minus',
        logChannelKey: 'rolesDeleteLogChannel',
        enabledKey: 'rolesDeleteLimitEnabled',
        actionKey: 'rolesDeleteAction',
        priority: 'critical',
        secondaryTo: 'disdrole',
        modalTitle: 'Role deletion',
        modalSubtitle: 'Punish when too many roles are deleted in a short window.'
    },
    {
        key: 'channelsCreateLimit',
        label: 'Channel create limit',
        hint: 'Channel creations allowed before the automatic action triggers. (1-10)',
        icon: 'channel-plus',
        logChannelKey: 'channelsCreateLogChannel',
        enabledKey: 'channelsCreateLimitEnabled',
        actionKey: 'channelsCreateAction',
        priority: 'standard',
        modalTitle: 'Channel creation',
        modalSubtitle: 'Punish when too many channels are created in a short window.'
    },
    {
        key: 'channelsDeleteLimit',
        label: 'Channel delete limit',
        hint: 'Channel deletions allowed before the automatic action triggers. (1-10)',
        icon: 'channel-minus',
        logChannelKey: 'channelsDeleteLogChannel',
        enabledKey: 'channelsDeleteLimitEnabled',
        actionKey: 'channelsDeleteAction',
        priority: 'critical',
        secondaryTo: 'disdchannel',
        modalTitle: 'Channel deletion',
        modalSubtitle: 'Punish when too many channels are deleted in a short window.'
    },
    {
        key: 'mentionLimit',
        label: 'Mass-mention limit',
        hint: 'Maximum users/roles mentioned in a single message before it is removed and the automatic action triggers. (1-10)',
        icon: 'at-sign',
        logChannelKey: 'mentionLogChannel',
        enabledKey: 'antiMention',
        actionKey: 'mentionAction',
        priority: 'high',
        modalTitle: 'Mass mentions',
        modalSubtitle: 'Punish when a single message mentions too many users or roles.'
    },
    {
        key: 'webhooksCreateLimit',
        label: 'Webhook create limit',
        hint: 'Webhook creations allowed within the window before protections react. (1-10)',
        icon: 'webhook',
        logChannelKey: 'webhooksCreateLogChannel',
        enabledKey: 'webhooksCreateLimitEnabled',
        actionKey: 'webhooksCreateAction',
        priority: 'critical',
        modalTitle: 'Webhook creation',
        modalSubtitle: 'Punish when too many webhooks are created in a short window.'
    },
    {
        key: 'messageRepeatLimit', label: 'Repeated messages',
        hint: 'Act when the same message is repeated rapidly in a channel.', icon: 'at-sign',
        enabledKey: 'messageRepeatEnabled', actionKey: 'messageRepeatAction', logChannelKey: 'messageRepeatLogChannel', priority: 'high',
        textGuard: true,
        hasIgnoreList: true, ignoreKey: 'messageRepeat', deleteMessageKey: 'messageRepeatDeleteMessage', ignoreLabel: 'repeated-message checks',
        modalTitle: 'Repeated messages', modalSubtitle: 'Set how many matching messages are allowed within 8 seconds.'
    },
    {
        key: 'emojiSpamLimit', label: 'Emoji spam',
        hint: 'Act when a message contains too many custom or Unicode emojis.', icon: 'at-sign',
        enabledKey: 'emojiSpamEnabled', actionKey: 'emojiSpamAction', logChannelKey: 'emojiSpamLogChannel', priority: 'high',
        textGuard: true,
        hasIgnoreList: true, ignoreKey: 'emojiSpam', deleteMessageKey: 'emojiSpamDeleteMessage', ignoreLabel: 'emoji-spam checks',
        modalTitle: 'Emoji spam', modalSubtitle: 'Set the maximum emoji count allowed in one message.'
    },
    {
        key: 'stickerSpamLimit', label: 'Sticker spam',
        hint: 'Act when too many stickers are sent in a short time.', icon: 'at-sign',
        enabledKey: 'stickerSpamEnabled', actionKey: 'stickerSpamAction', logChannelKey: 'stickerSpamLogChannel', priority: 'high',
        textGuard: true,
        hasIgnoreList: true, ignoreKey: 'stickerSpam', deleteMessageKey: 'stickerSpamDeleteMessage', ignoreLabel: 'sticker-spam checks',
        modalTitle: 'Sticker spam', modalSubtitle: 'Set how many stickers are allowed within 8 seconds.'
    }
];

const PROTECTION_INSTANT_FIELDS = [
    {
        key: 'antibot',
        label: 'Bot Add',
        hint: 'Instantly punish when a new bot is added to the server.',
        icon: 'bot',
        actionKey: 'antibotAction',
        logChannelKey: 'antibotLogChannel',
        modalTitle: 'Bot Add',
        modalSubtitle: 'Choose what happens when a new bot joins the server.',
        hasIgnoreList: true,
        ignoreLabel: 'bots',
        priority: 'critical'
    },
    {
        key: 'disadmin',
        label: 'Give Administration Role',
        hint: 'Instantly punish when someone grants administrator permissions to a role.',
        icon: 'user-cog',
        actionKey: 'disadminAction',
        logChannelKey: 'disadminLogChannel',
        modalTitle: 'Give Administration Role',
        modalSubtitle: 'Choose what happens when administrator permissions are granted to a role.',
        hasIgnoreList: true,
        ignoreLabel: 'admin grants',
        priority: 'critical'
    },
    {
        key: 'disdrole',
        label: 'Role deletion recovery',
        hint: 'Immediately restore a deleted role. Repeated-delete escalation is available in this safeguard.',
        icon: 'shield',
        actionKey: 'disdroleAction',
        logChannelKey: 'disdroleLogChannel',
        modalTitle: 'Role Delete Protection',
        modalSubtitle: 'Choose what happens to the executor when a role is deleted.',
        hasIgnoreList: true,
        ignoreLabel: 'role deletes',
        priority: 'critical',
        relatedLimitKey: 'rolesDeleteLimit'
    },
    {
        key: 'disdchannel',
        label: 'Channel deletion recovery',
        hint: 'Immediately restore a deleted channel. Repeated-delete escalation is available in this safeguard.',
        icon: 'trash2',
        actionKey: 'disdchannelAction',
        logChannelKey: 'disdchannelLogChannel',
        modalTitle: 'Channel Delete Protection',
        modalSubtitle: 'Choose what happens to the executor when a channel is deleted.',
        hasIgnoreList: true,
        ignoreLabel: 'channel deletes',
        priority: 'critical',
        relatedLimitKey: 'channelsDeleteLimit'
    },
    {
        key: 'disupserver',
        label: 'Server Update Lock',
        hint: 'Instantly punish when the server name, icon, or vanity URL is changed.',
        icon: 'pen-line',
        actionKey: 'disupserverAction',
        logChannelKey: 'disupserverLogChannel',
        modalTitle: 'Server Update Lock',
        modalSubtitle: 'Choose what happens when the server name, icon, or vanity URL changes.',
        hasIgnoreList: true,
        ignoreLabel: 'server updates',
        priority: 'high'
    },
    {
        key: 'antilink',
        label: 'Anti-link filter',
        hint: 'Instantly remove suspicious invite or phishing links from messages.',
        icon: 'link2',
        actionKey: 'antilinkAction',
        logChannelKey: 'antilinkLogChannel',
        modalTitle: 'Anti-link filter',
        modalSubtitle: 'Choose what happens to a member who posts a suspicious link.',
        hasIgnoreList: true,
        ignoreLabel: 'the link filter',
        hasTargetChannels: true,
        priority: 'high'
    }
];

function getIgnoreFieldKeys(featureKey) {
    return {
        roles: `${featureKey}IgnoreRoles`,
        channels: `${featureKey}IgnoreChannels`,
        categories: `${featureKey}IgnoreCategories`
    };
}

const PROTECTION_BOOLEAN_FIELDS = [
    {
        key: 'toggle',
        label: 'Enable protections',
        hint: 'Master switch for all automated safeguards.',
        primary: true
    },
    {
        key: 'antilink',
        label: 'Anti-link filter',
        hint: 'Block suspicious invite or phishing links automatically.'
    },
    {
        key: 'antibot',
        label: 'Anti-bot joins',
        hint: 'Stop unknown bots from gaining access without approval.'
    },
    {
        key: 'antiMention',
        label: 'Anti mass-mention',
        hint: 'Delete messages that mention more users/roles than the configured limit and punish the sender.'
    },
    {
        key: 'disadmin',
        label: 'Block admin grants',
        hint: 'Prevent sudden assignment of administrator privileges.'
    },
    {
        key: 'disdchannel',
        label: 'Protect channels',
        hint: 'Watch for malicious channel deletions or creations.'
    },
    {
        key: 'disdrole',
        label: 'Protect roles',
        hint: 'Guard against mass role removal or edits.'
    },
    {
        key: 'disupserver',
        label: 'Lock server updates',
        hint: 'Stop rapid server configuration changes.'
    }
];

const PROTECTION_ACTION_OPTIONS = [
    {
        value: 'none',
        label: 'No automatic action',
        description: 'Record the incident without punishing the executor.'
    },
    {
        value: 'ban',
        label: 'Ban from server',
        description: 'Ban the executor once a limit is exceeded.'
    },
    {
        value: 'kick',
        label: 'Kick from server',
        description: 'Kick the executor when they hit the configured limit.'
    },
    {
        value: 'remove_perms',
        label: 'Remove all moderate permissions from user roles',
        description: 'Strip the executor of dangerous permissions when limits are exceeded.'
    },
    {
        value: 'remove_role',
        label: 'Remove all moderate roles from user',
        description: 'Remove the offender’s managed role when a limit is exceeded.'
    },
    {
        value: 'timeout',
        label: 'Timeout member',
        description: 'Apply a Discord timeout for the configured duration.'
    },
    {
        value: 'mute',
        label: 'Mute member',
        description: 'Apply the muted role/state for the configured duration.'
    },
    { value: 'warn', label: 'Warn member', description: 'Send a direct warning and record the incident.' },
    { value: 'delete_message', label: 'Delete message', description: 'Remove only the triggering message.' },
    { value: 'jail', label: 'Jail member', description: 'Apply the prison role for the configured duration.' }
];

const PROTECTION_DURATION_UNITS = [
    { value: 'minute', label: 'Minutes' },
    { value: 'hour', label: 'Hours' },
    { value: 'day', label: 'Days' },
    { value: 'week', label: 'Weeks' },
    { value: 'month', label: 'Months' }
];
const PROTECTION_DURATION_UNIT_VALUES = PROTECTION_DURATION_UNITS.map((unit) => unit.value);
const PROTECTION_TIMED_ACTIONS = new Set(['timeout', 'mute', 'jail']);
const PROTECTION_DURATION_MIN = 1;
const PROTECTION_DURATION_MAX = 1000;

function getDurationFieldKeys(definition) {
    const base = definition?.actionKey || 'action';
    return {
        value: `${base}Duration`,
        unit: `${base}DurationUnit`
    };
}

function sanitizeProtectionDurationValue(value, fallback) {
    const baseline = typeof fallback === 'number' && Number.isFinite(fallback) ? fallback : 10;
    if (value === null || value === undefined || value === '') return baseline;
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
        const rounded = Math.round(numeric);
        if (!Number.isNaN(rounded)) {
            return Math.min(PROTECTION_DURATION_MAX, Math.max(PROTECTION_DURATION_MIN, rounded));
        }
    }
    return baseline;
}

function sanitizeProtectionDurationUnit(value, fallback = 'minute') {
    const normalized = typeof value === 'string' ? value.toLowerCase() : '';
    return PROTECTION_DURATION_UNIT_VALUES.includes(normalized) ? normalized : fallback;
}

const PROTECTION_DURATION_SHORT_UNITS = Object.freeze({
    minute: 'm',
    hour: 'h',
    day: 'd',
    week: 'w',
    month: 'M'
});
const PROTECTION_DURATION_MS = Object.freeze({
    minute: 60 * 1000,
    hour: 60 * 60 * 1000,
    day: 24 * 60 * 60 * 1000,
    week: 7 * 24 * 60 * 60 * 1000,
    month: 30 * 24 * 60 * 60 * 1000
});

function formatProtectionCompactDuration(value, unit) {
    const safeValue = sanitizeProtectionDurationValue(value, 10);
    const safeUnit = sanitizeProtectionDurationUnit(unit, 'minute');
    return `${safeValue}${PROTECTION_DURATION_SHORT_UNITS[safeUnit] || 'm'}`;
}

function parseProtectionCompactDuration(value, fallbackValue = 10, fallbackUnit = 'minute') {
    const input = String(value || '').trim();
    const match = input.match(/^(\d{1,4})\s*([mhdwM])$/);
    if (!match) return null;
    const units = { m: 'minute', h: 'hour', d: 'day', w: 'week', M: 'month' };
    return {
        value: sanitizeProtectionDurationValue(match[1], fallbackValue),
        unit: sanitizeProtectionDurationUnit(units[match[2]], fallbackUnit)
    };
}

const PROTECTION_DEFAULT_STATE = {
    action: 'none',
    warnEscalations: {},
    toggle: false,
    antilink: false,
    antibot: false,
    antiMention: false,
    disadmin: false,
    disdchannel: false,
    disdrole: false,
    disupserver: false,
    banLimit: 5,
    kickLimit: 5,
    rolesCreateLimit: 5,
    rolesDeleteLimit: 5,
    channelsCreateLimit: 5,
    channelsDeleteLimit: 5,
    mentionLimit: 5,
    webhooksCreateLimit: 5,
    messageRepeatLimit: 4,
    emojiSpamLimit: 8,
    stickerSpamLimit: 3,
    banLogChannel: null,
    kickLogChannel: null,
    rolesCreateLogChannel: null,
    rolesDeleteLogChannel: null,
    channelsCreateLogChannel: null,
    channelsDeleteLogChannel: null,
    mentionLogChannel: null,
    webhooksCreateLogChannel: null,
    banLimitEnabled: true,
    kickLimitEnabled: true,
    rolesCreateLimitEnabled: true,
    rolesDeleteLimitEnabled: true,
    channelsCreateLimitEnabled: true,
    channelsDeleteLimitEnabled: true,
    webhooksCreateLimitEnabled: true,
    messageRepeatEnabled: false,
    emojiSpamEnabled: false,
    stickerSpamEnabled: false,
    messageRepeatDeleteMessage: true,
    emojiSpamDeleteMessage: true,
    stickerSpamDeleteMessage: true,
    banAction: 'ban',
    kickAction: 'kick',
    rolesCreateAction: 'none',
    rolesDeleteAction: 'none',
    channelsCreateAction: 'none',
    channelsDeleteAction: 'none',
    mentionAction: 'none',
    webhooksCreateAction: 'none',
    antibotAction: 'kick',
    disadminAction: 'none',
    disdroleAction: 'none',
    disdchannelAction: 'none',
    disupserverAction: 'none',
    antilinkAction: 'none',
    antilinkTargetChannels: [],
    messageRepeatAction: 'delete_message',
    emojiSpamAction: 'delete_message',
    stickerSpamAction: 'delete_message',
    antibotLogChannel: null,
    disadminLogChannel: null,
    disdroleLogChannel: null,
    disdchannelLogChannel: null,
    disupserverLogChannel: null,
    antilinkLogChannel: null
};

PROTECTION_INSTANT_FIELDS.forEach((definition) => {
    if (!definition.hasIgnoreList) return;
    const { roles, channels, categories } = getIgnoreFieldKeys(definition.key);
    PROTECTION_DEFAULT_STATE[roles] = [];
    PROTECTION_DEFAULT_STATE[channels] = [];
    PROTECTION_DEFAULT_STATE[categories] = [];
});

[...PROTECTION_LIMIT_FIELDS, ...PROTECTION_INSTANT_FIELDS].forEach((definition) => {
    if (!definition.actionKey) return;
    const { value, unit } = getDurationFieldKeys(definition);
    PROTECTION_DEFAULT_STATE[value] = 10;
    PROTECTION_DEFAULT_STATE[unit] = 'minute';
});

const NEW_ACCOUNTS_MIN_DAYS = 1;
const NEW_ACCOUNTS_MAX_DAYS = 200;
const NEW_ACCOUNTS_DEFAULT_STATE = {
    altToggle: false,
    altDays: 7,
    altModlog: null,
    allowedAltsInput: '',
    altAction: 'none'
};

const NEW_ACCOUNTS_ACTION_OPTIONS = [
    {
        value: 'none',
        label: 'No automatic action',
        description: 'Log the join but allow the account to stay if they pass manual review.'
    },
    {
        value: 'ban',
        label: 'Ban instantly',
        description: 'Deny access the moment an account younger than the threshold joins.'
    },
    {
        value: 'kick',
        label: 'Kick on join',
        description: 'Remove the account and let them rejoin once they age past the limit.'
    },
    {
        value: 'prison',
        label: 'Send to prison (@new)',
        description: 'Auto-assign the @new prison role so staff can investigate safely.'
    }
];

function cloneRoleSettingsState(source = {}) {
    const next = {};
    ROLE_SETTINGS_FIELDS.forEach(({ key }) => {
        const value = source[key];
        next[key] = typeof value === 'string' && value.trim() ? value.trim() : null;
    });
    return next;
}

function cloneRoleReasonsState(source = {}) {
    const next = {};
    ROLE_REASON_COMMANDS.forEach(({ key }) => {
        const list = Array.isArray(source[key]) ? source[key] : [];
        next[key] = list
            .map((entry) => {
                const reason = typeof entry?.reason === 'string'
                    ? entry.reason.trim()
                    : String(entry?.reason ?? '').trim();
                const time = typeof entry?.time === 'string'
                    ? entry.time.trim()
                    : String(entry?.time ?? '').trim();
                return { reason, time };
            })
            .filter((entry) => entry.reason.length > 0);
    });
    return next;
}

function serializeRoleReasonsState(state = {}) {
    const snapshot = ROLE_REASON_COMMANDS.map(({ key }) => {
        const list = Array.isArray(state[key]) ? state[key] : [];
        return {
            key,
            items: list.map((entry) => ({
                reason: entry.reason || '',
                time: entry.time || ''
            }))
        };
    });
    return JSON.stringify(snapshot);
}

function createDefaultReasonDraft(overrides = {}) {
    return {
        reason: '',
        amount: 10,
        unit: 'm',
        editIndex: null,
        feedback: '',
        feedbackTone: 'neutral',
        ...overrides
    };
}

function resetRoleReasonsDrafts({ useExistingState = false } = {}) {
    ROLE_REASON_COMMANDS.forEach(({ key }) => {
        const base = createDefaultReasonDraft();
        if (useExistingState && Array.isArray(roleReasonsState?.[key]) && roleReasonsState[key].length) {
            const parsed = parseDurationValue(roleReasonsState[key][0]?.time);
            base.amount = parsed.amount;
            base.unit = parsed.unit;
        }
        roleReasonsDrafts[key] = base;
    });
}

function clampReasonAmount(value) {
    if (!Number.isFinite(value)) {
        return REASON_AMOUNT_MIN;
    }
    if (value < REASON_AMOUNT_MIN) return REASON_AMOUNT_MIN;
    if (value > REASON_AMOUNT_MAX) return REASON_AMOUNT_MAX;
    return value;
}

function parseDurationValue(value) {
    const fallback = { amount: 10, unit: 'm', valid: false };
    if (!value) {
        return fallback;
    }
    const match = String(value).trim().toLowerCase().match(/^(\d+)(m|h|d)$/);
    if (!match) {
        return fallback;
    }
    const amount = clampReasonAmount(Number.parseInt(match[1], 10));
    const unit = match[2] || 'm';
    return { amount, unit, valid: true };
}

function formatDurationLabel(time = '') {
    if (!time) {
        return 'No duration';
    }
    const parsed = parseDurationValue(time);
    if (!parsed.valid) {
        return time;
    }
    const unitLabel = REASON_UNIT_LABELS[parsed.unit] || parsed.unit;
    const plural = parsed.amount === 1 ? '' : 's';
    return `${parsed.amount} ${unitLabel}${plural}`;
}

function formatReasonLabelMultiline(text = '', chunkSize = 5) {
    const raw = text == null ? '' : String(text);
    const normalized = raw.trim();
    if (!normalized) {
        return '—';
    }

    const parsedSize = Number(chunkSize);
    const size = Number.isFinite(parsedSize) && parsedSize > 0 ? Math.floor(parsedSize) : 5;
    const safeSize = size || 5;

    const segments = [];
    for (let index = 0; index < normalized.length; index += safeSize) {
        segments.push(normalized.slice(index, index + safeSize));
    }

    return segments.map((segment) => escapeHtml(segment)).join('<br>');
}

function setRoleReasonsFeedback(message = '', tone = 'neutral') {
    if (!roleReasonsFeedback) return;
    roleReasonsFeedback.textContent = message;
    roleReasonsFeedback.classList.remove('success', 'error');
    if (tone === 'success') {
        roleReasonsFeedback.classList.add('success');
    } else if (tone === 'error') {
        roleReasonsFeedback.classList.add('error');
    }
}

function setReasonCardFeedback(commandKey, message = '', tone = 'neutral') {
    const draft = roleReasonsDrafts[commandKey];
    if (!draft) return;
    draft.feedback = message;
    draft.feedbackTone = tone;
    applyReasonCardFeedbackDom(commandKey);
}

function applyReasonCardFeedbackDom(commandKey) {
    if (!roleReasonsContainer) return;
    const draft = roleReasonsDrafts[commandKey];
    const card = roleReasonsContainer.querySelector(`[data-reason-card="${commandKey}"]`);
    if (!card) return;
    const feedbackEl = card.querySelector('[data-reason-feedback]');
    if (!feedbackEl) return;
    feedbackEl.textContent = draft?.feedback || '';
    feedbackEl.classList.remove('success', 'error');
    if (draft?.feedbackTone === 'success') {
        feedbackEl.classList.add('success');
    } else if (draft?.feedbackTone === 'error') {
        feedbackEl.classList.add('error');
    }
}

function renderReasonCard(meta, items = [], draft = createDefaultReasonDraft()) {
    const amount = clampReasonAmount(Number.parseInt(draft.amount, 10) || REASON_AMOUNT_MIN);
    const unit = REASON_UNIT_OPTIONS.some((option) => option.value === draft.unit) ? draft.unit : 'm';
    const feedbackClass = draft.feedbackTone && draft.feedbackTone !== 'neutral'
        ? ` ${draft.feedbackTone}`
        : '';

    const durationOptions = REASON_UNIT_OPTIONS.map((option) => `
            <option value="${option.value}" ${option.value === unit ? 'selected' : ''}>${escapeHtml(option.label)}</option>
        `).join('');

    const rows = items.length
        ? items.map((entry, index) => {
            const reasonLabel = formatReasonLabelMultiline(entry.reason, 5);
            const durationLabel = formatDurationLabel(entry.time);
            return `
                <tr data-reason-index="${index}">
                    <td><span class="reason-table__reason">${reasonLabel}</span></td>
                    <td>
                        <span class="reason-table__duration">${escapeHtml(durationLabel)}</span>
                        ${entry.time ? `<span class="command-hint" style="display:block; margin-top:0.25rem;">${escapeHtml(entry.time)}</span>` : ''}
                    </td>
                    <td>
                        <button type="button" class="command-button ghost" data-action="edit">Edit</button>
                        <button type="button" class="command-button" data-action="delete">Delete</button>
                    </td>
                </tr>
            `;
        }).join('')
        : '<tr><td colspan="3" class="empty-row">No presets yet.</td></tr>';

    const draftLabel = draft.editIndex !== null ? 'Update reason' : 'Add reason';

    return `
        <article class="reason-card" data-reason-card="${meta.key}">
            <div class="reason-card__header">
                <h4>${escapeHtml(meta.label)}</h4>
                <p>${escapeHtml(meta.description)}</p>
            </div>
            <form class="reason-form" data-reason-form>
                <div class="reason-form__fields">
                    <div>
                        <label for="reason-${meta.key}-text">Reason text</label>
                        <input id="reason-${meta.key}-text" data-reason-input="text" type="text" maxlength="${REASON_TEXT_MAX_LENGTH}" value="${escapeHtml(draft.reason)}" placeholder="Reason" required>
                    </div>
                    <div class="reason-duration">
                        <label for="reason-${meta.key}-amount">Duration</label>
                        <div class="reason-duration__controls" data-reason-duration>
                            <button type="button" class="reason-stepper" data-action="decrement" aria-label="Decrease duration">−</button>
                            <input id="reason-${meta.key}-amount" data-reason-input="amount" type="number" min="${REASON_AMOUNT_MIN}" max="${REASON_AMOUNT_MAX}" value="${amount}" required>
                            <button type="button" class="reason-stepper" data-action="increment" aria-label="Increase duration">+</button>
                            <select id="reason-${meta.key}-unit" data-reason-input="unit">
                                ${durationOptions}
                            </select>
                        </div>
                    </div>
                </div>
                <div class="reason-form__actions">
                    ${draft.editIndex !== null ? '<button type="button" class="command-button" data-action="cancel-edit">Cancel</button>' : ''}
                    <button type="button" class="command-button primary" data-action="submit">${draftLabel}</button>
                </div>
                <div class="reason-card__feedback${feedbackClass}" data-reason-feedback>${escapeHtml(draft.feedback || '')}</div>
            </form>
            <div class="reason-table-wrapper">
                <table class="reason-table">
                    <thead>
                        <tr>
                            <th>Reason</th>
                            <th>Duration</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                </table>
            </div>
        </article>
    `;
}

function renderRoleReasons() {
    if (!roleReasonsContainer) return;

    if (!roleReasonsState) {
        roleReasonsContainer.innerHTML = '<div class="empty-state">Reason presets will appear here once loaded.</div>';
        return;
    }

    const cards = ROLE_REASON_COMMANDS.map((meta) => {
        const items = roleReasonsState?.[meta.key] || [];
        const draft = roleReasonsDrafts[meta.key] || createDefaultReasonDraft();
        return renderReasonCard(meta, items, draft);
    }).join('');

    roleReasonsContainer.innerHTML = cards || '<div class="empty-state">No reason presets configured yet.</div>';
}

// -----------------------------------------------------------------------------
// Embed builder helpers
// -----------------------------------------------------------------------------

function createEmptyEmbedDraft() {
    return {
        id: null,
        name: 'Untitled embed',
        message: '',
        embed: {
            enabled: false,
            title: '',
            description: '',
            color: EMBED_COLOR_FALLBACK,
            footerText: '',
            footerIcon: '',
            authorName: '',
            authorIcon: '',
            thumbnail: '',
            image: '',
            fields: []
        },
        buttons: [],
        selectMenus: [],
        lastMessage: {}
    };
}

function normalizeReplyEmbed(embed) {
    const draft = { ...REPLY_EMBED_DEFAULT, fields: [] };
    if (!embed || typeof embed !== 'object') {
        return { ...draft };
    }

    const normalized = {
        title: embed.title ? String(embed.title) : '',
        description: embed.description ? String(embed.description) : '',
        color: /^#?[0-9A-Fa-f]{6}$/.test(embed.color || '')
            ? embed.color.startsWith('#') ? embed.color : `#${embed.color}`
            : EMBED_COLOR_FALLBACK,
        footerText: embed.footerText ? String(embed.footerText) : '',
        footerIcon: embed.footerIcon ? String(embed.footerIcon) : '',
        authorName: embed.authorName ? String(embed.authorName) : '',
        authorIcon: embed.authorIcon ? String(embed.authorIcon) : '',
        thumbnail: embed.thumbnail ? String(embed.thumbnail) : '',
        image: embed.image ? String(embed.image) : '',
        fields: Array.isArray(embed.fields)
            ? embed.fields.slice(0, EMBED_FIELD_LIMIT).map((field) => ({
                name: field?.name ? String(field.name) : '',
                value: field?.value ? String(field.value) : '',
                inline: coerceInlineFlag(field?.inline)
            })).filter((field) => field.name || field.value)
            : []
    };

    return normalized;
}

function isReplyEmbedEmpty(embed) {
    if (!embed || typeof embed !== 'object') return true;
    const hasFields = Array.isArray(embed.fields) && embed.fields.some((field) => field?.name || field?.value);
    const hasMedia = Boolean(embed.thumbnail || embed.image || embed.footerIcon || embed.authorIcon);
    const hasCore = Boolean(embed.title || embed.description || embed.footerText || embed.authorName);
    return !(hasFields || hasMedia || hasCore);
}

function cloneEmbedBuilder(builder) {
    if (!builder) {
        return createEmptyEmbedDraft();
    }
    return JSON.parse(JSON.stringify(builder));
}

function normalizeEmbedBuilder(builder) {
    const draft = createEmptyEmbedDraft();
    if (!builder || typeof builder !== 'object') {
        return draft;
    }

    draft.id = builder.id || builder._id || null;
    draft.name = builder.name ? String(builder.name) : 'Untitled embed';
    draft.message = builder.message ? String(builder.message) : '';

    const embed = builder.embed && typeof builder.embed === 'object' ? builder.embed : {};
    draft.embed = {
        enabled: Boolean(embed.enabled),
        title: embed.title ? String(embed.title) : '',
        description: embed.description ? String(embed.description) : '',
        color: /^#?[0-9A-Fa-f]{6}$/.test(embed.color || '')
            ? embed.color.startsWith('#') ? embed.color : `#${embed.color}`
            : EMBED_COLOR_FALLBACK,
        footerText: embed.footerText ? String(embed.footerText) : '',
        footerIcon: embed.footerIcon ? String(embed.footerIcon) : '',
        authorName: embed.authorName ? String(embed.authorName) : '',
        authorIcon: embed.authorIcon ? String(embed.authorIcon) : '',
        thumbnail: embed.thumbnail ? String(embed.thumbnail) : '',
        image: embed.image ? String(embed.image) : '',
        fields: Array.isArray(embed.fields)
            ? embed.fields.slice(0, EMBED_FIELD_LIMIT).map((field) => ({
                name: field?.name ? String(field.name) : '',
                value: field?.value ? String(field.value) : '',
                inline: coerceInlineFlag(field?.inline)
            }))
            : []
    };

    const mapEmoji = (emoji) => {
        if (!emoji || typeof emoji !== 'object') return null;
        const id = emoji.id ? String(emoji.id) : '';
        const name = emoji.name ? String(emoji.name) : '';
        if (!id || !name) return null;
        return {
            id,
            name,
            animated: Boolean(emoji.animated)
        };
    };

    draft.buttons = Array.isArray(builder.buttons)
        ? builder.buttons.slice(0, EMBED_BUTTON_LIMIT).map((button) => {
            const normalized = {
                id: button.id || new Date().getTime().toString(16),
                label: button.label ? String(button.label) : 'Button',
                style: ['primary', 'success', 'danger', 'link', 'secondary'].includes(button.style)
                    ? button.style
                    : 'secondary',
                action: ['none', 'role', 'reply', 'link'].includes(button.action)
                    ? button.action
                    : button.action === 'channel'
                        ? 'reply'
                        : 'none',
                targetId: button.targetId ? String(button.targetId) : null,
                url: button.url ? String(button.url) : null,
                replyMessage: button.replyMessage ? String(button.replyMessage) : '',
                replyEmbed: normalizeReplyEmbed(button.replyEmbed),
                emoji: button.style === 'link' || button.action === 'link'
                    ? null
                    : mapEmoji(button.emoji)
            };
            enforceButtonDraftIntegrity(normalized);
            return normalized;
        })
        : [];

    draft.selectMenus = Array.isArray(builder.selectMenus)
        ? builder.selectMenus.slice(0, EMBED_SELECT_LIMIT).map((menu) => ({
            id: menu.id || new Date().getTime().toString(16),
            placeholder: menu.placeholder ? String(menu.placeholder) : 'Choose an option',
            minValues: Number.isFinite(Number(menu.minValues)) ? Number(menu.minValues) : 1,
            maxValues: Number.isFinite(Number(menu.maxValues)) ? Number(menu.maxValues) : 1,
            options: Array.isArray(menu.options)
                ? menu.options.slice(0, EMBED_SELECT_OPTIONS_LIMIT).map((option) => {
                    const normalized = {
                        id: option.id || crypto.randomUUID?.() || Math.random().toString(16).slice(2),
                        label: option.label ? String(option.label) : 'Option',
                        action: option.action === 'reply' ? 'reply' : option.action === 'channel' ? 'reply' : 'role',
                        targetId: option.targetId ? String(option.targetId) : null,
                        replyMessage: option.replyMessage ? String(option.replyMessage) : '',
                        replyEmbed: normalizeReplyEmbed(option.replyEmbed),
                        emoji: mapEmoji(option.emoji)
                    };
                    enforceSelectOptionDraftIntegrity(normalized);
                    return normalized;
                })
                : []
        }))
        : [];

    draft.lastMessage = builder.lastMessage && typeof builder.lastMessage === 'object'
        ? {
            channelId: builder.lastMessage.channelId || null,
            webhookId: builder.lastMessage.webhookId || null,
            webhookToken: builder.lastMessage.webhookToken || null,
            messageId: builder.lastMessage.messageId || null,
            lastSentAt: builder.lastMessage.lastSentAt || null
        }
        : {};

    return draft;
}

function enforceButtonDraftIntegrity(button) {
    if (!button) return;

    if (!['none', 'role', 'reply', 'link'].includes(button.action)) {
        button.action = button.action === 'channel' ? 'reply' : 'none';
    }

    if (button.style === 'link' && button.action !== 'link') {
        button.action = 'link';
    }

    if (button.action === 'link') {
        button.style = 'link';
        button.targetId = null;
        button.replyMessage = '';
        button.url = button.url ? String(button.url) : null;
        button.emoji = null;
        return;
    }

    if (button.style === 'link') {
        button.style = 'secondary';
    }

    if (button.action === 'role') {
        button.targetId = button.targetId ? String(button.targetId) : null;
    } else {
        button.targetId = null;
    }

    if (button.action === 'reply') {
        button.replyMessage = button.replyMessage ? String(button.replyMessage) : '';
        button.replyEmbed = normalizeReplyEmbed(button.replyEmbed);
    } else {
        button.replyMessage = '';
        button.replyEmbed = { ...REPLY_EMBED_DEFAULT };
    }

    if (button.style === 'link') {
        button.emoji = null;
    }

    button.url = null;
}

function enforceSelectOptionDraftIntegrity(option) {
    if (!option) return;
    const isReply = option.action === 'reply';
    option.action = isReply ? 'reply' : option.action === 'channel' ? 'reply' : 'role';
    if (option.action === 'role') {
        option.targetId = option.targetId ? String(option.targetId) : null;
    } else {
        option.targetId = null;
    }
    if (option.action === 'reply') {
        option.replyMessage = option.replyMessage ? String(option.replyMessage) : '';
        option.replyEmbed = normalizeReplyEmbed(option.replyEmbed);
    } else {
        option.replyMessage = '';
        option.replyEmbed = { ...REPLY_EMBED_DEFAULT };
    }
}

function sanitizeEmbedPathSegment(segment) {
    const arrayMatch = segment.match(/^(\w+)\[(\d+)\]$/);
    if (arrayMatch) {
        return {
            key: arrayMatch[1],
            index: Number(arrayMatch[2])
        };
    }
    return { key: segment, index: null };
}

function setEmbedDraftValue(path, rawValue, options = {}) {
    if (!embedBuilderDraft || !path) return;
    const segments = path.split('.');
    let target = embedBuilderDraft;

    for (let i = 0; i < segments.length; i += 1) {
        const { key, index } = sanitizeEmbedPathSegment(segments[i]);
        if (!(key in target)) {
            return;
        }

        if (index !== null) {
            if (!Array.isArray(target[key]) || !target[key][index]) {
                return;
            }
            if (i === segments.length - 1) {
                target[key][index] = rawValue;
            } else {
                target = target[key][index];
            }
        } else if (i === segments.length - 1) {
            target[key] = rawValue;
        } else {
            target = target[key];
        }
    }
}

function getEmbedDraftValue(path) {
    if (!embedBuilderDraft || !path) return null;
    const segments = path.split('.');
    let target = embedBuilderDraft;

    for (let i = 0; i < segments.length; i += 1) {
        const { key, index } = sanitizeEmbedPathSegment(segments[i]);
        if (!(key in target)) {
            return null;
        }

        if (index !== null) {
            const collection = target[key];
            if (!Array.isArray(collection) || collection[index] === undefined) {
                return null;
            }
            target = collection[index];
        } else {
            target = target[key];
        }

        if ((target === undefined || target === null) && i < segments.length - 1) {
            return null;
        }
    }

    return target;
}

function applyEmbedDraftUpdate(path, value, type = 'text') {
    if (!embedBuilderDraft) return;
    let nextValue = value;
    switch (type) {
        case 'boolean':
            nextValue = Boolean(value);
            break;
        case 'number': {
            const parsed = Number(value);
            nextValue = Number.isFinite(parsed) ? parsed : 0;
            break;
        }
        case 'color': {
            nextValue = /^#?[0-9A-Fa-f]{6}$/.test(value)
                ? value.startsWith('#') ? value : `#${value}`
                : EMBED_COLOR_FALLBACK;
            break;
        }
        default:
            nextValue = String(value ?? '');
    }

    setEmbedDraftValue(path, nextValue);

    const buttonStyleMatch = path.match(/^buttons\[(\d+)\]\.style$/);
    if (buttonStyleMatch && Array.isArray(embedBuilderDraft.buttons)) {
        const buttonIndex = Number(buttonStyleMatch[1]);
        const button = embedBuilderDraft.buttons[buttonIndex];
        if (button) {
            if (button.style !== 'link' && button.action === 'link') {
                button.action = 'none';
            }
            if (button.style === 'link') {
                button.action = 'link';
            }
        }
    }

    const buttonActionMatch = path.match(/^buttons\[(\d+)\]\.action$/);
    if (buttonActionMatch && Array.isArray(embedBuilderDraft.buttons)) {
        const buttonIndex = Number(buttonActionMatch[1]);
        const button = embedBuilderDraft.buttons[buttonIndex];
        if (button) {
            if (button.action === 'link') {
                button.style = 'link';
            } else if (button.style === 'link') {
                button.style = 'secondary';
            }
        }
    }

    const buttonFieldMatch = path.match(/^buttons\[(\d+)\]\./);
    if (buttonFieldMatch && Array.isArray(embedBuilderDraft.buttons)) {
        const buttonIndex = Number(buttonFieldMatch[1]);
        if (embedBuilderDraft.buttons[buttonIndex]) {
            enforceButtonDraftIntegrity(embedBuilderDraft.buttons[buttonIndex]);
        }
    }

    const optionFieldMatch = path.match(/^selectMenus\[(\d+)\]\.options\[(\d+)\]\./);
    if (optionFieldMatch && Array.isArray(embedBuilderDraft.selectMenus)) {
        const menuIndex = Number(optionFieldMatch[1]);
        const optionIndex = Number(optionFieldMatch[2]);
        const menu = embedBuilderDraft.selectMenus[menuIndex];
        if (menu && Array.isArray(menu.options) && menu.options[optionIndex]) {
            enforceSelectOptionDraftIntegrity(menu.options[optionIndex]);
        }
    }

    renderEmbedBuilderPreview();
    if (EMBED_MEDIA_FIELDS.has(path)) {
        updateEmbedMediaCard(path, nextValue);
        setEmbedMediaFeedback(path, '');
    }
    updateEmbedEditorFooter();
    return nextValue;
}

function isEmbedDraftDirty() {
    if (!embedBuilderDraft) return false;
    if (!embedBuilderBaseline) return true;
    return JSON.stringify(embedBuilderDraft) !== JSON.stringify(embedBuilderBaseline);
}

function formatRelativeTimestamp(value) {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function renderEmbedBuilderList() {
    if (!embedListContainer) return;

    if (!embedBuildersState.length) {
        embedListContainer.innerHTML = '<div class="empty-state">No embed builders yet. Create one to get started.</div>';
    } else {
        const rows = embedBuildersState.map((builder) => {
            const isActive = builder.id === embedBuilderActiveId;
            const lastSent = formatRelativeTimestamp(builder.lastMessage?.lastSentAt);
            const subtitleParts = [];
            if (builder.embed?.enabled) subtitleParts.push('Embed on');
            if (builder.buttons?.length) subtitleParts.push(`${builder.buttons.length} button${builder.buttons.length === 1 ? '' : 's'}`);
            if (builder.selectMenus?.length) subtitleParts.push(`${builder.selectMenus.length} select`);
            const subtitle = subtitleParts.length ? subtitleParts.join(' • ') : 'Message only';

            return `
                <article class="embed-builder-row${isActive ? ' embed-builder-row--active' : ''}" data-embed-action="select" data-embed-builder-id="${builder.id}">
                    <div class="embed-builder-row__meta">
                        <span class="embed-builder-row__title">${escapeHtml(builder.name || 'Untitled embed')}</span>
                        <span class="embed-builder-row__subtitle">${escapeHtml(subtitle)}${lastSent ? ` • Last sent ${escapeHtml(lastSent)}` : ''}</span>
                    </div>
                    <div class="embed-builder-row__actions" data-embed-action-root>
                        <button type="button" class="command-button ghost" data-embed-action="duplicate" data-embed-builder-id="${builder.id}">Duplicate</button>
                        <button type="button" class="command-button" data-embed-action="delete" data-embed-builder-id="${builder.id}">Delete</button>
                    </div>
                </article>
            `;
        }).join('');
        embedListContainer.innerHTML = rows;
    }

    if (embedCountLabel) {
        embedCountLabel.textContent = `${Math.min(embedBuildersState.length, EMBED_BUILDER_LIMIT)} / ${EMBED_BUILDER_LIMIT}`;
    }

    if (embedCreateButton) {
        embedCreateButton.disabled = embedBuildersState.length >= EMBED_BUILDER_LIMIT;
    }
}

function filterEmojiPicker(pickerElement, query = '') {
    if (!pickerElement) return;
    const grid = pickerElement.querySelector('[data-emoji-grid]');
    const emptyNotice = pickerElement.querySelector('[data-emoji-empty]');
    if (!grid) return;

    const normalized = query.trim().toLowerCase();
    let visible = 0;

    grid.querySelectorAll('.emoji-grid__item').forEach((item) => {
        const name = (item.dataset.emojiName || '').toLowerCase();
        const shouldShow = !normalized || name.includes(normalized);
        item.hidden = !shouldShow;
        if (shouldShow) {
            visible += 1;
        }
    });

    if (emptyNotice) {
        emptyNotice.hidden = visible > 0;
    }
}

function renderEmojiPicker(path, currentEmoji) {
    const emojis = Array.isArray(guildResources.emojis) ? guildResources.emojis : [];
    const selectedEmojiLabel = currentEmoji?.id && currentEmoji?.name
        ? `<img src="https://cdn.discordapp.com/emojis/${escapeHtml(currentEmoji.id)}.${currentEmoji.animated ? 'gif' : 'png'}" alt=":${escapeHtml(currentEmoji.name)}:" loading="lazy">`
        : '<span>🎫</span>';

    const items = emojis.map((emoji) => {
        const rawName = emoji?.name ? String(emoji.name) : 'emoji';
        const emojiId = escapeHtml(emoji.id);
        const emojiFormat = emoji.animated ? 'gif' : 'png';
        const emojiUrl = escapeHtml(emoji.url || `https://cdn.discordapp.com/emojis/${emojiId}.${emojiFormat}`);
        const displayName = escapeHtml(rawName);
        const dataName = escapeHtml(rawName.toLowerCase());
        return `
            <button type="button" class="emoji-grid__item" data-embed-action="choose-emoji" data-embed-path="${path}" data-emoji-id="${emojiId}" data-emoji-name="${dataName}" data-emoji-animated="${emoji.animated ? '1' : '0'}">
                <img src="${emojiUrl}" alt=":${displayName}:" loading="lazy">
                <span>${displayName}</span>
            </button>
        `;
    }).join('');

    return `
        <div class="emoji-picker emoji-picker--popover" data-embed-path="${path}" data-emoji-picker>
            <button type="button" class="emoji-picker__trigger" data-emoji-picker-toggle aria-label="Choose server emoji" title="Choose server emoji" ${emojis.length ? '' : 'disabled'}>${selectedEmojiLabel}</button>
            <div class="emoji-picker__dropdown hidden" data-emoji-picker-dropdown>
                <div class="emoji-picker__actions">
                    <input type="text" class="emoji-picker__search" placeholder="Search emoji" maxlength="32" data-emoji-search>
                    <button type="button" class="emoji-picker__clear" data-embed-action="clear-emoji" data-embed-path="${path}">Clear</button>
                </div>
                <div class="emoji-grid" data-emoji-grid>
                    ${items || '<p class="emoji-picker__empty">No server emojis available.</p>'}
                </div>
                <div class="emoji-picker__empty" data-emoji-empty hidden>No emojis match that search.</div>
            </div>
        </div>
    `;
}

function buildChannelOptions(selectedId = '') {
    if (!guildResources.channels?.length) return '<option value="">No channels</option>';
    return ['<option value="">Select channel</option>'].concat(
        guildResources.channels
            .filter((channel) => channel && (channel.type === 0 || channel.type === 5))
            .map((channel) => `<option value="${channel.id}" ${channel.id === selectedId ? 'selected' : ''}>#${escapeHtml(channel.name)}</option>`)
    ).join('');
}

function parseRolePermissions(value) {
    if (value === null || value === undefined) return 0n;
    try {
        return typeof value === 'bigint' ? value : BigInt(String(value));
    } catch (error) {
        return 0n;
    }
}

function roleHasModerationPrivileges(role) {
    if (!role) return false;
    const permissions = parseRolePermissions(role.permissions);
    if (permissions === 0n) return false;
    return MODERATION_PERMISSION_FLAGS.some((flag) => (permissions & flag) === flag);
}

function buildRoleOptions(selectedId = '') {
    const eligibleRoles = (guildResources.roles || [])
        .filter((role) => role && !role.managed)
        .filter((role) => !roleHasModerationPrivileges(role));

    if (!eligibleRoles.length) return '<option value="">No roles</option>';
    return ['<option value="">Select role</option>'].concat(
        eligibleRoles
            .map((role) => `<option value="${role.id}" ${role.id === selectedId ? 'selected' : ''}>${escapeHtml(role.name)}</option>`)
    ).join('');
}

function renderEmbedFieldEditor(field, index) {
    const inlineLabel = field.inline ? 'Inline' : 'Block';
    return `
        <article class="embed-block-card embed-block-card--field" data-embed-field-index="${index}">
            <header class="embed-block-card__header">
                <div class="embed-block-card__summary">
                    <span class="embed-block-card__eyebrow">Field ${index + 1}</span>
                    <h4 class="embed-block-card__title">${escapeHtml(field.name || 'Field title')}</h4>
                    <span class="embed-block-chip">${inlineLabel}</span>
                </div>
                <div class="embed-block-toolbar" role="group" aria-label="Field controls">
                    <button type="button" class="embed-block-toolbar__btn" data-icon="up" data-embed-action="move-field-up" data-embed-index="${index}" title="Move field up" aria-label="Move field up"><span aria-hidden="true"></span></button>
                    <button type="button" class="embed-block-toolbar__btn" data-icon="down" data-embed-action="move-field-down" data-embed-index="${index}" title="Move field down" aria-label="Move field down"><span aria-hidden="true"></span></button>
                    <button type="button" class="embed-block-toolbar__btn embed-block-toolbar__btn--danger" data-icon="remove" data-embed-action="remove-field" data-embed-index="${index}" title="Remove field" aria-label="Remove field"><span aria-hidden="true"></span></button>
                </div>
            </header>
            <div class="embed-block-card__body">
                <div class="embed-form-grid embed-form-grid--2">
                    <label class="embed-form-control">
                        <span class="embed-form-label">Title</span>
                        <input class="embed-input" type="text" maxlength="256" data-embed-field="embed.fields[${index}].name" value="${escapeHtml(field.name || '')}" required>
                    </label>
                    <label class="embed-form-control embed-form-control--inline">
                        <span class="embed-form-label">Display</span>
                        <button type="button" class="embed-inline-toggle ${field.inline ? 'is-active' : ''}" data-embed-action="toggle-field-inline" data-embed-index="${index}" aria-pressed="${field.inline ? 'true' : 'false'}">${inlineLabel}</button>
                    </label>
                </div>
                <label class="embed-form-control embed-form-control--stack">
                    <span class="embed-form-label">Value</span>
                    <textarea class="embed-input embed-input--textarea" rows="3" maxlength="1024" data-embed-field="embed.fields[${index}].value" placeholder="Field value supports up to 1024 characters" required>${escapeHtml(field.value || '')}</textarea>
                </label>
            </div>
        </article>
    `;
}

function renderButtonRow(button, index) {
    const styleLabels = {
        primary: 'Primary',
        secondary: 'Secondary',
        success: 'Success',
        danger: 'Danger',
        link: 'Link'
    };

    const actionLabels = {
        none: 'No action',
        role: 'Give role',
        reply: 'Reply with message',
        link: 'Open link'
    };

    const availableActions = button.style === 'link'
        ? ['link']
        : ['none', 'role', 'reply'];
    const actionDisabled = button.style === 'link';

    let targetFieldMarkup = '';
    if (button.action === 'role') {
        targetFieldMarkup = `
            <label class="embed-form-control">
                <span class="embed-form-label">Role</span>
                <select class="embed-input" data-embed-field="buttons[${index}].targetId" data-embed-role-select required>
                    ${buildRoleOptions(button.targetId)}
                </select>
            </label>
        `;
    } else if (button.action === 'link') {
        targetFieldMarkup = `
            <label class="embed-form-control">
                <span class="embed-form-label">URL</span>
                <input class="embed-input" type="url" data-embed-field="buttons[${index}].url" value="${escapeHtml(button.url || '')}" placeholder="https://..." required>
            </label>
        `;
    }

    const messageFieldMarkup = button.action === 'reply'
        ? `
            <label class="embed-form-control embed-form-control--stack">
                <span class="embed-form-label">Reply message <span class="embed-form-hint">Optional when embed is provided</span></span>
                <textarea class="embed-input embed-input--textarea" rows="2" maxlength="2000" data-embed-field="buttons[${index}].replyMessage" placeholder="Ephemeral reply shown after pressing this button">${escapeHtml(button.replyMessage || '')}</textarea>
            </label>
        `
        : '';

    const replyEmbedMarkup = button.action === 'reply'
        ? `
            <fieldset class="embed-reply-embed">
                <legend>Reply embed (optional)</legend>
                <div class="embed-reply-embed__actions">
                    <button type="button" class="command-button" data-embed-action="open-reply-embed" data-embed-path="buttons[${index}].replyEmbed">Edit embed</button>
                </div>

            </fieldset>
        `
        : '';

    const actionFields = [];
    if (targetFieldMarkup) {
        actionFields.push(`<div class="embed-form-grid embed-form-grid--1">${targetFieldMarkup}</div>`);
    }
    if (messageFieldMarkup) {
        actionFields.push(messageFieldMarkup);
    }

    const allowEmoji = button.style !== 'link';
    const emojiMarkup = allowEmoji
        ? `
                <div class="embed-form-control">
                    <span class="embed-form-label">Emoji</span>
                    ${renderEmojiPicker(`buttons[${index}].emoji`, button.emoji)}
                </div>
            `
        : `
                <div class="embed-form-control">
                    <span class="embed-form-label">Emoji</span>
                    <div class="embed-input embed-input--static">Not available for link buttons</div>
                </div>
            `;

    return `
        <article class="embed-block-card embed-block-card--button" data-embed-button-index="${index}">
            <header class="embed-block-card__header">
                <div class="embed-block-card__summary">
                    <span class="embed-block-card__eyebrow">Button ${index + 1}</span>
                    <h4 class="embed-block-card__title">${escapeHtml(button.label || 'New button')}</h4>
                    <span class="embed-block-chip">${styleLabels[button.style] || 'Secondary'}</span>
                </div>
                <div class="embed-block-toolbar" role="group" aria-label="Button controls">
                    <button type="button" class="embed-block-toolbar__btn" data-icon="up" data-embed-action="move-button-up" data-embed-index="${index}" title="Move button up" aria-label="Move button up"><span aria-hidden="true"></span></button>
                    <button type="button" class="embed-block-toolbar__btn" data-icon="down" data-embed-action="move-button-down" data-embed-index="${index}" title="Move button down" aria-label="Move button down"><span aria-hidden="true"></span></button>
                    <button type="button" class="embed-block-toolbar__btn embed-block-toolbar__btn--danger" data-icon="remove" data-embed-action="remove-button" data-embed-index="${index}" title="Remove button" aria-label="Remove button"><span aria-hidden="true"></span></button>
                </div>
            </header>
            <div class="embed-block-card__body">
                <div class="embed-form-grid embed-form-grid--3">
                    <label class="embed-form-control">
                        <span class="embed-form-label">Label</span>
                        <input class="embed-input" type="text" maxlength="80" data-embed-field="buttons[${index}].label" value="${escapeHtml(button.label || '')}" required>
                    </label>
                    <label class="embed-form-control">
                        <span class="embed-form-label">Style</span>
                        <select class="embed-input" data-embed-field="buttons[${index}].style">
                            ${['primary', 'secondary', 'success', 'danger', 'link'].map((style) => `<option value="${style}" ${button.style === style ? 'selected' : ''}>${styleLabels[style]}</option>`).join('')}
                        </select>
                    </label>
                    <label class="embed-form-control">
                        <span class="embed-form-label">Action</span>
                        <select class="embed-input" data-embed-field="buttons[${index}].action" ${actionDisabled ? 'disabled' : ''}>
                            ${availableActions.map((action) => `<option value="${action}" ${button.action === action ? 'selected' : ''}>${actionLabels[action]}</option>`).join('')}
                        </select>
                        ${actionDisabled ? '<span class="embed-form-hint">Link style buttons always open a URL.</span>' : ''}
                    </label>
                </div>
                ${actionFields.join('')}
                ${replyEmbedMarkup}
                ${emojiMarkup}
            </div>
        </article>
    `;
}

function renderSelectOption(option, menuIndex, optionIndex) {
    const targetField = option.action === 'role'
        ? `<label class="embed-form-control"><span class="embed-form-label">Role</span><select class="embed-input" data-embed-field="selectMenus[${menuIndex}].options[${optionIndex}].targetId" data-embed-role-select required>${buildRoleOptions(option.targetId)}</select></label>`
        : '';

    const replyField = option.action === 'reply'
        ? `
            <label class="embed-form-control embed-form-control--stack">
                <span class="embed-form-label">Reply message <span class="embed-form-hint">Optional when embed is provided</span></span>
                <textarea class="embed-input embed-input--textarea" rows="2" maxlength="2000" data-embed-field="selectMenus[${menuIndex}].options[${optionIndex}].replyMessage" placeholder="Ephemeral reply shown after choosing this option">${escapeHtml(option.replyMessage || '')}</textarea>
            </label>
        `
        : '';

    const replyEmbed = option.action === 'reply'
        ? `
            <fieldset class="embed-reply-embed">
                <legend>Reply embed (optional)</legend>
                <div class="embed-reply-embed__actions">
                    <button type="button" class="command-button" data-embed-action="open-reply-embed" data-embed-path="selectMenus[${menuIndex}].options[${optionIndex}].replyEmbed">Edit embed</button>
                </div>

            </fieldset>
        `
        : '';

    return `
        <article class="embed-option-card" data-embed-option-index="${optionIndex}">
            <header class="embed-option-card__header">
                <div class="embed-option-card__summary">
                    <span class="embed-option-card__eyebrow">Option ${optionIndex + 1}</span>
                    <h5 class="embed-option-card__title">${escapeHtml(option.label || 'Option')}</h5>
                </div>
                <button type="button" class="embed-block-toolbar__btn embed-block-toolbar__btn--danger" data-icon="remove" data-embed-action="remove-option" data-embed-menu-index="${menuIndex}" data-embed-option-index="${optionIndex}" title="Remove option" aria-label="Remove option"><span aria-hidden="true"></span></button>
            </header>
            <div class="embed-option-card__body">
                <div class="embed-form-grid embed-form-grid--3">
                    <label class="embed-form-control">
                        <span class="embed-form-label">Label</span>
                        <input class="embed-input" type="text" maxlength="100" data-embed-field="selectMenus[${menuIndex}].options[${optionIndex}].label" value="${escapeHtml(option.label || '')}" required>
                    </label>
                    <label class="embed-form-control">
                        <span class="embed-form-label">Action</span>
                        <select class="embed-input" data-embed-field="selectMenus[${menuIndex}].options[${optionIndex}].action">
                            <option value="role" ${option.action === 'role' ? 'selected' : ''}>Give role</option>
                            <option value="reply" ${option.action === 'reply' ? 'selected' : ''}>Reply with message</option>
                        </select>
                    </label>
                    ${targetField}
                </div>
                ${replyField}
                ${replyEmbed}
                <div class="embed-form-control">
                    <span class="embed-form-label">Emoji</span>
                    ${renderEmojiPicker(`selectMenus[${menuIndex}].options[${optionIndex}].emoji`, option.emoji)}
                </div>
            </div>
        </article>
    `;
}

function renderSelectMenu(menu, index) {
    const optionsHtml = menu.options && menu.options.length
        ? menu.options.map((option, optionIndex) => renderSelectOption(option, index, optionIndex)).join('')
        : '<div class="embed-empty-state embed-empty-state--inline">No options yet. Add at least one option.</div>';

    const addDisabled = menu.options.length >= EMBED_SELECT_OPTIONS_LIMIT;

    return `
        <article class="embed-block-card embed-block-card--select" data-embed-select-index="${index}">
            <header class="embed-block-card__header">
                <div class="embed-block-card__summary">
                    <span class="embed-block-card__eyebrow">Select menu ${index + 1}</span>
                    <h4 class="embed-block-card__title">${escapeHtml(menu.placeholder || 'Choose an option')}</h4>
                    <span class="embed-block-chip">${menu.options.length} option${menu.options.length === 1 ? '' : 's'}</span>
                </div>
                <div class="embed-block-toolbar" role="group" aria-label="Select menu controls">
                    <button type="button" class="embed-block-toolbar__btn" data-icon="up" data-embed-action="move-select-up" data-embed-index="${index}" title="Move select menu up" aria-label="Move select menu up"><span aria-hidden="true"></span></button>
                    <button type="button" class="embed-block-toolbar__btn" data-icon="down" data-embed-action="move-select-down" data-embed-index="${index}" title="Move select menu down" aria-label="Move select menu down"><span aria-hidden="true"></span></button>
                    <button type="button" class="embed-block-toolbar__btn embed-block-toolbar__btn--danger" data-icon="remove" data-embed-action="remove-select" data-embed-index="${index}" title="Remove select menu" aria-label="Remove select menu"><span aria-hidden="true"></span></button>
                </div>
            </header>
            <div class="embed-block-card__body">
                <div class="embed-form-grid embed-form-grid--3">
                    <label class="embed-form-control">
                        <span class="embed-form-label">Placeholder</span>
                        <input class="embed-input" type="text" maxlength="150" data-embed-field="selectMenus[${index}].placeholder" value="${escapeHtml(menu.placeholder || '')}" required>
                    </label>
                    <label class="embed-form-control">
                        <span class="embed-form-label">Min values</span>
                        <input class="embed-input" type="number" min="1" max="25" data-embed-field="selectMenus[${index}].minValues" data-embed-type="number" value="${escapeHtml(String(menu.minValues ?? 1))}">
                    </label>
                    <label class="embed-form-control">
                        <span class="embed-form-label">Max values</span>
                        <input class="embed-input" type="number" min="1" max="25" data-embed-field="selectMenus[${index}].maxValues" data-embed-type="number" value="${escapeHtml(String(menu.maxValues ?? 1))}">
                    </label>
                </div>
                <div class="embed-option-list">
                    ${optionsHtml}
                </div>
                <button type="button" class="embed-add-button" data-embed-action="add-option" data-embed-index="${index}" ${addDisabled ? 'disabled' : ''}>Add option</button>
            </div>
        </article>
    `;
}

function escapeCssSelector(value) {
    if (typeof value !== 'string') return '';
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
        return CSS.escape(value);
    }
    return value.replace(/([\s!"#$%&'()*+,./:;<=>?@[\]^`{|}~])/g, '\\$1');
}

function getEmbedMediaCard(path) {
    if (!embedEditorContainer || !path) return null;
    const safe = escapeCssSelector(path);
    return embedEditorContainer.querySelector(`[data-embed-media-field="${safe}"]`);
}

function setEmbedMediaFeedback(path, message = '', tone = 'neutral') {
    const card = getEmbedMediaCard(path);
    if (!card) return;
    const feedback = card.querySelector('[data-embed-media-feedback]');
    if (!feedback) return;
    feedback.textContent = message || '';
    feedback.classList.remove('is-success', 'is-error');
    if (tone === 'success') {
        feedback.classList.add('is-success');
    } else if (tone === 'error') {
        feedback.classList.add('is-error');
    }
}

// -----------------------------------------------------------------------------
// Reply embed modal (for button/select reply embeds)
// -----------------------------------------------------------------------------

function getReplyEmbedMediaCard(path) {
    if (!replyEmbedModalEl || !path) return null;
    const safe = escapeCssSelector(path);
    return replyEmbedModalEl.querySelector(`[data-reply-embed-media-field="${safe}"]`);
}

function setReplyEmbedMediaFeedback(path, message = '', tone = 'neutral') {
    const card = getReplyEmbedMediaCard(path);
    if (!card) return;
    const feedback = card.querySelector('[data-reply-embed-media-feedback]');
    if (!feedback) return;
    feedback.textContent = message || '';
    feedback.classList.remove('is-success', 'is-error');
    if (tone === 'success') {
        feedback.classList.add('is-success');
    } else if (tone === 'error') {
        feedback.classList.add('is-error');
    }
}

function setReplyEmbedMediaUploading(path, uploading) {
    const card = getReplyEmbedMediaCard(path);
    if (!card) return;
    if (uploading) {
        card.dataset.uploading = 'true';
    } else {
        delete card.dataset.uploading;
    }

    const uploadButton = card.querySelector('[data-reply-embed-action="trigger-upload"]');
    if (uploadButton) {
        if (!uploadButton.dataset.uploadLabel) {
            uploadButton.dataset.uploadLabel = uploadButton.textContent.trim();
        }
        uploadButton.textContent = uploading ? 'Uploading…' : uploadButton.dataset.uploadLabel;
    }

    const removeButton = card.querySelector('[data-reply-embed-action="clear-media"]');
    if (removeButton) {
        removeButton.disabled = uploading ? true : !replyEmbedDraft?.[path];
    }
}

function updateReplyEmbedMediaCard(path, value) {
    const card = getReplyEmbedMediaCard(path);
    if (!card) return;
    const resolvedValue = value !== undefined ? value : replyEmbedDraft?.[path];
    const preview = card.querySelector('[data-reply-embed-media-preview]');
    if (preview) {
        if (resolvedValue) {
            const label = card.dataset.replyEmbedMediaLabel || 'Embed media preview';
            preview.innerHTML = `<img src="${escapeHtml(resolvedValue)}" alt="${escapeHtml(label)}" loading="lazy">`;
            preview.removeAttribute('data-empty');
        } else {
            preview.innerHTML = '<span class="embed-media-preview__placeholder">No image selected</span>';
            preview.setAttribute('data-empty', '');
        }
    }

    const removeButton = card.querySelector('[data-reply-embed-action="clear-media"]');
    if (removeButton) {
        removeButton.disabled = !resolvedValue;
    }

    const uploadButton = card.querySelector('[data-reply-embed-action="trigger-upload"]');
    if (uploadButton && uploadButton.dataset.uploadLabel) {
        uploadButton.textContent = uploadButton.dataset.uploadLabel;
    }
}

function renderReplyEmbedMediaControl({ field, value, heading, hint = '', buttonLabel = 'Upload image', aspect = 'square', shape = 'square' }) {
    const escapedField = escapeHtml(field);
    const previewClasses = ['embed-media-preview'];
    if (aspect === 'landscape') {
        previewClasses.push('embed-media-preview--landscape');
    } else {
        previewClasses.push('embed-media-preview--square');
    }
    if (shape === 'circle') {
        previewClasses.push('embed-media-preview--circle');
    }

    const hasValue = Boolean(value);
    const previewHtml = hasValue
        ? `<img src="${escapeHtml(value)}" alt="${escapeHtml(heading)}" loading="lazy">`
        : '<span class="embed-media-preview__placeholder">No image selected</span>';

    return `
        <div class="embed-media-control" data-reply-embed-media-field="${escapedField}" data-reply-embed-media-label="${escapeHtml(heading)}">
            <header class="embed-media-control__header">
                <span>${escapeHtml(heading)}</span>
                ${hint ? `<p>${escapeHtml(hint)}</p>` : ''}
            </header>
            <div class="embed-media-control__body">
                <div class="${previewClasses.join(' ')}" data-reply-embed-media-preview ${hasValue ? '' : 'data-empty'}>
                    ${previewHtml}
                </div>
                <div class="embed-media-control__inputs">
                    <label class="embed-form-control">
                        <span class="embed-form-label">Image URL</span>
                        <input class="embed-input" type="url" data-reply-embed-input="${escapedField}" value="${escapeHtml(value || '')}" placeholder="https://...">
                    </label>
                    <div class="embed-media-actions">
                        <button type="button" class="embed-media-button" data-reply-embed-action="trigger-upload" data-reply-embed-path="${escapedField}" data-upload-label="${escapeHtml(buttonLabel)}">${escapeHtml(buttonLabel)}</button>
                        <button type="button" class="embed-media-button embed-media-button--ghost" data-reply-embed-action="clear-media" data-reply-embed-path="${escapedField}" ${hasValue ? '' : 'disabled'}>Remove</button>
                        <input type="file" accept="image/*" data-reply-embed-upload-input data-reply-embed-path="${escapedField}" hidden>
                    </div>
                    <p class="embed-media-feedback" data-reply-embed-media-feedback></p>
                </div>
            </div>
        </div>
    `;
}

function renderReplyEmbedFields() {
    if (!replyEmbedModalFieldsEl) return;
    const fields = Array.isArray(replyEmbedDraft?.fields) ? replyEmbedDraft.fields : [];
    if (!fields.length) {
        replyEmbedModalFieldsEl.innerHTML = '<div class="ticket-embed-empty">No fields yet. Add up to 25.</div>';
        return;
    }

    const cards = fields.map((field, index) => `
        <article class="ticket-embed-field" data-reply-embed-field-index="${index}">
            <header class="ticket-embed-field__header">
                <div>
                    <p class="ticket-embed-field__eyebrow">Field ${index + 1}</p>
                    <h5 class="ticket-embed-field__title">${escapeHtml(field.name || 'Field title')}</h5>
                </div>
                <button type="button" class="ticket-embed-field__remove" data-reply-embed-remove-field data-reply-embed-field-index="${index}">Remove</button>
            </header>
            <div class="ticket-embed-form-grid ticket-embed-form-grid--2">
                <label class="ticket-embed-form-control">
                    <span class="ticket-embed-form-label">Title</span>
                    <input type="text" maxlength="256" data-reply-embed-field-input="name" data-reply-embed-field-index="${index}" value="${escapeHtml(field.name || '')}">
                </label>
                <label class="ticket-embed-form-control ticket-embed-form-control--inline">
                    <span class="ticket-embed-form-label">Display</span>
                    <label class="ticket-embed-inline">
                        <input type="checkbox" data-reply-embed-field-input="inline" data-reply-embed-field-index="${index}" ${field.inline ? 'checked' : ''}>
                        <span>Inline</span>
                    </label>
                </label>
            </div>
            <label class="ticket-embed-form-control ticket-embed-form-control--stack">
                <span class="ticket-embed-form-label">Value</span>
                <textarea rows="3" maxlength="1024" data-reply-embed-field-input="value" data-reply-embed-field-index="${index}" placeholder="Field value supports up to 1024 characters">${escapeHtml(field.value || '')}</textarea>
            </label>
        </article>
    `).join('');

    replyEmbedModalFieldsEl.innerHTML = cards;
}

function renderReplyEmbedPreview() {
    if (!replyEmbedModalPreviewEl) return;
    const embed = replyEmbedDraft || normalizeReplyEmbed();
    const previewParts = [];

    if (embed.authorName || embed.authorIcon) {
        const icon = embed.authorIcon ? `<img src="${escapeHtml(embed.authorIcon)}" alt="Author icon">` : '';
        previewParts.push(`<div class="ticket-preview__author">${icon}<span>${escapeHtml(embed.authorName || '')}</span></div>`);
    }
    if (embed.title) {
        previewParts.push(`<div class="ticket-preview__title">${escapeHtml(embed.title)}</div>`);
    }
    if (embed.description) {
        previewParts.push(`<div class="ticket-preview__description">${escapeHtml(embed.description).replace(/\n/g, '<br>')}</div>`);
    }

    const fields = Array.isArray(embed.fields) ? embed.fields.filter((f) => f && (f.name || f.value)) : [];
    if (fields.length) {
        const rows = [];
        let inlineBuffer = [];
        const flushInline = () => {
            if (!inlineBuffer.length) return;
            const row = inlineBuffer.map((field) => `
                <div class="ticket-preview__field ticket-preview__field--inline">
                    <div class="ticket-preview__field-name">${escapeHtml(field.name)}</div>
                    <div class="ticket-preview__field-value">${escapeHtml(field.value).replace(/\n/g, '<br>')}</div>
                </div>
            `).join('');
            rows.push(`<div class="ticket-preview__field-row">${row}</div>`);
            inlineBuffer = [];
        };

        fields.forEach((field) => {
            const safeField = {
                name: typeof field.name === 'string' ? field.name : '',
                value: typeof field.value === 'string' ? field.value : '',
                inline: field.inline === true
            };
            if (safeField.inline) {
                inlineBuffer.push(safeField);
                if (inlineBuffer.length === 3) {
                    flushInline();
                }
            } else {
                flushInline();
                rows.push(`
                    <div class="ticket-preview__field">
                        <div class="ticket-preview__field-name">${escapeHtml(safeField.name || 'Field')}</div>
                        <div class="ticket-preview__field-value">${escapeHtml(safeField.value || '').replace(/\n/g, '<br>')}</div>
                    </div>
                `);
            }
        });
        flushInline();
        if (rows.length) {
            previewParts.push(`<div class="ticket-preview__fields">${rows.join('')}</div>`);
        }
    }

    if (embed.image) {
        previewParts.push(`<div class="ticket-preview__image"><img src="${escapeHtml(embed.image)}" alt="Embed image"></div>`);
    }

    if (embed.footerText || embed.footerIcon) {
        const footerIcon = embed.footerIcon ? `<img src="${escapeHtml(embed.footerIcon)}" alt="Footer icon">` : '';
        previewParts.push(`<div class="ticket-preview__footer">${footerIcon}<span>${escapeHtml(embed.footerText || '')}</span></div>`);
    }

    replyEmbedModalPreviewEl.innerHTML = `
        <div class="ticket-preview" style="--ticket-embed-accent:${escapeHtml(embed.color || EMBED_COLOR_FALLBACK)};">
            <div class="ticket-preview__body">
                ${previewParts.join('') || '<div class="ticket-preview__placeholder">Add content to see your embed.</div>'}
            </div>
            ${embed.thumbnail ? `<div class="ticket-preview__thumb"><img src="${escapeHtml(embed.thumbnail)}" alt="Thumbnail"></div>` : ''}
        </div>
    `;
}

function renderReplyEmbedEditor() {
    if (!replyEmbedModalEl) return;
    if (!replyEmbedDraft) {
        replyEmbedDraft = normalizeReplyEmbed();
    }
    const inputs = replyEmbedModalEl.querySelectorAll('[data-reply-embed-input]');
    inputs.forEach((input) => {
        const key = input.dataset.replyEmbedInput;
        if (!key) return;
        const value = replyEmbedDraft?.[key] ?? '';
        if (input.type === 'color' && typeof value === 'string') {
            input.value = value || EMBED_COLOR_FALLBACK;
        } else {
            input.value = value || '';
        }
    });

    ['authorIcon', 'thumbnail', 'image', 'footerIcon'].forEach((field) => updateReplyEmbedMediaCard(field));
    renderReplyEmbedFields();
    renderReplyEmbedPreview();
}

function ensureReplyEmbedModal() {
    if (replyEmbedModalEl) return replyEmbedModalEl;
    const modal = document.createElement('div');
    modal.className = 'ticket-embed-modal reply-embed-modal';
    modal.setAttribute('data-reply-embed-modal', '');
    modal.setAttribute('hidden', '');

    const authorIconControl = renderReplyEmbedMediaControl({
        field: 'authorIcon',
        value: '',
        heading: 'Author icon',
        hint: 'Shown to the left of the author name.',
        buttonLabel: 'Upload icon',
        aspect: 'square',
        shape: 'circle'
    });

    const mediaControlsHtml = [
        renderReplyEmbedMediaControl({
            field: 'thumbnail',
            value: '',
            heading: 'Thumbnail',
            hint: 'Appears on the right edge of the embed.',
            buttonLabel: 'Upload thumbnail',
            aspect: 'square'
        }),
        renderReplyEmbedMediaControl({
            field: 'image',
            value: '',
            heading: 'Main image',
            hint: 'Large banner shown beneath your embed content.',
            buttonLabel: 'Upload image',
            aspect: 'landscape'
        })
    ].join('');

    const footerIconControl = renderReplyEmbedMediaControl({
        field: 'footerIcon',
        value: '',
        heading: 'Footer icon',
        hint: 'Sits beside the footer text in Discord.',
        buttonLabel: 'Upload icon',
        aspect: 'square',
        shape: 'circle'
    });

    modal.innerHTML = `
        <div class="ticket-embed-modal__backdrop" data-reply-embed-dismiss></div>
        <div class="ticket-embed-modal__dialog reply-embed-modal__dialog" data-reply-embed-dialog>
            <header class="ticket-embed-modal__header">
                <div>
                    <p class="ticket-embed-modal__eyebrow">Reply embed</p>
                    <h3 class="ticket-embed-modal__title">Edit reply embed</h3>
                    <p class="ticket-embed-modal__hint">Set an optional embed that sends with this reply action.</p>
                </div>
                <div class="ticket-embed-modal__actions">
                    <button type="button" class="ticket-embed-button ticket-embed-button--ghost" data-reply-embed-dismiss>Cancel</button>
                    <button type="button" class="ticket-embed-button" data-reply-embed-save>Save</button>
                </div>
            </header>
            <div class="ticket-embed-modal__body reply-embed-modal__body">
                <div class="ticket-embed-editor reply-embed-editor" data-reply-embed-editor>
                    <section class="ticket-embed-panel">
                        <header class="ticket-embed-panel__header">
                            <div>
                                <span class="ticket-embed-panel__eyebrow">Embed</span>
                                <h4 class="ticket-embed-panel__title">Embed appearance</h4>
                                <p class="ticket-embed-panel__hint">Match Discord's embed composer with full author, media, footer, and fields.</p>
                            </div>
                        </header>
                        <div class="ticket-embed-panel__body">
                            <div class="ticket-embed-form-grid ticket-embed-form-grid--2">
                                <label class="ticket-embed-form-control">
                                    <span class="ticket-embed-form-label">Title</span>
                                    <input type="text" maxlength="256" data-reply-embed-input="title" placeholder="Embed title">
                                </label>
                                <label class="ticket-embed-form-control">
                                    <span class="ticket-embed-form-label">Colour</span>
                                    <input type="color" data-reply-embed-input="color">
                                </label>
                            </div>
                            <label class="ticket-embed-form-control ticket-embed-form-control--stack">
                                <span class="ticket-embed-form-label">Description</span>
                                <textarea rows="4" maxlength="4096" data-reply-embed-input="description" placeholder="Optional embed description"></textarea>
                            </label>
                            <article class="embed-meta-card embed-meta-card--author">
                                <div class="embed-meta-card__header">
                                    <span class="embed-meta-card__title">Author</span>
                                    <p class="embed-meta-card__hint">Optional metadata that appears above your embed content.</p>
                                </div>
                                <div class="embed-meta-card__fields embed-meta-card__fields--split">
                                    <label class="embed-form-control">
                                        <span class="embed-form-label">Author name</span>
                                        <input class="embed-input" type="text" maxlength="256" data-reply-embed-input="authorName">
                                    </label>
                                </div>
                                ${authorIconControl}
                            </article>
                            <div class="ticket-embed-media-grid" data-reply-embed-media>
                                ${mediaControlsHtml}
                            </div>
                            <article class="embed-meta-card embed-meta-card--footer">
                                <div class="embed-meta-card__header">
                                    <span class="embed-meta-card__title">Footer</span>
                                    <p class="embed-meta-card__hint">Displayed at the base of the embed to add signature text.</p>
                                </div>
                                <div class="embed-meta-card__fields">
                                    <label class="embed-form-control">
                                        <span class="embed-form-label">Footer text</span>
                                        <input class="embed-input" type="text" maxlength="2048" data-reply-embed-input="footerText">
                                    </label>
                                </div>
                                ${footerIconControl}
                            </article>
                        </div>
                    </section>

                    <section class="ticket-embed-panel ticket-embed-panel--fields">
                        <header class="ticket-embed-panel__header">
                            <div>
                                <span class="ticket-embed-panel__eyebrow">Fields</span>
                                <h4 class="ticket-embed-panel__title">Embed fields</h4>
                                <p class="ticket-embed-panel__hint">Add up to twenty-five title/value pairs. Inline fields sit next to each other.</p>
                            </div>
                            <button type="button" class="ticket-embed-add" data-reply-embed-add-field>Add field</button>
                        </header>
                        <div class="ticket-embed-fields" data-reply-embed-fields></div>
                        <p class="reply-embed-modal__note">Leave all fields blank to clear the reply embed.</p>
                    </section>
                </div>
                <div class="ticket-embed-preview" data-reply-embed-preview></div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    replyEmbedModalEl = modal;
    replyEmbedModalFieldsEl = modal.querySelector('[data-reply-embed-fields]');
    replyEmbedModalPreviewEl = modal.querySelector('[data-reply-embed-preview]');

    const closeModal = () => {
        modal.setAttribute('hidden', '');
        document.body.classList.remove('ticket-embed-modal-open');
        replyEmbedModalPath = null;
        replyEmbedDraft = null;
    };

    modal.addEventListener('click', (event) => {
        if (event.target.closest('[data-reply-embed-dismiss]') || event.target === modal.querySelector('.ticket-embed-modal__backdrop')) {
            closeModal();
            return;
        }

        if (event.target.matches('[data-reply-embed-add-field]')) {
            event.preventDefault();
            if (!replyEmbedDraft) return;
            if (!replyEmbedDraft.fields) replyEmbedDraft.fields = [];
            if (replyEmbedDraft.fields.length >= EMBED_FIELD_LIMIT) return;
            replyEmbedDraft.fields.push({ name: '', value: '', inline: false });
            renderReplyEmbedFields();
            renderReplyEmbedPreview();
            return;
        }

        if (event.target.matches('[data-reply-embed-remove-field]')) {
            event.preventDefault();
            if (!replyEmbedDraft) return;
            const index = Number(event.target.dataset.replyEmbedFieldIndex);
            replyEmbedDraft.fields.splice(index, 1);
            renderReplyEmbedFields();
            renderReplyEmbedPreview();
            return;
        }

        const actionButton = event.target.closest('[data-reply-embed-action]');
        if (actionButton) {
            const action = actionButton.dataset.replyEmbedAction;
            const path = actionButton.dataset.replyEmbedPath;
            if (action === 'trigger-upload' && path) {
                const uploadCard = getReplyEmbedMediaCard(path);
                const inputEl = uploadCard?.querySelector('[data-reply-embed-upload-input]');
                inputEl?.click();
                return;
            }
            if (action === 'clear-media' && path) {
                replyEmbedDraft[path] = '';
                updateReplyEmbedMediaCard(path, '');
                renderReplyEmbedPreview();
                setReplyEmbedMediaFeedback(path, 'Media removed. Save to keep changes.');
                return;
            }
        }

        if (event.target.closest('[data-reply-embed-save]')) {
            if (!replyEmbedModalPath) {
                closeModal();
                return;
            }

            const sanitized = normalizeReplyEmbed(replyEmbedDraft);
            const valueToSave = isReplyEmbedEmpty(sanitized) ? { ...REPLY_EMBED_DEFAULT } : sanitized;
            if (replyEmbedModalPath === '__application-panel__' && applicationPanelDraft) {
                applicationPanelDraft.embed = { enabled: !isReplyEmbedEmpty(sanitized), ...valueToSave };
                renderApplicationPanelEditor();
            } else {
                setEmbedDraftValue(replyEmbedModalPath, valueToSave);
                renderEmbedBuilderEditor();
            }
            closeModal();
        }
    });

    modal.addEventListener('change', (event) => {
        if (event.target.matches('[data-reply-embed-upload-input]')) {
            handleReplyEmbedMediaUploadInput(event);
            return;
        }
    });

    modal.addEventListener('input', (event) => {
        const input = event.target.closest('[data-reply-embed-input]');
        if (input && replyEmbedDraft) {
            const key = input.dataset.replyEmbedInput;
            let nextValue = input.value;
            if (input.type === 'color') {
                nextValue = /^#?[0-9A-Fa-f]{6}$/.test(nextValue)
                    ? (nextValue.startsWith('#') ? nextValue : `#${nextValue}`)
                    : EMBED_COLOR_FALLBACK;
            } else if (input.type === 'checkbox') {
                nextValue = input.checked;
            }
            replyEmbedDraft[key] = nextValue;
            if (input.closest('[data-reply-embed-media-field]')) {
                updateReplyEmbedMediaCard(key, nextValue);
                setReplyEmbedMediaFeedback(key, '');
            }
            renderReplyEmbedPreview();
            return;
        }

        const fieldInput = event.target.closest('[data-reply-embed-field-input]');
        if (fieldInput && replyEmbedDraft) {
            const index = Number(fieldInput.dataset.replyEmbedFieldIndex);
            const key = fieldInput.dataset.replyEmbedFieldInput;
            const nextValue = fieldInput.type === 'checkbox' ? fieldInput.checked : fieldInput.value;
            if (!replyEmbedDraft.fields[index]) return;
            replyEmbedDraft.fields[index][key] = nextValue;
            const title = replyEmbedModalFieldsEl?.querySelector(`[data-reply-embed-field-index="${index}"] .ticket-embed-field__title`);
            if (title && key === 'name') {
                title.textContent = nextValue ? String(nextValue) : 'Field title';
            }
            renderReplyEmbedPreview();
        }
    });

    replyEmbedModalEl = modal;
    return modal;
}

async function handleReplyEmbedMediaUploadInput(event) {
    const input = event.target;
    if (!input?.dataset?.replyEmbedPath) return;
    const path = input.dataset.replyEmbedPath;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (file.size > EMBED_MEDIA_MAX_SIZE) {
        setReplyEmbedMediaFeedback(path, 'Image is too large. Choose a file under 8 MB.', 'error');
        return;
    }

    if (file.type && EMBED_MEDIA_ALLOWED_TYPES.length && !EMBED_MEDIA_ALLOWED_TYPES.includes(file.type)) {
        setReplyEmbedMediaFeedback(path, 'Unsupported file type. Use PNG, JPG, GIF, or WEBP.', 'error');
        return;
    }

    setReplyEmbedMediaFeedback(path, 'Uploading image...', 'neutral');
    setReplyEmbedMediaUploading(path, true);

    try {
        const url = await uploadEmbedMedia(file);
        if (!replyEmbedDraft) {
            replyEmbedDraft = normalizeReplyEmbed();
        }
        replyEmbedDraft[path] = url;
        updateReplyEmbedMediaCard(path, url);
        renderReplyEmbedPreview();
        setReplyEmbedMediaFeedback(path, 'Image uploaded. Save to keep changes.', 'success');
    } catch (error) {
        console.error('[reply-embed] Failed to upload media:', error);
        const message = error?.message && typeof error.message === 'string'
            ? error.message
            : 'Upload failed. Please try again.';
        setReplyEmbedMediaFeedback(path, message, 'error');
    } finally {
        setReplyEmbedMediaUploading(path, false);
    }
}

function openReplyEmbedModal(path) {
    ensureReplyEmbedModal();
    if (!replyEmbedModalEl) return;

    replyEmbedModalPath = path;
    replyEmbedDraft = normalizeReplyEmbed(getEmbedDraftValue(path));
    const title = replyEmbedModalEl.querySelector('.ticket-embed-modal__title');
    const hint = replyEmbedModalEl.querySelector('.ticket-embed-modal__hint');
    if (title) title.textContent = 'Edit reply embed';
    if (hint) hint.textContent = 'Set an optional embed that sends with this reply action.';

    renderReplyEmbedEditor();
    replyEmbedModalEl.removeAttribute('hidden');
    document.body.classList.add('ticket-embed-modal-open');
}

function setEmbedMediaUploading(path, uploading) {
    const card = getEmbedMediaCard(path);
    if (!card) return;
    if (uploading) {
        card.dataset.uploading = 'true';
    } else {
        delete card.dataset.uploading;
    }

    const uploadButton = card.querySelector('[data-embed-action="trigger-upload"]');
    if (uploadButton) {
        if (!uploadButton.dataset.uploadLabel) {
            uploadButton.dataset.uploadLabel = uploadButton.textContent.trim();
        }
        uploadButton.textContent = uploading ? 'Uploading…' : uploadButton.dataset.uploadLabel;
    }

    const removeButton = card.querySelector('[data-embed-action="clear-media"]');
    if (removeButton) {
        if (uploading) {
            removeButton.disabled = true;
        } else {
            const currentValue = getEmbedDraftValue(path);
            removeButton.disabled = !currentValue;
        }
    }
}

function updateEmbedMediaCard(path, value) {
    const card = getEmbedMediaCard(path);
    if (!card) return;
    const resolvedValue = value !== undefined ? value : getEmbedDraftValue(path);
    const preview = card.querySelector('[data-embed-media-preview]');
    if (preview) {
        if (resolvedValue) {
            const label = card.dataset.embedMediaLabel || 'Embed media preview';
            preview.innerHTML = `<img src="${escapeHtml(resolvedValue)}" alt="${escapeHtml(label)}" loading="lazy">`;
            preview.removeAttribute('data-empty');
        } else {
            preview.innerHTML = '<span class="embed-media-preview__placeholder">No image selected</span>';
            preview.setAttribute('data-empty', '');
        }
    }

    const removeButton = card.querySelector('[data-embed-action="clear-media"]');
    if (removeButton) {
        removeButton.disabled = !resolvedValue;
    }

    const uploadButton = card.querySelector('[data-embed-action="trigger-upload"]');
    if (uploadButton && uploadButton.dataset.uploadLabel) {
        uploadButton.textContent = uploadButton.dataset.uploadLabel;
    }

    const safePath = escapeCssSelector(path);
    const urlInput = card.querySelector(`[data-embed-field="${safePath}"]`);
    if (urlInput && urlInput.value !== (resolvedValue || '')) {
        urlInput.value = resolvedValue || '';
    }
}

function renderEmbedMediaControl({ field, value, heading, hint = '', buttonLabel = 'Upload image', aspect = 'square', shape = 'square' }) {
    const escapedField = escapeHtml(field);
    const previewClasses = ['embed-media-preview'];
    if (aspect === 'landscape') {
        previewClasses.push('embed-media-preview--landscape');
    } else {
        previewClasses.push('embed-media-preview--square');
    }
    if (shape === 'circle') {
        previewClasses.push('embed-media-preview--circle');
    }

    const hasValue = Boolean(value);
    const previewHtml = hasValue
        ? `<img src="${escapeHtml(value)}" alt="${escapeHtml(heading)}" loading="lazy">`
        : '<span class="embed-media-preview__placeholder">No image selected</span>';

    return `
        <div class="embed-media-control" data-embed-media-field="${escapedField}" data-embed-media-label="${escapeHtml(heading)}">
            <header class="embed-media-control__header">
                <span>${escapeHtml(heading)}</span>
                ${hint ? `<p>${escapeHtml(hint)}</p>` : ''}
            </header>
            <div class="embed-media-control__body">
                <div class="${previewClasses.join(' ')}" data-embed-media-preview ${hasValue ? '' : 'data-empty'}>
                    ${previewHtml}
                </div>
                <div class="embed-media-control__inputs">
                    <label class="embed-form-control">
                        <span class="embed-form-label">Image URL</span>
                        <input class="embed-input" type="url" data-embed-field="${escapedField}" value="${escapeHtml(value || '')}" placeholder="https://...">
                    </label>
                    <div class="embed-media-actions">
                        <button type="button" class="embed-media-button" data-embed-action="trigger-upload" data-embed-path="${escapedField}" data-upload-label="${escapeHtml(buttonLabel)}">${escapeHtml(buttonLabel)}</button>
                        <button type="button" class="embed-media-button embed-media-button--ghost" data-embed-action="clear-media" data-embed-path="${escapedField}" ${hasValue ? '' : 'disabled'}>Remove</button>
                        <input type="file" accept="image/*" data-embed-upload-input data-embed-path="${escapedField}" hidden>
                    </div>
                    <p class="embed-media-feedback" data-embed-media-feedback></p>
                </div>
            </div>
        </div>
    `;
}

function renderEmbedBuilderEditor() {
    if (!embedEditorContainer) return;

    if (!embedBuilderDraft) {
        embedEditorContainer.innerHTML = '';
        if (embedEditorPlaceholder) {
            embedEditorPlaceholder.hidden = false;
        }
        return;
    }

    if (embedEditorPlaceholder) {
        embedEditorPlaceholder.hidden = true;
    }

    ensureEmbedDraftArrays();

    const embedEnabled = Boolean(embedBuilderDraft.embed?.enabled);
    const buttonCount = embedBuilderDraft.buttons?.length || 0;
    const selectCount = embedBuilderDraft.selectMenus?.length || 0;
    const fieldCount = embedBuilderDraft.embed?.fields?.length || 0;

    const buttonsHtml = buttonCount
        ? embedBuilderDraft.buttons.map((button, index) => renderButtonRow(button, index)).join('')
        : '<div class="embed-empty-state">No buttons yet. Add up to five interactive buttons.</div>';

    const selectMenusHtml = selectCount
        ? embedBuilderDraft.selectMenus.map((menu, index) => renderSelectMenu(menu, index)).join('')
        : '<div class="embed-empty-state">No select menus yet. Add dropdowns for multi-option interactions.</div>';

    let rawFieldsHtml = '';
    if (fieldCount) {
        rawFieldsHtml = embedBuilderDraft.embed.fields.map((field, index) => renderEmbedFieldEditor(field, index)).join('');
    } else if (embedEnabled) {
        rawFieldsHtml = '<div class="embed-empty-state embed-empty-state--inline">No embed fields yet. Add up to twenty-five title/value pairs.</div>';
    } else {
        rawFieldsHtml = '<div class="embed-empty-state embed-empty-state--inline">Enable the embed to manage fields.</div>';
    }

    const fieldsHtml = `
        <fieldset class="embed-panel__fieldset embed-panel__fieldset--list ${embedEnabled ? '' : 'is-disabled'}" ${embedEnabled ? '' : 'disabled'}>
            ${rawFieldsHtml}
        </fieldset>
    `;

    const canAddButton = buttonCount < EMBED_BUTTON_LIMIT;
    const canAddSelect = selectCount < EMBED_SELECT_LIMIT;
    const canAddField = fieldCount < EMBED_FIELD_LIMIT;

    const embedFieldsetClasses = ['embed-panel__fieldset', 'embed-panel__fieldset--sections'];
    if (!embedEnabled) {
        embedFieldsetClasses.push('is-disabled');
    }
    const embedFieldsetAttributes = embedEnabled ? '' : 'disabled';
    embedEditorContainer.innerHTML = `
        <form class="embed-editor-layout" data-embed-form>
            <section class="embed-panel embed-panel--general">
                <header class="embed-panel__header">
                    <div>
                        <span class="embed-panel__eyebrow">General</span>
                        <h3 class="embed-panel__title">Message content</h3>
                        <p class="embed-panel__hint">Give the builder a name and optional plain-text message that appears above the embed.</p>
                    </div>
                </header>
                <div class="embed-panel__body">
                    <div class="embed-form-grid embed-form-grid--2">
                        <label class="embed-form-control">
                            <span class="embed-form-label">Builder name</span>
                            <input class="embed-input" type="text" maxlength="100" data-embed-field="name" value="${escapeHtml(embedBuilderDraft.name || '')}" required>
                        </label>
                        <label class="embed-form-control embed-form-control--meta">
                            <span class="embed-form-label">Status</span>
                            <span class="embed-form-static">${embedBuilderDraft.id ? 'Saved builder' : 'Unsaved draft'}</span>
                        </label>
                    </div>
                    <label class="embed-form-control embed-form-control--stack">
                        <span class="embed-form-label">Message content <span class="embed-form-hint">Optional</span></span>
                        <textarea class="embed-input embed-input--textarea" rows="4" maxlength="2000" data-embed-field="message" placeholder="Message content sent alongside the embed">${escapeHtml(embedBuilderDraft.message || '')}</textarea>
                    </label>
                </div>
            </section>

            <section class="embed-panel embed-panel--embed">
                <header class="embed-panel__header">
                    <div>
                        <span class="embed-panel__eyebrow">Embed</span>
                        <h3 class="embed-panel__title">Embed appearance</h3>
                        <p class="embed-panel__hint">Control the title, colour, description, and metadata shown inside the Discord embed.</p>
                    </div>
                    <label class="embed-switch">
                        <input type="checkbox" data-embed-field="embed.enabled" data-embed-type="boolean" ${embedEnabled ? 'checked' : ''}>
                        <span>Enable embed</span>
                    </label>
                </header>
                <fieldset class="${embedFieldsetClasses.join(' ')}" ${embedFieldsetAttributes}>
                    <div class="embed-meta-grid">
                        <article class="embed-meta-card embed-meta-card--content">
                            <div class="embed-meta-card__header">
                                <span class="embed-meta-card__title">Title & description</span>
                                <p class="embed-meta-card__hint">Matches Discord’s embed composer for quick transfer.</p>
                            </div>
                            <div class="embed-meta-card__fields embed-meta-card__fields--split">
                                <label class="embed-form-control">
                                    <span class="embed-form-label">Title</span>
                                    <input class="embed-input" type="text" maxlength="256" data-embed-field="embed.title" value="${escapeHtml(embedBuilderDraft.embed.title || '')}">
                                </label>
                                <label class="embed-form-control">
                                    <span class="embed-form-label">Colour</span>
                                    <input class="embed-input embed-input--color" type="color" data-embed-field="embed.color" data-embed-type="color" value="${escapeHtml(embedBuilderDraft.embed.color || EMBED_COLOR_FALLBACK)}">
                                </label>
                            </div>
                            <label class="embed-form-control embed-form-control--stack">
                                <span class="embed-form-label">Description</span>
                                <textarea class="embed-input embed-input--textarea" rows="4" maxlength="4096" data-embed-field="embed.description" placeholder="Embed description">${escapeHtml(embedBuilderDraft.embed.description || '')}</textarea>
                            </label>
                        </article>

                        <article class="embed-meta-card embed-meta-card--author">
                            <div class="embed-meta-card__header">
                                <span class="embed-meta-card__title">Author</span>
                                <p class="embed-meta-card__hint">Optional metadata that appears above your embed content.</p>
                            </div>
                            <div class="embed-meta-card__fields embed-meta-card__fields--split">
                                <label class="embed-form-control">
                                    <span class="embed-form-label">Author name</span>
                                    <input class="embed-input" type="text" maxlength="256" data-embed-field="embed.authorName" value="${escapeHtml(embedBuilderDraft.embed.authorName || '')}">
                                </label>
                            </div>
                            ${renderEmbedMediaControl({
                                field: 'embed.authorIcon',
                                value: embedBuilderDraft.embed.authorIcon,
                                heading: 'Author icon',
                                hint: 'Shown to the left of the author name.',
                                buttonLabel: 'Upload icon',
                                aspect: 'square',
                                shape: 'circle'
                            })}
                        </article>

                        <article class="embed-meta-card embed-meta-card--images">
                            <div class="embed-meta-card__header">
                                <span class="embed-meta-card__title">Images</span>
                                <p class="embed-meta-card__hint">Upload or link visuals exactly where Discord shows them.</p>
                            </div>
                            ${renderEmbedMediaControl({
                                field: 'embed.thumbnail',
                                value: embedBuilderDraft.embed.thumbnail,
                                heading: 'Thumbnail',
                                hint: 'Appears on the right edge of the embed.',
                                buttonLabel: 'Upload thumbnail',
                                aspect: 'square'
                            })}
                            ${renderEmbedMediaControl({
                                field: 'embed.image',
                                value: embedBuilderDraft.embed.image,
                                heading: 'Main image',
                                hint: 'Large banner shown beneath your embed content.',
                                buttonLabel: 'Upload image',
                                aspect: 'landscape'
                            })}
                        </article>

                        <article class="embed-meta-card embed-meta-card--footer">
                            <div class="embed-meta-card__header">
                                <span class="embed-meta-card__title">Footer</span>
                                <p class="embed-meta-card__hint">Displayed at the base of the embed to add signature text.</p>
                            </div>
                            <div class="embed-meta-card__fields">
                                <label class="embed-form-control">
                                    <span class="embed-form-label">Footer text</span>
                                    <input class="embed-input" type="text" maxlength="2048" data-embed-field="embed.footerText" value="${escapeHtml(embedBuilderDraft.embed.footerText || '')}">
                                </label>
                            </div>
                            ${renderEmbedMediaControl({
                                field: 'embed.footerIcon',
                                value: embedBuilderDraft.embed.footerIcon,
                                heading: 'Footer icon',
                                hint: 'Sits beside the footer text in Discord.',
                                buttonLabel: 'Upload icon',
                                aspect: 'square',
                                shape: 'circle'
                            })}
                        </article>
                    </div>
                </fieldset>
            </section>

            <section class="embed-panel embed-panel--fields">
                <header class="embed-panel__header">
                    <div>
                        <span class="embed-panel__eyebrow">Fields</span>
                        <h3 class="embed-panel__title">Embed fields</h3>
                        <p class="embed-panel__hint">Add up to twenty-five title/value pairs. Inline fields sit next to each other just like Discord.</p>
                    </div>
                    <button type="button" class="embed-add-button" data-embed-action="add-field" ${embedEnabled && canAddField ? '' : 'disabled'}>Add field</button>
                </header>
                <div class="embed-panel__body">
                    ${fieldsHtml}
                </div>
            </section>

            <section class="embed-panel embed-panel--components">
                <header class="embed-panel__header">
                    <div>
                        <span class="embed-panel__eyebrow">Components</span>
                        <h3 class="embed-panel__title">Interactive components</h3>
                        <p class="embed-panel__hint">Create Discord buttons and select menus to let members take action straight from the message.</p>
                    </div>
                </header>
                <div class="embed-panel__body embed-panel__body--split">
                    <div class="embed-panel__group">
                        <div class="embed-panel__group-header">
                            <h4>Buttons</h4>
                            <button type="button" class="embed-add-button" data-embed-action="add-button" ${canAddButton ? '' : 'disabled'}>Add button</button>
                        </div>
                        <div class="embed-component-column">
                            ${buttonsHtml}
                        </div>
                    </div>
                    <div class="embed-panel__group">
                        <div class="embed-panel__group-header">
                            <h4>Select menus</h4>
                            <button type="button" class="embed-add-button" data-embed-action="add-select" ${canAddSelect ? '' : 'disabled'}>Add select menu</button>
                        </div>
                        <div class="embed-component-column">
                            ${selectMenusHtml}
                        </div>
                    </div>
                </div>
            </section>

            <footer class="embed-editor-actions">
                <div class="embed-editor-actions__status" data-embed-footer-status></div>
                <div class="embed-editor-actions__buttons">
                    <button type="button" class="embed-editor-button embed-editor-button--ghost" data-embed-action="reset" ${embedBuilderBaseline ? '' : 'disabled'}>Reset changes</button>
                    <button type="button" class="embed-editor-button embed-editor-button--primary" data-embed-action="save" ${isEmbedDraftDirty() ? '' : 'disabled'}>${embedBuilderDraft.id ? 'Save changes' : 'Create builder'}</button>
                </div>
            </footer>
        </form>
    `;

    embedEditorContainer.querySelectorAll('[data-embed-role-select]').forEach((select) => {
        enhanceSelectAsCombo(select, { kind: 'role', searchPlaceholder: 'Search roles...', placeholder: 'Select a role' });
    });
}

function updateEmbedEditorFooter(message = '', tone = 'neutral') {
    const footer = embedEditorContainer?.querySelector('[data-embed-footer-status]');
    if (!footer) return;
    footer.textContent = message;
    footer.classList.remove('success', 'error');
    if (tone === 'success') {
        footer.classList.add('success');
    } else if (tone === 'error') {
        footer.classList.add('error');
    }

    const saveButton = embedEditorContainer?.querySelector('[data-embed-action="save"]');
    if (saveButton) {
        saveButton.disabled = embedBuilderSaving || !isEmbedDraftDirty();
    }

    const resetButton = embedEditorContainer?.querySelector('[data-embed-action="reset"]');
    if (resetButton) {
        resetButton.disabled = embedBuilderSaving || !embedBuilderBaseline || !isEmbedDraftDirty();
    }
}

function renderEmbedBuilderPreview() {
    if (!embedPreviewContainer) return;

    closeAllPreviewSelects();

    const timestampLabel = (() => {
        const now = new Date();
        const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `Today at ${time}`;
    })();

    if (embedPreviewUsername) {
        embedPreviewUsername.textContent = guildName?.textContent || 'Vice Store';
    }

    if (embedPreviewTimestamp) {
        embedPreviewTimestamp.textContent = timestampLabel;
    }

    if (embedPreviewAvatar) {
        const avatarSrc = guildAvatar?.src || embedPreviewAvatar.getAttribute('src') || 'https://cdn.discordapp.com/embed/avatars/0.png';
        embedPreviewAvatar.src = avatarSrc;
    }

    const placeholderHtml = '<p class="discord-message__placeholder">Preview your message content here.</p>';

    if (!embedBuilderDraft) {
        if (embedPreviewContent) {
            embedPreviewContent.innerHTML = placeholderHtml;
        }
        if (embedPreviewEmbed) {
            embedPreviewEmbed.hidden = true;
            embedPreviewEmbed.innerHTML = '';
        }
        if (embedPreviewComponents) {
            embedPreviewComponents.hidden = true;
            embedPreviewComponents.innerHTML = '';
        }
        return;
    }

    ensureEmbedDraftArrays();

    if (embedPreviewContent) {
        if (embedBuilderDraft.message) {
            const content = escapeHtml(embedBuilderDraft.message).replace(/\n/g, '<br>');
            embedPreviewContent.innerHTML = `<p>${content}</p>`;
        } else {
            embedPreviewContent.innerHTML = placeholderHtml;
        }
    }

    const renderEmojiImage = (emoji) => {
        if (!emoji || !emoji.id || !emoji.name) return '';
        const format = emoji.animated ? 'gif' : 'png';
        return `<img src="https://cdn.discordapp.com/emojis/${escapeHtml(emoji.id)}.${format}" alt=":${escapeHtml(emoji.name)}:" loading="lazy">`;
    };

    const normalizeEmbedColor = (color) => {
        if (typeof color !== 'string' || !color) return EMBED_COLOR_FALLBACK;
        const trimmed = color.trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
            return trimmed;
        }
        const hex = trimmed.replace(/[^0-9A-Fa-f]/g, '');
        if (hex.length === 6) {
            return `#${hex}`;
        }
        return EMBED_COLOR_FALLBACK;
    };

    const embedData = embedBuilderDraft.embed || {};
    if (embedPreviewEmbed) {
        if (embedData.enabled) {
            const parts = [];

            if (embedData.authorName || embedData.authorIcon) {
                const authorIcon = embedData.authorIcon ? `<img src="${escapeHtml(embedData.authorIcon)}" alt="Author icon" loading="lazy">` : '';
                parts.push(`
                    <div class="discord-embed__author">
                        ${authorIcon}
                        <span>${escapeHtml(embedData.authorName || '')}</span>
                    </div>
                `);
            }

            if (embedData.title) {
                parts.push(`<div class="discord-embed__title">${escapeHtml(embedData.title)}</div>`);
            }

            if (embedData.description) {
                parts.push(`<div class="discord-embed__description">${escapeHtml(embedData.description).replace(/\n/g, '<br>')}</div>`);
            }

            const embedFields = Array.isArray(embedData.fields)
                ? embedData.fields.filter((field) => field && (field.name || field.value))
                : [];

            if (embedFields.length) {
                const rows = [];
                const inlineBuffer = [];

                const flushInlineBuffer = () => {
                    if (!inlineBuffer.length) return;
                    const rowHtml = inlineBuffer.map((field) => `
                        <div class="discord-embed__field discord-embed__field--inline">
                            <div class="discord-embed__field-name">${escapeHtml(field.name)}</div>
                            <div class="discord-embed__field-value">${escapeHtml(field.value).replace(/\n/g, '<br>')}</div>
                        </div>
                    `).join('');
                    rows.push(`<div class="discord-embed__field-row">${rowHtml}</div>`);
                    inlineBuffer.length = 0;
                };

                embedFields.forEach((field) => {
                    const sanitized = {
                        name: field.name ? String(field.name) : '',
                        value: field.value ? String(field.value) : '',
                        inline: coerceInlineFlag(field.inline)
                    };

                    if (!sanitized.name && !sanitized.value) {
                        return;
                    }

                    if (sanitized.inline) {
                        inlineBuffer.push(sanitized);
                        if (inlineBuffer.length === 3) {
                            flushInlineBuffer();
                        }
                    } else {
                        flushInlineBuffer();
                        rows.push(`
                            <div class="discord-embed__field">
                                <div class="discord-embed__field-name">${escapeHtml(sanitized.name || 'Field')}</div>
                                <div class="discord-embed__field-value">${escapeHtml(sanitized.value || '').replace(/\n/g, '<br>')}</div>
                            </div>
                        `);
                    }
                });

                flushInlineBuffer();

                if (rows.length) {
                    parts.push(`<div class="discord-embed__fields">${rows.join('')}</div>`);
                }
            }

            if (embedData.image) {
                parts.push(`
                    <div class="discord-embed__image">
                        <img src="${escapeHtml(embedData.image)}" alt="Embed image" loading="lazy">
                    </div>
                `);
            }

            if (embedData.footerText || embedData.footerIcon) {
                const footerIcon = embedData.footerIcon ? `<img src="${escapeHtml(embedData.footerIcon)}" alt="Footer icon" loading="lazy">` : '';
                parts.push(`
                    <div class="discord-embed__footer">
                        ${footerIcon}
                        <span>${escapeHtml(embedData.footerText || '')}</span>
                    </div>
                `);
            }

            const thumbnailHtml = embedData.thumbnail
                ? `<div class="discord-embed__thumbnail"><img src="${escapeHtml(embedData.thumbnail)}" alt="Embed thumbnail" loading="lazy"></div>`
                : '';

            embedPreviewEmbed.innerHTML = `
                <div class="discord-embed" style="--discord-embed-accent:${normalizeEmbedColor(embedData.color)};">
                    <div class="discord-embed__inner">
                        ${parts.join('') || '<div class="discord-embed__description">No embed content.</div>'}
                    </div>
                    ${thumbnailHtml}
                </div>
            `;
            embedPreviewEmbed.hidden = false;
        } else {
            embedPreviewEmbed.hidden = true;
            embedPreviewEmbed.innerHTML = '';
        }
    }

    if (embedPreviewComponents) {
        const componentRows = [];

        if (Array.isArray(embedBuilderDraft.buttons) && embedBuilderDraft.buttons.length) {
            const buttonHtml = embedBuilderDraft.buttons.slice(0, EMBED_BUTTON_LIMIT).map((button) => {
                const style = ['primary', 'secondary', 'success', 'danger', 'link'].includes(button.style)
                    ? button.style
                    : 'secondary';
                const emoji = renderEmojiImage(button.emoji);
                const label = escapeHtml(button.label || 'Button');
                return `<button type="button" class="discord-button discord-button--${style}">${emoji}<span>${label}</span></button>`;
            }).join('');
            componentRows.push(`<div class="discord-component-row">${buttonHtml}</div>`);
        }

        if (Array.isArray(embedBuilderDraft.selectMenus) && embedBuilderDraft.selectMenus.length) {
            embedBuilderDraft.selectMenus.slice(0, EMBED_SELECT_LIMIT).forEach((menu) => {
                const placeholderText = escapeHtml(menu.placeholder || 'Select an option');
                const minRaw = Number(menu.minValues);
                const maxRaw = Number(menu.maxValues);
                const min = Number.isFinite(minRaw) && minRaw > 0 ? minRaw : 1;
                const max = Number.isFinite(maxRaw) && maxRaw > 0 ? maxRaw : 1;
                const [minLabel, maxLabel] = min <= max ? [min, max] : [max, min];
                const rangeLabel = minLabel === maxLabel
                    ? `Select ${minLabel}`
                    : `Select ${minLabel}-${maxLabel}`;
                const options = Array.isArray(menu.options)
                    ? menu.options.slice(0, EMBED_SELECT_OPTIONS_LIMIT)
                    : [];
                const hasOptions = options.length > 0;
                const optionItems = hasOptions
                    ? options.map((option) => {
                        const emojiHtml = renderEmojiImage(option.emoji);
                        const labelText = escapeHtml(option.label || 'Option');
                        const descriptionText = option.description ? escapeHtml(option.description) : '';
                        return `
                            <button type="button" class="discord-select__option" role="option" aria-selected="false">
                                ${emojiHtml ? `<span class="discord-select__option-emoji">${emojiHtml}</span>` : ''}
                                <span class="discord-select__option-text">
                                    <span class="discord-select__option-label">${labelText}</span>
                                    ${descriptionText ? `<span class="discord-select__option-description">${descriptionText}</span>` : ''}
                                </span>
                                <span class="discord-select__option-check" aria-hidden="true"></span>
                            </button>
                        `;
                    }).join('')
                    : '<div class="discord-select__empty">No options added yet</div>';

                const maxSelections = Math.max(maxLabel, 1);
                const metaLabel = hasOptions
                    ? `0/${maxSelections}`
                    : 'No options added yet';

                componentRows.push(`
                    <div class="discord-select${hasOptions ? '' : ' is-disabled'}" data-preview-select data-preview-select-min="${minLabel}" data-preview-select-max="${maxSelections}" data-preview-placeholder="${placeholderText}">
                        <button type="button" class="discord-select__trigger" data-preview-select-trigger ${hasOptions ? '' : 'disabled'} aria-haspopup="listbox" aria-expanded="false">
                            <span class="discord-select__value" data-preview-select-label>${placeholderText}</span>
                            <span class="discord-select__chevron" aria-hidden="true"></span>
                        </button>
                        <span class="discord-select__meta" data-preview-select-meta>${metaLabel}</span>
                        <div class="discord-select__dropdown" data-preview-select-dropdown hidden role="listbox">
                            ${optionItems}
                        </div>
                    </div>
                `);
            });
        }

        if (componentRows.length) {
            embedPreviewComponents.innerHTML = componentRows.join('');
            embedPreviewComponents.hidden = false;
        } else {
            embedPreviewComponents.hidden = true;
            embedPreviewComponents.innerHTML = '';
        }

        initializePreviewSelectInteractions();
        closeAllPreviewSelects();
    }
}

function initializePreviewSelectInteractions() {
    if (!embedPreviewComponents || embedPreviewSelectHandlersBound) return;

    embedPreviewComponents.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-preview-select-trigger]');
        if (trigger) {
            const selectEl = trigger.closest('[data-preview-select]');
            if (!selectEl || trigger.disabled) return;
            if (selectEl.classList.contains('is-open')) {
                closePreviewSelect(selectEl);
            } else {
                openPreviewSelect(selectEl);
            }
            event.preventDefault();
            event.stopPropagation();
            return;
        }

        const optionEl = event.target.closest('.discord-select__option');
        if (optionEl) {
            const selectEl = optionEl.closest('[data-preview-select]');
            if (!selectEl) return;
            const maxSelections = Number(selectEl.getAttribute('data-preview-select-max')) || 1;
            markPreviewSelectOption(selectEl, optionEl);
            if (maxSelections === 1) {
                closePreviewSelect(selectEl);
            }
            event.preventDefault();
            event.stopPropagation();
        }
    });

    document.addEventListener('click', handlePreviewSelectOutsideClick);
    document.addEventListener('scroll', handlePreviewSelectScroll, true);
    document.addEventListener('keydown', handlePreviewSelectKeydown);

    embedPreviewSelectHandlersBound = true;
}

function handlePreviewSelectOutsideClick(event) {
    if (!embedPreviewComponents) return;
    const clickedSelect = event.target.closest('[data-preview-select]');
    if (!clickedSelect || !embedPreviewComponents.contains(clickedSelect)) {
        closeAllPreviewSelects();
        return;
    }

    const openSelect = embedPreviewComponents.querySelector('[data-preview-select].is-open');
    if (openSelect && clickedSelect !== openSelect) {
        closeAllPreviewSelects(clickedSelect);
    }
}

function handlePreviewSelectKeydown(event) {
    if (event.key === 'Escape') {
        closeAllPreviewSelects();
    }
}

function handlePreviewSelectScroll(event) {
    if (!embedPreviewComponents) return;
    if (!embedPreviewComponents.contains(event.target)) return;
    const openSelect = embedPreviewComponents.querySelector('[data-preview-select].is-open');
    if (openSelect) {
        closePreviewSelect(openSelect);
    }
}

function openPreviewSelect(selectEl) {
    if (!selectEl) return;
    const trigger = selectEl.querySelector('[data-preview-select-trigger]');
    const dropdown = selectEl.querySelector('[data-preview-select-dropdown]');
    if (!trigger || !dropdown || trigger.disabled) return;
    closeAllPreviewSelects(selectEl);
    selectEl.classList.add('is-open');
    dropdown.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
}

function closePreviewSelect(selectEl) {
    if (!selectEl) return;
    const trigger = selectEl.querySelector('[data-preview-select-trigger]');
    const dropdown = selectEl.querySelector('[data-preview-select-dropdown]');
    selectEl.classList.remove('is-open');
    if (dropdown && dropdown.hidden === false) {
        dropdown.hidden = true;
    }
    if (trigger) {
        trigger.setAttribute('aria-expanded', 'false');
    }
}

function closeAllPreviewSelects(except) {
    if (!embedPreviewComponents) return;
    embedPreviewComponents.querySelectorAll('[data-preview-select]').forEach((selectEl) => {
        if (except && selectEl === except) return;
        closePreviewSelect(selectEl);
    });
}

function markPreviewSelectOption(selectEl, optionEl) {
    if (!selectEl || !optionEl) return;
    const options = Array.from(selectEl.querySelectorAll('.discord-select__option'));
    const max = Number(selectEl.getAttribute('data-preview-select-max')) || 1;
    const isMultiSelect = max > 1;

    if (isMultiSelect) {
        const alreadySelected = optionEl.classList.contains('is-selected');
        if (alreadySelected) {
            optionEl.classList.remove('is-selected');
            optionEl.setAttribute('aria-selected', 'false');
        } else {
            const currentSelected = options.filter((option) => option.classList.contains('is-selected')).length;
            if (currentSelected >= max) {
                optionEl.classList.add('is-denied');
                setTimeout(() => optionEl.classList.remove('is-denied'), 180);
                return;
            }
            optionEl.classList.add('is-selected');
            optionEl.setAttribute('aria-selected', 'true');
        }
    } else {
        options.forEach((option) => {
            const isSelected = option === optionEl;
            option.classList.toggle('is-selected', isSelected);
            option.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        });
    }

    const selectedOptions = options.filter((option) => option.classList.contains('is-selected'));
    const valueEl = selectEl.querySelector('[data-preview-select-label]');
    if (valueEl) {
        if (selectedOptions.length) {
            const labels = selectedOptions.map((option) => option.querySelector('.discord-select__option-label')?.textContent?.trim()
                || option.textContent.trim()).join(', ');
            valueEl.textContent = labels;
            selectEl.classList.add('has-selection');
        } else {
            const placeholder = selectEl.getAttribute('data-preview-placeholder') || 'Select an option';
            valueEl.textContent = placeholder;
            selectEl.classList.remove('has-selection');
        }
    }

    const metaEl = selectEl.querySelector('[data-preview-select-meta]');
    if (metaEl) {
        const min = Number(selectEl.getAttribute('data-preview-select-min')) || 0;
        const selectedCount = selectedOptions.length;
        metaEl.textContent = `${selectedCount}/${max}`;
        metaEl.classList.toggle('is-warning', selectedCount < min);
    }
}

async function uploadEmbedMedia(file) {
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(EMBED_MEDIA_UPLOAD_ENDPOINT, {
        method: 'POST',
        body: formData
    });

    if (!response.ok) {
        throw new Error('Upload failed. Please try again.');
    }

    let payload;
    try {
        payload = await response.json();
    } catch (_error) {
        throw new Error('Upload failed. Please try again.');
    }

    const url = payload?.url;
    if (!url) {
        throw new Error('Upload failed. Please try again.');
    }

    return url;
}

async function handleEmbedMediaUploadInput(event) {
    const input = event.target;
    if (!input?.dataset?.embedPath) return;

    const { embedPath: path } = input.dataset;
    const file = input.files?.[0];
    input.value = '';

    if (!file) return;

    if (file.size > EMBED_MEDIA_MAX_SIZE) {
        setEmbedMediaFeedback(path, 'Image is too large. Choose a file under 8 MB.', 'error');
        return;
    }

    if (file.type && EMBED_MEDIA_ALLOWED_TYPES.length && !EMBED_MEDIA_ALLOWED_TYPES.includes(file.type)) {
        setEmbedMediaFeedback(path, 'Unsupported file type. Use PNG, JPG, GIF, or WEBP.', 'error');
        return;
    }

    setEmbedMediaFeedback(path, 'Uploading image...', 'neutral');
    setEmbedMediaUploading(path, true);

    try {
        const url = await uploadEmbedMedia(file);
        const sanitized = applyEmbedDraftUpdate(path, url, 'text');
        updateEmbedMediaCard(path, sanitized);
        setEmbedMediaFeedback(path, 'Image uploaded. Save to keep changes.', 'success');
        updateEmbedEditorFooter('Media uploaded. Remember to save.', 'success');
    } catch (error) {
        console.error('[embed-builder] Failed to upload media:', error);
        const message = error?.message && typeof error.message === 'string'
            ? error.message
            : 'Upload failed. Please try again.';
        setEmbedMediaFeedback(path, message, 'error');
        updateEmbedEditorFooter('Upload failed. Try again.', 'error');
    } finally {
        setEmbedMediaUploading(path, false);
    }
}

function renderEmbedSendControls() {
    if (!embedSendContainer) return;

    if (embedSendBuilderSelect) {
        const savedBuilders = embedBuildersState.filter((builder) => builder.id);
        if (!savedBuilders.length) {
            embedSendBuilderSelect.innerHTML = '<option value="">No saved builders</option>';
            embedSendBuilderSelect.disabled = true;
        } else {
            embedSendBuilderSelect.innerHTML = ['<option value="">Select builder</option>']
                .concat(savedBuilders.map((builder) => `<option value="${builder.id}">${escapeHtml(builder.name || 'Untitled embed')}</option>`))
                .join('');
            embedSendBuilderSelect.disabled = false;
        }
    }

    if (embedSendChannelSelect) {
        const channelOptions = buildChannelOptions();
        embedSendChannelSelect.innerHTML = channelOptions;
        embedSendChannelSelect.disabled = !guildResources.channels.length;
        enhanceSelectAsCombo(embedSendChannelSelect, {
            kind: 'channel',
            placeholder: 'Select a channel',
            searchPlaceholder: 'Search channels...'
        });
    }

    if (embedSendButton) {
        embedSendButton.disabled = embedBuilderSending;
    }
}

function refreshEmbedBuilderUI() {
    renderEmbedBuilderList();
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    renderEmbedSendControls();
}

function setEmbedSendFeedback(message = '', tone = 'neutral') {
    if (!embedSendFeedback) return;
    embedSendFeedback.textContent = message;
    embedSendFeedback.classList.remove('success', 'error');
    if (tone === 'success') {
        embedSendFeedback.classList.add('success');
    } else if (tone === 'error') {
        embedSendFeedback.classList.add('error');
    }
}

function generateEmbedId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 8)}`;
}

function createDefaultButton() {
    return {
        id: generateEmbedId(),
        label: 'New button',
        style: 'secondary',
        action: 'none',
        targetId: null,
        url: null,
        replyMessage: '',
        emoji: null
    };
}

function createDefaultSelectOption() {
    return {
        id: generateEmbedId(),
        label: 'Option',
        action: 'role',
        targetId: null,
        replyMessage: '',
        emoji: null
    };
}

function createDefaultSelectMenu() {
    return {
        id: generateEmbedId(),
        placeholder: 'Choose an option',
        minValues: 1,
        maxValues: 1,
        options: [createDefaultSelectOption()]
    };
}

function createDefaultEmbedField() {
    return {
        name: 'Field title',
        value: 'Field value',
        inline: false
    };
}

function ensureEmbedDraftArrays() {
    if (!embedBuilderDraft) return;
    if (!Array.isArray(embedBuilderDraft.buttons)) {
        embedBuilderDraft.buttons = [];
    }
    if (!Array.isArray(embedBuilderDraft.selectMenus)) {
        embedBuilderDraft.selectMenus = [];
    }
    if (!embedBuilderDraft.embed || typeof embedBuilderDraft.embed !== 'object') {
        embedBuilderDraft.embed = {};
    }
    if (!Array.isArray(embedBuilderDraft.embed.fields)) {
        embedBuilderDraft.embed.fields = [];
    } else if (embedBuilderDraft.embed.fields.length > EMBED_FIELD_LIMIT) {
        embedBuilderDraft.embed.fields = embedBuilderDraft.embed.fields.slice(0, EMBED_FIELD_LIMIT);
    }
    embedBuilderDraft.embed.fields = embedBuilderDraft.embed.fields.map((field) => ({
        name: field?.name ? String(field.name) : '',
        value: field?.value ? String(field.value) : '',
        inline: coerceInlineFlag(field?.inline)
    }));
    embedBuilderDraft.selectMenus.forEach((menu) => {
        if (!Array.isArray(menu.options)) {
            menu.options = [];
        }
    });
}

function openEmbedBuilder(builderId) {
    embedBuilderActiveId = builderId;
    if (!builderId) {
        embedBuilderDraft = null;
        embedBuilderBaseline = null;
        refreshEmbedBuilderUI();
        return;
    }

    const builder = embedBuildersState.find((item) => item.id === builderId);
    if (!builder) {
        embedBuilderDraft = null;
        embedBuilderBaseline = null;
        refreshEmbedBuilderUI();
        return;
    }

    embedBuilderDraft = cloneEmbedBuilder(builder);
    embedBuilderBaseline = cloneEmbedBuilder(builder);
    ensureEmbedDraftArrays();
    refreshEmbedBuilderUI();
}

function startNewEmbedBuilder() {
    embedBuilderActiveId = null;
    embedBuilderDraft = createEmptyEmbedDraft();
    embedBuilderBaseline = null;
    ensureEmbedDraftArrays();
    refreshEmbedBuilderUI();
}

async function loadEmbedBuilders() {
    if (!embedPanel) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/embed-builders`, {
            loaderMessage: 'Loading embed builders...'
        });
        const builders = Array.isArray(response?.builders) ? response.builders : [];
        embedBuildersState = builders.map((builder) => normalizeEmbedBuilder(builder));

        if (embedBuildersState.length) {
            const preferredId = embedBuilderActiveId || embedBuildersState[0].id;
            openEmbedBuilder(preferredId);
        } else {
            embedBuilderDraft = null;
            embedBuilderBaseline = null;
            embedBuilderActiveId = null;
            refreshEmbedBuilderUI();
        }
    } catch (error) {
        console.error('[embed-builder] Failed to load embed builders:', error);
        if (embedListContainer) {
            embedListContainer.innerHTML = `<div class="empty-state">${escapeHtml(error.message || 'Unable to load embed builders.')}</div>`;
        }
    }
}

function addEmbedButton() {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    if (embedBuilderDraft.buttons.length >= EMBED_BUTTON_LIMIT) return;
    embedBuilderDraft.buttons.push(createDefaultButton());
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function removeEmbedButton(index) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    embedBuilderDraft.buttons.splice(index, 1);
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function moveEmbedButton(index, direction) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= embedBuilderDraft.buttons.length) return;
    const [item] = embedBuilderDraft.buttons.splice(index, 1);
    embedBuilderDraft.buttons.splice(targetIndex, 0, item);
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function addEmbedSelectMenu() {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    if (embedBuilderDraft.selectMenus.length >= EMBED_SELECT_LIMIT) return;
    embedBuilderDraft.selectMenus.push(createDefaultSelectMenu());
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function addEmbedField() {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    if (embedBuilderDraft.embed.fields.length >= EMBED_FIELD_LIMIT) return;
    embedBuilderDraft.embed.fields.push(createDefaultEmbedField());
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function removeEmbedSelectMenu(index) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    embedBuilderDraft.selectMenus.splice(index, 1);
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function removeEmbedField(index) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    embedBuilderDraft.embed.fields.splice(index, 1);
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function moveEmbedSelectMenu(index, direction) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= embedBuilderDraft.selectMenus.length) return;
    const [item] = embedBuilderDraft.selectMenus.splice(index, 1);
    embedBuilderDraft.selectMenus.splice(targetIndex, 0, item);
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function moveEmbedField(index, direction) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= embedBuilderDraft.embed.fields.length) return;
    const [item] = embedBuilderDraft.embed.fields.splice(index, 1);
    embedBuilderDraft.embed.fields.splice(targetIndex, 0, item);
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function addSelectMenuOption(menuIndex) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    const menu = embedBuilderDraft.selectMenus[menuIndex];
    if (!menu) return;
    if (menu.options.length >= EMBED_SELECT_OPTIONS_LIMIT) return;
    menu.options.push(createDefaultSelectOption());
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function toggleEmbedFieldInline(index) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    const field = embedBuilderDraft.embed.fields[index];
    if (!field) return;
    field.inline = !field.inline;
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function removeSelectMenuOption(menuIndex, optionIndex) {
    if (!embedBuilderDraft) return;
    ensureEmbedDraftArrays();
    const menu = embedBuilderDraft.selectMenus[menuIndex];
    if (!menu) return;
    menu.options.splice(optionIndex, 1);
    renderEmbedBuilderEditor();
    renderEmbedBuilderPreview();
    updateEmbedEditorFooter();
}

function applyEmojiSelection(path, emoji) {
    if (!embedBuilderDraft) return;
    setEmbedDraftValue(path, emoji);
    renderEmbedBuilderPreview();
    renderEmbedBuilderEditor();
    updateEmbedEditorFooter();
}

function clearEmojiSelection(path) {
    applyEmojiSelection(path, null);
}

function buildReplyEmbedPayload(embed) {
    const normalized = normalizeReplyEmbed(embed);
    if (!normalized || isReplyEmbedEmpty(normalized)) return null;

    const filteredFields = Array.isArray(normalized.fields)
        ? normalized.fields.filter((field) => field && (field.name || field.value))
        : [];

    return {
        title: normalized.title || '',
        description: normalized.description || '',
        color: normalized.color || EMBED_COLOR_FALLBACK,
        footerText: normalized.footerText || '',
        footerIcon: normalized.footerIcon || '',
        authorName: normalized.authorName || '',
        authorIcon: normalized.authorIcon || '',
        thumbnail: normalized.thumbnail || '',
        image: normalized.image || '',
        fields: filteredFields.slice(0, EMBED_FIELD_LIMIT).map((field) => ({
            name: field?.name || '',
            value: field?.value || '',
            inline: coerceInlineFlag(field?.inline)
        }))
    };
}

function buildEmbedPayloadForRequest(draft) {
    return {
        name: draft.name,
        message: draft.message,
        embed: {
            enabled: Boolean(draft.embed?.enabled),
            title: draft.embed?.title || '',
            description: draft.embed?.description || '',
            color: draft.embed?.color || EMBED_COLOR_FALLBACK,
            footerText: draft.embed?.footerText || '',
            footerIcon: draft.embed?.footerIcon || '',
            authorName: draft.embed?.authorName || '',
            authorIcon: draft.embed?.authorIcon || '',
            thumbnail: draft.embed?.thumbnail || '',
            image: draft.embed?.image || '',
            fields: Array.isArray(draft.embed?.fields)
                ? draft.embed.fields.slice(0, EMBED_FIELD_LIMIT).map((field) => ({
                    name: field?.name || '',
                    value: field?.value || '',
                    inline: coerceInlineFlag(field?.inline)
                }))
                : []
        },
        buttons: (draft.buttons || []).map((button) => ({
            id: button.id || generateEmbedId(),
            label: button.label,
            style: button.style,
            action: button.action,
            targetId: button.targetId,
            url: button.url,
            replyMessage: button.replyMessage,
            replyEmbed: buildReplyEmbedPayload(button.replyEmbed),
            emoji: button.emoji ? { ...button.emoji } : null
        })),
        selectMenus: (draft.selectMenus || []).map((menu) => ({
            id: menu.id || generateEmbedId(),
            placeholder: menu.placeholder,
            minValues: Number(menu.minValues) || 1,
            maxValues: Number(menu.maxValues) || 1,
            options: (menu.options || []).map((option) => ({
                id: option.id || generateEmbedId(),
                label: option.label,
                action: option.action,
                targetId: option.targetId,
                replyMessage: option.replyMessage,
                replyEmbed: buildReplyEmbedPayload(option.replyEmbed),
                emoji: option.emoji ? { ...option.emoji } : null
            }))
        }))
    };
}

async function saveEmbedBuilder() {
    if (!embedBuilderDraft || embedBuilderSaving) return;

    const payload = buildEmbedPayloadForRequest(embedBuilderDraft);
    if (!payload.message && !payload.embed.enabled) {
        updateEmbedEditorFooter('Add message content or enable the embed before saving.', 'error');
        return;
    }

    embedBuilderSaving = true;
    updateEmbedEditorFooter('Saving...');

    try {
        let response;
        if (embedBuilderDraft.id) {
            response = await fetchJSON(`/api/guild/${guildId}/embed-builders/${embedBuilderDraft.id}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
        } else {
            response = await fetchJSON(`/api/guild/${guildId}/embed-builders`, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
        }

        const savedBuilder = normalizeEmbedBuilder(response?.builder || {});
        const existingIndex = embedBuildersState.findIndex((builder) => builder.id === savedBuilder.id);
        if (existingIndex >= 0) {
            embedBuildersState[existingIndex] = savedBuilder;
        } else {
            embedBuildersState.push(savedBuilder);
        }

        embedBuilderDraft = cloneEmbedBuilder(savedBuilder);
        embedBuilderBaseline = cloneEmbedBuilder(savedBuilder);
        embedBuilderActiveId = savedBuilder.id;

        updateEmbedEditorFooter('Builder saved successfully.', 'success');
        refreshEmbedBuilderUI();
    } catch (error) {
        console.error('[embed-builder] Failed to save builder:', error);
        updateEmbedEditorFooter(error.message || 'Failed to save builder.', 'error');
    } finally {
        embedBuilderSaving = false;
        updateEmbedEditorFooter();
    }
}

async function deleteEmbedBuilder(builderId) {
    if (!builderId) return;
    const confirmed = window.confirm('Delete this embed builder? This cannot be undone.');
    if (!confirmed) return;

    try {
        await fetchJSON(`/api/guild/${guildId}/embed-builders/${builderId}`, {
            method: 'DELETE'
        });
        embedBuildersState = embedBuildersState.filter((builder) => builder.id !== builderId);
        if (embedBuilderActiveId === builderId) {
            if (embedBuildersState.length) {
                openEmbedBuilder(embedBuildersState[0].id);
            } else {
                embedBuilderDraft = null;
                embedBuilderBaseline = null;
                embedBuilderActiveId = null;
                refreshEmbedBuilderUI();
            }
        } else {
            refreshEmbedBuilderUI();
        }
    } catch (error) {
        console.error('[embed-builder] Failed to delete builder:', error);
        alert(error.message || 'Failed to delete builder.');
    }
}

function duplicateEmbedBuilder(builderId) {
    const builder = embedBuildersState.find((item) => item.id === builderId);
    if (!builder) return;
    const copy = cloneEmbedBuilder(builder);
    copy.id = null;
    copy.name = `${builder.name || 'Untitled embed'} copy`;
    embedBuilderDraft = copy;
    embedBuilderBaseline = null;
    embedBuilderActiveId = null;
    ensureEmbedDraftArrays();
    refreshEmbedBuilderUI();
    updateEmbedEditorFooter('Duplicated builder. Save to store it.', 'success');
}

async function sendEmbedBuilder() {
    if (!embedSendButton || embedBuilderSending) return;
    const builderId = embedSendBuilderSelect?.value;
    const channelId = embedSendChannelSelect?.value;

    if (!builderId) {
        setEmbedSendFeedback('Select a builder to send.', 'error');
        return;
    }
    if (!channelId) {
        setEmbedSendFeedback('Select a channel to send into.', 'error');
        return;
    }

    embedBuilderSending = true;
    setEmbedSendFeedback('Sending message...');
    if (embedSendButton) embedSendButton.disabled = true;

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/embed-builders/${builderId}/send`, {
            method: 'POST',
            body: JSON.stringify({ channelId })
        });

        const builder = embedBuildersState.find((item) => item.id === builderId);
        if (builder) {
            builder.lastMessage = response?.result || builder.lastMessage;
            if (embedBuilderActiveId === builderId) {
                embedBuilderDraft.lastMessage = { ...builder.lastMessage };
                if (embedBuilderBaseline) {
                    embedBuilderBaseline.lastMessage = { ...builder.lastMessage };
                }
            }
        }

        refreshEmbedBuilderUI();
        setEmbedSendFeedback('Sent successfully. Future updates will edit the same message.', 'success');
    } catch (error) {
        console.error('[embed-builder] Failed to send builder:', error);
        setEmbedSendFeedback(error.message || 'Failed to send embed.', 'error');
    } finally {
        embedBuilderSending = false;
        if (embedSendButton) embedSendButton.disabled = false;
    }
}

function handleEmbedPanelClick(event) {
    const emojiToggle = event.target.closest('[data-emoji-picker-toggle]');
    if (emojiToggle) {
        const picker = emojiToggle.closest('[data-emoji-picker]');
        const dropdown = picker?.querySelector('[data-emoji-picker-dropdown]');
        if (dropdown) {
            document.querySelectorAll('[data-emoji-picker-dropdown]').forEach((item) => { if (item !== dropdown) item.classList.add('hidden'); });
            dropdown.classList.toggle('hidden');
        }
        return;
    }
    const target = event.target.closest('[data-embed-action]');
    if (!target) return;

    const action = target.dataset.embedAction;
    const builderId = target.dataset.embedBuilderId;
    const index = Number(target.dataset.embedIndex);
    const menuIndex = Number(target.dataset.embedMenuIndex);
    const optionIndex = Number(target.dataset.embedOptionIndex);
    const path = target.dataset.embedPath;

    switch (action) {
        case 'create':
            startNewEmbedBuilder();
            break;
        case 'select':
            if (builderId) {
                openEmbedBuilder(builderId);
            }
            break;
        case 'duplicate':
            if (builderId) duplicateEmbedBuilder(builderId);
            break;
        case 'delete':
            if (builderId) deleteEmbedBuilder(builderId);
            break;
        case 'add-button':
            addEmbedButton();
            break;
        case 'add-field':
            addEmbedField();
            break;
        case 'remove-button':
            removeEmbedButton(index);
            break;
        case 'move-button-up':
            moveEmbedButton(index, -1);
            break;
        case 'move-button-down':
            moveEmbedButton(index, 1);
            break;
        case 'remove-field':
            removeEmbedField(index);
            break;
        case 'move-field-up':
            moveEmbedField(index, -1);
            break;
        case 'move-field-down':
            moveEmbedField(index, 1);
            break;
        case 'toggle-field-inline':
            toggleEmbedFieldInline(index);
            break;
        case 'add-select':
            addEmbedSelectMenu();
            break;
        case 'open-reply-embed':
            if (path) openReplyEmbedModal(path);
            break;
        case 'remove-select':
            removeEmbedSelectMenu(index);
            break;
        case 'move-select-up':
            moveEmbedSelectMenu(index, -1);
            break;
        case 'move-select-down':
            moveEmbedSelectMenu(index, 1);
            break;
        case 'add-option':
            addSelectMenuOption(index);
            break;
        case 'remove-option':
            removeSelectMenuOption(menuIndex, optionIndex);
            break;
        case 'choose-emoji':
            if (path) {
                applyEmojiSelection(path, {
                    id: target.dataset.emojiId,
                    name: target.dataset.emojiName,
                    animated: target.dataset.emojiAnimated === '1'
                });
            }
            break;
        case 'clear-emoji':
            if (path) {
                clearEmojiSelection(path);
            }
            break;
        case 'trigger-upload':
            if (path) {
                const uploadCard = getEmbedMediaCard(path);
                const inputEl = uploadCard?.querySelector('[data-embed-upload-input]');
                inputEl?.click();
            }
            break;
        case 'clear-media':
            if (path) {
                const cleared = applyEmbedDraftUpdate(path, '', 'text');
                updateEmbedMediaCard(path, cleared);
                setEmbedMediaFeedback(path, 'Media removed. Save to keep changes.');
                updateEmbedEditorFooter('Media removed. Save to keep changes.', 'neutral');
            }
            break;
        case 'save':
            saveEmbedBuilder();
            break;
        case 'reset':
            if (embedBuilderBaseline) {
                embedBuilderDraft = cloneEmbedBuilder(embedBuilderBaseline);
                ensureEmbedDraftArrays();
                refreshEmbedBuilderUI();
                updateEmbedEditorFooter('Changes reverted.', 'success');
            } else {
                embedBuilderDraft = createEmptyEmbedDraft();
                ensureEmbedDraftArrays();
                refreshEmbedBuilderUI();
            }
            break;
        case 'send':
            sendEmbedBuilder();
            break;
        default:
            break;
    }
}

function handleEmbedPanelInput(event) {
    if (event.target.matches('[data-emoji-search]')) {
        const picker = event.target.closest('[data-emoji-picker]');
        filterEmojiPicker(picker, event.target.value);
        return;
    }

    const field = event.target.dataset.embedField;
    if (!field || !embedBuilderDraft) return;

    let type = event.target.dataset.embedType || 'text';
    if (!event.target.dataset.embedType) {
        if (event.target.type === 'checkbox') {
            type = 'boolean';
        } else if (event.target.type === 'number') {
            type = 'number';
        } else if (event.target.type === 'color') {
            type = 'color';
        }
    }

    const rawValue = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    const sanitizedValue = applyEmbedDraftUpdate(field, rawValue, type);

    if (type === 'color' && typeof sanitizedValue === 'string' && event.target.value !== sanitizedValue) {
        event.target.value = sanitizedValue;
    } else if (type === 'number' && typeof sanitizedValue === 'number' && event.target.type === 'number') {
        event.target.value = String(sanitizedValue);
    }

    if (field) {
        const fieldNameMatch = field.match(/^embed\.fields\[(\d+)\]\.name$/);
        if (fieldNameMatch) {
            const fieldIndex = Number(fieldNameMatch[1]);
            const title = embedEditorContainer?.querySelector(`[data-embed-field-index="${fieldIndex}"] .embed-block-card__title`);
            if (title) {
                title.textContent = sanitizedValue ? String(sanitizedValue) : 'Field title';
            }
        }

        const buttonLabelMatch = field.match(/^buttons\[(\d+)\]\.label$/);
        if (buttonLabelMatch) {
            const buttonIndex = Number(buttonLabelMatch[1]);
            const title = embedEditorContainer?.querySelector(`[data-embed-button-index="${buttonIndex}"] .embed-block-card__title`);
            if (title) {
                title.textContent = sanitizedValue ? String(sanitizedValue) : 'New button';
            }
        }

        const selectPlaceholderMatch = field.match(/^selectMenus\[(\d+)\]\.placeholder$/);
        if (selectPlaceholderMatch) {
            const selectIndex = Number(selectPlaceholderMatch[1]);
            const title = embedEditorContainer?.querySelector(`[data-embed-select-index="${selectIndex}"] .embed-block-card__title`);
            if (title) {
                title.textContent = sanitizedValue ? String(sanitizedValue) : 'Choose an option';
            }
        }

        const optionLabelMatch = field.match(/^selectMenus\[(\d+)\]\.options\[(\d+)\]\.label$/);
        if (optionLabelMatch) {
            const menuIndex = Number(optionLabelMatch[1]);
            const optionIndex = Number(optionLabelMatch[2]);
            const title = embedEditorContainer?.querySelector(`[data-embed-select-index="${menuIndex}"] [data-embed-option-index="${optionIndex}"] .embed-option-card__title`);
            if (title) {
                title.textContent = sanitizedValue ? String(sanitizedValue) : 'Option';
            }
        }

    }

    if (field === 'embed.enabled' || field.endsWith('.action') || field.endsWith('.style')) {
        renderEmbedBuilderEditor();
    }
}

function handleEmbedPanelChange(event) {
    if (event.target.matches('[data-embed-upload-input]')) {
        handleEmbedMediaUploadInput(event);
        return;
    }
    handleEmbedPanelInput(event);
}

function buildDefaultProtectionState() {
    return { ...PROTECTION_DEFAULT_STATE };
}

function sanitizeProtectionLimitValue(value, fallback) {
    const baseline = typeof fallback === 'number' ? fallback : PROTECTION_LIMIT_MIN;
    if (value === null || value === undefined || value === '') {
        return baseline;
    }

    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
        const rounded = Math.round(numeric);
        if (!Number.isNaN(rounded)) {
            return Math.min(PROTECTION_LIMIT_MAX, Math.max(PROTECTION_LIMIT_MIN, rounded));
        }
    }

    const parsed = Number.parseInt(String(value), 10);
    if (Number.isFinite(parsed)) {
        return Math.min(PROTECTION_LIMIT_MAX, Math.max(PROTECTION_LIMIT_MIN, parsed));
    }

    return baseline;
}

function sanitizeSnowflakeList(values) {
    if (!values) return [];
    const list = Array.isArray(values)
        ? values
        : String(values ?? '')
            .split(/[\s,]+/)
            .filter(Boolean);

    const unique = new Set();
    list.forEach((value) => {
        const normalized = typeof value === 'number'
            ? String(Math.trunc(value))
            : String(value || '').trim();
        if (/^\d{5,}$/.test(normalized)) {
            unique.add(normalized);
        }
    });
    return Array.from(unique);
}

function sanitizeSingleSnowflake(value) {
    if (value === null || value === undefined) return null;
    const normalized = typeof value === 'number' ? String(Math.trunc(value)) : String(value).trim();
    return /^\d{5,}$/.test(normalized) ? normalized : null;
}

function sanitizeProtectionActionValue(value, fallback) {
    const normalized = typeof value === 'string' ? value.toLowerCase() : '';
    return PROTECTION_ACTION_OPTIONS.some((option) => option.value === normalized) ? normalized : fallback;
}

function cloneProtectionState(source = {}) {
    const state = buildDefaultProtectionState();
    state.action = sanitizeProtectionActionValue(source.action, PROTECTION_DEFAULT_STATE.action);
    state.warnEscalations = source.warnEscalations && typeof source.warnEscalations === 'object' ? source.warnEscalations : {};

    PROTECTION_BOOLEAN_FIELDS.forEach(({ key }) => {
        state[key] = Boolean(source[key]);
    });

    PROTECTION_LIMIT_FIELDS.forEach(({ key, logChannelKey, enabledKey, actionKey }) => {
        state[key] = sanitizeProtectionLimitValue(source[key], PROTECTION_DEFAULT_STATE[key]);
        if (logChannelKey) {
            state[logChannelKey] = sanitizeSingleSnowflake(source[logChannelKey]);
        }
        if (enabledKey) {
            const fallback = PROTECTION_DEFAULT_STATE[enabledKey] !== undefined ? PROTECTION_DEFAULT_STATE[enabledKey] : true;
            state[enabledKey] = source[enabledKey] === undefined ? fallback : Boolean(source[enabledKey]);
        }
        if (actionKey) {
            state[actionKey] = sanitizeProtectionActionValue(source[actionKey], PROTECTION_DEFAULT_STATE[actionKey]);
        }
    });

    PROTECTION_INSTANT_FIELDS.forEach(({ actionKey, logChannelKey }) => {
        if (actionKey) {
            state[actionKey] = sanitizeProtectionActionValue(source[actionKey], PROTECTION_DEFAULT_STATE[actionKey]);
        }
        if (logChannelKey) {
            state[logChannelKey] = sanitizeSingleSnowflake(source[logChannelKey]);
        }
    });

    [...PROTECTION_LIMIT_FIELDS, ...PROTECTION_INSTANT_FIELDS].forEach((definition) => {
        if (!definition.actionKey) return;
        const { value, unit } = getDurationFieldKeys(definition);
        state[value] = sanitizeProtectionDurationValue(source[value], PROTECTION_DEFAULT_STATE[value]);
        state[unit] = sanitizeProtectionDurationUnit(source[unit], PROTECTION_DEFAULT_STATE[unit]);
    });

    PROTECTION_INSTANT_FIELDS.forEach((definition) => {
        if (!definition.hasIgnoreList) return;
        const { roles, channels, categories } = getIgnoreFieldKeys(definition.key);
        state[roles] = sanitizeSnowflakeList(source[roles]);
        state[channels] = sanitizeSnowflakeList(source[channels]);
        state[categories] = sanitizeSnowflakeList(source[categories]);
    });
    state.antilinkTargetChannels = sanitizeSnowflakeList(source.antilinkTargetChannels);

    return state;
}

function describeLimitStrictness(value) {
    if (value <= 3) return 'Aggressive';
    if (value >= 8) return 'Relaxed';
    return 'Balanced';
}

function serializeProtectionState(state) {
    if (!state) return '';
    const snapshot = { action: state.action, warnEscalations: state.warnEscalations || {} };
    PROTECTION_BOOLEAN_FIELDS.forEach(({ key }) => {
        snapshot[key] = Boolean(state[key]);
    });
    PROTECTION_LIMIT_FIELDS.forEach(({ key, logChannelKey, enabledKey, actionKey }) => {
        snapshot[key] = Number(state[key]);
        if (logChannelKey) {
            snapshot[logChannelKey] = sanitizeSingleSnowflake(state[logChannelKey]);
        }
        if (enabledKey) {
            snapshot[enabledKey] = Boolean(state[enabledKey]);
        }
        if (actionKey) {
            snapshot[actionKey] = state[actionKey];
        }
    });
    PROTECTION_INSTANT_FIELDS.forEach(({ actionKey, logChannelKey }) => {
        if (actionKey) {
            snapshot[actionKey] = state[actionKey];
        }
        if (logChannelKey) {
            snapshot[logChannelKey] = sanitizeSingleSnowflake(state[logChannelKey]);
        }
    });
    [...PROTECTION_LIMIT_FIELDS, ...PROTECTION_INSTANT_FIELDS].forEach((definition) => {
        if (!definition.actionKey) return;
        const { value, unit } = getDurationFieldKeys(definition);
        snapshot[value] = sanitizeProtectionDurationValue(state[value], PROTECTION_DEFAULT_STATE[value]);
        snapshot[unit] = sanitizeProtectionDurationUnit(state[unit], PROTECTION_DEFAULT_STATE[unit]);
    });
    PROTECTION_INSTANT_FIELDS.forEach((definition) => {
        if (!definition.hasIgnoreList) return;
        const { roles, channels, categories } = getIgnoreFieldKeys(definition.key);
        snapshot[roles] = sanitizeSnowflakeList(state[roles]).sort();
        snapshot[channels] = sanitizeSnowflakeList(state[channels]).sort();
        snapshot[categories] = sanitizeSnowflakeList(state[categories]).sort();
    });
    snapshot.antilinkTargetChannels = sanitizeSnowflakeList(state.antilinkTargetChannels).sort();
    return JSON.stringify(snapshot);
}

function getSortedRoles() {
    const roles = Array.isArray(guildResources.roles) ? guildResources.roles : [];
    return [...roles].sort((a, b) => {
        const posDiff = (b.position ?? 0) - (a.position ?? 0);
        if (posDiff !== 0) return posDiff;
        return (a.name || '').localeCompare(b.name || '');
    });
}

function resolveRoleColorHex(role) {
    const raw = role?.color;
    if (typeof raw === 'number') {
        if (raw <= 0) return '';
        return `#${raw.toString(16).padStart(6, '0')}`;
    }
    if (typeof raw === 'string') {
        if (!raw) return '';
        if (raw.startsWith('#') && raw.length === 7) return raw;
        const parsed = Number(raw);
        if (!Number.isNaN(parsed) && parsed > 0) {
            return `#${parsed.toString(16).padStart(6, '0')}`;
        }
    }
    return '';
}

function getRoleSelectionDisplay(roleId) {
    if (!roleId) {
        return {
            id: null,
            label: 'No role selected',
            color: '',
            isNone: true,
            isUnknown: false
        };
    }

    const roles = Array.isArray(guildResources.roles) ? guildResources.roles : [];
    const match = roles.find((role) => role.id === roleId);
    if (!match) {
        return {
            id: roleId ? String(roleId) : null,
            label: `Unknown role (${roleId})`,
            color: '',
            isNone: false,
            isUnknown: true
        };
    }

    const resolvedId = match.id ? String(match.id) : null;
    return {
        id: resolvedId,
        label: match.name || resolvedId || '',
        color: resolveRoleColorHex(match),
        isNone: false,
        isUnknown: false
    };
}

function renderRoleOptions(roleKey, selectedRoleId) {
    const options = [];

    const noneSelected = !selectedRoleId;
    options.push(`
        <label class="role-option role-option--none" data-role-option data-role-id="" data-role-name="No role selected" data-role-color="">
            <input type="radio" name="role-${roleKey}" value="" ${noneSelected ? 'checked' : ''} data-role-option-input>
            <span class="role-option__swatch"></span>
            <span class="role-option__name">No role selected</span>
        </label>
    `);

    const sortedRoles = getSortedRoles();
    sortedRoles.forEach((role) => {
        if (!role || !role.id) return;
        const roleId = String(role.id);
        const color = resolveRoleColorHex(role);
        const isActive = roleId === (selectedRoleId ?? '');
        const displayName = role.name ? String(role.name) : roleId;
        const style = color ? ` style="--role-color:${color};"` : '';
        options.push(`
            <label class="role-option" data-role-option data-role-id="${escapeHtml(roleId)}" data-role-name="${escapeHtml(displayName)}" data-role-color="${escapeHtml(color)}"${style}>
                <input type="radio" name="role-${roleKey}" value="${escapeHtml(roleId)}" ${isActive ? 'checked' : ''} data-role-option-input>
                <span class="role-option__swatch"></span>
                <span class="role-option__name">${escapeHtml(displayName)}</span>
            </label>
        `);
    });

    return options.join('');
}

function renderRoleCard(field, state) {
    const currentRoleId = state?.[field.key] || null;
    const options = [
        '<option value="">No role selected</option>',
        ...getSortedRoles()
            .filter((role) => role?.id)
            .map((role) => {
                const roleId = String(role.id);
                const selected = roleId === String(currentRoleId || '') ? ' selected' : '';
                return `<option value="${escapeHtml(roleId)}"${selected}>${escapeHtml(role.name || roleId)}</option>`;
            })
    ].join('');

    return `
        <div class="role-card" data-role-card="${field.key}">
            <div class="role-card__heading">
                <h3>${escapeHtml(field.label)}</h3>
                <p class="role-card__hint">${escapeHtml(field.hint)}</p>
            </div>
            <select class="role-settings-select" data-role-setting-select="${field.key}" aria-label="${escapeHtml(field.label)}">${options}</select>
        </div>
    `;
}

function renderRoleSettings() {
    if (!roleSettingsContainer) return;
    if (!roleSettingsState) {
        roleSettingsContainer.innerHTML = '<div class="empty-state">Role assignments will appear here once loaded.</div>';
        return;
    }

    const cards = ROLE_SETTINGS_FIELDS.map((field) => renderRoleCard(field, roleSettingsState)).join('');
    roleSettingsContainer.innerHTML = cards;
    roleSettingsContainer.querySelectorAll('[data-role-setting-select]').forEach((select) => {
        enhanceSelectAsCombo(select, {
            kind: 'role',
            placeholder: 'No role selected',
            searchPlaceholder: 'Search roles...'
        });
    });
}

function setRoleSettingsFeedback(message = '', tone = 'neutral') {
    if (!roleSettingsFeedback) return;
    roleSettingsFeedback.textContent = message;
    roleSettingsFeedback.classList.remove('success', 'error');
    if (tone === 'success') {
        roleSettingsFeedback.classList.add('success');
    } else if (tone === 'error') {
        roleSettingsFeedback.classList.add('error');
    }
}

function isRoleSettingsDirty() {
    if (!roleSettingsState || !roleSettingsBaseline) return false;
    return ROLE_SETTINGS_FIELDS.some(({ key }) => {
        const current = roleSettingsState[key] || null;
        const baseline = roleSettingsBaseline[key] || null;
        return current !== baseline;
    });
}

function isRoleReasonsDirty() {
    if (!roleReasonsState || !roleReasonsBaseline) return false;
    return serializeRoleReasonsState(roleReasonsState) !== serializeRoleReasonsState(roleReasonsBaseline);
}

function openSelectorDropdown(selector) {
    if (!selector) return;
    const isRoleDropdown = selector.classList.contains('role-dropdown');
    selector.classList.add(isRoleDropdown ? 'role-dropdown--open' : 'multi-selector--open');
    const list = selector.querySelector('[data-selector-list]');
    if (list) {
        list.setAttribute('aria-hidden', 'false');
    }
    selector.querySelector('[data-command-selector-trigger]')?.setAttribute('aria-expanded', 'true');
    const roleKey = selector.dataset.roleSelector || '';
    if (roleKey) {
        const trigger = findRoleTrigger(roleKey);
        if (trigger) {
            trigger.classList.add('role-selector__trigger--open');
            trigger.setAttribute('aria-expanded', 'true');
        }
    }
}

function closeSelectorDropdown(selector) {
    if (!selector) return;
    if (selector.classList.contains('multi-selector--inline')) return;
    const isRoleDropdown = selector.classList.contains('role-dropdown');
    selector.classList.remove(isRoleDropdown ? 'role-dropdown--open' : 'multi-selector--open');
    const list = selector.querySelector('[data-selector-list]');
    if (list) {
        list.setAttribute('aria-hidden', 'true');
    }
    selector.querySelector('[data-command-selector-trigger]')?.setAttribute('aria-expanded', 'false');
    const roleKey = selector.dataset.roleSelector || '';
    if (roleKey) {
        const trigger = findRoleTrigger(roleKey);
        if (trigger) {
            trigger.classList.remove('role-selector__trigger--open');
            trigger.setAttribute('aria-expanded', 'false');
        }
    }
}

function closeAllSelectors(exceptSelector) {
    getAllSelectorContainers().forEach((container) => {
        container.querySelectorAll('.multi-selector, .role-dropdown').forEach((selector) => {
            if (!exceptSelector || selector !== exceptSelector) {
                closeSelectorDropdown(selector);
            }
        });
    });
}
function renderOverview(overview) {
    if (!overview) {
        overviewStats.innerHTML = '<div class="empty-state">No overview data available for this guild.</div>';
        return;
    }

    const tiles = [
        {
            title: 'Prefix',
            value: overview.prefix || '-',
            hint: 'Current command trigger'
        },
        {
            title: 'Status message',
            value: overview.status?.message || 'Vice Store',
            hint: 'Presence displayed by the bot'
        },
        {
            title: 'Commands enabled',
            value: `${overview.commands.enabled}/${overview.commands.total}`,
            hint: 'Active commands out of total'
        },
        {
            title: 'Protections',
            value: overview.protections.toggle
                ? (overview.protections.ownerProtection ? 'Guarded' : 'Enabled')
                : 'Disabled',
            hint: (() => {
                const mode = String(overview.protections.allowedEnterWeb || 'none').toLowerCase();
                const modeLabelMap = {
                    none: 'Owner only',
                    owneradmin: 'Owner + full access list',
                    admins: 'Owner + admins'
                };
                const modeLabel = modeLabelMap[mode] || modeLabelMap.none;
                const trusted = Number(overview.protections.allows || 0);
                const admins = Number(overview.protections.admins || 0);
                return `${modeLabel} • ${trusted} full access • ${admins} dashboard admins`;
            })()
        },
        {
            title: 'Welcome module',
            value: overview.welcome.toggle ? 'Active' : 'Inactive',
            hint: overview.welcome.message ? 'Custom message set' : 'Default messaging'
        },
        {
            title: 'Logging channels',
            value: `${overview.logging.enabled}/${overview.logging.total}`,
            hint: 'Modules with logging destinations'
        },
        {
            title: 'Prison records',
            value: overview.prisons,
            hint: 'Stored active prisons'
        },
        {
            title: 'Bad words list',
            value: overview.badWordsCount,
            hint: 'Terms filtered automatically'
        }
    ];

    overviewStats.innerHTML = tiles.map((tile) => `
        <div class="guild-card" style="gap:0.75rem;">
            <h4 style="margin:0;">${tile.title}</h4>
            <span style="font-size:1.75rem; font-weight:700;">${tile.value}</span>
            <p style="color: var(--text-secondary); margin:0;">${tile.hint}</p>
        </div>
    `).join('');
}

function normalizePrefix(value) {
    return (value ?? '').trim() || '-';
}

function setOriginalPrefix(value) {
    originalPrefix = normalizePrefix(value);
    refreshChangeBar();
}

function isPrefixDirty() {
    if (!prefixInput) return false;
    return normalizePrefix(prefixInput.value) !== originalPrefix;
}

function toggleChangeBar(visible) {
    if (!changeBar) return;
    changeBar.classList.toggle('active', visible);
    changeBar.setAttribute('aria-hidden', String(!visible));
}

function refreshChangeBar() {
    toggleChangeBar(
        isPrefixDirty()
        || isLoggingDirty()
        || isWelcomeDirty()
        || isNewAccountsDirty()
        || isRoleSettingsDirty()
        || isRoleReasonsDirty()
        || isLevelingDirty()
        || isProtectionDirty()
        || isOwnerAccessDirty()
    );
}

function isLoggingDirty() {
    return loggingDirty.size > 0;
}

function isWelcomeDirty() {
    if (!welcomeState || !welcomeBaseline) return false;
    return serializeWelcomeState(welcomeState) !== serializeWelcomeState(welcomeBaseline);
}

function isNewAccountsDirty() {
    if (!newAccountsState || !newAccountsBaseline) return false;
    return serializeNewAccountsState(newAccountsState) !== serializeNewAccountsState(newAccountsBaseline);
}

function isProtectionDirty() {
    if (!protectionState || !protectionBaseline) return false;
    return serializeProtectionState(protectionState) !== serializeProtectionState(protectionBaseline);
}

function escapeHtml(text = '') {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/* ══════════════════════ Searchable combo-select (ZMN style) ══════════════════════
 * Enhances a plain <select> into a Radix/shadcn-style searchable combobox trigger
 * while keeping the underlying <select> as the single source of truth (value +
 * change events), so all existing read/write/listener code keeps working untouched.
 */
const COMBO_SELECT_REGISTRY = new WeakMap();

const COMBO_SELECT_ICONS = {
    channel: '<line x1="4" x2="20" y1="9" y2="9"></line><line x1="4" x2="20" y1="15" y2="15"></line><line x1="10" x2="8" y1="3" y2="21"></line><line x1="16" x2="14" y1="3" y2="21"></line>',
    role: '<path d="M2 21a8 8 0 0 1 13.292-6"></path><circle cx="10" cy="8" r="5"></circle><path d="M19 16v6"></path><path d="M22 19h-6"></path>'
};

function closeAllComboSelects(except = null) {
    document.querySelectorAll('.combo-select.is-open').forEach((wrapper) => {
        if (wrapper !== except) wrapper.__comboClose?.();
    });
}

function filterComboSelectList(panel, query) {
    const normalized = query.trim().toLowerCase();
    const items = panel.querySelectorAll('[data-combo-option]');
    let anyVisible = false;
    items.forEach((item) => {
        const haystack = item.dataset.comboSearch || '';
        const visible = !normalized || haystack.includes(normalized);
        item.hidden = !visible;
        if (visible) anyVisible = true;
    });
    const empty = panel.querySelector('[data-combo-empty]');
    if (empty) empty.hidden = anyVisible;
}

function syncComboSelect(selectEl) {
    const entry = COMBO_SELECT_REGISTRY.get(selectEl);
    if (!entry) return;
    const kind = selectEl.dataset.comboKind || 'channel';
    const iconMarkup = COMBO_SELECT_ICONS[kind] || COMBO_SELECT_ICONS.channel;
    const options = Array.from(selectEl.options || []);
    const selected = options.find((option) => option.selected) || options[0] || null;

    const valueEl = entry.trigger.querySelector('[data-combo-value]');
    if (valueEl) {
        valueEl.textContent = selected ? selected.textContent.trim() : (selectEl.dataset.comboPlaceholder || 'Select an option');
    }
    entry.trigger.classList.toggle('combo-select__trigger--placeholder', !selected || selected.value === '');
    entry.trigger.disabled = Boolean(selectEl.disabled);
    entry.wrapper.classList.toggle('combo-select--disabled', Boolean(selectEl.disabled));

    const selectedRole = kind === 'role' && selected?.value
        ? (guildResources.roles || []).find((item) => String(item?.id) === String(selected.value))
        : null;
    const rawSelectedRoleColor = selectedRole?.color;
    const selectedRoleColor = /^#[0-9a-f]{6}$/i.test(String(rawSelectedRoleColor || ''))
        ? rawSelectedRoleColor
        : (Number.isFinite(Number(rawSelectedRoleColor)) && Number(rawSelectedRoleColor) > 0
            ? `#${Number(rawSelectedRoleColor).toString(16).padStart(6, '0').slice(-6)}`
            : '#7f8aa8');
    const triggerRoleSwatch = entry.trigger.querySelector('[data-combo-role-swatch]');
    if (triggerRoleSwatch) {
        triggerRoleSwatch.hidden = !selectedRole;
        triggerRoleSwatch.style.setProperty('--combo-role-color', selectedRoleColor);
    }

    const list = entry.panel.querySelector('[data-combo-list]');
    const itemsHtml = options.map((option) => {
        const isSelected = option.value === selectEl.value;
        const label = option.textContent.trim();
        const role = kind === 'role'
            ? (guildResources.roles || []).find((item) => String(item?.id) === String(option.value))
            : null;
        const rawRoleColor = role?.color;
        const roleColor = /^#[0-9a-f]{6}$/i.test(String(rawRoleColor || ''))
            ? rawRoleColor
            : (Number.isFinite(Number(rawRoleColor)) && Number(rawRoleColor) > 0
                ? `#${Number(rawRoleColor).toString(16).padStart(6, '0').slice(-6)}`
                : '#7f8aa8');
        const optionLeading = option.value
            ? (kind === 'role'
                ? `<i class="combo-select__role-swatch" style="--combo-role-color:${escapeHtml(roleColor)}" aria-hidden="true"></i>`
                : `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="combo-select__option-icon" aria-hidden="true">${iconMarkup}</svg>`)
            : '';
        return `
            <button type="button" class="combo-select__option ${isSelected ? 'is-selected' : ''}" data-combo-option="${escapeHtml(option.value)}" data-combo-search="${escapeHtml(label.toLowerCase())}" role="option" aria-selected="${isSelected}">
                ${optionLeading}
                <span class="combo-select__option-label">${escapeHtml(label)}</span>
                ${isSelected ? '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="combo-select__check" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>' : ''}
            </button>
        `;
    }).join('');

    list.innerHTML = `${itemsHtml}<div class="combo-select__empty" data-combo-empty hidden>No matches found.</div>`;
}

function enhanceSelectAsCombo(selectEl, options = {}) {
    if (!selectEl) return;
    const { kind = 'channel', searchPlaceholder = 'Search...', placeholder = 'Select an option' } = options;

    selectEl.dataset.comboKind = kind;
    selectEl.dataset.comboPlaceholder = placeholder;

    let entry = COMBO_SELECT_REGISTRY.get(selectEl);
    if (!entry) {
        const wrapper = document.createElement('div');
        wrapper.className = 'combo-select';
        selectEl.parentNode.insertBefore(wrapper, selectEl);
        wrapper.appendChild(selectEl);
        selectEl.classList.add('combo-select__native');
        selectEl.tabIndex = -1;

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'combo-select__trigger';
        trigger.setAttribute('aria-haspopup', 'listbox');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.innerHTML = `
            <i class="combo-select__role-swatch" data-combo-role-swatch hidden aria-hidden="true"></i>
            <span class="combo-select__value" data-combo-value></span>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="combo-select__chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>
        `;

        const panel = document.createElement('div');
        panel.className = 'combo-select__panel';
        panel.setAttribute('role', 'listbox');
        panel.hidden = true;
        panel.innerHTML = `
            <div class="combo-select__search-wrap">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="combo-select__search-icon" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
                <input type="text" class="combo-select__search" data-combo-search placeholder="${escapeHtml(searchPlaceholder)}" autocomplete="off">
            </div>
            <div class="combo-select__list" data-combo-list></div>
        `;

        wrapper.appendChild(trigger);
        wrapper.appendChild(panel);

        const closePanel = () => {
            if (panel.hidden) return;
            panel.hidden = true;
            wrapper.classList.remove('is-open');
            wrapper.closest('.log-card')?.classList.remove('is-selector-open');
            wrapper.closest('.leveling-table-wrapper')?.classList.remove('is-selector-open');
            wrapper.closest('.leveling-table-scroll')?.classList.remove('is-selector-open');
            trigger.setAttribute('aria-expanded', 'false');
        };

        const openPanel = () => {
            if (selectEl.disabled) return;
            closeAllComboSelects(wrapper);
            panel.hidden = false;
            wrapper.classList.add('is-open');
            wrapper.closest('.log-card')?.classList.add('is-selector-open');
            wrapper.closest('.leveling-table-wrapper')?.classList.add('is-selector-open');
            wrapper.closest('.leveling-table-scroll')?.classList.add('is-selector-open');
            trigger.setAttribute('aria-expanded', 'true');
            const search = panel.querySelector('[data-combo-search]');
            if (search) {
                search.value = '';
                filterComboSelectList(panel, '');
                requestAnimationFrame(() => search.focus({ preventScroll: true }));
            }
        };

        wrapper.__comboClose = closePanel;

        trigger.addEventListener('click', (event) => {
            event.stopPropagation();
            if (panel.hidden) openPanel(); else closePanel();
        });

        panel.addEventListener('click', (event) => {
            const optionButton = event.target.closest('[data-combo-option]');
            if (!optionButton) return;
            const nextValue = optionButton.dataset.comboOption;
            if (selectEl.value !== nextValue) {
                selectEl.value = nextValue;
                selectEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
            syncComboSelect(selectEl);
            closePanel();
        });

        panel.querySelector('[data-combo-search]')?.addEventListener('input', (event) => {
            filterComboSelectList(panel, event.target.value);
        });

        document.addEventListener('click', (event) => {
            if (!wrapper.contains(event.target)) closePanel();
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !panel.hidden) {
                closePanel();
                trigger.focus({ preventScroll: true });
            }
        });

        entry = { wrapper, trigger, panel };
        COMBO_SELECT_REGISTRY.set(selectEl, entry);
    }

    syncComboSelect(selectEl);
}

function cloneLevelingRoleState(source = {}) {
    const toggle = Boolean(source?.toggle);
    const rewards = Array.isArray(source?.rewards) ? source.rewards : [];
    const normalized = rewards.map((entry) => ({
        id: typeof entry?.id === 'string' && entry.id.trim().length ? entry.id.trim() : generateLocalId(),
        roleId: typeof entry?.roleId === 'string' && entry.roleId.trim().length ? entry.roleId.trim() : null,
        textLevel: entry?.textLevel != null ? clampLevelValue(entry.textLevel) : null,
        voiceLevel: entry?.voiceLevel != null ? clampLevelValue(entry.voiceLevel) : null
    }));

    normalized.sort(compareLevelRewardEntries);

    return {
        toggle,
        rewards: normalized.slice(0, LEVEL_ROLE_LIMIT)
    };
}

function compareLevelRewardEntries(a, b) {
    const textA = Number.isFinite(a?.textLevel) ? a.textLevel : LEVEL_MAX + 1;
    const textB = Number.isFinite(b?.textLevel) ? b.textLevel : LEVEL_MAX + 1;
    if (textA !== textB) return textA - textB;

    const voiceA = Number.isFinite(a?.voiceLevel) ? a.voiceLevel : LEVEL_MAX + 1;
    const voiceB = Number.isFinite(b?.voiceLevel) ? b.voiceLevel : LEVEL_MAX + 1;
    if (voiceA !== voiceB) return voiceA - voiceB;

    const idA = typeof a?.id === 'string' ? a.id : '';
    const idB = typeof b?.id === 'string' ? b.id : '';
    return idA.localeCompare(idB);
}

function serializeLevelingState(state = {}) {
    const safe = cloneLevelingRoleState(state);
    return JSON.stringify({
        toggle: safe.toggle,
        rewards: safe.rewards.map((entry) => ({
            roleId: entry.roleId,
            textLevel: entry.textLevel,
            voiceLevel: entry.voiceLevel
        }))
    });
}

function clampLevelValue(value) {
    const numeric = Number.parseInt(value, 10);
    if (!Number.isFinite(numeric)) return LEVEL_MIN;
    return Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, numeric));
}

function generateLocalId() {
    return `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 10)}`;
}

function formatNumber(value) {
    try {
        return new Intl.NumberFormat().format(value);
    } catch (error) {
        return String(value);
    }
}

function formatApproxDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) {
        return '≈<1m';
    }
    const totalMinutes = Math.round(seconds / 60);
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;
    const parts = [];
    if (days) parts.push(`${days}d`);
    if (hours) parts.push(`${hours}h`);
    if (minutes) parts.push(`${minutes}m`);
    return parts.length ? `≈${parts.join(' ')}` : '≈<1m';
}

function totalXpForLevel(level, baseXp, increment) {
    if (!Number.isFinite(level) || level <= 1) return 0;
    let total = 0;
    for (let current = 1; current < level; current += 1) {
        total += baseXp + increment * (current - 1);
    }
    return total;
}

function estimateTextSeconds(level) {
    const xpRequired = totalXpForLevel(level, TEXT_LEVEL_BASE_XP, TEXT_LEVEL_INCREMENT);
    if (xpRequired <= 0 || TEXT_XP_PER_MINUTE_ESTIMATE <= 0) return 0;
    return Math.round((xpRequired / TEXT_XP_PER_MINUTE_ESTIMATE) * 60);
}

function estimateVoiceSeconds(level) {
    const xpRequired = totalXpForLevel(level, VOICE_LEVEL_BASE_XP, VOICE_LEVEL_INCREMENT);
    if (xpRequired <= 0) return 0;
    return xpRequired * VOICE_SECONDS_PER_XP;
}

function buildLevelHint(field, level) {
    if (!Number.isFinite(level)) {
        return field === 'text'
            ? 'No text level selected'
            : 'No voice level selected';
    }

    if (level <= LEVEL_MIN) {
        return field === 'text'
            ? 'Base text level (0 XP)'
            : 'Base voice level (0 XP)';
    }

    if (field === 'text') {
        const xpRequired = totalXpForLevel(level, TEXT_LEVEL_BASE_XP, TEXT_LEVEL_INCREMENT);
        const seconds = estimateTextSeconds(level);
        return `${formatApproxDuration(seconds)} of text activity (~${formatNumber(xpRequired)} XP @ ${TEXT_XP_PER_MINUTE_ESTIMATE} XP/min)`;
    }

    const xpRequired = totalXpForLevel(level, VOICE_LEVEL_BASE_XP, VOICE_LEVEL_INCREMENT);
    const seconds = estimateVoiceSeconds(level);
    return `${formatApproxDuration(seconds)} of voice activity (~${formatNumber(xpRequired)} XP)`;
}

function setLevelingFeedback(message = '', tone = 'neutral') {
    if (!levelingFeedback) return;
    levelingFeedback.textContent = message;
    levelingFeedback.classList.remove('success', 'error');
    if (tone === 'success') {
        levelingFeedback.classList.add('success');
    } else if (tone === 'error') {
        levelingFeedback.classList.add('error');
    }
}

function updateLevelingToggle() {
    if (!levelingStatusPill || !levelingToggleButton) return;
    const enabled = Boolean(levelingRoleState?.toggle);
    levelingStatusPill.textContent = enabled ? 'Level roles enabled' : 'Level roles disabled';
    levelingStatusPill.classList.toggle('is-disabled', !enabled);
    levelingToggleButton.textContent = enabled ? 'Disable' : 'Enable';
    levelingToggleButton.classList.toggle('primary', !enabled);
    levelingToggleButton.classList.toggle('ghost', enabled);
}

function updateLevelingCount() {
    if (!levelingCountLabel) return;
    const count = Array.isArray(levelingRoleState?.rewards) ? levelingRoleState.rewards.length : 0;
    levelingCountLabel.textContent = `${count} / ${LEVEL_ROLE_LIMIT}`;
    if (levelingAddButton) {
        levelingAddButton.disabled = count >= LEVEL_ROLE_LIMIT;
    }
}

function renderLevelingRoleOptions(entryId, selectedRoleId) {
    const entryKey = String(entryId || 'level');
    const name = `leveling-role-${entryKey}`;
    const options = [];

    const noneSelected = !selectedRoleId;
    options.push(`
        <label class="role-option role-option--none" data-leveling-role-option data-role-id="" data-leveling-entry="${escapeHtml(entryKey)}">
            <input type="radio" name="${escapeHtml(name)}" value="" ${noneSelected ? 'checked' : ''} data-leveling-role-option>
            <span class="role-option__swatch"></span>
            <span class="role-option__name">No role selected</span>
        </label>
    `);

    const sortedRoles = getSortedRoles();
    let hasSelected = false;

    sortedRoles.forEach((role) => {
        if (!role || !role.id) return;
        const roleId = String(role.id);
        const displayName = role.name ? String(role.name) : roleId;
        const color = resolveRoleColorHex(role);
        const isActive = roleId === (selectedRoleId || '');
        if (isActive) hasSelected = true;
        const style = color ? ` style="--role-color:${escapeHtml(color)};"` : '';
        options.push(`
            <label class="role-option" data-leveling-role-option data-role-id="${escapeHtml(roleId)}" data-role-name="${escapeHtml(displayName)}" data-leveling-entry="${escapeHtml(entryKey)}"${style}>
                <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(roleId)}" ${isActive ? 'checked' : ''} data-leveling-role-option>
                <span class="role-option__swatch"></span>
                <span class="role-option__name">${escapeHtml(displayName)}</span>
            </label>
        `);
    });

    if (selectedRoleId && !hasSelected) {
        const fallback = `Unknown role (${selectedRoleId})`;
        options.push(`
            <label class="role-option" data-leveling-role-option data-role-id="${escapeHtml(selectedRoleId)}" data-role-name="${escapeHtml(fallback)}" data-leveling-entry="${escapeHtml(entryKey)}">
                <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(selectedRoleId)}" checked data-leveling-role-option>
                <span class="role-option__swatch"></span>
                <span class="role-option__name">${escapeHtml(fallback)}</span>
            </label>
        `);
    }

    return options.join('');
}

function renderLevelingRoleCell(entry) {
    const entryId = String(entry.id);
    const selectedRoleId = String(entry.roleId || '');
    const sortedRoles = getSortedRoles().filter((role) => role?.id);
    const hasSelectedRole = sortedRoles.some((role) => String(role.id) === selectedRoleId);
    const options = [
        '<option value="">No role selected</option>',
        ...sortedRoles.map((role) => {
            const roleId = String(role.id);
            return `<option value="${escapeHtml(roleId)}"${roleId === selectedRoleId ? ' selected' : ''}>${escapeHtml(role.name || roleId)}</option>`;
        }),
        ...(selectedRoleId && !hasSelectedRole ? [`<option value="${escapeHtml(selectedRoleId)}" selected>Unknown role (${escapeHtml(selectedRoleId)})</option>`] : [])
    ].join('');
    const description = buildRoleRequirementDescription(entry);

    return `
        <div class="leveling-role-selector" data-leveling-role="${escapeHtml(entryId)}">
            <select class="leveling-role-select" data-leveling-role-select data-leveling-entry="${escapeHtml(entryId)}" aria-label="Level reward role">${options}</select>
            <p class="leveling-role-hint">${escapeHtml(description)}</p>
        </div>
    `;
}

function renderLevelColumn(entry, field) {
    const isText = field === 'text';
    const level = isText ? entry.textLevel : entry.voiceLevel;
    const label = isText ? 'Text' : 'Voice';
    const hasLevel = Number.isFinite(level);
    const displayValue = hasLevel ? level : '--';
    const entryId = escapeHtml(entry.id);
    const canIncrease = !hasLevel || level < LEVEL_MAX;
    const canDecrease = hasLevel && level > LEVEL_MIN;
    const hint = buildLevelHint(field, level);

    return `
        <div class="leveling-level" data-leveling-field="${field}">
            <div class="leveling-stepper">
                <button type="button" class="leveling-step" data-leveling-step="-1" data-leveling-entry="${entryId}" data-leveling-field="${field}" ${canDecrease ? '' : 'disabled'} aria-label="Decrease ${label.toLowerCase()} level">−</button>
                <span class="leveling-value">${displayValue}</span>
                <button type="button" class="leveling-step" data-leveling-step="1" data-leveling-entry="${entryId}" data-leveling-field="${field}" ${canIncrease ? '' : 'disabled'} aria-label="Increase ${label.toLowerCase()} level">+</button>
                <button type="button" class="leveling-clear" data-leveling-clear="${entryId}" data-leveling-field="${field}" ${level === null ? 'disabled' : ''}>Clear</button>
            </div>
            <p class="leveling-hint">${hint}</p>
        </div>
    `;
}

function buildRoleRequirementDescription(entry) {
    const hasText = Number.isFinite(entry?.textLevel);
    const hasVoice = Number.isFinite(entry?.voiceLevel);

    if (hasText && hasVoice) {
        return `Rewards at text level ${entry.textLevel} and voice level ${entry.voiceLevel}.`;
    }
    if (hasText) {
        return `Rewards at text level ${entry.textLevel}.`;
    }
    if (hasVoice) {
        return `Rewards at voice level ${entry.voiceLevel}.`;
    }
    return 'Add a text or voice level to activate this reward.';
}

function renderLevelingTable() {
    if (!levelingTableWrapper) return;

    updateLevelingCount();

    const rewards = Array.isArray(levelingRoleState?.rewards) ? levelingRoleState.rewards : [];
    if (!rewards.length) {
        levelingTableWrapper.innerHTML = '<div class="empty-state">No level rewards configured yet. Add one to get started.</div>';
        applyLevelingValidation();
        return;
    }

    const activeElement = document.activeElement;
    const activeRow = activeElement?.closest('[data-leveling-row]');
    const activeRowId = activeRow?.dataset.levelingRow || null;
    const activeRoleTrigger = activeElement?.matches('[data-role-trigger]') ? activeElement.dataset.roleTrigger : null;

    const rowsMarkup = rewards.map((entry) => {
        const rowId = escapeHtml(entry.id);
        return `
            <tr data-leveling-row="${rowId}">
                <td>
                    ${renderLevelingRoleCell(entry)}
                </td>
                <td>${renderLevelColumn(entry, 'text')}</td>
                <td>${renderLevelColumn(entry, 'voice')}</td>
                <td class="leveling-actions-cell">
                    <button type="button" class="command-button ghost leveling-remove" data-leveling-remove="${rowId}">Remove</button>
                </td>
            </tr>
        `;
    }).join('');

    levelingTableWrapper.innerHTML = `
        <div class="leveling-table-scroll">
            <table class="leveling-table">
                <thead>
                    <tr>
                        <th>Role reward</th>
                        <th>Text level</th>
                        <th>Voice level</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsMarkup}
                </tbody>
            </table>
        </div>
    `;

    levelingTableWrapper.querySelectorAll('[data-leveling-role-select]').forEach((select) => {
        enhanceSelectAsCombo(select, {
            kind: 'role',
            placeholder: 'No role selected',
            searchPlaceholder: 'Search roles...'
        });
    });

    if (activeRoleTrigger) {
        const nextTrigger = levelingTableWrapper.querySelector(`[data-role-trigger="${escapeCssSelector(activeRoleTrigger)}"]`);
        if (nextTrigger instanceof HTMLElement) {
            nextTrigger.focus();
        }
    }

    applyLevelingValidation();
}

function collectLevelCounts() {
    const counts = {
        text: new Map(),
        voice: new Map()
    };
    const rewards = Array.isArray(levelingRoleState?.rewards) ? levelingRoleState.rewards : [];
    rewards.forEach((entry) => {
        if (entry?.textLevel != null) {
            const level = clampLevelValue(entry.textLevel);
            counts.text.set(level, (counts.text.get(level) || 0) + 1);
        }
        if (entry?.voiceLevel != null) {
            const level = clampLevelValue(entry.voiceLevel);
            counts.voice.set(level, (counts.voice.get(level) || 0) + 1);
        }
    });
    return counts;
}

function applyLevelingValidation() {
    if (!levelingTableWrapper) return;
    const levelCounts = collectLevelCounts();
    const rewards = Array.isArray(levelingRoleState?.rewards) ? levelingRoleState.rewards : [];
    const roleCounts = new Map();
    rewards.forEach((entry) => {
        if (entry?.roleId) {
            roleCounts.set(entry.roleId, (roleCounts.get(entry.roleId) || 0) + 1);
        }
    });
    levelingTableWrapper.querySelectorAll('[data-leveling-row]').forEach((row) => {
        const entryId = row.dataset.levelingRow;
        const entry = rewards.find((candidate) => candidate.id === entryId);
        if (!entry) return;
        const textLevel = entry.textLevel != null ? clampLevelValue(entry.textLevel) : null;
        const voiceLevel = entry.voiceLevel != null ? clampLevelValue(entry.voiceLevel) : null;
        const roleSelect = row.querySelector('[data-leveling-role-select]');
        const roleTrigger = roleSelect ? COMBO_SELECT_REGISTRY.get(roleSelect)?.trigger : null;
        const textStepper = row.querySelector('[data-leveling-field="text"] .leveling-stepper');
        const voiceStepper = row.querySelector('[data-leveling-field="voice"] .leveling-stepper');

        const duplicateText = textLevel != null && (levelCounts.text.get(textLevel) || 0) > 1;
        const duplicateVoice = voiceLevel != null && (levelCounts.voice.get(voiceLevel) || 0) > 1;
        const missingRole = !entry.roleId;
        const missingLevels = textLevel == null && voiceLevel == null;
        const duplicateRole = entry.roleId != null && (roleCounts.get(entry.roleId) || 0) > 1;

        if (textStepper) {
            textStepper.classList.toggle('has-error', Boolean(duplicateText || missingLevels));
        }
        if (voiceStepper) {
            voiceStepper.classList.toggle('has-error', Boolean(duplicateVoice || missingLevels));
        }
        if (roleTrigger) {
            roleTrigger.classList.toggle('has-error', Boolean(missingRole || duplicateRole));
        }
        row.classList.toggle('leveling-row-invalid', Boolean(missingLevels || missingRole || duplicateRole));
    });
}

function validateLevelingState() {
    const rewards = Array.isArray(levelingRoleState?.rewards) ? levelingRoleState.rewards : [];
    if (rewards.length > LEVEL_ROLE_LIMIT) {
        return `You can only configure up to ${LEVEL_ROLE_LIMIT} level roles.`;
    }

    const seenText = new Set();
    const seenVoice = new Set();
    const seenRoles = new Set();

    for (const entry of rewards) {
        const hasText = entry?.textLevel != null;
        const hasVoice = entry?.voiceLevel != null;

        if (!entry?.roleId) {
            return 'Every level reward must have a role selected.';
        }

        if (seenRoles.has(entry.roleId)) {
            return 'Each level reward must use a unique role.';
        }
        seenRoles.add(entry.roleId);

        if (!hasText && !hasVoice) {
            return 'Each level reward must include a text or voice level.';
        }

        if (hasText) {
            const level = clampLevelValue(entry.textLevel);
            if (seenText.has(level)) {
                return `Text level ${level} is assigned more than once.`;
            }
            seenText.add(level);
        }

        if (hasVoice) {
            const level = clampLevelValue(entry.voiceLevel);
            if (seenVoice.has(level)) {
                return `Voice level ${level} is assigned more than once.`;
            }
            seenVoice.add(level);
        }
    }

    return '';
}

function handleLevelingToggleClick() {
    if (!levelingRoleState) {
        levelingRoleState = cloneLevelingRoleState();
    }

    levelingRoleState = {
        toggle: !levelingRoleState.toggle,
        rewards: Array.isArray(levelingRoleState.rewards)
            ? [...levelingRoleState.rewards]
            : []
    };

    updateLevelingToggle();
    setLevelingFeedback('');
    refreshChangeBar();
}

function handleLevelingAddClick() {
    if (!levelingRoleState) {
        levelingRoleState = cloneLevelingRoleState();
    }

    const rewards = Array.isArray(levelingRoleState.rewards) ? [...levelingRoleState.rewards] : [];
    if (rewards.length >= LEVEL_ROLE_LIMIT) {
        setLevelingFeedback(`You can only configure up to ${LEVEL_ROLE_LIMIT} level roles.`, 'error');
        return;
    }

    const newEntry = {
        id: generateLocalId(),
        roleId: null,
        textLevel: null,
        voiceLevel: null
    };

    rewards.push(newEntry);
    rewards.sort(compareLevelRewardEntries);

    levelingRoleState = {
        toggle: Boolean(levelingRoleState.toggle),
        rewards
    };

    renderLevelingTable();
    setLevelingFeedback('New level reward added. Choose a role and set a text or voice level.', 'neutral');
    refreshChangeBar();
}

function handleLevelingTableChange(event) {
    const target = event.target;
    if (!target || !target.matches('[data-leveling-role-option]')) return;
    const selector = target.closest('.role-dropdown');
    if (!selector) return;
    const row = selector.closest('[data-leveling-row]');
    const entryId = selector.dataset.levelingEntry || row?.dataset.levelingRow;
    const roleKey = selector.dataset.roleSelector;
    const rewards = Array.isArray(levelingRoleState?.rewards) ? [...levelingRoleState.rewards] : [];
    const entryIndex = rewards.findIndex((candidate) => candidate.id === entryId);
    if (entryIndex === -1) return;

    const current = { ...rewards[entryIndex] };
    const value = typeof target.value === 'string' ? target.value.trim() : '';
    const nextRoleId = value.length ? value : null;

    if (nextRoleId) {
        const isDuplicate = rewards.some((reward, idx) => idx !== entryIndex && reward?.roleId === nextRoleId);
        if (isDuplicate) {
            setLevelingFeedback('Each level reward must use a unique role.', 'error');
            closeSelectorDropdown(selector);
            if (roleKey) {
                const trigger = findRoleTrigger(roleKey);
                trigger?.focus();
            }
            return;
        }
    }

    current.roleId = nextRoleId;

    closeSelectorDropdown(selector);

    rewards[entryIndex] = current;
    rewards.sort(compareLevelRewardEntries);

    levelingRoleState = {
        toggle: Boolean(levelingRoleState?.toggle),
        rewards
    };

    renderLevelingTable();
    if (roleKey) {
        const trigger = findRoleTrigger(roleKey);
        trigger?.focus();
    }
    setLevelingFeedback('');
    refreshChangeBar();
}

function handleLevelingTableClick(event) {
    const trigger = event.target?.closest('[data-role-trigger]');
    if (trigger) {
        if (event.detail === 0) {
            event.preventDefault();
            const roleKey = trigger.dataset.roleTrigger;
            if (roleKey) {
                const selector = findRoleDropdown(roleKey);
                if (selector) {
                    const isOpen = selector.classList.contains('role-dropdown--open');
                    if (isOpen) {
                        closeSelectorDropdown(selector);
                    } else {
                        closeAllSelectors(selector);
                        openSelectorDropdown(selector);
                    }
                }
            }
        }
        return;
    }

    const stepButton = event.target?.closest('[data-leveling-step]');
    const clearButton = event.target?.closest('[data-leveling-clear]');
    const removeButton = event.target?.closest('[data-leveling-remove]');

    if (!stepButton && !clearButton && !removeButton) return;

    if (removeButton) {
        const entryId = removeButton.dataset.levelingRemove;
        const rewards = Array.isArray(levelingRoleState?.rewards)
            ? levelingRoleState.rewards.filter((entry) => entry.id !== entryId)
            : [];
        levelingRoleState = {
            toggle: Boolean(levelingRoleState?.toggle),
            rewards
        };
        renderLevelingTable();
        setLevelingFeedback('Level reward removed.', 'neutral');
        refreshChangeBar();
        return;
    }

    const control = stepButton || clearButton;
    const entryId = control?.dataset.levelingEntry || control?.dataset.levelingClear;
    const field = control?.dataset.levelingField;
    if (!entryId || (field !== 'text' && field !== 'voice')) return;

    const rewards = Array.isArray(levelingRoleState?.rewards) ? [...levelingRoleState.rewards] : [];
    const entryIndex = rewards.findIndex((candidate) => candidate.id === entryId);
    if (entryIndex === -1) return;

    const current = { ...rewards[entryIndex] };
    const key = field === 'text' ? 'textLevel' : 'voiceLevel';

    if (clearButton) {
        current[key] = null;
    } else if (stepButton) {
        const step = Number.parseInt(stepButton.dataset.levelingStep, 10);
        const hasLevel = Number.isFinite(current[key]);
        if (Number.isFinite(step)) {
            if (step > 0) {
                const base = hasLevel ? current[key] : LEVEL_MIN - 1;
                current[key] = clampLevelValue(base + step);
            } else if (hasLevel) {
                current[key] = clampLevelValue(current[key] + step);
            }
        }
    }

    rewards[entryIndex] = current;
    rewards.sort(compareLevelRewardEntries);

    levelingRoleState = {
        toggle: Boolean(levelingRoleState?.toggle),
        rewards
    };

    renderLevelingTable();
    setLevelingFeedback('');
    refreshChangeBar();
}

async function saveLevelingRoleChanges() {
    if (!isLevelingDirty()) return;

    const validationMessage = validateLevelingState();
    if (validationMessage) {
        setLevelingFeedback(validationMessage, 'error');
        applyLevelingValidation();
        throw new Error(validationMessage);
    }

    const payload = cloneLevelingRoleState(levelingRoleState);

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/leveling/roles`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            loaderMessage: 'Saving level rewards...'
        });

        const updated = cloneLevelingRoleState(response?.roleRewards || payload);
        levelingRoleState = updated;
        levelingRoleBaseline = cloneLevelingRoleState(updated);
        renderLevelingTable();
        updateLevelingToggle();
        setLevelingFeedback('Level rewards updated successfully.', 'success');
    } catch (error) {
        console.error('[guild-dashboard] Failed to update level rewards:', error.message);
        setLevelingFeedback(error.message || 'Failed to update level rewards.', 'error');
        throw error;
    } finally {
        refreshChangeBar();
    }
}

function resetLevelingChanges() {
    if (!levelingRoleBaseline) return;
    levelingRoleState = cloneLevelingRoleState(levelingRoleBaseline);
    renderLevelingTable();
    updateLevelingToggle();
    setLevelingFeedback('Level rewards reset to last saved values.', 'neutral');
    refreshChangeBar();
}
function getGuildInitial(name) {
    if (!name) return '?';
    const trimmed = String(name).trim();
    if (!trimmed) return '?';
    const firstChar = trimmed.charAt(0);
    return firstChar.toUpperCase();
}

function renderGuildSwitcher(guilds = [], activeGuildId = '') {
    if (!guildSwitcher) return;

    if (!Array.isArray(guilds) || guilds.length === 0) {
        guildSwitcher.innerHTML = '<div class="guild-switcher-panel__empty">No servers available.</div>';
        return;
    }

    const markup = guilds.map((guild) => {
        const guildId = guild?.id ? String(guild.id) : '';
        if (!guildId) return '';
        const name = guild?.name || 'Unknown server';
        const iconUrl = guild?.icon ? buildGuildIconUrl(guildId, guild.icon) : null;
        const title = escapeHtml(name);
        const initial = escapeHtml(getGuildInitial(name));
    const href = `/dashboard/guild/${encodeURIComponent(guildId)}`;
    const classes = ['guild-switcher__link'];
        if (guildId === activeGuildId) {
            classes.push('is-active');
        }

        const ariaCurrent = guildId === activeGuildId ? ' aria-current="page"' : '';
        const content = iconUrl
            ? `<img src="${iconUrl}" alt="${title}">`
            : `<span aria-hidden="true">${initial}</span>`;

        return `
            <a class="${classes.join(' ')}" href="${href}" title="${title}" aria-label="${title}" data-tooltip="${title}"${ariaCurrent}>
                ${content}
            </a>
        `;
    }).filter(Boolean).join('');

    guildSwitcher.innerHTML = markup || '<div class="guild-switcher-panel__empty">No servers available.</div>';

    const activeItem = guildSwitcher.querySelector('.guild-switcher__link.is-active');
    if (activeItem?.scrollIntoView) {
        activeItem.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
}

function isLevelingDirty() {
    if (!levelingRoleState || !levelingRoleBaseline) return false;
    return serializeLevelingState(levelingRoleState) !== serializeLevelingState(levelingRoleBaseline);
}

function sanitizeNewAccountsDays(value, fallback = NEW_ACCOUNTS_DEFAULT_STATE.altDays) {
    const numeric = Number.parseInt(String(value ?? ''), 10);
    if (!Number.isFinite(numeric)) return fallback;
    return Math.min(NEW_ACCOUNTS_MAX_DAYS, Math.max(NEW_ACCOUNTS_MIN_DAYS, numeric));
}

function sanitizeNewAccountsAction(value) {
    const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
    const option = NEW_ACCOUNTS_ACTION_OPTIONS.find((candidate) => candidate.value === normalized);
    return option ? option.value : NEW_ACCOUNTS_DEFAULT_STATE.altAction;
}

function normalizeNewAccountsChannel(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
}

function parseAllowedAltsInput(value) {
    if (!value && value !== 0) return [];
    const pieces = String(value)
        .split(/[\s,]+/)
        .map((entry) => entry.trim())
        .filter((entry) => entry.length);

    const seen = new Set();
    const result = [];

    for (const entry of pieces) {
        if (seen.has(entry)) continue;
        seen.add(entry);
        result.push(entry);
        if (result.length >= 100) break;
    }

    return result;
}

function formatAllowedAltsInput(value) {
    if (Array.isArray(value)) {
        return value
            .map((entry) => String(entry).trim())
            .filter((entry) => entry.length)
            .join(', ');
    }
    if (!value && value !== 0) return '';
    return String(value);
}

function cloneNewAccountsState(raw = {}) {
    const allowedAltsList = Array.isArray(raw.allowedAlts)
        ? raw.allowedAlts
        : parseAllowedAltsInput(raw.allowedAltsInput || raw.allowedAlts || '');

    return {
        altToggle: Boolean(raw.altToggle),
        altDays: sanitizeNewAccountsDays(raw.altDays),
        altModlog: normalizeNewAccountsChannel(raw.altModlog),
        allowedAltsInput: formatAllowedAltsInput(allowedAltsList),
        altAction: sanitizeNewAccountsAction(raw.altAction)
    };
}

function serializeNewAccountsState(state = {}) {
    return JSON.stringify({
        altToggle: Boolean(state.altToggle),
        altDays: sanitizeNewAccountsDays(state.altDays),
        altModlog: normalizeNewAccountsChannel(state.altModlog),
        allowedAlts: parseAllowedAltsInput(state.allowedAltsInput),
        altAction: sanitizeNewAccountsAction(state.altAction)
    });
}

function normalizeOwnerAccessMode(value) {
    if (!value) return OWNER_ACCESS_MODES[0];
    const normalized = String(value).toLowerCase();
    return OWNER_ACCESS_MODES.includes(normalized) ? normalized : OWNER_ACCESS_MODES[0];
}

function normalizeUserId(value) {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? String(Math.trunc(value)) : '';
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return /^\d{5,}$/.test(trimmed) ? trimmed : '';
    }
    return '';
}

function sanitizeOwnerIdList(input) {
    const values = Array.isArray(input)
        ? input
        : String(input ?? '')
            .split(/[\s,]+/)
            .filter(Boolean);

    const unique = new Set();
    values.forEach((value) => {
        const normalized = normalizeUserId(value);
        if (normalized) {
            unique.add(normalized);
        }
    });
    return Array.from(unique).sort();
}

function formatOwnerIdList(list = []) {
    if (!Array.isArray(list) || !list.length) {
        return '';
    }
    return list.join(', ');
}

function cloneOwnerAccessState(raw = {}) {
    return {
        allowedEnterWeb: normalizeOwnerAccessMode(raw.allowedEnterWeb),
        allows: sanitizeOwnerIdList(raw.allows),
        admisnin: sanitizeOwnerIdList(raw.admisnin),
        ownerprot: Boolean(raw.ownerprot)
    };
}

function serializeOwnerAccessState(state = {}) {
    if (!state) return '';
    return JSON.stringify({
        allowedEnterWeb: normalizeOwnerAccessMode(state.allowedEnterWeb),
        allows: sanitizeOwnerIdList(state.allows),
        admisnin: sanitizeOwnerIdList(state.admisnin),
        ownerprot: Boolean(state.ownerprot)
    });
}

function isOwnerAccessDirty() {
    if (!ownerAccessState || !ownerAccessBaseline) return false;
    return serializeOwnerAccessState(ownerAccessState) !== serializeOwnerAccessState(ownerAccessBaseline);
}

function updateOwnerAccessCounts() {
    if (ownerAllowsCount) {
        ownerAllowsCount.textContent = ownerAccessState ? ownerAccessState.allows.length : 0;
    }
    if (ownerAdminsCount) {
        ownerAdminsCount.textContent = ownerAccessState ? ownerAccessState.admisnin.length : 0;
    }
}

function setOwnerGuardStatus() {
    if (!ownerGuardStatus || !ownerAccessState) return;
    const enabled = Boolean(ownerAccessState.ownerprot);
    ownerGuardStatus.textContent = enabled ? 'Owner guard enabled' : 'Owner guard disabled';
    ownerGuardStatus.style.background = enabled ? 'rgba(67, 209, 125, 0.15)' : 'rgba(255, 255, 255, 0.05)';
    ownerGuardStatus.style.color = enabled ? 'var(--success)' : 'var(--text-secondary)';
}

function renderOwnerAccessPanel({ preserveTextInputs = false } = {}) {
    if (!ownerAccessState) return;

    ownerModeInputs.forEach((input) => {
        if (!(input instanceof HTMLInputElement)) return;
        const matches = normalizeOwnerAccessMode(input.value) === ownerAccessState.allowedEnterWeb;
        input.checked = matches;
    });

    ownerModeOptions.forEach((option) => {
        if (!(option instanceof HTMLElement)) return;
        const radio = option.querySelector('input[data-owner-mode]');
        const matches = radio instanceof HTMLInputElement
            && normalizeOwnerAccessMode(radio.value) === ownerAccessState.allowedEnterWeb;
        option.classList.toggle('owner-mode-option--active', matches);
    });

    if (!preserveTextInputs && ownerAllowsInput instanceof HTMLTextAreaElement) {
        ownerAllowsInput.value = formatOwnerIdList(ownerAccessState.allows);
    }

    if (!preserveTextInputs && ownerAdminsInput instanceof HTMLTextAreaElement) {
        ownerAdminsInput.value = formatOwnerIdList(ownerAccessState.admisnin);
    }

    if (ownerGuardToggle instanceof HTMLInputElement) {
        ownerGuardToggle.checked = Boolean(ownerAccessState.ownerprot);
    }

    updateOwnerAccessCounts();
    setOwnerGuardStatus();

    if (ownerSaveButton instanceof HTMLButtonElement) {
        ownerSaveButton.disabled = !isOwnerAccessDirty();
    }
    if (ownerResetButton instanceof HTMLButtonElement) {
        ownerResetButton.disabled = !isOwnerAccessDirty();
    }
}

function setOwnerAccessFeedback(message = '', tone = 'neutral') {
    if (!ownerAccessFeedback) return;
    ownerAccessFeedback.textContent = message;
    ownerAccessFeedback.classList.remove('success', 'error');
    if (!message) return;
    if (tone === 'success') {
        ownerAccessFeedback.classList.add('success');
    } else if (tone === 'error') {
        ownerAccessFeedback.classList.add('error');
    }
}

function handleOwnerModeChange(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches('[data-owner-mode]')) return;
    if (!ownerAccessState) return;
    ownerAccessState = {
        ...ownerAccessState,
        allowedEnterWeb: normalizeOwnerAccessMode(input.value)
    };
    setOwnerAccessFeedback('');
    renderOwnerAccessPanel({ preserveTextInputs: true });
    refreshChangeBar();
}

function handleOwnerAllowsInput(event) {
    const textarea = event.target;
    if (!(textarea instanceof HTMLTextAreaElement) || !textarea.matches('[data-owner-allows]')) return;
    if (!ownerAccessState) return;
    ownerAccessState = {
        ...ownerAccessState,
        allows: sanitizeOwnerIdList(textarea.value)
    };
    setOwnerAccessFeedback('');
    renderOwnerAccessPanel({ preserveTextInputs: true });
    refreshChangeBar();
}

function handleOwnerAdminsInput(event) {
    const textarea = event.target;
    if (!(textarea instanceof HTMLTextAreaElement) || !textarea.matches('[data-owner-admins]')) return;
    if (!ownerAccessState) return;
    ownerAccessState = {
        ...ownerAccessState,
        admisnin: sanitizeOwnerIdList(textarea.value)
    };
    setOwnerAccessFeedback('');
    renderOwnerAccessPanel({ preserveTextInputs: true });
    refreshChangeBar();
}

function handleOwnerGuardChange(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches('[data-owner-guard]')) return;
    if (!ownerAccessState) return;
    ownerAccessState = {
        ...ownerAccessState,
        ownerprot: Boolean(input.checked)
    };
    setOwnerAccessFeedback('');
    renderOwnerAccessPanel({ preserveTextInputs: true });
    refreshChangeBar();
}

async function saveOwnerAccessChanges() {
    if (!isOwnerAccessDirty()) return;
    if (!ownerAccessState) return;

    const payload = {
        allowedEnterWeb: ownerAccessState.allowedEnterWeb,
        allows: sanitizeOwnerIdList(ownerAccessState.allows),
        admisnin: sanitizeOwnerIdList(ownerAccessState.admisnin),
        ownerprot: Boolean(ownerAccessState.ownerprot)
    };

    try {
        setOwnerAccessFeedback('');
        const response = await fetchJSON(`/api/guild/${guildId}/protections`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            loaderMessage: 'Saving owner controls...'
        });
        const updated = cloneOwnerAccessState(response?.protections || payload);
        ownerAccessState = cloneOwnerAccessState(updated);
        ownerAccessBaseline = cloneOwnerAccessState(updated);
        renderOwnerAccessPanel();
        setOwnerAccessFeedback('Owner controls updated successfully.', 'success');
    } catch (error) {
        console.error('[guild-dashboard] Failed to update owner controls:', error?.message);
        setOwnerAccessFeedback(error?.message || 'Failed to update owner controls.', 'error');
        throw error;
    } finally {
        refreshChangeBar();
    }
}

function resetOwnerAccessChanges() {
    if (!ownerAccessBaseline) return;
    const wasDirty = isOwnerAccessDirty();
    ownerAccessState = cloneOwnerAccessState(ownerAccessBaseline);
    renderOwnerAccessPanel();
    if (wasDirty) {
        setOwnerAccessFeedback('Owner controls reset to last saved values.', 'neutral');
    } else {
        setOwnerAccessFeedback('');
    }
    refreshChangeBar();
}

async function handleOwnerAccessSave(event) {
    event.preventDefault();
    try {
        await saveOwnerAccessChanges();
    } catch (error) {
        // feedback already handled in saveOwnerAccessChanges
    }
}

function handleOwnerAccessReset(event) {
    event.preventDefault();
    resetOwnerAccessChanges();
}

function setProtectionFeedback(message = '', tone = 'neutral') {
    if (!protectionFeedback) return;
    protectionFeedback.textContent = message;
    protectionFeedback.classList.remove('success', 'error');
    if (!message) return;
    if (tone === 'success') {
        protectionFeedback.classList.add('success');
    } else if (tone === 'error') {
        protectionFeedback.classList.add('error');
    }
}

function setNewAccountsFeedback(message = '', tone = 'neutral') {
    if (!newAccountsFeedback) return;
    newAccountsFeedback.textContent = message;
    newAccountsFeedback.classList.remove('success', 'error');
    if (!message) return;
    if (tone === 'success') {
        newAccountsFeedback.classList.add('success');
    } else if (tone === 'error') {
        newAccountsFeedback.classList.add('error');
    }
}

function renderNewAccountsCard() {
    if (!newAccountsCard) return;
    if (!newAccountsState) {
        newAccountsCard.innerHTML = '<div class="empty-state">New account settings will appear here once loaded.</div>';
        return;
    }

    const toggleClasses = ['new-accounts-toggle'];
    if (newAccountsState.altToggle) {
        toggleClasses.push('is-active');
    }

    const toggleStateLabel = newAccountsState.altToggle ? 'Guard enabled' : 'Guard disabled';
    const isDisabled = !newAccountsState.altToggle;
    const actionOptions = NEW_ACCOUNTS_ACTION_OPTIONS.map((option) => `
        <option value="${escapeHtml(option.value)}" ${newAccountsState.altAction === option.value ? 'selected' : ''}>${escapeHtml(option.label)}</option>
    `).join('');

    const actionDefinition = NEW_ACCOUNTS_ACTION_OPTIONS.find((option) => option.value === newAccountsState.altAction);
    const actionHint = `<p class="command-hint" data-new-accounts-action-hint>${actionDefinition?.description ? escapeHtml(actionDefinition.description) : ''}</p>`;

    const actionBadge = newAccountsState.altAction === 'prison'
        ? '<span class="new-accounts-badge" data-new-accounts-prison-badge>@new</span>'
        : '';

    const sanitizedDays = sanitizeNewAccountsDays(newAccountsState.altDays ?? NEW_ACCOUNTS_DEFAULT_STATE.altDays);
    const allowedInput = escapeHtml(newAccountsState.allowedAltsInput || '');
    const selectedChannel = newAccountsState.altModlog || '';
    const minReached = sanitizedDays <= NEW_ACCOUNTS_MIN_DAYS;
    const maxReached = sanitizedDays >= NEW_ACCOUNTS_MAX_DAYS;

    newAccountsCard.innerHTML = `
        <div class="new-accounts-card__header">
            <div>
                <h3>New account guard</h3>
                <p>Keep freshly-created accounts on a short leash before they raid your community.</p>
            </div>
            <button type="button" class="${toggleClasses.join(' ')}" data-new-accounts-toggle>
                <span class="new-accounts-toggle__indicator" aria-hidden="true"></span>
                <span class="new-accounts-toggle__label">${escapeHtml(toggleStateLabel)}</span>
            </button>
        </div>
        <div class="new-accounts-card__body">
            <div class="new-accounts-field new-accounts-field--counter">
                <label for="newAccountsDays">Account age threshold</label>
                <div class="counter-control" data-new-accounts-counter>
                    <button type="button" class="counter-button" data-new-accounts-days-step="-1" aria-label="Decrease account age threshold" ${minReached || isDisabled ? 'disabled' : ''}>&minus;</button>
                    <span class="counter-value" data-new-accounts-days-value>${sanitizedDays}</span>
                    <button type="button" class="counter-button" data-new-accounts-days-step="1" aria-label="Increase account age threshold" ${maxReached || isDisabled ? 'disabled' : ''}>+</button>
                </div>
                <p class="command-hint">Accounts created within this many days will be flagged for review.</p>
            </div>
            <div class="new-accounts-field">
                <label for="newAccountsModlog">Alt modlog channel</label>
                <div class="new-accounts-select">
                    <select id="newAccountsModlog" data-new-accounts-modlog ${isDisabled ? 'disabled' : ''}>
                        ${renderLogChannelOptions(selectedChannel)}
                    </select>
                    <span class="new-accounts-select__chevron" aria-hidden="true"></span>
                </div>
                <p class="command-hint">Choose a single text channel for alerts. Leave blank to disable logs.</p>
            </div>
            <div class="new-accounts-field new-accounts-field--textarea">
                <label for="newAccountsAllowed">Allowed member IDs</label>
                <textarea id="newAccountsAllowed" rows="3" spellcheck="false" data-new-accounts-allowed ${isDisabled ? 'disabled' : ''} placeholder="123456789012345678, 987654321098765432">${allowedInput}</textarea>
                <p class="command-hint">Separate each ID with a comma. We’ll ignore duplicates automatically.</p>
            </div>
            <div class="new-accounts-field new-accounts-field--action">
                <label for="newAccountsAction">Automatic action</label>
                <div class="new-accounts-select">
                    <select id="newAccountsAction" data-new-accounts-action ${isDisabled ? 'disabled' : ''}>
                        ${actionOptions}
                    </select>
                    <span class="new-accounts-select__chevron" aria-hidden="true"></span>
                </div>
                <div class="new-accounts-action-meta">
                    ${actionBadge}
                    ${actionHint}
                </div>
            </div>
        </div>
    `;

    const toggleButton = newAccountsCard.querySelector('[data-new-accounts-toggle]');
    const modlogSelect = newAccountsCard.querySelector('[data-new-accounts-modlog]');
    const allowedTextarea = newAccountsCard.querySelector('[data-new-accounts-allowed]');
    const actionSelect = newAccountsCard.querySelector('[data-new-accounts-action]');
    const counterButtons = newAccountsCard.querySelectorAll('[data-new-accounts-days-step]');

    toggleButton?.addEventListener('click', handleNewAccountsToggle);
    modlogSelect?.addEventListener('change', handleNewAccountsModlogChange);
    allowedTextarea?.addEventListener('input', handleNewAccountsAllowedInput);
    allowedTextarea?.addEventListener('blur', handleNewAccountsAllowedBlur);
    actionSelect?.addEventListener('change', handleNewAccountsActionChange);
    counterButtons.forEach((button) => {
        button.addEventListener('click', handleNewAccountsDaysStep);
    });
    if (modlogSelect) {
        enhanceSelectAsCombo(modlogSelect, {
            kind: 'channel',
            placeholder: 'No channel selected',
            searchPlaceholder: 'Search channels...'
        });
    }

    newAccountsCard.classList.toggle('is-disabled', isDisabled);
    updateNewAccountsDaysUI();
}

function updateNewAccountsDaysUI() {
    if (!newAccountsCard || !newAccountsState) return;
    const valueElement = newAccountsCard.querySelector('[data-new-accounts-days-value]');
    const sanitized = sanitizeNewAccountsDays(newAccountsState.altDays);
    if (valueElement) {
        valueElement.textContent = sanitized;
    }

    const buttons = newAccountsCard.querySelectorAll('[data-new-accounts-days-step]');
    const disabled = !newAccountsState.altToggle;
    buttons.forEach((button) => {
        const step = Number.parseInt(button.dataset.newAccountsDaysStep || '0', 10);
        if (!Number.isFinite(step) || step === 0) {
            return;
        }
        const shouldDisable = disabled
            || (step < 0 && sanitized <= NEW_ACCOUNTS_MIN_DAYS)
            || (step > 0 && sanitized >= NEW_ACCOUNTS_MAX_DAYS);
        if (shouldDisable) {
            button.setAttribute('disabled', '');
        } else {
            button.removeAttribute('disabled');
        }
    });
}

function handleNewAccountsDaysStep(event) {
    if (!newAccountsState) return;
    const target = event.currentTarget;
    if (!target?.dataset) return;
    const step = Number.parseInt(target.dataset.newAccountsDaysStep || '0', 10);
    if (!Number.isFinite(step) || step === 0) return;

    const current = sanitizeNewAccountsDays(newAccountsState.altDays);
    const next = sanitizeNewAccountsDays(current + step);
    if (next === current) {
        updateNewAccountsDaysUI();
        return;
    }

    newAccountsState.altDays = next;
    updateNewAccountsDaysUI();
    markNewAccountsDirty();
}

function markNewAccountsDirty() {
    const currentlyDirty = isNewAccountsDirty();
    if (currentlyDirty !== newAccountsDirty) {
        newAccountsDirty = currentlyDirty;
        if (newAccountsDirty) {
            setNewAccountsFeedback('Pending changes. Don’t forget to save.', 'neutral');
        } else {
            setNewAccountsFeedback('');
        }
    } else if (newAccountsDirty) {
        setNewAccountsFeedback('Pending changes. Don’t forget to save.', 'neutral');
    }
    refreshChangeBar();
}

function resetNewAccountsChanges() {
    if (!newAccountsBaseline) return;
    newAccountsState = cloneNewAccountsState(newAccountsBaseline);
    newAccountsDirty = false;
    renderNewAccountsCard();
    setNewAccountsFeedback('New account guard reset to last saved values.', 'neutral');
    refreshChangeBar();
}

function buildNewAccountsPayload() {
    if (!newAccountsState) return {};
    return {
        altToggle: Boolean(newAccountsState.altToggle),
        altDays: sanitizeNewAccountsDays(newAccountsState.altDays),
        altModlog: normalizeNewAccountsChannel(newAccountsState.altModlog),
        allowedAlts: parseAllowedAltsInput(newAccountsState.allowedAltsInput),
        altAction: sanitizeNewAccountsAction(newAccountsState.altAction)
    };
}

async function saveNewAccountsChanges() {
    if (!isNewAccountsDirty()) return;

    try {
        const payload = buildNewAccountsPayload();
        const response = await fetchJSON(`/api/guild/${guildId}/new-accounts`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            loaderMessage: 'Saving new account guard...'
        });
        const updated = response?.newAccounts ? cloneNewAccountsState(response.newAccounts) : cloneNewAccountsState(payload);
        newAccountsState = cloneNewAccountsState(updated);
        newAccountsBaseline = cloneNewAccountsState(updated);
        newAccountsDirty = false;
        renderNewAccountsCard();
        setNewAccountsFeedback('New account guard saved successfully.', 'success');
    } catch (error) {
        console.error('[guild-dashboard] Failed to save new account guard:', error.message);
        setNewAccountsFeedback(error.message || 'Failed to save new account guard.', 'error');
        throw error;
    } finally {
        refreshChangeBar();
    }
}

function handleNewAccountsToggle() {
    if (!newAccountsState) return;
    newAccountsState.altToggle = !newAccountsState.altToggle;
    renderNewAccountsCard();
    markNewAccountsDirty();
}

function handleNewAccountsModlogChange(event) {
    if (!newAccountsState) return;
    const value = event.target.value;
    newAccountsState.altModlog = value ? value : null;
    markNewAccountsDirty();
}

function handleNewAccountsAllowedInput(event) {
    if (!newAccountsState) return;
    const value = event.target.value;
    newAccountsState.allowedAltsInput = value.length > 5000 ? value.slice(0, 5000) : value;
    if (value.length > 5000) {
        // eslint-disable-next-line no-param-reassign
        event.target.value = newAccountsState.allowedAltsInput;
    }
    markNewAccountsDirty();
}

function handleNewAccountsAllowedBlur(event) {
    if (!newAccountsState) return;
    const normalized = formatAllowedAltsInput(parseAllowedAltsInput(event.target.value));
    newAccountsState.allowedAltsInput = normalized;
    event.target.value = normalized;
    markNewAccountsDirty();
}

function handleNewAccountsActionChange(event) {
    if (!newAccountsState) return;
    newAccountsState.altAction = sanitizeNewAccountsAction(event.target.value);
    renderNewAccountsCard();
    markNewAccountsDirty();
}

function renderProtectionToggle(definition, options = {}) {
    if (!definition || !protectionState) return '';
    const { showHint = true, variant = 'tile' } = options;
    const active = Boolean(protectionState[definition.key]);
    const classes = ['protection-toggle', `protection-toggle--${variant}`];
    if (definition.primary) classes.push('protection-toggle--primary');
    if (active) classes.push('is-active');
    const stateLabel = active ? 'Enabled' : 'Disabled';

    return `
        <button type="button" class="${classes.join(' ')}" data-protection-toggle="${definition.key}">
            <span class="protection-toggle__indicator" aria-hidden="true"></span>
            <span class="protection-toggle__info">
                <span class="protection-toggle__label">${escapeHtml(definition.label)}</span>
                ${showHint && definition.hint ? `<span class="protection-toggle__hint">${escapeHtml(definition.hint)}</span>` : ''}
            </span>
            <span class="protection-toggle__state">${escapeHtml(stateLabel)}</span>
        </button>
    `;
}

const PROTECTION_FEATURE_ICONS = {
    gavel: '<path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8"></path><path d="m16 16 6-6"></path><path d="m8 8 6-6"></path><path d="m9 7 8 8"></path><path d="m21 11-8-8"></path>',
    boot: '<path d="M17 5V3H7v4L2.4 20.1a1 1 0 0 0 .95 1.9h17.3a1 1 0 0 0 .95-1.9L17 7"></path><path d="M7 7h10"></path>',
    'role-plus': '<path d="M2 21a8 8 0 0 1 13.292-6"></path><circle cx="10" cy="8" r="5"></circle><path d="M19 16v6"></path><path d="M22 19h-6"></path>',
    'role-minus': '<path d="M2 21a8 8 0 0 1 13.292-6"></path><circle cx="10" cy="8" r="5"></circle><path d="M22 19h-6"></path>',
    'channel-plus': '<line x1="4" x2="20" y1="9" y2="9"></line><line x1="4" x2="20" y1="15" y2="15"></line><line x1="10" x2="8" y1="3" y2="21"></line><line x1="16" x2="14" y1="3" y2="21"></line>',
    'channel-minus': '<line x1="4" x2="20" y1="9" y2="9"></line><line x1="4" x2="20" y1="15" y2="15"></line><line x1="10" x2="8" y1="3" y2="21"></line><line x1="16" x2="14" y1="3" y2="21"></line>',
    'at-sign': '<circle cx="12" cy="12" r="4"></circle><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-5.5 8.28"></path>',
    bot: '<path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path>',
    'user-cog': '<path d="M10 15H6a4 4 0 0 0-4 4v2"></path><path d="m14.305 16.53.923-.382"></path><path d="m15.228 13.852-.923-.383"></path><path d="m16.852 12.228-.383-.923"></path><path d="m16.852 17.772-.383.924"></path><path d="m19.148 12.228.383-.923"></path><path d="m19.53 18.696-.382-.924"></path><path d="m20.772 13.852.924-.383"></path><path d="m20.772 16.148.924.383"></path><circle cx="18" cy="15" r="3"></circle><circle cx="9" cy="7" r="4"></circle>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path>',
    trash2: '<path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M3 6h18"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>',
    link2: '<path d="M9 17H7A5 5 0 0 1 7 7h2"></path><path d="M15 7h2a5 5 0 1 1 0 10h-2"></path><line x1="8" x2="16" y1="12" y2="12"></line>',
    'pen-line': '<path d="M13 21h8"></path><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"></path>'
};

function renderProtectionFeatureIcon(iconKey) {
    const paths = PROTECTION_FEATURE_ICONS[iconKey] || PROTECTION_FEATURE_ICONS['at-sign'];
    return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="protection-feature-card__icon-svg" aria-hidden="true">${paths}</svg>`;
}

function renderProtectionSwitch(checked, dataAttrs = '') {
    return `
        <button type="button" role="switch" aria-checked="${checked ? 'true' : 'false'}" data-state="${checked ? 'checked' : 'unchecked'}" class="protection-switch" ${dataAttrs}>
            <span class="protection-switch__thumb" data-state="${checked ? 'checked' : 'unchecked'}"></span>
        </button>
    `;
}

function renderProtectionLimit(definition) {
    if (!definition || !protectionState) return '';
    const value = sanitizeProtectionLimitValue(protectionState[definition.key], PROTECTION_DEFAULT_STATE[definition.key]);
    const logChannelId = definition.logChannelKey ? protectionState[definition.logChannelKey] : null;
    const logChannel = logChannelId ? (guildResources.channels || []).find((channel) => channel.id === logChannelId) : null;
    const logLabel = logChannel ? `#${logChannel.name}` : 'No log channel';
    const enabled = definition.enabledKey ? protectionState[definition.enabledKey] !== false : true;
    const actionValue = definition.actionKey ? protectionState[definition.actionKey] : protectionState.action;
    const actionLabel = PROTECTION_ACTION_OPTIONS.find((option) => option.value === actionValue)?.label || 'No automatic action';

    return `
        <article class="protection-feature-card protection-feature-card--${definition.priority || 'standard'} ${enabled ? '' : 'is-disabled'}" data-protection-limit="${definition.key}">
            <div class="protection-feature-card__body">
                <span class="protection-feature-card__icon" aria-hidden="true">${renderProtectionFeatureIcon(definition.icon)}</span>
                <div class="protection-feature-card__text">
                    <h4 class="protection-feature-card__title">${escapeHtml(definition.label)}</h4>
                    <p class="protection-feature-card__hint">${escapeHtml(definition.hint)}</p>
                    <div class="protection-feature-card__meta">
                        <span class="protection-feature-card__chip protection-feature-card__chip--mode">Threshold</span>
                        <span class="protection-feature-card__chip">Limit: ${value}</span>
                        <span class="protection-feature-card__chip">Log: ${escapeHtml(logLabel)}</span>
                        <span class="protection-feature-card__chip protection-feature-card__chip--action">${escapeHtml(actionLabel)}</span>
                    </div>
                </div>
                ${definition.enabledKey ? renderProtectionSwitch(enabled, `data-limit-toggle="${definition.enabledKey}"`) : ''}
            </div>
            <button type="button" class="protection-feature-card__manage" data-feature-manage="${definition.key}">
                <span class="protection-feature-card__manage-label">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="protection-feature-card__manage-icon" aria-hidden="true"><path d="M14 17H5"></path><path d="M19 7h-9"></path><circle cx="17" cy="17" r="3"></circle><circle cx="7" cy="7" r="3"></circle></svg>
                    Configure safeguard
                </span>
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="protection-feature-card__manage-arrow" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
            </button>
        </article>
    `;
}

function renderProtectionInstantCard(definition) {
    if (!definition || !protectionState) return '';
    const enabled = Boolean(protectionState[definition.key]);
    const actionValue = definition.actionKey ? protectionState[definition.actionKey] : protectionState.action;
    const actionLabel = PROTECTION_ACTION_OPTIONS.find((option) => option.value === actionValue)?.label || 'No automatic action';
    const logChannelId = definition.logChannelKey ? protectionState[definition.logChannelKey] : null;
    const logChannel = logChannelId ? (guildResources.channels || []).find((channel) => channel.id === logChannelId) : null;
    const logLabel = logChannel ? `#${logChannel.name}` : 'No log channel';
    const relatedLimit = definition.relatedLimitKey
        ? PROTECTION_LIMIT_FIELDS.find((field) => field.key === definition.relatedLimitKey)
        : null;
    const relatedLimitValue = relatedLimit
        ? sanitizeProtectionLimitValue(protectionState[relatedLimit.key], PROTECTION_DEFAULT_STATE[relatedLimit.key])
        : null;
    const relatedLimitEnabled = relatedLimit?.enabledKey ? protectionState[relatedLimit.enabledKey] !== false : false;

    return `
        <article class="protection-feature-card protection-feature-card--${definition.priority || 'standard'} ${enabled ? '' : 'is-disabled'}" data-protection-instant="${definition.key}">
            <div class="protection-feature-card__body">
                <span class="protection-feature-card__icon" aria-hidden="true">${renderProtectionFeatureIcon(definition.icon)}</span>
                <div class="protection-feature-card__text">
                    <h4 class="protection-feature-card__title">${escapeHtml(definition.label)}</h4>
                    <p class="protection-feature-card__hint">${escapeHtml(definition.hint)}</p>
                    <div class="protection-feature-card__meta">
                        <span class="protection-feature-card__chip protection-feature-card__chip--mode">Instant</span>
                        <span class="protection-feature-card__chip protection-feature-card__chip--action">${escapeHtml(actionLabel)}</span>
                        ${definition.logChannelKey ? `<span class="protection-feature-card__chip">Log: ${escapeHtml(logLabel)}</span>` : ''}
                        ${relatedLimit ? `<span class="protection-feature-card__chip">Repeated delete limit: ${relatedLimitEnabled ? relatedLimitValue : 'off'}</span>` : ''}
                    </div>
                </div>
                ${renderProtectionSwitch(enabled, `data-instant-toggle="${definition.key}"`)}
            </div>
            <div class="protection-feature-card__manage-row">
                <button type="button" class="protection-feature-card__manage" data-instant-manage="${definition.key}">
                    <span class="protection-feature-card__manage-label">Configure recovery</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="protection-feature-card__manage-arrow" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
                </button>
                ${relatedLimit ? `<button type="button" class="protection-feature-card__manage protection-feature-card__manage--secondary" data-feature-manage="${relatedLimit.key}">Set repeated-delete limit</button>` : ''}
            </div>
        </article>
    `;
}


function resolveResourceNames(ids = [], collection = [], options = {}) {
    const { prefix = '', max = 3 } = options;
    const map = Array.isArray(collection) ? collection : [];
    const resolved = [];
    ids.forEach((id) => {
        const match = map.find((item) => item?.id === id);
        if (match?.name) {
            resolved.push(`${prefix}${match.name}`);
        }
    });
    if (resolved.length > max) {
        const extra = resolved.length - max;
        return [...resolved.slice(0, max), `+${extra} more`];
    }
    return resolved;
}

function describeAntilinkIgnores(roleIds = [], channelIds = [], categoryIds = []) {
    const roleCount = roleIds.length;
    const channelCount = channelIds.length;
    const categoryCount = categoryIds.length;
    const roleLabel = `${roleCount} role${roleCount === 1 ? '' : 's'}`;
    const channelLabel = `${channelCount} channel${channelCount === 1 ? '' : 's'}`;
    const categoryLabel = `${categoryCount} categor${categoryCount === 1 ? 'y' : 'ies'}`;
    const highlights = [];
    const roleNames = resolveResourceNames(roleIds, guildResources.roles, { max: 2 });
    const channelNames = resolveResourceNames(channelIds, guildResources.channels, { prefix: '#', max: 2 });
    const categoryNames = resolveResourceNames(categoryIds, guildResources.categories, { max: 2 });
    if (roleNames.length) {
        highlights.push(`Roles: ${roleNames.join(', ')}`);
    }
    if (channelNames.length) {
        highlights.push(`Channels: ${channelNames.join(', ')}`);
    }
    if (categoryNames.length) {
        highlights.push(`Categories: ${categoryNames.join(', ')}`);
    }
    const hint = highlights.length ? highlights.join(' · ') : 'No ignores configured yet.';

    return {
        summary: `${roleLabel} · ${channelLabel} · ${categoryLabel} ignored`,
        hint
    };
}

function renderAntilinkInlineCard(roleIds = [], channelIds = [], categoryIds = []) {
    const { summary, hint } = describeAntilinkIgnores(roleIds, channelIds, categoryIds);
    return `
        <div class="protection-inline-card" data-antilink-inline>
            <div class="protection-inline-card__text">
                <h4 class="protection-inline-card__title">Anti-link filters</h4>
                <p class="protection-inline-card__hint">${escapeHtml(summary)}</p>
                <p class="protection-inline-card__detail">${escapeHtml(hint)}</p>
            </div>
            <button type="button" class="protection-inline-card__button" data-antilink-editor>
                Edit ignores
            </button>
        </div>
    `;
}

function renderAntilinkRoleSelector(selectedIds = []) {
    const selected = new Set(selectedIds);
    const roles = guildResources.roles || [];

    const options = roles.map((role) => {
        const color = role.color ? `#${role.color.toString(16).padStart(6, '0')}` : '#99a1ba';
        return `
            <label class="multi-selector__option" data-option data-name="${escapeHtml(role.name)}" data-search="${escapeHtml(role.name.toLowerCase())}">
                <input type="checkbox" data-role-id="${role.id}" ${selected.has(role.id) ? 'checked' : ''}>
                <span class="role-swatch" style="color:${color}">${escapeHtml(role.name)}</span>
            </label>
        `;
    }).join('');

    const listMarkup = roles.length
        ? `<div class="multi-selector__options" data-selector-options>${options}</div>`
        : '<div class="command-hint">No roles found or the bot lacks permission to view roles.</div>';

    return `
        <div class="multi-selector command-editor-selector" data-selector="roles">
            <button type="button" class="command-editor-selector__trigger" data-command-selector-trigger aria-expanded="false">
                <span data-command-selector-summary>${selected.size ? `${selected.size} role${selected.size === 1 ? '' : 's'} selected` : 'No role restriction'}</span>
                <span aria-hidden="true">⌄</span>
            </button>
            <div class="multi-selector__list" data-selector-list aria-hidden="true">
                <div class="multi-selector__header">
                    <input type="text" class="multi-selector__search" data-selector-search placeholder="Search roles">
                    <button type="button" class="multi-selector__clear" data-selector-clear>Clear</button>
                </div>
                ${listMarkup}
            </div>
        </div>
    `;
}

function renderAntilinkChannelSelector(selectedIds = [], selectorKey = 'channels', emptyLabel = 'No channel restriction') {
    const selected = new Set(selectedIds);
    const categories = guildResources.categories || [];
    const channels = guildResources.channels || [];

    const grouped = new Map();
    grouped.set('uncategorized', []);

    channels.forEach((channel) => {
        const key = channel.parentId || 'uncategorized';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(channel);
    });

    const categoryMarkup = categories.map((category) => {
        const children = grouped.get(category.id) || [];
        if (!children.length) return '';
        const allSelected = children.every((child) => selected.has(child.id));
        const anySelected = children.some((child) => selected.has(child.id));

        const optionMarkup = children.map((child) => `
            <label class="multi-selector__option" data-option data-name="${escapeHtml(child.name)}" data-search="${escapeHtml(child.name.toLowerCase())}" data-parent="${category.id}">
                <input type="checkbox" data-channel-id="${child.id}" data-parent-id="${category.id}" ${selected.has(child.id) ? 'checked' : ''}>
                <span>#${escapeHtml(child.name)}</span>
            </label>
        `).join('');

        return `
            <div class="multi-selector__group" data-category="${category.id}" data-category-name="${escapeHtml(category.name.toLowerCase())}">
                <div class="multi-selector__group-header">
                    <label class="multi-selector__option" style="padding:0;">
                        <input type="checkbox" data-category-checkbox data-category-id="${category.id}" ${allSelected ? 'checked' : ''} ${!allSelected && anySelected ? 'data-indeterminate="true"' : ''}>
                        <span>${escapeHtml(category.name)}</span>
                    </label>
                    <span class="command-hint">${children.length} channel${children.length === 1 ? '' : 's'}</span>
                </div>
                <div class="multi-selector__options">
                    ${optionMarkup}
                </div>
            </div>
        `;
    }).join('');

    const uncategorized = grouped.get('uncategorized') || [];
    const uncategorizedMarkup = uncategorized.length ? `
    <div class="multi-selector__group" data-category="uncategorized" data-category-name="uncategorized">
            <div class="multi-selector__group-header">
                <h4 class="multi-selector__group-title">No category</h4>
                <span class="command-hint">${uncategorized.length} channel${uncategorized.length === 1 ? '' : 's'}</span>
            </div>
            <div class="multi-selector__options">
                ${uncategorized.map((channel) => `
                    <label class="multi-selector__option" data-option data-name="${escapeHtml(channel.name)}" data-search="${escapeHtml(channel.name.toLowerCase())}" data-parent="uncategorized">
                        <input type="checkbox" data-channel-id="${channel.id}" data-parent-id="uncategorized" ${selected.has(channel.id) ? 'checked' : ''}>
                        <span>#${escapeHtml(channel.name)}</span>
                    </label>
                `).join('')}
            </div>
        </div>
    ` : '';

    const listMarkup = [categoryMarkup, uncategorizedMarkup].filter(Boolean).join('')
        || '<div class="command-hint">No channels were fetched for this guild. Ensure the bot is online and has permissions.</div>';

    return `
        <div class="multi-selector command-editor-selector" data-selector="${escapeHtml(selectorKey)}" data-empty-label="${escapeHtml(emptyLabel)}">
            <button type="button" class="command-editor-selector__trigger" data-command-selector-trigger aria-expanded="false">
                <span data-command-selector-summary>${selected.size ? `${selected.size} channel${selected.size === 1 ? '' : 's'} selected` : escapeHtml(emptyLabel)}</span>
                <span aria-hidden="true">⌄</span>
            </button>
            <div class="multi-selector__list" data-selector-list aria-hidden="true">
                <div class="multi-selector__header">
                    <input type="text" class="multi-selector__search" data-selector-search placeholder="Search channels">
                    <button type="button" class="multi-selector__clear" data-selector-clear>Clear</button>
                </div>
                ${listMarkup}
            </div>
        </div>
    `;
}

function renderAntilinkCategorySelector(selectedIds = []) {
    const selected = new Set(selectedIds);
    const categories = guildResources.categories || [];

    const options = categories.map((category) => `
        <label class="multi-selector__option" data-option data-name="${escapeHtml(category.name)}" data-search="${escapeHtml(category.name.toLowerCase())}">
            <input type="checkbox" data-category-id="${category.id}" ${selected.has(category.id) ? 'checked' : ''}>
            <span>${escapeHtml(category.name)}</span>
        </label>
    `).join('');

    const listMarkup = categories.length
        ? `<div class="multi-selector__options" data-selector-options>${options}</div>`
        : '<div class="command-hint">No categories were fetched for this guild.</div>';

    return `
        <div class="multi-selector command-editor-selector" data-selector="categories">
            <button type="button" class="command-editor-selector__trigger" data-command-selector-trigger aria-expanded="false">
                <span data-command-selector-summary>${selected.size ? `${selected.size} categor${selected.size === 1 ? 'y' : 'ies'} selected` : 'No category restriction'}</span>
                <span aria-hidden="true">⌄</span>
            </button>
            <div class="multi-selector__list" data-selector-list aria-hidden="true">
                <div class="multi-selector__header">
                    <input type="text" class="multi-selector__search" data-selector-search placeholder="Search categories">
                    <button type="button" class="multi-selector__clear" data-selector-clear>Clear</button>
                </div>
                ${listMarkup}
            </div>
        </div>
    `;
}

let featureModal = null;
let featureModalKey = null;
let featureModalMode = null;
let featureModalDraft = null;

function ensureFeatureModal() {
    if (featureModal) return featureModal;

    const modal = document.createElement('div');
    modal.className = 'protection-modal';
    modal.setAttribute('hidden', '');
    modal.innerHTML = `
        <div class="protection-modal__backdrop" data-feature-dismiss aria-hidden="true"></div>
        <div class="protection-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="featureModalTitle" aria-describedby="featureModalSubtitle">
            <button type="button" class="protection-modal__close" data-feature-dismiss aria-label="Close">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
                <span class="sr-only">Close</span>
            </button>
            <header class="protection-modal__header">
                <h2 class="protection-modal__title" id="featureModalTitle"></h2>
                <p class="protection-modal__subtitle" id="featureModalSubtitle"></p>
            </header>
            <div class="protection-modal__body">
                <section class="protection-modal__section" data-modal-section="limit">
                    <div class="protection-modal__section-head">
                        <h4>General</h4>
                        <p>Threshold value that triggers the automatic action.</p>
                    </div>
                    <div class="protection-modal__grid">
                        <div class="protection-modal__field">
                            <div class="protection-modal__field-label">
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="protection-modal__field-icon" aria-hidden="true"><path d="m12 14 4-4"></path><path d="M3.34 19a10 10 0 1 1 17.32 0"></path></svg>
                                <label for="featureModalLimit">Limit</label>
                            </div>
                            <input id="featureModalLimit" class="protection-modal__input" type="number" min="${PROTECTION_LIMIT_MIN}" max="${PROTECTION_LIMIT_MAX}" data-feature-limit>
                        </div>
                    </div>
                </section>
                <section class="protection-modal__section">
                    <div class="protection-modal__section-head">
                        <h4>Action</h4>
                        <p>What happens when the condition is met.</p>
                    </div>
                    <div class="protection-modal__field">
                        <div class="protection-modal__field-label">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="protection-modal__field-icon" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"></path></svg>
                            <label for="featureModalAction">Action</label>
                        </div>
                        <select id="featureModalAction" class="protection-modal__select" data-feature-action></select>
                    </div>
                </section>
                <section class="protection-modal__section" data-modal-section="duration" hidden>
                    <div class="protection-modal__section-head">
                        <h4>Action duration</h4>
                        <p>Used only for Timeout or Mute. Use <code>1m</code>, <code>1h</code>, <code>1d</code>, <code>1w</code>, or <code>1M</code>. Discord timeouts are limited to 28 days.</p>
                    </div>
                    <div class="protection-modal__field">
                        <div class="protection-modal__field-label">
                            <label for="featureModalDuration">Duration</label>
                        </div>
                        <input id="featureModalDuration" class="protection-modal__input" type="text" inputmode="text" maxlength="6" placeholder="1h" data-feature-duration>
                    </div>
                </section>
                <section class="protection-modal__section" data-modal-section="delete-message" hidden>
                    <div class="protection-modal__section-head">
                        <h4>Message cleanup</h4>
                        <p>Optionally remove the message that triggered this Text Guard rule.</p>
                    </div>
                    <label class="embed-switch"><input type="checkbox" data-feature-delete-message><span>Delete triggering message</span></label>
                </section>
                <section class="protection-modal__section" data-modal-section="warn-escalation" hidden>
                    <div class="protection-modal__section-head"><h4>Repeat offense</h4><p>When Warn is selected, a later Text Guard offense from the same member on the same day uses this action.</p></div>
                    <div class="protection-modal__grid">
                        <div class="protection-modal__field"><div class="protection-modal__field-label"><label for="featureModalWarnAction">Escalation action</label></div><select id="featureModalWarnAction" class="protection-modal__select" data-feature-warn-action></select></div>
                        <div class="protection-modal__field" data-warn-duration-field hidden><div class="protection-modal__field-label"><label for="featureModalWarnDuration">Escalation duration</label></div><input id="featureModalWarnDuration" class="protection-modal__input" type="text" maxlength="6" placeholder="1h" data-feature-warn-duration></div>
                    </div>
                </section>
                <section class="protection-modal__section" data-modal-section="log">
                    <div class="protection-modal__section-head">
                        <h4>Logging</h4>
                        <p>Channel where incidents for this feature are recorded.</p>
                    </div>
                    <div class="protection-modal__field">
                        <div class="protection-modal__field-label">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="protection-modal__field-icon" aria-hidden="true"><line x1="4" x2="20" y1="9" y2="9"></line><line x1="4" x2="20" y1="15" y2="15"></line><line x1="10" x2="8" y1="3" y2="21"></line><line x1="16" x2="14" y1="3" y2="21"></line></svg>
                            <label for="featureModalLogChannel">Log Channel</label>
                        </div>
                        <select id="featureModalLogChannel" class="protection-modal__select" data-feature-log-channel></select>
                    </div>
                </section>
                <section class="protection-modal__section protection-modal__section--antilink" data-modal-section="ignore">
                    <div class="protection-modal__section-head">
                        <h4>Ignore list</h4>
                        <p data-ignore-section-hint>Trusted roles, categories, and channels exempt from this protection.</p>
                    </div>
                    <div class="protection-modal__antilink-groups">
                        <div class="protection-modal__antilink-group">
                            <h5>Ignore roles</h5>
                            <div data-antilink-role-mount></div>
                        </div>
                        <div class="protection-modal__antilink-group">
                            <h5>Ignore categories</h5>
                            <div data-antilink-category-mount></div>
                        </div>
                        <div class="protection-modal__antilink-group">
                            <h5>Ignore channels</h5>
                            <div data-antilink-channel-mount></div>
                        </div>
                    </div>
                </section>
                <section class="protection-modal__section protection-modal__section--target-channels" data-modal-section="target-channels" hidden>
                    <div class="protection-modal__section-head">
                        <h4>Target channels</h4>
                        <p>Leave this empty to scan every channel. When channels are selected, the anti-link filter runs only in those channels (threads use their parent channel).</p>
                    </div>
                    <div data-antilink-target-channel-mount></div>
                </section>
            </div>
            <footer class="protection-modal__footer">
                <button type="button" class="protection-modal__button protection-modal__button--ghost" data-feature-dismiss>Cancel</button>
                <button type="button" class="protection-modal__button protection-modal__button--primary" data-feature-save>Save</button>
            </footer>
        </div>
    `;

    modal.addEventListener('change', handleSelectorChange);
    modal.addEventListener('input', handleSelectorSearch);
    modal.addEventListener('focusin', handleSelectorFocusIn);
    modal.addEventListener('focusout', handleSelectorFocusOut);
    modal.addEventListener('keydown', handleSelectorKeydown);
    modal.addEventListener('click', handleFeatureModalClick);
    modal.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && modal.classList.contains('is-open')) {
            event.preventDefault();
            closeFeatureModal();
        }
    });

    document.body.appendChild(modal);
    featureModal = modal;
    return modal;
}

function openFeatureModal(definitionKey, options = {}) {
    if (!protectionState) return;
    const { instant = false } = options;
    const source = instant ? PROTECTION_INSTANT_FIELDS : PROTECTION_LIMIT_FIELDS;
    const definition = source.find((entry) => entry.key === definitionKey);
    if (!definition) return;

    const modal = ensureFeatureModal();
    featureModalKey = definitionKey;
    featureModalMode = instant ? 'instant' : 'threshold';
    featureModalDraft = instant ? {} : {
        limit: sanitizeProtectionLimitValue(protectionState[definition.key], PROTECTION_DEFAULT_STATE[definition.key]),
        logChannel: definition.logChannelKey ? sanitizeSingleSnowflake(protectionState[definition.logChannelKey]) : null
    };

    modal.querySelector('#featureModalTitle').textContent = definition.modalTitle || definition.label;
    modal.querySelector('#featureModalSubtitle').textContent = definition.modalSubtitle || definition.hint;

    const limitSection = modal.querySelector('[data-modal-section="limit"]');
    const durationSection = modal.querySelector('[data-modal-section="duration"]');
    const deleteMessageSection = modal.querySelector('[data-modal-section="delete-message"]');
    const warnEscalationSection = modal.querySelector('[data-modal-section="warn-escalation"]');
    const logSection = modal.querySelector('[data-modal-section="log"]');
    const ignoreSection = modal.querySelector('[data-modal-section="ignore"]');
    const targetChannelsSection = modal.querySelector('[data-modal-section="target-channels"]');
    const targetChannelsMount = modal.querySelector('[data-antilink-target-channel-mount]');
    const showTargetChannels = Boolean(definition.hasTargetChannels);
    if (targetChannelsSection) targetChannelsSection.hidden = !showTargetChannels;
    if (targetChannelsMount) {
        targetChannelsMount.innerHTML = showTargetChannels
            ? renderAntilinkChannelSelector(protectionState.antilinkTargetChannels, 'antilink-target-channels', 'All channels')
            : '';
        if (showTargetChannels) {
            const targetSelector = targetChannelsMount.querySelector('[data-selector="antilink-target-channels"]');
            if (targetSelector) {
                applyChannelSelection(targetSelector, protectionState.antilinkTargetChannels);
                updateCommandSelectorSummary(targetSelector);
            }
        }
    }
    if (limitSection) limitSection.hidden = instant;
    if (deleteMessageSection) deleteMessageSection.hidden = !definition.deleteMessageKey;
    const deleteMessageToggle = modal.querySelector('[data-feature-delete-message]');
    if (deleteMessageToggle) deleteMessageToggle.checked = definition.deleteMessageKey ? Boolean(protectionState[definition.deleteMessageKey]) : false;
    if (logSection) logSection.hidden = !definition.logChannelKey;
    if (ignoreSection) {
        ignoreSection.hidden = !definition.hasIgnoreList;
        if (definition.hasIgnoreList) {
            const hint = ignoreSection.querySelector('[data-ignore-section-hint]');
            if (hint) hint.textContent = `Trusted roles, categories, and channels exempt from ${definition.ignoreLabel || 'this protection'}.`;

            const { roles: rolesKey, channels: channelsKey, categories: categoriesKey } = getIgnoreFieldKeys(definition.ignoreKey || definition.key);
            const roleMount = ignoreSection.querySelector('[data-antilink-role-mount]');
            const categoryMount = ignoreSection.querySelector('[data-antilink-category-mount]');
            const channelMount = ignoreSection.querySelector('[data-antilink-channel-mount]');
            if (roleMount) roleMount.innerHTML = renderAntilinkRoleSelector(protectionState[rolesKey]);
            if (categoryMount) categoryMount.innerHTML = renderAntilinkCategorySelector(protectionState[categoriesKey]);
            if (channelMount) channelMount.innerHTML = renderAntilinkChannelSelector(protectionState[channelsKey]);

            const roleSelector = ignoreSection.querySelector('[data-selector="roles"]');
            const categorySelector = ignoreSection.querySelector('[data-selector="categories"]');
            const channelSelector = ignoreSection.querySelector('[data-selector="channels"]');
            if (roleSelector) {
                applyRoleSelection(roleSelector, protectionState[rolesKey]);
                updateCommandSelectorSummary(roleSelector);
            }
            if (categorySelector) {
                applyCategorySelection(categorySelector, protectionState[categoriesKey]);
                updateCommandSelectorSummary(categorySelector);
            }
            if (channelSelector) {
                applyChannelSelection(channelSelector, protectionState[channelsKey]);
                updateCommandSelectorSummary(channelSelector);
            }
        }
    }

    const limitInput = modal.querySelector('[data-feature-limit]');
    if (limitInput && !instant) limitInput.value = String(featureModalDraft.limit);

    const actionSelect = modal.querySelector('[data-feature-action]');
    if (actionSelect) {
        const currentAction = definition.actionKey ? protectionState[definition.actionKey] : protectionState.action;
        actionSelect.innerHTML = PROTECTION_ACTION_OPTIONS.map((option) => `
            <option value="${option.value}" ${currentAction === option.value ? 'selected' : ''}>${escapeHtml(option.label)}</option>
        `).join('');
        const { value, unit } = getDurationFieldKeys(definition);
        const durationInput = modal.querySelector('[data-feature-duration]');
        if (durationInput) {
            durationInput.value = formatProtectionCompactDuration(protectionState[value], protectionState[unit]);
        }
        const updateDurationVisibility = () => {
            if (durationSection) durationSection.hidden = !PROTECTION_TIMED_ACTIONS.has(actionSelect.value);
            if (warnEscalationSection) warnEscalationSection.hidden = actionSelect.value !== 'warn';
        };
        actionSelect.onchange = updateDurationVisibility;
        updateDurationVisibility();

        const warnActionSelect = modal.querySelector('[data-feature-warn-action]');
        const warnDurationField = modal.querySelector('[data-warn-duration-field]');
        const warnDurationInput = modal.querySelector('[data-feature-warn-duration]');
        const escalation = protectionState.warnEscalations?.[definition.actionKey] || { action: 'delete_message', duration: 1, durationUnit: 'hour' };
        if (warnActionSelect) {
            warnActionSelect.innerHTML = PROTECTION_ACTION_OPTIONS.filter((option) => option.value !== 'warn').map((option) => `<option value="${option.value}" ${option.value === escalation.action ? 'selected' : ''}>${escapeHtml(option.label)}</option>`).join('');
            if (warnDurationInput) warnDurationInput.value = formatProtectionCompactDuration(escalation.duration, escalation.durationUnit);
            const updateWarnDuration = () => { if (warnDurationField) warnDurationField.hidden = !PROTECTION_TIMED_ACTIONS.has(warnActionSelect.value); };
            warnActionSelect.onchange = updateWarnDuration;
            updateWarnDuration();
        }
    }

    const logChannelSelect = modal.querySelector('[data-feature-log-channel]');
    if (logChannelSelect && definition.logChannelKey) {
        const channels = Array.isArray(guildResources.channels) ? guildResources.channels : [];
        const sortedChannels = [...channels].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        const currentLogChannel = instant
            ? sanitizeSingleSnowflake(protectionState[definition.logChannelKey])
            : featureModalDraft.logChannel;
        const channelOptions = sortedChannels.map((channel) => `
            <option value="${channel.id}" ${currentLogChannel === channel.id ? 'selected' : ''}>#${escapeHtml(channel.name)}</option>
        `).join('');
        logChannelSelect.innerHTML = `<option value="">No log channel</option>${channelOptions}`;
        logChannelSelect.value = currentLogChannel || '';
        enhanceSelectAsCombo(logChannelSelect, {
            kind: 'channel',
            placeholder: 'No log channel',
            searchPlaceholder: 'Search channels...'
        });
    }

    modal.classList.add('is-open');
    modal.removeAttribute('hidden');
    document.body.classList.add('protection-modal-open');
    (instant ? actionSelect : limitInput)?.focus({ preventScroll: true });
}

function closeFeatureModal() {
    if (!featureModal) return;
    featureModal.classList.remove('is-open');
    featureModal.setAttribute('hidden', '');
    document.body.classList.remove('protection-modal-open');
    featureModalKey = null;
    featureModalMode = null;
    featureModalDraft = null;
}

function handleFeatureModalSave() {
    if (!protectionState || !featureModal || !featureModalKey) return;
    const instant = featureModalMode === 'instant';
    const source = instant ? PROTECTION_INSTANT_FIELDS : PROTECTION_LIMIT_FIELDS;
    const definition = source.find((entry) => entry.key === featureModalKey);
    if (!definition) return;

    const actionSelect = featureModal.querySelector('[data-feature-action]');
    const selectedAction = String(actionSelect?.value || '').toLowerCase();
    const fallbackAction = definition.actionKey ? protectionState[definition.actionKey] : protectionState.action;
    const nextAction = PROTECTION_ACTION_OPTIONS.some((option) => option.value === selectedAction)
        ? selectedAction
        : fallbackAction;
    let durationFields = {};
    let warnEscalationFields = {};
    const deleteMessageFields = definition.deleteMessageKey
        ? { [definition.deleteMessageKey]: Boolean(featureModal.querySelector('[data-feature-delete-message]')?.checked) }
        : {};
    if (definition.actionKey && PROTECTION_TIMED_ACTIONS.has(nextAction)) {
        const { value, unit } = getDurationFieldKeys(definition);
        const parsedDuration = parseProtectionCompactDuration(
            featureModal.querySelector('[data-feature-duration]')?.value,
            protectionState[value],
            protectionState[unit]
        );
        if (!parsedDuration) {
            setProtectionFeedback('Use a duration such as 1m, 1h, 1d, 1w, or 1M.', 'error');
            featureModal.querySelector('[data-feature-duration]')?.focus();
            return;
        }
        if (nextAction === 'timeout' && parsedDuration.value * PROTECTION_DURATION_MS[parsedDuration.unit] > 28 * PROTECTION_DURATION_MS.day) {
            setProtectionFeedback('Discord timeouts cannot exceed 28 days. Use Mute for longer durations.', 'error');
            featureModal.querySelector('[data-feature-duration]')?.focus();
            return;
        }
        durationFields = { [value]: parsedDuration.value, [unit]: parsedDuration.unit };
    }
    if (definition.actionKey && nextAction === 'warn') {
        const escalationAction = String(featureModal.querySelector('[data-feature-warn-action]')?.value || 'delete_message').toLowerCase();
        const escalationDuration = parseProtectionCompactDuration(featureModal.querySelector('[data-feature-warn-duration]')?.value, 1, 'hour');
        if (PROTECTION_TIMED_ACTIONS.has(escalationAction) && !escalationDuration) {
            setProtectionFeedback('Use an escalation duration such as 1h.', 'error');
            return;
        }
        warnEscalationFields = {
            warnEscalations: {
                ...(protectionState.warnEscalations || {}),
                [definition.actionKey]: {
                    action: PROTECTION_ACTION_OPTIONS.some((option) => option.value === escalationAction && escalationAction !== 'warn') ? escalationAction : 'delete_message',
                    duration: escalationDuration?.value || 1,
                    durationUnit: escalationDuration?.unit || 'hour'
                }
            }
        };
    }

    if (instant) {
        const logChannelSelect = featureModal.querySelector('[data-feature-log-channel]');
        const nextLogChannel = definition.logChannelKey ? sanitizeSingleSnowflake(logChannelSelect?.value) : null;
        let ignoreFields = {};
        const targetChannelFields = definition.hasTargetChannels
            ? { antilinkTargetChannels: sanitizeSnowflakeList(collectSelectedTargetChannels(featureModal)) }
            : {};
        if (definition.hasIgnoreList) {
            const { roles: rolesKey, channels: channelsKey, categories: categoriesKey } = getIgnoreFieldKeys(definition.ignoreKey || definition.key);
            ignoreFields = {
                [rolesKey]: sanitizeSnowflakeList(collectSelectedRoles(featureModal)),
                [channelsKey]: sanitizeSnowflakeList(collectSelectedChannels(featureModal)),
                [categoriesKey]: sanitizeSnowflakeList(collectSelectedCategories(featureModal))
            };
        }
        protectionState = {
            ...protectionState,
            ...(definition.actionKey ? { [definition.actionKey]: nextAction } : { action: nextAction }),
            ...(definition.logChannelKey ? { [definition.logChannelKey]: nextLogChannel } : {}),
            ...durationFields,
            ...warnEscalationFields,
            ...deleteMessageFields,
            ...ignoreFields,
            ...targetChannelFields
        };
    } else {
        const limitInput = featureModal.querySelector('[data-feature-limit]');
        const logChannelSelect = featureModal.querySelector('[data-feature-log-channel]');
        const nextLimit = sanitizeProtectionLimitValue(limitInput?.value, PROTECTION_DEFAULT_STATE[definition.key]);
        const nextLogChannel = definition.logChannelKey ? sanitizeSingleSnowflake(logChannelSelect?.value) : null;

        let ignoreFields = {};
        const targetChannelFields = definition.hasTargetChannels
            ? { antilinkTargetChannels: sanitizeSnowflakeList(collectSelectedTargetChannels(featureModal)) }
            : {};
        if (definition.hasIgnoreList) {
            const { roles: rolesKey, channels: channelsKey, categories: categoriesKey } = getIgnoreFieldKeys(definition.ignoreKey || definition.key);
            ignoreFields = {
                [rolesKey]: sanitizeSnowflakeList(collectSelectedRoles(featureModal)),
                [channelsKey]: sanitizeSnowflakeList(collectSelectedChannels(featureModal)),
                [categoriesKey]: sanitizeSnowflakeList(collectSelectedCategories(featureModal))
            };
        }
        protectionState = {
            ...protectionState,
            ...(definition.actionKey ? { [definition.actionKey]: nextAction } : { action: nextAction }),
            [definition.key]: nextLimit,
            ...(definition.logChannelKey ? { [definition.logChannelKey]: nextLogChannel } : {}),
            ...durationFields,
            ...warnEscalationFields,
            ...deleteMessageFields,
            ...ignoreFields,
            ...targetChannelFields
        };
    }

    setProtectionFeedback(`${definition.label} settings updated.`, 'success');
    renderProtectionSettings();
    refreshChangeBar();
    closeFeatureModal();
}

function handleFeatureModalClick(event) {
    if (!featureModal) return;

    if (event.target.closest('[data-feature-dismiss]')) {
        closeFeatureModal();
        return;
    }

    const clearButton = event.target.closest('[data-selector-clear]');
    if (clearButton && featureModal.contains(clearButton)) {
        handleSelectorClearClick(clearButton);
        return;
    }

    if (event.target.closest('[data-feature-save]')) {
        handleFeatureModalSave();
    }
}

const PROTECTION_PRIORITY_GROUPS = [
    {
        key: 'critical',
        eyebrow: 'PRIORITY 01',
        title: 'Critical safeguards',
        description: 'Protect access, administrator privileges, and destructive actions first.'
    },
    {
        key: 'high',
        eyebrow: 'PRIORITY 02',
        title: 'High-risk abuse controls',
        description: 'Control raids, mass mentions, suspicious links, and high-impact moderation actions.'
    },
    {
        key: 'standard',
        eyebrow: 'PRIORITY 03',
        title: 'Server hygiene',
        description: 'Monitor routine configuration changes before they become disruptive.'
    }
];

function isProtectionDefinitionEnabled(definition, type) {
    if (!definition || !protectionState) return false;
    return type === 'instant'
        ? Boolean(protectionState[definition.key])
        : definition.enabledKey ? protectionState[definition.enabledKey] !== false : true;
}

function renderProtectionPriorityGroup(group, globalActive) {
    const cards = [
        ...PROTECTION_INSTANT_FIELDS
            .filter((definition) => (definition.priority || 'standard') === group.key)
            .map((definition) => ({ definition, type: 'instant' })),
        ...PROTECTION_LIMIT_FIELDS
            .filter((definition) => !definition.secondaryTo && (definition.priority || 'standard') === group.key)
            .map((definition) => ({ definition, type: 'limit' }))
    ];
    const enabledCount = cards.filter(({ definition, type }) => isProtectionDefinitionEnabled(definition, type)).length;
    const primaryCards = cards.filter(({ definition }) => !definition.textGuard);
    const textGuardCards = cards.filter(({ definition }) => definition.textGuard);

    return `
        <section class="protection-priority-group protection-priority-group--${group.key}${globalActive ? '' : ' is-paused'}">
            <header class="protection-priority-group__header">
                <div>
                    <span class="protection-priority-group__eyebrow">${group.eyebrow}</span>
                    <h3>${group.title}</h3>
                    <p>${group.description}</p>
                </div>
                <span class="protection-priority-group__count">${enabledCount}/${cards.length} ${globalActive ? 'active' : 'configured'}</span>
            </header>
            <div class="protection-limit-list protection-limit-list--priority">
                ${primaryCards.map(({ definition, type }) => type === 'instant' ? renderProtectionInstantCard(definition) : renderProtectionLimit(definition)).join('')}
            </div>
            ${textGuardCards.length ? `<section class="protection-text-guard"><header><span>TEXT GUARD</span><div><h4>Message spam controls</h4><p>These safeguards inspect member messages only. Anti-link remains separate.</p></div></header><div class="protection-limit-list protection-limit-list--priority">${textGuardCards.map(({ definition, type }) => type === 'instant' ? renderProtectionInstantCard(definition) : renderProtectionLimit(definition)).join('')}</div></section>` : ''}
        </section>
    `;
}

function renderProtectionSettings() {
    if (!protectionGrid) return;
    if (!protectionState) {
        protectionGrid.innerHTML = '<div class="empty-state">Protection settings will appear here once loaded.</div>';
        return;
    }

    const [primaryToggle] = PROTECTION_BOOLEAN_FIELDS;
    const isActive = Boolean(protectionState.toggle);
    const allFeatures = [...PROTECTION_INSTANT_FIELDS.map((definition) => ({ definition, type: 'instant' })), ...PROTECTION_LIMIT_FIELDS.filter((definition) => !definition.secondaryTo).map((definition) => ({ definition, type: 'limit' }))];
    const enabledCount = allFeatures.filter(({ definition, type }) => isProtectionDefinitionEnabled(definition, type)).length;

    protectionGrid.innerHTML = `
        <div class="protection-bar ${isActive ? 'is-active' : 'is-paused'}">
            <div class="protection-bar__text">
                <span class="protection-bar__status-dot" aria-hidden="true"></span>
                <div>
                    <h3 class="protection-bar__title">${escapeHtml(isActive ? 'Protections are active' : 'Protections are paused')}</h3>
                    <p class="protection-bar__hint">${enabledCount}/${allFeatures.length} safeguards are ready. Configure the highest-risk controls first, then work downward.</p>
                </div>
            </div>
            ${renderProtectionToggle(primaryToggle, { variant: 'bar', showHint: false })}
        </div>
        <div class="protection-priority-groups">
            ${PROTECTION_PRIORITY_GROUPS.map((group) => renderProtectionPriorityGroup(group, isActive)).join('')}
        </div>
    `;
}

function handleProtectionClick(event) {
    if (!protectionState || !protectionGrid) return;

    const toggleButton = event.target.closest('[data-protection-toggle]');
    if (toggleButton && protectionGrid.contains(toggleButton)) {
        const { protectionToggle } = toggleButton.dataset;
        if (protectionToggle) {
            protectionState = {
                ...protectionState,
                [protectionToggle]: !Boolean(protectionState[protectionToggle])
            };
            setProtectionFeedback('', 'neutral');
            renderProtectionSettings();
            refreshChangeBar();
        }
        return;
    }

    const manageButton = event.target.closest('[data-feature-manage]');
    if (manageButton && protectionGrid.contains(manageButton)) {
        const { featureManage } = manageButton.dataset;
        if (featureManage) {
            openFeatureModal(featureManage);
        }
        return;
    }

    const limitToggle = event.target.closest('[data-limit-toggle]');
    if (limitToggle && protectionGrid.contains(limitToggle)) {
        const { limitToggle: enabledKey } = limitToggle.dataset;
        if (enabledKey) {
            protectionState = {
                ...protectionState,
                [enabledKey]: !Boolean(protectionState[enabledKey])
            };
            setProtectionFeedback('', 'neutral');
            renderProtectionSettings();
            refreshChangeBar();
        }
        return;
    }

    const instantToggle = event.target.closest('[data-instant-toggle]');
    if (instantToggle && protectionGrid.contains(instantToggle)) {
        const { instantToggle: instantKey } = instantToggle.dataset;
        if (instantKey) {
            protectionState = {
                ...protectionState,
                [instantKey]: !Boolean(protectionState[instantKey])
            };
            setProtectionFeedback('', 'neutral');
            renderProtectionSettings();
            refreshChangeBar();
        }
        return;
    }

    const instantManage = event.target.closest('[data-instant-manage]');
    if (instantManage && protectionGrid.contains(instantManage)) {
        const { instantManage: instantKey } = instantManage.dataset;
        if (instantKey) {
            const definition = PROTECTION_INSTANT_FIELDS.find((entry) => entry.key === instantKey);
            if (definition) {
                openFeatureModal(instantKey, { instant: true });
            }
        }
        return;
    }
}

function handleProtectionChange(event) {
    if (!protectionState) return;
    const target = event.target;
    if (target && target.matches('[data-protection-action]')) {
        const selected = String(target.value || '').toLowerCase();
        const isValid = PROTECTION_ACTION_OPTIONS.some((option) => option.value === selected);
        const next = isValid ? selected : PROTECTION_DEFAULT_STATE.action;
        if (next !== protectionState.action) {
            protectionState = {
                ...protectionState,
                action: next
            };
            setProtectionFeedback('', 'neutral');
            renderProtectionSettings();
            refreshChangeBar();
        }
    }
}

function joinList(values = []) {
    return values.join('\n');
}

function joinReasons(values = []) {
    return values.map((entry) => {
        if (!entry) return '';
        const reason = entry.reason || '';
        const time = entry.time ? ` | ${entry.time}` : '';
        return `${reason}${time}`.trim();
    }).filter(Boolean).join('\n');
}

function parseList(rawValue = '') {
    if (!rawValue) return [];
    return rawValue
        .split(/\r?\n|,/)
        .map((value) => value.trim())
        .filter(Boolean);
}

function parseReasons(rawValue = '') {
    if (!rawValue) return [];
    return rawValue
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const [reason, time] = line.split('|').map((part) => part.trim()).filter(Boolean);
            return {
                reason: reason || '',
                time: time || ''
            };
        })
        .filter((entry) => entry.reason || entry.time);
}

function renderTextareaField(command, field, label, hint, placeholder = '') {
    const textareaId = `command-${command.name}-${field}`;
    let value = '';

    if (field === 'reasons') {
        value = joinReasons(command.reasons);
    } else if (Array.isArray(command[field])) {
        value = joinList(command[field]);
    }

    return `
        <div class="command-field" data-field-wrapper="${field}">
            <label for="${textareaId}">${label}</label>
            <textarea id="${textareaId}" class="command-textarea" data-field="${field}" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value)}</textarea>
            ${hint ? `<span class="command-hint">${escapeHtml(hint)}</span>` : ''}
        </div>
    `;
}

function renderChannelSelector(command) {
    const selected = new Set(command.channels || []);
    const categories = guildResources.categories || [];
    const channels = guildResources.channels || [];
    const knownChannelIds = new Set(channels.map((channel) => channel.id));

    const grouped = new Map();
    grouped.set('uncategorized', []);

    channels.forEach((channel) => {
        const key = channel.parentId || 'uncategorized';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(channel);
    });

    const categoryMarkup = categories.map((category) => {
        const children = grouped.get(category.id) || [];
        if (!children.length) return '';
        const allSelected = children.every((child) => selected.has(child.id));
        const anySelected = children.some((child) => selected.has(child.id));

        const optionMarkup = children.map((child) => `
            <label class="multi-selector__option" data-option data-name="${escapeHtml(child.name)}" data-search="${escapeHtml(child.name.toLowerCase())}" data-parent="${category.id}">
                <input type="checkbox" data-channel-id="${child.id}" data-parent-id="${category.id}" ${selected.has(child.id) ? 'checked' : ''}>
                <span>#${escapeHtml(child.name)}</span>
            </label>
        `).join('');

        return `
            <div class="multi-selector__group" data-category="${category.id}" data-category-name="${escapeHtml(category.name.toLowerCase())}">
                <div class="multi-selector__group-header">
                    <label class="multi-selector__option" style="padding:0;">
                        <input type="checkbox" data-category-checkbox data-category-id="${category.id}" ${allSelected ? 'checked' : ''} ${!allSelected && anySelected ? 'data-indeterminate="true"' : ''}>
                        <span>${escapeHtml(category.name)}</span>
                    </label>
                    <span class="command-hint">${children.length} channel${children.length === 1 ? '' : 's'}</span>
                </div>
                <div class="multi-selector__options">
                    ${optionMarkup}
                </div>
            </div>
        `;
    }).join('');

    const uncategorized = grouped.get('uncategorized') || [];
    const uncategorizedMarkup = uncategorized.length ? `
    <div class="multi-selector__group" data-category="uncategorized" data-category-name="uncategorized">
            <div class="multi-selector__group-header">
                <h4 class="multi-selector__group-title">No category</h4>
                <span class="command-hint">${uncategorized.length} channel${uncategorized.length === 1 ? '' : 's'}</span>
            </div>
            <div class="multi-selector__options">
                ${uncategorized.map((channel) => `
                    <label class="multi-selector__option" data-option data-name="${escapeHtml(channel.name)}" data-search="${escapeHtml(channel.name.toLowerCase())}" data-parent="uncategorized">
                        <input type="checkbox" data-channel-id="${channel.id}" data-parent-id="uncategorized" ${selected.has(channel.id) ? 'checked' : ''}>
                        <span>#${escapeHtml(channel.name)}</span>
                    </label>
                `).join('')}
            </div>
        </div>
    ` : '';

    const missingSelectedChannels = Array.from(selected)
        .filter((channelId) => !knownChannelIds.has(channelId));

    const missingSelectedMarkup = missingSelectedChannels.length ? `
        <div class="multi-selector__group" data-category="unavailable" data-category-name="unavailable channels">
            <div class="multi-selector__group-header">
                <h4 class="multi-selector__group-title">Unavailable channels</h4>
                <span class="command-hint">${missingSelectedChannels.length} saved channel${missingSelectedChannels.length === 1 ? '' : 's'}</span>
            </div>
            <div class="multi-selector__options">
                ${missingSelectedChannels.map((channelId) => `
                    <label class="multi-selector__option" data-option data-name="Unknown channel" data-search="unknown channel ${escapeHtml(channelId)}" data-parent="unavailable">
                        <input type="checkbox" data-channel-id="${escapeHtml(channelId)}" data-parent-id="unavailable" checked>
                        <span>#Unknown channel (${escapeHtml(channelId)})</span>
                    </label>
                `).join('')}
            </div>
        </div>
    ` : '';

    const groupsCombined = [categoryMarkup, uncategorizedMarkup, missingSelectedMarkup].filter(Boolean).join('');

    const emptyHint = !groupsCombined
        ? '<div class="command-hint">No channels were fetched for this guild. Ensure the bot is online and has permissions.</div>'
        : groupsCombined;

    return `
        <div class="command-field" data-field-wrapper="channels">
            <label>Allowed channels</label>
            <div class="multi-selector command-editor-selector" data-selector="channels" data-command="${command.name}">
                <button type="button" class="command-editor-selector__trigger" data-command-selector-trigger aria-expanded="false">
                    <span data-command-selector-summary>${selected.size ? `${selected.size} channel${selected.size === 1 ? '' : 's'} selected` : 'All channels'}</span>
                    <span aria-hidden="true">⌄</span>
                </button>
                <div class="multi-selector__list" data-selector-list aria-hidden="true">
                    <div class="multi-selector__header">
                    <input type="text" class="multi-selector__search" data-selector-search placeholder="Search channels">
                    <button type="button" class="multi-selector__clear" data-selector-clear>Clear</button>
                    </div>
                    ${emptyHint}
                </div>
            </div>
            <span class="command-hint">Choose categories or channels. Categories apply all nested channels; only channel IDs are saved.</span>
        </div>
    `;
}

function renderRoleSelector(command) {
    const selected = new Set(command.roles || []);
    const roles = guildResources.roles || [];
    const knownRoleIds = new Set(roles.map((role) => role.id));

    const options = roles.map((role) => {
        const color = role.color ? `#${role.color.toString(16).padStart(6, '0')}` : '#99a1ba';
        return `
            <label class="multi-selector__option" data-option data-name="${escapeHtml(role.name)}" data-search="${escapeHtml(role.name.toLowerCase())}">
                <input type="checkbox" data-role-id="${role.id}" ${selected.has(role.id) ? 'checked' : ''}>
                <span class="role-swatch" style="color:${color}">${escapeHtml(role.name)}</span>
            </label>
        `;
    }).join('');

    const missingSelectedRoles = Array.from(selected)
        .filter((roleId) => !knownRoleIds.has(roleId));

    const missingOptions = missingSelectedRoles.map((roleId) => `
        <label class="multi-selector__option" data-option data-name="Unknown role" data-search="unknown role ${escapeHtml(roleId)}">
            <input type="checkbox" data-role-id="${escapeHtml(roleId)}" checked>
            <span class="role-swatch" style="color:#99a1ba">Unknown role (${escapeHtml(roleId)})</span>
        </label>
    `).join('');

    const allOptions = `${options}${missingOptions}`;
    const listMarkup = allOptions
        ? `<div class="multi-selector__options" data-selector-options>${allOptions}</div>`
        : '<div class="command-hint">No roles found or the bot lacks permission to view roles.</div>';

    return `
        <div class="command-field" data-field-wrapper="roles">
            <label>Allowed roles</label>
            <div class="multi-selector command-editor-selector" data-selector="roles" data-command="${command.name}">
                <button type="button" class="command-editor-selector__trigger" data-command-selector-trigger aria-expanded="false">
                    <span data-command-selector-summary>${selected.size ? `${selected.size} role${selected.size === 1 ? '' : 's'} selected` : 'All roles'}</span>
                    <span aria-hidden="true">⌄</span>
                </button>
                <div class="multi-selector__list" data-selector-list aria-hidden="true">
                    <div class="multi-selector__header">
                    <input type="text" class="multi-selector__search" data-selector-search placeholder="Search roles">
                    <button type="button" class="multi-selector__clear" data-selector-clear>Clear</button>
                    </div>
                    ${listMarkup}
                </div>
            </div>
            <span class="command-hint">Roles inherit their Discord colour for quick identification.</span>
        </div>
    `;
}

function renderAliasManager(command) {
    const aliases = Array.isArray(command.aliases) ? command.aliases : [];
    const chips = aliases.map((alias) => `
        <span class="alias-chip" data-alias-chip data-value="${escapeHtml(alias)}">
            ${escapeHtml(alias)}
            <button type="button" data-action="remove-alias" aria-label="Remove ${escapeHtml(alias)}">×</button>
        </span>
    `).join('');

    return `
        <div class="command-field" data-field-wrapper="aliases">
            <label>Aliases</label>
            <div class="alias-manager" data-alias-container data-command="${command.name}">
                <div class="alias-chips" data-alias-list>${chips}</div>
                <input type="text" class="alias-input" data-alias-input placeholder="Type alias and press space or enter">
                <div class="alias-feedback" data-alias-feedback>Max ${ALIAS_LIMIT} aliases. Each must be ${ALIAS_MIN_LENGTH}-${ALIAS_MAX_LENGTH} characters.</div>
            </div>
            <span class="command-hint">Aliases let members trigger the command with alternative keywords.</span>
        </div>
    `;
}

function renderCommandEditorFields(command) {
    const supports = command.supports || {};
    const fields = [];

    if (supports.channels) {
        fields.push(renderChannelSelector(command));
    }

    if (supports.roles) {
        fields.push(renderRoleSelector(command));
    }

    if (supports.users) {
        fields.push(renderTextareaField(
            command,
            'users',
            'Allowed members',
            'User IDs with explicit permission. Leave empty to use role/channel checks only.',
            '135790246813579024'
        ));
    }

    if (supports.aliases) {
        fields.push(renderAliasManager(command));
    }

    if (supports.reasons) {
        fields.push(renderTextareaField(
            command,
            'reasons',
            'Preset reasons',
            'One per line, format: Reason | Duration (duration optional).',
            'Spam | 10m'
        ));
    }

    return fields.length
        ? `<div class="command-grid ${fields.length > 1 ? 'two-columns' : ''}">${fields.join('')}</div>`
        : '<div class="command-hint">This command has no editable restrictions.</div>';
}

function renderCommandCard(command) {
    const channelCount = Array.isArray(command.channels) ? command.channels.length : 0;
    const roleCount = Array.isArray(command.roles) ? command.roles.length : 0;
    const aliasCount = Array.isArray(command.aliases) ? command.aliases.length : 0;
    const supports = command.supports || {};
    const details = [];
    if (supports.channels) details.push(`<span class="command-card__detail"># ${channelCount ? `${channelCount} channel${channelCount === 1 ? '' : 's'}` : 'All channels'}</span>`);
    if (supports.roles) details.push(`<span class="command-card__detail">◈ ${roleCount ? `${roleCount} role${roleCount === 1 ? '' : 's'}` : 'All roles'}</span>`);
    if (supports.aliases && aliasCount) details.push(`<span class="command-card__detail">${aliasCount} alias${aliasCount === 1 ? '' : 'es'}</span>`);

    return `
    <article class="command-card" data-command="${command.name}" data-category="${escapeHtml(command.category || 'utility')}" data-enabled="${command.toggle}">
            <div class="command-card__header">
                <div class="command-card__identity">
                    
                    <div class="command-card__title">
                        <div><h3>${escapeHtml(command.label)}</h3><span class="command-status">${command.toggle ? 'Enabled' : 'Disabled'}</span></div>
                        <div class="command-card__details">${details.join('')}</div>
                    </div>
                </div>
                <div class="command-card__actions">
                    <button type="button" class="command-card__toggle ${command.toggle ? 'is-on' : ''}" data-action="toggle" role="switch" aria-checked="${command.toggle ? 'true' : 'false'}" aria-label="${command.toggle ? 'Disable' : 'Enable'} ${escapeHtml(command.label)}"><span></span></button>
                    <button type="button" class="command-button command-button--edit" data-action="edit">Edit command</button>
                </div>
            </div>
        </article>
    `;
}

function closeCommandEditor() {
    if (!commandEditorModal) return;
    commandEditorModal.remove();
    commandEditorModal = null;
}

function openCommandEditor(commandName) {
    const command = commandState.get(commandName);
    if (!command) return;
    closeCommandEditor();

    commandEditorModal = document.createElement('div');
    commandEditorModal.className = 'command-editor-backdrop';
    commandEditorModal.innerHTML = `
        <section class="command-editor-modal" role="dialog" aria-modal="true" aria-labelledby="command-editor-title" data-command-editor data-command="${escapeHtml(command.name)}">
            <header class="command-editor-modal__header">
                <div>
                    <span class="command-editor-modal__eyebrow">COMMAND CONFIGURATION</span>
                    <h2 id="command-editor-title">${escapeHtml(command.label)}</h2>
                    <p>Set who can use this command and its optional shortcuts.</p>
                </div>
                <button type="button" class="command-editor-modal__close" data-action="close-editor" aria-label="Close editor">×</button>
            </header>
            <div class="command-editor-modal__body">
                ${renderCommandEditorFields(command)}
                <span class="command-feedback" data-feedback></span>
            </div>
            <footer class="command-editor-modal__footer">
                <button type="button" class="command-button" data-action="cancel">Discard changes</button>
                <button type="button" class="command-button primary" data-action="save">Save command</button>
            </footer>
        </section>`;
    document.body.appendChild(commandEditorModal);
    postRenderCommandEditor(commandEditorModal, command);
    commandEditorModal.addEventListener('click', (event) => {
        if (event.target === commandEditorModal) {
            closeCommandEditor();
            return;
        }
        handleUtilityCommandsClick(event);
    });
    commandEditorModal.addEventListener('change', handleSelectorChange);
    commandEditorModal.addEventListener('input', handleSelectorSearch);
    commandEditorModal.addEventListener('focusin', handleSelectorFocusIn);
    commandEditorModal.addEventListener('focusout', handleSelectorFocusOut);
    commandEditorModal.addEventListener('keydown', handleSelectorKeydown);
    commandEditorModal.addEventListener('keydown', handleAliasKeydown);
    commandEditorModal.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !event.target.closest('[data-selector]')) {
            closeCommandEditor();
        }
    });
    commandEditorModal.addEventListener('blur', handleAliasBlur, true);
    commandEditorModal.querySelector('.command-editor-modal__close')?.focus();
}

function postRenderCommandEditor(scope, command) {
    scope.querySelectorAll('[data-category-checkbox]').forEach((checkbox) => {
        checkbox.indeterminate = checkbox.hasAttribute('data-indeterminate');
        checkbox.removeAttribute('data-indeterminate');
    });
    const channelSelector = scope.querySelector('[data-selector="channels"]');
    if (channelSelector) updateCategoryCheckboxes(channelSelector);
    scope.querySelectorAll('[data-selector]').forEach(updateCommandSelectorSummary);
    resetCommandForm(scope, command);
}

function setCommandCard(command) {
    const container = getCommandContainer(command?.category);
    if (!container) return;

    removeCardFromOtherContainers(command.name, container);

    commandState.set(command.name, command);

    const emptyState = container.querySelector('.empty-state');
    if (emptyState) {
        emptyState.remove();
    }

    const existing = container.querySelector(`.command-card[data-command="${command.name}"]`);
    const markup = renderCommandCard(command);
    if (existing) {
        existing.outerHTML = markup;
    } else {
        container.insertAdjacentHTML('beforeend', markup);
    }
    postRenderCommandCard(command.name, container);
}

function renderUtilityCommands(commands = []) {
    const containers = getAllCommandContainers();
    if (!containers.length) return;

    commandState.clear();
    containers.forEach((container) => {
        container.innerHTML = '';
    });

    if (!commands.length) {
        containers.forEach((container) => {
            const category = container.dataset.commandCategory || 'utility';
            const message = EMPTY_STATE_MESSAGES[category] || 'No commands found in this category.';
            container.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        });
        return;
    }

    commands.forEach((command) => {
        commandState.set(command.name, command);
        setCommandCard(command);
    });

    containers.forEach((container) => {
        if (!container.querySelector('.command-card')) {
            const category = container.dataset.commandCategory || 'utility';
            const message = EMPTY_STATE_MESSAGES[category] || 'No commands found in this category.';
            container.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        }
    });
}

function postRenderCommandCard(commandName, container) {
    const scope = container || document;
    const card = scope.querySelector(`.command-card[data-command="${commandName}"]`);
    if (!card) return;

    card.querySelectorAll('[data-category-checkbox]').forEach((checkbox) => {
        if (checkbox.hasAttribute('data-indeterminate')) {
            checkbox.indeterminate = true;
            checkbox.removeAttribute('data-indeterminate');
        } else {
            checkbox.indeterminate = false;
        }
    });

    const selector = card.querySelector('[data-selector="channels"]');
    if (selector) {
        updateCategoryCheckboxes(selector);
    }
}

function cleanHexColorInput(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    const prefixed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (/^#[0-9a-fA-F]{6}$/.test(prefixed)) {
        return prefixed.toUpperCase();
    }
    return null;
}

function clampNumber(value, min, max, fallback) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    const clamped = Math.min(Math.max(num, min), max);
    return Number.isFinite(clamped) ? clamped : fallback;
}

function normalizeHexColor(value, fallback = LOGGING_COLOR_FALLBACK) {
    const cleaned = cleanHexColorInput(typeof value === 'string' ? value : String(value ?? ''));
    if (cleaned) return cleaned;
    const cleanedFallback = cleanHexColorInput(fallback);
    return cleanedFallback || LOGGING_COLOR_FALLBACK;
}

function renderLogChannelOptions(selectedId = '') {
    const channels = Array.isArray(guildResources.channels) ? guildResources.channels : [];
    const selected = selectedId || '';
    const options = [];

    options.push(`<option value="" ${selected ? '' : 'selected'}>No channel selected</option>`);

    const sortedChannels = [...channels].sort((a, b) => a.name.localeCompare(b.name));
    sortedChannels.forEach((channel) => {
        options.push(`
            <option value="${escapeHtml(channel.id)}" ${channel.id === selected ? 'selected' : ''}>#${escapeHtml(channel.name)}</option>
        `);
    });

    if (selected && !sortedChannels.some((channel) => channel.id === selected)) {
        options.push(`<option value="${escapeHtml(selected)}" selected>Unknown channel (${escapeHtml(selected)})</option>`);
    }

    return options.join('');
}

function hydrateWelcomeState(raw = {}) {
    const base = JSON.parse(JSON.stringify(WELCOME_DEFAULT_STATE));

    base.toggle = Boolean(raw.toggle);
    base.mode = raw.mode === 'embed' ? 'embed' : 'image';
    if (typeof raw.channel === 'string' && raw.channel.trim().length) {
        base.channel = raw.channel.trim();
    } else {
        base.channel = null;
    }

    const message = raw.msg ?? raw.message ?? '';
    base.msg = typeof message === 'string' ? message : '';
    const rawEmbed = raw.embed && typeof raw.embed === 'object' ? raw.embed : {};
    base.embed = {
        content: typeof rawEmbed.content === 'string' ? rawEmbed.content.slice(0, 2000) : '',
        title: typeof rawEmbed.title === 'string' ? rawEmbed.title.slice(0, 256) : '',
        description: typeof rawEmbed.description === 'string' ? rawEmbed.description.slice(0, 4096) : '',
        color: normalizeHexColor(rawEmbed.color, base.embed.color),
        authorName: typeof rawEmbed.authorName === 'string' ? rawEmbed.authorName.slice(0, 256) : '',
        authorIcon: typeof rawEmbed.authorIcon === 'string' ? rawEmbed.authorIcon.slice(0, 2048) : '',
        thumbnail: typeof rawEmbed.thumbnail === 'string' ? rawEmbed.thumbnail.slice(0, 2048) : '',
        image: typeof rawEmbed.image === 'string' ? rawEmbed.image.slice(0, 2048) : '',
        footerText: typeof rawEmbed.footerText === 'string' ? rawEmbed.footerText.slice(0, 2048) : '',
        footerIcon: typeof rawEmbed.footerIcon === 'string' ? rawEmbed.footerIcon.slice(0, 2048) : '',
        fields: Array.isArray(rawEmbed.fields) ? rawEmbed.fields.slice(0, 25).map((field) => ({
            name: typeof field?.name === 'string' ? field.name.slice(0, 256) : '',
            value: typeof field?.value === 'string' ? field.value.slice(0, 1024) : '',
            inline: Boolean(field?.inline)
        })) : []
    };

    base.text = {
        text: typeof raw.text?.text === 'string' && raw.text.text.trim().length
            ? raw.text.text.trim().slice(0, 256)
            : base.text.text,
        x: clampNumber(raw.text?.x, 0, WELCOME_CANVAS_MAX_WIDTH, base.text.x),
        y: clampNumber(raw.text?.y, 0, WELCOME_CANVAS_MAX_HEIGHT, base.text.y),
        s: clampNumber(raw.text?.s, WELCOME_FONT_MIN, WELCOME_FONT_MAX, base.text.s),
        c: normalizeHexColor(raw.text?.c, base.text.c)
    };

    base.user = {
        x: clampNumber(raw.user?.x, 0, WELCOME_CANVAS_MAX_WIDTH, base.user.x),
        y: clampNumber(raw.user?.y, 0, WELCOME_CANVAS_MAX_HEIGHT, base.user.y),
        s: clampNumber(raw.user?.s, WELCOME_FONT_MIN, WELCOME_FONT_MAX, base.user.s),
        c: normalizeHexColor(raw.user?.c, base.user.c)
    };

    base.avatar = {
        x: clampNumber(raw.avatar?.x, 0, WELCOME_CANVAS_MAX_WIDTH, base.avatar.x),
        y: clampNumber(raw.avatar?.y, 0, WELCOME_CANVAS_MAX_HEIGHT, base.avatar.y),
        sx: clampNumber(raw.avatar?.sx, WELCOME_AVATAR_MIN_SIZE, WELCOME_AVATAR_MAX_SIZE, base.avatar.sx),
        sy: clampNumber(raw.avatar?.sy, WELCOME_AVATAR_MIN_SIZE, WELCOME_AVATAR_MAX_SIZE, base.avatar.sy)
    };

    const backgroundSource = raw.back || raw.background || {};
    const backgroundUrl = typeof backgroundSource.url === 'string' && backgroundSource.url.trim().length
        ? backgroundSource.url.trim()
        : null;

    base.back = {
        url: backgroundUrl,
        w: clampNumber(backgroundSource.w, 1, WELCOME_CANVAS_MAX_WIDTH, base.back.w),
        h: clampNumber(backgroundSource.h, 1, WELCOME_CANVAS_MAX_HEIGHT, base.back.h)
    };

    return base;
}

function cloneWelcomeState(raw = {}) {
    return hydrateWelcomeState(raw);
}

function serializeWelcomeState(state) {
    return JSON.stringify(hydrateWelcomeState(state));
}

function renderLogCard(module) {
    const color = normalizeHexColor(module.color, LOGGING_COLOR_FALLBACK);
    const description = module.description ? `<p class="log-card__hint">${escapeHtml(module.description)}</p>` : '';

    return `
        <article class="log-card" data-log="${escapeHtml(module.name)}" data-enabled="${module.toggle}" style="--log-color:${escapeHtml(color)};">
            <div class="log-card__header">
                <div class="log-card__intro">
                    <h3>${escapeHtml(module.label)}</h3>
                    ${description}
                </div>
                <div class="log-card__controls">
                    <span class="log-status">${module.toggle ? 'Enabled' : 'Disabled'}</span>
                    <button type="button" class="command-button ${module.toggle ? '' : 'primary'}" data-log-action="toggle">${module.toggle ? 'Disable' : 'Enable'}</button>
                </div>
            </div>
            <div class="log-card__body">
                <div class="log-field">
                    <label>Logging channel</label>
                    <div class="log-select">
                        <select data-log-channel>
                            ${renderLogChannelOptions(module.channel)}
                        </select>
                    </div>
                    <span class="command-hint">Choose where events will be delivered.</span>
                </div>
                <div class="log-field">
                    <label>Accent colour</label>
                    <div class="log-color-picker">
                        <input type="color" value="${escapeHtml(color)}" data-color-input aria-label="Pick colour for ${escapeHtml(module.label)} logging">
                        <input type="text" value="${escapeHtml(color)}" data-color-value aria-label="Hex colour value for ${escapeHtml(module.label)}">
                    </div>
                    <span class="command-hint">Used for embeds and the coloured indicator.</span>
                </div>
            </div>
            <div class="log-card__footer">
                <span class="log-feedback" data-feedback></span>
            </div>
        </article>
    `;
}

function cloneLogModule(module = {}) {
    return {
        name: module.name,
        label: module.label,
        toggle: Boolean(module.toggle),
        channel: module.channel ?? null,
        color: normalizeHexColor(module.color, LOGGING_COLOR_FALLBACK),
        description: module.description || '',
        category: module.category || 'other'
    };
}

const LOG_CATEGORIES = [
    { key: 'moderation', label: 'Moderation', icon: '⚔️', description: 'Bans, kicks, mutes, timeouts and prison actions' },
    { key: 'members',    label: 'Members',    icon: '👥', description: 'Joins, leaves, role changes and nickname updates' },
    { key: 'voice',      label: 'Voice',      icon: '🔊', description: 'Voice channel activity and moderator moves' },
    { key: 'messages',   label: 'Messages',   icon: '💬', description: 'Deleted, edited and pinned message events' },
    { key: 'channels',   label: 'Channels',   icon: '📁', description: 'Channel create, delete and update events' },
    { key: 'roles',      label: 'Roles',      icon: '🏷️', description: 'Role creation, deletion and updates' },
    { key: 'server',     label: 'Server',     icon: '⚙️', description: 'Webhooks, integrations, emojis, stickers, automod and shield' },
    { key: 'other',      label: 'Other',      icon: '📋', description: 'Uncategorised logging modules' },
];

function getLogCategoryState(categoryKey) {
    try {
        const stored = sessionStorage.getItem('logCat_' + categoryKey);
        if (stored === 'collapsed') return 'collapsed';
    } catch (_) { /* ignore */ }
    return 'expanded';
}

function setLogCategoryState(categoryKey, state) {
    try { sessionStorage.setItem('logCat_' + categoryKey, state); } catch (_) { /* ignore */ }
}

function renderLoggingState() {
    if (!logSettingsContainer) return;
    if (!loggingState.size) {
        logSettingsContainer.innerHTML = '<div class="empty-state">No logging modules available for this guild.</div>';
        return;
    }

    // Group modules by category
    const grouped = {};
    loggingOrder
        .filter((name) => loggingState.has(name))
        .forEach((name) => {
            const mod = loggingState.get(name);
            const cat = mod.category || 'other';
            if (!grouped[cat]) grouped[cat] = [];
            grouped[cat].push(mod);
        });

    const html = LOG_CATEGORIES
        .filter((cat) => grouped[cat.key] && grouped[cat.key].length > 0)
        .map((cat) => {
            const modules = grouped[cat.key];
            const enabledCount = modules.filter((m) => m.toggle).length;
            const totalCount = modules.length;
            const isCollapsed = getLogCategoryState(cat.key) === 'collapsed';
            const cards = modules.map((m) => renderLogCard(m)).join('');

            return `
<section class="log-category ${isCollapsed ? 'log-category--collapsed' : ''}" data-category="${escapeHtml(cat.key)}">
  <div class="log-category__header" data-category-toggle="${escapeHtml(cat.key)}" role="button" tabindex="0" aria-expanded="${isCollapsed ? 'false' : 'true'}">
    <span class="log-category__icon">${cat.icon}</span>
    <div class="log-category__meta">
      <span class="log-category__name">${escapeHtml(cat.label)}</span>
      <span class="log-category__desc">${escapeHtml(cat.description)}</span>
    </div>
    <span class="log-category__badge" data-category-badge="${escapeHtml(cat.key)}">${enabledCount}/${totalCount} enabled</span>
    <span class="log-category__chevron">▾</span>
  </div>
  <div class="log-category__body">
    ${cards}
  </div>
</section>`;
        })
        .join('');

    logSettingsContainer.innerHTML = html;
    loggingOrder.forEach((name) => postRenderLogCard(name));
}

function refreshCategoryBadge(categoryKey) {
    if (!logSettingsContainer) return;
    const badge = logSettingsContainer.querySelector(`[data-category-badge="${categoryKey}"]`);
    if (!badge) return;
    const modules = loggingOrder
        .filter((n) => loggingState.has(n) && (loggingState.get(n).category || 'other') === categoryKey);
    const enabled = modules.filter((n) => loggingState.get(n).toggle).length;
    badge.textContent = `${enabled}/${modules.length} enabled`;
}

function renderLoggingModules(modules = []) {
    if (!logSettingsContainer) return;

    loggingState.clear();
    loggingBaseline.clear();
    loggingDirty.clear();
    loggingOrder.length = 0;

    modules.forEach((module) => {
        const clone = cloneLogModule(module);
        loggingState.set(clone.name, clone);
        loggingBaseline.set(clone.name, cloneLogModule(clone));
        loggingOrder.push(clone.name);
    });

    renderLoggingState();
    refreshChangeBar();
}

function updateLogCard(moduleName) {
    if (!logSettingsContainer) return;
    const module = loggingState.get(moduleName);
    if (!module) return;

    const markup = renderLogCard(module);
    const existing = logSettingsContainer.querySelector(`.log-card[data-log="${moduleName}"]`);

    if (existing) {
        existing.outerHTML = markup;
    } else {
        const categoryKey = module.category || 'other';
        const catBody = logSettingsContainer.querySelector(`.log-category[data-category="${categoryKey}"] .log-category__body`);
        if (catBody) {
            catBody.insertAdjacentHTML('beforeend', markup);
        } else {
            logSettingsContainer.insertAdjacentHTML('beforeend', markup);
        }
    }

    postRenderLogCard(moduleName);
    refreshCategoryBadge(module.category || 'other');
}

function updateLogCardColor(card, color) {
    if (!card) return;
    const normalized = normalizeHexColor(color, LOGGING_COLOR_FALLBACK);
    card.style.setProperty('--log-color', normalized);
    const colorInput = card.querySelector('[data-color-input]');
    if (colorInput && colorInput.value.toUpperCase() !== normalized) {
        colorInput.value = normalized;
    }
    const colorValue = card.querySelector('[data-color-value]');
    if (colorValue && colorValue.value.toUpperCase() !== normalized) {
        colorValue.value = normalized;
    }
}

function postRenderLogCard(moduleName) {
    if (!logSettingsContainer) return;
    const card = logSettingsContainer.querySelector(`.log-card[data-log="${moduleName}"]`);
    if (!card) return;
    const module = loggingState.get(moduleName);
    const color = module ? module.color : LOGGING_COLOR_FALLBACK;
    updateLogCardColor(card, color);

    const channelSelect = card.querySelector('[data-log-channel]');
    if (channelSelect) {
        enhanceSelectAsCombo(channelSelect, {
            kind: 'channel',
            placeholder: 'No channel selected',
            searchPlaceholder: 'Search channels...'
        });
    }
}

function setLogFeedback(card, message, tone = 'neutral') {
    const feedback = card?.querySelector('[data-feedback]');
    if (!feedback) return;
    feedback.textContent = message || '';
    if (tone === 'error') {
        feedback.style.color = '#ff6384';
    } else if (tone === 'success') {
        feedback.style.color = 'var(--success)';
    } else {
        feedback.style.color = 'var(--text-secondary)';
    }
}

function markLoggingDirty(moduleName) {
    const current = loggingState.get(moduleName);
    const baseline = loggingBaseline.get(moduleName);
    if (!current) return;

    const currentColor = normalizeHexColor(current.color, LOGGING_COLOR_FALLBACK);
    const baselineColor = baseline ? normalizeHexColor(baseline.color, LOGGING_COLOR_FALLBACK) : LOGGING_COLOR_FALLBACK;

    const dirty = !baseline
        || current.toggle !== baseline.toggle
        || (current.channel || '') !== (baseline?.channel || '')
        || currentColor !== baselineColor;

    if (dirty) {
        loggingDirty.add(moduleName);
    } else {
        loggingDirty.delete(moduleName);
    }

    const card = logSettingsContainer?.querySelector(`.log-card[data-log="${moduleName}"]`);
    if (card) {
        if (dirty) {
            setLogFeedback(card, 'Pending changes. Save when ready.', 'neutral');
        } else {
            setLogFeedback(card, '');
        }
    }

    refreshChangeBar();
}

function handleLoggingClick(event) {
    if (!logSettingsContainer) return;

    // Category toggle
    const toggleHeader = event.target.closest('[data-category-toggle]');
    if (toggleHeader && logSettingsContainer.contains(toggleHeader)) {
        const categoryKey = toggleHeader.dataset.categoryToggle;
        const section = logSettingsContainer.querySelector(`.log-category[data-category="${categoryKey}"]`);
        if (section) {
            const isCollapsed = section.classList.toggle('log-category--collapsed');
            toggleHeader.setAttribute('aria-expanded', isCollapsed ? 'false' : 'true');
            setLogCategoryState(categoryKey, isCollapsed ? 'collapsed' : 'expanded');
        }
        return;
    }

    const button = event.target.closest('[data-log-action]');
    if (!button || !logSettingsContainer.contains(button)) return;

    const card = button.closest('.log-card');
    if (!card) return;
    const moduleName = card.dataset.log;

    if (button.dataset.logAction === 'toggle') {
        handleLogToggle(moduleName);
    }
}

function handleLogToggle(moduleName) {
    const module = loggingState.get(moduleName);
    if (!module) return;
    module.toggle = !module.toggle;
    updateLogCard(moduleName);
    markLoggingDirty(moduleName);
    refreshCategoryBadge(module.category || 'other');
}

function handleLogChange(event) {
    if (!logSettingsContainer) return;
    const target = event.target;
    if (!logSettingsContainer.contains(target)) return;

    if (target.matches('[data-color-input]')) {
        const card = target.closest('.log-card');
        if (!card) return;
        const moduleName = card.dataset.log;
        const cleaned = cleanHexColorInput(target.value);
        if (cleaned) {
            updateLogCardColor(card, cleaned);
            const module = loggingState.get(moduleName);
            if (module) {
                module.color = cleaned;
                markLoggingDirty(moduleName);
            }
        }
        setLogFeedback(card, '');
    }

    if (target.matches('[data-log-channel]')) {
        const card = target.closest('.log-card');
        if (!card) return;
        const moduleName = card.dataset.log;
        const module = loggingState.get(moduleName);
        if (module) {
            module.channel = target.value || null;
            markLoggingDirty(moduleName);
        }
        setLogFeedback(card, '');
    }
}

function handleLogInput(event) {
    if (!logSettingsContainer) return;
    const input = event.target;
    if (!logSettingsContainer.contains(input)) return;

    if (input.matches('[data-color-value]')) {
        let sanitized = input.value.replace(/[^0-9a-fA-F#]/g, '').toUpperCase();
        if (sanitized.includes('#')) {
            sanitized = `#${sanitized.replace(/#/g, '').slice(0, 6)}`;
        } else if (sanitized.length) {
            sanitized = `#${sanitized.slice(0, 6)}`;
        }
        if (sanitized !== input.value) {
            input.value = sanitized;
        }
        const card = input.closest('.log-card');
        if (!card) return;
        const moduleName = card.dataset.log;
        const cleaned = cleanHexColorInput(input.value);
        if (cleaned) {
            updateLogCardColor(card, cleaned);
            const module = loggingState.get(moduleName);
            if (module) {
                module.color = cleaned;
                markLoggingDirty(moduleName);
            }
        }
    }
}

function handleLogBlur(event) {
    if (!logSettingsContainer) return;
    const target = event.target;
    if (!logSettingsContainer.contains(target)) return;

    if (target.matches('[data-color-value]')) {
        const card = target.closest('.log-card');
        if (!card) return;
        const moduleName = card.dataset.log;
        const module = loggingState.get(moduleName);
        const cleaned = cleanHexColorInput(target.value);
        if (cleaned) {
            updateLogCardColor(card, cleaned);
            if (module) {
                module.color = cleaned;
                markLoggingDirty(moduleName);
            }
            setLogFeedback(card, '');
        } else {
            const fallback = module ? module.color : LOGGING_COLOR_FALLBACK;
            updateLogCardColor(card, fallback);
            setLogFeedback(card, 'Reverted to the last saved colour.', 'neutral');
            if (module) {
                markLoggingDirty(moduleName);
            }
        }
    }
}

function resetLoggingChanges() {
    if (!loggingBaseline.size) return;
    loggingState.clear();
    loggingBaseline.forEach((module, name) => {
        loggingState.set(name, cloneLogModule(module));
    });
    loggingDirty.clear();
    renderLoggingState();
    refreshChangeBar();
}

async function saveLoggingChanges() {
    if (!isLoggingDirty()) return;
    const modulesToUpdate = Array.from(loggingDirty);

    for (const moduleName of modulesToUpdate) {
        const module = loggingState.get(moduleName);
        if (!module) continue;

        try {
            const response = await fetchJSON(`/api/guild/${guildId}/logging/${moduleName}`, {
                method: 'PUT',
                body: JSON.stringify({
                    toggle: module.toggle,
                    channel: module.channel ?? null,
                    color: module.color
                }),
                loaderMessage: `Saving ${module.label} logging...`
            });

            if (response?.module) {
                const normalized = cloneLogModule(response.module);
                loggingState.set(moduleName, normalized);
                loggingBaseline.set(moduleName, cloneLogModule(normalized));
                loggingDirty.delete(moduleName);
                updateLogCard(moduleName);
                const card = logSettingsContainer?.querySelector(`.log-card[data-log="${moduleName}"]`);
                if (card) {
                    setLogFeedback(card, 'Logging preferences saved.', 'success');
                }
            }
        } catch (error) {
            console.error(error);
            const card = logSettingsContainer?.querySelector(`.log-card[data-log="${moduleName}"]`);
            if (card) {
                setLogFeedback(card, error.message || 'Failed to save logging preferences.', 'error');
            }
        }
    }

    refreshChangeBar();
}

function setWelcomeFeedback(message = '', tone = 'neutral') {
    if (!welcomeFeedback) return;
    welcomeFeedback.textContent = message || '';
    welcomeFeedback.classList.remove('success', 'error');
    if (tone === 'success') {
        welcomeFeedback.classList.add('success');
    } else if (tone === 'error') {
        welcomeFeedback.classList.add('error');
    }
}

function updateWelcomeToggleUI() {
    if (!welcomeState) return;
    if (welcomeStatusLabel) {
        welcomeStatusLabel.textContent = welcomeState.toggle ? 'Welcome enabled' : 'Welcome disabled';
        welcomeStatusLabel.style.background = welcomeState.toggle
            ? 'rgba(67, 209, 125, 0.15)'
            : 'rgba(255, 255, 255, 0.08)';
        welcomeStatusLabel.style.color = welcomeState.toggle
            ? 'var(--success)'
            : 'var(--text-secondary)';
    }
    if (welcomeToggleButton) {
        welcomeToggleButton.textContent = welcomeState.toggle ? 'Disable' : 'Enable';
        welcomeToggleButton.classList.toggle('primary', !welcomeState.toggle);
    }
}

function updateWelcomeUploadName() {
    if (!welcomeUploadName) return;
    if (welcomeState?.back?.url) {
        try {
            const parsed = new URL(welcomeState.back.url);
            welcomeUploadName.textContent = parsed.hostname || parsed.href;
        } catch (error) {
            welcomeUploadName.textContent = welcomeState.back.url;
        }
    } else {
        welcomeUploadName.textContent = 'No image selected';
    }
}

function replaceWelcomePreviewAliases(value = '') {
    return String(value || '')
        .replaceAll('[user]', '@New member').replaceAll('[username]', 'New member')
        .replaceAll('[inviter]', '@Inviter').replaceAll('[invitername]', 'Inviter')
        .replaceAll('[servername]', guildName?.textContent || 'Your server')
        .replaceAll('[membercount]', '1,024').replaceAll('[invitecode]', 'welcome')
        .replaceAll('[guildicon]', 'https://cdn.discordapp.com/icons/server-icon.png')
        .replaceAll('[guildbanner]', 'https://cdn.discordapp.com/banners/server-banner.png')
        .replaceAll('[useravatar]', 'https://cdn.discordapp.com/avatars/member-avatar.png');
}

function renderWelcomeEmbedEditor() {
    if (!welcomeEmbedEditor || !welcomeState) return;
    const embed = welcomeState.embed;
    const fields = embed.fields || [];
    welcomeEmbedEditor.hidden = welcomeState.mode !== 'embed';
    welcomeEmbedEditor.innerHTML = `
        <div class="welcome-embed-designer__head"><div><span class="welcome-eyebrow">RICH WELCOME BUILDER</span><h3>Discord embed message</h3><p>Every text field supports the welcome aliases shown below.</p></div><span class="welcome-embed-count">${fields.length}/25 fields</span></div>
        <div class="welcome-embed-layout"><section class="welcome-embed-controls">
            <div class="welcome-embed-section"><h4>Message content</h4><label>Optional text above the embed<textarea rows="3" data-welcome-embed-field="content">${escapeHtml(embed.content)}</textarea></label></div>
            <div class="welcome-embed-section welcome-embed-section--grid"><h4>Embed basics</h4><label class="welcome-embed-control--wide">Title<input data-welcome-embed-field="title" value="${escapeHtml(embed.title)}" placeholder="Welcome to [servername]"></label><label class="welcome-embed-control--wide">Description<textarea rows="5" data-welcome-embed-field="description" placeholder="Say hello to [user]!">${escapeHtml(embed.description)}</textarea></label><label>Accent color<input type="color" data-welcome-embed-field="color" value="${escapeHtml(embed.color)}"></label><label>Thumbnail URL<div class="welcome-url-upload"><input data-welcome-embed-field="thumbnail" value="${escapeHtml(embed.thumbnail)}" placeholder="https://..."><button type="button" data-welcome-embed-upload="thumbnail">Upload</button><input hidden type="file" accept="image/*" data-welcome-embed-upload-input="thumbnail"></div></label><label class="welcome-embed-control--wide">Image URL<div class="welcome-url-upload"><input data-welcome-embed-field="image" value="${escapeHtml(embed.image)}" placeholder="https://..."><button type="button" data-welcome-embed-upload="image">Upload</button><input hidden type="file" accept="image/*" data-welcome-embed-upload-input="image"></div></label></div>
            <div class="welcome-embed-section welcome-embed-section--grid"><h4>Author & footer</h4><label>Author name<input data-welcome-embed-field="authorName" value="${escapeHtml(embed.authorName)}"></label><label>Author icon URL<div class="welcome-url-upload"><input data-welcome-embed-field="authorIcon" value="${escapeHtml(embed.authorIcon)}" placeholder="https://..."><button type="button" data-welcome-embed-upload="authorIcon">Upload</button><input hidden type="file" accept="image/*" data-welcome-embed-upload-input="authorIcon"></div></label><label>Footer text<input data-welcome-embed-field="footerText" value="${escapeHtml(embed.footerText)}"></label><label>Footer icon URL<div class="welcome-url-upload"><input data-welcome-embed-field="footerIcon" value="${escapeHtml(embed.footerIcon)}" placeholder="https://..."><button type="button" data-welcome-embed-upload="footerIcon">Upload</button><input hidden type="file" accept="image/*" data-welcome-embed-upload-input="footerIcon"></div></label></div>
            <div class="welcome-embed-section"><div class="welcome-embed-section__heading"><h4>Embed fields</h4><button type="button" class="command-button" data-welcome-embed-action="add-field" ${fields.length >= 25 ? 'disabled' : ''}>+ Add field</button></div>${fields.length ? `<div class="welcome-embed-fields">${fields.map((field, index) => `<div class="welcome-embed-field"><label>Name<input data-welcome-embed-field="field-name" data-field-index="${index}" value="${escapeHtml(field.name)}"></label><label>Value<textarea rows="2" data-welcome-embed-field="field-value" data-field-index="${index}">${escapeHtml(field.value)}</textarea></label><label class="welcome-embed-inline"><input type="checkbox" data-welcome-embed-field="field-inline" data-field-index="${index}" ${field.inline ? 'checked' : ''}> Inline</label><button type="button" class="welcome-embed-field__remove" data-welcome-embed-action="remove-field" data-field-index="${index}" aria-label="Remove field">×</button></div>`).join('')}</div>` : '<p class="command-hint">Add fields when you need structured welcome information.</p>'}</div>
            <div class="welcome-aliases"><b>Aliases</b><span>[user]</span><span>[username]</span><span>[servername]</span><span>[membercount]</span><span>[inviter]</span><span>[invitername]</span><span>[invitecode]</span><span>[guildicon]</span><span>[guildbanner]</span><span>[useravatar]</span></div>
        </section><aside class="welcome-discord-preview"><div class="welcome-discord-preview__top"><span class="welcome-discord-preview__avatar">V</span><div><b>${escapeHtml(guildName?.textContent || 'Vice Store')}</b><small>Today at 12:00</small></div></div>${embed.content ? `<p class="welcome-discord-preview__content">${escapeHtml(replaceWelcomePreviewAliases(embed.content))}</p>` : ''}<div class="welcome-discord-embed" style="--welcome-embed-color:${escapeHtml(embed.color)}">${embed.authorName ? `<div class="welcome-discord-embed__author">${escapeHtml(replaceWelcomePreviewAliases(embed.authorName))}</div>` : ''}${embed.title ? `<h4>${escapeHtml(replaceWelcomePreviewAliases(embed.title))}</h4>` : ''}${embed.description ? `<p>${escapeHtml(replaceWelcomePreviewAliases(embed.description))}</p>` : ''}${fields.filter((field) => field.name || field.value).map((field) => `<div class="welcome-discord-preview__field ${field.inline ? 'is-inline' : ''}"><b>${escapeHtml(replaceWelcomePreviewAliases(field.name) || '\u200b')}</b><span>${escapeHtml(replaceWelcomePreviewAliases(field.value) || '\u200b')}</span></div>`).join('')}${embed.image ? `<img class="welcome-discord-embed__image" src="${escapeHtml(embed.image)}" alt="">` : ''}${embed.footerText ? `<small>${escapeHtml(replaceWelcomePreviewAliases(embed.footerText))}</small>` : ''}</div></aside></div>`;
}

function renderWelcomeModeUI() {
    if (!welcomeState) return;
    const imageMode = welcomeState.mode !== 'embed';
    welcomeImageEditor?.toggleAttribute('hidden', !imageMode);
    welcomeMessageCard?.toggleAttribute('hidden', !imageMode);
    welcomeModePicker?.querySelectorAll('[data-welcome-mode]').forEach((button) => button.classList.toggle('is-active', button.dataset.welcomeMode === welcomeState.mode));
    renderWelcomeEmbedEditor();
}

function renderWelcomeFormFields() {
    if (!welcomeState) return;
    updateWelcomeToggleUI();
    if (welcomeChannelSelect) {
        welcomeChannelSelect.innerHTML = renderLogChannelOptions(welcomeState.channel || '');
        enhanceSelectAsCombo(welcomeChannelSelect, {
            kind: 'channel',
            placeholder: 'No channel selected',
            searchPlaceholder: 'Search channels...'
        });
    }
    if (welcomeTitleInput) {
        welcomeTitleInput.value = welcomeState.text?.text ?? '';
    }
    if (welcomeTitleColorInput) {
        welcomeTitleColorInput.value = normalizeHexColor(welcomeState.text?.c, WELCOME_DEFAULT_STATE.text.c);
    }
    if (welcomeUsernameColorInput) {
        welcomeUsernameColorInput.value = normalizeHexColor(welcomeState.user?.c, WELCOME_DEFAULT_STATE.user.c);
    }
    if (welcomeMessageInput) {
        welcomeMessageInput.value = welcomeState.msg ?? '';
    }
    updateWelcomeUploadName();
    renderWelcomeModeUI();
}

function fitWelcomeDimensions(
    width = WELCOME_DEFAULT_STATE.back.w,
    height = WELCOME_DEFAULT_STATE.back.h,
    options = {}
) {
    const { enforceBounds = true } = options;
    const safeWidth = Math.max(Math.round(Number(width) || WELCOME_DEFAULT_STATE.back.w), 1);
    const safeHeight = Math.max(Math.round(Number(height) || WELCOME_DEFAULT_STATE.back.h), 1);

    if (!enforceBounds) {
        return {
            width: safeWidth,
            height: safeHeight
        };
    }

    const defaultAspect = WELCOME_DEFAULT_STATE.back.w / WELCOME_DEFAULT_STATE.back.h;
    const aspect = safeWidth > 0 && safeHeight > 0 ? safeWidth / safeHeight : defaultAspect;

    let newWidth = clampNumber(safeWidth, WELCOME_CANVAS_MIN_WIDTH, WELCOME_CANVAS_MAX_WIDTH, WELCOME_DEFAULT_STATE.back.w);
    let newHeight = Math.round(newWidth / aspect);

    if (newHeight > WELCOME_CANVAS_MAX_HEIGHT) {
        newHeight = WELCOME_CANVAS_MAX_HEIGHT;
        newWidth = Math.round(newHeight * aspect);
    }

    if (newHeight < WELCOME_CANVAS_MIN_HEIGHT) {
        newHeight = WELCOME_CANVAS_MIN_HEIGHT;
        newWidth = Math.round(newHeight * aspect);
    }

    if (newWidth < WELCOME_CANVAS_MIN_WIDTH) {
        newWidth = WELCOME_CANVAS_MIN_WIDTH;
        newHeight = Math.round(newWidth / aspect);
    }

    const finalWidth = clampNumber(Math.round(newWidth), WELCOME_CANVAS_MIN_WIDTH, WELCOME_CANVAS_MAX_WIDTH, WELCOME_DEFAULT_STATE.back.w);
    const finalHeight = clampNumber(Math.round(newHeight), WELCOME_CANVAS_MIN_HEIGHT, WELCOME_CANVAS_MAX_HEIGHT, WELCOME_DEFAULT_STATE.back.h);

    return { width: finalWidth, height: finalHeight };
}

function initializeWelcomeCanvas() {
    if (!welcomeCanvasElement || !window.fabric) return;
    if (welcomeCanvas) {
        welcomeCanvas.dispose();
    }
    welcomeCanvas = new fabric.Canvas(welcomeCanvasElement, {
        selection: true,
        preserveObjectStacking: true
    });
    fabric.Object.prototype.transparentCorners = false;
    fabric.Object.prototype.cornerColor = '#4C8BFD';
    fabric.Object.prototype.cornerStyle = 'circle';
    fabric.Object.prototype.cornerSize = 10;

    welcomeCanvas.on('object:moving', handleWelcomeObjectMoving);
    welcomeCanvas.on('object:modified', handleWelcomeObjectModified);
    welcomeCanvas.on('object:scaling', handleWelcomeObjectScaling);
}

function setWelcomeCanvasDimensions(width, height, options = {}) {
    if (!welcomeCanvas || !welcomeCanvasElement) return;
    const { enforceBounds = true } = options;
    const { width: targetWidth, height: targetHeight } = fitWelcomeDimensions(width, height, { enforceBounds });
    welcomeCanvas.setWidth(targetWidth);
    welcomeCanvas.setHeight(targetHeight);
    welcomeCanvasElement.width = targetWidth;
    welcomeCanvasElement.height = targetHeight;
    welcomeCanvasElement.style.width = `${targetWidth}px`;
    welcomeCanvasElement.style.height = `${targetHeight}px`;
}

function renderWelcomeCanvas() {
    if (!welcomeCanvasElement) return;
    if (!window.fabric) {
        setWelcomeFeedback('Canvas preview unavailable (missing Fabric.js).', 'error');
        return;
    }
    if (!welcomeState) {
        welcomeState = cloneWelcomeState(WELCOME_DEFAULT_STATE);
    }
    if (!welcomeCanvas) {
        initializeWelcomeCanvas();
    }
    if (!welcomeCanvas) return;

    welcomeCanvas.off('object:moving', handleWelcomeObjectMoving);
    welcomeCanvas.off('object:modified', handleWelcomeObjectModified);
    welcomeCanvas.off('object:scaling', handleWelcomeObjectScaling);
    welcomeCanvas.clear();

    const hasCustomBackground = Boolean(welcomeState.back?.url);
    setWelcomeCanvasDimensions(welcomeState.back?.w, welcomeState.back?.h, { enforceBounds: !hasCustomBackground });

    welcomeCanvas.setBackgroundColor('#0b111c', welcomeCanvas.renderAll.bind(welcomeCanvas));
    welcomeCanvas.setBackgroundImage(null);

    if (welcomeState.back?.url) {
        fabric.Image.fromURL(welcomeState.back.url, (img) => {
            const scaleX = welcomeCanvas.getWidth() / img.width;
            const scaleY = welcomeCanvas.getHeight() / img.height;
            img.set({ selectable: false, evented: false });
            welcomeCanvas.setBackgroundImage(img, welcomeCanvas.renderAll.bind(welcomeCanvas), {
                scaleX,
                scaleY
            });
        }, { crossOrigin: 'anonymous' });
    }

    const avatarWidth = welcomeState.avatar?.sx ?? WELCOME_DEFAULT_STATE.avatar.sx;
    const avatarHeight = welcomeState.avatar?.sy ?? WELCOME_DEFAULT_STATE.avatar.sy;
    const avatarRadius = Math.max(avatarWidth, avatarHeight) / 2;

    const avatar = new fabric.Circle({
        radius: avatarRadius,
        left: welcomeState.avatar?.x ?? WELCOME_DEFAULT_STATE.avatar.x,
        top: welcomeState.avatar?.y ?? WELCOME_DEFAULT_STATE.avatar.y,
        fill: 'rgba(76, 139, 253, 0.35)',
        stroke: '#4C8BFD',
        strokeWidth: 4,
        originX: 'left',
        originY: 'top',
        data: { key: 'avatar' }
    });

    avatar.lockRotation = true;
    avatar.lockScalingFlip = true;
    avatar.lockUniScaling = true;
    avatar.hasRotatingPoint = false;

    const username = new fabric.Textbox('@username', {
        left: welcomeState.user?.x ?? WELCOME_DEFAULT_STATE.user.x,
        top: welcomeState.user?.y ?? WELCOME_DEFAULT_STATE.user.y,
        fill: welcomeState.user?.c ?? WELCOME_DEFAULT_STATE.user.c,
        fontSize: welcomeState.user?.s ?? WELCOME_DEFAULT_STATE.user.s,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 600,
        editable: false,
        data: { key: 'user' }
    });
    username.originX = 'left';
    username.originY = 'top';
    username.lockScalingFlip = true;
    username.lockScalingX = username.lockScalingY = false;
    username.lockUniScaling = true;

    const heading = new fabric.Textbox(welcomeState.text?.text ?? WELCOME_DEFAULT_STATE.text.text, {
        left: welcomeState.text?.x ?? WELCOME_DEFAULT_STATE.text.x,
        top: welcomeState.text?.y ?? WELCOME_DEFAULT_STATE.text.y,
        fill: welcomeState.text?.c ?? WELCOME_DEFAULT_STATE.text.c,
        fontSize: welcomeState.text?.s ?? WELCOME_DEFAULT_STATE.text.s,
        fontFamily: 'Inter, sans-serif',
        fontWeight: 700,
        editable: false,
        width: Math.max(welcomeCanvas.getWidth() - 40, 200),
        data: { key: 'text' }
    });
    heading.originX = 'left';
    heading.originY = 'top';
    heading.lockScalingFlip = true;
    heading.lockScalingX = heading.lockScalingY = false;
    heading.lockUniScaling = true;

    [avatar, username, heading].forEach((obj) => {
        obj.set({ borderColor: '#4C8BFD', cornerColor: '#4C8BFD', cornerStyle: 'circle', cornerSize: 10 });
        obj.setControlsVisibility({ mtr: false });
        obj.hasRotatingPoint = false;
    });

    welcomeCanvas.add(avatar, username, heading);
    welcomeObjects.avatar = avatar;
    welcomeObjects.username = username;
    welcomeObjects.heading = heading;

    welcomeCanvas.on('object:moving', handleWelcomeObjectMoving);
    welcomeCanvas.on('object:modified', handleWelcomeObjectModified);
    welcomeCanvas.on('object:scaling', handleWelcomeObjectScaling);

    welcomeCanvas.renderAll();
}

function handleWelcomeObjectMoving(event) {
    if (!welcomeCanvas) return;
    const obj = event.target;
    if (!obj) return;

    const canvasWidth = welcomeCanvas.getWidth();
    const canvasHeight = welcomeCanvas.getHeight();
    const bounds = obj.getBoundingRect(true);

    if (bounds.left < 0) {
        obj.left -= bounds.left;
    } else if (bounds.left + bounds.width > canvasWidth) {
        obj.left -= (bounds.left + bounds.width - canvasWidth);
    }

    if (bounds.top < 0) {
        obj.top -= bounds.top;
    } else if (bounds.top + bounds.height > canvasHeight) {
        obj.top -= (bounds.top + bounds.height - canvasHeight);
    }
}

function handleWelcomeObjectScaling(event) {
    const obj = event.target;
    if (!obj?.data?.key) return;

    switch (obj.data.key) {
        case 'avatar': {
            const baseDiameter = obj.radius * 2;
            const scaledDiameter = baseDiameter * obj.scaleX;
            const clampedDiameter = clampNumber(
                scaledDiameter,
                WELCOME_AVATAR_MIN_SIZE,
                Math.min(WELCOME_AVATAR_MAX_SIZE, welcomeCanvas?.getWidth() ?? WELCOME_AVATAR_MAX_SIZE),
                scaledDiameter
            );
            const ratio = clampedDiameter / baseDiameter;
            obj.scaleX = ratio;
            obj.scaleY = ratio;
            break;
        }
        case 'user':
        case 'text': {
            const baseFont = obj.fontSize || (obj.data.key === 'user' ? WELCOME_DEFAULT_STATE.user.s : WELCOME_DEFAULT_STATE.text.s);
            const scaledFont = baseFont * obj.scaleY;
            const clampedFont = clampNumber(scaledFont, WELCOME_FONT_MIN, WELCOME_FONT_MAX, scaledFont);
            const ratio = clampedFont / baseFont;
            obj.scaleX = ratio;
            obj.scaleY = ratio;
            break;
        }
        default:
            break;
    }
}

function handleWelcomeObjectModified(event) {
    const obj = event.target;
    if (!obj?.data?.key || !welcomeState) return;

    const left = Math.round(obj.left ?? 0);
    const top = Math.round(obj.top ?? 0);

    switch (obj.data.key) {
        case 'avatar': {
            welcomeState.avatar.x = left;
            welcomeState.avatar.y = top;
            const scaledWidth = Math.round(obj.getScaledWidth());
            const clampedSize = clampNumber(
                scaledWidth,
                WELCOME_AVATAR_MIN_SIZE,
                Math.min(WELCOME_AVATAR_MAX_SIZE, welcomeCanvas?.getWidth() ?? WELCOME_AVATAR_MAX_SIZE),
                welcomeState.avatar.sx
            );
            welcomeState.avatar.sx = clampedSize;
            welcomeState.avatar.sy = clampedSize;
            obj.set({
                radius: clampedSize / 2,
                scaleX: 1,
                scaleY: 1
            });
            obj.setCoords();
            break;
        }
        case 'user': {
            welcomeState.user.x = left;
            welcomeState.user.y = top;
            const baseFont = obj.fontSize || welcomeState.user.s || WELCOME_DEFAULT_STATE.user.s;
            const scaledFont = clampNumber(Math.round(baseFont * obj.scaleY), WELCOME_FONT_MIN, WELCOME_FONT_MAX, baseFont);
            welcomeState.user.s = scaledFont;
            obj.set({
                fontSize: scaledFont,
                scaleX: 1,
                scaleY: 1
            });
            obj.setCoords();
            break;
        }
        case 'text': {
            welcomeState.text.x = left;
            welcomeState.text.y = top;
            const baseFont = obj.fontSize || welcomeState.text.s || WELCOME_DEFAULT_STATE.text.s;
            const scaledFont = clampNumber(Math.round(baseFont * obj.scaleY), WELCOME_FONT_MIN, WELCOME_FONT_MAX, baseFont);
            welcomeState.text.s = scaledFont;
            obj.set({
                fontSize: scaledFont,
                scaleX: 1,
                scaleY: 1,
                width: Math.max(welcomeCanvas?.getWidth() - 40 || 200, 200)
            });
            obj.setCoords();
            break;
        }
        default:
            break;
    }

    welcomeCanvas?.renderAll();
    markWelcomeDirty();
}

function markWelcomeDirty() {
    const previousDirty = welcomeDirty;
    welcomeDirty = isWelcomeDirty();
    if (welcomeDirty && !previousDirty) {
        setWelcomeFeedback('Pending changes. Don’t forget to save.', 'neutral');
    }
    if (!welcomeDirty && previousDirty) {
        setWelcomeFeedback('');
    }
    refreshChangeBar();
}

function resetWelcomeChanges() {
    if (!welcomeBaseline) return;
    welcomeState = cloneWelcomeState(welcomeBaseline);
    welcomeDirty = false;
    renderWelcomeFormFields();
    renderWelcomeCanvas();
    setWelcomeFeedback('');
    refreshChangeBar();
}

function buildWelcomePayload() {
    const state = hydrateWelcomeState(welcomeState);
    return {
        toggle: state.toggle,
        mode: state.mode,
        channel: state.channel,
        msg: state.msg,
        embed: state.embed,
        text: state.text,
        user: state.user,
        avatar: state.avatar,
        back: state.back
    };
}

async function saveWelcomeChanges() {
    if (!isWelcomeDirty()) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/welcome`, {
            method: 'PUT',
            body: JSON.stringify(buildWelcomePayload()),
            loaderMessage: 'Saving welcome settings...'
        });
        if (response?.welcome) {
            welcomeState = cloneWelcomeState(response.welcome);
            welcomeBaseline = cloneWelcomeState(response.welcome);
            welcomeDirty = false;
            renderWelcomeFormFields();
            renderWelcomeCanvas();
            setWelcomeFeedback('Welcome settings saved.', 'success');
        }
    } catch (error) {
        console.error(error);
        setWelcomeFeedback(error.message || 'Failed to save welcome settings.', 'error');
    } finally {
        refreshChangeBar();
    }
}

function handleWelcomeToggle() {
    if (!welcomeState) return;
    welcomeState.toggle = !welcomeState.toggle;
    updateWelcomeToggleUI();
    markWelcomeDirty();
}

function handleWelcomeChannelChange(event) {
    if (!welcomeState) return;
    const value = event.target.value;
    welcomeState.channel = value || null;
    markWelcomeDirty();
}

function handleWelcomeTitleInput(event) {
    if (!welcomeState) return;
    const value = event.target.value.slice(0, 256);
    welcomeState.text.text = value;
    if (welcomeObjects.heading) {
        welcomeObjects.heading.text = value || '';
        welcomeCanvas?.renderAll();
    }
    markWelcomeDirty();
}

function handleWelcomeTitleColorChange(event) {
    if (!welcomeState) return;
    const color = normalizeHexColor(event.target.value, welcomeState.text.c);
    welcomeState.text.c = color;
    if (welcomeObjects.heading) {
        welcomeObjects.heading.set('fill', color);
        welcomeCanvas?.renderAll();
    }
    markWelcomeDirty();
}

function handleWelcomeUsernameColorChange(event) {
    if (!welcomeState) return;
    const color = normalizeHexColor(event.target.value, welcomeState.user.c);
    welcomeState.user.c = color;
    if (welcomeObjects.username) {
        welcomeObjects.username.set('fill', color);
        welcomeCanvas?.renderAll();
    }
    markWelcomeDirty();
}

function handleWelcomeMessageInput(event) {
    if (!welcomeState) return;
    welcomeState.msg = event.target.value;
    markWelcomeDirty();
}

function handleWelcomeModeChange(mode) {
    if (!welcomeState || !['image', 'embed'].includes(mode) || welcomeState.mode === mode) return;
    welcomeState.mode = mode;
    renderWelcomeModeUI();
    markWelcomeDirty();
}

function handleWelcomeEmbedInput(event) {
    if (!welcomeState) return;
    const input = event.target.closest('[data-welcome-embed-field]');
    if (!input) return;
    const key = input.dataset.welcomeEmbedField;
    const index = Number(input.dataset.fieldIndex);
    if (key === 'field-name' && Number.isInteger(index)) welcomeState.embed.fields[index].name = input.value.slice(0, 256);
    else if (key === 'field-value' && Number.isInteger(index)) welcomeState.embed.fields[index].value = input.value.slice(0, 1024);
    else if (key === 'field-inline' && Number.isInteger(index)) welcomeState.embed.fields[index].inline = input.checked;
    else if (Object.prototype.hasOwnProperty.call(welcomeState.embed, key)) welcomeState.embed[key] = key === 'color' ? normalizeHexColor(input.value, welcomeState.embed.color) : input.value;
    else return;
    markWelcomeDirty();
}

function handleWelcomeEmbedAction(action, index) {
    if (!welcomeState) return;
    if (action === 'add-field' && welcomeState.embed.fields.length < 25) {
        welcomeState.embed.fields.push({ name: '', value: '', inline: false });
    } else if (action === 'remove-field' && Number.isInteger(index)) {
        welcomeState.embed.fields.splice(index, 1);
    } else return;
    markWelcomeDirty();
    renderWelcomeEmbedEditor();
}

function handleWelcomeEmbedUpload(input) {
    const file = input.files?.[0];
    const field = input.dataset.welcomeEmbedUploadInput;
    if (!file || !field || !welcomeState?.embed) return;
    if (file.size > WELCOME_UPLOAD_MAX_SIZE) {
        setWelcomeFeedback('Image is too large. Please choose a file under 8 MB.', 'error');
        input.value = '';
        return;
    }

    const formData = new FormData();
    formData.append('image', file);
    setWelcomeFeedback(`Uploading ${file.name}…`);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', WELCOME_UPLOAD_ENDPOINT);
    xhr.onreadystatechange = () => {
        if (xhr.readyState !== XMLHttpRequest.DONE) return;
        try {
            if (xhr.status < 200 || xhr.status >= 300) throw new Error('Upload failed.');
            const url = JSON.parse(xhr.responseText)?.url;
            if (!url) throw new Error('Upload response missing URL.');
            welcomeState.embed[field] = url;
            markWelcomeDirty();
            renderWelcomeEmbedEditor();
            setWelcomeFeedback('Image uploaded. Save changes to publish it.', 'success');
        } catch (error) {
            console.error(error);
            setWelcomeFeedback('Upload failed. Please try again.', 'error');
        } finally {
            input.value = '';
        }
    };
    xhr.onerror = () => {
        input.value = '';
        setWelcomeFeedback('Upload failed. Please check your connection.', 'error');
    };
    xhr.send(formData);
}

function handleWelcomeUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > WELCOME_UPLOAD_MAX_SIZE) {
        setWelcomeFeedback('Image is too large. Please choose a file under 8 MB.', 'error');
        event.target.value = '';
        return;
    }

    setWelcomeFeedback('');
    if (welcomeUploadName) {
        welcomeUploadName.textContent = file.name;
    }
    if (welcomeProgressWrapper) {
        welcomeProgressWrapper.hidden = false;
    }
    if (welcomeProgressBar) {
        welcomeProgressBar.style.width = '0%';
    }
    if (welcomeProgressText) {
        welcomeProgressText.textContent = '0%';
    }

    const formData = new FormData();
    formData.append('image', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', WELCOME_UPLOAD_ENDPOINT);

    xhr.upload.addEventListener('progress', (uploadEvent) => {
        if (!uploadEvent.lengthComputable) return;
        const percent = Math.min(99, Math.floor((uploadEvent.loaded / uploadEvent.total) * 100));
        if (welcomeProgressBar) {
            welcomeProgressBar.style.width = `${percent}%`;
        }
        if (welcomeProgressText) {
            welcomeProgressText.textContent = `${percent}%`;
        }
    });

    xhr.onreadystatechange = () => {
        if (xhr.readyState !== XMLHttpRequest.DONE) return;

        try {
            if (xhr.status >= 200 && xhr.status < 300) {
                if (welcomeProgressBar) {
                    welcomeProgressBar.style.width = '100%';
                }
                if (welcomeProgressText) {
                    welcomeProgressText.textContent = '100%';
                }

                const payload = JSON.parse(xhr.responseText);
                const url = payload?.url;
                if (!url) {
                    throw new Error('Upload response missing URL.');
                }

                const previewImage = new Image();
                previewImage.crossOrigin = 'anonymous';
                previewImage.onload = () => {
                    const width = clampNumber(Math.round(previewImage.width), 1, WELCOME_CANVAS_MAX_WIDTH, WELCOME_DEFAULT_STATE.back.w);
                    const height = clampNumber(Math.round(previewImage.height), 1, WELCOME_CANVAS_MAX_HEIGHT, WELCOME_DEFAULT_STATE.back.h);
                    welcomeState.back = {
                        url,
                        w: width,
                        h: height
                    };
                    renderWelcomeCanvas();
                    markWelcomeDirty();
                    updateWelcomeUploadName();
                    if (welcomeProgressWrapper) {
                        welcomeProgressWrapper.hidden = true;
                    }
                    setWelcomeFeedback('Background updated. Preview refreshed.', 'success');
                };
                previewImage.onerror = () => {
                    welcomeState.back = {
                        url,
                        w: WELCOME_DEFAULT_STATE.back.w,
                        h: WELCOME_DEFAULT_STATE.back.h
                    };
                    renderWelcomeCanvas();
                    markWelcomeDirty();
                    updateWelcomeUploadName();
                    if (welcomeProgressWrapper) {
                        welcomeProgressWrapper.hidden = true;
                    }
                    setWelcomeFeedback('Background updated.', 'success');
                };
                previewImage.src = url;
            } else {
                throw new Error('Upload failed.');
            }
        } catch (error) {
            console.error(error);
            if (welcomeProgressWrapper) {
                welcomeProgressWrapper.hidden = true;
            }
            setWelcomeFeedback('Upload failed. Please try again.', 'error');
        } finally {
            event.target.value = '';
        }
    };

    xhr.onerror = () => {
        if (welcomeProgressWrapper) {
            welcomeProgressWrapper.hidden = true;
        }
        setWelcomeFeedback('Upload failed. Please check your connection.', 'error');
        event.target.value = '';
    };

    xhr.send(formData);
}

function handleWelcomeResetLayout() {
    resetWelcomeChanges();
}

function handleWelcomeCenterText() {
    if (!welcomeCanvas || !welcomeState || !welcomeObjects.username || !welcomeObjects.heading) return;
    const width = welcomeCanvas.getWidth();
    const height = welcomeCanvas.getHeight();
    const username = welcomeObjects.username;
    const heading = welcomeObjects.heading;
    const usernameWidth = username.getScaledWidth();
    const headingWidth = heading.getScaledWidth();
    const usernameHeight = username.getScaledHeight();
    const headingHeight = heading.getScaledHeight();
    const centerX = (objectWidth) => Math.max(0, (width - objectWidth) / 2);

    username.set({ left: centerX(usernameWidth), top: Math.max(0, height * 0.38 - usernameHeight / 2) });
    heading.set({ left: centerX(headingWidth), top: Math.min(height - headingHeight, height * 0.62 - headingHeight / 2) });
    username.setCoords();
    heading.setCoords();
    welcomeState.user.x = Math.round(username.left);
    welcomeState.user.y = Math.round(username.top);
    welcomeState.text.x = Math.round(heading.left);
    welcomeState.text.y = Math.round(heading.top);
    welcomeCanvas.renderAll();
    markWelcomeDirty();
    setWelcomeFeedback('Username and heading centered on the current image.', 'success');
}

function handleWelcomeUploadTrigger(event) {
    event.preventDefault();
    welcomeUploadInput?.click();
}

function updateCategoryCheckboxes(selector) {
    selector.querySelectorAll('[data-category-checkbox]').forEach((checkbox) => {
        const categoryId = checkbox.dataset.categoryId;
        const children = selector.querySelectorAll(`input[data-channel-id][data-parent-id="${categoryId}"]`);
        if (!children.length) {
            checkbox.checked = false;
            checkbox.indeterminate = false;
            checkbox.disabled = true;
            return;
        }
        const checkedCount = Array.from(children).filter((input) => input.checked).length;
        checkbox.checked = checkedCount === children.length;
        checkbox.indeterminate = checkedCount > 0 && checkedCount < children.length;
        checkbox.disabled = false;
    });
}

function applyChannelSelection(selector, selectedIds = []) {
    const selected = new Set(selectedIds);
    selector.querySelectorAll('input[data-channel-id]').forEach((input) => {
        input.checked = selected.has(input.dataset.channelId);
    });
    selector.querySelectorAll('.multi-selector__group').forEach((group) => group.classList.remove('hidden'));
    selector.querySelectorAll('[data-option]').forEach((option) => option.classList.remove('hidden'));
    selector.querySelectorAll('[data-selector-search]').forEach((search) => {
        // eslint-disable-next-line no-param-reassign
        search.value = '';
    });
    updateCategoryCheckboxes(selector);
    updateAntilinkSelectionSummary(selector);
}

function applyCategorySelection(selector, selectedIds = []) {
    const selected = new Set(selectedIds);
    selector.querySelectorAll('input[data-category-id]').forEach((input) => {
        input.checked = selected.has(input.dataset.categoryId);
    });
    selector.querySelectorAll('[data-selector-search]').forEach((search) => {
        // eslint-disable-next-line no-param-reassign
        search.value = '';
    });
    selector.querySelectorAll('[data-option]').forEach((option) => option.classList.remove('hidden'));
    updateAntilinkSelectionSummary(selector);
}

function applyRoleSelection(selector, selectedIds = []) {
    const selected = new Set(selectedIds);
    selector.querySelectorAll('input[data-role-id]').forEach((input) => {
        input.checked = selected.has(input.dataset.roleId);
    });
    selector.querySelectorAll('[data-selector-search]').forEach((search) => {
        // eslint-disable-next-line no-param-reassign
        search.value = '';
    });
    selector.querySelectorAll('[data-option]').forEach((option) => option.classList.remove('hidden'));
    updateAntilinkSelectionSummary(selector);
}
function updateAntilinkSelectionSummary(selector) {
    if (!selector || !featureModal || !featureModal.contains(selector)) return;
    const summary = selector.querySelector('[data-antilink-selected]');
    if (!summary) return;

    const isRoleSelector = selector.dataset.selector === 'roles';
    const isChannelSelector = selector.dataset.selector === 'channels' || selector.dataset.selector === 'antilink-target-channels';
    const inputs = Array.from(selector.querySelectorAll(
        isRoleSelector
            ? 'input[data-role-id]:checked'
            : isChannelSelector
                ? 'input[data-channel-id]:checked'
                : 'input[data-category-id]:checked'
    ));
    if (!inputs.length) {
        const emptyLabel = isRoleSelector ? 'roles' : isChannelSelector ? 'channels' : 'categories';
        summary.innerHTML = `<span class="selector-selected__empty">No ${emptyLabel} selected.</span>`;
        return;
    }

    const names = inputs.map((input) => {
        const option = input.closest('[data-option]');
        const name = option?.dataset.name || '';
        let prefix = '';
        if (isChannelSelector) {
            prefix = '#';
        }
        return `${prefix}${name || (input.dataset.channelId || input.dataset.roleId || input.dataset.categoryId || 'Unknown')}`;
    });

    const MAX_CHIPS = 6;
    const chips = names.slice(0, MAX_CHIPS).map((name) => `<span class="selector-selected__chip">${escapeHtml(name)}</span>`).join('');
    const extra = names.length - MAX_CHIPS;
    const more = extra > 0 ? `<span class="selector-selected__chip selector-selected__chip--more">+${extra}</span>` : '';
    const countLabel = `${names.length} selected`;

    summary.innerHTML = `
        <div class="selector-selected__chips">${chips}${more}</div>
        <span class="selector-selected__count">${escapeHtml(countLabel)}</span>
    `;
}

function updateCommandSelectorSummary(selector) {
    if (!selector?.classList.contains('command-editor-selector')) return;
    const summary = selector.querySelector('[data-command-selector-summary]');
    if (!summary) return;
    const selectorType = selector.dataset.selector;
    const isChannelSelector = selectorType === 'channels' || selectorType === 'antilink-target-channels';
    const kind = isChannelSelector ? 'channel' : selectorType === 'categories' ? 'category' : 'role';
    const inputSelector = isChannelSelector
        ? 'input[data-channel-id]:checked'
        : selectorType === 'categories'
            ? 'input[data-category-id]:checked'
            : 'input[data-role-id]:checked';
    const checked = Array.from(selector.querySelectorAll(inputSelector));
    if (!checked.length) {
        summary.textContent = selector.dataset.emptyLabel || `No ${kind} restriction`;
        return;
    }
    const firstOption = checked[0].closest('[data-option]');
    const firstName = firstOption?.dataset.name || '';
    const firstLabel = firstName ? `${kind === 'channel' ? '#' : ''}${firstName}` : `${checked.length} selected`;
    summary.textContent = checked.length === 1 ? firstLabel : `${checked.length} selected · ${firstLabel}`;
}

function collectSelectedChannels(card) {
    const selector = card.querySelector('[data-selector="channels"]');
    if (!selector) return [];
    const selected = Array.from(selector.querySelectorAll('input[data-channel-id]:checked'))
        .map((input) => input.dataset.channelId)
        .filter(Boolean);
    return Array.from(new Set(selected));
}

function collectSelectedTargetChannels(card) {
    const selector = card.querySelector('[data-selector="antilink-target-channels"]');
    if (!selector) return [];
    const selected = Array.from(selector.querySelectorAll('input[data-channel-id]:checked'))
        .map((input) => input.dataset.channelId)
        .filter(Boolean);
    return Array.from(new Set(selected));
}

function collectSelectedCategories(card) {
    const selector = card.querySelector('[data-selector="categories"]');
    if (!selector) return [];
    const selected = Array.from(selector.querySelectorAll('input[data-category-id]:checked'))
        .map((input) => input.dataset.categoryId)
        .filter(Boolean);
    return Array.from(new Set(selected));
}

function collectSelectedRoles(card) {
    const selector = card.querySelector('[data-selector="roles"]');
    if (!selector) return [];
    const selected = Array.from(selector.querySelectorAll('input[data-role-id]:checked'))
        .map((input) => input.dataset.roleId)
        .filter(Boolean);
    return Array.from(new Set(selected));
}

function collectAliases(card) {
    const container = card.querySelector('[data-alias-container]');
    if (!container) return [];
    return Array.from(container.querySelectorAll('[data-alias-chip]'))
        .map((chip) => chip.dataset.value)
        .filter(Boolean);
}

function renderAliasChips(container, aliases = []) {
    const list = container.querySelector('[data-alias-list]');
    if (!list) return;
    list.innerHTML = aliases.map((alias) => `
        <span class="alias-chip" data-alias-chip data-value="${escapeHtml(alias)}">
            ${escapeHtml(alias)}
            <button type="button" data-action="remove-alias" aria-label="Remove ${escapeHtml(alias)}">×</button>
        </span>
    `).join('');
}

function setAliasFeedback(container, message, tone = 'neutral') {
    const feedback = container.querySelector('[data-alias-feedback]');
    if (!feedback) return;
    feedback.textContent = message || '';
    if (tone === 'error') {
        feedback.style.color = '#ff6384';
    } else if (tone === 'success') {
        feedback.style.color = 'var(--success)';
    } else {
        feedback.style.color = 'var(--text-secondary)';
    }
}

function aliasExists(container, value) {
    const existing = collectAliases(container.closest('.command-card') || container.parentElement);
    return existing.some((alias) => alias.toLowerCase() === value.toLowerCase());
}

function addAlias(container, rawValue) {
    const value = (rawValue || '').trim();
    if (!value) {
        setAliasFeedback(container, 'Alias cannot be empty.', 'error');
        return false;
    }

    if (value.includes(' ')) {
        setAliasFeedback(container, 'Aliases cannot contain spaces.', 'error');
        return false;
    }

    if (value.length < ALIAS_MIN_LENGTH || value.length > ALIAS_MAX_LENGTH) {
        setAliasFeedback(container, `Aliases must be between ${ALIAS_MIN_LENGTH} and ${ALIAS_MAX_LENGTH} characters.`, 'error');
        return false;
    }

    const list = container.querySelector('[data-alias-list]');
    if (!list) return false;

    const current = Array.from(list.querySelectorAll('[data-alias-chip]')).map((chip) => chip.dataset.value).filter(Boolean);
    if (current.length >= ALIAS_LIMIT) {
        setAliasFeedback(container, `Maximum of ${ALIAS_LIMIT} aliases reached.`, 'error');
        return false;
    }

    if (current.some((alias) => alias.toLowerCase() === value.toLowerCase())) {
        setAliasFeedback(container, 'Alias already added.', 'error');
        return false;
    }

    const chip = document.createElement('span');
    chip.className = 'alias-chip';
    chip.dataset.aliasChip = '';
    chip.dataset.value = value;
    chip.innerHTML = `${escapeHtml(value)} <button type="button" data-action="remove-alias" aria-label="Remove ${escapeHtml(value)}">×</button>`;
    list.appendChild(chip);
    setAliasFeedback(container, 'Alias added.', 'success');
    return true;
}

function removeAlias(button) {
    const chip = button.closest('[data-alias-chip]');
    const container = button.closest('[data-alias-container]');
    if (!chip || !container) return;
    chip.remove();
    setAliasFeedback(container, 'Alias removed.', 'neutral');
}

function handleSelectorChange(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    if (target.matches('[data-category-checkbox]')) {
        const selector = target.closest('[data-selector="channels"], [data-selector="antilink-target-channels"]');
        if (!selector) return;
        const categoryId = target.dataset.categoryId;
        const children = selector.querySelectorAll(`input[data-channel-id][data-parent-id="${categoryId}"]`);
        children.forEach((input) => {
            // eslint-disable-next-line no-param-reassign
            input.checked = target.checked;
        });
        target.indeterminate = false;
        updateCategoryCheckboxes(selector);
        updateAntilinkSelectionSummary(selector);
        updateCommandSelectorSummary(selector);
    } else if (target.matches('input[data-channel-id]')) {
        const selector = target.closest('[data-selector="channels"], [data-selector="antilink-target-channels"]');
        if (!selector) return;
        updateCategoryCheckboxes(selector);
        updateAntilinkSelectionSummary(selector);
        updateCommandSelectorSummary(selector);
    } else if (target.matches('input[data-role-id]')) {
        const selector = target.closest('[data-selector="roles"]');
        if (!selector) return;
        updateAntilinkSelectionSummary(selector);
        updateCommandSelectorSummary(selector);
    } else if (target.matches('input[data-category-id]')) {
        const selector = target.closest('[data-selector="categories"]');
        if (!selector) return;
        updateAntilinkSelectionSummary(selector);
        updateCommandSelectorSummary(selector);
    }
}

function handleSelectorSearch(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (!input.matches('[data-selector-search]')) return;

    const selector = input.closest('[data-selector]');
    if (!selector) return;

    const term = input.value.trim().toLowerCase();
    const options = selector.querySelectorAll('[data-option]');
    options.forEach((option) => {
        const haystack = option.dataset.search || '';
        const visible = !term || haystack.includes(term);
        option.classList.toggle('hidden', !visible);
    });

    selector.querySelectorAll('.multi-selector__group').forEach((group) => {
        const groupName = group.dataset.categoryName || '';
        const matchesGroup = term && groupName.includes(term);
        if (matchesGroup) {
            group.classList.remove('hidden');
            group.querySelectorAll('[data-option]').forEach((option) => option.classList.remove('hidden'));
            return;
        }
        const hasVisible = group.querySelectorAll('[data-option]:not(.hidden)').length > 0;
        group.classList.toggle('hidden', !hasVisible);
    });
}

function handleSelectorClearClick(button) {
    const selector = button.closest('[data-selector]');
    if (!selector) return;
    selector.querySelectorAll('input[type="checkbox"]').forEach((input) => {
        // eslint-disable-next-line no-param-reassign
        input.checked = false;
        if (input.matches('[data-category-checkbox]')) {
            input.indeterminate = false;
        }
    });
    selector.querySelectorAll('[data-selector-search]').forEach((search) => {
        // eslint-disable-next-line no-param-reassign
        search.value = '';
    });
    selector.querySelectorAll('[data-option]').forEach((option) => option.classList.remove('hidden'));
    selector.querySelectorAll('.multi-selector__group').forEach((group) => group.classList.remove('hidden'));
    if (selector.dataset.selector === 'channels' || selector.dataset.selector === 'antilink-target-channels') {
        updateCategoryCheckboxes(selector);
    }
    updateAntilinkSelectionSummary(selector);
    updateCommandSelectorSummary(selector);
}

function handleSelectorFocusIn(event) {
    const selector = event.target.closest('[data-selector]');
    if (!selector || !isElementInSelectorContainers(selector)) return;
    openSelectorDropdown(selector);
}

function handleSelectorFocusOut(event) {
    const selector = event.target.closest('[data-selector]');
    if (!selector || !isElementInSelectorContainers(selector)) return;
    // Keep floating command/protection pickers open while moving between
    // search, option labels, and checkboxes. Outside clicks close them.
    if (selector.classList.contains('command-editor-selector')) return;
    const next = event.relatedTarget;
    if (!next || !selector.contains(next)) {
        closeSelectorDropdown(selector);
    }
}

function handleSelectorKeydown(event) {
    if (event.key !== 'Escape') return;
    const selector = event.target.closest('[data-selector]');
    if (!selector || !isElementInSelectorContainers(selector)) return;
    closeSelectorDropdown(selector);
    const activeElement = document.activeElement;
    if (activeElement && selector.contains(activeElement) && typeof activeElement.blur === 'function') {
        activeElement.blur();
    }
}

function handleDocumentPointerDown(event) {
    let selector = event.target.closest('[data-selector]');
    let triggeredViaRoleTrigger = false;

    if (!selector) {
        const trigger = event.target.closest('[data-role-trigger]');
        if (trigger) {
            const roleKey = trigger.dataset.roleTrigger;
            if (roleKey) {
                const dropdown = findRoleDropdown(roleKey);
                if (dropdown) {
                    selector = dropdown;
                    triggeredViaRoleTrigger = true;
                }
            }
        }
    }

    if (!selector || !isElementInSelectorContainers(selector)) {
        closeAllSelectors();
        return;
    }

    const wasOpen = selector.classList.contains('multi-selector--open') || selector.classList.contains('role-dropdown--open');
    closeAllSelectors(selector);

    if (event.target.closest('[data-command-selector-trigger]')) {
        if (wasOpen) {
            closeSelectorDropdown(selector);
        } else {
            openSelectorDropdown(selector);
        }
        const trigger = selector.querySelector('[data-command-selector-trigger]');
        trigger?.setAttribute('aria-expanded', wasOpen ? 'false' : 'true');
        return;
    }

    if (triggeredViaRoleTrigger && wasOpen) {
        closeSelectorDropdown(selector);
        return;
    }

    openSelectorDropdown(selector);
}

function commitAliasInput(input) {
    const container = input.closest('[data-alias-container]');
    if (!container) return;
    const added = addAlias(container, input.value);
    if (added) {
        // eslint-disable-next-line no-param-reassign
        input.value = '';
    }
}

function handleAliasKeydown(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (!input.matches('[data-alias-input]')) return;

    if (event.key === ' ' || event.key === 'Enter' || event.key === ',') {
        event.preventDefault();
        commitAliasInput(input);
    }
}

function handleAliasBlur(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (!input.matches('[data-alias-input]')) return;

    if (input.value.trim()) {
        commitAliasInput(input);
    } else {
        const container = input.closest('[data-alias-container]');
        if (container) {
            setAliasFeedback(container, `Max ${ALIAS_LIMIT} aliases. Each must be ${ALIAS_MIN_LENGTH}-${ALIAS_MAX_LENGTH} characters.`, 'neutral');
        }
    }
}

function setRoleAssignment(roleKey, roleId, { focusTrigger = false } = {}) {
    if (!roleSettingsState) return;
    if (!ROLE_SETTINGS_FIELDS.some((field) => field.key === roleKey)) return;

    const normalized = typeof roleId === 'string' ? roleId.trim() : roleId;
    const nextValue = normalized ? normalized : null;
    const previousValue = roleSettingsState[roleKey] || null;

    setRoleSettingsFeedback('');

    if (previousValue === nextValue) {
        if (focusTrigger && roleSettingsContainer) {
            const trigger = roleSettingsContainer.querySelector(`[data-role-trigger="${roleKey}"]`);
            trigger?.focus();
        }
        return;
    }

    roleSettingsState = {
        ...roleSettingsState,
        [roleKey]: nextValue
    };

    renderRoleSettings();

    if (focusTrigger && roleSettingsContainer) {
        const trigger = roleSettingsContainer.querySelector(`[data-role-trigger="${roleKey}"]`);
        trigger?.focus();
    }
    refreshChangeBar();
}

function handleRoleOptionChange(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (!input.matches('[data-role-option-input]')) return;

    const selector = input.closest('.role-dropdown');
    if (!selector) return;
    const roleKey = selector.dataset.roleSelector;
    if (!roleKey) return;

    closeSelectorDropdown(selector);

    const option = input.closest('[data-role-option]');
    const roleId = option?.dataset.roleId || '';
    setRoleAssignment(roleKey, roleId, { focusTrigger: true });
}

function handleLevelingRoleSelectChange(event) {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement) || !select.matches('[data-leveling-role-select]')) return;

    const entryId = select.dataset.levelingEntry;
    const rewards = Array.isArray(levelingRoleState?.rewards) ? [...levelingRoleState.rewards] : [];
    const entryIndex = rewards.findIndex((candidate) => candidate.id === entryId);
    if (entryIndex === -1) return;

    const nextRoleId = select.value.trim() || null;
    if (nextRoleId && rewards.some((reward, index) => index !== entryIndex && reward?.roleId === nextRoleId)) {
        setLevelingFeedback('Each level reward must use a unique role.', 'error');
        renderLevelingTable();
        return;
    }

    rewards[entryIndex] = { ...rewards[entryIndex], roleId: nextRoleId };
    rewards.sort(compareLevelRewardEntries);
    levelingRoleState = {
        toggle: Boolean(levelingRoleState?.toggle),
        rewards
    };

    renderLevelingTable();
    setLevelingFeedback('');
    refreshChangeBar();
}

function handleRoleSettingsSelectChange(event) {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement) || !select.matches('[data-role-setting-select]')) return;
    setRoleAssignment(select.dataset.roleSettingSelect, select.value);
}

function handleRoleSettingsClick(event) {
    const trigger = event.target.closest('[data-role-trigger]');
    if (!trigger || !roleSettingsContainer) return;

    // Ignore pointer-initiated clicks; pointerdown handler manages them.
    if (event.detail !== 0) {
        return;
    }

    event.preventDefault();

    const roleKey = trigger.dataset.roleTrigger;
    if (!roleKey) return;

    const selector = findRoleDropdown(roleKey);
    if (!selector) return;

    const isOpen = selector.classList.contains('role-dropdown--open');
    if (isOpen) {
        closeSelectorDropdown(selector);
    } else {
        closeAllSelectors(selector);
        openSelectorDropdown(selector);
    }
}

async function loadProtectionSettings() {
    if (!protectionGrid) return;

    protectionGrid.innerHTML = '<div class="empty-state">Loading protection settings...</div>';

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/protections`, {
            loaderMessage: 'Loading protection settings...'
        });
        protectionState = cloneProtectionState(response?.protections || {});
        protectionBaseline = cloneProtectionState(protectionState);
        setProtectionFeedback('');
        const ownerSnapshot = cloneOwnerAccessState(response?.protections || {});
        ownerAccessState = cloneOwnerAccessState(ownerSnapshot);
        ownerAccessBaseline = cloneOwnerAccessState(ownerSnapshot);
        renderOwnerAccessPanel();
        setOwnerAccessFeedback('');
        renderProtectionSettings();
    } catch (error) {
        console.warn('[guild-dashboard] Failed to load protections:', error.message);
        const message = error.message || 'Unable to load protection settings.';
        protectionGrid.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        setProtectionFeedback(message, 'error');
        protectionState = null;
        protectionBaseline = null;
    }

    refreshChangeBar();
}

async function loadNewAccountsSettings() {
    if (!newAccountsCard) return;

    newAccountsCard.innerHTML = '<div class="empty-state">Loading new account settings...</div>';

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/new-accounts`, {
            loaderMessage: 'Loading new account guard...'
        });
        const fetched = response?.newAccounts ?? NEW_ACCOUNTS_DEFAULT_STATE;
        newAccountsState = cloneNewAccountsState(fetched);
        newAccountsBaseline = cloneNewAccountsState(fetched);
        newAccountsDirty = false;
        renderNewAccountsCard();
        setNewAccountsFeedback('');
    } catch (error) {
        console.error('[guild-dashboard] Failed to load new account guard:', error.message);
        const message = error.message || 'Unable to load new account settings.';
        newAccountsCard.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        newAccountsState = null;
        newAccountsBaseline = null;
        newAccountsDirty = false;
        setNewAccountsFeedback(message, 'error');
    }

    refreshChangeBar();
}

async function loadRoleSettings() {
    if (!roleSettingsContainer) return;

    roleSettingsContainer.innerHTML = '<div class="empty-state">Loading role assignments...</div>';

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/roles`, {
            loaderMessage: 'Loading role assignments...'
        });
        roleSettingsState = cloneRoleSettingsState(response?.roles || {});
        roleSettingsBaseline = cloneRoleSettingsState(response?.roles || {});
        roleReasonsState = cloneRoleReasonsState(response?.reasons || {});
        roleReasonsBaseline = cloneRoleReasonsState(response?.reasons || {});
        resetRoleReasonsDrafts({ useExistingState: true });
        renderRoleSettings();
        renderRoleReasons();
        setRoleSettingsFeedback('');
        setRoleReasonsFeedback('');
    } catch (error) {
        console.error(error);
        const message = error.message || 'Unable to load role assignments.';
        roleSettingsContainer.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        roleSettingsState = null;
        roleSettingsBaseline = null;
        setRoleSettingsFeedback(message, 'error');
        if (roleReasonsContainer) {
            roleReasonsContainer.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        }
        roleReasonsState = null;
        roleReasonsBaseline = null;
        resetRoleReasonsDrafts();
        setRoleReasonsFeedback(message, 'error');
    }

    refreshChangeBar();
}

async function loadLevelingRoles() {
    if (!levelingTableWrapper) return;

    levelingTableWrapper.innerHTML = '<div class="empty-state">Loading level rewards...</div>';

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/leveling/roles`, {
            loaderMessage: 'Loading level rewards...'
        });
        const payload = response?.roleRewards || {};
        levelingRoleState = cloneLevelingRoleState(payload);
        levelingRoleBaseline = cloneLevelingRoleState(payload);
        renderLevelingTable();
        updateLevelingToggle();
        setLevelingFeedback('');
    } catch (error) {
        console.error('[guild-dashboard] Failed to load leveling roles:', error.message);
        const message = error.message || 'Unable to load level rewards.';
        levelingTableWrapper.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
        levelingRoleState = cloneLevelingRoleState();
        levelingRoleBaseline = cloneLevelingRoleState();
        setLevelingFeedback(message, 'error');
        updateLevelingToggle();
    }

    refreshChangeBar();
}

async function saveProtectionChanges() {
    if (!isProtectionDirty()) return;

    const payload = { action: protectionState.action };

    PROTECTION_BOOLEAN_FIELDS.forEach(({ key }) => {
        payload[key] = Boolean(protectionState[key]);
    });

    PROTECTION_LIMIT_FIELDS.forEach(({ key, logChannelKey, enabledKey, actionKey }) => {
        payload[key] = sanitizeProtectionLimitValue(protectionState[key], PROTECTION_DEFAULT_STATE[key]);
        if (logChannelKey) {
            payload[logChannelKey] = sanitizeSingleSnowflake(protectionState[logChannelKey]);
        }
        if (enabledKey) {
            payload[enabledKey] = Boolean(protectionState[enabledKey]);
        }
        if (actionKey) {
            payload[actionKey] = protectionState[actionKey];
        }
    });

    PROTECTION_INSTANT_FIELDS.forEach(({ actionKey, logChannelKey }) => {
        if (actionKey) {
            payload[actionKey] = protectionState[actionKey];
        }
        if (logChannelKey) {
            payload[logChannelKey] = sanitizeSingleSnowflake(protectionState[logChannelKey]);
        }
    });

    // Action durations are edited inside each protection modal, but must also be
    // included in the final dashboard save request. Without this, the UI showed
    // the new format while the worker continued using the old database value.
    [...PROTECTION_LIMIT_FIELDS, ...PROTECTION_INSTANT_FIELDS].forEach((definition) => {
        if (!definition.actionKey) return;
        const { value, unit } = getDurationFieldKeys(definition);
        payload[value] = sanitizeProtectionDurationValue(
            protectionState[value],
            PROTECTION_DEFAULT_STATE[value]
        );
        payload[unit] = sanitizeProtectionDurationUnit(
            protectionState[unit],
            PROTECTION_DEFAULT_STATE[unit]
        );
    });

    payload.warnEscalations = protectionState.warnEscalations || {};

    PROTECTION_INSTANT_FIELDS.forEach((definition) => {
        if (!definition.hasIgnoreList) return;
        const { roles, channels, categories } = getIgnoreFieldKeys(definition.key);
        payload[roles] = sanitizeSnowflakeList(protectionState[roles]);
        payload[channels] = sanitizeSnowflakeList(protectionState[channels]);
        payload[categories] = sanitizeSnowflakeList(protectionState[categories]);
    });
    payload.antilinkTargetChannels = sanitizeSnowflakeList(protectionState.antilinkTargetChannels);

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/protections`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            loaderMessage: 'Saving protection settings...'
        });
        const updated = cloneProtectionState(response?.protections || {});
        protectionState = cloneProtectionState(updated);
        protectionBaseline = cloneProtectionState(updated);
        setProtectionFeedback('Protection settings updated successfully.', 'success');
        renderProtectionSettings();
    } catch (error) {
        console.error('[guild-dashboard] Failed to update protections:', error.message);
        setProtectionFeedback(error.message || 'Failed to update protection settings.', 'error');
        throw error;
    } finally {
        refreshChangeBar();
    }
}

async function saveRoleSettingsChanges() {
    const rolesDirty = isRoleSettingsDirty();
    const reasonsDirty = isRoleReasonsDirty();

    if (!rolesDirty && !reasonsDirty) return;

    const payload = {};
    if (rolesDirty) {
        payload.roles = roleSettingsState;
    }
    if (reasonsDirty) {
        payload.reasons = roleReasonsState;
    }

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/roles`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            loaderMessage: 'Saving role settings...'
        });
        roleSettingsState = cloneRoleSettingsState(response?.roles || {});
        roleSettingsBaseline = cloneRoleSettingsState(response?.roles || {});
        roleReasonsState = cloneRoleReasonsState(response?.reasons || {});
        roleReasonsBaseline = cloneRoleReasonsState(response?.reasons || {});
        resetRoleReasonsDrafts({ useExistingState: true });
        renderRoleSettings();
        renderRoleReasons();
        if (rolesDirty) {
            setRoleSettingsFeedback('Role assignments updated successfully.', 'success');
        } else {
            setRoleSettingsFeedback('');
        }
        if (reasonsDirty) {
            setRoleReasonsFeedback('Reason presets saved.', 'success');
        } else {
            setRoleReasonsFeedback('');
        }
    } catch (error) {
        console.error(error);
        if (rolesDirty) {
            setRoleSettingsFeedback(error.message || 'Failed to update role assignments.', 'error');
        }
        if (reasonsDirty) {
            setRoleReasonsFeedback(error.message || 'Failed to update reason presets.', 'error');
        }
        throw error;
    } finally {
        refreshChangeBar();
    }
}

function resetProtectionChanges() {
    if (!protectionGrid) return;
    protectionState = cloneProtectionState(protectionBaseline || {});
    setProtectionFeedback('Protection settings reset to last saved values.', 'neutral');
    renderProtectionSettings();
    refreshChangeBar();
}

function resetRoleSettingsChanges() {
    if (!roleSettingsBaseline) return;
    roleSettingsState = cloneRoleSettingsState(roleSettingsBaseline);
    renderRoleSettings();
    setRoleSettingsFeedback('Role assignments reset to last saved values.', 'neutral');
    if (roleReasonsBaseline) {
        roleReasonsState = cloneRoleReasonsState(roleReasonsBaseline);
        resetRoleReasonsDrafts({ useExistingState: true });
        renderRoleReasons();
        setRoleReasonsFeedback('Reason presets reset to last saved values.', 'neutral');
    } else {
        setRoleReasonsFeedback('');
    }
    refreshChangeBar();
}

function adjustReasonAmount(commandKey, delta, card) {
    const draft = roleReasonsDrafts[commandKey];
    if (!draft || !card) return;
    const amountInput = card.querySelector('[data-reason-input="amount"]');
    if (!amountInput) return;
    const current = clampReasonAmount(Number.parseInt(amountInput.value, 10) || draft.amount || REASON_AMOUNT_MIN);
    const next = clampReasonAmount(current + delta);
    amountInput.value = next;
    draft.amount = next;
    draft.feedback = '';
    draft.feedbackTone = 'neutral';
    applyReasonCardFeedbackDom(commandKey);
}

function submitReasonDraft(commandKey, formElement) {
    if (!roleReasonsState) {
        roleReasonsState = cloneRoleReasonsState({});
    }
    const draft = roleReasonsDrafts[commandKey] || createDefaultReasonDraft();
    const form = formElement instanceof HTMLElement ? formElement : null;
    if (!form) return;

    const reasonInput = form.querySelector('[data-reason-input="text"]');
    const amountInput = form.querySelector('[data-reason-input="amount"]');
    const unitSelect = form.querySelector('[data-reason-input="unit"]');

    if (!reasonInput || !amountInput || !unitSelect) {
        return;
    }

    const reason = reasonInput.value.trim();
    let amount = Number.parseInt(amountInput.value, 10);
    amount = clampReasonAmount(Number.isFinite(amount) ? amount : REASON_AMOUNT_MIN);
    const unitRaw = unitSelect ? String(unitSelect.value || '').toLowerCase() : 'm';
    const unit = REASON_UNIT_OPTIONS.some((option) => option.value === unitRaw) ? unitRaw : 'm';

    draft.reason = reason;
    draft.amount = amount;
    draft.unit = unit;

    if (!reason) {
        draft.feedback = `Reason text is required (max ${REASON_TEXT_MAX_LENGTH} characters).`;
        draft.feedbackTone = 'error';
        renderRoleReasons();
        return;
    }

    if (reason.length > REASON_TEXT_MAX_LENGTH) {
        draft.feedback = `Reason text must be ${REASON_TEXT_MAX_LENGTH} characters or fewer.`;
        draft.feedbackTone = 'error';
        renderRoleReasons();
        return;
    }

    const time = `${amount}${unit}`;
    const items = Array.isArray(roleReasonsState[commandKey]) ? [...roleReasonsState[commandKey]] : [];

    let message = 'Reason added.';
    if (draft.editIndex !== null && draft.editIndex >= 0 && draft.editIndex < items.length) {
        items[draft.editIndex] = { reason, time };
        message = 'Reason updated.';
    } else {
        items.push({ reason, time });
    }

    roleReasonsState = {
        ...roleReasonsState,
        [commandKey]: items
    };

    roleReasonsDrafts[commandKey] = createDefaultReasonDraft({
        amount,
        unit,
        feedback: message,
        feedbackTone: 'success'
    });

    renderRoleReasons();
    setRoleReasonsFeedback('');
    refreshChangeBar();
}

function deleteReason(commandKey, index) {
    if (!roleReasonsState) return;
    const items = Array.isArray(roleReasonsState[commandKey]) ? [...roleReasonsState[commandKey]] : [];
    if (!items.length || index < 0 || index >= items.length) return;

    items.splice(index, 1);

    roleReasonsState = {
        ...roleReasonsState,
        [commandKey]: items
    };

    const fallbackEntry = items.length ? items[Math.min(index, items.length - 1)] : null;
    const parsed = fallbackEntry ? parseDurationValue(fallbackEntry.time) : { amount: REASON_AMOUNT_MIN, unit: 'm' };
    roleReasonsDrafts[commandKey] = createDefaultReasonDraft({
        amount: parsed.amount,
        unit: parsed.unit,
        feedback: 'Reason removed.',
        feedbackTone: 'success'
    });

    renderRoleReasons();
    refreshChangeBar();
}

function startReasonEdit(commandKey, index) {
    if (!roleReasonsState) return;
    const items = Array.isArray(roleReasonsState[commandKey]) ? roleReasonsState[commandKey] : [];
    const entry = items[index];
    if (!entry) return;

    const parsed = parseDurationValue(entry.time);
    roleReasonsDrafts[commandKey] = createDefaultReasonDraft({
        reason: entry.reason,
        amount: parsed.amount,
        unit: parsed.unit,
        editIndex: index
    });

    renderRoleReasons();
}

function cancelReasonEdit(commandKey) {
    const draft = roleReasonsDrafts[commandKey];
    const amount = draft ? draft.amount : REASON_AMOUNT_MIN;
    const unit = draft ? draft.unit : 'm';
    roleReasonsDrafts[commandKey] = createDefaultReasonDraft({ amount, unit });
}

function handleRoleReasonsInput(event) {
    if (!roleReasonsState) return;
    const target = event.target;
    if (!target || !(target instanceof HTMLElement)) return;
    const card = target.closest('[data-reason-card]');
    if (!card) return;
    const commandKey = card.dataset.reasonCard;
    if (!commandKey || !roleReasonsDrafts[commandKey]) return;

    const inputType = target.dataset.reasonInput;
    if (inputType === 'text') {
        roleReasonsDrafts[commandKey].reason = target.value;
        roleReasonsDrafts[commandKey].feedback = '';
        roleReasonsDrafts[commandKey].feedbackTone = 'neutral';
        applyReasonCardFeedbackDom(commandKey);
    } else if (inputType === 'amount') {
        const numeric = clampReasonAmount(Number.parseInt(target.value, 10) || REASON_AMOUNT_MIN);
        if (Number(target.value) !== numeric) {
            target.value = numeric;
        }
        roleReasonsDrafts[commandKey].amount = numeric;
        roleReasonsDrafts[commandKey].feedback = '';
        roleReasonsDrafts[commandKey].feedbackTone = 'neutral';
        applyReasonCardFeedbackDom(commandKey);
    }
}

function handleRoleReasonsChange(event) {
    if (!roleReasonsState) return;
    const target = event.target;
    if (!target || !(target instanceof HTMLElement)) return;
    const card = target.closest('[data-reason-card]');
    if (!card) return;
    const commandKey = card.dataset.reasonCard;
    if (!commandKey || !roleReasonsDrafts[commandKey]) return;

    const inputType = target.dataset.reasonInput;
    if (inputType === 'unit') {
        const value = String(target.value || '').toLowerCase();
        roleReasonsDrafts[commandKey].unit = REASON_UNIT_OPTIONS.some((option) => option.value === value) ? value : 'm';
        roleReasonsDrafts[commandKey].feedback = '';
        roleReasonsDrafts[commandKey].feedbackTone = 'neutral';
        applyReasonCardFeedbackDom(commandKey);
    }
}

function handleRoleReasonsClick(event) {
    if (!roleReasonsState) return;
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const card = button.closest('[data-reason-card]');
    if (!card) return;
    const commandKey = card.dataset.reasonCard;
    if (!commandKey || !roleReasonsDrafts[commandKey]) return;

    switch (button.dataset.action) {
        case 'increment':
            adjustReasonAmount(commandKey, 1, card);
            break;
        case 'decrement':
            adjustReasonAmount(commandKey, -1, card);
            break;
        case 'submit':
            submitReasonDraft(commandKey, card.querySelector('[data-reason-form]'));
            break;
        case 'cancel-edit':
            cancelReasonEdit(commandKey);
            renderRoleReasons();
            break;
        case 'edit': {
            const row = button.closest('tr[data-reason-index]');
            if (!row) break;
            const index = Number.parseInt(row.dataset.reasonIndex, 10);
            startReasonEdit(commandKey, Number.isFinite(index) ? index : 0);
            break;
        }
        case 'delete': {
            const row = button.closest('tr[data-reason-index]');
            if (!row) break;
            const index = Number.parseInt(row.dataset.reasonIndex, 10);
            deleteReason(commandKey, Number.isFinite(index) ? index : -1);
            break;
        }
        default:
            break;
    }
}

function toggleCommandCollapse(card, command) {
    const collapse = card.querySelector('[data-collapse]');
    if (!collapse) return;

    const isActive = collapse.classList.toggle('active');
    const editButton = card.querySelector('button[data-action="edit"]');
    if (editButton) {
        editButton.textContent = isActive ? 'Close' : 'Edit';
    }

    if (isActive && command) {
        resetCommandForm(card, command);
    }
}

function resetCommandForm(card, command) {
    if (!card || !command) return;
    const collapse = card.querySelector('[data-collapse]') || card;

    const channelSelector = collapse.querySelector('[data-selector="channels"]');
    if (channelSelector) {
        applyChannelSelection(channelSelector, command.channels || []);
        updateCommandSelectorSummary(channelSelector);
    }

    const roleSelector = collapse.querySelector('[data-selector="roles"]');
    if (roleSelector) {
        applyRoleSelection(roleSelector, command.roles || []);
        updateCommandSelectorSummary(roleSelector);
    }

    const aliasContainer = collapse.querySelector('[data-alias-container]');
    if (aliasContainer) {
        renderAliasChips(aliasContainer, command.aliases || []);
        setAliasFeedback(aliasContainer, `Max ${ALIAS_LIMIT} aliases. Each must be ${ALIAS_MIN_LENGTH}-${ALIAS_MAX_LENGTH} characters.`, 'neutral');
        const aliasInput = aliasContainer.querySelector('[data-alias-input]');
        if (aliasInput) {
            // eslint-disable-next-line no-param-reassign
            aliasInput.value = '';
        }
    }

    const usersTextarea = collapse.querySelector('textarea[data-field="users"]');
    if (usersTextarea) {
        usersTextarea.value = joinList(command.users || []);
    }

    const reasonsTextarea = collapse.querySelector('textarea[data-field="reasons"]');
    if (reasonsTextarea) {
        reasonsTextarea.value = joinReasons(command.reasons);
    }

    const feedback = collapse.querySelector('[data-feedback]');
    if (feedback) {
        feedback.textContent = '';
        feedback.style.color = 'var(--text-secondary)';
    }
}

async function handleCommandToggle(commandName) {
    const command = commandState.get(commandName);
    if (!command) return;

    const nextState = !command.toggle;

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/commands/${commandName}`, {
            method: 'PUT',
            body: JSON.stringify({ toggle: nextState }),
            loaderMessage: `${nextState ? 'Enabling' : 'Disabling'} ${command.label}...`
        });

        if (response?.command) {
            commandState.set(commandName, response.command);
            setCommandCard(response.command);
        }
    } catch (error) {
        console.error(error);
        const card = findCommandCard(commandName);
        const feedback = card?.querySelector('[data-feedback]');
        if (feedback) {
            feedback.textContent = error.message || 'Failed to update command.';
            feedback.style.color = '#ff6384';
        }
    }
}

async function handleCommandSave(commandName, card) {
    const command = commandState.get(commandName);
    if (!command || !card) return;

    const collapse = card.querySelector('[data-collapse]') || card;

    const payload = {};
    const supports = command.supports || {};

    if (supports.channels) {
        payload.channels = collectSelectedChannels(card);
    }

    if (supports.roles) {
        payload.roles = collectSelectedRoles(card);
    }

    if (supports.users) {
        const usersTextarea = collapse.querySelector('textarea[data-field="users"]');
        payload.users = usersTextarea ? parseList(usersTextarea.value) : [];
    }

    if (supports.aliases) {
        payload.aliases = collectAliases(card);
    }

    if (supports.reasons) {
        const reasonsTextarea = collapse.querySelector('textarea[data-field="reasons"]');
        payload.reasons = reasonsTextarea ? parseReasons(reasonsTextarea.value) : [];
    }

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/commands/${commandName}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
            loaderMessage: `Saving ${command.label}...`
        });

        if (response?.command) {
            commandState.set(commandName, response.command);
            setCommandCard(response.command);
            closeCommandEditor();
        }
    } catch (error) {
        console.error(error);
        const feedback = collapse.querySelector('[data-feedback]');
        if (feedback) {
            feedback.textContent = error.message || 'Failed to save changes.';
            feedback.style.color = '#ff6384';
        }
    }
}

function handleUtilityCommandsClick(event) {
    const clearButton = event.target.closest('[data-selector-clear]');
    if (clearButton) {
        event.preventDefault();
        handleSelectorClearClick(clearButton);
        return;
    }

    const removeAliasButton = event.target.closest('button[data-action="remove-alias"]');
    if (removeAliasButton) {
        event.preventDefault();
        removeAlias(removeAliasButton);
        return;
    }

    const target = event.target.closest('button[data-action]');
    if (!target) return;

    const card = target.closest('.command-card');
    const editor = target.closest('[data-command-editor]');
    const commandName = card?.dataset.command || editor?.dataset.command;
    if (!commandName) return;
    const action = target.dataset.action;

    switch (action) {
        case 'toggle':
            handleCommandToggle(commandName);
            break;
        case 'edit':
            openCommandEditor(commandName);
            break;
        case 'cancel': {
            const command = commandState.get(commandName);
            if (editor) {
                closeCommandEditor();
            } else {
                resetCommandForm(card, command);
            }
            break;
        }
        case 'save':
            handleCommandSave(commandName, editor || card);
            break;
        case 'close-editor':
            closeCommandEditor();
            break;
        default:
            break;
    }
}

async function loadUtilityCommands() {
    const containers = getAllCommandContainers();
    if (!containers.length) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/commands`, {
            loaderMessage: 'Loading command controls...'
        });
        renderUtilityCommands(response?.commands || []);
    } catch (error) {
        console.error(error);
        const message = escapeHtml(error.message || 'Unable to load command data.');
        containers.forEach((container) => {
            container.innerHTML = `<div class="empty-state">${message}</div>`;
        });
    }
}

async function loadLoggingSettings() {
    if (!logSettingsContainer) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/logging`, {
            loaderMessage: 'Loading logging settings...'
        });
        renderLoggingModules(response?.logging || []);
    } catch (error) {
        console.error(error);
        const message = escapeHtml(error.message || 'Unable to load logging settings.');
        logSettingsContainer.innerHTML = `<div class="empty-state">${message}</div>`;
    }
}

function cloneColorsState(value = {}) {
    return {
        enabled: Boolean(value.enabled),
        channel: typeof value.channel === 'string' && value.channel.trim() ? value.channel.trim() : null,
        image: typeof value.image === 'string' && value.image.trim() ? value.image.trim() : null,
        shape: ['square', 'circle', 'hidden'].includes(String(value.shape).toLowerCase())
            ? String(value.shape).toLowerCase()
            : 'square'
    };
}

function setColorsFeedback(message = '', tone = 'neutral') {
    if (!colorsFeedback) return;
    colorsFeedback.textContent = message;
    colorsFeedback.classList.remove('success', 'error');
    if (tone === 'success' || tone === 'error') colorsFeedback.classList.add(tone);
}

function renderColorsChannelOptions() {
    if (!colorsChannelSelect) return;
    const channels = (guildResources.channels || [])
        .filter((channel) => [0, 5].includes(Number(channel.type)))
        .sort((a, b) => (a.position || 0) - (b.position || 0));
    const current = colorsState.channel;
    const options = ['<option value="">Select a channel</option>'];
    if (current && !channels.some((channel) => String(channel.id) === String(current))) {
        options.push(`<option value="${escapeHtml(current)}">Unknown channel (${escapeHtml(current)})</option>`);
    }
    options.push(...channels.map((channel) => `<option value="${escapeHtml(channel.id)}">#${escapeHtml(channel.name || channel.id)}</option>`));
    colorsChannelSelect.innerHTML = options.join('');
    colorsChannelSelect.value = current || '';
}

function renderColorsPreview() {
    if (!colorsPreviewStage || !colorsPreviewMarkers) return;
    const columns = 11;
    const boxSize = 55;
    const gap = 16;
    const padding = 20;
    const canvasWidth = 872;
    const previewRoles = (guildResources.roles || [])
        .filter((role) => /^\d{1,2}$/.test(String(role?.name || '')))
        .sort((a, b) => Number(a.name) - Number(b.name));
    // The worker only draws roles whose names are one or two digits. Use those
    // real roles when available; otherwise keep a small sample grid visible so
    // the administrator can preview the selected test color before resources
    // have loaded or before numeric roles exist in the guild.
    const roleNames = previewRoles.length
        ? previewRoles.map((role) => String(role.name))
        : Array.from({ length: 22 }, (_, index) => String(index + 1).padStart(2, '0'));
    const rows = Math.max(1, Math.ceil(roleNames.length / columns));
    const canvasHeight = padding * 2 + (rows * (boxSize + gap)) + 130;
    const totalWidth = columns * boxSize + ((columns - 1) * gap);
    const startX = (canvasWidth - totalWidth) / 2;
    const startY = 100;

    const hasImage = Boolean(colorsState.image);
    colorsPreviewStage.dataset.shape = colorsState.shape;
    colorsPreviewStage.style.setProperty('--colors-preview-ratio', `${canvasWidth} / ${canvasHeight}`);
    colorsPreviewPlaceholder.hidden = hasImage;
    colorsPreviewImage.hidden = !hasImage;
    if (hasImage && colorsPreviewImage.src !== colorsState.image) {
        colorsPreviewImage.src = colorsState.image;
    }
    if (!hasImage) {
        colorsPreviewImage.removeAttribute('src');
        if (colorsPreviewSize) colorsPreviewSize.textContent = 'Preview canvas · waiting for image';
    }
    colorsPreviewMarkers.hidden = colorsState.shape === 'hidden';
    colorsPreviewMarkers.innerHTML = roleNames.map((name, index) => {
        const x = startX + (index % columns) * (boxSize + gap);
        const y = startY + Math.floor(index / columns) * (boxSize + gap);
        return `<span class="colors-panel__preview-marker" style="--marker-color:${escapeHtml(colorsTestColor)};--marker-left:${(x / canvasWidth) * 100}%;--marker-top:${(y / canvasHeight) * 100}%;--marker-width:${(boxSize / canvasWidth) * 100}%;--marker-height:${(boxSize / canvasHeight) * 100}%">${escapeHtml(name)}</span>`;
    }).join('');
    colorsTestColorButtons.forEach((button) => {
        button.classList.toggle('is-selected', button.dataset.colorsTest === colorsTestColor);
    });
    if (colorsCustomTestInput && colorsCustomTestInput.value !== colorsTestColor) {
        colorsCustomTestInput.value = colorsTestColor;
    }
}

function renderColorsSettings() {
    if (!colorsPanel) return;
    renderColorsChannelOptions();
    if (colorsImageInput) colorsImageInput.value = colorsState.image || '';
    colorsShapeInputs.forEach((input) => {
        input.checked = input.value === colorsState.shape;
    });
    renderColorsPreview();
    if (colorsStatusLabel) {
        colorsStatusLabel.textContent = colorsState.enabled ? 'Color panel enabled' : 'Color panel disabled';
        colorsStatusLabel.classList.toggle('is-enabled', colorsState.enabled);
    }
    if (colorsToggleButton) {
        colorsToggleButton.textContent = colorsState.enabled ? 'Disable' : 'Enable';
        colorsToggleButton.classList.toggle('secondary', colorsState.enabled);
        colorsToggleButton.classList.toggle('primary', !colorsState.enabled);
    }
    const dirty = JSON.stringify(colorsState) !== JSON.stringify(colorsBaseline);
    if (colorsDirtyLabel) colorsDirtyLabel.textContent = dirty ? 'Unsaved changes' : 'Changes are saved to the worker immediately.';
    if (colorsSaveButton) colorsSaveButton.disabled = !dirty;
}

async function loadColorsSettings() {
    if (!colorsPanel) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/colors`, {
            loaderMessage: 'Loading color role settings...'
        });
        colorsState = cloneColorsState(response?.colors || COLORS_DEFAULT_STATE);
        colorsBaseline = cloneColorsState(colorsState);
        setColorsFeedback('');
    } catch (error) {
        console.error('[guild-dashboard] Failed to load color settings:', error);
        colorsState = { ...COLORS_DEFAULT_STATE };
        colorsBaseline = { ...COLORS_DEFAULT_STATE };
        setColorsFeedback(error.message || 'Unable to load color role settings.', 'error');
    }
    renderColorsSettings();
}

async function saveColorsSettings() {
    if (!colorsSaveButton) return;
    if (colorsState.enabled && !colorsState.channel) {
        setColorsFeedback('Choose a destination channel before enabling the color panel.', 'error');
        renderColorsSettings();
        return;
    }
    colorsSaveButton.disabled = true;
    setColorsFeedback('Saving color panel…');
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/colors`, {
            method: 'PUT',
            body: JSON.stringify(colorsState),
            headers: { 'Content-Type': 'application/json' },
            skipLoader: true
        });
        colorsState = cloneColorsState(response?.colors || colorsState);
        colorsBaseline = cloneColorsState(colorsState);
        renderColorsSettings();
        setColorsFeedback('Color panel saved and sent to the system worker.', 'success');
    } catch (error) {
        colorsSaveButton.disabled = false;
        setColorsFeedback(error.message || 'Unable to save color panel.', 'error');
    }
}

async function handleColorsUpload(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
        setColorsFeedback('Choose an image under 8 MB.', 'error');
        return;
    }
    try {
        setColorsFeedback('Uploading background image…');
        colorsState.image = await uploadEmbedMedia(file);
        renderColorsSettings();
        setColorsFeedback('Image uploaded. Save the color panel to publish it.', 'success');
    } catch (error) {
        setColorsFeedback(error.message || 'Image upload failed.', 'error');
    }
}

function handleColorsInput(event) {
    if (event.target.matches('[data-colors-channel]')) colorsState.channel = event.target.value || null;
    if (event.target.matches('[data-colors-image]')) colorsState.image = event.target.value.trim() || null;
    if (event.target.matches('[data-colors-shape]')) colorsState.shape = event.target.value;
    renderColorsSettings();
}

async function handleColorsToggle() {
    colorsState.enabled = !colorsState.enabled;
    renderColorsSettings();
    await saveColorsSettings();
}

async function loadWelcomeSettings() {
    if (!welcomeCanvasElement) return;
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/welcome`, {
            loaderMessage: 'Loading welcome settings...'
        });
        welcomeState = cloneWelcomeState(response?.welcome || WELCOME_DEFAULT_STATE);
        welcomeBaseline = cloneWelcomeState(response?.welcome || WELCOME_DEFAULT_STATE);
        welcomeDirty = false;
        setWelcomeFeedback('');
    } catch (error) {
        console.error(error);
        welcomeState = cloneWelcomeState(WELCOME_DEFAULT_STATE);
        welcomeBaseline = cloneWelcomeState(WELCOME_DEFAULT_STATE);
        setWelcomeFeedback(error.message || 'Unable to load welcome settings.', 'error');
    }

    renderWelcomeFormFields();
    renderWelcomeCanvas();
    if (welcomeProgressWrapper) {
        welcomeProgressWrapper.hidden = true;
    }
    refreshChangeBar();
}

function registerCommandContainer(container) {
    if (!container) return;
    container.addEventListener('click', handleUtilityCommandsClick);
    container.addEventListener('change', handleSelectorChange);
    container.addEventListener('input', handleSelectorSearch);
    container.addEventListener('focusin', handleSelectorFocusIn);
    container.addEventListener('focusout', handleSelectorFocusOut);
    container.addEventListener('keydown', handleSelectorKeydown);
    container.addEventListener('keydown', handleAliasKeydown);
    container.addEventListener('blur', handleAliasBlur, true);
}

async function loadGuildResources() {
    try {
        const response = await fetchJSON(`/api/guild/${guildId}/resources`, {
            loaderMessage: 'Loading guild resources...'
        });
        if (response?.resources) {
            guildResources.categories = Array.isArray(response.resources.categories) ? response.resources.categories : [];
            guildResources.channels = Array.isArray(response.resources.channels) ? response.resources.channels : [];
            guildResources.roles = Array.isArray(response.resources.roles) ? response.resources.roles : [];
            guildResources.emojis = Array.isArray(response.resources.emojis) ? response.resources.emojis : [];
            renderLevelingTable();
        }
    } catch (error) {
        console.warn('[guild-dashboard] Failed to load guild resources:', error.message);
        guildResources.categories = [];
        guildResources.channels = [];
        guildResources.roles = [];
        guildResources.emojis = [];
    }
}

function setActivePanel(panelId) {
    panels.forEach((panel) => {
        panel.style.display = panel.id === `panel-${panelId}` ? 'block' : 'none';
    });

    panelButtons.forEach((button) => {
        button.classList.toggle('active', button.dataset.panel === panelId);
    });
}

async function loadGuild() {
    try {
        overviewStats.innerHTML = '<div class="empty-state">Loading guild overview...</div>';

        const { guilds } = await fetchJSON('/api/guilds', { loaderMessage: 'Verifying access...' });
        const guildList = Array.isArray(guilds) ? guilds : [];
        const current = guildList.find((guild) => guild.id === guildId);

        if (!current) {
            window.location.href = '/dashboard';
            return;
        }

        renderGuildSwitcher(guildList, current.id);

        guildAvatar.src = buildGuildIconUrl(current.id, current.icon);
        guildName.textContent = current.name;

        const [{ overview }, configResponse, modulesResponse] = await Promise.all([
            fetchJSON(`/api/guild/${guildId}/overview`, { loaderMessage: 'Loading overview...' }),
            fetchJSON(`/api/guild/${guildId}/config`, { loaderMessage: 'Loading configuration...' }),
            fetchJSON(`/api/guild/${guildId}/modules`, { loaderMessage: 'Loading modules...' })
        ]);

        renderOverview(overview);

        const config = configResponse?.config ?? {};
    const ownerSnapshot = cloneOwnerAccessState(config.protections || {});
    ownerAccessBaseline = cloneOwnerAccessState(ownerSnapshot);
    ownerAccessState = cloneOwnerAccessState(ownerSnapshot);
    renderOwnerAccessPanel();
    setOwnerAccessFeedback('');

        const prefixFromConfig = normalizePrefix(config.prefix);
        guildPrefix.textContent = `Prefix: ${prefixFromConfig}`;
        prefixInput.value = prefixFromConfig;
        setOriginalPrefix(prefixFromConfig);
        if (prefixStatus) {
            prefixStatus.style.display = 'none';
            prefixStatus.textContent = '';
        }

        // Modules currently display placeholders, but we could use modulesResponse for future updates
        console.debug('[guild modules]', modulesResponse?.modules);
    } catch (error) {
        console.error(error);
        overviewStats.innerHTML = `<div class="empty-state">${error.message || 'Unable to load guild data.'}</div>`;
        renderGuildSwitcher([], '');
    }
}

async function savePrefix() {
    if (!prefixInput) return;

    const value = prefixInput.value.trim();
    if (!value) {
        if (prefixStatus) {
            prefixStatus.style.display = 'inline-flex';
            prefixStatus.textContent = 'Prefix is required';
            prefixStatus.style.background = 'rgba(255, 99, 132, 0.15)';
            prefixStatus.style.color = '#ff6384';
        }
        return;
    }

    const candidatePrefix = normalizePrefix(value);
    if (candidatePrefix === originalPrefix) {
        if (prefixStatus) {
            prefixStatus.style.display = 'none';
            prefixStatus.textContent = '';
        }
        toggleChangeBar(false);
        return;
    }

    try {
        const response = await fetchJSON(`/api/guild/${guildId}/settings/prefix`, {
            method: 'PUT',
            body: JSON.stringify({ prefix: value }),
            loaderMessage: 'Saving prefix...'
        });
        const prefix = normalizePrefix(response?.prefix ?? value);
        guildPrefix.textContent = `Prefix: ${prefix}`;
        prefixInput.value = prefix;
        if (prefixStatus) {
            prefixStatus.style.display = 'inline-flex';
            prefixStatus.textContent = 'Prefix updated successfully';
            prefixStatus.style.background = 'rgba(67, 209, 125, 0.15)';
            prefixStatus.style.color = 'var(--success)';
        }
        setOriginalPrefix(prefix);
    } catch (error) {
        if (prefixStatus) {
            prefixStatus.style.display = 'inline-flex';
            prefixStatus.textContent = error.message || 'Failed to update prefix';
            prefixStatus.style.background = 'rgba(255, 99, 132, 0.15)';
            prefixStatus.style.color = '#ff6384';
        }
    }
}

async function applyPendingChanges() {
    const tasks = [];

    if (isPrefixDirty()) {
        tasks.push(savePrefix());
    }

    if (isLoggingDirty()) {
        tasks.push(saveLoggingChanges());
    }

    if (isWelcomeDirty()) {
        tasks.push(saveWelcomeChanges());
    }

    if (isNewAccountsDirty()) {
        tasks.push(saveNewAccountsChanges());
    }

    if (isOwnerAccessDirty()) {
        tasks.push(saveOwnerAccessChanges());
    }

    if (isProtectionDirty()) {
        tasks.push(saveProtectionChanges());
    }

    if (isRoleSettingsDirty() || isRoleReasonsDirty()) {
        tasks.push(saveRoleSettingsChanges());
    }

    if (isLevelingDirty()) {
        tasks.push(saveLevelingRoleChanges());
    }

    if (!tasks.length) {
        toggleChangeBar(false);
        return;
    }

    await Promise.allSettled(tasks);
    refreshChangeBar();
}

panelButtons.forEach((button) => {
    button.addEventListener('click', () => {
        setActivePanel(button.dataset.panel);
    });
});

const activeCommandContainers = getAllCommandContainers();
activeCommandContainers.forEach(registerCommandContainer);

const selectorContainers = getAllSelectorContainers();

if (selectorContainers.length) {
    document.addEventListener('pointerdown', handleDocumentPointerDown);
}

if (roleSettingsContainer) {
    roleSettingsContainer.addEventListener('click', handleRoleSettingsClick);
    roleSettingsContainer.addEventListener('change', handleRoleOptionChange);
    roleSettingsContainer.addEventListener('change', handleRoleSettingsSelectChange);
    roleSettingsContainer.addEventListener('focusin', handleSelectorFocusIn);
    roleSettingsContainer.addEventListener('focusout', handleSelectorFocusOut);
    roleSettingsContainer.addEventListener('keydown', handleSelectorKeydown);
}

if (roleReasonsContainer) {
    roleReasonsContainer.addEventListener('click', handleRoleReasonsClick);
    roleReasonsContainer.addEventListener('input', handleRoleReasonsInput);
    roleReasonsContainer.addEventListener('change', handleRoleReasonsChange);
}

if (embedPanel) {
    embedPanel.addEventListener('click', handleEmbedPanelClick);
}

function openApplicationPanelEmbedModal() {
    if (!applicationPanelDraft) return;
    ensureReplyEmbedModal();
    replyEmbedModalPath = '__application-panel__';
    replyEmbedDraft = normalizeReplyEmbed(applicationPanelDraft.embed || {});
    renderReplyEmbedEditor();
    const title = replyEmbedModalEl?.querySelector('.ticket-embed-modal__title');
    const hint = replyEmbedModalEl?.querySelector('.ticket-embed-modal__hint');
    if (title) title.textContent = 'Edit panel welcome embed';
    if (hint) hint.textContent = 'Build the welcome message shown before members choose an application.';
    replyEmbedModalEl?.removeAttribute('hidden');
    document.body.classList.add('ticket-embed-modal-open');
}

if (applicationFormsPanel) { applicationFormsPanel.addEventListener('click', handleApplicationFormClick); applicationFormsPanel.addEventListener('click', handleApplicationMediaClick); applicationFormsPanel.addEventListener('click', handleApplicationEmbedFieldClick); applicationFormsPanel.addEventListener('input', handleApplicationFormInput); applicationFormsPanel.addEventListener('change', handleApplicationFormInput); applicationFormsPanel.addEventListener('change', (event) => { if (event.target.matches('[data-embed-upload-input]')) handleApplicationMediaUploadInput(event); }); applicationFormsPanel.addEventListener('click', (event) => { if (event.target.closest('[data-form-action="new"]')) setApplicationWorkspaceTab('forms'); const button = event.target.closest('[data-form-panel-edit]'); if (!button) return; const form = applicationFormsState.find((item) => item.id === button.dataset.formPanelEdit); if (form) { applicationFormDraft = JSON.parse(JSON.stringify(form)); setApplicationWorkspaceTab('forms'); renderApplicationFormsList(); renderApplicationFormEditor(); } }); }
applicationFormsPanel?.addEventListener('click', async (event) => { if (event.target.closest('[data-panel-action="new"]')) { applicationPanelDraft = newApplicationPanel(); setApplicationWorkspaceTab('panels'); renderApplicationPanelEditor(); return; } });
applicationFormsList?.addEventListener('click', async (event) => { const edit = event.target.closest('[data-form-list-edit]'); const remove = event.target.closest('[data-form-list-delete]'); if (edit) { const form = applicationFormsState.find((item) => item.id === edit.dataset.formListEdit); if (form) { applicationFormDraft = JSON.parse(JSON.stringify(form)); setApplicationWorkspaceTab('forms'); renderApplicationFormsList(); renderApplicationFormEditor(); } } if (remove) { event.stopPropagation(); if (!confirm('Delete this application form and its submissions?')) return; await fetchJSON(`/api/guild/${guildId}/application-forms/${remove.dataset.formListDelete}`, { method: 'DELETE' }); applicationFormDraft = null; await loadApplicationForms(); } });
document.querySelector('[data-application-panels-list]')?.addEventListener('click', async (event) => { const edit = event.target.closest('[data-panel-edit]'); const remove = event.target.closest('[data-panel-delete]'); const publish = event.target.closest('[data-panel-publish]'); if (edit) { const panel = applicationPanelsState.find((item) => item.id === edit.dataset.panelEdit); applicationPanelDraft = panel ? JSON.parse(JSON.stringify(panel)) : null; renderApplicationPanelEditor(); } if (remove) { if (!confirm('Delete this application panel?')) return; await fetchJSON(`/api/guild/${guildId}/application-panels/${remove.dataset.panelDelete}`, { method: 'DELETE' }); applicationPanelDraft = null; await loadApplicationPanels(); } if (publish) { try { await fetchJSON(`/api/guild/${guildId}/application-panels/${publish.dataset.panelPublish}/publish`, { method: 'POST' }); alert('Application panel published or updated in Discord.'); await loadApplicationPanels(); } catch (error) { alert(error.message || 'Unable to publish application panel.'); } } });
applicationPanelEditor?.addEventListener('input', handleApplicationPanelInput);
applicationPanelEditor?.addEventListener('change', handleApplicationPanelInput);
applicationPanelEditor?.addEventListener('click', async (event) => {
    const emojiTrigger = event.target.closest('[data-panel-emoji-picker]');
    if (emojiTrigger) {
        event.preventDefault();
        event.stopPropagation();
        openApplicationPanelEmojiPicker(emojiTrigger.dataset.panelEmojiPicker, emojiTrigger);
        return;
    }
    if (event.target.closest('[data-panel-edit-embed]')) { openApplicationPanelEmbedModal(); return; }
    if (event.target.closest('[data-panel-save]')) { await saveApplicationPanel(); return; }
    if (event.target.closest('[data-panel-publish]')) {
        try {
            // Publish must use the current editor values. Previously existing
            // panels skipped this save, so a newly chosen button colour was
            // sent with the stale style stored in the database.
            await saveApplicationPanel();
            await fetchJSON(`/api/guild/${guildId}/application-panels/${applicationPanelDraft.id}/publish`, { method: 'POST' });
            alert('Application panel published or updated in Discord.');
            await loadApplicationPanels();
        } catch (error) {
            alert(error.message || 'Unable to publish application panel.');
        }
    }
});
applicationTabButtons.forEach((button) => button.addEventListener('click', () => setApplicationWorkspaceTab(button.dataset.applicationTab)));
applicationSubmissionForm?.addEventListener('change', loadApplicationSubmissions); applicationSubmissionStatus?.addEventListener('change', loadApplicationSubmissions); document.querySelector('[data-submissions-refresh]')?.addEventListener('click', loadApplicationSubmissions);

if (embedEditorContainer) {
    embedEditorContainer.addEventListener('input', handleEmbedPanelInput);
    embedEditorContainer.addEventListener('change', handleEmbedPanelChange);
}

embedSendBuilderSelect?.addEventListener('change', () => setEmbedSendFeedback(''));
embedSendChannelSelect?.addEventListener('change', () => setEmbedSendFeedback(''));

if (protectionGrid) {
    protectionGrid.addEventListener('click', handleProtectionClick);
    protectionGrid.addEventListener('change', handleProtectionChange);
}

if (logSettingsContainer) {
    logSettingsContainer.addEventListener('click', handleLoggingClick);
    logSettingsContainer.addEventListener('change', handleLogChange);
    logSettingsContainer.addEventListener('input', handleLogInput);
    logSettingsContainer.addEventListener('blur', handleLogBlur, true);
}

colorsPanel?.addEventListener('input', handleColorsInput);
colorsPanel?.addEventListener('change', (event) => {
    if (event.target.matches('[data-colors-upload]')) {
        handleColorsUpload(event);
        return;
    }
    handleColorsInput(event);
});
colorsUploadTrigger?.addEventListener('click', () => colorsImageUpload?.click());
colorsPreviewImage?.addEventListener('load', () => {
    if (!colorsPreviewSize) return;
    const width = colorsPreviewImage.naturalWidth;
    const height = colorsPreviewImage.naturalHeight;
    colorsPreviewSize.textContent = width && height
        ? `Original image · ${width} × ${height}px`
        : 'Preview canvas · image loaded';
});
colorsPreviewImage?.addEventListener('error', () => {
    if (colorsPreviewSize) colorsPreviewSize.textContent = 'Image could not be previewed';
});
colorsTestColorButtons.forEach((button) => button.addEventListener('click', () => {
    colorsTestColor = button.dataset.colorsTest || colorsTestColor;
    renderColorsPreview();
}));
colorsCustomTestInput?.addEventListener('input', () => {
    colorsTestColor = colorsCustomTestInput.value || colorsTestColor;
    renderColorsPreview();
});
colorsClearImageButton?.addEventListener('click', () => {
    colorsState.image = null;
    renderColorsSettings();
    setColorsFeedback('Background image removed. Save to apply the change.', 'success');
});
colorsToggleButton?.addEventListener('click', handleColorsToggle);
colorsSaveButton?.addEventListener('click', saveColorsSettings);

welcomeToggleButton?.addEventListener('click', handleWelcomeToggle);
welcomeChannelSelect?.addEventListener('change', handleWelcomeChannelChange);
welcomeTitleInput?.addEventListener('input', handleWelcomeTitleInput);
welcomeTitleColorInput?.addEventListener('input', handleWelcomeTitleColorChange);
welcomeUsernameColorInput?.addEventListener('input', handleWelcomeUsernameColorChange);
welcomeMessageInput?.addEventListener('input', handleWelcomeMessageInput);
welcomeUploadTrigger?.addEventListener('click', handleWelcomeUploadTrigger);
welcomeUploadInput?.addEventListener('change', handleWelcomeUpload);
welcomeResetButton?.addEventListener('click', handleWelcomeResetLayout);
document.querySelector('[data-welcome-center]')?.addEventListener('click', handleWelcomeCenterText);
welcomePanel?.addEventListener('click', (event) => {
    const mode = event.target.closest('[data-welcome-mode]')?.dataset.welcomeMode;
    if (mode) {
        handleWelcomeModeChange(mode);
        return;
    }
    const action = event.target.closest('[data-welcome-embed-action]');
    if (action) handleWelcomeEmbedAction(action.dataset.welcomeEmbedAction, Number(action.dataset.fieldIndex));
    const upload = event.target.closest('[data-welcome-embed-upload]');
    if (upload) welcomePanel.querySelector(`[data-welcome-embed-upload-input="${upload.dataset.welcomeEmbedUpload}"]`)?.click();
});
welcomePanel?.addEventListener('input', handleWelcomeEmbedInput);
welcomePanel?.addEventListener('change', (event) => {
    if (event.target.matches('[data-welcome-embed-upload-input]')) {
        handleWelcomeEmbedUpload(event.target);
        return;
    }
    if (!event.target.closest('[data-welcome-embed-field]')) return;
    handleWelcomeEmbedInput(event);
    renderWelcomeEmbedEditor();
});
welcomePanel?.addEventListener('blur', (event) => {
    if (event.target.closest('[data-welcome-embed-field]')) renderWelcomeEmbedEditor();
}, true);

ownerModeInputs.forEach((input) => {
    if (input instanceof HTMLElement) {
        input.addEventListener('change', handleOwnerModeChange);
    }
});
ownerAllowsInput?.addEventListener('input', handleOwnerAllowsInput);
ownerAdminsInput?.addEventListener('input', handleOwnerAdminsInput);
ownerGuardToggle?.addEventListener('change', handleOwnerGuardChange);
ownerSaveButton?.addEventListener('click', handleOwnerAccessSave);
ownerResetButton?.addEventListener('click', handleOwnerAccessReset);
levelingToggleButton?.addEventListener('click', handleLevelingToggleClick);
levelingAddButton?.addEventListener('click', handleLevelingAddClick);
levelingTableWrapper?.addEventListener('change', handleLevelingTableChange);
levelingTableWrapper?.addEventListener('change', handleLevelingRoleSelectChange);
levelingTableWrapper?.addEventListener('click', handleLevelingTableClick);
levelingTableWrapper?.addEventListener('focusin', handleSelectorFocusIn);
levelingTableWrapper?.addEventListener('focusout', handleSelectorFocusOut);
levelingTableWrapper?.addEventListener('keydown', handleSelectorKeydown);

prefixInput?.addEventListener('input', refreshChangeBar);
prefixInput?.addEventListener('change', refreshChangeBar);

changeCancel?.addEventListener('click', (event) => {
    event.preventDefault();
    if (prefixInput) {
        prefixInput.value = originalPrefix;
    }
    if (guildPrefix) {
        guildPrefix.textContent = `Prefix: ${originalPrefix}`;
    }
    if (prefixStatus) {
        prefixStatus.style.display = 'none';
        prefixStatus.textContent = '';
    }
    resetLoggingChanges();
    resetWelcomeChanges();
    resetNewAccountsChanges();
    resetProtectionChanges();
    resetLevelingChanges();
    resetRoleSettingsChanges();
    resetOwnerAccessChanges();
    refreshChangeBar();
});

changeSave?.addEventListener('click', async (event) => {
    event.preventDefault();
    await applyPendingChanges();
});

prefixSave?.addEventListener('click', (event) => {
    event.preventDefault();
    savePrefix();
});

guildBack?.addEventListener('click', () => {
    window.location.href = '/dashboard';
});

(async () => {
    await bootstrapGlobal({ route: 'dashboard', requireAuth: true });
    await loadGuild();
    await loadGuildResources();
    await loadEmbedBuilders();
    await loadApplicationForms();
    await Promise.all([
        loadUtilityCommands(),
        loadColorsSettings(),
        loadLoggingSettings(),
        loadWelcomeSettings(),
        loadNewAccountsSettings(),
        loadProtectionSettings(),
        loadRoleSettings(),
        loadLevelingRoles()
    ]);
applicationFormEditor?.addEventListener('input', (event) => {
    const filter = event.target.closest('[data-role-filter]');
    if (!filter) return;
    const query = filter.value.trim().toLowerCase();
    applicationFormEditor.querySelectorAll(`[data-role-option-list="${filter.dataset.roleFilter}"] [data-role-option]`).forEach((option) => { option.hidden = Boolean(query) && !option.dataset.roleName.includes(query); });
});
applicationFormEditor?.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-role-toggle]');
    if (toggle) {
        const picker = toggle.closest('[data-role-picker]');
        const field = picker?.dataset.rolePicker;
        if (!field) return;
        if (applicationRolePickerOpen.has(field)) {
            applicationRolePickerOpen.delete(field);
        } else {
            applicationRolePickerOpen.clear();
            applicationRolePickerOpen.add(field);
        }
        renderApplicationFormEditor();
        return;
    }
    const clear = event.target.closest('[data-role-clear]');
    const option = event.target.closest('[data-role-option]');
    if (clear && applicationFormDraft) { applicationRolePickerOpen.add(clear.dataset.roleClear); setApplicationFormValue(clear.dataset.roleClear, []); renderApplicationFormEditor(); return; }
    if (!option || !applicationFormDraft) return;
    const picker = option.closest('[data-role-picker]');
    const field = picker?.dataset.rolePicker;
    if (field) applicationRolePickerOpen.add(field);
    const current = new Set(applicationFormDraft[field] || []);
    current.has(option.dataset.roleOption) ? current.delete(option.dataset.roleOption) : current.add(option.dataset.roleOption);
    setApplicationFormValue(field, [...current]);
    renderApplicationFormEditor();
});
applicationFormsList?.addEventListener('click', (event) => {
    if (event.target.closest('[data-form-list-edit], [data-form-action="new"]')) applicationFormsList.hidden = true;
});
applicationFormEditor?.addEventListener('click', (event) => {
    if (!event.target.closest('[data-form-action="back-to-forms"]')) return;
    applicationFormDraft = null;
    applicationFormsList.hidden = false;
    renderApplicationFormsList();
    renderApplicationFormEditor();
});

})();
