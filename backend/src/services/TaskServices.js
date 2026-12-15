const CrudServices = require('./CrudServices');
const db = require('../utils/database');
const {
  Task,
  MemberCalling,
  CallingActivity,
  MemberActivityHistory,
  Meeting,
  CalendarEvent,
} = require('../models');
const { parseRecurrenceRule, nextOccurrence } = require('../utils/recurrence');

class TaskServices extends CrudServices {
  /** Ejecuta la operacion local de constructor y documenta su uso en el proyecto. */
  constructor() { super(Task); }

  /** Evita vincular tareas a llamamientos que el propietario no ha seleccionado ni recibido formalmente. */
  async validateCallingLink(userId, body, currentTask = null) {
    const hasCallingFields = body.callingId !== undefined || body.callingActivityId !== undefined;
    if (!hasCallingFields) return;
    const callingId = body.callingId === undefined ? currentTask?.callingId : body.callingId;
    const activityId = body.callingActivityId === undefined
      ? currentTask?.callingActivityId
      : body.callingActivityId;
    if (!callingId && activityId) {
      throw Object.assign(new Error('Una actividad de llamamiento requiere su llamamiento asociado'), { status: 400 });
    }
    if (!callingId) return;
    const memberCalling = await MemberCalling.findOne({ where: { userId, callingId } });
    if (!memberCalling) {
      throw Object.assign(new Error('El llamamiento no pertenece a tus selecciones ni asignaciones'), { status: 403 });
    }
    if (activityId) {
      const activity = await CallingActivity.findOne({
        where: { id: activityId, callingId, isActive: true },
      });
      if (!activity) throw Object.assign(new Error('La actividad no corresponde al llamamiento'), { status: 400 });
    }
  }

  /** Crea una tarea después de validar cualquier relación con llamamientos. */
  async create(userId, body) {
    await this.validateCallingLink(userId, body);
    this.validateRecurrence(body);
    await this.validateOwnedLinks(userId, body);
    const allowedFields = [
      'title', 'description', 'priority', 'category', 'status', 'dueAt', 'reminderAt',
      'repeatRule', 'meetingId', 'calendarEventId', 'agreementId', 'callingId',
      'callingActivityId', 'completedAt',
    ];
    const fields = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) fields[field] = body[field];
    }
    return db.transaction(async transaction => {
      const task = await this.Model.create({ ...fields, userId }, { transaction });
      if (task.callingId) {
        await MemberActivityHistory.create({
          userId,
          callingId: task.callingId,
          taskId: task.id,
          activityId: task.callingActivityId,
          action: 'TASK_CREATED',
          details: { title: task.title, frequency: task.repeatRule || 'NONE' },
        }, { transaction });
      }
      return task;
    });
  }

  /** Updates only the owner's task, logs calling activity, and creates the next accepted recurrence. */
  async update(userId, id, body) {
    if (body.callingId !== undefined || body.callingActivityId !== undefined) {
      const task = await this.get(userId, id);
      if (!task) throw Object.assign(new Error('Registro no encontrado'), { status: 404 });
      await this.validateCallingLink(userId, body, task);
    }
    const allowedFields = [
      'title',
      'description',
      'priority',
      'category',
      'status',
      'dueAt',
      'reminderAt',
      'repeatRule',
      'meetingId',
      'calendarEventId',
      'agreementId',
      'callingId',
      'callingActivityId',
      'completedAt',
    ];
    const changes = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) changes[field] = body[field];
    }
    let updated;
    await db.transaction(async transaction => {
      const task = await Task.findOne({
        where: { id, userId, deletedAt: null },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!task) throw Object.assign(new Error('Registro no encontrado'), { status: 404 });
      this.validateRecurrence({
        ...changes,
        repeatRule: changes.repeatRule === undefined ? task.repeatRule : changes.repeatRule,
        dueAt: changes.dueAt === undefined ? task.dueAt : changes.dueAt,
      });
      await this.validateOwnedLinks(userId, changes);

      const wasComplete = Boolean(task.completedAt) || task.status === 'COMPLETED';
      if (changes.completedAt !== undefined) {
        changes.status = changes.completedAt ? 'COMPLETED' : 'PENDING';
      } else if (changes.status === 'COMPLETED') {
        changes.completedAt = task.completedAt || new Date();
      } else if (changes.status && wasComplete) {
        changes.completedAt = null;
      }
      if (changes.reminderAt !== undefined && changes.reminderAt !== task.reminderAt) {
        changes.reminderSentAt = null;
      }
      changes.version = (task.version || 1) + 1;
      await task.update(changes, { transaction });

      if (task.callingId && Object.keys(changes).length) {
        const nowComplete = Boolean(task.completedAt) || task.status === 'COMPLETED';
        const action = !wasComplete && nowComplete
          ? 'TASK_COMPLETED'
          : wasComplete && !nowComplete
            ? 'TASK_REOPENED'
            : 'TASK_UPDATED';
        await MemberActivityHistory.create({
          userId,
          callingId: task.callingId,
          taskId: task.id,
          activityId: task.callingActivityId,
          action,
          details: { title: task.title, status: task.status },
        }, { transaction });
      }
      if (!wasComplete && (Boolean(task.completedAt) || task.status === 'COMPLETED')) {
        await this.createNextOccurrence(task, transaction);
      }
      updated = task;
    });
    return updated;
  }

  /** Ensures new recurring tasks use an implemented rule and have an initial due date. */
  validateRecurrence(body) {
    if (body.repeatRule === undefined || body.repeatRule === null || body.repeatRule === '') return;
    if (!parseRecurrenceRule(body.repeatRule)) {
      throw Object.assign(new Error('Frecuencia recurrente no compatible'), { status: 400 });
    }
    if (body.dueAt === undefined || body.dueAt === null) {
      throw Object.assign(new Error('Las tareas recurrentes requieren fecha de vencimiento'), { status: 400 });
    }
  }

  /** Prevents task relationships from referencing meetings or events owned by another member. */
  async validateOwnedLinks(userId, body) {
    if (body.meetingId) {
      const meeting = await Meeting.findOne({
        where: { id: body.meetingId, userId, deletedAt: null },
      });
      if (!meeting) throw Object.assign(new Error('La reunión vinculada no pertenece a tu cuenta'), { status: 403 });
    }
    if (body.calendarEventId) {
      const event = await CalendarEvent.findOne({
        where: { id: body.calendarEventId, userId, deletedAt: null },
      });
      if (!event) throw Object.assign(new Error('El evento vinculado no pertenece a tu cuenta'), { status: 403 });
    }
  }

  /** Creates one follow-up task with a stable idempotency key after completion. */
  async createNextOccurrence(task, transaction) {
    const dueAt = nextOccurrence(task.dueAt, task.repeatRule);
    if (!dueAt) return null;
    const seriesId = task.recurrenceSeriesId || task.id;
    const recurrenceKey = `${seriesId}:${dueAt.toISOString()}`;
    const reminderLeadMs = task.dueAt && task.reminderAt
      ? new Date(task.dueAt).getTime() - new Date(task.reminderAt).getTime()
      : null;
    const reminderAt = reminderLeadMs === null
      ? null
      : new Date(dueAt.getTime() - reminderLeadMs);
    const [nextTask, created] = await Task.findOrCreate({
      where: { recurrenceKey },
      defaults: {
        userId: task.userId,
        title: task.title,
        description: task.description,
        priority: task.priority,
        category: task.category,
        status: 'PENDING',
        dueAt,
        reminderAt: reminderAt > new Date() ? reminderAt : null,
        repeatRule: task.repeatRule,
        meetingId: task.meetingId,
        agreementId: task.agreementId,
        callingId: task.callingId,
        callingActivityId: task.callingActivityId,
        recurrenceSeriesId: seriesId,
        recurrenceKey,
      },
      transaction,
    });
    if (!task.recurrenceSeriesId) {
      await task.update({ recurrenceSeriesId: seriesId }, { transaction });
    }
    if (created && task.callingId) {
      await MemberActivityHistory.create({
        userId: task.userId,
        callingId: task.callingId,
        taskId: nextTask.id,
        activityId: task.callingActivityId,
        action: 'TASK_CREATED',
        details: { title: nextTask.title, recurrenceOf: task.id, dueAt: dueAt.toISOString() },
      }, { transaction });
    }
    return nextTask;
  }
}

module.exports = new TaskServices();
