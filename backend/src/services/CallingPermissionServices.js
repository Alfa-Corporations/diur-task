const {
  CallingPermission,
  OrganizationUnit,
  User,
  MemberCalling,
  Calling,
  CallingActivity,
} = require("../models");
const db = require("../utils/database");

const CAPABILITIES = ["canManageContent", "canAssignCallings", "canViewMembers"];

function apiError(message, status) {
  return Object.assign(new Error(message), { status });
}

/** Validates member-owned calling relationships before calendar, activity, or meeting writes. */
async function validateMemberCallingLink(userId, input, current = null) {
  const hasCallingFields =
    input.callingId !== undefined || input.callingActivityId !== undefined;
  if (!hasCallingFields) return;
  const callingId = input.callingId === undefined ? current?.callingId : input.callingId;
  const activityId =
    input.callingActivityId === undefined
      ? current?.callingActivityId
      : input.callingActivityId;
  if (!callingId && activityId) {
    throw apiError("Una actividad de llamamiento requiere su llamamiento asociado", 400);
  }
  if (!callingId) return;
  const memberCalling = await MemberCalling.findOne({ where: { userId, callingId } });
  if (!memberCalling) {
    throw apiError("El llamamiento no pertenece a tus selecciones ni asignaciones", 403);
  }
  if (activityId) {
    const activity = await CallingActivity.findOne({
      where: { id: activityId, callingId, isActive: true },
    });
    if (!activity) throw apiError("La actividad no corresponde al llamamiento", 400);
  }
}

/** Returns the active organization IDs managed by a unit, including its immediate units. */
async function getUnitScopeIds(organizationUnitId) {
  const unit = await OrganizationUnit.findOne({
    where: { id: organizationUnitId, isActive: true },
  });
  if (!unit) throw apiError("Unidad organizativa activa no encontrada", 404);
  const children = await OrganizationUnit.findAll({
    where: { parentId: unit.id, isActive: true },
    attributes: ["id"],
  });
  return [unit.id, ...children.map((child) => child.id)];
}

/** Confirms a leader has the requested explicit permission over the target organization. */
async function requireOrganizationCapability(userId, organizationUnitId, capability) {
  if (!CAPABILITIES.includes(capability)) throw new Error("Unsupported organization capability");
  const unit = await OrganizationUnit.findOne({
    where: { id: organizationUnitId, isActive: true },
  });
  if (!unit) throw apiError("Unidad organizativa activa no encontrada", 404);

  const user = await User.findByPk(userId);
  if (user?.role === "PLATFORM_ADMIN") return unit;

  const permissions = await CallingPermission.findAll({
    where: { userId, revokedAt: null, [capability]: true },
  });
  for (const permission of permissions) {
    const scopeIds = await getUnitScopeIds(permission.organizationUnitId);
    if (scopeIds.includes(unit.id)) return unit;
  }
  throw apiError("No tienes permiso para administrar esta organización", 403);
}

/** Lists only the active organization scopes explicitly granted to the authenticated leader. */
async function listManagerScopes(userId) {
  const user = await User.findByPk(userId);
  if (user?.role === "PLATFORM_ADMIN") {
    return OrganizationUnit.findAll({
      where: { isActive: true },
      order: [["name", "ASC"]],
    });
  }
  const permissions = await CallingPermission.findAll({
    where: { userId, revokedAt: null },
    include: [{ model: OrganizationUnit, as: "organizationUnit", where: { isActive: true } }],
    order: [["createdAt", "DESC"]],
  });
  return permissions.filter(
    (permission) => permission.canManageContent || permission.canAssignCallings,
  );
}

/** Lists active leader grants with only the user and unit details needed by platform admins. */
async function listActivePermissions() {
  return CallingPermission.findAll({
    where: { revokedAt: null },
    include: [
      {
        model: User,
        as: "leader",
        attributes: ["id", "displayName", "email"],
      },
      {
        model: OrganizationUnit,
        as: "organizationUnit",
        attributes: ["id", "name", "type"],
      },
    ],
    order: [["createdAt", "DESC"]],
  });
}

/** Grants or updates a leader's scoped permissions; only platform admins may call this service. */
async function grantPermission(adminId, userId, organizationUnitId, input = {}) {
  const target = await User.findOne({
    where: { id: userId, membershipStatus: "APPROVED", isActive: true },
  });
  if (!target) throw apiError("Líder aprobado y activo no encontrado", 404);
  await getUnitScopeIds(organizationUnitId);
  const permissions = {};
  for (const capability of CAPABILITIES) {
    if (input[capability] !== undefined && typeof input[capability] !== "boolean") {
      throw apiError(`${capability} debe ser booleano`, 400);
    }
    permissions[capability] = input[capability] === true;
  }
  if (!Object.values(permissions).some(Boolean)) {
    throw apiError("Concede al menos un permiso explícito", 400);
  }
  return db.transaction(async (transaction) => {
    const existing = await CallingPermission.findOne({
      where: { userId, organizationUnitId, revokedAt: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (existing) await existing.update({ revokedAt: new Date() }, { transaction });
    return CallingPermission.create(
      {
        userId,
        organizationUnitId,
        ...permissions,
        grantedBy: adminId,
      },
      { transaction },
    );
  });
}

/** Revokes a scoped leader permission without removing its audit trail. */
async function revokePermission(permissionId) {
  const permission = await CallingPermission.findByPk(permissionId);
  if (!permission || permission.revokedAt) throw apiError("Permiso activo no encontrado", 404);
  await permission.update({ revokedAt: new Date() });
  return permission;
}

/** Assigns a formal calling only when the leader can assign within the member's unit. */
async function assignFormalCalling(userId, organizationUnitId, memberId, callingId, input = {}) {
  const unit = await requireOrganizationCapability(
    userId,
    organizationUnitId,
    "canAssignCallings",
  );
  const member = await User.findOne({
    where: {
      id: memberId,
      unitId: unit.id,
      membershipStatus: "APPROVED",
      isActive: true,
    },
    attributes: ["id", "unitId"],
  });
  if (!member) throw apiError("El miembro no pertenece a esta organización activa", 404);
  const calling = await Calling.findOne({ where: { id: callingId, isActive: true } });
  if (!calling) throw apiError("Llamamiento activo no encontrado", 404);
  const startedAt = input.startedAt || null;
  if (
    startedAt &&
    (typeof startedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startedAt) ||
      Number.isNaN(new Date(`${startedAt}T00:00:00.000Z`).getTime()) ||
      new Date(`${startedAt}T00:00:00.000Z`).toISOString().slice(0, 10) !== startedAt)
  ) {
    throw apiError("La fecha de inicio debe tener formato YYYY-MM-DD y ser válida", 400);
  }
  const [record, created] = await MemberCalling.findOrCreate({
    where: { userId: memberId, callingId, assignmentType: "FORMAL_ASSIGNMENT" },
    defaults: {
      userId: memberId,
      callingId,
      assignmentType: "FORMAL_ASSIGNMENT",
      assignedBy: userId,
      organizationUnitId: unit.id,
      startedAt,
    },
  });
  if (!created) throw apiError("La asignación formal ya existe", 409);
  return record;
}

/** Revokes a formal assignment only within an explicitly authorized organization. */
async function revokeFormalCalling(userId, organizationUnitId, memberId, memberCallingId) {
  const unit = await requireOrganizationCapability(
    userId,
    organizationUnitId,
    "canAssignCallings",
  );
  const record = await MemberCalling.findOne({
    where: {
      id: memberCallingId,
      userId: memberId,
      organizationUnitId: unit.id,
      assignmentType: "FORMAL_ASSIGNMENT",
    },
  });
  if (!record) throw apiError("Asignación formal no encontrada en esta organización", 404);
  await record.destroy();
  return { id: record.id };
}

/** Lists only members in an explicitly authorized unit, without exposing other organization data. */
async function listOrganizationMembers(userId, organizationUnitId) {
  await requireOrganizationCapability(userId, organizationUnitId, "canViewMembers");
  const { Op } = require("sequelize");
  const scopeIds = await getUnitScopeIds(organizationUnitId);
  return User.findAll({
    where: {
      unitId: { [Op.in]: scopeIds },
      membershipStatus: "APPROVED",
      isActive: true,
    },
    attributes: ["id", "displayName", "unitId"],
    include: [{ model: OrganizationUnit, as: "unit", attributes: ["name", "type"] }],
    order: [["displayName", "ASC"]],
  });
}

module.exports = {
  getUnitScopeIds,
  requireOrganizationCapability,
  listManagerScopes,
  listActivePermissions,
  grantPermission,
  revokePermission,
  assignFormalCalling,
  revokeFormalCalling,
  listOrganizationMembers,
  validateMemberCallingLink,
};
