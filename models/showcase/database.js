/**
 * SQLite Database Manager for Showcase
 * Creates per-guild databases at db/{guildId}/showcase.db
 * Each guild gets isolated tables for fast, local data access
 */
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { AsyncLocalStorage } = require('async_hooks');
const crypto = require('crypto');

const guildContext = new AsyncLocalStorage();
const dbCache = new Map();
const DB_ROOT = path.join(__dirname, '..', '..', 'db');

function generateId() {
    return crypto.randomUUID();
}

function getDb(guildId) {
    if (!guildId) throw new Error('guildId is required for getDb');
    if (dbCache.has(guildId)) return dbCache.get(guildId);

    const dbDir = path.join(DB_ROOT, guildId);
    fs.mkdirSync(dbDir, { recursive: true });

    const dbPath = path.join(dbDir, 'showcase.db');
    const db = new Database(dbPath);

    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
    db.pragma('cache_size = -64000');
    db.pragma('foreign_keys = ON');
    db.pragma('temp_store = MEMORY');

    initTables(db);
    dbCache.set(guildId, db);
    return db;
}

function resolveGuildId(filter) {
    if (filter && filter.guildId) {
        const gid = filter.guildId;
        delete filter.guildId;
        return gid;
    }
    return guildContext.getStore() || null;
}

/* ── Model registry (avoids circular requires) ── */
const modelRegistry = {};
function registerModel(name, model) { modelRegistry[name] = model; }
function getModel(name) { return modelRegistry[name]; }

/* ── Table creation ── */
function initTables(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            discordId TEXT NOT NULL,
            username TEXT NOT NULL DEFAULT '',
            discriminator TEXT DEFAULT '0',
            globalName TEXT DEFAULT '',
            avatar TEXT DEFAULT '',
            isAdmin INTEGER DEFAULT 0,
            status TEXT DEFAULT 'pending',
            dutyHours REAL DEFAULT 0,
            earnings REAL DEFAULT 0,
            lastDutyStart TEXT,
            isOnDuty INTEGER DEFAULT 0,
            appliedAt TEXT,
            approvedAt TEXT,
            notes TEXT DEFAULT '',
            staffCategory TEXT DEFAULT 'none',
            citizenId TEXT DEFAULT '',
            characterName TEXT DEFAULT '',
            warningPoints INTEGER DEFAULT 0,
            strikePoints INTEGER DEFAULT 0,
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_users_discordId ON users(discordId);
        CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
        CREATE INDEX IF NOT EXISTS idx_users_staffCat ON users(staffCategory);
        CREATE INDEX IF NOT EXISTS idx_users_onDuty ON users(isOnDuty);

        CREATE TABLE IF NOT EXISTS roles (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            color TEXT DEFAULT '#d6cfc2',
            icon TEXT DEFAULT '',
            description TEXT DEFAULT '',
            permissions TEXT DEFAULT '{}',
            clothing TEXT DEFAULT '{}',
            hourlyRate REAL DEFAULT 0,
            isDefault INTEGER DEFAULT 0,
            "order" INTEGER DEFAULT 0,
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_roles_name ON roles(name);

        CREATE TABLE IF NOT EXISTS user_roles (
            userId TEXT NOT NULL,
            roleId TEXT NOT NULL,
            PRIMARY KEY (userId, roleId),
            FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (roleId) REFERENCES roles(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS applications (
            id TEXT PRIMARY KEY,
            discordId TEXT NOT NULL,
            username TEXT NOT NULL DEFAULT '',
            avatar TEXT DEFAULT '',
            templateId TEXT,
            answers TEXT DEFAULT '[]',
            status TEXT DEFAULT 'pending',
            reviewedBy TEXT,
            reviewedAt TEXT,
            notes TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_apps_discordId ON applications(discordId);
        CREATE INDEX IF NOT EXISTS idx_apps_status ON applications(status);
        CREATE INDEX IF NOT EXISTS idx_apps_templateId ON applications(templateId);

        CREATE TABLE IF NOT EXISTS application_templates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            questions TEXT DEFAULT '[]',
            isOpen INTEGER DEFAULT 0,
            autoAssignRoleId TEXT,
            webhookPending TEXT DEFAULT '',
            webhookApproved TEXT DEFAULT '',
            webhookRejected TEXT DEFAULT '',
            "order" INTEGER DEFAULT 0,
            createdBy TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS departments (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            icon TEXT DEFAULT '📋',
            color TEXT DEFAULT '#39FF14',
            pointFields TEXT DEFAULT '[]',
            showPointsOnProfile INTEGER DEFAULT 1,
            "order" INTEGER DEFAULT 0,
            active INTEGER DEFAULT 1,
            createdBy TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_depts_name ON departments(name);

        CREATE TABLE IF NOT EXISTS department_roles (
            departmentId TEXT NOT NULL,
            roleId TEXT NOT NULL,
            PRIMARY KEY (departmentId, roleId),
            FOREIGN KEY (departmentId) REFERENCES departments(id) ON DELETE CASCADE,
            FOREIGN KEY (roleId) REFERENCES roles(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS department_logs (
            id TEXT PRIMARY KEY,
            departmentId TEXT NOT NULL,
            action TEXT NOT NULL,
            targetId TEXT DEFAULT '',
            targetName TEXT DEFAULT '',
            targetDiscordId TEXT DEFAULT '',
            performedBy TEXT DEFAULT '',
            performedByName TEXT DEFAULT '',
            performedByDiscordId TEXT DEFAULT '',
            changes TEXT DEFAULT '[]',
            description TEXT DEFAULT '',
            ipAddress TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_deptlogs_dept ON department_logs(departmentId);
        CREATE INDEX IF NOT EXISTS idx_deptlogs_created ON department_logs(createdAt DESC);

        CREATE TABLE IF NOT EXISTS department_points (
            id TEXT PRIMARY KEY,
            departmentId TEXT NOT NULL,
            userId TEXT NOT NULL,
            discordId TEXT NOT NULL,
            year INTEGER NOT NULL,
            month INTEGER NOT NULL,
            week INTEGER NOT NULL,
            points TEXT DEFAULT '{}',
            updatedBy TEXT DEFAULT '',
            updatedByName TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_deptpts_unique ON department_points(departmentId, userId, year, month, week);
        CREATE INDEX IF NOT EXISTS idx_deptpts_lookup ON department_points(departmentId, year, month, week);
        CREATE INDEX IF NOT EXISTS idx_deptpts_user ON department_points(userId, year, month);

        CREATE TABLE IF NOT EXISTS duty_sessions (
            id TEXT PRIMARY KEY,
            userId TEXT NOT NULL,
            discordId TEXT NOT NULL,
            startTime TEXT NOT NULL,
            endTime TEXT,
            hours REAL DEFAULT 0,
            earnings REAL DEFAULT 0,
            hourlyRate REAL DEFAULT 0,
            status TEXT DEFAULT 'active',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_duty_userId ON duty_sessions(userId);
        CREATE INDEX IF NOT EXISTS idx_duty_start ON duty_sessions(startTime DESC);
        CREATE INDEX IF NOT EXISTS idx_duty_status ON duty_sessions(status);

        CREATE TABLE IF NOT EXISTS event_logs (
            id TEXT PRIMARY KEY,
            action TEXT NOT NULL,
            targetType TEXT DEFAULT 'user',
            targetId TEXT DEFAULT '',
            targetName TEXT DEFAULT '',
            targetDiscordId TEXT DEFAULT '',
            performedBy TEXT DEFAULT '',
            performedByName TEXT DEFAULT '',
            performedByDiscordId TEXT DEFAULT '',
            changes TEXT DEFAULT '[]',
            description TEXT DEFAULT '',
            ipAddress TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_evtlogs_action ON event_logs(action);
        CREATE INDEX IF NOT EXISTS idx_evtlogs_created ON event_logs(createdAt DESC);

        CREATE TABLE IF NOT EXISTS resignation_requests (
            id TEXT PRIMARY KEY,
            userId TEXT NOT NULL,
            discordId TEXT NOT NULL,
            username TEXT NOT NULL DEFAULT '',
            reason TEXT NOT NULL DEFAULT '',
            status TEXT DEFAULT 'pending',
            reviewedBy TEXT DEFAULT '',
            reviewedByName TEXT DEFAULT '',
            reviewNote TEXT DEFAULT '',
            reviewedAt TEXT,
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_resign_userId ON resignation_requests(userId);
        CREATE INDEX IF NOT EXISTS idx_resign_status ON resignation_requests(status);

        CREATE TABLE IF NOT EXISTS vacation_requests (
            id TEXT PRIMARY KEY,
            userId TEXT NOT NULL,
            discordId TEXT NOT NULL,
            username TEXT NOT NULL DEFAULT '',
            type TEXT NOT NULL DEFAULT 'vacation',
            startDate TEXT NOT NULL,
            endDate TEXT NOT NULL,
            reason TEXT NOT NULL DEFAULT '',
            status TEXT DEFAULT 'pending',
            reviewedBy TEXT DEFAULT '',
            reviewedByName TEXT DEFAULT '',
            reviewNote TEXT DEFAULT '',
            reviewedAt TEXT,
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_vac_userId ON vacation_requests(userId);
        CREATE INDEX IF NOT EXISTS idx_vac_status ON vacation_requests(status);

        CREATE TABLE IF NOT EXISTS showcases (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            imageUrl TEXT NOT NULL,
            "order" INTEGER DEFAULT 1,
            active INTEGER DEFAULT 1,
            createdBy TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS system_settings (
            id TEXT PRIMARY KEY,
            key TEXT NOT NULL,
            value TEXT DEFAULT 'null',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_settings_key ON system_settings(key);

        CREATE TABLE IF NOT EXISTS weekly_managers (
            id TEXT PRIMARY KEY,
            departmentId TEXT NOT NULL,
            year INTEGER NOT NULL,
            month INTEGER NOT NULL,
            week INTEGER NOT NULL,
            userId TEXT NOT NULL,
            discordId TEXT NOT NULL,
            username TEXT DEFAULT '',
            avatar TEXT DEFAULT '',
            rank INTEGER NOT NULL,
            updatedBy TEXT DEFAULT '',
            updatedByName TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_wm_unique ON weekly_managers(departmentId, year, month, week, rank);
        CREATE INDEX IF NOT EXISTS idx_wm_lookup ON weekly_managers(departmentId, year, month, week);

        CREATE TABLE IF NOT EXISTS rule_groups (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            icon TEXT DEFAULT '📋',
            color TEXT DEFAULT '#39ff14',
            "order" INTEGER DEFAULT 0,
            isActive INTEGER DEFAULT 1,
            createdBy TEXT DEFAULT '',
            createdByName TEXT DEFAULT '',
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_rulegroups_order ON rule_groups("order");

        CREATE TABLE IF NOT EXISTS rule_items (
            id TEXT PRIMARY KEY,
            groupId TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            "order" INTEGER DEFAULT 0,
            createdAt TEXT DEFAULT (datetime('now')),
            updatedAt TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (groupId) REFERENCES rule_groups(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_ruleitems_groupId ON rule_items(groupId);
        CREATE INDEX IF NOT EXISTS idx_ruleitems_order ON rule_items("order");
    `);
}

function closeAll() {
    for (const [, db] of dbCache) {
        try { db.close(); } catch (e) { /* ignore */ }
    }
    dbCache.clear();
}

module.exports = { getDb, generateId, guildContext, resolveGuildId, closeAll, DB_ROOT, registerModel, getModel };
