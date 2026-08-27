const { BaseModel } = require('./BaseModel');

class ScDepartment extends BaseModel {
    static tableName = 'departments';
    static jsonFields = ['pointFields'];
    static boolFields = ['showPointsOnProfile', 'active'];
    static m2mConfig = {
        roles: { joinTable: 'department_roles', joinFk: 'departmentId', targetFk: 'roleId', targetTable: 'roles', targetModelName: 'ScRole' }
    };
    static refConfig = {};
    static instanceMethods = {
        toPublicJSON() {
            return {
                id: this._id, _id: this._id, guildId: this.guildId,
                name: this.name, description: this.description,
                icon: this.icon, color: this.color, roles: this.roles,
                pointFields: this.pointFields, showPointsOnProfile: this.showPointsOnProfile,
                order: this.order, active: this.active, createdAt: this.createdAt
            };
        }
    };
}

module.exports = ScDepartment;
