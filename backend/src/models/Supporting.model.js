const db = require('../utils/database');
const { DataTypes } = require('sequelize');

const NotificationPreference = db.define('notification_preferences', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false, unique: true },
  tasks: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  deadlines: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  meetings: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  activities: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  goals: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  habits: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  sync: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  pushEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  remindersEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  allowedStartHour: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 8 },
  allowedEndHour: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 21 },
  timeZone: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'UTC' },
}, { timestamps: true });

const Notification = db.define('notifications', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  body: { type: DataTypes.TEXT, allowNull: false },
  sourceKey: { type: DataTypes.STRING(240), allowNull: true },
  readAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true });

const RefreshSession = db.define('refresh_sessions', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  tokenHash: { type: DataTypes.STRING(128), allowNull: false },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  revokedAt: { type: DataTypes.DATE, allowNull: true },
  userAgent: { type: DataTypes.STRING(500), allowNull: true },
}, { timestamps: true });

const Attendance = db.define('attendance_counts', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  label: { type: DataTypes.STRING(160), allowNull: true },
}, { timestamps: true });

module.exports = { NotificationPreference, Notification, RefreshSession, Attendance };
