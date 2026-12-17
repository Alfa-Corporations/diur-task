const db = require("../utils/database");
const { DataTypes } = require("sequelize");

const CallingResponsibility = db.define(
  "calling_responsibilities",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    callingId: { type: DataTypes.UUID, allowNull: false },
    organizationUnitId: { type: DataTypes.UUID, allowNull: true },
    seedKey: { type: DataTypes.STRING(180), allowNull: true },
    title: { type: DataTypes.STRING(160), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    contentStatus: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "PENDING_REVIEW",
      validate: {
        isIn: [
          ["VERIFIED_OFFICIAL", "PRACTICAL_GUIDE", "ORGANIZATIONAL_SUGGESTION", "PENDING_REVIEW"],
        ],
      },
    },
    sourceName: { type: DataTypes.STRING(160), allowNull: true },
    sourceUrl: { type: DataTypes.STRING(1000), allowNull: true, validate: { isUrl: true } },
    sourceSection: { type: DataTypes.STRING(240), allowNull: true },
    verifiedAt: { type: DataTypes.DATE, allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    timestamps: true,
    indexes: [{
      name: "calling_responsibilities_calling_id_organization_unit_id_is_act",
      fields: ["callingId", "organizationUnitId", "isActive"],
    }],
  },
);

const CallingActivity = db.define(
  "calling_activities",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    callingId: { type: DataTypes.UUID, allowNull: false },
    organizationUnitId: { type: DataTypes.UUID, allowNull: true },
    responsibilityId: { type: DataTypes.UUID, allowNull: true },
    seedKey: { type: DataTypes.STRING(180), allowNull: true },
    title: { type: DataTypes.STRING(160), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    activityType: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "ORGANIZATION_SUGGESTION",
      validate: { isIn: [["DOCUMENTED_RESPONSIBILITY", "USUAL_GUIDE", "ORGANIZATION_SUGGESTION"]] },
    },
    frequency: {
      type: DataTypes.STRING(24),
      allowNull: false,
      defaultValue: "NONE",
      validate: {
        isIn: [["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY", "QUARTERLY", "YEARLY", "CUSTOM", "NONE"]],
      },
    },
    customFrequency: { type: DataTypes.STRING(120), allowNull: true },
    sourceUrl: { type: DataTypes.STRING(1000), allowNull: true, validate: { isUrl: true } },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { timestamps: true, indexes: [{ fields: ["callingId", "organizationUnitId", "isActive"] }] },
);

const CallingResource = db.define(
  "calling_resources",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    callingId: { type: DataTypes.UUID, allowNull: false },
    organizationUnitId: { type: DataTypes.UUID, allowNull: true },
    seedKey: { type: DataTypes.STRING(180), allowNull: true },
    title: { type: DataTypes.STRING(160), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    url: { type: DataTypes.STRING(1000), allowNull: false, validate: { isUrl: true } },
    resourceType: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "TRAINING",
      validate: { isIn: [["TRAINING", "OFFICIAL_REFERENCE", "SUPPLEMENTAL"]] },
    },
    contentStatus: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "PENDING_REVIEW",
      validate: {
        isIn: [
          ["VERIFIED_OFFICIAL", "PRACTICAL_GUIDE", "ORGANIZATIONAL_SUGGESTION", "PENDING_REVIEW"],
        ],
      },
    },
    verifiedAt: { type: DataTypes.DATE, allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  {
    timestamps: true,
    indexes: [{ fields: ["callingId", "organizationUnitId", "isActive"] }],
  },
);

const MemberCalling = db.define(
  "member_callings",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    callingId: { type: DataTypes.UUID, allowNull: false },
    assignmentType: {
      type: DataTypes.STRING(24),
      allowNull: false,
      defaultValue: "PERSONAL_SELECTION",
      validate: { isIn: [["PERSONAL_SELECTION", "FORMAL_ASSIGNMENT"]] },
    },
    isPrimary: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    startedAt: { type: DataTypes.DATEONLY, allowNull: true },
    assignedBy: { type: DataTypes.UUID, allowNull: true },
    organizationUnitId: { type: DataTypes.UUID, allowNull: true },
  },
  {
    timestamps: true,
    indexes: [{ unique: true, fields: ["userId", "callingId", "assignmentType"] }],
  },
);

const CallingContentHistory = db.define(
  "calling_content_history",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    callingId: { type: DataTypes.UUID, allowNull: false },
    organizationUnitId: { type: DataTypes.UUID, allowNull: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    entityType: { type: DataTypes.STRING(32), allowNull: false },
    entityId: { type: DataTypes.UUID, allowNull: true },
    action: { type: DataTypes.STRING(24), allowNull: false },
    changes: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  },
  { timestamps: true, updatedAt: false, indexes: [{ fields: ["callingId", "createdAt"] }] },
);

const CallingPermission = db.define(
  "calling_permissions",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    organizationUnitId: { type: DataTypes.UUID, allowNull: false },
    canManageContent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    canAssignCallings: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    canViewMembers: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    grantedBy: { type: DataTypes.UUID, allowNull: false },
    revokedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    timestamps: true,
    indexes: [{ fields: ["userId", "organizationUnitId", "revokedAt"] }],
  },
);

const MemberActivityHistory = db.define(
  "member_activity_history",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    callingId: { type: DataTypes.UUID, allowNull: true },
    taskId: { type: DataTypes.UUID, allowNull: true },
    activityId: { type: DataTypes.UUID, allowNull: true },
    action: {
      type: DataTypes.STRING(32),
      allowNull: false,
      validate: {
        isIn: [
          [
            "TASK_CREATED",
            "TASK_UPDATED",
            "TASK_COMPLETED",
            "TASK_REOPENED",
            "ACTIVITY_COMPLETED",
            "MEETING_COMPLETED",
          ],
        ],
      },
    },
    details: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  },
  {
    tableName: "calling_content_history",
    timestamps: true,
    updatedAt: false,
    indexes: [{ fields: ["callingId", "createdAt"] }],
  },
);

module.exports = {
  CallingResponsibility,
  CallingActivity,
  CallingResource,
  MemberCalling,
  CallingContentHistory,
  CallingPermission,
  MemberActivityHistory,
};
