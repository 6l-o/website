const { BaseModel } = require('./BaseModel');
const { getDb } = require('./database');

class ScDutySession extends BaseModel {
    static tableName = 'duty_sessions';
    static jsonFields = [];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};

    /**
     * Sum hours & earnings for a single user in a date range.
     * Returns { totalHours, totalEarnings }
     */
    static sumByUser(guildId, userId, startDate, endDate) {
        const db = getDb(guildId);
        const uid = userId?._id || userId?.id || userId?.toString?.() || userId;
        const r = db.prepare(`
            SELECT COALESCE(SUM(hours), 0) as totalHours,
                   COALESCE(SUM(earnings), 0) as totalEarnings
            FROM duty_sessions
            WHERE userId = ? AND status = 'completed'
              AND endTime >= ? AND endTime <= ?
        `).get(uid, startDate instanceof Date ? startDate.toISOString() : startDate,
               endDate instanceof Date ? endDate.toISOString() : endDate);
        return r || { totalHours: 0, totalEarnings: 0 };
    }

    /**
     * Sum hours & earnings grouped by user for a date range.
     * Returns [{ _id: userId, totalEarnings, totalHours }]
     */
    static sumByPeriod(guildId, startDate, endDate) {
        const db = getDb(guildId);
        return db.prepare(`
            SELECT userId as _id,
                   COALESCE(SUM(earnings), 0) as totalEarnings,
                   COALESCE(SUM(hours), 0) as totalHours
            FROM duty_sessions
            WHERE status = 'completed'
              AND endTime >= ? AND endTime <= ?
            GROUP BY userId
        `).all(startDate instanceof Date ? startDate.toISOString() : startDate,
               endDate instanceof Date ? endDate.toISOString() : endDate);
    }
}

module.exports = ScDutySession;
