import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { prisma } from "../../shared/prisma.js";

export const notificationRouter = Router();
notificationRouter.use(authenticate);

notificationRouter.get(
  "/preferences",
  asyncHandler(async (request, response) => {
    const preferences = await prisma.notificationPreference.upsert({
      where: { userId: request.auth!.userId },
      create: { userId: request.auth!.userId },
      update: {},
    });
    response.json({ data: { preferences } });
  }),
);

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
    const preferences = await prisma.notificationPreference.upsert({
      where: { userId: request.auth!.userId },
      create: { userId: request.auth!.userId, ...input },
      update: input,
    });
    response.json({ data: { preferences } });
  }),
);
