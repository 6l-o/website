/**
 * Guild-scoped Discord Webhook Service for Showcase
 * Uses per-guild database-stored webhook URLs
 */

const ScSystemSettings = require('../../models/showcase/ScSystemSettings');

const GUILD_ICON_URL = process.env.DISCORD_GUILD_ICON_URL || 'https://cdn.discordapp.com/embed/avatars/0.png';

const STATUS_COLORS = { pending: 0xFFA500, approved: 0x00FF00, rejected: 0xFF0000 };
const STATUS_EMOJIS = { pending: '📝', approved: '✅', rejected: '❌' };

function formatDuration(hours) {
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

async function getWebhookUrl(guildId, key) {
    try {
        return await ScSystemSettings.getForGuild(guildId, key, null);
    } catch (error) {
        console.error(`[SC-Webhook] Error fetching webhook URL for ${key} guild ${guildId}:`, error);
        return null;
    }
}

async function sendApplicationWebhook(guildId, options) {
    const { status, username, discordId, avatar, answers, reviewedBy, notes, webhookOverrideUrl } = options;
    let webhookUrl = webhookOverrideUrl || null;
    if (!webhookUrl) {
        const webhookKey = `webhook_application_${status}`;
        webhookUrl = await getWebhookUrl(guildId, webhookKey);
    }
    if (!webhookUrl) return;
    const avatarUrl = avatar
        ? `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.png?size=256`
        : `https://cdn.discordapp.com/embed/avatars/${parseInt(discordId) % 5}.png`;
    const answerFields = (answers || []).map((item, index) => ({ name: item.question || `Question ${index + 1}`, value: item.answer || 'No answer provided', inline: false }));
    const webhookNames = { pending: '📝 New Application', approved: '✅ Application Approved', rejected: '❌ Application Rejected' };
    const embed = {
        title: `${STATUS_EMOJIS[status]} Application ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        color: STATUS_COLORS[status],
        thumbnail: { url: avatarUrl },
        fields: [
            { name: 'Applicant', value: `**${username}**\n<@${discordId}>`, inline: false },
            { name: 'Status', value: `\`${status.toUpperCase()}\``, inline: false },
            { name: 'Discord ID', value: `\`${discordId}\``, inline: false },
            ...answerFields
        ],
        timestamp: new Date().toISOString(),
        footer: { text: 'Application System' }
    };
    if (reviewedBy && status !== 'pending') embed.fields.push({ name: 'Reviewed By', value: reviewedBy, inline: true });
    if (notes) embed.fields.push({ name: status === 'rejected' ? '❌ Rejection Reason' : '📝 Notes', value: notes, inline: false });
    try {
        await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: webhookNames[status] || 'Application Bot', avatar_url: GUILD_ICON_URL, embeds: [embed] }) });
    } catch (error) {
        console.error('[SC-Webhook] Error sending application notification:', error);
    }
}

async function sendDutyWebhook(guildId, options) {
    const { action, username, discordId, avatar, roles, duration, earnings, totalHours, totalEarnings } = options;
    const isClockIn = action === 'clockIn';
    const webhookKey = isClockIn ? 'webhook_duty_clockin' : 'webhook_duty_clockout';
    const webhookUrl = await getWebhookUrl(guildId, webhookKey);
    if (!webhookUrl) return;
    const avatarUrl = avatar
        ? `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.png?size=256`
        : `https://cdn.discordapp.com/embed/avatars/${parseInt(discordId) % 5}.png`;
    const fields = [
        { name: 'Staff Member', value: `**${username}**\n<@${discordId}>`, inline: true },
        { name: 'Roles', value: roles.length > 0 ? roles.join(', ') : 'No roles', inline: true },
        { name: 'Time', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: false }
    ];
    if (!isClockIn) {
        fields.push({ name: 'Session Duration', value: `\`${formatDuration(duration || 0)}\``, inline: true });
        fields.push({ name: 'Session Earnings', value: `\`$${earnings?.toFixed(2) || 0}\``, inline: true });
        fields.push({ name: 'Total Hours', value: `\`${formatDuration(totalHours || 0)}\``, inline: true });
        fields.push({ name: 'Total Earnings', value: `\`$${totalEarnings?.toFixed(2) || 0}\``, inline: true });
    }
    const embed = {
        title: `${isClockIn ? '🟢 Duty In' : '🔴 Duty Out'}`,
        color: isClockIn ? 0x00FF00 : 0xFF6B6B,
        thumbnail: { url: avatarUrl },
        fields,
        timestamp: new Date().toISOString(),
        footer: { text: 'Showcase • Duty Tracking' }
    };
    try {
        await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: isClockIn ? '🟢 Duty In' : '🔴 Duty Out', avatar_url: GUILD_ICON_URL, embeds: [embed] }) });
    } catch (error) {
        console.error('[SC-Webhook] Error sending duty notification:', error);
    }
}

async function sendVacationWebhook(guildId, options) {
    const { status, username, discordId, avatar, type, startDate, endDate, reason, reviewedBy, reviewNote } = options;
    const webhookKey = `webhook_vacation_${status}`;
    const webhookUrl = await getWebhookUrl(guildId, webhookKey);
    if (!webhookUrl) return;
    const avatarUrl = avatar ? `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.png?size=256` : `https://cdn.discordapp.com/embed/avatars/${parseInt(discordId) % 5}.png`;
    const typeLabel = type === 'cut' ? '✂️ Cut Vacation' : '🏖️ Vacation Request';
    const webhookNames = { pending: `📝 ${typeLabel}`, approved: `✅ ${typeLabel} Approved`, rejected: `❌ ${typeLabel} Rejected` };
    const fields = [
        { name: 'Staff Member', value: `**${username}**\n<@${discordId}>`, inline: true },
        { name: 'Type', value: type === 'cut' ? 'Cut Vacation' : 'Vacation', inline: true },
        { name: 'Status', value: `\`${status.toUpperCase()}\``, inline: true },
        { name: 'Start Date', value: startDate || 'N/A', inline: true },
        { name: 'End Date', value: endDate || 'N/A', inline: true },
        { name: 'Reason', value: reason || 'No reason provided', inline: false }
    ];
    if (reviewedBy && status !== 'pending') fields.push({ name: 'Reviewed By', value: reviewedBy, inline: true });
    if (reviewNote) fields.push({ name: status === 'rejected' ? '❌ Rejection Reason' : '📝 Note', value: reviewNote, inline: false });
    const embed = {
        title: `${STATUS_EMOJIS[status]} ${typeLabel} — ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        color: STATUS_COLORS[status],
        thumbnail: { url: avatarUrl },
        fields,
        timestamp: new Date().toISOString(),
        footer: { text: 'Vacation System' }
    };
    try {
        await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: webhookNames[status] || 'Vacation Bot', avatar_url: GUILD_ICON_URL, embeds: [embed] }) });
    } catch (error) {
        console.error('[SC-Webhook] Error sending vacation notification:', error);
    }
}

async function sendResignationWebhook(guildId, options) {
    const { status, username, discordId, avatar, reason, reviewedBy, reviewNote } = options;
    const webhookKey = `webhook_resignation_${status}`;
    const webhookUrl = await getWebhookUrl(guildId, webhookKey);
    if (!webhookUrl) return;
    const avatarUrl = avatar ? `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.png?size=256` : `https://cdn.discordapp.com/embed/avatars/${parseInt(discordId) % 5}.png`;
    const webhookNames = { pending: '📝 New Resignation', approved: '✅ Resignation Approved', rejected: '❌ Resignation Rejected' };
    const fields = [
        { name: 'Staff Member', value: `**${username}**\n<@${discordId}>`, inline: true },
        { name: 'Status', value: `\`${status.toUpperCase()}\``, inline: true },
        { name: 'Reason', value: reason || 'No reason provided', inline: false }
    ];
    if (reviewedBy && status !== 'pending') fields.push({ name: 'Reviewed By', value: reviewedBy, inline: true });
    if (reviewNote) fields.push({ name: status === 'rejected' ? '❌ Rejection Reason' : '📝 Note', value: reviewNote, inline: false });
    const embed = {
        title: `${STATUS_EMOJIS[status]} Resignation — ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        color: STATUS_COLORS[status],
        thumbnail: { url: avatarUrl },
        fields,
        timestamp: new Date().toISOString(),
        footer: { text: 'Resignation System' }
    };
    try {
        await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: webhookNames[status] || 'Resignation Bot', avatar_url: GUILD_ICON_URL, embeds: [embed] }) });
    } catch (error) {
        console.error('[SC-Webhook] Error sending resignation notification:', error);
    }
}

module.exports = {
    sendApplicationWebhook,
    sendDutyWebhook,
    sendVacationWebhook,
    sendResignationWebhook,
    formatDuration
};
