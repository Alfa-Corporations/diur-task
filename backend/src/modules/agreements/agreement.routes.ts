import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

export const agreementRouter = Router();
agreementRouter.use(authenticate);

const agreementSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(4000).optional().nullable(),
    responsible: z.string().trim().max(100).optional().nullable(),
    observations: z.string().trim().max(4000).optional().nullable(),
    dueAt: z.string().datetime().optional().nullable(),
    meetingId: z.string().min(1).optional().nullable(),
  })
  .strict();

agreementRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const agreements = await prisma.agreement.findMany({
      where: { userId: request.auth!.userId },
      include: {
        meeting: { select: { id: true, title: true } },
        tasks: { select: { id: true, title: true } },
      },
      orderBy: [{ completedAt: "asc" }, { dueAt: "asc" }],
    });
    response.json({ data: { agreements } });
  }),
);

agreementRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = agreementSchema.parse(request.body);
    if (input.meetingId) {
      const meeting = await prisma.meeting.findFirst({
        where: { id: input.meetingId, userId: request.auth!.userId },
        select: { id: true },
      });
      if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    const agreement = await prisma.agreement.create({
      data: {
        userId: request.auth!.userId,
        title: input.title,
        description: input.description,
        responsible: input.responsible,
        observations: input.observations,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        meetingId: input.meetingId,
      },
    });
    response.status(201).json({ data: { agreement } });
  }),
);

agreementRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = agreementSchema
      .partial()
      .extend({ completed: z.boolean().optional() })
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    if (input.meetingId) {
      const meeting = await prisma.meeting.findFirst({
        where: { id: input.meetingId, userId: request.auth!.userId },
        select: { id: true },
      });
      if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    const { completed, ...fields } = input;
    const updated = await prisma.agreement.updateMany({
      where: { id, userId: request.auth!.userId },
      data: {
        ...fields,
        dueAt:
          fields.dueAt === undefined ? undefined : fields.dueAt ? new Date(fields.dueAt) : null,
        completedAt: completed === undefined ? undefined : completed ? new Date() : null,
      },
    });
    if (updated.count !== 1) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    const agreement = await prisma.agreement.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { agreement } });
  }),
);

agreementRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.agreement.deleteMany({
      where: { id, userId: request.auth!.userId },
    });
    if (deleted.count !== 1) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    response.status(204).end();
  }),
);
