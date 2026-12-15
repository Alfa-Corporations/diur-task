const CrudServices = require('./CrudServices');
const { CalendarEvent } = require('../models');
const { validateMemberCallingLink } = require('./CallingPermissionServices');

class CalendarEventServices extends CrudServices {
  constructor() { super(CalendarEvent); }

  /** Persists only supported calendar fields and validates private calling references. */
  async create(userId, body) {
    await validateMemberCallingLink(userId, body);
    return super.create(userId, this.safeFields(body));
  }

  /** Updates only an owned event and resets a previously delivered reminder when rescheduled. */
  async update(userId, id, body) {
    const current = await this.get(userId, id);
    if (!current) throw Object.assign(new Error('Registro no encontrado'), { status: 404 });
    await validateMemberCallingLink(userId, body, current);
    const changes = this.safeFields(body);
    if (changes.reminderAt !== undefined && changes.reminderAt !== current.reminderAt) {
      changes.reminderSentAt = null;
    }
    return super.update(userId, id, changes);
  }

  /** Removes ownership and scheduler-controlled attributes from client payloads. */
  safeFields(body) {
    const fields = {};
    for (const field of [
      'title', 'description', 'category', 'startsAt', 'endsAt', 'repeatRule',
      'reminderAt', 'callingId', 'callingActivityId',
    ]) {
      if (body[field] !== undefined) fields[field] = body[field];
    }
    return fields;
  }
}

module.exports = new CalendarEventServices();
