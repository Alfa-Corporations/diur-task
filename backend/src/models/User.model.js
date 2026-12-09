const db = require("../utils/database");
const { DataTypes } = require("sequelize");
const bcrypt = require("bcrypt");

const User = db.define(
  "users",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    email: {
      type: DataTypes.STRING(320),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    displayName: { type: DataTypes.STRING(80), allowNull: true },
    calling: { type: DataTypes.STRING(120), allowNull: true },
    unitId: { type: DataTypes.UUID, allowNull: true },
    role: { type: DataTypes.ENUM('MEMBER', 'PLATFORM_ADMIN'), allowNull: false, defaultValue: 'MEMBER' },
    membershipStatus: { type: DataTypes.ENUM('PENDING', 'APPROVED', 'REJECTED'), allowNull: false, defaultValue: 'APPROVED' },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    sessionVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  },
  {
    timestamps: true,
    defaultScope: { attributes: { exclude: ["passwordHash"] } },
    scopes: { withPassword: { attributes: {} } },
    hooks: {
      beforeCreate: async (user) => {
        if (user.changed("passwordHash"))
          user.passwordHash = await bcrypt.hash(user.passwordHash, 12);
      },
    },
  },
);

/** Ejecuta la operacion local de validatePassword y documenta su uso en el proyecto. */
User.prototype.validatePassword = function validatePassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

/** Ejecuta la operacion local de toSafeJSON y documenta su uso en el proyecto. */
User.prototype.toSafeJSON = function toSafeJSON() {
  return {
    id: this.id,
    email: this.email,
    displayName: this.displayName,
    calling: this.calling,
    unitId: this.unitId,
    isPlatformAdmin: this.role === 'PLATFORM_ADMIN',
    membershipStatus: this.membershipStatus,
    createdAt: this.createdAt,
  };
};

module.exports = User;
