const db = require('../utils/database');
const { DataTypes } = require('sequelize');

module.exports = db.define('activities', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  kind: { type: DataTypes.ENUM('SERVICE', 'FELLOWSHIP', 'MEETING_PREP', 'ASSIGNMENT', 'ADMINISTRATIVE'), allowNull: false },
  location: { type: DataTypes.STRING(240), allowNull: true },
  responsible: { type: DataTypes.STRING(240), allowNull: true },
  materials: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  startsAt: { type: DataTypes.DATE, allowNull: false },
  endsAt: { type: DataTypes.DATE, allowNull: true },
  reminderAt: { type: DataTypes.DATE, allowNull: true },
  reminderSentAt: { type: DataTypes.DATE, allowNull: true },
  callingId: { type: DataTypes.UUID, allowNull: true },
  callingActivityId: { type: DataTypes.UUID, allowNull: true },
  status: { type: DataTypes.ENUM('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'), allowNull: false, defaultValue: 'PLANNED' },
  version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  deletedAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true, paranoid: false });
