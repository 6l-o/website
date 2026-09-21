const mongoose = require('mongoose');
const SystemModel = require('../../models/system');
const ApplicationSubmission = require('../../models/applicationSubmission');
const { broadcastGuildUpdate, broadcastApplicationState } = require('./wsNotifier');
const { getSystemAssignmentForGuild } = require('./botTokenService');
const {
    getGuildWithToken,
    createChannelWebhookWithToken,
    sendOrRecoverWebhookMessage
} = require('../lib/discordApi');

const MAX_FORMS = 32;
const MAX_PANELS = 32;
// Discord modals accept a maximum of five labeled input/select components.
const MAX_QUESTIONS = 5;
const MAX_OPTIONS = 25;
const TYPES = new Set(['short', 'paragraph', 'dropdown', 'multi']);
const BUTTON_STYLE_CODES = Object.freeze({ primary: 1, secondary: 2, success: 3, danger: 4 });

const text = (value, max = 2000) => String(value ?? '').trim().slice(0, max);
const ids = (value) => [...new Set((Array.isArray(value) ? value : []).map((item) => text(item, 64)).filter(Boolean))];
const documentId = (value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') {
        if (value.$oid) return String(value.$oid);
        if (typeof value.toHexString === 'function') return value.toHexString();
        const binary = value.id || value.buffer;
        if (Buffer.isBuffer(binary) && binary.length === 12) return binary.toString('hex');
        if (ArrayBuffer.isView(binary) && binary.byteLength === 12) {
            return Buffer.from(binary.buffer, binary.byteOffset, binary.byteLength).toString('hex');
        }
        if (Array.isArray(binary) && binary.length === 12) return Buffer.from(binary).toString('hex');
    }
    return String(value);
};

function sanitizeEmbed(embed = {}) {
    const color = text(embed.color || '#5865f2', 7);
    return {
        enabled: Boolean(embed.enabled),
        title: text(embed.title, 256),
        description: text(embed.description, 4096),
        color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#5865f2',
        footerText: text(embed.footerText, 2048),
        footerIcon: text(embed.footerIcon, 500),
        authorName: text(embed.authorName, 256),
        authorIcon: text(embed.authorIcon, 500),
        thumbnail: text(embed.thumbnail, 500),
        image: text(embed.image, 500),
        fields: (Array.isArray(embed.fields) ? embed.fields : []).slice(0, 25).map((field) => ({
            name: text(field?.name, 256),
            value: text(field?.value, 1024),
            inline: Boolean(field?.inline)
        })).filter((field) => field.name || field.value)
    };
}

function sanitizeMessage(message = {}) {
    return { enabled: message.enabled !== false, content: text(message.content, 2000) };
}

function sanitizePanelEmojis(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
    return Object.fromEntries(Object.entries(input).slice(0, MAX_OPTIONS).flatMap(([formId, emoji]) => {
        const id = text(emoji?.id, 64);
        const name = text(emoji?.name, 100);
        return formId && id && name ? [[text(formId, 64), { id, name, animated: Boolean(emoji?.animated) }]] : [];
    }));
}

function replaceFormAliases(value, form, guildName = '') {
    const closeDate = form?.closeAt ? new Date(form.closeAt) : null;
    const closeUnix = closeDate && Number.isFinite(closeDate.getTime()) ? Math.floor(closeDate.getTime() / 1000) : null;
    const closeTime = closeUnix ? `<t:${closeUnix}:F>` : 'not specified';
    const closeRelative = closeUnix ? `<t:${closeUnix}:R>` : 'not specified';
    return String(value || '')
        .replaceAll('[servername]', guildName || '')
        .replaceAll('[closetime]', closeTime)
        .replaceAll('[closetime:relative]', closeRelative)
        .replaceAll('[closetime:R]', closeRelative)
        .replaceAll('[closetime:full]', closeTime)
        .replaceAll('[closetime:F]', closeTime)
        .replaceAll('[form]', form.name || 'Application')
        .replaceAll('[user]', '@applicant');
}

function buildApplicationEmbedPayload(form, guildName = '') {
    const config = form.embed || {};
    if (!config.enabled || (!config.title && !config.description && !config.footerText && !config.authorName && !config.image && !config.thumbnail && !config.fields?.length)) return null;
    const embed = { color: parseInt(String(config.color || '#5865f2').replace('#', ''), 16) || 0x5865f2 };
    if (config.title) embed.title = replaceFormAliases(config.title, form, guildName);
    if (config.description) embed.description = replaceFormAliases(config.description, form, guildName);
    if (config.authorName || config.authorIcon) embed.author = { name: replaceFormAliases(config.authorName || 'Application', form, guildName), ...(config.authorIcon ? { icon_url: config.authorIcon } : {}) };
    if (config.thumbnail) embed.thumbnail = { url: config.thumbnail };
    if (config.image) embed.image = { url: config.image };
    if (config.footerText || config.footerIcon) embed.footer = { text: replaceFormAliases(config.footerText || 'Application', form, guildName), ...(config.footerIcon ? { icon_url: config.footerIcon } : {}) };
    if (Array.isArray(config.fields) && config.fields.length) embed.fields = config.fields.slice(0, 25).map((field) => ({ name: replaceFormAliases(field.name || 'Field', form, guildName), value: replaceFormAliases(field.value || '\u200b', form, guildName), inline: Boolean(field.inline) }));
    return embed;
}

function buildApplicationComponents(form) {
    const formId = documentId(form._id || form.id);
    const customId = `appform:start:${formId}`;
    if (form.trigger?.type === 'select') return [{ type: 1, components: [{ type: 3, custom_id: customId, placeholder: text(form.trigger.placeholder || 'Choose an application', 150), options: [{ label: text(form.name || 'Application', 100), value: formId }] }] }];
    return [{ type: 1, components: [{ type: 2, custom_id: customId, label: text(form.trigger?.label || 'Apply now', 80), style: 1 }] }];
}

function sanitizePanel(input = {}) {
    return {
        name: text(input.name || 'New application panel', 100),
        channelId: text(input.channelId, 64) || null,
        style: input.style === 'select' ? 'select' : 'button',
        placeholder: text(input.placeholder || 'Select an application...', 150),
        formIds: ids(input.formIds).slice(0, 25),
        formEmojis: sanitizePanelEmojis(input.formEmojis),
        formButtonStyles: sanitizePanelButtonStyles(input.formButtonStyles),
        message: sanitizeMessage(input.message),
        embed: sanitizeEmbed(input.embed),
        lastMessage: input.lastMessage || {}
    };
}

function sanitizePanelButtonStyles(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
    return Object.fromEntries(
        Object.entries(input)
            .filter(([formId, style]) => text(formId, 64) && Object.prototype.hasOwnProperty.call(BUTTON_STYLE_CODES, String(style)))
            .slice(0, 25)
            .map(([formId, style]) => [text(formId, 64), String(style)])
    );
}

function getGuildIconUrl(guild) {
    const guildId = text(guild?.id, 64);
    const iconHash = text(guild?.icon, 128);
    if (!guildId || !iconHash) return undefined;
    const extension = iconHash.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/icons/${guildId}/${iconHash}.${extension}?size=128`;
}

function sanitizeQuestion(question = {}, index) {
    const type = TYPES.has(question.type) ? question.type : 'short';
    const options = (Array.isArray(question.options) ? question.options : [])
        .slice(0, MAX_OPTIONS)
        .map((option, optionIndex) => ({
            label: text(option?.label || option?.value || `Option ${optionIndex + 1}`, 100),
            value: text(option?.value || option?.label || `option-${optionIndex + 1}`, 100)
        }))
        .filter((option) => option.label && option.value);
    const maxValues = Math.max(1, Math.min(25, Number.parseInt(question.maxValues, 10) || (type === 'multi' ? 2 : 1)));
    return {
        id: text(question.id, 64) || undefined,
        label: text(question.label || `Question ${index + 1}`, 256),
        description: text(question.description, 4000),
        type,
        required: question.required !== false,
        options,
        minValues: type === 'multi' ? Math.max(0, Math.min(maxValues, Number.parseInt(question.minValues, 10) || 1)) : 1,
        maxValues: type === 'multi' || type === 'dropdown' ? maxValues : 1
    };
}

function sanitizeForm(input = {}) {
    const triggerType = input.trigger?.type === 'select' ? 'select' : 'button';
    const questions = (Array.isArray(input.questions) ? input.questions : [])
        .slice(0, MAX_QUESTIONS)
        .map(sanitizeQuestion);
    for (const question of questions) {
        if ((question.type === 'dropdown' || question.type === 'multi') && !question.options.length) {
            throw new Error(`Question "${question.label}" needs at least one option.`);
        }
    }
    return {
        name: text(input.name || 'New application form', 100),
        enabled: Boolean(input.enabled),
        trigger: {
            type: triggerType,
            label: text(input.trigger?.label || 'Apply now', 80),
            placeholder: text(input.trigger?.placeholder || 'Choose an application', 150)
        },
        channelId: text(input.channelId, 64) || null,
        logChannelId: text(input.logChannelId, 64) || null,
        acceptLogChannelId: text(input.acceptLogChannelId, 64) || null,
        rejectLogChannelId: text(input.rejectLogChannelId, 64) || null,
        applicantRoleIds: ids(input.applicantRoleIds),
        reviewerRoleIds: ids(input.reviewerRoleIds),
        acceptanceRoleIds: ids(input.acceptanceRoleIds),
        allowMultiple: Boolean(input.allowMultiple),
        closeAt: (() => {
            if (!input.closeAt) return null;
            const closeAt = new Date(input.closeAt);
            return Number.isFinite(closeAt.getTime()) ? closeAt : null;
        })(),
        questions,
        message: sanitizeMessage(input.message),
        embed: sanitizeEmbed(input.embed),
        onSubmit: sanitizeMessage(input.onSubmit),
        onAccept: sanitizeMessage(input.onAccept),
        onReject: sanitizeMessage(input.onReject)
    };
}

async function getGuildApplicationForms(guildId) {
    const doc = await SystemModel.findOne({ guildId }, { applicationForms: 1 }).lean();
    return Array.isArray(doc?.applicationForms) ? doc.applicationForms : [];
}

async function getGuildApplicationPanels(guildId) {
    const doc = await SystemModel.findOne({ guildId }, { applicationPanels: 1 }).lean();
    return Array.isArray(doc?.applicationPanels) ? doc.applicationPanels : [];
}

async function broadcastApplicationConfig(guildId) {
    const [applicationForms, applicationPanels] = await Promise.all([
        getGuildApplicationForms(guildId),
        getGuildApplicationPanels(guildId)
    ]);
    return broadcastApplicationState(guildId, applicationForms, applicationPanels);
}

// Compatibility helpers: every forms/panels mutation now refreshes both
// caches in the worker from the same database snapshot.
const broadcastForms = broadcastApplicationConfig;
const broadcastPanels = broadcastApplicationConfig;

async function createGuildApplicationPanel(guildId, input) {
    const doc = await SystemModel.findOne({ guildId });
    if (!doc) throw new Error('Guild configuration was not found.');
    if (!Array.isArray(doc.applicationPanels)) doc.applicationPanels = [];
    if (doc.applicationPanels.length >= MAX_PANELS) throw new Error(`A guild can have at most ${MAX_PANELS} application panels.`);
    const panel = doc.applicationPanels.create(sanitizePanel(input));
    doc.applicationPanels.push(panel);
    await doc.save();
    await broadcastPanels(guildId);
    return panel.toObject();
}

async function updateGuildApplicationPanel(guildId, panelId, input) {
    const doc = await SystemModel.findOne({ guildId });
    const panel = doc?.applicationPanels?.id(panelId);
    if (!panel) throw new Error('Application panel was not found.');
    const sanitized = sanitizePanel({ ...panel.toObject(), ...input });
    Object.assign(panel, sanitized);
    await doc.save();
    await broadcastPanels(guildId);
    return panel.toObject();
}

async function deleteGuildApplicationPanel(guildId, panelId) {
    const doc = await SystemModel.findOne({ guildId });
    const panel = doc?.applicationPanels?.id(panelId);
    if (!panel) throw new Error('Application panel was not found.');
    doc.applicationPanels.pull(panelId);
    await doc.save();
    await broadcastPanels(guildId);
    return { deleted: true };
}

function getSafePanelEmoji(panel, formId, guild) {
    const stored = panel?.formEmojis?.[String(formId)];
    if (!stored?.id) return null;
    const liveEmoji = Array.isArray(guild?.emojis) ? guild.emojis.find((emoji) => String(emoji?.id) === String(stored.id)) : null;
    if (!liveEmoji?.id || !liveEmoji?.name) return null;
    return { id: String(liveEmoji.id), name: String(liveEmoji.name), animated: Boolean(liveEmoji.animated) };
}

function buildPanelComponents(panel, forms, guild) {
    const panelFormIds = (Array.isArray(panel.formIds) ? panel.formIds : []).map(documentId);
    const selectedForms = forms.filter((form) => panelFormIds.includes(documentId(form._id || form.id)));
    if (panel.style === 'select') return selectedForms.length ? [{ type: 1, components: [{ type: 3, custom_id: `appform:panel:${documentId(panel._id || panel.id)}`, placeholder: panel.placeholder || 'Select an application...', options: selectedForms.slice(0, 25).map((form) => { const formId = documentId(form._id || form.id); const emoji = getSafePanelEmoji(panel, formId, guild); return { label: text(form.name || 'Application', 100), value: formId, ...(emoji ? { emoji } : {}) }; }) }] }] : [];
    const buttons = selectedForms.slice(0, 25).map((form) => {
        const formId = documentId(form._id || form.id);
        const emoji = getSafePanelEmoji(panel, formId, guild);
        const buttonStyle = BUTTON_STYLE_CODES[panel.formButtonStyles?.[formId]] || BUTTON_STYLE_CODES.primary;
        return { type: 2, custom_id: `appform:start:${formId}`, label: text(form.name || 'Apply', 80), style: buttonStyle, ...(emoji ? { emoji } : {}) };
    });
    const rows = [];
    for (let index = 0; index < buttons.length; index += 5) rows.push({ type: 1, components: buttons.slice(index, index + 5) });
    return rows;
}

async function sendGuildApplicationPanel(guildId, panelId) {
    const systemAssignment = await getSystemAssignmentForGuild(guildId);
    const botToken = systemAssignment?.token;
    if (!botToken) throw new Error('No system bot token is assigned to this guild.');
    const doc = await SystemModel.findOne({ guildId });
    const panel = doc?.applicationPanels?.id(panelId);
    if (!panel) throw new Error('Application panel was not found.');
    if (!panel.channelId) throw new Error('Choose a panel channel before publishing it.');
    const panelFormIds = (Array.isArray(panel.formIds) ? panel.formIds : []).map(documentId);
    const forms = (doc.applicationForms || []).filter((form) => panelFormIds.includes(documentId(form._id || form.id)));
    if (!forms.length) throw new Error('Select at least one application form for this panel.');
    const guild = await getGuildWithToken(botToken, guildId);
    if (!guild) throw new Error('The assigned system bot cannot access this guild.');
    let webhookId = panel.lastMessage?.webhookId || null;
    let webhookToken = panel.lastMessage?.webhookToken || null;
    let messageId = panel.lastMessage?.messageId || null;
    if (!webhookId || !webhookToken || panel.lastMessage?.channelId !== panel.channelId) {
        const webhook = await createChannelWebhookWithToken(botToken, panel.channelId, `Vice Applications · ${panel.name || 'Panel'}`);
        webhookId = webhook.id;
        webhookToken = webhook.token;
        messageId = null;
    }
    const aliasSource = { ...panel.toObject(), closeAt: forms[0]?.closeAt || null };
    const embed = buildApplicationEmbedPayload(aliasSource, guild.name);
    const content = panel.message?.enabled === false ? undefined : replaceFormAliases(panel.message?.content, aliasSource, guild.name) || undefined;
    if (!content && !embed) throw new Error('Add a welcome message or enable the panel embed before publishing.');
    const payload = { content, embeds: embed ? [embed] : [], components: buildPanelComponents(panel, forms, guild), username: guild.name || 'Vice Store', avatar_url: getGuildIconUrl(guild) };
    const delivery = await sendOrRecoverWebhookMessage({
        webhookId,
        webhookToken,
        messageId,
        payload,
        createWebhook: () => createChannelWebhookWithToken(botToken, panel.channelId, `Vice Applications · ${panel.name || 'Panel'}`)
    });
    webhookId = delivery.webhookId;
    webhookToken = delivery.webhookToken;
    messageId = delivery.messageId;
    panel.lastMessage = { channelId: panel.channelId, webhookId, webhookToken, messageId, lastSentAt: new Date() };
    await doc.save();
    // Publishing can be the first action after editing a form. Refresh both
    // worker caches so button clicks always use the same enabled state that
    // was used to render this panel.
    await broadcastApplicationConfig(guildId);
    return panel.toObject();
}

async function createGuildApplicationForm(guildId, input) {
    const doc = await SystemModel.findOne({ guildId });
    if (!doc) throw new Error('Guild configuration was not found.');
    if (!Array.isArray(doc.applicationForms)) doc.applicationForms = [];
    if (doc.applicationForms.length >= MAX_FORMS) throw new Error(`A guild can have at most ${MAX_FORMS} forms.`);
    const form = doc.applicationForms.create(sanitizeForm(input));
    doc.applicationForms.push(form);
    await doc.save();
    await broadcastForms(guildId);
    return form.toObject();
}

async function updateGuildApplicationForm(guildId, formId, input) {
    const doc = await SystemModel.findOne({ guildId });
    const form = doc?.applicationForms?.id(formId);
    if (!form) throw new Error('Application form was not found.');
    const sanitized = sanitizeForm({ ...form.toObject(), ...input, trigger: { ...form.trigger?.toObject?.(), ...input.trigger } });
    Object.assign(form, sanitized);
    await doc.save();
    await broadcastForms(guildId);
    return form.toObject();
}

async function deleteGuildApplicationForm(guildId, formId) {
    const doc = await SystemModel.findOne({ guildId });
    const form = doc?.applicationForms?.id(formId);
    if (!form) throw new Error('Application form was not found.');
    doc.applicationForms.pull(formId);
    (doc.applicationPanels || []).forEach((panel) => { panel.formIds = (panel.formIds || []).filter((id) => String(id) !== String(formId)); });
    doc.applicationSubmissions = (doc.applicationSubmissions || []).filter((submission) => String(submission.formId) !== String(formId));
    await doc.save();
    await ApplicationSubmission.deleteMany({ guildId, formId }).catch(() => null);
    await broadcastApplicationConfig(guildId);
    return { deleted: true };
}

async function sendGuildApplicationForm(guildId, formId) {
    const systemAssignment = await getSystemAssignmentForGuild(guildId);
    const botToken = systemAssignment?.token;
    if (!botToken) {
        throw new Error('No system bot token is assigned to this guild. Connect a system subscription before sending application forms.');
    }
    const doc = await SystemModel.findOne({ guildId });
    const form = doc?.applicationForms?.id(formId);
    if (!form) throw new Error('Application form was not found.');
    if (!form.channelId) throw new Error('Choose a form channel before sending it.');

    const guild = await getGuildWithToken(botToken, guildId);
    if (!guild) throw new Error('The assigned system bot cannot access this guild. Check that the bot is installed and connected.');
    let webhookId = form.lastMessage?.webhookId || null;
    let webhookToken = form.lastMessage?.webhookToken || null;
    let messageId = form.lastMessage?.messageId || null;
    const existingChannelId = form.lastMessage?.channelId || null;
    if (!webhookId || !webhookToken || existingChannelId !== form.channelId) {
        const webhook = await createChannelWebhookWithToken(botToken, form.channelId, `Vice Applications · ${form.name || 'Form'}`);
        webhookId = webhook.id;
        webhookToken = webhook.token;
        messageId = null;
    }
    const embed = buildApplicationEmbedPayload(form, guild.name);
    const content = form.message?.enabled === false ? undefined : replaceFormAliases(form.message?.content, form, guild.name) || undefined;
    if (!content && !embed) throw new Error('Add message content or enable an embed before sending the form.');
    const payload = {
        content,
        embeds: embed ? [embed] : [],
        components: buildApplicationComponents(form),
        username: guild.name || 'Vice Store',
        avatar_url: getGuildIconUrl(guild)
    };
    const delivery = await sendOrRecoverWebhookMessage({
        webhookId,
        webhookToken,
        messageId,
        payload,
        createWebhook: () => createChannelWebhookWithToken(botToken, form.channelId, `Vice Applications · ${form.name || 'Form'}`)
    });
    webhookId = delivery.webhookId;
    webhookToken = delivery.webhookToken;
    messageId = delivery.messageId;
    form.lastMessage = { channelId: form.channelId, webhookId, webhookToken, messageId, lastSentAt: new Date() };
    form.enabled = true;
    await doc.save();
    await broadcastForms(guildId);
    return form.toObject();
}

async function listApplicationSubmissions(guildId, filters = {}) {
    await migrateLegacySubmissions(guildId);
    const query = { guildId };
    if (filters.formId) query.formId = filters.formId;
    if (filters.status && ['pending', 'accepted', 'rejected'].includes(filters.status)) query.status = filters.status;
    if (filters.search) query.$or = [{ applicantTag: new RegExp(String(filters.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { applicantId: String(filters.search) }];
    return ApplicationSubmission.find(query).sort({ createdAt: -1 }).lean();
}

async function updateApplicationSubmission(guildId, submissionId, status, reviewedBy, reason = '') {
    if (!['accepted', 'rejected'].includes(status)) throw new Error('Invalid submission status.');
    await migrateLegacySubmissions(guildId);
    const submission = await ApplicationSubmission.findOne({ _id: submissionId, guildId });
    if (!submission) throw new Error('Application submission was not found.');
    submission.status = status;
    submission.reviewedBy = text(reviewedBy, 64) || null;
    submission.reviewReason = text(reason, 500);
    await submission.save();
    broadcastGuildUpdate(guildId, 'applicationSubmissions', { submissions: await listApplicationSubmissions(guildId) });
    return submission.toObject();
}

async function migrateLegacySubmissions(guildId) {
    if (await ApplicationSubmission.exists({ guildId })) return;
    const doc = await SystemModel.findOne({ guildId }, { applicationSubmissions: 1 }).lean();
    const legacy = Array.isArray(doc?.applicationSubmissions) ? doc.applicationSubmissions : [];
    if (!legacy.length) return;
    await ApplicationSubmission.insertMany(legacy.map((submission) => ({
        _id: submission._id,
        guildId,
        formId: submission.formId,
        userId: submission.userId || submission.applicantId,
        applicantId: submission.applicantId,
        applicantTag: submission.applicantTag,
        answers: submission.answers,
        status: submission.status,
        reviewedBy: submission.reviewedBy,
        reviewReason: submission.reviewReason,
        logChannelId: submission.logChannelId,
        logMessageId: submission.logMessageId,
        createdAt: submission.createdAt,
        updatedAt: submission.updatedAt
    })), { ordered: false }).catch((error) => { if (error.code !== 11000) throw error; });
}

module.exports = {
    getGuildApplicationForms,
    getGuildApplicationPanels,
    createGuildApplicationForm,
    updateGuildApplicationForm,
    deleteGuildApplicationForm,
    sendGuildApplicationForm,
    createGuildApplicationPanel,
    updateGuildApplicationPanel,
    deleteGuildApplicationPanel,
    sendGuildApplicationPanel,
    listApplicationSubmissions,
    updateApplicationSubmission,
    sanitizeForm
};
