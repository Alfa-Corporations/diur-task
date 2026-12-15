const CrudServices = require('../services/CrudServices');

module.exports = (Model, entityType, servicesOverride) => {
  const services = servicesOverride || new CrudServices(Model);
  /** Envia o sincroniza la informacion gestionada por emit. */
  const emit = (req, action, entity) => {
    const io = req.app.get('io');
    if (io) io.emit('data:changed', { entityType, action, entity, userId: req.userId });
  };
  return {
    create: async (req, res, next) => {
      try { const entity = await services.create(req.userId, req.body); emit(req, 'create', entity); res.status(201).json({ status: 201, data: { [entityType]: entity } }); }
      catch (error) { next({ status: 400, message: 'Error al crear', errorContent: error }); }
    },
    get: async (req, res, next) => {
      try { const entity = await services.get(req.userId, req.params.id); if (!entity) return next({ status: 404, message: 'Registro no encontrado' }); res.status(200).json({ status: 200, data: { [entityType]: entity } }); }
      catch (error) { next({ status: 400, message: 'Error al obtener', errorContent: error }); }
    },
    getAll: async (req, res, next) => {
      try {
        const extra = req.query.category ? { category: req.query.category } : {};
        const entities = await services.getAll(req.userId, extra);
        const key = entityType === 'meeting'
          ? 'meetings'
          : entityType === 'agreement'
            ? 'agreements'
            : entityType === 'activity'
              ? 'activities'
              : entityType === 'entry'
                ? 'entries'
                : entityType === 'item'
                  ? 'items'
                  : `${entityType}s`;
        res.status(200).json({ status: 200, data: { [key]: entities } });
      } catch (error) { next({ status: 400, message: 'Error al obtener los registros', errorContent: error }); }
    },
    update: async (req, res, next) => {
      try { const entity = await services.update(req.userId, req.params.id, req.body); emit(req, 'update', entity); res.status(200).json({ status: 200, data: { [entityType]: entity } }); }
      catch (error) { next({ status: error.status || 400, message: 'Error al actualizar', errorContent: error }); }
    },
    delete: async (req, res, next) => {
      try { await services.delete(req.userId, req.params.id); emit(req, 'delete', { id: req.params.id }); res.status(204).send(); }
      catch (error) { next({ status: error.status || 400, message: 'Error al eliminar', errorContent: error }); }
    },
  };
};
