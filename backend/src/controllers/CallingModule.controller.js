const services = require("../services/CallingModuleServices");

/** Adapta los resultados del módulo de llamamientos al contrato JSON de la API. */
function handle(action, message, status = 200) {
  return async (req, res, next) => {
    try {
      const result = await action(req);
      if (status === 204) return res.status(204).send();
      res.status(status).json({ status, data: result });
    } catch (error) {
      next({
        status: error.status || (error.name === "SequelizeValidationError" ? 400 : 500),
        message: error.message || message,
        errorContent: error,
      });
    }
  };
}

module.exports = {
  listCatalog: handle(
    async (req) => ({
      callings: await services.listCatalog({ search: req.query.search, level: req.query.level }),
    }),
    "No se pudo cargar el catálogo",
  ),
  getCatalogEntry: handle(
    async (req) => ({ calling: await services.getCatalogEntry(req.params.id) }),
    "No se pudo cargar el llamamiento",
  ),
  listMine: handle(
    async (req) => ({ callings: await services.listMemberCallings(req.userId) }),
    "No se pudieron cargar tus llamamientos",
  ),
  select: handle(
    async (req) => ({
      memberCalling: await services.selectCalling(req.userId, req.body.callingId),
    }),
    "No se pudo seleccionar el llamamiento",
    201,
  ),
  removePersonal: handle(
    async (req) => {
      await services.removePersonalCalling(req.userId, req.params.memberCallingId);
      return {};
    },
    "No se pudo quitar la selección personal",
    204,
  ),
  assignFormal: handle(
    async (req) => ({
      memberCalling: await services.assignFormalCalling(
        req.userId,
        req.params.userId,
        req.body.callingId,
        req.body,
      ),
    }),
    "No se pudo asignar el llamamiento formal",
    201,
  ),
  revokeFormal: handle(
    async (req) => {
      await services.revokeFormalCalling(req.params.userId, req.params.memberCallingId);
      return {};
    },
    "No se pudo revocar la asignación formal",
    204,
  ),
  createTask: handle(
    async (req) => {
      const { task, calendarEvent } = await services.createTaskFromActivity(
        req.userId,
        req.params.memberCallingId,
        req.params.activityId,
        req.body,
      );
      const io = req.app.get("io");
      if (io)
        io.emit("data:changed", {
          entityType: "task",
          action: "create",
          entity: task,
          userId: req.userId,
        });
      if (io && calendarEvent)
        io.emit("data:changed", {
          entityType: "calendar_event",
          action: "create",
          entity: calendarEvent,
          userId: req.userId,
        });
      return { task, calendarEvent };
    },
    "No se pudo crear la tarea",
    201,
  ),
  updateContent: handle(
    async (req) => ({
      calling: await services.updateCallingContent(req.userId, req.params.callingId, req.body),
    }),
    "No se pudo actualizar el contenido",
  ),
  createResponsibility: handle(
    async (req) => ({
      responsibility: await services.createResponsibility(
        req.userId,
        req.params.callingId,
        req.body,
      ),
    }),
    "No se pudo crear la responsabilidad",
    201,
  ),
  updateResponsibility: handle(
    async (req) => ({
      responsibility: await services.updateResponsibility(
        req.userId,
        req.params.callingId,
        req.params.responsibilityId,
        req.body,
      ),
    }),
    "No se pudo actualizar la responsabilidad",
  ),
  createActivity: handle(
    async (req) => ({
      activity: await services.createActivity(req.userId, req.params.callingId, req.body),
    }),
    "No se pudo crear la actividad",
    201,
  ),
  updateActivity: handle(
    async (req) => ({
      activity: await services.updateActivity(
        req.userId,
        req.params.callingId,
        req.params.activityId,
        req.body,
      ),
    }),
    "No se pudo actualizar la actividad",
  ),
  listHistory: handle(
    async (req) => ({
      history: await services.listContentHistory(req.params.callingId),
    }),
    "No se pudo cargar el historial",
  ),
};
