import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";
import { createTaskSchema, updateTaskSchema } from "./task.schemas.js";

export const taskRouter = Router();
taskRouter.use(authenticate);

taskRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const tasks = await prisma.task.findMany({
      where: { userId: request.auth!.userId },
      orderBy: { createdAt: "desc" },
    });
    response.json({ data: { tasks } });
  }),
);

taskRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = createTaskSchema.parse(request.body);
    if (input.meetingId) {
      const meeting = await prisma.meeting.findFirst({
        where: { id: input.meetingId, userId: request.auth!.userId },
        select: { id: true },
      });
      if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    if (input.agreementId) {
      const agreement = await prisma.agreement.findFirst({
        where: { id: input.agreementId, userId: request.auth!.userId },
        select: { id: true },
      });
      if (!agreement) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    }
    const task = await prisma.task.create({
      data: {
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
      },
    });
    response.status(201).json({ data: { task } });
  }),
);

taskRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = updateTaskSchema.parse(request.body);
    if (input.meetingId) {
      const meeting = await prisma.meeting.findFirst({
        where: { id: input.meetingId, userId: request.auth!.userId },
        select: { id: true },
      });
      if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    if (input.agreementId) {
      const agreement = await prisma.agreement.findFirst({
        where: { id: input.agreementId, userId: request.auth!.userId },
        select: { id: true },
      });
      if (!agreement) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    }
    const { completed, ...fields } = input;
    const updated = await prisma.task.updateMany({
      where: { id, userId: request.auth!.userId },
      data: {
        ...fields,
        dueAt: fields.dueAt === undefined ? undefined : new Date(fields.dueAt),
        completedAt: completed === undefined ? undefined : completed ? new Date() : null,
      },
    });
    if (updated.count !== 1) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    const task = await prisma.task.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { task } });
  }),
);

taskRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.task.deleteMany({
      where: { id, userId: request.auth!.userId },
    });
    if (deleted.count !== 1) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    response.status(204).end();
  }),
);

taskRouter.get(
  "/:id/subtasks",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const task = await prisma.task.findFirst({
      where: { id, userId: request.auth!.userId },
      select: { id: true },
    });
    if (!task) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    const subtasks = await prisma.subtask.findMany({
      where: { taskId: id, userId: request.auth!.userId },
      orderBy: { createdAt: "asc" },
    });
    response.json({ data: { subtasks } });
  }),
);

taskRouter.post(
  "/:id/subtasks",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = z
      .object({ title: z.string().trim().min(1).max(160) })
      .strict()
      .parse(request.body);
    const task = await prisma.task.findFirst({
      where: { id, userId: request.auth!.userId },
      select: { id: true },
    });
    if (!task) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    const subtask = await prisma.subtask.create({
      data: { taskId: id, userId: request.auth!.userId, title: input.title },
    });
    response.status(201).json({ data: { subtask } });
  }),
);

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
    const updated = await prisma.subtask.updateMany({
      where: { id: subtaskId, taskId: id, userId: request.auth!.userId },
      data: {
        title: input.title,
        completedAt:
          input.completed === undefined ? undefined : input.completed ? new Date() : null,
      },
    });
    if (updated.count !== 1) throw new AppError(404, "Subtask not found", "SUBTASK_NOT_FOUND");
    const subtask = await prisma.subtask.findFirst({
      where: { id: subtaskId, taskId: id, userId: request.auth!.userId },
    });
    response.json({ data: { subtask } });
  }),
);

taskRouter.delete(
  "/:id/subtasks/:subtaskId",
  asyncHandler(async (request, response) => {
    const { id, subtaskId } = z
      .object({ id: z.string().min(1), subtaskId: z.string().min(1) })
      .parse(request.params);
    const deleted = await prisma.subtask.deleteMany({
      where: { id: subtaskId, taskId: id, userId: request.auth!.userId },
    });
    if (deleted.count !== 1) throw new AppError(404, "Subtask not found", "SUBTASK_NOT_FOUND");
    response.status(204).end();
  }),
);
