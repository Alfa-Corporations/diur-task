require('dotenv').config();
const initializeDatabase = require('../src/utils/initializeDatabase');
const db = require('../src/utils/database');
const { User } = require('../src/models');

/** Provisiona el primer administrador usando exclusivamente las credenciales de entorno. */
async function createPlatformAdmin() {
  const email = process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.PLATFORM_ADMIN_PASSWORD;
  const displayName = process.env.PLATFORM_ADMIN_NAME || 'Administrador de plataforma';
  if (!email || !password || password.length < 12) {
    throw new Error('Configura PLATFORM_ADMIN_EMAIL y PLATFORM_ADMIN_PASSWORD (mínimo 12 caracteres).');
  }
  await initializeDatabase();
  const user = await User.scope('withPassword').findOne({ where: { email } });
  if (user) {
    await user.update({
      role: 'PLATFORM_ADMIN',
      membershipStatus: 'APPROVED',
      isActive: true,
      sessionVersion: user.sessionVersion + 1,
    });
    console.log(`Permisos de administrador asignados a ${email}.`);
    return;
  }
  await User.create({
    email,
    passwordHash: password,
    displayName,
    role: 'PLATFORM_ADMIN',
    membershipStatus: 'APPROVED',
    isActive: true,
  });
  console.log(`Administrador de plataforma creado: ${email}.`);
}

createPlatformAdmin()
  .catch((error) => {
    console.error('No se pudo provisionar el administrador:', error);
    process.exitCode = 1;
  })
  .finally(() => db.close());
