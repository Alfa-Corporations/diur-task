const jwt = require('jsonwebtoken');
const { User } = require('../models');
const getJwtSecret = require('../utils/jwtSecret');

/** Ejecuta la operacion local de readCookie y documenta su uso en el proyecto. */
const readCookie = (req, name) => {
  const header = req.headers.cookie;
  if (!header) return null;
  /** Ejecuta la operacion local de match y documenta su uso en el proyecto. */
  const match = header.split(';').map(item => item.trim()).find(item => item.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

/** Ejecuta la operacion local de authenticate y documenta su uso en el proyecto. */
const authenticate = async (req, res, next) => {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
    const token = bearer || readCookie(req, 'diur_access');
    if (!token) return next({ status: 401, message: 'Autenticación requerida' });
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findByPk(payload.sub);
    if (!user) return next({ status: 401, message: 'Sesión inválida' });
    if (user.membershipStatus !== 'APPROVED') return next({ status: 403, message: 'La cuenta está pendiente de aprobación o fue rechazada' });
    if (!user.isActive) return next({ status: 403, message: 'La cuenta está desactivada' });
    if (payload.sv !== user.sessionVersion) return next({ status: 401, message: 'Sesión revocada' });
    req.user = user;
    req.userId = user.id;
    next();
  } catch (error) {
    next({ status: 401, message: 'Sesión inválida', errorContent: error });
  }
};

/** Restringe una ruta a usuarios con privilegio de administrador de plataforma. */
const requirePlatformAdmin = (req, res, next) => {
  if (req.user?.role !== 'PLATFORM_ADMIN') {
    return next({ status: 403, message: 'Se requiere rol de administrador de plataforma' });
  }
  next();
};

module.exports = { authenticate, readCookie, requirePlatformAdmin };
