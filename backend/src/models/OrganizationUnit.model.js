const db = require('../utils/database');
const { DataTypes } = require('sequelize');

/** Define una unidad eclesiástica y su relación jerárquica con estaca o distrito. */
const OrganizationUnit = db.define('organization_units', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(160), allowNull: false },
  type: { type: DataTypes.ENUM('STAKE', 'DISTRICT', 'WARD', 'BRANCH'), allowNull: false },
  parentId: { type: DataTypes.UUID, allowNull: true },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  timestamps: true,
  indexes: [{ unique: true, fields: ['name', 'parentId'] }],
});

module.exports = OrganizationUnit;
