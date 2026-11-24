import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

export const activityRouter = Router();
activityRouter.use(authenticate);

const activitySchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(4000).optional().nullable(),
    kind: z.enum(["SERVICE", "FELLOWSHIP", "MEETING_PREP", "ASSIGNMENT", "ADMINISTRATIVE"]),
    location: z.string().trim().max(240).optional().nullable(),
    responsible: z.string().trim().max(100).optional().nullable(),
    materials: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime().optional().nullable(),
    status: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  })
  .strict();

activityRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const activities = await prisma.serviceActivity.findMany({
      where: { userId: request.auth!.userId },
      orderBy: { startsAt: "asc" },
    });
    response.json({ data: { activities } });
  }),
);

activityRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = activitySchema.parse(request.body);
    const activity = await prisma.serviceActivity.create({
      data: {
        userId: request.auth!.userId,
        title: input.title,
        description: input.description,
        kind: input.kind,
        location: input.location,
        responsible: input.responsible,
        materials: input.materials ?? [],
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        status: input.status ?? "PLANNED",
      },
    });
    response.status(201).json({ data: { activity } });
  }),
);

activityRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = activitySchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.serviceActivity.updateMany({
      where: { id, userId: request.auth!.userId },
      data: {
        ...input,
        startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
        endsAt:
          input.endsAt === undefined ? undefined : input.endsAt ? new Date(input.endsAt) : null,
      },
    });
    if (updated.count !== 1) throw new AppError(404, "Activity not found", "ACTIVITY_NOT_FOUND");
    const activity = await prisma.serviceActivity.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { activity } });
  }),
);

activityRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.serviceActivity.deleteMany({
      where: { id, userId: request.auth!.userId },
    });
    if (deleted.count !== 1) throw new AppError(404, "Activity not found", "ACTIVITY_NOT_FOUND");
    response.status(204).end();
  }),
);
