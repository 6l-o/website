const axios = require('axios');
const path = require('path');
const fs = require('fs');

const rootConfigPath = path.join(process.cwd(), 'data', 'config.json');
let fallbackToken = '';

if (fs.existsSync(rootConfigPath)) {
    try {
        const raw = require(rootConfigPath);
        fallbackToken = raw?.main_token || '';
    } catch (error) {
        console.warn('[system-website] Unable to read main token from data/config.json');
    }
}

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || fallbackToken;

const http = axios.create({
    baseURL: 'https://discord.com/api/v10',
    timeout: 10_000,
    headers: BOT_TOKEN ? { Authorization: `Bot ${BOT_TOKEN}` } : undefined
});

const customHttpClients = new Map();

function getCustomHttpClient(token) {
    if (!token || typeof token !== 'string') return null;
    const stripped = token.replace(/^Bot\s+/i, '').trim();
    if (!stripped) return null;
    if (customHttpClients.has(stripped)) {
        return customHttpClients.get(stripped);
    }
    const client = axios.create({
        baseURL: 'https://discord.com/api/v10',
        timeout: 10_000,
        headers: { Authorization: `Bot ${stripped}` }
    });
    customHttpClients.set(stripped, client);
    return client;
}

const guildCache = new Map();
const userCache = new Map();
const memberCache = new Map();
const channelCache = new Map();
const roleCache = new Map();
const emojiCache = new Map();
const CACHE_TTL = 5 * 60 * 1000;
let rateLimitedUntil = 0;
let warned = false;

function cacheGet(cache, key) {
    const record = cache.get(key);
    if (!record) return null;
    if (Date.now() - record.storedAt > CACHE_TTL) {
        cache.delete(key);
        return null;
    }
    return record.value;
}

function cacheSet(cache, key, value) {
    cache.set(key, { value, storedAt: Date.now() });
}

function makeMemberCacheKey(guildId, userId) {
    return `${guildId || ''}:${userId || ''}`;
}

function isRateLimited() {
    return BOT_TOKEN && Date.now() < rateLimitedUntil;
}

function handleRateLimit(error) {
    if (!error.response || error.response.status !== 429) return false;
    const retryAfter = Number(error.response.headers?.['retry-after']) * 1000 || 10_000;
    rateLimitedUntil = Date.now() + retryAfter;
    if (!warned) {
        console.warn('[system-website] Discord REST API rate limit hit. Backing off temporarily.');
        warned = true;
        setTimeout(() => {
            warned = false;
        }, 60_000);
    }
    return true;
}

async function getGuild(id) {
    if (!BOT_TOKEN) return null;
    if (isRateLimited()) return null;

    const cached = cacheGet(guildCache, id);
    if (cached) return cached;

    try {
        const { data } = await http.get(`/guilds/${id}`);
        cacheSet(guildCache, id, data);
        return data;
    } catch (error) {
        if (handleRateLimit(error)) {
            cacheSet(guildCache, id, null);
            return null;
        }
        if (error.response?.status === 404) {
            cacheSet(guildCache, id, null);
            return null;
        }
        console.error('[system-website] Failed to fetch guild from Discord API:', error.message);
        throw error;
    }
}

async function getGuildWithToken(token, id) {
    const client = getCustomHttpClient(token);
    if (!client) return null;

    try {
        const { data } = await client.get(`/guilds/${id}`);
        return data;
    } catch (error) {
        const status = error.response?.status;
        if (status === 404 || status === 403) {
            return null;
        }
        throw error;
    }
}

async function getUser(id) {
    if (!BOT_TOKEN) return null;
    if (isRateLimited()) return null;

    const cached = cacheGet(userCache, id);
    if (cached) return cached;

    try {
        const { data } = await http.get(`/users/${id}`);
        cacheSet(userCache, id, data);
        return data;
    } catch (error) {
        if (handleRateLimit(error)) {
            cacheSet(userCache, id, null);
            return null;
        }
        if (error.response?.status === 404) {
            cacheSet(userCache, id, null);
            return null;
        }
        console.error('[system-website] Failed to fetch user from Discord API:', error.message);
        throw error;
    }
}

async function getGuildChannels(id) {
    if (!BOT_TOKEN) return [];
    if (isRateLimited()) return [];

    const cached = cacheGet(channelCache, id);
    if (cached) return cached;

    try {
        const { data } = await http.get(`/guilds/${id}/channels`);
        const channels = Array.isArray(data) ? data : [];
        cacheSet(channelCache, id, channels);
        return channels;
    } catch (error) {
        if (handleRateLimit(error)) {
            cacheSet(channelCache, id, []);
            return [];
        }
        if (error.response?.status === 404) {
            cacheSet(channelCache, id, []);
            return [];
        }
        console.error('[system-website] Failed to fetch guild channels:', error.message);
        throw error;
    }
}

async function getGuildChannelsWithToken(token, id) {
    const client = getCustomHttpClient(token);
    if (!client) return [];
    try {
        const { data } = await client.get(`/guilds/${id}/channels`);
        return Array.isArray(data) ? data : [];
    } catch (error) {
        const status = error.response?.status;
        if (status === 404 || status === 403) {
            return [];
        }
        throw error;
    }
}

async function getGuildRoles(id) {
    if (!BOT_TOKEN) return [];
    if (isRateLimited()) return [];

    const cached = cacheGet(roleCache, id);
    if (cached) return cached;

    try {
        const { data } = await http.get(`/guilds/${id}/roles`);
        const roles = Array.isArray(data) ? data : [];
        cacheSet(roleCache, id, roles);
        return roles;
    } catch (error) {
        if (handleRateLimit(error)) {
            cacheSet(roleCache, id, []);
            return [];
        }
        if (error.response?.status === 404) {
            cacheSet(roleCache, id, []);
            return [];
        }
        console.error('[system-website] Failed to fetch guild roles:', error.message);
        throw error;
    }
}

async function getGuildMember(guildId, userId) {
    if (!BOT_TOKEN || !guildId || !userId) return null;
    if (isRateLimited()) return null;

    const cacheKey = makeMemberCacheKey(guildId, userId);
    const cached = cacheGet(memberCache, cacheKey);
    if (cached !== null) return cached;
    if (memberCache.has(cacheKey)) return null;

    try {
        const { data } = await http.get(`/guilds/${guildId}/members/${userId}`);
        cacheSet(memberCache, cacheKey, data);
        return data;
    } catch (error) {
        if (handleRateLimit(error)) {
            cacheSet(memberCache, cacheKey, null);
            return null;
        }
        if (error.response?.status === 404 || error.response?.status === 403) {
            cacheSet(memberCache, cacheKey, null);
            return null;
        }
        console.error('[system-website] Failed to fetch guild member:', error.message);
        throw error;
    }
}

async function getGuildRolesWithToken(token, id) {
    const client = getCustomHttpClient(token);
    if (!client) return [];
    try {
        const { data } = await client.get(`/guilds/${id}/roles`);
        return Array.isArray(data) ? data : [];
    } catch (error) {
        const status = error.response?.status;
        if (status === 404 || status === 403) {
            return [];
        }
        throw error;
    }
}

async function getGuildEmojis(id) {
    if (!BOT_TOKEN) return [];
    if (isRateLimited()) return [];

    const cached = cacheGet(emojiCache, id);
    if (cached) return cached;

    try {
        const { data } = await http.get(`/guilds/${id}/emojis`);
        const emojis = Array.isArray(data) ? data : [];
        cacheSet(emojiCache, id, emojis);
        return emojis;
    } catch (error) {
        if (handleRateLimit(error)) {
            cacheSet(emojiCache, id, []);
            return [];
        }
        if (error.response?.status === 404) {
            cacheSet(emojiCache, id, []);
            return [];
        }
        console.error('[system-website] Failed to fetch guild emojis:', error.message);
        throw error;
    }
}

async function getGuildEmojisWithToken(token, id) {
    const client = getCustomHttpClient(token);
    if (!client) return [];
    try {
        const { data } = await client.get(`/guilds/${id}/emojis`);
        return Array.isArray(data) ? data : [];
    } catch (error) {
        const status = error.response?.status;
        if (status === 404 || status === 403) {
            return [];
        }
        throw error;
    }
}

async function getChannelMessage(channelId, messageId) {
    if (!BOT_TOKEN || !channelId || !messageId) return null;
    if (isRateLimited()) return null;

    try {
        const { data } = await http.get(`/channels/${channelId}/messages/${messageId}`);
        return data || null;
    } catch (error) {
        if (handleRateLimit(error)) {
            return null;
        }

        const status = error.response?.status;
        if (status === 404 || status === 403) {
            return null;
        }

        console.error('[system-website] Failed to fetch channel message:', error.message);
        throw error;
    }
}

async function createChannelWebhookInternal(httpClient, channelId, name, { useRateLimitHandler = true } = {}) {
    if (!httpClient) {
        throw new Error('Bot token is not configured for webhook creation.');
    }
    if (!channelId) {
        throw new Error('Channel ID is required to create a webhook.');
    }

    try {
        const payload = {
            name: name?.slice(0, 80) || 'Vice Store Embed'
        };
        const { data } = await httpClient.post(`/channels/${channelId}/webhooks`, payload);
        return data;
    } catch (error) {
        if (useRateLimitHandler && handleRateLimit(error)) {
            throw new Error('Temporarily rate limited when creating webhook.');
        }
        const status = error.response?.status;
        if (status === 403) {
            throw new Error('Missing permissions to create webhook in this channel.');
        }
        if (status === 404) {
            throw new Error('Channel not found when creating webhook.');
        }
        throw error;
    }
}

async function createChannelWebhook(channelId, name = 'Vice Store Embed') {
    if (!BOT_TOKEN) {
        throw new Error('Bot token is not configured for webhook creation.');
    }
    return createChannelWebhookInternal(http, channelId, name, { useRateLimitHandler: true });
}

async function createChannelWebhookWithToken(token, channelId, name = 'Vice Store Embed') {
    const client = getCustomHttpClient(token);
    return createChannelWebhookInternal(client, channelId, name, { useRateLimitHandler: false });
}

async function executeWebhook(webhookId, webhookToken, payload, { wait = true } = {}) {
    if (!webhookId || !webhookToken) {
        throw new Error('Webhook ID and token are required to execute webhook.');
    }
    const query = wait ? '?wait=true' : '';
    const url = `https://discord.com/api/v10/webhooks/${webhookId}/${webhookToken}${query}`;
    const response = await axios.post(url, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10_000
    });
    return response.data;
}

async function editWebhookMessage(webhookId, webhookToken, messageId, payload) {
    if (!webhookId || !webhookToken || !messageId) {
        throw new Error('Webhook ID, token, and message ID are required to edit webhook message.');
    }
    const url = `https://discord.com/api/v10/webhooks/${webhookId}/${webhookToken}/messages/${messageId}`;
    const response = await axios.patch(url, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10_000
    });
    return response.data;
}

async function sendChannelMessageWithToken(token, channelId, payload) {
    const client = getCustomHttpClient(token);
    if (!client || !channelId) {
        throw new Error('Ticket bot token and channel are required.');
    }
    const { data } = await client.post(`/channels/${channelId}/messages`, payload);
    return data;
}

async function editChannelMessageWithToken(token, channelId, messageId, payload) {
    const client = getCustomHttpClient(token);
    if (!client || !channelId || !messageId) {
        throw new Error('Ticket bot token, channel and message are required.');
    }
    const { data } = await client.patch(`/channels/${channelId}/messages/${messageId}`, payload);
    return data;
}

async function getGuildMemberWithToken(token, guildId, userId) {
    const client = getCustomHttpClient(token);
    if (!client || !guildId || !userId) return null;
    try {
        const { data } = await client.get(`/guilds/${guildId}/members/${userId}`);
        return data || null;
    } catch (error) {
        const status = error.response?.status;
        if (status === 404 || status === 403) return null;
        throw error;
    }
}

function isMissingWebhookResource(error) {
    const status = error?.response?.status;
    const code = error?.response?.data?.code;
    return code === 10015 || code === 50027 || status === 401 || status === 403;
}

function isMissingWebhookMessage(error) {
    return error?.response?.data?.code === 10008 || error?.response?.status === 404;
}

/**
 * Sends a webhook message or updates the saved message. If Discord removed the
 * message or webhook, this safely recreates only what is missing and returns
 * the replacement identifiers for persistence by the caller.
 */
async function sendOrRecoverWebhookMessage({ webhookId, webhookToken, messageId, payload, createWebhook }) {
    let activeWebhookId = webhookId || null;
    let activeWebhookToken = webhookToken || null;
    let activeMessageId = messageId || null;
    let recovered = false;

    const sendNew = async () => {
        const result = await executeWebhook(activeWebhookId, activeWebhookToken, payload, { wait: true });
        activeMessageId = result?.id || null;
        return result;
    };

    try {
        // `username` and `avatar_url` are execute-webhook overrides. Discord
        // rejects them on PATCH /messages/{message.id}, even though they are
        // valid when a message is first sent. Keep them for new/recovery sends
        // so panels show the guild identity, but omit them during edits.
        const { username, avatar_url, ...messagePayload } = payload || {};
        const result = activeMessageId
            ? await editWebhookMessage(activeWebhookId, activeWebhookToken, activeMessageId, messagePayload)
            : await sendNew();
        return { result, webhookId: activeWebhookId, webhookToken: activeWebhookToken, messageId: activeMessageId, recovered };
    } catch (error) {
        if (!isMissingWebhookMessage(error) && !isMissingWebhookResource(error)) {
            throw error;
        }

        if (isMissingWebhookResource(error)) {
            const webhook = await createWebhook();
            activeWebhookId = webhook?.id || null;
            activeWebhookToken = webhook?.token || null;
            if (!activeWebhookId || !activeWebhookToken) {
                throw new Error('Discord did not return a usable replacement webhook.');
            }
        }

        const result = await sendNew();
        recovered = true;
        return { result, webhookId: activeWebhookId, webhookToken: activeWebhookToken, messageId: activeMessageId, recovered };
    }
}

module.exports = {
    getGuild,
    getGuildWithToken,
    getUser,
    getGuildMember,
    getGuildMemberWithToken,
    getGuildChannels,
    getGuildChannelsWithToken,
    getGuildRoles,
    getGuildRolesWithToken,
    getGuildEmojis,
    getGuildEmojisWithToken,
    getChannelMessage,
    createChannelWebhook,
    createChannelWebhookWithToken,
    executeWebhook,
    editWebhookMessage,
    sendChannelMessageWithToken,
    editChannelMessageWithToken,
    sendOrRecoverWebhookMessage,
    hasBotToken: Boolean(BOT_TOKEN)
};
