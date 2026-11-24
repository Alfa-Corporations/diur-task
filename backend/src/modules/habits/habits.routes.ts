import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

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

habitRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const habits = await prisma.habit.findMany({
      where: { userId: request.auth!.userId, deletedAt: null },
      include: { logs: { orderBy: { completedAt: "desc" }, take: 100 } },
      orderBy: { createdAt: "desc" },
    });
    response.json({ data: { habits } });
  }),
);

habitRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = habitSchema.parse(request.body);
    const habit = await prisma.habit.create({
      data: { userId: request.auth!.userId, ...input, targetCount: input.targetCount ?? 1 },
    });
    response.status(201).json({ data: { habit } });
  }),
);

habitRouter.post(
  "/:id/log",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = z.object({ note: z.string().trim().max(2000).optional() }).parse(request.body);
    const habit = await prisma.habit.findFirst({
      where: { id, userId: request.auth!.userId, deletedAt: null },
    });
    if (!habit) throw new AppError(404, "Habit not found", "HABIT_NOT_FOUND");
    const log = await prisma.habitLog.create({
      data: { habitId: id, userId: request.auth!.userId, note: input.note },
    });
    response.status(201).json({ data: { log } });
  }),
);

habitRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = habitSchema
      .partial()
      .extend({ active: z.boolean().optional() })
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.habit.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { ...input, version: { increment: 1 } },
    });
    if (updated.count !== 1) throw new AppError(404, "Habit not found", "HABIT_NOT_FOUND");
    const habit = await prisma.habit.findFirst({ where: { id, userId: request.auth!.userId } });
    response.json({ data: { habit } });
  }),
);

habitRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.habit.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { deletedAt: new Date(), active: false, version: { increment: 1 } },
    });
    if (deleted.count !== 1) throw new AppError(404, "Habit not found", "HABIT_NOT_FOUND");
    response.status(204).end();
  }),
);
