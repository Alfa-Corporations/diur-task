const db = require('../utils/database');
const { DataTypes } = require('sequelize');

module.exports = db.define('agreements', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  responsible: { type: DataTypes.STRING(240), allowNull: true },
  observations: { type: DataTypes.TEXT, allowNull: true },
  dueAt: { type: DataTypes.DATE, allowNull: true },
  meetingId: { type: DataTypes.UUID, allowNull: true },
  completedAt: { type: DataTypes.DATE, allowNull: true },
  version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  deletedAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true, paranoid: false });
