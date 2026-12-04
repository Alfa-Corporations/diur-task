import { models } from "./index.js";

let initialized = false;

/** Registers every foreign-key relationship for the Sequelize models. */
export const initModels = (): void => {
  if (initialized) return;
  initialized = true;

  const { User, Session, PasswordResetToken, Task, UserPreferences, Meeting, Agreement } = models;
  const {
    CalendarEvent,
    PersonalGoal,
    Notification,
    Subtask,
    AgendaItem,
    MeetingMinutes,
    ServiceActivity,
    GoalStep,
    GoalProgress,
    Habit,
    HabitLog,
    DiaryEntry,
    ScriptureStudy,
    LibraryItem,
    SyncOperation,
    IdempotencyRecord,
    MessageTemplate,
    PersonalMessage,
    NotificationPreference,
  } = models;

  User.hasMany(Session, { foreignKey: "userId", onDelete: "CASCADE", onUpdate: "CASCADE" });
  Session.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(PasswordResetToken, {
    foreignKey: "userId",
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  });
  PasswordResetToken.belongsTo(User, { foreignKey: "userId" });
  User.hasOne(UserPreferences, {
    foreignKey: "userId",
    onDelete: "CASCADE",
    onUpdate: "CASCADE",
  });
  UserPreferences.belongsTo(User, { foreignKey: "userId" });

  User.hasMany(Task, { foreignKey: "userId", onDelete: "CASCADE", onUpdate: "CASCADE" });
  Task.belongsTo(User, { foreignKey: "userId" });
  Meeting.hasMany(Task, { foreignKey: "meetingId", onDelete: "SET NULL", onUpdate: "CASCADE" });
  Task.belongsTo(Meeting, { foreignKey: "meetingId" });
  Agreement.hasMany(Task, {
    foreignKey: "agreementId",
    onDelete: "SET NULL",
    onUpdate: "CASCADE",
  });
  Task.belongsTo(Agreement, { foreignKey: "agreementId" });
  Task.hasMany(Subtask, { foreignKey: "taskId", onDelete: "CASCADE", onUpdate: "CASCADE" });
  Subtask.belongsTo(Task, { foreignKey: "taskId" });
  User.hasMany(Subtask, { foreignKey: "userId", onDelete: "CASCADE", onUpdate: "CASCADE" });
  Subtask.belongsTo(User, { foreignKey: "userId" });

  User.hasMany(Meeting, { foreignKey: "userId", onDelete: "CASCADE", onUpdate: "CASCADE" });
  Meeting.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(Agreement, { foreignKey: "userId", onDelete: "CASCADE", onUpdate: "CASCADE" });
  Agreement.belongsTo(User, { foreignKey: "userId" });
  Meeting.hasMany(Agreement, {
    foreignKey: "meetingId",
    onDelete: "SET NULL",
    onUpdate: "CASCADE",
  });
  Agreement.belongsTo(Meeting, { foreignKey: "meetingId" });
  Meeting.hasMany(AgendaItem, { foreignKey: "meetingId", onDelete: "CASCADE" });
  AgendaItem.belongsTo(Meeting, { foreignKey: "meetingId" });
  Meeting.hasOne(MeetingMinutes, { foreignKey: "meetingId", onDelete: "CASCADE" });
  MeetingMinutes.belongsTo(Meeting, { foreignKey: "meetingId" });
  User.hasMany(AgendaItem, { foreignKey: "userId", onDelete: "CASCADE" });
  AgendaItem.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(MeetingMinutes, { foreignKey: "userId", onDelete: "CASCADE" });
  MeetingMinutes.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(ServiceActivity, { foreignKey: "userId", onDelete: "CASCADE" });
  ServiceActivity.belongsTo(User, { foreignKey: "userId" });

  User.hasMany(CalendarEvent, { foreignKey: "userId", onDelete: "CASCADE" });
  CalendarEvent.belongsTo(User, { foreignKey: "userId" });
  Meeting.hasMany(CalendarEvent, { foreignKey: "meetingId", onDelete: "SET NULL" });
  CalendarEvent.belongsTo(Meeting, { foreignKey: "meetingId" });
  Task.hasMany(CalendarEvent, { foreignKey: "taskId", onDelete: "SET NULL" });
  CalendarEvent.belongsTo(Task, { foreignKey: "taskId" });

  User.hasMany(PersonalGoal, { foreignKey: "userId", onDelete: "CASCADE" });
  PersonalGoal.belongsTo(User, { foreignKey: "userId" });
  PersonalGoal.hasMany(GoalStep, { foreignKey: "goalId", onDelete: "CASCADE" });
  GoalStep.belongsTo(PersonalGoal, { foreignKey: "goalId" });
  PersonalGoal.hasMany(GoalProgress, { foreignKey: "goalId", onDelete: "CASCADE" });
  GoalProgress.belongsTo(PersonalGoal, { foreignKey: "goalId" });
  User.hasMany(GoalStep, { foreignKey: "userId", onDelete: "CASCADE" });
  GoalStep.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(GoalProgress, { foreignKey: "userId", onDelete: "CASCADE" });
  GoalProgress.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(Habit, { foreignKey: "userId", onDelete: "CASCADE" });
  Habit.belongsTo(User, { foreignKey: "userId" });
  Habit.hasMany(HabitLog, { foreignKey: "habitId", onDelete: "CASCADE" });
  HabitLog.belongsTo(Habit, { foreignKey: "habitId" });
  User.hasMany(HabitLog, { foreignKey: "userId", onDelete: "CASCADE" });
  HabitLog.belongsTo(User, { foreignKey: "userId" });

  User.hasMany(Notification, { foreignKey: "userId", onDelete: "CASCADE" });
  Notification.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(DiaryEntry, { foreignKey: "userId", onDelete: "CASCADE" });
  DiaryEntry.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(ScriptureStudy, { foreignKey: "userId", onDelete: "CASCADE" });
  ScriptureStudy.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(LibraryItem, { foreignKey: "userId", onDelete: "CASCADE" });
  LibraryItem.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(SyncOperation, { foreignKey: "userId", onDelete: "CASCADE" });
  SyncOperation.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(IdempotencyRecord, { foreignKey: "userId", onDelete: "CASCADE" });
  IdempotencyRecord.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(MessageTemplate, { foreignKey: "userId", onDelete: "CASCADE" });
  MessageTemplate.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(PersonalMessage, { foreignKey: "userId", onDelete: "CASCADE" });
  PersonalMessage.belongsTo(User, { foreignKey: "userId" });
  User.hasMany(NotificationPreference, { foreignKey: "userId", onDelete: "CASCADE" });
  NotificationPreference.belongsTo(User, { foreignKey: "userId" });
  MessageTemplate.hasMany(PersonalMessage, { foreignKey: "templateId", onDelete: "SET NULL" });
  PersonalMessage.belongsTo(MessageTemplate, { foreignKey: "templateId" });
};
