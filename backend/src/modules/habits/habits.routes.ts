import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { insertRow, query, updateRow } from "../../shared/db.js";

export const habitRouter = Router();
habitRouter.use(authenticate);

const habitSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(4000).optional().nullable(),
    repeatRule: z.enum(["DAILY", "WEEKLY", "WEEKDAYS", "CUSTOM"]),
    targetCount: z.number().int().min(1).max(100).optional(),
  })
  .strict();

/** Atiende solicitudes GET en /. */
habitRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const { rows: habits } = await query(
      `SELECT h.*,
        COALESCE((SELECT jsonb_agg(to_jsonb(recent) ORDER BY recent."completedAt" DESC)
          FROM (SELECT * FROM "HabitLog" WHERE "habitId" = h."id" ORDER BY "completedAt" DESC LIMIT 100) recent), '[]'::jsonb) AS "logs"
       FROM "Habit" h WHERE h."userId" = $1 AND h."deletedAt" IS NULL ORDER BY h."createdAt" DESC`,
      [request.auth!.userId],
    );
    response.json({ data: { habits } });
  }),
);

/** Atiende solicitudes POST en /. */
habitRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = habitSchema.parse(request.body);
    const habit = await insertRow("Habit", {
      userId: request.auth!.userId,
      ...input,
      targetCount: input.targetCount ?? 1,
    });
    response.status(201).json({ data: { habit } });
  }),
);

/** Atiende solicitudes POST en /:id/log. */
habitRouter.post(
  "/:id/log",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = z.object({ note: z.string().trim().max(2000).optional() }).parse(request.body);
    const { rowCount } = await query(
      `SELECT 1 FROM "Habit" WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL`,
      [id, request.auth!.userId],
    );
    if (!rowCount) throw new AppError(404, "Habit not found", "HABIT_NOT_FOUND");
    const log = await insertRow("HabitLog", {
      habitId: id,
      userId: request.auth!.userId,
      note: input.note,
    });
    response.status(201).json({ data: { log } });
  }),
);

/** Atiende solicitudes PATCH en /:id. */
habitRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = habitSchema
      .partial()
      .extend({ active: z.boolean().optional() })
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const habit = await updateRow(
      "Habit",
      input,
      { id, userId: request.auth!.userId, deletedAt: null },
      true,
      ["version"],
    );
    if (!habit) throw new AppError(404, "Habit not found", "HABIT_NOT_FOUND");
    response.json({ data: { habit } });
  }),
);

/** Atiende solicitudes DELETE en /:id. */
habitRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await query(
      `UPDATE "Habit" SET "deletedAt" = CURRENT_TIMESTAMP, "active" = false, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL RETURNING "id"`,
      [id, request.auth!.userId],
    );
    if (deleted.rowCount !== 1) throw new AppError(404, "Habit not found", "HABIT_NOT_FOUND");
    response.status(204).end();
  }),
);
