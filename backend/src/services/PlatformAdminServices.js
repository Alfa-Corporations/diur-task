const { Op } = require('sequelize');
const db = require('../utils/database');
const { User, OrganizationUnit, RefreshSession, Calling, MemberCalling } = require('../models');

/** Proporciona funciones administrativas para gestionar miembros de la plataforma. */
class PlatformAdminServices {
  /** Lista miembros con su llamamiento y unidad organizativa. */
  async listMembers(search = '') {
    const where = {};
    if (search.trim()) {
      where[Op.or] = [
        { email: { [Op.iLike]: `%${search.trim()}%` } },
        { displayName: { [Op.iLike]: `%${search.trim()}%` } },
        { calling: { [Op.iLike]: `%${search.trim()}%` } },
      ];
    }
    const members = await User.findAll({
      where,
      include: [{ model: OrganizationUnit, as: 'unit', attributes: ['id', 'name', 'type', 'parentId'] }],
      order: [['createdAt', 'DESC']],
    });
    return members.map(member => ({
      ...member.toSafeJSON(),
      role: member.role,
      isActive: member.isActive,
      membershipStatus: member.membershipStatus,
      unit: member.unit,
    }));
  }

  /** Actualiza llamamiento/unidad o revoca y restaura el acceso a un miembro. */
  async updateMember(id, input, actingAdminId) {
    const member = await User.findByPk(id);
    if (!member) throw Object.assign(new Error('Miembro no encontrado'), { status: 404 });
    if (member.id === actingAdminId && input.isActive === false) {
      throw Object.assign(new Error('No puedes revocar tu propio acceso de administrador'), { status: 400 });
    }
    if (member.role === 'PLATFORM_ADMIN' &&
        (input.isActive === false || input.membershipStatus === 'REJECTED')) {
      throw Object.assign(new Error('No se puede revocar desde este panel a un administrador de plataforma'), { status: 400 });
    }
    if (input.membershipStatus && !['APPROVED', 'REJECTED'].includes(input.membershipStatus)) {
      throw Object.assign(new Error('Estado de aprobación inválido'), { status: 400 });
    }

    const changes = {};
    if (typeof input.calling === 'string' && input.calling.trim()) {
      const calling = await Calling.findOne({
        where: { name: { [Op.iLike]: input.calling.trim() }, isActive: true },
      });
      if (!calling) throw Object.assign(new Error('Selecciona un llamamiento activo del catálogo'), { status: 400 });
      changes.calling = calling.name;
    }
    if (input.unitId) {
      const unit = await OrganizationUnit.findOne({ where: { id: input.unitId, isActive: true } });
      if (!unit) throw Object.assign(new Error('La unidad no está disponible'), { status: 400 });
      changes.unitId = unit.id;
    }
    if (input.membershipStatus === 'APPROVED') {
      const calling = changes.calling || member.calling;
      const unitId = changes.unitId || member.unitId;
      const unit = unitId
        ? await OrganizationUnit.findOne({ where: { id: unitId, isActive: true } })
        : null;
      const activeCalling = typeof calling === 'string'
        ? await Calling.findOne({ where: { name: { [Op.iLike]: calling.trim() }, isActive: true } })
        : null;
      if (!activeCalling || !unit) {
        throw Object.assign(new Error('Confirma un llamamiento activo y una unidad activa antes de aprobar al miembro'), { status: 400 });
      }
    }
    if (typeof input.isActive === 'boolean' && input.isActive !== member.isActive) {
      changes.isActive = input.isActive;
      changes.sessionVersion = member.sessionVersion + 1;
    }
    if (input.membershipStatus && ['APPROVED', 'REJECTED'].includes(input.membershipStatus)) {
      if (member.membershipStatus !== input.membershipStatus) {
        changes.membershipStatus = input.membershipStatus;
        changes.isActive = input.membershipStatus === 'APPROVED';
        changes.sessionVersion = member.sessionVersion + 1;
      }
    }
    const approvalRequested = input.membershipStatus === 'APPROVED';
    const syncPrimaryCalling = member.membershipStatus === 'APPROVED' || approvalRequested;
    const effectiveCallingName = changes.calling || member.calling;
    const effectiveCalling = syncPrimaryCalling && effectiveCallingName
      ? await Calling.findOne({ where: { name: { [Op.iLike]: effectiveCallingName.trim() }, isActive: true } })
      : null;
    const effectiveUnitId = changes.unitId || member.unitId || null;
    await db.transaction(async transaction => {
      await member.update(changes, { transaction });
      if (effectiveCalling) {
        const primaryAssignment = await MemberCalling.findOne({
          where: { userId: member.id, assignmentType: 'FORMAL_ASSIGNMENT', isPrimary: true },
          transaction,
        });
        const sameCallingAssignment = await MemberCalling.findOne({
          where: {
            userId: member.id,
            callingId: effectiveCalling.id,
            assignmentType: 'FORMAL_ASSIGNMENT',
          },
          transaction,
        });
        if (sameCallingAssignment) {
          if (primaryAssignment && primaryAssignment.id !== sameCallingAssignment.id) {
            await primaryAssignment.update({ isPrimary: false }, { transaction });
          }
          await sameCallingAssignment.update({
            isPrimary: true,
            organizationUnitId: effectiveUnitId,
            assignedBy: actingAdminId,
          }, { transaction });
        } else if (primaryAssignment) {
          await primaryAssignment.update({
            callingId: effectiveCalling.id,
            organizationUnitId: effectiveUnitId,
            assignedBy: actingAdminId,
          }, { transaction });
        } else {
          await MemberCalling.create({
            userId: member.id,
            callingId: effectiveCalling.id,
            assignmentType: 'FORMAL_ASSIGNMENT',
            isPrimary: true,
            startedAt: null,
            assignedBy: actingAdminId,
            organizationUnitId: effectiveUnitId,
          }, { transaction });
        }
      }
    });
    if (changes.isActive === false) {
      await RefreshSession.update({ revokedAt: new Date() }, { where: { userId: member.id, revokedAt: null } });
    }
    return member;
  }
}

module.exports = new PlatformAdminServices();
