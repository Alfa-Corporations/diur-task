const UserServices = require('../services/UserServices');
const { readCookie } = require('../middlewares/auth.middleware');
const { RefreshSession } = require('../models');
const crypto = require('crypto');

/** Ejecuta la operacion local de cookieOptions y documenta su uso en el proyecto. */
const cookieOptions = (req, maxAge) => {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
  const secure = process.env.NODE_ENV === 'production' || req.secure || forwardedProto === 'https';
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    ...(maxAge ? { maxAge } : {}),
    path: '/',
  };
};

/** Crea o registra el recurso gestionado por create. */
const create = async (req, res, next) => {
  try {
    const result = await UserServices.create(req.body);
    res.status(201).json({ status: 201, data: { user: result } });
  } catch (error) {
    next({ status: error.status || 400, message: 'Error al crear', errorContent: error });
  }
};

/** Obtiene o calcula el valor asociado a get. */
const get = async (req, res, next) => {
  try {
    const result = await UserServices.get(req.params.id);
    if (!result) return next({ status: 404, message: 'Usuario no encontrado' });
    res.status(200).json({ status: 200, data: { user: result.toSafeJSON() } });
  } catch (error) {
    next({ status: 400, message: 'Error al obtener el usuario', errorContent: error });
  }
};

/** Obtiene o calcula el valor asociado a getAll. */
const getAll = async (_req, res, next) => {
  try {
    const users = await UserServices.getAll();
    res.status(200).json({ status: 200, data: { users: users.map(user => user.toSafeJSON()) } });
  } catch (error) {
    next({ status: 400, message: 'Error al obtener los usuarios', errorContent: error });
  }
};

/** Actualiza o modifica el estado gestionado por update. */
const update = async (req, res, next) => {
  try {
    const result = await UserServices.update(req.params.id, req.body, req.userId);
    res.status(200).json({ status: 200, data: { user: result } });
  } catch (error) {
    next({ status: error.status || 400, message: 'Error al actualizar', errorContent: error });
  }
};

/** Elimina o limpia el recurso gestionado por remove. */
const remove = async (req, res, next) => {
  try {
    await UserServices.delete(req.params.id);
    res.status(204).send();
  } catch (error) {
    next({ status: error.status || 400, message: 'Error al eliminar', errorContent: error });
  }
};

/** Crea o registra el recurso gestionado por register. */
const register = async (req, res, next) => {
  try {
    const result = await UserServices.create(req.body);
    res.status(201).json({ status: 201, data: { user: result } });
  } catch (error) {
    next({ status: error.status || 400, message: 'Error al registrar', errorContent: error });
  }
};

/** Ejecuta la operacion de sesion asociada a login. */
const login = async (req, res, next) => {
  try {
    const result = await UserServices.login(req.body, req.headers['user-agent']);
    res.cookie('diur_access', result.access, cookieOptions(req, 15 * 60 * 1000));
    res.cookie('diur_refresh', result.refresh, cookieOptions(req, 30 * 24 * 60 * 60 * 1000));
    res.json({ status: 200, data: { user: result.user, accessToken: result.access } });
  } catch (error) {
    next({ status: error.status || 401, message: error.message, errorContent: error });
  }
};

/** Ejecuta la operacion local de refresh y documenta su uso en el proyecto. */
const refresh = async (req, res, next) => {
  try {
    const refreshToken = readCookie(req, 'diur_refresh');
    if (!refreshToken) return next({ status: 401, message: 'Sesión expirada' });
    const access = await UserServices.refresh(refreshToken);
    res.cookie('diur_access', access, cookieOptions(req, 15 * 60 * 1000));
    res.json({ status: 200, data: { accessToken: access } });
  } catch (error) {
    next({ status: 401, message: 'Sesión expirada', errorContent: error });
  }
};

/** Ejecuta la operacion de sesion asociada a logout. */
const logout = async (req, res) => {
  const refreshToken = readCookie(req, 'diur_refresh');
  if (refreshToken) {
    await RefreshSession.update(
      { revokedAt: new Date() },
      { where: { userId: req.userId, tokenHash: crypto.createHash('sha256').update(refreshToken).digest('hex') } },
    );
  }
  res.clearCookie('diur_access', cookieOptions(req));
  res.clearCookie('diur_refresh', cookieOptions(req));
  res.status(204).send();
};

/** Ejecuta la operacion local de me y documenta su uso en el proyecto. */
const me = (req, res) => res.json({ status: 200, data: { user: req.user.toSafeJSON() } });

const forgotPassword = (_req, res) =>
  res.status(202).json({ status: 202, data: { message: 'Si la cuenta existe, se enviará un enlace.' } });

/** Ejecuta la operacion local de changePassword y documenta su uso en el proyecto. */
const changePassword = async (req, res, next) => {
  try {
    await UserServices.changePassword(req.userId, req.body);
    res.json({ status: 200, data: { message: 'Contraseña actualizada' } });
  } catch (error) {
    next({ status: error.status || 400, message: error.message, errorContent: error });
  }
};

/** Actualiza o modifica el estado gestionado por resetPassword. */
const resetPassword = async (req, res, next) => {
  try {
    if (!req.body.password || req.body.password.length < 12) {
      return next({ status: 400, message: 'Contraseña inválida' });
    }
    await UserServices.resetPassword(req.body.token, req.body.password);
    res.json({ status: 200, data: { message: 'Contraseña actualizada' } });
  } catch (error) {
    next({ status: 400, message: 'Token inválido', errorContent: error });
  }
};

module.exports = {
  create,
  get,
  getAll,
  update,
  delete: remove,
  register,
  login,
  refresh,
  logout,
  me,
  forgotPassword,
  changePassword,
  resetPassword,
};

