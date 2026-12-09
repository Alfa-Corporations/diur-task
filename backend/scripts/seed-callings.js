require('dotenv').config();
const initializeDatabase = require('../src/utils/initializeDatabase');
const db = require('../src/utils/database');

/** Inicializa la base de datos y ejecuta la siembra idempotente del catálogo. */
async function seedCallingCatalog() {
  await initializeDatabase();
  console.log('Catálogo de llamamientos verificado y sembrado.');
}

seedCallingCatalog()
  .catch((error) => {
    console.error('No se pudo sembrar el catálogo de llamamientos:', error);
    process.exitCode = 1;
  })
  .finally(() => db.close());
