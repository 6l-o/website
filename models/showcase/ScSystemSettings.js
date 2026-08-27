const { BaseModel } = require('./BaseModel');
const { getDb, generateId } = require('./database');

class ScSystemSettings extends BaseModel {
    static tableName = 'system_settings';
    static jsonFields = ['value'];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};

    /**
     * Get a setting value for a guild.
     * Accepts guildId explicitly (also used from services outside request context).
     */
    static async getForGuild(guildId, key, defaultValue = null) {
        const db = getDb(guildId);
        const row = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(key);
        if (!row) return defaultValue;
        try { return JSON.parse(row.value); } catch { return row.value; }
    }

    /**
     * Set a setting value for a guild (upsert).
     */
    static async setForGuild(guildId, key, value) {
        const db = getDb(guildId);
        const id = generateId();
        const now = new Date().toISOString();
        const jsonVal = JSON.stringify(value);
        db.prepare(`
            INSERT INTO system_settings (id, key, value, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt
        `).run(id, key, jsonVal, now, now);
        const updated = db.prepare('SELECT * FROM system_settings WHERE key = ?').get(key);
        return this._deserialize(updated, guildId, db);
    }
}

module.exports = ScSystemSettings;
