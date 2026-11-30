import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { query } from "../../shared/db.js";
import { randomUUID } from "node:crypto";

export const notificationRouter = Router();
notificationRouter.use(authenticate);

/** Atiende solicitudes GET en /preferences. */
notificationRouter.get(
  "/preferences",
  asyncHandler(async (request, response) => {
    const {
      rows: [preferences],
    } = await query(
      `INSERT INTO "NotificationPreference" ("id", "userId", "updatedAt") VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT ("userId") DO UPDATE SET "userId" = EXCLUDED."userId" RETURNING *`,
      [randomUUID(), request.auth!.userId],
    );
    response.json({ data: { preferences } });
  }),
);

/** Atiende solicitudes PATCH en /preferences. */
notificationRouter.patch(
  "/preferences",
  asyncHandler(async (request, response) => {
    const input = z
      .object({
        tasks: z.boolean().optional(),
        deadlines: z.boolean().optional(),
        meetings: z.boolean().optional(),
        activities: z.boolean().optional(),
        goals: z.boolean().optional(),
        habits: z.boolean().optional(),
        sync: z.boolean().optional(),
        pushEnabled: z.boolean().optional(),
      })
      .strict()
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
    } = await query(
      `INSERT INTO "NotificationPreference" ("id", "userId"${columns ? `, ${columns}` : ""}, "updatedAt")
       VALUES ($1, $2${placeholders ? `, ${placeholders}` : ""}, CURRENT_TIMESTAMP)
       ON CONFLICT ("userId") DO UPDATE SET ${updates.join(", ")} RETURNING *`,
      values,
    );
    response.json({ data: { preferences } });
  }),
);
