const { Op } = require('sequelize');
const {
  Meeting,
  MeetingShare,
  OrganizationUnit,
  User,
  MemberActivityHistory,
} = require('../models');
const { validateMemberCallingLink } = require('./CallingPermissionServices');

/** Gestiona reuniones y comprueba acceso/compartición según unidad organizativa. */
class MeetingServices {
  /** Devuelve unidades del mismo barrio/estaca permitidas para compartir. */
  async getShareableUnitIds(userId) {
    const user = await User.findByPk(userId);
    if (!user?.unitId) return [];
    const unit = await OrganizationUnit.findByPk(user.unitId);
    if (!unit?.isActive) return [];
    const stakeId = unit.parentId || unit.id;
    if (unit.parentId) {
      const parent = await OrganizationUnit.findByPk(unit.parentId);
      if (!parent?.isActive) return [];
    }
    const children = await OrganizationUnit.findAll({ where: { parentId: stakeId }, attributes: ['id'] });
    return [...new Set([unit.id, stakeId, ...children.map(child => child.id)])];
  }

  /** Comprueba que dos miembros pertenecen al mismo barrio o a la misma estaca/distrito. */
  async canShareWith(ownerId, recipient) {
    const owner = await User.findByPk(ownerId);
    if (!owner?.isActive || owner.membershipStatus !== 'APPROVED' ||
        !recipient?.isActive || recipient.membershipStatus !== 'APPROVED' ||
        !recipient.unitId || recipient.id === ownerId) return false;
    const allowedUnitIds = await this.getShareableUnitIds(ownerId);
    if (!allowedUnitIds.includes(recipient.unitId)) return false;
    const unit = await OrganizationUnit.findByPk(recipient.unitId);
    if (!unit?.isActive) return false;
    if (unit.parentId) {
      const parent = await OrganizationUnit.findByPk(unit.parentId);
      if (!parent?.isActive) return false;
    }
    return true;
  }

  /** Devuelve una reunión con el permiso efectivo del usuario solicitante. */
  async getAccessible(userId, meetingId) {
    const meeting = await Meeting.findOne({
      where: { id: meetingId, deletedAt: null },
      include: [{ model: User, as: 'owner', attributes: ['displayName', 'calling'] }],
    });
    if (!meeting) throw Object.assign(new Error('Reunión no encontrada'), { status: 404 });
    const isOwner = meeting.userId === userId;
    const share = isOwner ? null : await MeetingShare.findOne({ where: { meetingId, userId } });
    if (!isOwner && !share) throw Object.assign(new Error('Reunión no encontrada'), { status: 404 });
    if (!isOwner && !(await this.canShareWith(meeting.userId, await User.findByPk(userId)))) {
      throw Object.assign(new Error('La unidad del miembro ya no permite compartir esta reunión'), { status: 404 });
    }
    return this.toRecord(meeting, isOwner, share?.permission ?? null);
  }

  /** Lista reuniones propias y reuniones compartidas con el usuario actual. */
  async getAll(userId) {
    const shares = await MeetingShare.findAll({ where: { userId } });
    const sharedIds = shares.map(share => share.meetingId);
    const where = sharedIds.length
      ? { [Op.or]: [{ userId }, { id: { [Op.in]: sharedIds } }], deletedAt: null }
      : { userId, deletedAt: null };
    const rows = await Meeting.findAll({
      where,
      include: [{ model: User, as: 'owner', attributes: ['displayName', 'calling'] }],
      order: [['startsAt', 'DESC']],
    });
    const permissions = new Map(shares.map(share => [share.meetingId, share.permission]));
    const currentUser = await User.findByPk(userId);
    const visibleRows = [];
    for (const row of rows) {
      const isOwner = row.userId === userId;
      if (isOwner || (await this.canShareWith(row.userId, currentUser))) visibleRows.push(
        this.toRecord(row, isOwner, permissions.get(row.id) ?? null),
      );
    }
    return visibleRows;
  }

  /** Crea una reunión vinculándola con su propietario autenticado. */
  async create(userId, body) {
    await validateMemberCallingLink(userId, body);
    const meeting = await Meeting.create({ ...this.safeFields(body), userId });
    return this.getAccessible(userId, meeting.id);
  }

  /** Actualiza la reunión únicamente si el miembro es dueño o tiene permiso de edición. */
  async update(userId, id, body) {
    const record = await this.getAccessible(userId, id);
    if (!record.isOwner && record.sharePermission !== 'EDIT') {
      throw Object.assign(new Error('Solo tienes permiso para consultar esta reunión'), { status: 403 });
    }
    const meeting = await Meeting.findByPk(id);
    if (!record.isOwner && (body.callingId !== undefined || body.callingActivityId !== undefined)) {
      throw Object.assign(new Error('Solo el propietario puede cambiar el llamamiento vinculado'), { status: 403 });
    }
    if (record.isOwner) await validateMemberCallingLink(userId, body, meeting);
    const wasCompleted = meeting.status === 'COMPLETED';
    const changes = this.safeFields(body);
    if (changes.reminderAt !== undefined && changes.reminderAt !== meeting.reminderAt) {
      changes.reminderSentAt = null;
    }
    changes.version = (meeting.version || 1) + 1;
    await meeting.update(changes);
    if (changes.status === 'COMPLETED' && !wasCompleted && meeting.callingId) {
      await MemberActivityHistory.create({
        userId,
        callingId: meeting.callingId,
        activityId: meeting.callingActivityId,
        action: 'MEETING_COMPLETED',
        details: { title: meeting.title, sourceType: 'MEETING', sourceId: meeting.id },
      });
    }
    return this.getAccessible(userId, id);
  }

  /** Restricts client-controlled meeting fields and excludes reminder scheduler state. */
  safeFields(body) {
    const fields = {};
    for (const field of [
      'category', 'title', 'description', 'location', 'startsAt', 'endsAt',
      'durationMinutes', 'status', 'participants', 'agenda', 'reminderAt',
      'callingId', 'callingActivityId',
    ]) {
      if (body[field] !== undefined) fields[field] = body[field];
    }
    return fields;
  }

  /** Elimina una reunión solo a petición de su propietario. */
  async delete(userId, id) {
    const meeting = await Meeting.findOne({ where: { id, userId, deletedAt: null } });
    if (!meeting) throw Object.assign(new Error('Reunión no encontrada o no eres su propietario'), { status: 404 });
    await meeting.update({ deletedAt: new Date(), version: meeting.version + 1 });
    return { id };
  }

  /** Busca usuarios activos que pertenecen al mismo barrio o estaca que el propietario. */
  async listShareableUsers(userId, meetingId, search = '') {
    await this.requireOwner(userId, meetingId);
    const unitIds = await this.getShareableUnitIds(userId);
    if (!unitIds.length) return [];
    const where = {
      isActive: true,
      membershipStatus: 'APPROVED',
      id: { [Op.ne]: userId },
      unitId: { [Op.in]: unitIds },
    };
    if (search.trim()) {
      where[Op.or] = [
        { displayName: { [Op.iLike]: `%${search.trim()}%` } },
        { email: { [Op.iLike]: `%${search.trim()}%` } },
        { calling: { [Op.iLike]: `%${search.trim()}%` } },
      ];
    }
    return User.findAll({
      where,
      include: [{ model: OrganizationUnit, as: 'unit', attributes: ['name', 'type'] }],
      attributes: ['id', 'displayName', 'calling', 'email', 'unitId'],
      order: [['displayName', 'ASC']],
    });
  }

  /** Devuelve los invitados y permisos establecidos por el propietario. */
  async listShares(userId, meetingId) {
    await this.requireOwner(userId, meetingId);
    const shares = await MeetingShare.findAll({
      where: { meetingId },
      include: [{ model: User, as: 'sharedWithUser', attributes: ['id', 'displayName', 'email', 'calling', 'unitId'] }],
      order: [['createdAt', 'ASC']],
    });
    return shares;
  }

  /** Obtiene invitados para notificar a quienes deben actualizar una reunión. */
  async listSharesIfOwner(userId, meetingId) {
    const owned = await Meeting.findOne({ where: { id: meetingId, userId } });
    if (!owned) return [];
    return MeetingShare.findAll({ where: { meetingId }, attributes: ['userId'] });
  }

  /** Lista receptores que deben invalidar los datos tras una edición autorizada. */
  async listShareRecipients(meetingId) {
    return MeetingShare.findAll({ where: { meetingId }, attributes: ['userId'] });
  }

  /** Comparte una reunión con un miembro de su barrio/estaca y asigna permiso explícito. */
  async grantShare(ownerId, meetingId, recipientId, permission) {
    await this.requireOwner(ownerId, meetingId);
    if (!['VIEW', 'EDIT'].includes(permission)) {
      throw Object.assign(new Error('El permiso debe ser VIEW o EDIT'), { status: 400 });
    }
    const recipient = await User.findByPk(recipientId);
    if (!(await this.canShareWith(ownerId, recipient))) {
      throw Object.assign(new Error('Solo puedes compartir con miembros activos de tu barrio o estaca'), { status: 403 });
    }
    const [share] = await MeetingShare.upsert({
      meetingId,
      userId: recipientId,
      grantedBy: ownerId,
      permission,
    }, { returning: true });
    return share;
  }

  /** Revoca el acceso a la reunión para un usuario específico. */
  async revokeShare(ownerId, meetingId, recipientId) {
    await this.requireOwner(ownerId, meetingId);
    await MeetingShare.destroy({ where: { meetingId, userId: recipientId } });
  }

  /** Confirma que una reunión existe y pertenece al usuario que modifica las invitaciones. */
  async requireOwner(userId, meetingId) {
    const meeting = await Meeting.findOne({ where: { id: meetingId, userId, deletedAt: null } });
    if (!meeting) throw Object.assign(new Error('Solo el propietario puede administrar el uso compartido'), { status: 404 });
    return meeting;
  }

  /** Serializa el registro de reunión junto con el acceso del miembro. */
  toRecord(meeting, isOwner, sharePermission) {
    const record = meeting.get({ plain: true });
    return {
      ...record,
      ownerName: record.owner?.displayName || record.owner?.calling || null,
      isOwner,
      sharePermission,
    };
  }
}

module.exports = new MeetingServices();
