const db = require('../utils/database');
const { DataTypes } = require('sequelize');

module.exports = db.define('calendar_events', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  category: { type: DataTypes.ENUM('SERVICE', 'FAMILY', 'WORK', 'PERSONAL', 'GOAL', 'MEETING', 'REMINDER'), allowNull: false, defaultValue: 'PERSONAL' },
  startsAt: { type: DataTypes.DATE, allowNull: false },
  endsAt: { type: DataTypes.DATE, allowNull: true },
  repeatRule: { type: DataTypes.STRING(120), allowNull: true },
  reminderAt: { type: DataTypes.DATE, allowNull: true },
  reminderSentAt: { type: DataTypes.DATE, allowNull: true },
  callingId: { type: DataTypes.UUID, allowNull: true },
  callingActivityId: { type: DataTypes.UUID, allowNull: true },
  version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  deletedAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true, paranoid: false });
