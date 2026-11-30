import { api } from "./api";
import { offlineDb, type PendingOperation } from "./offline-db";

export type SyncResult = {
  status: "synced" | "conflict" | "offline";
  pending: number;
  conflicts: number;
};

/** Sincroniza las operaciones locales pendientes con el servidor y registra conflictos. */
export async function synchronizeAccount(userId: string): Promise<SyncResult> {
  if (!navigator.onLine) {
    const pending = await offlineDb.pendingOperations.where("userId").equals(userId).count();
    const conflicts = await offlineDb.conflicts.where("userId").equals(userId).count();
    return { status: "offline", pending, conflicts };
  }

  const operations = await offlineDb.pendingOperations
    .where("userId")
    .equals(userId)
    .sortBy("createdAt");

  for (const operation of operations) {
    await offlineDb.pendingOperations.update(operation.id, { status: "syncing" });
    try {
      await dispatchOperation(operation);
      await offlineDb.pendingOperations.delete(operation.id);
    } catch (error) {
      const axiosError = error as { response?: { status?: number; data?: unknown } };
      if (axiosError.response?.status === 409) {
        await offlineDb.conflicts.put({
          id: operation.id,
          userId,
          operationId: operation.operationId,
          entityType: operation.entityType,
          entityId: operation.entityId,
          localPayload: operation.payload,
          serverPayload:
            typeof axiosError.response.data === "object" && axiosError.response.data !== null
              ? ((axiosError.response.data as { data?: Record<string, unknown> }).data ?? {})
              : {},
          localUpdatedAt: new Date().toISOString(),
          serverUpdatedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
        await offlineDb.pendingOperations.delete(operation.id);
      } else {
        await offlineDb.pendingOperations.update(operation.id, {
          status: "pending",
          retries: operation.retries + 1,
          lastError: getErrorMessage(error),
        });
        break;
      }
    }
  }

  const pending = await offlineDb.pendingOperations.where("userId").equals(userId).count();
  const conflicts = await offlineDb.conflicts.where("userId").equals(userId).count();
  return {
    status: conflicts > 0 ? "conflict" : pending > 0 ? "synced" : "synced",
    pending,
    conflicts,
  };
}

/** Envía una operación local pendiente al endpoint de sincronización. */
async function dispatchOperation(operation: PendingOperation): Promise<void> {
  await api.post(
    "/sync/operations",
    {
      operationId: operation.operationId,
      entityType: operation.entityType,
      entityId: operation.entityId,
      action: operation.action,
      payload: operation.payload,
      baseVersion: operation.baseVersion,
    },
    { headers: { "Idempotency-Key": operation.operationId } },
  );
}

/** Obtiene o calcula el valor asociado a errormessage. */
function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo sincronizar";
}

/** Resuelve un conflicto conservando la versión local o aplicando la versión del servidor. */
export async function resolveConflict(
  conflictId: string,
  resolution: "local" | "server",
): Promise<void> {
  const conflict = await offlineDb.conflicts.get(conflictId);
  if (!conflict) return;
  await offlineDb.conflicts.update(conflictId, { resolution });
  if (resolution === "server") {
    await offlineDb.entities.put({
      id: conflict.entityId,
      userId: conflict.userId,
      entityType: conflict.entityType,
      ...conflict.serverPayload,
      updatedAt: conflict.serverUpdatedAt,
      version: 1,
    });
  } else {
    await offlineDb.pendingOperations.put({
      id: `retry-${conflict.operationId}`,
      userId: conflict.userId,
      operationId: conflict.operationId,
      entityType: conflict.entityType,
      entityId: conflict.entityId,
      action: "update",
      payload: conflict.localPayload,
      createdAt: new Date().toISOString(),
      status: "pending",
      retries: 0,
    });
  }
  await offlineDb.conflicts.delete(conflictId);
}

/** Obtiene el número de conflictos locales asociados al usuario. */
export async function getConflictCount(userId: string): Promise<number> {
  return offlineDb.conflicts.where("userId").equals(userId).count();
}
