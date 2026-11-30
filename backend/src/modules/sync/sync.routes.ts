import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { query, withTransaction } from "../../shared/db.js";
import { randomUUID } from "node:crypto";

export const syncRouter = Router();
syncRouter.use(authenticate);

/** Atiende solicitudes POST en /operations. */
syncRouter.post(
  "/operations",
  asyncHandler(async (request, response) => {
    const input = z
      .object({
        operationId: z.string().min(1).max(128),
        entityType: z.enum([
          "task",
          "meeting",
          "agreement",
          "activity",
          "calendar-event",
          "goal",
          "habit",
          "diary-entry",
          "scripture-study",
          "library-item",
        ]),
        entityId: z.string().min(1).max(128),
        action: z.enum(["create", "update", "delete"]),
        payload: z.record(z.string(), z.unknown()),
        baseVersion: z.number().int().positive().optional(),
      })
      .strict()
      .parse(request.body);
    const userId = request.auth!.userId;

    const result = { operationId: input.operationId, applied: true };
    /** Implementa la operación local denominada responseResult. */
    const responseResult = await withTransaction(async (client) => {
      const reserved = await client.query(
        `INSERT INTO "IdempotencyRecord" ("id", "userId", "operationKey", "responseJson") VALUES ($1, $2, $3, $4)
         ON CONFLICT ("userId", "operationKey") DO NOTHING RETURNING "id"`,
        [randomUUID(), userId, input.operationId, result],
      );
      if (!reserved.rowCount) {
        const existing = await client.query(
          `SELECT "responseJson" FROM "IdempotencyRecord" WHERE "userId" = $1 AND "operationKey" = $2`,
          [userId, input.operationId],
        );
        return { duplicate: true, data: existing.rows[0]!.responseJson };
      }

      await client.query(
        `INSERT INTO "SyncOperation" ("id", "userId", "operationId", "entityType", "entityId", "action", "payload", "baseVersion")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          randomUUID(),
          userId,
          input.operationId,
          input.entityType,
          input.entityId,
          input.action,
          input.payload,
          input.baseVersion ?? null,
        ],
      );
      return { duplicate: false, data: result };
    });
    response.status(responseResult.duplicate ? 200 : 202).json({ data: responseResult.data });
  }),
);

/** Atiende solicitudes GET en /conflicts. */
syncRouter.get(
  "/conflicts",
  asyncHandler(async (request, response) => {
    const { rows: conflicts } = await query(
      `SELECT * FROM "SyncOperation" WHERE "userId" = $1 AND "status" = 'CONFLICT' ORDER BY "createdAt" DESC`,
      [request.auth!.userId],
    );
    response.json({ data: { conflicts } });
  }),
);

/** Atiende solicitudes POST en /conflicts/:operationId/resolution. */
syncRouter.post(
  "/conflicts/:operationId/resolution",
  asyncHandler(async (request, response) => {
    const params = z.object({ operationId: z.string().min(1) }).parse(request.params);
    const input = z
      .object({ resolution: z.enum(["LOCAL", "SERVER"]) })
      .strict()
      .parse(request.body);
    const {
      rows: [operation],
    } = await query(
      `SELECT "id" FROM "SyncOperation" WHERE "operationId" = $1 AND "userId" = $2 AND "status" = 'CONFLICT'`,
      [params.operationId, request.auth!.userId],
    );
    if (!operation) throw new AppError(404, "Conflict not found", "CONFLICT_NOT_FOUND");
    await query(
      `UPDATE "SyncOperation" SET "status" = 'RESOLVED', "conflictJson" = $1, "appliedAt" = CURRENT_TIMESTAMP WHERE "id" = $2`,
      [{ resolution: input.resolution, resolvedAt: new Date().toISOString() }, operation.id],
    );
    response.status(204).end();
  }),
);
