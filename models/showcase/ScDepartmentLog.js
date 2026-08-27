const { BaseModel } = require('./BaseModel');

class ScDepartmentLog extends BaseModel {
    static tableName = 'department_logs';
    static jsonFields = ['changes'];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};
}

module.exports = ScDepartmentLog;
