const db = require('../utils/database');
const { DataTypes } = require('sequelize');

module.exports = db.define('meetings', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'OTHER', validate: { isIn: [['WARD_COUNCIL', 'BISHOPRIC', 'OTHER']] } },
  title: { type: DataTypes.STRING(160), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  location: { type: DataTypes.STRING(240), allowNull: true },
  startsAt: { type: DataTypes.DATE, allowNull: false },
  endsAt: { type: DataTypes.DATE, allowNull: true },
  reminderAt: { type: DataTypes.DATE, allowNull: true },
  reminderSentAt: { type: DataTypes.DATE, allowNull: true },
  callingId: { type: DataTypes.UUID, allowNull: true },
  callingActivityId: { type: DataTypes.UUID, allowNull: true },
  durationMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 60 },
  status: { type: DataTypes.ENUM('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'), allowNull: false, defaultValue: 'SCHEDULED' },
  participants: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  agenda: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  deletedAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true, paranoid: false });
