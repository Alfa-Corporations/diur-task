const services = require('../services/OrganizationUnitServices');

/** Devuelve unidades activas para el selector público del formulario de registro. */
const listActive = async (_req, res, next) => {
  try { res.json({ status: 200, data: { units: await services.list(true) } }); }
  catch (error) { next({ status: 500, message: 'No se pudieron cargar las unidades', errorContent: error }); }
};

/** Lista todas las unidades del catálogo para su mantenimiento administrativo. */
const getAll = async (_req, res, next) => {
  try { res.json({ status: 200, data: { units: await services.list() } }); }
  catch (error) { next({ status: 500, message: 'No se pudieron cargar las unidades', errorContent: error }); }
};

/** Crea una estaca/distrito o un barrio/rama subordinado. */
const create = async (req, res, next) => {
  try { res.status(201).json({ status: 201, data: { unit: await services.create(req.body) } }); }
  catch (error) { next({ status: error.status || 400, message: error.message, errorContent: error }); }
};

/** Cambia el nombre o activa/desactiva una unidad sin alterar sus relaciones. */
const update = async (req, res, next) => {
  try { res.json({ status: 200, data: { unit: await services.update(req.params.id, req.body) } }); }
  catch (error) { next({ status: error.status || 400, message: error.message, errorContent: error }); }
};

/** Elimina una unidad solo cuando no tiene miembros ni unidades dependientes. */
const remove = async (req, res, next) => {
  try { await services.delete(req.params.id); res.status(204).send(); }
  catch (error) { next({ status: error.status || 400, message: error.message, errorContent: error }); }
};

module.exports = { listActive, getAll, create, update, delete: remove };
