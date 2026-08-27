const { BaseModel } = require('./BaseModel');

class ScShowcase extends BaseModel {
    static tableName = 'showcases';
    static jsonFields = [];
    static boolFields = ['active'];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};
}

module.exports = ScShowcase;
