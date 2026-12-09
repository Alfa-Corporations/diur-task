const db = require('../utils/database');
const { DataTypes } = require('sequelize');

const Template = db.define('communication_templates', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'REMINDER' },
  content: { type: DataTypes.TEXT, allowNull: false },
}, { timestamps: true });

const Message = db.define('communication_messages', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  templateId: { type: DataTypes.UUID, allowNull: true },
  subject: { type: DataTypes.STRING(240), allowNull: true },
  recipient: { type: DataTypes.STRING(240), allowNull: true },
  category: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'REMINDER' },
  content: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.ENUM('DRAFT', 'READY', 'COMPLETED'), allowNull: false, defaultValue: 'DRAFT' },
  sentAt: { type: DataTypes.DATE, allowNull: true },
}, { timestamps: true });

module.exports = { Template, Message };
