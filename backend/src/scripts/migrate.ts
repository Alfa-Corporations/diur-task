import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { pool } from "../shared/db.js";

const migrationsDirectory = join(process.cwd(), "migrations");

/** Ejecuta las migraciones de base de datos desde el script de instalación. */
const migrate = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "_pg_migrations" (
      "name" TEXT PRIMARY KEY,
      "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const legacyTable = await pool.query<{ name: string | null }>(
    `SELECT to_regclass('public."_prisma_migrations"')::text AS name`,
  );
  if (legacyTable.rows[0]?.name) {
    await pool.query(`
      INSERT INTO "_pg_migrations" ("name")
      SELECT "migration_name"
      FROM "_prisma_migrations"
      WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL
      ON CONFLICT ("name") DO NOTHING
    `);
  }

  const applied = await pool.query<{ name: string }>(`SELECT "name" FROM "_pg_migrations"`);
  /** Implementa la operación local denominada appliedNames. */
  const appliedNames = new Set(applied.rows.map((row) => row.name));
  const directories = (await readdir(migrationsDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const name of directories) {
    if (appliedNames.has(name)) continue;
    const migration = await readFile(join(migrationsDirectory, name, "migration.sql"), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(migration);
      await client.query(`INSERT INTO "_pg_migrations" ("name") VALUES ($1)`, [name]);
      await client.query("COMMIT");
      console.info(`Applied migration ${name}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
};

try {
  await migrate();
} catch (error) {
  console.error("Database migration failed", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
