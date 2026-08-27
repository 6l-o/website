/**
 * Guild-scoped Discord DM Notification Service for Showcase
 * Sends direct messages to users via Discord Bot API
 * Uses per-guild customizable templates stored in ScSystemSettings
 */

const ScSystemSettings = require('../../models/showcase/ScSystemSettings');

const DISCORD_API = 'https://discord.com/api/v10';

function getBotToken() {
    return process.env.DISCORD_BOT_TOKEN || '';
}

async function discordRequest(endpoint, options = {}) {
    const token = getBotToken();
    if (!token) {
        console.log('[SC-DM] No DISCORD_BOT_TOKEN configured, skipping DM');
        return null;
    }
    const url = `${DISCORD_API}${endpoint}`;
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bot ${token}`,
            ...(options.headers || {})
        }
    });
    return response;
}

async function openDMChannel(discordId) {
    try {
        const response = await discordRequest('/users/@me/channels', {
            method: 'POST',
            body: JSON.stringify({ recipient_id: discordId })
        });
        if (!response) return null;
        if (!response.ok) return null;
        const data = await response.json();
        return data.id;
    } catch (error) {
        console.error(`[SC-DM] Error opening DM channel with ${discordId}:`, error.message);
        return null;
    }
}

async function sendMessage(channelId, messagePayload) {
    try {
        const response = await discordRequest(`/channels/${channelId}/messages`, {
            method: 'POST',
            body: JSON.stringify(messagePayload)
        });
        if (!response) return false;
        return response.ok;
    } catch (error) {
        console.error('[SC-DM] Error sending message:', error.message);
        return false;
    }
}

const TEMPLATE_ALIASES = {
    '{user}': 'Mention the target user (@user)',
    '{username}': 'Display name of the user',
    '{discordId}': 'Discord ID of the user',
    '{status}': 'Status (approved/rejected)',
    '{date}': 'Current date',
    '{reviewedBy}': 'Name of the reviewer',
    '{note}': 'Review note/reason',
    '{templateName}': 'Application template name (applications only)',
    '{startDate}': 'Vacation start date',
    '{endDate}': 'Vacation end date',
    '{reason}': 'Request reason',
    '{type}': 'Vacation type (vacation/cut)',
    '{resignReason}': 'Resignation reason'
};

function parseTemplate(text, variables = {}) {
    if (!text) return '';
    let result = text;
    result = result.replace(/\{user\}/g, variables.user || '');
    result = result.replace(/\{username\}/g, variables.username || '');
    result = result.replace(/\{discordId\}/g, variables.discordId || '');
    result = result.replace(/\{status\}/g, variables.status || '');
    result = result.replace(/\{date\}/g, variables.date || new Date().toLocaleDateString());
    result = result.replace(/\{reviewedBy\}/g, variables.reviewedBy || '');
    result = result.replace(/\{note\}/g, variables.note || 'No note');
    result = result.replace(/\{templateName\}/g, variables.templateName || '');
    result = result.replace(/\{startDate\}/g, variables.startDate || '');
    result = result.replace(/\{endDate\}/g, variables.endDate || '');
    result = result.replace(/\{reason\}/g, variables.reason || '');
    result = result.replace(/\{type\}/g, variables.type || '');
    result = result.replace(/\{resignReason\}/g, variables.resignReason || '');
    return result;
}

const EMBED_COLORS = {
    green: 0x00FF00, red: 0xFF0000, orange: 0xFFA500, blue: 0x0099FF,
    yellow: 0xFFFF00, purple: 0x9B59B6, cyan: 0x00FFFF, pink: 0xFF69B4,
    white: 0xFFFFFF, gray: 0x808080
};

function parseColor(colorStr) {
    if (!colorStr) return 0x0099FF;
    const lower = colorStr.toLowerCase().trim();
    if (EMBED_COLORS[lower]) return EMBED_COLORS[lower];
    const hex = lower.replace('#', '');
    const parsed = parseInt(hex, 16);
    return isNaN(parsed) ? 0x0099FF : parsed;
}

function getDefaultTemplates() {
    return {
        dm_application_approved: {
            enabled: false,
            content: 'Hey {user}! Your application has been **approved**! 🎉',
            embed: { enabled: true, title: '✅ Application Approved', description: 'Congratulations {username}! Your application has been approved.\n\n**Reviewed by:** {reviewedBy}\n**Note:** {note}', color: '#00FF00', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        },
        dm_application_rejected: {
            enabled: false,
            content: 'Hey {user}, your application has been reviewed.',
            embed: { enabled: true, title: '❌ Application Rejected', description: 'Sorry {username}, your application has been rejected.\n\n**Reviewed by:** {reviewedBy}\n**Reason:** {note}', color: '#FF0000', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        },
        dm_vacation_approved: {
            enabled: false,
            content: 'Hey {user}! Your vacation request has been **approved**! 🏖️',
            embed: { enabled: true, title: '✅ Vacation Approved', description: 'Your vacation request has been approved!\n\n**Period:** {startDate} — {endDate}\n**Reviewed by:** {reviewedBy}\n**Note:** {note}', color: '#00FF00', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        },
        dm_vacation_rejected: {
            enabled: false,
            content: 'Hey {user}, your vacation request has been reviewed.',
            embed: { enabled: true, title: '❌ Vacation Rejected', description: 'Your vacation request has been rejected.\n\n**Reviewed by:** {reviewedBy}\n**Reason:** {note}', color: '#FF0000', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        },
        dm_vacation_expired: {
            enabled: false,
            content: 'Hey {user}! Your vacation period has ended. Welcome back! 👋',
            embed: { enabled: true, title: '⏰ Vacation Ended', description: 'Your vacation has ended.\n\n**Period:** {startDate} — {endDate}\n\nWelcome back!', color: '#FFA500', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        },
        dm_vacation_cut: {
            enabled: false,
            content: 'Hey {user}, your vacation has been cut short.',
            embed: { enabled: true, title: '✂️ Vacation Cut', description: 'Your vacation has been cut short.\n\n**Original End:** {endDate}\n**Cut Date:** {date}\n**Note:** {note}', color: '#FFA500', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        },
        dm_resignation_approved: {
            enabled: false,
            content: 'Hey {user}, your resignation has been **approved**.',
            embed: { enabled: true, title: '✅ Resignation Approved', description: 'Your resignation request has been approved.\n\n**Reviewed by:** {reviewedBy}\n**Note:** {note}\n\nWe wish you all the best!', color: '#00FF00', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        },
        dm_resignation_rejected: {
            enabled: false,
            content: 'Hey {user}, your resignation has been reviewed.',
            embed: { enabled: true, title: '❌ Resignation Rejected', description: 'Your resignation request has been rejected.\n\n**Reviewed by:** {reviewedBy}\n**Reason:** {note}', color: '#FF0000', thumbnail: '', image: '', footer: { text: 'Showcase Dashboard', iconUrl: '' }, fields: [] }
        }
    };
}

function getAllTemplateKeys() {
    return [
        'dm_application_approved', 'dm_application_rejected',
        'dm_vacation_approved', 'dm_vacation_rejected',
        'dm_vacation_expired', 'dm_vacation_cut',
        'dm_resignation_approved', 'dm_resignation_rejected'
    ];
}

async function getTemplate(guildId, templateKey) {
    const defaults = getDefaultTemplates();
    const defaultTemplate = defaults[templateKey] || { enabled: false, content: '', embed: { enabled: false, title: '', description: '', color: '#0099FF', thumbnail: '', image: '', footer: { text: '', iconUrl: '' }, fields: [] } };
    try {
        const stored = await ScSystemSettings.getForGuild(guildId, templateKey, null);
        if (stored && typeof stored === 'object') {
            return {
                enabled: stored.enabled ?? defaultTemplate.enabled,
                content: stored.content ?? defaultTemplate.content,
                embed: {
                    enabled: stored.embed?.enabled ?? defaultTemplate.embed.enabled,
                    title: stored.embed?.title ?? defaultTemplate.embed.title,
                    description: stored.embed?.description ?? defaultTemplate.embed.description,
                    color: stored.embed?.color ?? defaultTemplate.embed.color,
                    thumbnail: stored.embed?.thumbnail ?? '',
                    image: stored.embed?.image ?? '',
                    footer: { text: stored.embed?.footer?.text ?? '', iconUrl: stored.embed?.footer?.iconUrl ?? '' },
                    fields: Array.isArray(stored.embed?.fields) ? stored.embed.fields : (defaultTemplate.embed.fields || [])
                }
            };
        }
        return defaultTemplate;
    } catch (error) {
        console.error(`[SC-DM] Error fetching template ${templateKey} for guild ${guildId}:`, error.message);
        return defaultTemplate;
    }
}

async function sendTemplateDM(guildId, discordId, templateKey, variables = {}) {
    try {
        if (!getBotToken()) return { success: false, error: 'No bot token configured' };
        const template = await getTemplate(guildId, templateKey);
        if (!template.enabled) return { success: false, error: 'Template disabled' };
        if (!variables.user) variables.user = `<@${discordId}>`;
        if (!variables.discordId) variables.discordId = discordId;
        const messagePayload = {};
        const content = parseTemplate(template.content, variables);
        if (content) messagePayload.content = content;
        if (template.embed?.enabled) {
            const embed = { color: parseColor(template.embed.color), timestamp: new Date().toISOString() };
            const embedTitle = parseTemplate(template.embed.title, variables);
            if (embedTitle) embed.title = embedTitle;
            const embedDesc = parseTemplate(template.embed.description, variables);
            if (embedDesc) embed.description = embedDesc;
            const thumbnailUrl = parseTemplate(template.embed.thumbnail || '', variables);
            if (thumbnailUrl) embed.thumbnail = { url: thumbnailUrl };
            const imageUrl = parseTemplate(template.embed.image || '', variables);
            if (imageUrl) embed.image = { url: imageUrl };
            if (Array.isArray(template.embed.fields) && template.embed.fields.length > 0) {
                embed.fields = template.embed.fields.filter(f => f.name || f.value).map(f => ({
                    name: parseTemplate(f.name || '\u200b', variables),
                    value: parseTemplate(f.value || '\u200b', variables),
                    inline: f.inline === true
                }));
            }
            const footerText = parseTemplate(template.embed.footer?.text || '', variables);
            const footerIcon = parseTemplate(template.embed.footer?.iconUrl || '', variables);
            if (footerText) { embed.footer = { text: footerText }; if (footerIcon) embed.footer.icon_url = footerIcon; }
            else embed.footer = { text: 'Showcase Dashboard' };
            messagePayload.embeds = [embed];
        }
        if (!messagePayload.content && (!messagePayload.embeds || messagePayload.embeds.length === 0)) {
            return { success: false, error: 'Template has no content or embed' };
        }
        const channelId = await openDMChannel(discordId);
        if (!channelId) return { success: false, error: 'Cannot open DM channel' };
        const sent = await sendMessage(channelId, messagePayload);
        if (sent) { console.log(`[SC-DM] Sent ${templateKey} DM to ${discordId} (guild ${guildId})`); return { success: true }; }
        return { success: false, error: 'Failed to send DM message' };
    } catch (error) {
        console.error(`[SC-DM] Error sending ${templateKey} to ${discordId}:`, error.message);
        return { success: false, error: error.message };
    }
}

module.exports = {
    sendTemplateDM,
    getTemplate,
    getDefaultTemplates,
    getAllTemplateKeys,
    TEMPLATE_ALIASES,
    parseTemplate,
    parseColor
};
