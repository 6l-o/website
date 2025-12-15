const fs = require('fs/promises');
const fsSync = require('fs');
const path = require('path');
const os = require('os');

const candidateRoots = [
    path.join(__dirname, '..', '..', 'ticketv2-worker', 'logs'),
    path.join(__dirname, '..', 'logs'),
    path.join(process.cwd(), 'ticketv2-worker', 'logs'),
    path.join(process.cwd(), 'logs'),
    path.resolve('./logs'),
    path.join('/root', 'ticketv2-worker', 'logs'),
    path.join(os.homedir(), 'ticketv2-worker', 'logs')
];

const LOG_ROOT_CANDIDATES = Array.from(new Set(
    candidateRoots
        .filter(Boolean)
        .map((candidate) => path.resolve(candidate))
));

const CACHE_TTL_MS = 5 * 60 * 1000;
const channelCache = new Map();

function normalizeId(value) {
    if (value == null) return null;
    try {
        return String(value).trim();
    } catch (error) {
        return null;
    }
}

function getCachedEntry(channelId) {
    const entry = channelCache.get(channelId);
    if (!entry) {
        return null;
    }
    if ((Date.now() - entry.timestamp) > CACHE_TTL_MS) {
        channelCache.delete(channelId);
        return null;
    }
    return entry;
}

function setCacheEntry(channelId, logId) {
    channelCache.set(channelId, {
        logId: logId || null,
        timestamp: Date.now()
    });
}

async function readMetadata(filePath) {
    try {
        const raw = await fs.readFile(filePath, 'utf8');
        return JSON.parse(raw);
    } catch (error) {
        return null;
    }
}

async function scanForChannels(pending) {
    const results = new Map();
    for (const root of LOG_ROOT_CANDIDATES) {
        if (!pending.size) break;
        let entries;
        try {
            entries = await fs.readdir(root, { withFileTypes: true });
        } catch (error) {
            if (error.code !== 'ENOENT') {
                console.warn('[logLookup] Failed to read log root %s: %s', root, error.message);
            }
            continue;
        }

        for (const entry of entries) {
            if (!entry.isDirectory()) continue;
            const metadataPath = path.join(root, entry.name, 'metadata.json');
            const metadata = await readMetadata(metadataPath);
            const channelId = normalizeId(metadata?.channelId);
            if (!channelId || !pending.has(channelId)) continue;

            const record = {
                logId: entry.name,
                guildId: normalizeId(metadata?.guildId) || null
            };
            results.set(channelId, record);
            pending.delete(channelId);
            setCacheEntry(channelId, record.logId);
            if (!pending.size) break;
        }
    }
    return results;
}

async function findLogsForChannels(channelIds = []) {
    const normalizedIds = Array.from(new Set(channelIds
        .map((id) => normalizeId(id))
        .filter(Boolean)));

    if (!normalizedIds.length || !LOG_ROOT_CANDIDATES.length) {
        return new Map();
    }

    const pending = new Set();
    const results = new Map();

    normalizedIds.forEach((id) => {
        const cached = getCachedEntry(id);
        if (cached) {
            if (cached.logId) {
                results.set(id, { logId: cached.logId });
            }
        } else {
            pending.add(id);
        }
    });

    if (pending.size) {
        const found = await scanForChannels(pending);
        found.forEach((value, key) => results.set(key, value));
        pending.forEach((id) => setCacheEntry(id, null));
    }

    return results;
}

function resolveLogPaths(logId) {
    const normalized = normalizeId(logId);
    if (!normalized || !LOG_ROOT_CANDIDATES.length) {
        return null;
    }

    for (const root of LOG_ROOT_CANDIDATES) {
        const directory = path.join(root, normalized);
        const candidate = path.join(directory, 'index.html');
        try {
            if (fsSync.existsSync(candidate)) {
                return {
                    directory,
                    indexPath: candidate,
                    metadataPath: path.join(directory, 'metadata.json')
                };
            }
        } catch (error) {
            continue; // eslint-disable-line no-continue
        }
    }

    const fallbackRoot = LOG_ROOT_CANDIDATES[0];
    const directory = path.join(fallbackRoot, normalized);
    return {
        directory,
        indexPath: path.join(directory, 'index.html'),
        metadataPath: path.join(directory, 'metadata.json')
    };
}

function getLogFilePath(logId) {
    const resolved = resolveLogPaths(logId);
    return resolved?.indexPath || null;
}

async function getLogMetadata(logId) {
    const resolved = resolveLogPaths(logId);
    if (!resolved) {
        return null;
    }
    const metadata = await readMetadata(resolved.metadataPath);
    if (!metadata) {
        return null;
    }
    return metadata;
}

module.exports = {
    findLogsForChannels,
    getLogFilePath,
    getLogMetadata
};
