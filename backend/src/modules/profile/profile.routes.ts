import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

export const profileRouter = Router();
profileRouter.use(authenticate);

profileRouter.patch(
  "/",
  asyncHandler(async (request, response) => {
    const { displayName } = z
      .object({ displayName: z.string().trim().min(1).max(80).nullable() })
      .strict()
      .parse(request.body);
    const user = await prisma.user.update({
      where: { id: request.auth!.userId },
      data: { displayName },
      select: { id: true, email: true, displayName: true, createdAt: true },
    });
    response.json({ data: { user } });
  }),
);

profileRouter.get(
  "/preferences",
  asyncHandler(async (request, response) => {
    const preferences = await prisma.userPreferences.upsert({
      where: { userId: request.auth!.userId },
      create: { userId: request.auth!.userId },
      update: {},
    });
    response.json({ data: { preferences } });
  }),
);

profileRouter.patch(
  "/preferences",
  asyncHandler(async (request, response) => {
    const input = z
      .object({
        timezone: z.string().trim().min(1).max(80).optional(),
        weekStartsOn: z.number().int().min(0).max(6).optional(),
        notificationsEnabled: z.boolean().optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const preferences = await prisma.userPreferences.upsert({
      where: { userId: request.auth!.userId },
      create: { ...input, userId: request.auth!.userId },
      update: input,
    });
    response.json({ data: { preferences } });
  }),
);

profileRouter.get(
  "/sessions",
  asyncHandler(async (request, response) => {
    const sessions = await prisma.session.findMany({
      where: { userId: request.auth!.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: "desc" },
    });
    response.json({
      data: {
        sessions: sessions.map((session) => ({
          ...session,
          current: session.id === request.auth!.sessionId,
        })),
      },
    });
  }),
);

profileRouter.delete(
  "/sessions/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const revoked = await prisma.session.updateMany({
      where: { id, userId: request.auth!.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) throw new AppError(404, "Session not found", "SESSION_NOT_FOUND");
    response.status(204).end();
  }),
);
