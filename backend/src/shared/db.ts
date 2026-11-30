import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";

export const pool = new Pool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
});

/** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
export const query = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
) => pool.query<T>(text, values);

/** Ejecuta una operación dentro de una transacción PostgreSQL con rollback seguro. */
export const withTransaction = async <T>(
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

/** Valida y convierte un nombre de columna o tabla en un identificador SQL seguro. */
const quoteIdentifier = (identifier: string): string => {
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(identifier)) {
    throw new Error(`Invalid SQL identifier: ${identifier}`);
  }
  return `"${identifier}"`;
};

const updatedAtTables = new Set([
  "User",
  "UserPreferences",
  "Task",
  "Meeting",
  "Agreement",
  "CalendarEvent",
  "PersonalGoal",
  "AgendaItem",
  "MeetingMinutes",
  "ServiceActivity",
  "Habit",
  "DiaryEntry",
  "ScriptureStudy",
  "LibraryItem",
  "MessageTemplate",
  "PersonalMessage",
  "NotificationPreference",
]);

/** Inserta una fila y genera identificadores y campos de auditoría según corresponda. */
export const insertRow = async <T extends QueryResultRow>(
  table: string,
  data: Record<string, unknown>,
): Promise<T> => {
  const fields = Object.fromEntries(
    Object.entries({
      id: randomUUID(),
      ...(updatedAtTables.has(table) ? { updatedAt: new Date() } : {}),
      ...data,
    }).filter(([, value]) => value !== undefined),
  );
  const columns = Object.keys(fields);
  const values = Object.values(fields);
  const result = await query<T>(
    `INSERT INTO ${quoteIdentifier(table)} (${columns.map(quoteIdentifier).join(", ")}) VALUES (${values.map((_, index) => `$${index + 1}`).join(", ")}) RETURNING *`,
    values,
  );
  return result.rows[0]!;
};

/** Elimina filas que cumplen las condiciones proporcionadas. */
export const deleteRows = async (
  table: string,
  where: Record<string, unknown>,
): Promise<number> => {
  const values: unknown[] = [];
  /** Implementa la operación local denominada conditions. */
  const conditions = Object.entries(where).map(([column, value]) => {
    if (value === null) return `${quoteIdentifier(column)} IS NULL`;
    values.push(value);
    return `${quoteIdentifier(column)} = $${values.length}`;
  });
  if (conditions.length === 0) {
    throw new Error("A delete must include a WHERE condition");
  }
  const result = await query(
    `DELETE FROM ${quoteIdentifier(table)} WHERE ${conditions.join(" AND ")} RETURNING "id"`,
    values,
  );
  return result.rowCount ?? 0;
};

/** Actualiza una fila existente y puede ajustar campos incrementales o de auditoría. */
export const updateRow = async <T extends QueryResultRow>(
  table: string,
  data: Record<string, unknown>,
  where: Record<string, unknown>,
  touchUpdatedAt = true,
  incrementFields: string[] = [],
): Promise<T | undefined> => {
  /** Implementa la operación local denominada fields. */
  const fields = Object.entries(data).filter(([, value]) => value !== undefined);
  if (fields.length === 0) {
    throw new Error("An update must include at least one field");
  }

  const values: unknown[] = [];
  /** Implementa la operación local denominada assignments. */
  const assignments = fields.map(([column, value]) => {
    values.push(value);
    return `${quoteIdentifier(column)} = $${values.length}`;
  });
  if (touchUpdatedAt && !fields.some(([column]) => column === "updatedAt")) {
    assignments.push('"updatedAt" = CURRENT_TIMESTAMP');
  }
  for (const column of incrementFields) {
    assignments.push(`${quoteIdentifier(column)} = ${quoteIdentifier(column)} + 1`);
  }
  /** Implementa la operación local denominada conditions. */
  const conditions = Object.entries(where).map(([column, value]) => {
    if (value === null) return `${quoteIdentifier(column)} IS NULL`;
    values.push(value);
    return `${quoteIdentifier(column)} = $${values.length}`;
  });
  if (conditions.length === 0) {
    throw new Error("An update must include a WHERE condition");
  }
  const result = await query<T>(
    `UPDATE ${quoteIdentifier(table)} SET ${assignments.join(", ")} WHERE ${conditions.join(" AND ")} RETURNING *`,
    values,
  );
  return result.rows[0];
};
