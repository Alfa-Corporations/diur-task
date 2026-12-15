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
  description: { type: DataTypes.TEXT, allowNull: true },
  purpose: { type: DataTypes.TEXT, allowNull: true },
  sourceName: { type: DataTypes.STRING(160), allowNull: true },
  sourceUrl: { type: DataTypes.STRING(1000), allowNull: true, validate: { isUrl: true } },
  sourceSection: { type: DataTypes.STRING(240), allowNull: true },
  lastVerifiedAt: { type: DataTypes.DATE, allowNull: true },
  contentStatus: {
    type: DataTypes.STRING(32),
    allowNull: false,
    defaultValue: 'PENDING_REVIEW',
    validate: { isIn: [['VERIFIED_OFFICIAL', 'PRACTICAL_GUIDE', 'ORGANIZATIONAL_SUGGESTION', 'PENDING_REVIEW']] },
  },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  timestamps: true,
  indexes: [{ fields: ['level', 'name'] }],
});

module.exports = Calling;
