import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { insertRow, query as dbQuery, updateRow } from "../../shared/db.js";

export const calendarRouter = Router();
calendarRouter.use(authenticate);

const eventSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(4000).optional().nullable(),
    category: z.enum(["SERVICE", "FAMILY", "WORK", "PERSONAL", "GOAL", "MEETING", "REMINDER"]),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime().optional().nullable(),
    repeatRule: z.string().trim().max(120).optional().nullable(),
    reminderAt: z.string().datetime().optional().nullable(),
    meetingId: z.string().min(1).optional().nullable(),
    taskId: z.string().min(1).optional().nullable(),
  })
  .strict();

/** Atiende solicitudes GET en /events. */
calendarRouter.get(
  "/events",
  asyncHandler(async (request, response) => {
    const query = z
      .object({
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
        category: z.string().optional(),
      })
      .parse(request.query);
    const values: unknown[] = [request.auth!.userId];
    const conditions = [`"userId" = $1`, `"deletedAt" IS NULL`];
    if (query.from) {
      values.push(new Date(query.from));
      conditions.push(`"startsAt" >= $${values.length}`);
    }
    if (query.to) {
      values.push(new Date(query.to));
      conditions.push(`"startsAt" <= $${values.length}`);
    }
    if (query.category) {
      values.push(query.category);
      conditions.push(`"category" = $${values.length}`);
    }
    const { rows: events } = await dbQuery(
      `SELECT * FROM "CalendarEvent" WHERE ${conditions.join(" AND ")} ORDER BY "startsAt" ASC`,
      values,
    );
    response.json({ data: { events } });
  }),
);

/** Atiende solicitudes POST en /events. */
calendarRouter.post(
  "/events",
  asyncHandler(async (request, response) => {
    const input = eventSchema.parse(request.body);
    if (input.meetingId) {
      const { rowCount } = await dbQuery(
        `SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`,
        [input.meetingId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    if (input.taskId) {
      const { rowCount } = await dbQuery(`SELECT 1 FROM "Task" WHERE "id" = $1 AND "userId" = $2`, [
        input.taskId,
        request.auth!.userId,
      ]);
      if (!rowCount) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    }
    const event = await insertRow("CalendarEvent", {
      userId: request.auth!.userId,
      title: input.title,
      description: input.description,
      category: input.category,
      startsAt: new Date(input.startsAt),
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      repeatRule: input.repeatRule,
      reminderAt: input.reminderAt ? new Date(input.reminderAt) : null,
      meetingId: input.meetingId,
      taskId: input.taskId,
    });
    response.status(201).json({ data: { event } });
  }),
);

/** Atiende solicitudes PATCH en /events/:id. */
calendarRouter.patch(
  "/events/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = eventSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const event = await updateRow(
      "CalendarEvent",
      {
        ...input,
        startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
        endsAt:
          input.endsAt === undefined ? undefined : input.endsAt ? new Date(input.endsAt) : null,
        reminderAt:
          input.reminderAt === undefined
            ? undefined
            : input.reminderAt
              ? new Date(input.reminderAt)
              : null,
      },
      { id, userId: request.auth!.userId, deletedAt: null },
      true,
      ["version"],
    );
    if (!event) throw new AppError(404, "Calendar event not found", "EVENT_NOT_FOUND");
    response.json({ data: { event } });
  }),
);

/** Atiende solicitudes DELETE en /events/:id. */
calendarRouter.delete(
  "/events/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await dbQuery(
      `UPDATE "CalendarEvent" SET "deletedAt" = CURRENT_TIMESTAMP, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL RETURNING "id"`,
      [id, request.auth!.userId],
    );
    if (deleted.rowCount !== 1)
      throw new AppError(404, "Calendar event not found", "EVENT_NOT_FOUND");
    response.status(204).end();
  }),
);
