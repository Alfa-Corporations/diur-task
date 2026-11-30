import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { query as dbQuery } from "../../shared/db.js";
import { randomUUID } from "node:crypto";

export const profileRouter = Router();
profileRouter.use(authenticate);

/** Atiende solicitudes PATCH en /. */
profileRouter.patch(
  "/",
  asyncHandler(async (request, response) => {
    const { displayName } = z
      .object({ displayName: z.string().trim().min(1).max(80).nullable() })
      .strict()
      .parse(request.body);
    const {
      rows: [user],
    } = await dbQuery(
      `UPDATE "User" SET "displayName" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $2
       RETURNING "id", "email", "displayName", "createdAt"`,
      [displayName, request.auth!.userId],
    );
    response.json({ data: { user } });
  }),
);

/** Atiende solicitudes GET en /preferences. */
profileRouter.get(
  "/preferences",
  asyncHandler(async (request, response) => {
    const {
      rows: [preferences],
    } = await dbQuery(
      `INSERT INTO "UserPreferences" ("id", "userId", "updatedAt") VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT ("userId") DO UPDATE SET "userId" = EXCLUDED."userId" RETURNING *`,
      [randomUUID(), request.auth!.userId],
    );
    response.json({ data: { preferences } });
  }),
);

/** Atiende solicitudes PATCH en /preferences. */
profileRouter.patch(
  "/preferences",
  asyncHandler(async (request, response) => {
    const input = z
      .object({
        timezone: z.string().trim().min(1).max(80).optional(),
        weekStartsOn: z.number().int().min(0).max(6).optional(),
        notificationsEnabled: z.boolean().optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const fields = Object.entries(input);
    const values: unknown[] = [
      randomUUID(),
      request.auth!.userId,
      ...fields.map(([, value]) => value),
    ];
    /** Implementa la operación local denominada columns. */
    const columns = fields.map(([column]) => `"${column}"`).join(", ");
    /** Implementa la operación local denominada placeholders. */
    const placeholders = fields.map((_, index) => `$${index + 3}`).join(", ");
    /** Implementa la operación local denominada updates. */
    const updates = fields.map(([column]) => `"${column}" = EXCLUDED."${column}"`);
    updates.push(`"updatedAt" = CURRENT_TIMESTAMP`);
    const {
      rows: [preferences],
    } = await dbQuery(
      `INSERT INTO "UserPreferences" ("id", "userId"${columns ? `, ${columns}` : ""}, "updatedAt")
       VALUES ($1, $2${placeholders ? `, ${placeholders}` : ""}, CURRENT_TIMESTAMP)
       ON CONFLICT ("userId") DO UPDATE SET ${updates.join(", ")} RETURNING *`,
      values,
    );
    response.json({ data: { preferences } });
  }),
);

/** Atiende solicitudes GET en /sessions. */
profileRouter.get(
  "/sessions",
  asyncHandler(async (request, response) => {
    const { rows: sessions } = await dbQuery(
      `SELECT "id", "createdAt", "expiresAt" FROM "Session" WHERE "userId" = $1 AND "revokedAt" IS NULL AND "expiresAt" > CURRENT_TIMESTAMP ORDER BY "createdAt" DESC`,
      [request.auth!.userId],
    );
    response.json({
      data: {
        sessions: sessions.map((session) => ({
          ...session,
          current: session.id === request.auth!.sessionId,
        })),
      },
    });
  }),
);

/** Atiende solicitudes DELETE en /sessions/:id. */
profileRouter.delete(
  "/sessions/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const revoked = await dbQuery(
      `UPDATE "Session" SET "revokedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "revokedAt" IS NULL RETURNING "id"`,
      [id, request.auth!.userId],
    );
    if (revoked.rowCount !== 1) throw new AppError(404, "Session not found", "SESSION_NOT_FOUND");
    response.status(204).end();
  }),
);
