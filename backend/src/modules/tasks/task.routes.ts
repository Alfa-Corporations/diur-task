import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { deleteRows, insertRow, query, updateRow } from "../../shared/db.js";
import { createTaskSchema, updateTaskSchema } from "./task.schemas.js";

export const taskRouter = Router();
taskRouter.use(authenticate);

/** Atiende solicitudes GET en /. */
taskRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const { rows: tasks } = await query(
      `SELECT * FROM "Task" WHERE "userId" = $1 ORDER BY "createdAt" DESC`,
      [request.auth!.userId],
    );
    response.json({ data: { tasks } });
  }),
);

/** Atiende solicitudes POST en /. */
taskRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = createTaskSchema.parse(request.body);
    if (input.meetingId) {
      const { rowCount } = await query(
        `SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`,
        [input.meetingId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    if (input.agreementId) {
      const { rowCount } = await query(
        `SELECT 1 FROM "Agreement" WHERE "id" = $1 AND "userId" = $2`,
        [input.agreementId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    }
    const task = await insertRow("Task", {
      ...input,
      dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
      reminderAt:
        input.reminderAt === null
          ? null
          : input.reminderAt
            ? new Date(input.reminderAt)
            : undefined,
      meetingId: input.meetingId ?? undefined,
      agreementId: input.agreementId ?? undefined,
      userId: request.auth!.userId,
    });
    response.status(201).json({ data: { task } });
  }),
);

/** Atiende solicitudes PATCH en /:id. */
taskRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = updateTaskSchema.parse(request.body);
    if (input.meetingId) {
      const { rowCount } = await query(
        `SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`,
        [input.meetingId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    if (input.agreementId) {
      const { rowCount } = await query(
        `SELECT 1 FROM "Agreement" WHERE "id" = $1 AND "userId" = $2`,
        [input.agreementId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    }
    const { completed, ...fields } = input;
    const task = await updateRow(
      "Task",
      {
        ...fields,
        dueAt: fields.dueAt === undefined ? undefined : new Date(fields.dueAt),
        completedAt: completed === undefined ? undefined : completed ? new Date() : null,
      },
      { id, userId: request.auth!.userId },
    );
    if (!task) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    response.json({ data: { task } });
  }),
);

/** Atiende solicitudes DELETE en /:id. */
taskRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await deleteRows("Task", { id, userId: request.auth!.userId });
    if (deleted !== 1) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    response.status(204).end();
  }),
);

/** Atiende solicitudes GET en /:id/subtasks. */
taskRouter.get(
  "/:id/subtasks",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const { rowCount } = await query(`SELECT 1 FROM "Task" WHERE "id" = $1 AND "userId" = $2`, [
      id,
      request.auth!.userId,
    ]);
    if (!rowCount) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    const { rows: subtasks } = await query(
      `SELECT * FROM "Subtask" WHERE "taskId" = $1 AND "userId" = $2 ORDER BY "createdAt" ASC`,
      [id, request.auth!.userId],
    );
    response.json({ data: { subtasks } });
  }),
);

/** Atiende solicitudes POST en /:id/subtasks. */
taskRouter.post(
  "/:id/subtasks",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = z
      .object({ title: z.string().trim().min(1).max(160) })
      .strict()
      .parse(request.body);
    const { rowCount } = await query(`SELECT 1 FROM "Task" WHERE "id" = $1 AND "userId" = $2`, [
      id,
      request.auth!.userId,
    ]);
    if (!rowCount) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    const subtask = await insertRow("Subtask", {
      taskId: id,
      userId: request.auth!.userId,
      title: input.title,
    });
    response.status(201).json({ data: { subtask } });
  }),
);

/** Atiende solicitudes PATCH en /:id/subtasks/:subtaskId. */
taskRouter.patch(
  "/:id/subtasks/:subtaskId",
  asyncHandler(async (request, response) => {
    const { id, subtaskId } = z
      .object({ id: z.string().min(1), subtaskId: z.string().min(1) })
      .parse(request.params);
    const input = z
      .object({
        title: z.string().trim().min(1).max(160).optional(),
        completed: z.boolean().optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const subtask = await updateRow(
      "Subtask",
      {
        title: input.title,
        completedAt:
          input.completed === undefined ? undefined : input.completed ? new Date() : null,
      },
      { id: subtaskId, taskId: id, userId: request.auth!.userId },
      false,
    );
    if (!subtask) throw new AppError(404, "Subtask not found", "SUBTASK_NOT_FOUND");
    response.json({ data: { subtask } });
  }),
);

/** Atiende solicitudes DELETE en /:id/subtasks/:subtaskId. */
taskRouter.delete(
  "/:id/subtasks/:subtaskId",
  asyncHandler(async (request, response) => {
    const { id, subtaskId } = z
      .object({ id: z.string().min(1), subtaskId: z.string().min(1) })
      .parse(request.params);
    const deleted = await deleteRows("Subtask", {
      id: subtaskId,
      taskId: id,
      userId: request.auth!.userId,
    });
    if (deleted !== 1) throw new AppError(404, "Subtask not found", "SUBTASK_NOT_FOUND");
    response.status(204).end();
  }),
);
