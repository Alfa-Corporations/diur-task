import { randomUUID } from "node:crypto";
import {
  literal,
  type Model,
  type ModelStatic,
  type Transaction,
  type WhereOptions,
} from "sequelize";
import type { QueryResultRow } from "pg";
import database from "../utils/database.js";
import { models, type TableName } from "../models/index.js";

export { database };

interface QueryResult<T extends QueryResultRow> {
  rows: T[];
  rowCount: number;
}

interface TransactionClient {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<T>>;
}

const getModel = (table: string): ModelStatic<Model> => {
  if (!(table in models)) throw new Error(`Unknown database model: ${table}`);
  return models[table as TableName] as ModelStatic<Model>;
};

const executeQuery = async <T extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
  transaction?: Transaction,
): Promise<QueryResult<T>> => {
  try {
    const [result, metadata] = await database.query(text, {
      bind: values,
      ...(transaction ? { transaction } : {}),
    });
    const rows = Array.isArray(result) ? (result as T[]) : [];
    const affectedRows =
      typeof metadata === "object" &&
      metadata !== null &&
      "rowCount" in metadata &&
      typeof metadata.rowCount === "number"
        ? metadata.rowCount
        : rows.length;
    return { rows, rowCount: affectedRows };
  } catch (error) {
    if (typeof error === "object" && error !== null && "original" in error) {
      throw error.original;
    }
    throw error;
  }
};

/** Executes a parameterized PostgreSQL query through Sequelize. */
export const query = <T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
) => executeQuery<T>(text, values);

/** Executes a group of PostgreSQL queries in one Sequelize transaction. */
export const withTransaction = async <T>(
  callback: (client: TransactionClient) => Promise<T>,
): Promise<T> =>
  database.transaction((transaction) =>
    callback({
      query: <Row extends QueryResultRow = QueryResultRow>(text: string, values: unknown[] = []) =>
        executeQuery<Row>(text, values, transaction),
    }),
  );

/** Validates a SQL identifier used by increment expressions. */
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

/** Creates a model instance and generates IDs and audit timestamps where needed. */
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
  const created = await getModel(table).create(fields);
  return created.get({ plain: true }) as T;
};

/** Deletes rows matching the supplied conditions. */
export const deleteRows = async (
  table: string,
  where: Record<string, unknown>,
): Promise<number> => {
  if (Object.keys(where).length === 0) {
    throw new Error("A delete must include a WHERE condition");
  }
  return getModel(table).destroy({ where: where as WhereOptions });
};

/** Updates a model instance and returns the first updated row if one matched. */
export const updateRow = async <T extends QueryResultRow>(
  table: string,
  data: Record<string, unknown>,
  where: Record<string, unknown>,
  touchUpdatedAt = true,
  incrementFields: string[] = [],
): Promise<T | undefined> => {
  const updates = Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  );
  if (Object.keys(updates).length === 0 && incrementFields.length === 0) {
    throw new Error("An update must include at least one field");
  }
  if (Object.keys(where).length === 0) {
    throw new Error("An update must include a WHERE condition");
  }

  if (touchUpdatedAt && updatedAtTables.has(table) && !("updatedAt" in updates)) {
    updates.updatedAt = new Date();
  }
  for (const column of incrementFields) {
    updates[column] = literal(`${quoteIdentifier(column)} + 1`);
  }

  const [, updated] = await getModel(table).update(updates, {
    where: where as WhereOptions,
    returning: true,
  });
  return updated[0]?.get({ plain: true }) as T | undefined;
};
