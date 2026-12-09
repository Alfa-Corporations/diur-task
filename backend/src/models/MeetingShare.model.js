const db = require('../utils/database');
const { DataTypes } = require('sequelize');

/** Guarda el acceso explícito y el permiso concedido a cada usuario invitado a una reunión. */
module.exports = db.define('meeting_shares', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  meetingId: { type: DataTypes.UUID, allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: false },
  grantedBy: { type: DataTypes.UUID, allowNull: false },
  permission: { type: DataTypes.ENUM('VIEW', 'EDIT'), allowNull: false, defaultValue: 'VIEW' },
}, {
  timestamps: true,
  indexes: [{ unique: true, fields: ['meetingId', 'userId'] }],
});
