import {
  offlineDb,
  createOperationId,
  type LocalEntity,
  type PendingOperation,
} from "./offline-db";

export type SyncStatus = "connected" | "offline" | "pending" | "syncing" | "synced" | "conflict";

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

export async function getCachedEntities<T>(userId: string, entityType: string): Promise<T[]> {
  const entities = await offlineDb.entities
    .where("userId")
    .equals(userId)
    .filter((entity) => entity.entityType === entityType && !entity.deletedAt)
    .toArray();
  return entities as T[];
}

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

export async function countPendingOperations(userId: string): Promise<number> {
  return offlineDb.pendingOperations.where("userId").equals(userId).count();
}

export async function countConflicts(userId: string): Promise<number> {
  return offlineDb.conflicts.where("userId").equals(userId).count();
}
