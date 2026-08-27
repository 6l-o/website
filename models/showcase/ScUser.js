const { BaseModel } = require('./BaseModel');
const { getDb, guildContext } = require('./database');

class ScUser extends BaseModel {
    static tableName = 'users';
    static jsonFields = [];
    static boolFields = ['isAdmin', 'isOnDuty'];
    static m2mConfig = {
        roles: { joinTable: 'user_roles', joinFk: 'userId', targetFk: 'roleId', targetTable: 'roles', targetModelName: 'ScRole' }
    };
    static refConfig = {};
    static instanceMethods = {
        getAvatarUrl(size = 128) {
            if (this.avatar && this.avatar.startsWith('http')) return this.avatar;
            if (this.avatar) {
                const ext = this.avatar.startsWith('a_') ? 'gif' : 'png';
                return `https://cdn.discordapp.com/avatars/${this.discordId}/${this.avatar}.${ext}?size=${size}`;
            }
            try { return `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(this.discordId) >> 22n) % 6}.png`; }
            catch { return 'https://cdn.discordapp.com/embed/avatars/0.png'; }
        },
        toPublicJSON() {
            return {
                id: this._id, _id: this._id, guildId: this.guildId,
                discordId: this.discordId, username: this.username, globalName: this.globalName,
                avatar: typeof this.getAvatarUrl === 'function' ? this.getAvatarUrl() : this.avatar,
                roles: this.roles, isAdmin: this.isAdmin, status: this.status,
                dutyHours: this.dutyHours, earnings: this.earnings, isOnDuty: this.isOnDuty,
                staffCategory: this.staffCategory || 'none',
                citizenId: this.citizenId || '', characterName: this.characterName || '',
                warningPoints: this.warningPoints || 0, strikePoints: this.strikePoints || 0,
                createdAt: this.createdAt
            };
        }
    };

    // Override to handle roles filter: { roles: roleId } or { roles: { $size: 0 } }
    static _buildCondition(key, val) {
        if (key === 'roles') {
            if (typeof val === 'object' && val !== null && '$size' in val && val.$size === 0) {
                return { cond: 'id NOT IN (SELECT userId FROM user_roles)', par: [] };
            }
            const rid = (val?._id || val?.id || val)?.toString?.() ?? val;
            return { cond: 'id IN (SELECT userId FROM user_roles WHERE roleId = ?)', par: [rid] };
        }
        return super._buildCondition(key, val);
    }

    /* ── Aggregate helpers (replace Mongoose aggregate calls) ── */

    static roleCounts(guildId) {
        const db = getDb(guildId);
        return db.prepare('SELECT roleId as _id, COUNT(*) as count FROM user_roles GROUP BY roleId').all();
    }

    static sumField(guildId, field, filter = {}) {
        const db = getDb(guildId);
        let where = ''; const params = [];
        if (filter.status) { where = 'WHERE status = ?'; params.push(filter.status); }
        const r = db.prepare(`SELECT COALESCE(SUM("${field}"), 0) as total FROM users ${where}`).get(...params);
        return r?.total || 0;
    }

    static removeRoleFromAll(guildId, roleId) {
        const db = getDb(guildId);
        db.prepare('DELETE FROM user_roles WHERE roleId = ?').run(roleId);
    }
}

module.exports = ScUser;
