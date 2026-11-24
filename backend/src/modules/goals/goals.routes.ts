import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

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

goalRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const goals = await prisma.personalGoal.findMany({
      where: { userId: request.auth!.userId, deletedAt: null },
      include: {
        steps: { orderBy: { position: "asc" } },
        progress: { orderBy: { recordedAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    response.json({ data: { goals } });
  }),
);

goalRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = goalSchema.parse(request.body);
    const goal = await prisma.personalGoal.create({
      data: {
        userId: request.auth!.userId,
        title: input.title,
        description: input.description,
        category: input.category ?? "PERSONAL",
        targetValue: input.targetValue,
        currentValue: input.currentValue ?? 0,
        targetAt: input.targetAt ? new Date(input.targetAt) : null,
      },
    });
    response.status(201).json({ data: { goal } });
  }),
);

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
    const updated = await prisma.personalGoal.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: {
        ...fields,
        targetAt:
          fields.targetAt === undefined
            ? undefined
            : fields.targetAt
              ? new Date(fields.targetAt)
              : null,
        completedAt: completed === undefined ? undefined : completed ? new Date() : null,
      },
    });
    if (updated.count !== 1) throw new AppError(404, "Goal not found", "GOAL_NOT_FOUND");
    const goal = await prisma.personalGoal.findFirst({
      where: { id, userId: request.auth!.userId, deletedAt: null },
    });
    response.json({ data: { goal } });
  }),
);

goalRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.personalGoal.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    if (deleted.count !== 1) throw new AppError(404, "Goal not found", "GOAL_NOT_FOUND");
    response.status(204).end();
  }),
);

goalRouter.post(
  "/:id/progress",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = z
      .object({ value: z.number().finite().min(0), note: z.string().trim().max(2000).optional() })
      .parse(request.body);
    const goal = await prisma.personalGoal.findFirst({
      where: { id, userId: request.auth!.userId, deletedAt: null },
    });
    if (!goal) throw new AppError(404, "Goal not found", "GOAL_NOT_FOUND");
    const progress = await prisma.goalProgress.create({
      data: { goalId: id, userId: request.auth!.userId, value: input.value, note: input.note },
    });
    await prisma.personalGoal.update({
      where: { id },
      data: { currentValue: input.value, version: { increment: 1 } },
    });
    response.status(201).json({ data: { progress } });
  }),
);
