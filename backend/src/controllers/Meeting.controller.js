const services = require('../services/MeetingServices');

/** Notifica a usuarios concretos que una reunión cambió para actualizar sus vistas en vivo. */
const emitChange = (req, action, entity, recipientIds = [req.userId]) => {
  const io = req.app.get('io');
  if (!io) return;
  for (const userId of new Set(recipientIds)) {
    io.emit('data:changed', { entityType: 'meeting', action, entity, userId });
  }
};

/** Crea una reunión propiedad del usuario autenticado. */
const create = async (req, res, next) => {
  try {
    const meeting = await services.create(req.userId, req.body);
    emitChange(req, 'create', { id: meeting.id });
    res.status(201).json({ status: 201, data: { meeting } });
  } catch (error) {
    next({ status: error.status || 400, message: error.message || 'Error al crear reunión', errorContent: error });
  }
};

/** Obtiene una reunión propia o compartida explícitamente con el solicitante. */
const get = async (req, res, next) => {
  try {
    const meeting = await services.getAccessible(req.userId, req.params.id);
    res.json({ status: 200, data: { meeting } });
  } catch (error) {
    next({ status: error.status || 400, message: error.message, errorContent: error });
  }
};

/** Lista reuniones propias y compartidas vigentes para el usuario autenticado. */
const getAll = async (req, res, next) => {
  try {
    res.json({ status: 200, data: { meetings: await services.getAll(req.userId) } });
  } catch (error) {
    next({ status: 400, message: 'Error al obtener reuniones', errorContent: error });
  }
};

/** Actualiza una reunión si el usuario es propietario o tiene permiso de edición. */
const update = async (req, res, next) => {
  try {
    const meeting = await services.update(req.userId, req.params.id, req.body);
    const shares = await services.listShareRecipients(req.params.id);
    emitChange(req, 'update', { id: meeting.id }, [req.userId, ...shares.map(share => share.userId)]);
    res.json({ status: 200, data: { meeting } });
  } catch (error) {
    next({ status: error.status || 400, message: error.message || 'Error al actualizar reunión', errorContent: error });
  }
};

/** Elimina una reunión solo si el usuario que solicita es su propietario. */
const remove = async (req, res, next) => {
  try {
    const shares = await services.listSharesIfOwner(req.userId, req.params.id);
    await services.delete(req.userId, req.params.id);
    emitChange(req, 'delete', { id: req.params.id }, [req.userId, ...shares.map(share => share.userId)]);
    res.status(204).send();
  } catch (error) {
    next({ status: error.status || 400, message: error.message || 'Error al eliminar reunión', errorContent: error });
  }
};

/** Busca miembros autorizados dentro del mismo barrio o estaca que la reunión. */
const getShareableUsers = async (req, res, next) => {
  try {
    const users = await services.listShareableUsers(req.userId, req.params.id, String(req.query.search || ''));
    res.json({ status: 200, data: { users } });
  } catch (error) {
    next({ status: error.status || 400, message: error.message, errorContent: error });
  }
};

/** Lista las personas y niveles de acceso que el propietario invitó. */
const getShares = async (req, res, next) => {
  try {
    const shares = await services.listShares(req.userId, req.params.id);
    res.json({ status: 200, data: { shares } });
  } catch (error) {
    next({ status: error.status || 400, message: error.message, errorContent: error });
  }
};

/** Comparte una reunión con un miembro de la organización con permiso view o edit. */
const share = async (req, res, next) => {
  try {
    const result = await services.grantShare(
      req.userId,
      req.params.id,
      req.body.userId,
      req.body.permission,
    );
    emitChange(req, 'share', { id: req.params.id }, [req.userId, req.body.userId]);
    res.status(200).json({ status: 200, data: { share: result } });
  } catch (error) {
    next({ status: error.status || 400, message: error.message, errorContent: error });
  }
};

/** Retira el acceso de un usuario a una reunión. */
const revokeShare = async (req, res, next) => {
  try {
    await services.revokeShare(req.userId, req.params.id, req.params.userId);
    emitChange(req, 'revoke-share', { id: req.params.id }, [req.userId, req.params.userId]);
    res.status(204).send();
  } catch (error) {
    next({ status: error.status || 400, message: error.message, errorContent: error });
  }
};

module.exports = {
  create,
  get,
  getAll,
  update,
  delete: remove,
  getShareableUsers,
  getShares,
  share,
  revokeShare,
};
