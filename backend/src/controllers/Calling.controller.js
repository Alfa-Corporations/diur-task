const services = require('../services/CallingServices');

/** Devuelve el catálogo activo que el formulario público de registro puede seleccionar. */
const listActive = async (_req, res, next) => {
  try { res.json({ status: 200, data: { callings: await services.list(true) } }); }
  catch (error) { next({ status: 500, message: 'No se pudieron cargar los llamamientos', errorContent: error }); }
};

/** Lista todos los llamamientos y su estado para la administración de plataforma. */
const getAll = async (_req, res, next) => {
  try { res.json({ status: 200, data: { callings: await services.list() } }); }
  catch (error) { next({ status: 500, message: 'No se pudo cargar el catálogo de llamamientos', errorContent: error }); }
};

/** Añade un llamamiento al catálogo administrado por la plataforma. */
const create = async (req, res, next) => {
  try { res.status(201).json({ status: 201, data: { calling: await services.create(req.body, req.userId) } }); }
  catch (error) { next({ status: error.status || 400, message: error.message, errorContent: error }); }
};

/** Cambia el nombre, nivel o estado de un llamamiento existente. */
const update = async (req, res, next) => {
  try { res.json({ status: 200, data: { calling: await services.update(req.params.id, req.body, req.userId) } }); }
  catch (error) { next({ status: error.status || 400, message: error.message, errorContent: error }); }
};

/** Desactiva un llamamiento sin eliminar su uso histórico en perfiles. */
const deactivate = async (req, res, next) => {
  try { res.json({ status: 200, data: { calling: await services.deactivate(req.params.id, req.userId) } }); }
  catch (error) { next({ status: error.status || 400, message: error.message, errorContent: error }); }
};

module.exports = { listActive, getAll, create, update, deactivate };
