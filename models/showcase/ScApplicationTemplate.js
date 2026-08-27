const { BaseModel } = require('./BaseModel');

class ScApplicationTemplate extends BaseModel {
    static tableName = 'application_templates';
    static jsonFields = ['questions'];
    static boolFields = ['isOpen'];
    static m2mConfig = {};
    static refConfig = {
        autoAssignRoleId: { table: 'roles' }
    };
    static instanceMethods = {};
}

module.exports = ScApplicationTemplate;
