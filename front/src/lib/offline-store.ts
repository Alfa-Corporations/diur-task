import {
  offlineDb,
  createOperationId,
  type LocalEntity,
  type PendingOperation,
} from "./offline-db";

export type SyncStatus = "connected" | "offline" | "pending" | "syncing" | "synced" | "conflict";

/** Borra en una transacción todos los datos locales almacenados para una cuenta. */
export async function clearAccountLocalData(userId: string): Promise<void> {
  await offlineDb.transaction(
    "rw",
    [offlineDb.entities, offlineDb.pendingOperations, offlineDb.conflicts, offlineDb.syncMeta],
    async () => {
      await offlineDb.entities.where("userId").equals(userId).delete();
      await offlineDb.pendingOperations.where("userId").equals(userId).delete();
      await offlineDb.conflicts.where("userId").equals(userId).delete();
      await offlineDb.syncMeta.filter((meta) => meta.userId === userId).delete();
    },
  );
}

/** Reemplaza la caché local de entidades y actualiza su metadato de sincronización. */
export async function cacheEntities(
  userId: string,
  entityType: string,
  entities: Array<Record<string, unknown>>,
): Promise<void> {
  await offlineDb.entities
    .where("userId")
    .equals(userId)
    .filter((entity) => entity.entityType === entityType)
    .delete();
  await offlineDb.entities.bulkPut(
    entities.map((entity) => ({
      ...entity,
      id: String(entity.id),
      userId,
      entityType,
      updatedAt:
        typeof entity.updatedAt === "string"
          ? entity.updatedAt
          : typeof entity.createdAt === "string"
            ? entity.createdAt
            : new Date().toISOString(),
      version: typeof entity.version === "number" ? entity.version : 1,
    })) as LocalEntity[],
  );
  await offlineDb.syncMeta.put({
    key: `${userId}:${entityType}`,
    userId,
    value: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

/** Recupera las entidades vigentes en caché para el usuario y tipo indicados. */
export async function getCachedEntities<T>(userId: string, entityType: string): Promise<T[]> {
  const entities = await offlineDb.entities
    .where("userId")
    .equals(userId)
    .filter((entity) => entity.entityType === entityType && !entity.deletedAt)
    .toArray();
  return entities as T[];
}

/** Añade una mutación pendiente a la cola local de sincronización. */
export async function queueLocalMutation(
  userId: string,
  entityType: string,
  entityId: string,
  action: PendingOperation["action"],
  payload: Record<string, unknown>,
  baseVersion?: number,
): Promise<PendingOperation> {
  const operation: PendingOperation = {
    id: createOperationId(),
    userId,
    operationId: createOperationId(),
    entityType,
    entityId,
    action,
    payload,
    baseVersion,
    createdAt: new Date().toISOString(),
    status: "pending",
    retries: 0,
  };
  await offlineDb.pendingOperations.put(operation);
  return operation;
}

/** Cuenta las operaciones pendientes almacenadas localmente. */
export async function countPendingOperations(userId: string): Promise<number> {
  return offlineDb.pendingOperations.where("userId").equals(userId).count();
}

/** Cuenta los conflictos almacenados localmente. */
export async function countConflicts(userId: string): Promise<number> {
  return offlineDb.conflicts.where("userId").equals(userId).count();
}
