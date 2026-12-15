const CrudServices = require('./CrudServices');
const { Activity, MemberActivityHistory } = require('../models');
const { validateMemberCallingLink } = require('./CallingPermissionServices');

class ActivityServices extends CrudServices {
  constructor() { super(Activity); }

  /** Persists supported activity fields after validating member-owned calling relationships. */
  async create(userId, body) {
    await validateMemberCallingLink(userId, body);
    return super.create(userId, this.safeFields(body));
  }

  /** Updates only the member's activity and clears a sent reminder when its time changes. */
  async update(userId, id, body) {
    const current = await this.get(userId, id);
    if (!current) throw Object.assign(new Error('Registro no encontrado'), { status: 404 });
    await validateMemberCallingLink(userId, body, current);
    const changes = this.safeFields(body);
    if (changes.reminderAt !== undefined && changes.reminderAt !== current.reminderAt) {
      changes.reminderSentAt = null;
    }
    const updated = await super.update(userId, id, changes);
    if (changes.status === 'COMPLETED' && current.status !== 'COMPLETED' && updated.callingId) {
      await MemberActivityHistory.create({
        userId,
        callingId: updated.callingId,
        activityId: updated.callingActivityId,
        action: 'ACTIVITY_COMPLETED',
        details: { title: updated.title, sourceType: 'ACTIVITY', sourceId: updated.id },
      });
    }
    return updated;
  }

  /** Removes ownership and scheduler-controlled attributes from client payloads. */
  safeFields(body) {
    const fields = {};
    for (const field of [
      'title', 'description', 'kind', 'location', 'responsible', 'materials',
      'startsAt', 'endsAt', 'status', 'reminderAt', 'callingId', 'callingActivityId',
    ]) {
      if (body[field] !== undefined) fields[field] = body[field];
    }
    return fields;
  }
}

module.exports = new ActivityServices();
