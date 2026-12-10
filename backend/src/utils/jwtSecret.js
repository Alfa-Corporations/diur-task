/** Devuelve la clave JWT usada consistentemente al emitir y validar tokens. */
module.exports = () => process.env.SECRET_KEY || 'development-secret';
