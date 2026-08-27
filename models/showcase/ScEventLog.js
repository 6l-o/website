const { BaseModel } = require('./BaseModel');

class ScEventLog extends BaseModel {
    static tableName = 'event_logs';
    static jsonFields = ['changes'];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};
}

module.exports = ScEventLog;
