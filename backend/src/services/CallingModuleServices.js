const { Op } = require("sequelize");
const db = require("../utils/database");
const {
  Calling,
  CallingResponsibility,
  CallingActivity,
  CallingResource,
  CallingContentHistory,
  MemberCalling,
  Task,
  CalendarEvent,
  Meeting,
  User,
  OrganizationUnit,
  MemberActivityHistory,
} = require("../models");
const callingPermissions = require("./CallingPermissionServices");

const CONTENT_STATUSES = [
  "VERIFIED_OFFICIAL",
  "PRACTICAL_GUIDE",
  "ORGANIZATIONAL_SUGGESTION",
  "PENDING_REVIEW",
];
const ACTIVITY_TYPES = ["DOCUMENTED_RESPONSIBILITY", "USUAL_GUIDE", "ORGANIZATION_SUGGESTION"];
const FREQUENCIES = [
  "DAILY",
  "WEEKLY",
  "BIWEEKLY",
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
  "CUSTOM",
  "NONE",
];

/** Crea errores de API con un estado HTTP conocido para el middleware existente. */
function apiError(message, status) {
  return Object.assign(new Error(message), { status });
}

/** Devuelve una fecha válida o null, sin aceptar valores de fecha arbitrarios. */
function optionalDate(value, label) {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw apiError(`${label} no es una fecha válida`, 400);
  return date;
}

class CallingModuleServices {
  /** Lista el catálogo activo y filtra opcionalmente por nivel y texto. */
  async listCatalog({ search, level } = {}) {
    const where = { isActive: true };
    if (
      level &&
      !["GENERAL", "AREA", "STAKE", "DISTRICT", "WARD", "BRANCH", "MISSION", "TEMPLE"].includes(
        level,
      )
    ) {
      throw apiError("Nivel organizativo inválido", 400);
    }
    if (level) where.level = level;
    if (search?.trim()) where.name = { [Op.iLike]: `%${search.trim().slice(0, 120)}%` };
    return Calling.findAll({
      where,
      attributes: [
        "id",
        "name",
        "level",
        "description",
        "purpose",
        "contentStatus",
        "lastVerifiedAt",
      ],
      include: [
        {
          model: CallingResponsibility,
          as: "responsibilities",
          where: { isActive: true, organizationUnitId: null },
          required: false,
        },
        {
          model: CallingActivity,
          as: "activities",
          where: { isActive: true, organizationUnitId: null },
          required: false,
        },
        {
          model: CallingResource,
          as: "resources",
          where: { isActive: true, organizationUnitId: null },
          required: false,
        },
      ],
      order: [
        ["level", "ASC"],
        ["name", "ASC"],
      ],
    });
  }

  /** Obtiene una ficha pública activa con responsabilidades, actividades y recursos. */
  async getCatalogEntry(id) {
    const calling = await Calling.findOne({
      where: { id, isActive: true },
      include: [
        {
          model: CallingResponsibility,
          as: "responsibilities",
          where: { isActive: true, organizationUnitId: null },
          required: false,
        },
        {
          model: CallingActivity,
          as: "activities",
          where: { isActive: true, organizationUnitId: null },
          required: false,
        },
        {
          model: CallingResource,
          as: "resources",
          where: { isActive: true, organizationUnitId: null },
          required: false,
        },
      ],
    });
    if (!calling) throw apiError("Llamamiento no encontrado", 404);
    return calling;
  }

  /** Devuelve solo llamamientos personales/formales vinculados al usuario autenticado. */
  async listMemberCallings(userId) {
    const [memberCallings, user] = await Promise.all([
      MemberCalling.findAll({
        where: { userId },
        include: [{ model: Calling, as: "calling" }],
        order: [["createdAt", "DESC"]],
      }),
      User.findByPk(userId, { attributes: ["unitId"] }),
    ]);
    for (const memberCalling of memberCallings) {
      const organizationUnitId = memberCalling.organizationUnitId || user?.unitId || null;
      const visibleOrganizationUnitIds = [];
      let cursor = organizationUnitId;
      while (cursor && !visibleOrganizationUnitIds.includes(cursor)) {
        visibleOrganizationUnitIds.push(cursor);
        const unit = await OrganizationUnit.findByPk(cursor, {
          attributes: ["id", "parentId"],
        });
        cursor = unit?.parentId || null;
      }
      const contentWhere = {
        callingId: memberCalling.callingId,
        isActive: true,
        [Op.or]: [
          { organizationUnitId: null },
          ...(visibleOrganizationUnitIds.length
            ? [{ organizationUnitId: { [Op.in]: visibleOrganizationUnitIds } }]
            : []),
        ],
      };
      const [responsibilities, activities, resources] = await Promise.all([
        CallingResponsibility.findAll({ where: contentWhere }),
        CallingActivity.findAll({ where: contentWhere }),
        CallingResource.findAll({ where: contentWhere }),
      ]);
      memberCalling.calling.setDataValue("responsibilities", responsibilities);
      memberCalling.calling.setDataValue("activities", activities);
      memberCalling.calling.setDataValue("resources", resources);
    }
    return memberCallings;
  }

  /** Loads editable catalog content for a platform or authorized organization scope. */
  async listEditableContent(callingId, organizationUnitId = null) {
    await this.requireActiveCalling(callingId);
    const where = { callingId, organizationUnitId };
    const [responsibilities, activities, resources] = await Promise.all([
      CallingResponsibility.findAll({ where, order: [["createdAt", "ASC"]] }),
      CallingActivity.findAll({ where, order: [["createdAt", "ASC"]] }),
      CallingResource.findAll({ where, order: [["createdAt", "ASC"]] }),
    ]);
    return { responsibilities, activities, resources };
  }

  /** Lists only activity events owned by the authenticated member. */
  async listMemberActivityHistory(userId, callingId) {
    const where = { userId };
    if (callingId) where.callingId = callingId;
    return MemberActivityHistory.findAll({
      where,
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
  }

  /** Recommends one next step using owned tasks, calling activities, and upcoming service events. */
  async getNextSuggestion(userId) {
    const now = new Date();
    const horizon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const [tasks, meetings, events, memberCallings, recentHistory] = await Promise.all([
      Task.findAll({
        where: {
          userId,
          deletedAt: null,
          status: { [Op.in]: ["PENDING", "IN_PROGRESS"] },
          callingId: { [Op.not]: null },
        },
        order: [["dueAt", "ASC"]],
        limit: 100,
      }),
      Meeting.findAll({
        where: {
          userId,
          deletedAt: null,
          status: "SCHEDULED",
          startsAt: { [Op.between]: [now, horizon] },
          callingId: { [Op.not]: null },
        },
        order: [["startsAt", "ASC"]],
        limit: 20,
      }),
      CalendarEvent.findAll({
        where: {
          userId,
          deletedAt: null,
          category: "SERVICE",
          startsAt: { [Op.between]: [now, horizon] },
          callingId: { [Op.not]: null },
        },
        order: [["startsAt", "ASC"]],
        limit: 20,
      }),
      this.listMemberCallings(userId),
      MemberActivityHistory.findAll({
        where: {
          userId,
          createdAt: { [Op.gte]: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) },
        },
        attributes: ["activityId", "action"],
      }),
    ]);

    const overdueTask = tasks.find((task) => task.dueAt && new Date(task.dueAt) < now);
    if (overdueTask) {
      return {
        kind: "TASK",
        title: overdueTask.title,
        reason: "Esta tarea relacionada con tu servicio ya pasó su fecha de vencimiento.",
        dueAt: overdueTask.dueAt,
        callingId: overdueTask.callingId,
        taskId: overdueTask.id,
      };
    }

    const serviceEvent = [...meetings, ...events].sort(
      (left, right) => new Date(left.startsAt) - new Date(right.startsAt),
    )[0];
    if (serviceEvent) {
      return {
        kind: "EVENT",
        title: `Preparar: ${serviceEvent.title}`,
        reason: "Tienes un compromiso de servicio próximo en tu agenda.",
        dueAt: serviceEvent.startsAt,
        callingId: serviceEvent.callingId,
        eventId: serviceEvent.id,
      };
    }

    const upcomingTask = tasks.find((task) => task.dueAt);
    if (upcomingTask) {
      return {
        kind: "TASK",
        title: upcomingTask.title,
        reason: "Es la tarea de llamamiento con vencimiento más próximo.",
        dueAt: upcomingTask.dueAt,
        callingId: upcomingTask.callingId,
        taskId: upcomingTask.id,
      };
    }

    const activeTaskActivityIds = new Set(
      tasks.map((task) => task.callingActivityId).filter(Boolean),
    );
    const recentlyCompletedActivityIds = new Set(
      recentHistory
        .filter((entry) =>
          ["TASK_COMPLETED", "ACTIVITY_COMPLETED", "MEETING_COMPLETED"].includes(entry.action),
        )
        .map((entry) => entry.activityId)
        .filter(Boolean),
    );
    for (const memberCalling of memberCallings) {
      const activity = memberCalling.calling.activities?.find(
        (item) =>
          item.isActive &&
          !activeTaskActivityIds.has(item.id) &&
          !recentlyCompletedActivityIds.has(item.id),
      );
      if (activity) {
        return {
          kind: "ACTIVITY",
          title: activity.title,
          reason:
            activity.activityType === "DOCUMENTED_RESPONSIBILITY"
              ? "Está vinculada a una responsabilidad documentada; revisa si corresponde planificarla ahora."
              : "Es una sugerencia de organización disponible para este llamamiento.",
          callingId: memberCalling.callingId,
          memberCallingId: memberCalling.id,
          activityId: activity.id,
          activityType: activity.activityType,
        };
      }
    }
    return null;
  }

  /** Registra una selección personal idempotente; no altera la asignación formal del perfil. */
  async selectCalling(userId, callingId) {
    if (typeof callingId !== "string") throw apiError("callingId es obligatorio", 400);
    const calling = await Calling.findOne({ where: { id: callingId, isActive: true } });
    if (!calling) throw apiError("Selecciona un llamamiento activo del catálogo", 400);
    const [memberCalling] = await MemberCalling.findOrCreate({
      where: { userId, callingId, assignmentType: "PERSONAL_SELECTION" },
      defaults: { userId, callingId, assignmentType: "PERSONAL_SELECTION" },
    });
    return memberCalling;
  }

  /** Elimina exclusivamente una selección personal propiedad del usuario autenticado. */
  async removePersonalCalling(userId, memberCallingId) {
    const record = await MemberCalling.findOne({
      where: { id: memberCallingId, userId, assignmentType: "PERSONAL_SELECTION" },
    });
    if (!record) throw apiError("Selección personal no encontrada", 404);
    await record.destroy();
    return { id: record.id };
  }

  /** Asigna o revoca una asignación formal solo para un administrador autorizado. */
  async assignFormalCalling(adminId, userId, callingId, input = {}) {
    const user = await User.findOne({
      where: { id: userId, membershipStatus: "APPROVED", isActive: true },
      attributes: ["id", "unitId"],
    });
    if (!user) throw apiError("Miembro aprobado y activo no encontrado", 404);
    const calling = await Calling.findOne({ where: { id: callingId, isActive: true } });
    if (!calling) throw apiError("Llamamiento activo no encontrado", 404);
    const organizationUnitId = input.organizationUnitId || user.unitId;
    if (organizationUnitId) {
      const unit = await OrganizationUnit.findOne({
        where: { id: organizationUnitId, isActive: true },
      });
      if (!unit) throw apiError("Selecciona una unidad organizativa activa", 400);
    }
    const startedAt = optionalDate(input.startedAt, "startedAt");
    const [record, created] = await MemberCalling.findOrCreate({
      where: { userId, callingId, assignmentType: "FORMAL_ASSIGNMENT" },
      defaults: {
        userId,
        callingId,
        assignmentType: "FORMAL_ASSIGNMENT",
        isPrimary: false,
        assignedBy: adminId,
        organizationUnitId,
        startedAt: startedAt ? startedAt.toISOString().slice(0, 10) : null,
      },
    });
    if (!created) throw apiError("La asignación formal ya existe", 409);
    return record;
  }

  /** Retira una asignación formal específica sin borrar las selecciones personales. */
  async revokeFormalCalling(userId, memberCallingId) {
    const record = await MemberCalling.findOne({
      where: { id: memberCallingId, userId, assignmentType: "FORMAL_ASSIGNMENT" },
    });
    if (!record) throw apiError("Asignación formal no encontrada", 404);
    await record.destroy();
    return { id: record.id };
  }

  /** Convierte una actividad visible en tarea personal solo tras solicitud explícita del usuario. */
  async createTaskFromActivity(userId, memberCallingId, activityId, input = {}) {
    const memberCalling = await MemberCalling.findOne({
      where: { id: memberCallingId, userId },
      include: [{ model: Calling, as: "calling", where: { isActive: true } }],
    });
    if (!memberCalling) throw apiError("Llamamiento personal no encontrado", 404);
    const activity = await CallingActivity.findOne({
      where: { id: activityId, callingId: memberCalling.callingId, isActive: true },
    });
    if (!activity) throw apiError("Actividad sugerida no encontrada para este llamamiento", 404);

    const title = typeof input.title === "string" ? input.title.trim() : activity.title;
    if (!title || title.length > 160)
      throw apiError("El título debe contener entre 1 y 160 caracteres", 400);
    const priority = input.priority || "MEDIUM";
    if (!["LOW", "MEDIUM", "HIGH"].includes(priority)) throw apiError("Prioridad inválida", 400);
    const frequency = input.frequency || "NONE";
    if (!FREQUENCIES.includes(frequency)) throw apiError("Frecuencia inválida", 400);
    const customIntervalDays =
      input.customIntervalDays ??
      (typeof input.customFrequency === "string" &&
      /^\s*\d+\s*(?:d[ií]as?)?\s*$/i.test(input.customFrequency)
        ? Number.parseInt(input.customFrequency, 10)
        : null);
    if (
      frequency === "CUSTOM" &&
      (!Number.isInteger(Number(customIntervalDays)) ||
        Number(customIntervalDays) < 1 ||
        Number(customIntervalDays) > 365)
    ) {
      throw apiError("La frecuencia personalizada debe ser de 1 a 365 días", 400);
    }
    const dueAt = optionalDate(input.dueAt, "dueAt");
    const reminderAt = optionalDate(input.reminderAt, "reminderAt");
    if (frequency !== "NONE" && !dueAt) {
      throw apiError("Las tareas recurrentes requieren una fecha de vencimiento inicial", 400);
    }
    const repeatRule =
      frequency === "NONE"
        ? null
        : frequency === "CUSTOM"
          ? `CUSTOM:${Number(customIntervalDays)}`
          : frequency;
    const meetingId = input.meetingId || null;
    if (meetingId) {
      const meeting = await Meeting.findOne({
        where: { id: meetingId, userId, deletedAt: null },
      });
      if (!meeting) throw apiError("Solo puedes vincular una reunión propia activa", 403);
    }
    const calendarStartsAt = optionalDate(input.calendarStartsAt, "calendarStartsAt");
    const calendarReminderAt = optionalDate(input.calendarReminderAt, "calendarReminderAt");
    const calendarEndsAt = optionalDate(input.calendarEndsAt, "calendarEndsAt");
    if ((calendarReminderAt || calendarEndsAt) && !calendarStartsAt) {
      throw apiError("Programa el evento antes de configurar duración o recordatorio", 400);
    }
    if (calendarEndsAt && calendarEndsAt <= calendarStartsAt) {
      throw apiError("El fin del evento debe ser posterior al inicio", 400);
    }
    let task;
    let calendarEvent = null;
    await db.transaction(async (transaction) => {
      if (calendarStartsAt) {
        calendarEvent = await CalendarEvent.create(
          {
            userId,
            title,
            description:
              typeof input.description === "string"
                ? input.description.slice(0, 2000)
                : activity.description,
            category: "SERVICE",
            startsAt: calendarStartsAt,
            endsAt: calendarEndsAt,
            reminderAt: calendarReminderAt,
            callingId: memberCalling.callingId,
            callingActivityId: activity.id,
          },
          { transaction },
        );
      }
      task = await Task.create(
        {
          userId,
          title,
          description:
            typeof input.description === "string"
              ? input.description.slice(0, 2000)
              : activity.description,
          category: "CALLING",
          priority,
          dueAt,
          reminderAt,
          repeatRule,
          meetingId,
          calendarEventId: calendarEvent?.id || null,
          callingId: memberCalling.callingId,
          callingActivityId: activity.id,
        },
        { transaction },
      );
      await MemberActivityHistory.create(
        {
          userId,
          callingId: memberCalling.callingId,
          taskId: task.id,
          activityId: activity.id,
          action: "TASK_CREATED",
          details: {
            title: task.title,
            frequency: repeatRule || "NONE",
            calendarEventId: calendarEvent?.id || null,
            meetingId,
          },
        },
        { transaction },
      );
    });
    return { task, calendarEvent };
  }

  /** Guarda cambios editoriales de catálogo y registra la identidad del administrador. */
  async updateCallingContent(userId, callingId, input = {}) {
    const calling = await Calling.findByPk(callingId);
    if (!calling) throw apiError("Llamamiento no encontrado", 404);
    const allowed = [
      "description",
      "purpose",
      "sourceName",
      "sourceUrl",
      "sourceSection",
      "contentStatus",
      "lastVerifiedAt",
    ];
    const changes = {};
    for (const field of allowed) {
      if (input[field] === undefined) continue;
      if (field === "contentStatus" && !CONTENT_STATUSES.includes(input[field])) {
        throw apiError("Estado de contenido inválido", 400);
      }
      if (field === "lastVerifiedAt") {
        changes[field] = optionalDate(input[field], field);
      } else if (field === "description" || field === "purpose") {
        if (input[field] !== null && typeof input[field] !== "string")
          throw apiError(`${field} debe ser texto`, 400);
        changes[field] = input[field]?.slice(0, 10000) ?? null;
      } else if (field === "sourceName" || field === "sourceUrl" || field === "sourceSection") {
        if (input[field] !== null && typeof input[field] !== "string")
          throw apiError(`${field} debe ser texto`, 400);
        changes[field] = input[field]?.trim().slice(0, field === "sourceUrl" ? 1000 : 240) || null;
      } else {
        changes[field] = input[field];
      }
    }
    if (!Object.keys(changes).length) throw apiError("Indica al menos un campo editorial", 400);
    const previous = {};
    for (const key of Object.keys(changes)) previous[key] = calling[key];
    const proposedContent = { ...calling.toJSON(), ...changes };
    if (
      proposedContent.contentStatus === "VERIFIED_OFFICIAL" &&
      (!proposedContent.sourceUrl || !proposedContent.lastVerifiedAt)
    ) {
      throw apiError("El contenido oficial requiere URL y fecha de verificación", 400);
    }
    await db.transaction(async (transaction) => {
      await calling.update(changes, { transaction });
      await CallingContentHistory.create(
        {
          callingId,
          userId,
          entityType: "CALLING",
          entityId: callingId,
          action: "UPDATE",
          changes: { before: previous, after: changes },
        },
        { transaction },
      );
    });
    return calling;
  }

  /** Crea una responsabilidad con sus referencias explícitas y estado de verificación. */
  async createResponsibility(userId, callingId, input = {}, organizationUnitId = null) {
    if (organizationUnitId) {
      await callingPermissions.requireOrganizationCapability(
        userId,
        organizationUnitId,
        "canManageContent",
      );
    }
    await this.requireActiveCalling(callingId);
    const fields = this.validateContent(input, true);
    if (fields.contentStatus === "VERIFIED_OFFICIAL" && (!fields.sourceUrl || !fields.verifiedAt)) {
      throw apiError("La responsabilidad oficial requiere URL y fecha de verificación", 400);
    }
    let responsibility;
    await db.transaction(async (transaction) => {
      responsibility = await CallingResponsibility.create(
        { callingId, organizationUnitId, ...fields },
        { transaction },
      );
      await this.recordContentChange(
        userId,
        callingId,
        "RESPONSIBILITY",
        responsibility.id,
        "CREATE",
        fields,
        transaction,
        organizationUnitId,
      );
    });
    return responsibility;
  }

  /** Actualiza la responsabilidad y conserva una entrada de auditoría editorial. */
  async updateResponsibility(
    userId,
    callingId,
    responsibilityId,
    input = {},
    organizationUnitId = null,
  ) {
    if (organizationUnitId) {
      await callingPermissions.requireOrganizationCapability(
        userId,
        organizationUnitId,
        "canManageContent",
      );
    }
    const record = await CallingResponsibility.findOne({
      where: { id: responsibilityId, callingId, organizationUnitId },
    });
    if (!record) throw apiError("Responsabilidad no encontrada", 404);
    const changes = this.validateContent(input, false);
    if (typeof input.isActive === "boolean") changes.isActive = input.isActive;
    if (!Object.keys(changes).length)
      throw apiError("Indica al menos un campo para actualizar", 400);
    const proposedContent = { ...record.toJSON(), ...changes };
    if (
      proposedContent.contentStatus === "VERIFIED_OFFICIAL" &&
      (!proposedContent.sourceUrl || !proposedContent.verifiedAt)
    ) {
      throw apiError("La responsabilidad oficial requiere URL y fecha de verificación", 400);
    }
    const before = {};
    for (const key of Object.keys(changes)) before[key] = record[key];
    await db.transaction(async (transaction) => {
      await record.update(changes, { transaction });
      await this.recordContentChange(
        userId,
        callingId,
        "RESPONSIBILITY",
        record.id,
        "UPDATE",
        { before, after: changes },
        transaction,
        organizationUnitId,
      );
    });
    return record;
  }

  /** Crea una actividad orientativa asociada al catálogo; su frecuencia inicial nunca es obligatoria. */
  async createActivity(userId, callingId, input = {}, organizationUnitId = null) {
    if (organizationUnitId) {
      await callingPermissions.requireOrganizationCapability(
        userId,
        organizationUnitId,
        "canManageContent",
      );
    }
    await this.requireActiveCalling(callingId);
    const fields = await this.validateActivity(input, true, callingId, organizationUnitId);
    if (fields.activityType === "DOCUMENTED_RESPONSIBILITY") {
      const officialSource = await this.getVerifiedResponsibilitySource(
        fields.responsibilityId,
        callingId,
        organizationUnitId,
      );
      if (fields.sourceUrl && fields.sourceUrl !== officialSource) {
        throw apiError("La fuente debe coincidir con la responsabilidad oficial vinculada", 400);
      }
      fields.sourceUrl = officialSource;
    }
    let activity;
    await db.transaction(async (transaction) => {
      activity = await CallingActivity.create(
        { callingId, organizationUnitId, ...fields },
        { transaction },
      );
      await this.recordContentChange(
        userId,
        callingId,
        "ACTIVITY",
        activity.id,
        "CREATE",
        fields,
        transaction,
        organizationUnitId,
      );
    });
    return activity;
  }

  /** Actualiza una sugerencia y registra su historial administrativo. */
  async updateActivity(
    userId,
    callingId,
    activityId,
    input = {},
    organizationUnitId = null,
  ) {
    if (organizationUnitId) {
      await callingPermissions.requireOrganizationCapability(
        userId,
        organizationUnitId,
        "canManageContent",
      );
    }
    const record = await CallingActivity.findOne({
      where: { id: activityId, callingId, organizationUnitId },
    });
    if (!record) throw apiError("Actividad sugerida no encontrada", 404);
    const changes = await this.validateActivity(input, false, callingId, organizationUnitId);
    if (typeof input.isActive === "boolean") changes.isActive = input.isActive;
    if (!Object.keys(changes).length)
      throw apiError("Indica al menos un campo para actualizar", 400);
    const proposedActivity = { ...record.toJSON(), ...changes };
    if (
      proposedActivity.activityType === "DOCUMENTED_RESPONSIBILITY" &&
      !proposedActivity.responsibilityId
    ) {
      throw apiError("Asocia la responsabilidad documentada correspondiente", 400);
    }
    if (proposedActivity.activityType === "DOCUMENTED_RESPONSIBILITY") {
      const officialSource = await this.getVerifiedResponsibilitySource(
        proposedActivity.responsibilityId,
        callingId,
        organizationUnitId,
      );
      if (proposedActivity.sourceUrl && proposedActivity.sourceUrl !== officialSource) {
        throw apiError("La fuente debe coincidir con la responsabilidad oficial vinculada", 400);
      }
      if (!proposedActivity.sourceUrl) changes.sourceUrl = officialSource;
    }
    const before = {};
    for (const key of Object.keys(changes)) before[key] = record[key];
    await db.transaction(async (transaction) => {
      await record.update(changes, { transaction });
      await this.recordContentChange(
        userId,
        callingId,
        "ACTIVITY",
        record.id,
        "UPDATE",
        { before, after: changes },
        transaction,
        organizationUnitId,
      );
    });
    return record;
  }

  /** Creates an official or supplemental resource in the global or authorized local catalog. */
  async createResource(userId, callingId, input = {}, organizationUnitId = null) {
    if (organizationUnitId) {
      await callingPermissions.requireOrganizationCapability(
        userId,
        organizationUnitId,
        "canManageContent",
      );
    }
    await this.requireActiveCalling(callingId);
    const fields = this.validateResource(input, true);
    if (fields.contentStatus === "VERIFIED_OFFICIAL" && !fields.verifiedAt) {
      throw apiError("El recurso oficial requiere fecha de verificación", 400);
    }
    let resource;
    await db.transaction(async (transaction) => {
      resource = await CallingResource.create(
        { callingId, organizationUnitId, ...fields },
        { transaction },
      );
      await this.recordContentChange(
        userId,
        callingId,
        "RESOURCE",
        resource.id,
        "CREATE",
        fields,
        transaction,
        organizationUnitId,
      );
    });
    return resource;
  }

  /** Updates a resource only in the exact global or organization-specific scope requested. */
  async updateResource(
    userId,
    callingId,
    resourceId,
    input = {},
    organizationUnitId = null,
  ) {
    if (organizationUnitId) {
      await callingPermissions.requireOrganizationCapability(
        userId,
        organizationUnitId,
        "canManageContent",
      );
    }
    const resource = await CallingResource.findOne({
      where: { id: resourceId, callingId, organizationUnitId },
    });
    if (!resource) throw apiError("Recurso de capacitación no encontrado", 404);
    const changes = this.validateResource(input, false);
    if (typeof input.isActive === "boolean") changes.isActive = input.isActive;
    if (!Object.keys(changes).length) throw apiError("Indica al menos un campo", 400);
    const proposed = { ...resource.toJSON(), ...changes };
    if (proposed.contentStatus === "VERIFIED_OFFICIAL" && !proposed.verifiedAt) {
      throw apiError("El recurso oficial requiere fecha de verificación", 400);
    }
    const before = {};
    for (const key of Object.keys(changes)) before[key] = resource[key];
    await db.transaction(async (transaction) => {
      await resource.update(changes, { transaction });
      await this.recordContentChange(
        userId,
        callingId,
        "RESOURCE",
        resource.id,
        "UPDATE",
        { before, after: changes },
        transaction,
        organizationUnitId,
      );
    });
    return resource;
  }

  /** Validates resource metadata and permits only safe HTTPS links. */
  validateResource(input, required) {
    const fields = {};
    for (const field of ["title", "url"]) {
      if (!required && input[field] === undefined) continue;
      if (typeof input[field] !== "string" || !input[field].trim()) {
        throw apiError(`${field} es obligatorio`, 400);
      }
      const max = field === "title" ? 160 : 1000;
      const value = input[field].trim().slice(0, max);
      if (field === "url") {
        let parsed;
        try {
          parsed = new URL(value);
        } catch {
          throw apiError("La URL del recurso no es válida", 400);
        }
        if (parsed.protocol !== "https:") {
          throw apiError("Los recursos deben usar HTTPS", 400);
        }
      }
      fields[field] = value;
    }
    if (input.description !== undefined) {
      if (input.description !== null && typeof input.description !== "string") {
        throw apiError("description debe ser texto", 400);
      }
      fields.description = input.description?.trim().slice(0, 10000) || null;
    }
    if (input.resourceType !== undefined) {
      if (!["TRAINING", "OFFICIAL_REFERENCE", "SUPPLEMENTAL"].includes(input.resourceType)) {
        throw apiError("Tipo de recurso inválido", 400);
      }
      fields.resourceType = input.resourceType;
    }
    if (input.contentStatus !== undefined) {
      if (!CONTENT_STATUSES.includes(input.contentStatus)) {
        throw apiError("Estado de contenido inválido", 400);
      }
      fields.contentStatus = input.contentStatus;
    }
    if (input.verifiedAt !== undefined) fields.verifiedAt = optionalDate(input.verifiedAt, "verifiedAt");
    return fields;
  }

  /** Consulta el historial editorial de un llamamiento sin exponer tareas personales. */
  async listContentHistory(callingId, organizationUnitId = null) {
    await this.requireActiveCalling(callingId);
    return CallingContentHistory.findAll({
      where: { callingId, organizationUnitId },
      order: [["createdAt", "DESC"]],
      limit: 100,
    });
  }

  /** Verifica que una edición se limite a un llamamiento existente. */
  async requireActiveCalling(callingId) {
    const calling = await Calling.findOne({ where: { id: callingId, isActive: true } });
    if (!calling) throw apiError("Llamamiento activo no encontrado", 404);
    return calling;
  }

  /** Valida campos compartidos de una responsabilidad, incluidos los datos de fuente. */
  validateContent(input, required) {
    const fields = {};
    if (required || input.title !== undefined) {
      if (
        typeof input.title !== "string" ||
        !input.title.trim() ||
        input.title.trim().length > 160
      ) {
        throw apiError("El título debe contener entre 1 y 160 caracteres", 400);
      }
      fields.title = input.title.trim();
    }
    for (const field of ["description", "sourceName", "sourceSection", "sourceUrl"]) {
      if (input[field] === undefined) continue;
      if (input[field] !== null && typeof input[field] !== "string")
        throw apiError(`${field} debe ser texto`, 400);
      const maxLength = {
        description: 10000,
        sourceName: 160,
        sourceSection: 240,
        sourceUrl: 1000,
      }[field];
      fields[field] = input[field]?.trim().slice(0, maxLength) || null;
    }
    if (input.contentStatus !== undefined) {
      if (!CONTENT_STATUSES.includes(input.contentStatus))
        throw apiError("Estado de contenido inválido", 400);
      fields.contentStatus = input.contentStatus;
    }
    if (input.verifiedAt !== undefined)
      fields.verifiedAt = optionalDate(input.verifiedAt, "verifiedAt");
    return fields;
  }

  /** Valida la clasificación, frecuencia y referencia de una actividad del catálogo. */
  async validateActivity(input, required, callingId, organizationUnitId = null) {
    const fields = {};
    if (required || input.title !== undefined) {
      if (
        typeof input.title !== "string" ||
        !input.title.trim() ||
        input.title.trim().length > 160
      ) {
        throw apiError("El título debe contener entre 1 y 160 caracteres", 400);
      }
      fields.title = input.title.trim();
    }
    for (const field of ["description", "sourceUrl", "customFrequency"]) {
      if (input[field] === undefined) continue;
      if (input[field] !== null && typeof input[field] !== "string")
        throw apiError(`${field} debe ser texto`, 400);
      const maxLength = { description: 10000, sourceUrl: 1000, customFrequency: 120 }[field];
      fields[field] = input[field]?.trim().slice(0, maxLength) || null;
    }
    if (input.activityType !== undefined) {
      if (!ACTIVITY_TYPES.includes(input.activityType))
        throw apiError("Tipo de actividad inválido", 400);
      fields.activityType = input.activityType;
    }
    if (input.frequency !== undefined) {
      if (!FREQUENCIES.includes(input.frequency)) throw apiError("Frecuencia inválida", 400);
      fields.frequency = input.frequency;
    }
    if (
      input.activityType === "DOCUMENTED_RESPONSIBILITY" &&
      input.responsibilityId === undefined &&
      required
    ) {
      throw apiError("Asocia la responsabilidad documentada correspondiente", 400);
    }
    if (input.responsibilityId !== undefined) {
      if (input.responsibilityId === null) {
        fields.responsibilityId = null;
      } else {
        const responsibility = await CallingResponsibility.findOne({
          where: {
            id: input.responsibilityId,
            callingId,
            [Op.or]: [
              { organizationUnitId: null },
              ...(organizationUnitId ? [{ organizationUnitId }] : []),
            ],
          },
        });
        if (!responsibility)
          throw apiError("La responsabilidad no pertenece a este llamamiento", 400);
        fields.responsibilityId = responsibility.id;
      }
    }
    if (typeof input.isActive === "boolean") fields.isActive = input.isActive;
    if (
      (fields.frequency || "NONE") === "CUSTOM" &&
      !(fields.customFrequency || input.customFrequency)?.trim()
    ) {
      throw apiError("Describe la frecuencia personalizada", 400);
    }
    return fields;
  }

  /** Requires documented activities to reference a verified responsibility from the same scope. */
  async getVerifiedResponsibilitySource(responsibilityId, callingId, organizationUnitId = null) {
    if (!responsibilityId) {
      throw apiError("Asocia una responsabilidad verificada antes de documentar la actividad", 400);
    }
    const responsibility = await CallingResponsibility.findOne({
      where: {
        id: responsibilityId,
        callingId,
        isActive: true,
        contentStatus: "VERIFIED_OFFICIAL",
        [Op.or]: [
          { organizationUnitId: null },
          ...(organizationUnitId ? [{ organizationUnitId }] : []),
        ],
      },
    });
    if (!responsibility?.sourceUrl || !responsibility.verifiedAt) {
      throw apiError("La responsabilidad vinculada debe tener una fuente oficial verificada", 400);
    }
    return responsibility.sourceUrl;
  }

  /** Añade una modificación de contenido general al registro de auditoría. */
  recordContentChange(
    userId,
    callingId,
    entityType,
    entityId,
    action,
    changes,
    transaction,
    organizationUnitId = null,
  ) {
    return CallingContentHistory.create(
      { userId, callingId, organizationUnitId, entityType, entityId, action, changes },
      transaction ? { transaction } : undefined,
    );
  }
}

module.exports = new CallingModuleServices();
