const db = require('./database');
const initModels = require('../models/initModels');
const { seedCallings } = require('../seeders/callingSeeder');

initModels();

/** Conecta, crea tablas nuevas y agrega de forma segura las columnas recientes. */
async function initializeDatabase() {
  await db.authenticate();
  await db.sync({ force: false });

  const migrations = [
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "calling" VARCHAR(120)`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "unitId" UUID`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role" VARCHAR(30) NOT NULL DEFAULT 'MEMBER'`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "membershipStatus" VARCHAR(30) NOT NULL DEFAULT 'APPROVED'`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT TRUE`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "category" VARCHAR(40) NOT NULL DEFAULT 'OTHER'`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "agenda" JSONB NOT NULL DEFAULT '{}'::jsonb`,
  ];
  for (const migration of migrations) await db.query(migration);
  await seedCallings();
}

module.exports = initializeDatabase;
