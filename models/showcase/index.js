// Barrel export for all showcase models (SQLite-backed)
const { registerModel } = require('./database');

const ScUser = require('./ScUser');
const ScRole = require('./ScRole');
const ScApplication = require('./ScApplication');
const ScApplicationTemplate = require('./ScApplicationTemplate');
const ScDepartment = require('./ScDepartment');
const ScDepartmentPoints = require('./ScDepartmentPoints');
const ScDepartmentLog = require('./ScDepartmentLog');
const ScDutySession = require('./ScDutySession');
const ScEventLog = require('./ScEventLog');
const ScResignationRequest = require('./ScResignationRequest');
const ScVacationRequest = require('./ScVacationRequest');
const ScShowcase = require('./ScShowcase');
const ScSystemSettings = require('./ScSystemSettings');
const ScWeeklyManager = require('./ScWeeklyManager');

// Register models for cross-model populate resolution
registerModel('ScUser', ScUser);
registerModel('ScRole', ScRole);
registerModel('ScApplication', ScApplication);
registerModel('ScApplicationTemplate', ScApplicationTemplate);
registerModel('ScDepartment', ScDepartment);
registerModel('ScDepartmentPoints', ScDepartmentPoints);
registerModel('ScDepartmentLog', ScDepartmentLog);
registerModel('ScDutySession', ScDutySession);
registerModel('ScEventLog', ScEventLog);
registerModel('ScResignationRequest', ScResignationRequest);
registerModel('ScVacationRequest', ScVacationRequest);
registerModel('ScShowcase', ScShowcase);
registerModel('ScSystemSettings', ScSystemSettings);
registerModel('ScWeeklyManager', ScWeeklyManager);

module.exports = {
    ScUser, ScRole, ScApplication, ScApplicationTemplate,
    ScDepartment, ScDepartmentPoints, ScDepartmentLog,
    ScDutySession, ScEventLog, ScResignationRequest,
    ScVacationRequest, ScShowcase, ScSystemSettings, ScWeeklyManager
};
