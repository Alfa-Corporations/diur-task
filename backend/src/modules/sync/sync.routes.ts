import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

export const syncRouter = Router();
syncRouter.use(authenticate);

syncRouter.post(
  "/operations",
  asyncHandler(async (request, response) => {
    const input = z
      .object({
        operationId: z.string().min(1).max(128),
        entityType: z.enum([
          "task",
          "meeting",
          "agreement",
          "activity",
          "calendar-event",
          "goal",
          "habit",
          "diary-entry",
          "scripture-study",
          "library-item",
        ]),
        entityId: z.string().min(1).max(128),
        action: z.enum(["create", "update", "delete"]),
        payload: z.record(z.string(), z.unknown()),
        baseVersion: z.number().int().positive().optional(),
      })
      .strict()
      .parse(request.body);
    const userId = request.auth!.userId;

    const existing = await prisma.idempotencyRecord.findUnique({
      where: { userId_operationKey: { userId, operationKey: input.operationId } },
    });
    if (existing) {
      response.json({ data: existing.responseJson });
      return;
    }

    await prisma.syncOperation.create({
      data: {
        userId,
        operationId: input.operationId,
        entityType: input.entityType,
        entityId: input.entityId,
        action: input.action,
        payload: input.payload as object,
        baseVersion: input.baseVersion,
      },
    });

    const result = { operationId: input.operationId, applied: true };
    await prisma.idempotencyRecord.create({
      data: {
        userId,
        operationKey: input.operationId,
        responseJson: result,
      },
    });
    response.status(202).json({ data: result });
  }),
);

syncRouter.get(
  "/conflicts",
  asyncHandler(async (request, response) => {
    const conflicts = await prisma.syncOperation.findMany({
      where: { userId: request.auth!.userId, status: "CONFLICT" },
      orderBy: { createdAt: "desc" },
    });
    response.json({ data: { conflicts } });
  }),
);

syncRouter.post(
  "/conflicts/:operationId/resolution",
  asyncHandler(async (request, response) => {
    const params = z.object({ operationId: z.string().min(1) }).parse(request.params);
    const input = z
      .object({ resolution: z.enum(["LOCAL", "SERVER"]) })
      .strict()
      .parse(request.body);
    const operation = await prisma.syncOperation.findFirst({
      where: {
        operationId: params.operationId,
        userId: request.auth!.userId,
        status: "CONFLICT",
      },
    });
    if (!operation) throw new AppError(404, "Conflict not found", "CONFLICT_NOT_FOUND");
    await prisma.syncOperation.update({
      where: { id: operation.id },
      data: {
        status: "RESOLVED",
        conflictJson: {
          resolution: input.resolution,
          resolvedAt: new Date().toISOString(),
        },
        appliedAt: new Date(),
      },
    });
    response.status(204).end();
  }),
);
