const db = require('../utils/database');
const { DataTypes } = require('sequelize');

module.exports = db.define('tasks', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  priority: { type: DataTypes.ENUM('LOW', 'MEDIUM', 'HIGH'), allowNull: false, defaultValue: 'MEDIUM' },
  category: { type: DataTypes.STRING(80), allowNull: true },
  status: { type: DataTypes.ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'), allowNull: false, defaultValue: 'PENDING' },
  dueAt: { type: DataTypes.DATE, allowNull: true },
  reminderAt: { type: DataTypes.DATE, allowNull: true },
  repeatRule: { type: DataTypes.STRING(120), allowNull: true },
  meetingId: { type: DataTypes.UUID, allowNull: true },
  calendarEventId: { type: DataTypes.UUID, allowNull: true },
  agreementId: { type: DataTypes.UUID, allowNull: true },
  callingId: { type: DataTypes.UUID, allowNull: true },
  callingActivityId: { type: DataTypes.UUID, allowNull: true },
  recurrenceSeriesId: { type: DataTypes.UUID, allowNull: true },
  recurrenceKey: { type: DataTypes.STRING(240), allowNull: true },
  reminderSentAt: { type: DataTypes.DATE, allowNull: true },
  completedAt: { type: DataTypes.DATE, allowNull: true },
  version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  deletedAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true, paranoid: false });
