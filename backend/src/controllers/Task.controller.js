const services = require('../services/TaskServices');

/** Envia o sincroniza la informacion gestionada por emit. */
const emit = (req, action, entity) => {
  const io = req.app.get('io');
  if (io) io.emit('data:changed', { entityType: 'task', action, entity, userId: req.userId });
};

/** Crea o registra el recurso gestionado por create. */
const create = async (req, res, next) => {
  try {
    if (req.body.completed !== undefined) {
      req.body.completedAt = req.body.completed ? new Date() : null;
      delete req.body.completed;
    }
    const task = await services.create(req.userId, req.body);
    emit(req, 'create', task);
    res.status(201).json({ status: 201, data: { task } });
  } catch (error) { next({ status: 400, message: 'Error al crear', errorContent: error }); }
};
/** Obtiene o calcula el valor asociado a get. */
const get = async (req, res, next) => {
  try {
    const task = await services.get(req.userId, req.params.id);
    if (!task) return next({ status: 404, message: 'Tarea no encontrada' });
    res.status(200).json({ status: 200, data: { task } });
  } catch (error) { next({ status: 400, message: 'Error al obtener la tarea', errorContent: error }); }
};
/** Obtiene o calcula el valor asociado a getAll. */
const getAll = async (req, res, next) => {
  try { res.status(200).json({ status: 200, data: { tasks: await services.getAll(req.userId) } }); }
  catch (error) { next({ status: 400, message: 'Error al obtener las tareas', errorContent: error }); }
};
/** Actualiza o modifica el estado gestionado por update. */
const update = async (req, res, next) => {
  try {
    if (req.body.completed !== undefined) {
      req.body.completedAt = req.body.completed ? new Date() : null;
      delete req.body.completed;
    }
    const task = await services.update(req.userId, req.params.id, req.body);
    emit(req, 'update', task);
    res.status(200).json({ status: 200, data: { task } });
  } catch (error) { next({ status: error.status || 400, message: 'Error al actualizar', errorContent: error }); }
};
/** Elimina o limpia el recurso gestionado por remove. */
const remove = async (req, res, next) => {
  try { await services.delete(req.userId, req.params.id); emit(req, 'delete', { id: req.params.id }); res.status(204).send(); }
  catch (error) { next({ status: error.status || 400, message: 'Error al eliminar', errorContent: error }); }
};
module.exports = { create, get, getAll, update, delete: remove };
