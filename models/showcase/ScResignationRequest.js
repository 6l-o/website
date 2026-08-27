const { BaseModel } = require('./BaseModel');

class ScResignationRequest extends BaseModel {
    static tableName = 'resignation_requests';
    static jsonFields = [];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};
}

module.exports = ScResignationRequest;
