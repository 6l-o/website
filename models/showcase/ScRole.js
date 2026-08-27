const { BaseModel } = require('./BaseModel');

class ScRole extends BaseModel {
    static tableName = 'roles';
    static jsonFields = ['permissions', 'clothing'];
    static boolFields = ['isDefault'];
    static m2mConfig = {};
    static refConfig = {};
    static instanceMethods = {
        toPublicJSON() {
            return {
                id: this._id, _id: this._id, guildId: this.guildId,
                name: this.name, color: this.color, icon: this.icon,
                description: this.description, permissions: this.permissions,
                clothing: this.clothing, hourlyRate: this.hourlyRate,
                isDefault: this.isDefault, order: this.order, createdAt: this.createdAt
            };
        }
    };
}

module.exports = ScRole;
