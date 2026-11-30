import Dexie, { type EntityTable } from "dexie";

export interface LocalEntity {
  id: string;
  userId: string;
  updatedAt: string;
  version: number;
  deletedAt?: string | null;
  [key: string]: unknown;
}

export interface PendingOperation {
  id: string;
  userId: string;
  operationId: string;
  entityType: string;
  entityId: string;
  action: "create" | "update" | "delete";
  payload: Record<string, unknown>;
  baseVersion?: number;
  createdAt: string;
  status: "pending" | "syncing";
  retries: number;
  lastError?: string;
}

export interface SyncConflict {
  id: string;
  userId: string;
  operationId: string;
  entityType: string;
  entityId: string;
  localPayload: Record<string, unknown>;
  serverPayload: Record<string, unknown>;
  localUpdatedAt: string;
  serverUpdatedAt: string;
  createdAt: string;
  resolution?: "local" | "server";
}

export interface SyncMeta {
  key: string;
  userId: string;
  value: string;
  updatedAt: string;
}

/** Implementa la operación local denominada DiurOfflineDatabase. */
export class DiurOfflineDatabase extends Dexie {
  entities!: EntityTable<LocalEntity, "id">;
  pendingOperations!: EntityTable<PendingOperation, "id">;
  conflicts!: EntityTable<SyncConflict, "id">;
  syncMeta!: EntityTable<SyncMeta, "key">;

  /** Inicializa la instancia y sus recursos internos. */
  constructor() {
    super("diur-task-offline");
    this.version(1).stores({
      entities: "&id, userId, [userId+updatedAt], [userId+deletedAt]",
      pendingOperations: "&id, operationId, userId, [userId+status], [userId+createdAt]",
      conflicts: "&id, operationId, userId, [userId+entityType]",
      syncMeta: "&key, userId",
    });
  }
}

export const offlineDb = new DiurOfflineDatabase();

/** Genera un identificador único para una operación local. */
export function createOperationId(): string {
  if ("randomUUID" in crypto) return crypto.randomUUID();
  return `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
