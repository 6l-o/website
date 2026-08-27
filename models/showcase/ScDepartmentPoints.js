const { BaseModel } = require('./BaseModel');
const { getDb } = require('./database');

class ScDepartmentPoints extends BaseModel {
    static tableName = 'department_points';
    static jsonFields = ['points'];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};

    /**
     * Top users by total points in a given month across all departments.
     * Returns [{ _id: userId, totalPoints: Number }]
     */
    static topUsersByMonth(guildId, year, month, limit = 3) {
        const db = getDb(guildId);
        return db.prepare(`
            SELECT dp.userId as _id,
                   COALESCE(SUM(CAST(je.value AS REAL)), 0) as totalPoints
            FROM department_points dp, json_each(dp.points) je
            WHERE dp.year = ? AND dp.month = ?
              AND dp.points IS NOT NULL AND dp.points != '{}' AND dp.points != 'null'
            GROUP BY dp.userId
            ORDER BY totalPoints DESC
            LIMIT ?
        `).all(year, month, limit);
    }

    /**
     * Top users for specific departments.
     * Returns [{ _id: userId, totalPoints: Number }]
     */
    static topUsersByMonthForDepts(guildId, year, month, deptIds, limit = 3) {
        if (!deptIds.length) return [];
        const db = getDb(guildId);
        const ph = deptIds.map(() => '?').join(',');
        return db.prepare(`
            SELECT dp.userId as _id,
                   COALESCE(SUM(CAST(je.value AS REAL)), 0) as totalPoints
            FROM department_points dp, json_each(dp.points) je
            WHERE dp.year = ? AND dp.month = ?
              AND dp.departmentId IN (${ph})
              AND dp.points IS NOT NULL AND dp.points != '{}' AND dp.points != 'null'
            GROUP BY dp.userId
            ORDER BY totalPoints DESC
            LIMIT ?
        `).all(year, month, ...deptIds, limit);
    }
}

module.exports = ScDepartmentPoints;
