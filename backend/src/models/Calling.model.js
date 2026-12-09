const db = require('../utils/database');
const { DataTypes } = require('sequelize');

/** Define un llamamiento disponible en el catálogo administrable de la plataforma. */
const Calling = db.define('callings', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  key: { type: DataTypes.STRING(220), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  level: {
    type: DataTypes.ENUM('GENERAL', 'AREA', 'STAKE', 'DISTRICT', 'WARD', 'BRANCH', 'MISSION', 'TEMPLE'),
    allowNull: false,
  },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  timestamps: true,
  indexes: [{ fields: ['level', 'name'] }],
});

module.exports = Calling;
