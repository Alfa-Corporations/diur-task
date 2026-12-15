const models = require('./index');

/** Ejecuta la operacion local de initModels y documenta su uso en el proyecto. */
const initModels = () => {
  const { User, Task, Meeting, Agreement, Activity, CalendarEvent, CommunicationTemplate, CommunicationMessage,
    Goal, Habit, DiaryEntry, ScriptureStudy, LibraryItem, NotificationPreference, Notification, RefreshSession,
    OrganizationUnit, MeetingShare, Calling, CallingResponsibility, CallingActivity, CallingResource,
    MemberCalling, CallingContentHistory, CallingPermission, MemberActivityHistory } = models;

  OrganizationUnit.hasMany(OrganizationUnit, { as: 'children', foreignKey: 'parentId', onDelete: 'RESTRICT' });
  OrganizationUnit.belongsTo(OrganizationUnit, { as: 'parent', foreignKey: 'parentId' });
  OrganizationUnit.hasMany(User, { foreignKey: 'unitId', onDelete: 'SET NULL' });
  User.belongsTo(OrganizationUnit, { as: 'unit', foreignKey: 'unitId' });
  User.hasMany(Task, { foreignKey: 'userId', onDelete: 'CASCADE' });
  Task.belongsTo(User, { foreignKey: 'userId' });
  User.hasMany(Meeting, { foreignKey: 'userId', onDelete: 'CASCADE' });
  Meeting.belongsTo(User, { as: 'owner', foreignKey: 'userId' });
  User.hasMany(Agreement, { foreignKey: 'userId', onDelete: 'CASCADE' });
  Agreement.belongsTo(User, { foreignKey: 'userId' });
  User.hasMany(Activity, { foreignKey: 'userId', onDelete: 'CASCADE' });
  Activity.belongsTo(User, { foreignKey: 'userId' });
  User.hasMany(CalendarEvent, { foreignKey: 'userId', onDelete: 'CASCADE' });
  CalendarEvent.belongsTo(User, { foreignKey: 'userId' });
  User.hasMany(CommunicationTemplate, { foreignKey: 'userId', onDelete: 'CASCADE' });
  User.hasMany(CommunicationMessage, { foreignKey: 'userId', onDelete: 'CASCADE' });
  [Goal, Habit, DiaryEntry, ScriptureStudy, LibraryItem].forEach(model => {
    User.hasMany(model, { foreignKey: 'userId', onDelete: 'CASCADE' });
    model.belongsTo(User, { foreignKey: 'userId' });
  });
  User.hasOne(NotificationPreference, { foreignKey: 'userId', onDelete: 'CASCADE' });
  User.hasMany(Notification, { foreignKey: 'userId', onDelete: 'CASCADE' });
  User.hasMany(RefreshSession, { foreignKey: 'userId', onDelete: 'CASCADE' });
  Meeting.hasMany(MeetingShare, { foreignKey: 'meetingId', onDelete: 'CASCADE' });
  MeetingShare.belongsTo(Meeting, { foreignKey: 'meetingId' });
  User.hasMany(MeetingShare, { as: 'meetingShares', foreignKey: 'userId', onDelete: 'CASCADE' });
  MeetingShare.belongsTo(User, { as: 'sharedWithUser', foreignKey: 'userId' });
  Calling.hasMany(CallingResponsibility, { as: 'responsibilities', foreignKey: 'callingId', onDelete: 'CASCADE' });
  CallingResponsibility.belongsTo(Calling, { as: 'calling', foreignKey: 'callingId' });
  OrganizationUnit.hasMany(CallingResponsibility, { foreignKey: 'organizationUnitId', onDelete: 'SET NULL' });
  CallingResponsibility.belongsTo(OrganizationUnit, { as: 'organizationUnit', foreignKey: 'organizationUnitId' });
  Calling.hasMany(CallingActivity, { as: 'activities', foreignKey: 'callingId', onDelete: 'CASCADE' });
  CallingActivity.belongsTo(Calling, { as: 'calling', foreignKey: 'callingId' });
  OrganizationUnit.hasMany(CallingActivity, { foreignKey: 'organizationUnitId', onDelete: 'SET NULL' });
  CallingActivity.belongsTo(OrganizationUnit, { as: 'organizationUnit', foreignKey: 'organizationUnitId' });
  Calling.hasMany(CallingResource, { as: 'resources', foreignKey: 'callingId', onDelete: 'CASCADE' });
  CallingResource.belongsTo(Calling, { as: 'calling', foreignKey: 'callingId' });
  OrganizationUnit.hasMany(CallingResource, { foreignKey: 'organizationUnitId', onDelete: 'SET NULL' });
  CallingResource.belongsTo(OrganizationUnit, { as: 'organizationUnit', foreignKey: 'organizationUnitId' });
  CallingActivity.belongsTo(CallingResponsibility, { as: 'responsibility', foreignKey: 'responsibilityId', onDelete: 'SET NULL' });
  Calling.hasMany(MemberCalling, { foreignKey: 'callingId', onDelete: 'CASCADE' });
  MemberCalling.belongsTo(Calling, { as: 'calling', foreignKey: 'callingId' });
  OrganizationUnit.hasMany(MemberCalling, { foreignKey: 'organizationUnitId', onDelete: 'SET NULL' });
  MemberCalling.belongsTo(OrganizationUnit, { as: 'organizationUnit', foreignKey: 'organizationUnitId' });
  User.hasMany(MemberCalling, { foreignKey: 'userId', onDelete: 'CASCADE' });
  MemberCalling.belongsTo(User, { foreignKey: 'userId' });
  MemberCalling.belongsTo(User, { as: 'assignedByUser', foreignKey: 'assignedBy', onDelete: 'SET NULL' });
  OrganizationUnit.hasMany(CallingPermission, { foreignKey: 'organizationUnitId', onDelete: 'CASCADE' });
  CallingPermission.belongsTo(OrganizationUnit, { as: 'organizationUnit', foreignKey: 'organizationUnitId' });
  User.hasMany(CallingPermission, { foreignKey: 'userId', onDelete: 'CASCADE' });
  CallingPermission.belongsTo(User, { as: 'leader', foreignKey: 'userId' });
  CallingPermission.belongsTo(User, { as: 'grantedByUser', foreignKey: 'grantedBy' });
  Task.belongsTo(Calling, { as: 'calling', foreignKey: 'callingId', onDelete: 'SET NULL' });
  Task.belongsTo(CallingActivity, { as: 'callingActivity', foreignKey: 'callingActivityId', onDelete: 'SET NULL' });
  Task.belongsTo(CalendarEvent, { as: 'calendarEvent', foreignKey: 'calendarEventId', onDelete: 'SET NULL' });
  [CalendarEvent, Meeting, Activity].forEach(model => {
    model.belongsTo(Calling, { as: 'calling', foreignKey: 'callingId', onDelete: 'SET NULL' });
    model.belongsTo(CallingActivity, { as: 'callingActivity', foreignKey: 'callingActivityId', onDelete: 'SET NULL' });
  });
  Calling.hasMany(CallingContentHistory, { foreignKey: 'callingId', onDelete: 'CASCADE' });
  CallingContentHistory.belongsTo(Calling, { foreignKey: 'callingId' });
  CallingContentHistory.belongsTo(User, { foreignKey: 'userId' });
  User.hasMany(MemberActivityHistory, { foreignKey: 'userId', onDelete: 'CASCADE' });
  MemberActivityHistory.belongsTo(User, { foreignKey: 'userId' });
};

module.exports = initModels;
