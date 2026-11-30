import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { insertRow, query, updateRow, withTransaction } from "../../shared/db.js";
import { randomUUID } from "node:crypto";

export const goalRouter = Router();
goalRouter.use(authenticate);

const goalSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(4000).optional().nullable(),
    category: z.string().trim().max(80).optional(),
    targetValue: z.number().finite().positive().optional().nullable(),
    currentValue: z.number().finite().min(0).optional(),
    targetAt: z.string().datetime().optional().nullable(),
  })
  .strict();

/** Atiende solicitudes GET en /. */
goalRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const { rows: goals } = await query(
      `SELECT g.*,
        COALESCE((SELECT jsonb_agg(to_jsonb(s) ORDER BY s."position" ASC) FROM "GoalStep" s WHERE s."goalId" = g."id"), '[]'::jsonb) AS "steps",
        COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p."recordedAt" DESC) FROM "GoalProgress" p WHERE p."goalId" = g."id"), '[]'::jsonb) AS "progress"
       FROM "PersonalGoal" g
       WHERE g."userId" = $1 AND g."deletedAt" IS NULL
       ORDER BY g."createdAt" DESC`,
      [request.auth!.userId],
    );
    response.json({ data: { goals } });
  }),
);

/** Atiende solicitudes POST en /. */
goalRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = goalSchema.parse(request.body);
    const goal = await insertRow("PersonalGoal", {
      userId: request.auth!.userId,
      title: input.title,
      description: input.description,
      category: input.category ?? "PERSONAL",
      targetValue: input.targetValue,
      currentValue: input.currentValue ?? 0,
      targetAt: input.targetAt ? new Date(input.targetAt) : null,
    });
    response.status(201).json({ data: { goal } });
  }),
);

/** Atiende solicitudes PATCH en /:id. */
goalRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = goalSchema
      .partial()
      .extend({ completed: z.boolean().optional() })
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const { completed, ...fields } = input;
    const goal = await updateRow(
      "PersonalGoal",
      {
        ...fields,
        targetAt:
          fields.targetAt === undefined
            ? undefined
            : fields.targetAt
              ? new Date(fields.targetAt)
              : null,
        completedAt: completed === undefined ? undefined : completed ? new Date() : null,
      },
      { id, userId: request.auth!.userId, deletedAt: null },
    );
    if (!goal) throw new AppError(404, "Goal not found", "GOAL_NOT_FOUND");
    response.json({ data: { goal } });
  }),
);

/** Atiende solicitudes DELETE en /:id. */
goalRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await query(
      `UPDATE "PersonalGoal" SET "deletedAt" = CURRENT_TIMESTAMP, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL RETURNING "id"`,
      [id, request.auth!.userId],
    );
    if (deleted.rowCount !== 1) throw new AppError(404, "Goal not found", "GOAL_NOT_FOUND");
    response.status(204).end();
  }),
);

/** Atiende solicitudes POST en /:id/progress. */
goalRouter.post(
  "/:id/progress",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = z
      .object({ value: z.number().finite().min(0), note: z.string().trim().max(2000).optional() })
      .parse(request.body);
    /** Implementa la operación local denominada progress. */
    const progress = await withTransaction(async (client) => {
      const { rowCount } = await client.query(
        `SELECT 1 FROM "PersonalGoal" WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL FOR UPDATE`,
        [id, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Goal not found", "GOAL_NOT_FOUND");
      const created = await client.query(
        `INSERT INTO "GoalProgress" ("id", "goalId", "userId", "value", "note") VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [randomUUID(), id, request.auth!.userId, input.value, input.note ?? null],
      );
      await client.query(
        `UPDATE "PersonalGoal" SET "currentValue" = $1, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $2`,
        [input.value, id],
      );
      return created.rows[0];
    });
    response.status(201).json({ data: { progress } });
  }),
);
