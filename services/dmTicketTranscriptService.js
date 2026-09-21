const mongoose = require('mongoose');
const DmTicketMessage = require('../models/dmTicketMessage');
const { getDmTicketAssignmentForGuild } = require('./botTokenService');
const {
    getGuildMemberWithToken,
    getGuildRolesWithToken
} = require('../lib/discordApi');

const MAX_MESSAGES = 2000;
const MAX_INLINE_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_HOSTS = new Set([
    'cdn.discordapp.com',
    'media.discordapp.net',
    'images-ext-1.discordapp.net',
    'images-ext-2.discordapp.net'
]);

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function safeHexColor(value, fallback = '#99abb4') {
    const number = Number(value);
    if (Number.isInteger(number) && number >= 0 && number <= 0xffffff) {
        return `#${number.toString(16).padStart(6, '0')}`;
    }
    const text = String(value || '').trim();
    return /^#[0-9a-f]{6}$/i.test(text) ? text : fallback;
}

function safeImageData(value) {
    const text = String(value || '').trim();
    return /^data:image\/(?:png|jpeg|gif|webp|bmp);base64,[a-z0-9+/=\s]+$/i.test(text) ? text : '';
}

function safeHttpsUrl(value, { imageOnly = false } = {}) {
    const text = String(value || '').trim();
    if (!text) return '';
    try {
        const parsed = new URL(text);
        if (parsed.protocol !== 'https:') return '';
        if (imageOnly && !IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) return '';
        return parsed.toString();
    } catch (_) {
        return '';
    }
}

function isImageAttachment(attachment = {}) {
    const type = String(attachment.content_type || attachment.contentType || '').toLowerCase();
    const name = String(attachment.name || '').toLowerCase();
    return type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp)$/i.test(name);
}

async function convertImageToBase64(source, contentType = '') {
    if (typeof source === 'string' && source.startsWith('data:image/')) {
        const data = safeImageData(source);
        return data && Buffer.byteLength(data, 'utf8') <= MAX_INLINE_IMAGE_BYTES * 1.4 ? data : '';
    }

    let buffer;
    let mimeType = String(contentType || '').split(';')[0].trim().toLowerCase();
    if (Buffer.isBuffer(source) || source instanceof Uint8Array) {
        buffer = Buffer.from(source);
    } else {
        const url = safeHttpsUrl(source, { imageOnly: true });
        if (!url) return '';
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10_000);
        try {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) return '';
            const declaredLength = Number(response.headers.get('content-length') || 0);
            if (declaredLength > MAX_INLINE_IMAGE_BYTES) return '';
            buffer = Buffer.from(await response.arrayBuffer());
            mimeType = mimeType || String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        } catch (_) {
            return '';
        } finally {
            clearTimeout(timeout);
        }
    }

    if (!buffer?.length || buffer.length > MAX_INLINE_IMAGE_BYTES) return '';
    if (!/^image\/(?:png|jpeg|gif|webp|bmp)$/.test(mimeType)) return '';
    return `data:${mimeType};base64,${buffer.toString('base64')}`;
}

async function readStoredAttachmentAsBuffer(storageId, ticket) {
    if (!mongoose.isValidObjectId(storageId) || !ticket?._id) return null;
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'dm_ticket_attachments' });
    const files = await bucket.find({
        _id: new mongoose.Types.ObjectId(storageId),
        'metadata.guildId': String(ticket.guild_id),
        'metadata.ticketId': String(ticket._id)
    }).limit(1).toArray();
    const file = files[0];
    if (!file || Number(file.length || 0) > MAX_INLINE_IMAGE_BYTES) return null;

    return new Promise((resolve, reject) => {
        const chunks = [];
        const stream = bucket.openDownloadStream(file._id);
        stream.on('data', (chunk) => chunks.push(chunk));
        stream.once('error', reject);
        stream.once('end', () => resolve({
            buffer: Buffer.concat(chunks),
            contentType: file.metadata?.contentType || 'application/octet-stream'
        }));
    });
}

async function fetchAllMessages(ticketId, limit = MAX_MESSAGES) {
    if (!mongoose.isValidObjectId(ticketId)) return [];
    const safeLimit = Math.min(Math.max(Number(limit) || MAX_MESSAGES, 1), MAX_MESSAGES);
    return DmTicketMessage.find({ ticket_id: ticketId })
        .sort({ createdAt: 1, _id: 1 })
        .limit(safeLimit)
        .lean();
}

async function replaceAsync(value, regex, replacer) {
    const matches = [...String(value || '').matchAll(regex)];
    if (!matches.length) return String(value || '');
    let result = '';
    let cursor = 0;
    for (const match of matches) {
        result += escapeHtml(String(value).slice(cursor, match.index));
        result += await replacer(match);
        cursor = match.index + match[0].length;
    }
    return result + escapeHtml(String(value).slice(cursor));
}

async function _replaceMentionsWithUsernames(content, client = {}, message = {}) {
    const members = client.members instanceof Map ? client.members : new Map();
    const roles = client.roles instanceof Map ? client.roles : new Map();
    const channels = client.channels instanceof Map ? client.channels : new Map();
    return replaceAsync(content, /<@!?([0-9]+)>|<@&([0-9]+)>|<#([0-9]+)>/g, async (match) => {
        const userId = match[1];
        if (userId) {
            const member = members.get(userId);
            const name = member?.displayName || member?.user?.global_name || member?.user?.username || userId;
            const color = safeHexColor(member?.color || member?.user?.color);
            return `<span class="mention" data-user-id="${userId}" style="color:${color}" title="${escapeHtml(userId)}">@${escapeHtml(name)}</span>`;
        }
        const roleId = match[2];
        if (roleId) {
            const role = roles.get(roleId);
            const name = role?.name || roleId;
            const color = safeHexColor(role?.color || role?.hexColor);
            return `<span class="role-mention" data-role-id="${roleId}" style="color:${color}" title="${escapeHtml(roleId)}">@${escapeHtml(name)}</span>`;
        }
        const channelId = match[3];
        const channel = channels.get(channelId);
        return `<span class="channel-mention" data-channel-id="${channelId}" title="${escapeHtml(channelId)}">#${escapeHtml(channel?.name || channelId)}</span>`;
    });
}

async function buildMentionDirectory(guildId, messages) {
    const userIds = new Set();
    const roleIds = new Set();
    for (const message of messages) {
        const content = String(message.content || '');
        for (const match of content.matchAll(/<@!?([0-9]+)>/g)) userIds.add(match[1]);
        for (const match of content.matchAll(/<@&([0-9]+)>/g)) roleIds.add(match[1]);
    }
    if (!userIds.size && !roleIds.size) return { members: new Map(), roles: new Map(), channels: new Map() };

    const assignment = await getDmTicketAssignmentForGuild(String(guildId));
    if (!assignment?.token) return { members: new Map(), roles: new Map(), channels: new Map() };
    const [members, roles] = await Promise.all([
        Promise.all([...userIds].slice(0, 50).map(async (userId) => [userId, await getGuildMemberWithToken(assignment.token, guildId, userId).catch(() => null)])),
        getGuildRolesWithToken(assignment.token, guildId).catch(() => [])
    ]);
    return {
        members: new Map(members.filter(([, member]) => member)),
        roles: new Map((roles || []).map((role) => [String(role.id), role])),
        channels: new Map()
    };
}

async function formatMessageContent(content, directory) {
    let value = await _replaceMentionsWithUsernames(String(content || ''), directory);
    value = value.replace(/```([a-zA-Z0-9_-]+)?\n?([\s\S]*?)```/g, (_, language, code) => `<pre><code class="language-${escapeHtml(language || 'plaintext')}">${escapeHtml(code.trim())}</code></pre>`);
    value = value
        .replace(/\*\*\*(.*?)\*\*\*/g, '<em><strong>$1</strong></em>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/~~(.*?)~~/g, '<del>$1</del>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    return value.replace(/\n/g, '<br>');
}

function safeAvatarUrl(value, fallback) {
    return safeHttpsUrl(value) || safeHttpsUrl(fallback) || 'https://cdn.discordapp.com/embed/avatars/0.png';
}

function guildIconUrl(guildId, icon) {
    if (!icon) return 'https://cdn.discordapp.com/embed/avatars/0.png';
    const extension = String(icon).startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/icons/${encodeURIComponent(guildId)}/${encodeURIComponent(icon)}.${extension}?size=128`;
}

async function renderAttachment(attachment, ticket) {
    const name = escapeHtml(attachment.name || 'Attachment');
    const size = Number(attachment.size || 0).toLocaleString();
    const image = isImageAttachment(attachment);
    let imageData = safeImageData(attachment.inline_data);
    if (!imageData && image && attachment.storage_id) {
        const stored = await readStoredAttachmentAsBuffer(attachment.storage_id, ticket).catch(() => null);
        if (stored) imageData = await convertImageToBase64(stored.buffer, stored.contentType);
    }
    if (!imageData && image && attachment.source_url) {
        imageData = await convertImageToBase64(attachment.source_url, attachment.content_type).catch(() => '');
    }
    if (imageData) {
        return `<figure class="attachment attachment--image"><img src="${imageData}" alt="${name}" loading="lazy"><figcaption>${name} · ${size} bytes</figcaption></figure>`;
    }
    const sourceUrl = safeHttpsUrl(attachment.source_url);
    return `<div class="attachment-file">📎 ${sourceUrl ? `<a href="${sourceUrl}" target="_blank" rel="noopener noreferrer">${name}</a>` : name} · ${size} bytes</div>`;
}

async function generateHTMLContent(context = {}, ticket = {}, serverIconUrl, ticketMessages = []) {
    const directory = await buildMentionDirectory(context.guildId, ticketMessages);
    const fallbackAvatar = serverIconUrl || guildIconUrl(context.guildId, context.guildIcon);
    const rows = await Promise.all(ticketMessages.map(async (message) => {
        const direction = ['user', 'staff', 'system'].includes(message.direction) ? message.direction : 'system';
        const author = message.author_name || message.author_id || (direction === 'system' ? 'System' : 'Unknown');
        const content = message.deleted_at ? '[Message deleted]' : await formatMessageContent(message.content, directory);
        const attachments = await Promise.all((message.attachments || []).map((attachment) => renderAttachment(attachment, ticket)));
        return `<article class="message message--${direction}">
            <div class="avatar"><img src="${safeAvatarUrl(message.author_avatar, fallbackAvatar)}" alt="${escapeHtml(author)}"></div>
            <div class="message-content">
                <div class="message-meta"><strong class="author">${escapeHtml(author)}</strong><time>${escapeHtml(new Date(message.createdAt || Date.now()).toLocaleString())}</time></div>
                ${content ? `<div class="content">${content}</div>` : ''}
                ${attachments.join('')}
            </div>
        </article>`;
    }));

    const guildName = escapeHtml(context.guildName || context.guildId || 'Discord server');
    const collectionName = escapeHtml(ticket.collection_name || 'DM Ticket');
    const ticketId = escapeHtml(String(ticket._id || ''));
    const openedAt = escapeHtml(new Date(ticket.opened_at || ticket.createdAt || Date.now()).toLocaleString());
    const closedAt = ticket.closed_at ? escapeHtml(new Date(ticket.closed_at).toLocaleString()) : 'Open';
    const status = escapeHtml(ticket.status || 'open');
    const userName = escapeHtml(ticket.user_name || ticket.user_id || 'Unknown member');

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DM Ticket - ${collectionName}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--bg:#090c12;--surface:#0c121c;--panel:#141c29;--bubble:#171f2d;--text:#f4f6fb;--muted:#aeb8c8;--line:rgba(255,255,255,.09);--accent:#6874e8;--user:#38bdf8;--staff:#9b87f5;--system:#64748b}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 12% -10%,rgba(104,116,232,.25),transparent 52%),linear-gradient(#101724,#080b12 72%);color:var(--text);font:14px Inter,system-ui,sans-serif}
.navbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.9rem clamp(1rem,3vw,2.4rem);background:rgba(9,12,18,.9);backdrop-filter:blur(16px);border-bottom:1px solid var(--line)}
.left-group{display:flex;align-items:center;min-width:0}.server-icon{width:48px;height:48px;margin-right:.85rem;border-radius:14px;object-fit:cover;border:1px solid var(--line)}.server-details{min-width:0}.server-name{font-size:1rem;font-weight:800}.ticket-name{display:block;margin-top:.22rem;color:var(--muted);font-size:.78rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.search-bar input{width:min(260px,34vw);padding:.58rem .75rem;border:1px solid var(--line);border-radius:10px;outline:none;background:rgba(255,255,255,.045);color:var(--text)}.search-bar input:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(104,116,232,.16)}
.main-content{width:min(1120px,calc(100% - 2rem));margin:1.25rem auto;background:rgba(12,18,28,.92);border:1px solid var(--line);border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.35)}
.channel-bar{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.85rem 1rem;border-bottom:1px solid var(--line);background:rgba(255,255,255,.025)}.channel-badge{padding:.48rem .7rem;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.04);font-weight:700}.channel-badge:before{content:'#';margin-right:.4rem;color:var(--accent)}.channel-meta{color:var(--muted);font-size:.78rem}
.ticket-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.7rem;padding:1rem;border-bottom:1px solid var(--line)}.summary-item{padding:.7rem .8rem;border:1px solid var(--line);border-radius:12px;background:rgba(255,255,255,.025)}.summary-item span{display:block;color:#8995a8;font-size:.67rem;text-transform:uppercase;letter-spacing:.07em}.summary-item strong{display:block;margin-top:.3rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.messages-container{height:68vh;min-height:420px;overflow-y:auto;padding:1.25rem clamp(1rem,3vw,2rem)}.message{display:flex;gap:.75rem;margin-bottom:1rem}.avatar{flex:0 0 auto}.avatar img{width:42px;height:42px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.12)}.message-content{width:fit-content;min-width:min(360px,100%);max-width:min(840px,calc(100% - 54px));padding:.75rem .9rem;border:1px solid var(--line);border-radius:7px 15px 15px 15px;background:var(--bubble)}.message:hover .message-content{background:#1c2738;border-color:rgba(255,255,255,.16)}.message--staff{flex-direction:row-reverse}.message--staff .message-content{border-color:rgba(155,135,245,.3);border-radius:15px 7px 15px 15px;background:rgba(104,116,232,.2)}.message--system{justify-content:center}.message--system .message-content{min-width:0;border-radius:999px;background:rgba(255,255,255,.04);color:var(--muted)}.message-meta{display:flex;align-items:baseline;gap:.55rem;margin-bottom:.3rem}.author{color:#dce2ff}.message--staff .author{color:#cbbfff}.message--system .author{color:#aab5c5}.message-meta time{color:#8995a8;font-size:.7rem}.content{color:#eef2ff;line-height:1.6;white-space:normal;overflow-wrap:anywhere}.content a{color:#70b9ff}.content code{padding:.12rem .3rem;border-radius:4px;background:rgba(0,0,0,.25);color:#f0c674}.content pre{margin:.55rem 0;padding:.75rem;overflow:auto;border-radius:8px;background:#080c13}.mention,.role-mention,.channel-mention{cursor:help;font-weight:600}.attachment{margin:.65rem 0 0;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#090e17}.attachment--image img{display:block;width:auto;max-width:100%;max-height:620px;object-fit:contain}.attachment figcaption{padding:.4rem .55rem;color:var(--muted);font-size:.72rem;border-top:1px solid var(--line)}.attachment-file{margin-top:.6rem;padding:.6rem .7rem;border:1px dashed var(--line);border-radius:8px;color:var(--muted);overflow-wrap:anywhere}.attachment-file a{color:#8ec5ff;text-decoration:none}.attachment-file a:hover{text-decoration:underline}
.footer{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;padding:.9rem 1rem;border-top:1px solid var(--line);color:var(--muted);font-size:.75rem}.footer strong{color:var(--text)}
@media(max-width:700px){.navbar{align-items:flex-start;flex-direction:column}.search-bar,.search-bar input{width:100%}.ticket-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.main-content{width:calc(100% - 1rem);margin:.5rem auto}.messages-container{height:64vh}.message-content{min-width:0;max-width:calc(100% - 50px)}}
</style></head>
<body>
<nav class="navbar"><div class="left-group"><img class="server-icon" src="${safeAvatarUrl(serverIconUrl, fallbackAvatar)}" alt="Server icon"><div class="server-details"><div class="server-name">${guildName}</div><div class="ticket-name">DM ticket · ${collectionName}</div></div></div><div class="search-bar"><input id="searchInput" type="search" placeholder="Search messages..." autocomplete="off"></div></nav>
<main class="main-content"><div class="channel-bar"><span class="channel-badge">${collectionName}</span><span class="channel-meta">${ticketMessages.length} messages</span></div>
<section class="ticket-summary"><div class="summary-item"><span>Member</span><strong>${userName}</strong></div><div class="summary-item"><span>Status</span><strong>${status}</strong></div><div class="summary-item"><span>Opened</span><strong>${openedAt}</strong></div><div class="summary-item"><span>Closed</span><strong>${closedAt}</strong></div></section>
<section class="messages-container" id="messagesContainer">${rows.join('')}</section>
<footer class="footer"><span><strong>Vice Store</strong> · DM ticket transcript</span><span>Generated ${escapeHtml(new Date().toLocaleString())} · Ticket ${ticketId}</span></footer></main>
<script>const input=document.getElementById('searchInput');input.addEventListener('input',()=>{const query=input.value.trim().toLowerCase();document.querySelectorAll('.message').forEach((message)=>{message.hidden=query&&!message.innerText.toLowerCase().includes(query);});});</script>
</body></html>`;
}

async function buildTranscriptHtml({ guildId, guildName, guildIcon, ticket }) {
    const messages = await fetchAllMessages(ticket?._id, MAX_MESSAGES);
    const serverIconUrl = guildIconUrl(guildId, guildIcon);
    return generateHTMLContent({ guildId, guildName, guildIcon }, ticket, serverIconUrl, messages);
}

module.exports = {
    MAX_MESSAGES,
    convertImageToBase64,
    fetchAllMessages,
    _replaceMentionsWithUsernames,
    generateHTMLContent,
    buildTranscriptHtml
};
