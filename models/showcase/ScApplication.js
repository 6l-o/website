const { BaseModel } = require('./BaseModel');

class ScApplication extends BaseModel {
    static tableName = 'applications';
    static jsonFields = ['answers'];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {
        reviewedBy: { table: 'users' },
        templateId: { table: 'application_templates' }
    };
    static instanceMethods = {};
}

module.exports = ScApplication;
