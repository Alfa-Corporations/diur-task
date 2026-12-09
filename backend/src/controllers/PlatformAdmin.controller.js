const services = require('../services/PlatformAdminServices');

/** Busca miembros existentes para el panel de administración de plataforma. */
const getMembers = async (req, res, next) => {
  try { res.json({ status: 200, data: { users: await services.listMembers(String(req.query.search || '')) } }); }
  catch (error) { next({ status: 500, message: 'No se pudieron cargar los miembros', errorContent: error }); }
};

/** Actualiza datos de unidad/llamamiento y revoca o restaura acceso de un miembro. */
const updateMember = async (req, res, next) => {
  try {
    const user = await services.updateMember(req.params.id, req.body, req.userId);
    res.json({ status: 200, data: { user: { ...user.toSafeJSON(), role: user.role, isActive: user.isActive } } });
  } catch (error) { next({ status: error.status || 400, message: error.message, errorContent: error }); }
};

module.exports = { getMembers, updateMember };
