const { BaseModel } = require('./BaseModel');

class ScVacationRequest extends BaseModel {
    static tableName = 'vacation_requests';
    static jsonFields = [];
    static boolFields = [];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {};
}

module.exports = ScVacationRequest;
