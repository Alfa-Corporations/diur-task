import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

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
    const events = await prisma.calendarEvent.findMany({
      where: {
        userId: request.auth!.userId,
        deletedAt: null,
        ...(query.from || query.to
          ? {
              startsAt: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lte: new Date(query.to) } : {}),
              },
            }
          : {}),
        ...(query.category ? { category: query.category } : {}),
      },
      orderBy: { startsAt: "asc" },
    });
    response.json({ data: { events } });
  }),
);

calendarRouter.post(
  "/events",
  asyncHandler(async (request, response) => {
    const input = eventSchema.parse(request.body);
    if (input.meetingId) {
      const meeting = await prisma.meeting.findFirst({
        where: { id: input.meetingId, userId: request.auth!.userId },
      });
      if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    if (input.taskId) {
      const task = await prisma.task.findFirst({
        where: { id: input.taskId, userId: request.auth!.userId },
      });
      if (!task) throw new AppError(404, "Task not found", "TASK_NOT_FOUND");
    }
    const event = await prisma.calendarEvent.create({
      data: {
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
      },
    });
    response.status(201).json({ data: { event } });
  }),
);

calendarRouter.patch(
  "/events/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = eventSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.calendarEvent.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: {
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
    });
    if (updated.count !== 1) throw new AppError(404, "Calendar event not found", "EVENT_NOT_FOUND");
    const event = await prisma.calendarEvent.findFirst({
      where: { id, userId: request.auth!.userId, deletedAt: null },
    });
    response.json({ data: { event } });
  }),
);

calendarRouter.delete(
  "/events/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.calendarEvent.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    if (deleted.count !== 1) throw new AppError(404, "Calendar event not found", "EVENT_NOT_FOUND");
    response.status(204).end();
  }),
);
