const { BaseModel } = require('./BaseModel');

class ScWeeklyManager extends BaseModel {
    static tableName = 'weekly_managers';
    static jsonFields = [];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {
        userId: { table: 'users' }
    };
    static instanceMethods = {};
}

module.exports = ScWeeklyManager;
