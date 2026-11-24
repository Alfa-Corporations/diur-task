import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

export const communicationsRouter = Router();
communicationsRouter.use(authenticate);

const templateSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    category: z.enum(["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"]),
    content: z.string().trim().min(1).max(12000),
  })
  .strict();

communicationsRouter.get(
  "/templates",
  asyncHandler(async (request, response) => {
    const templates = await prisma.messageTemplate.findMany({
      where: { userId: request.auth!.userId },
      orderBy: { updatedAt: "desc" },
    });
    response.json({ data: { templates } });
  }),
);

communicationsRouter.post(
  "/templates",
  asyncHandler(async (request, response) => {
    const input = templateSchema.parse(request.body);
    const template = await prisma.messageTemplate.create({
      data: { userId: request.auth!.userId, ...input },
    });
    response.status(201).json({ data: { template } });
  }),
);

communicationsRouter.patch(
  "/templates/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = templateSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.messageTemplate.updateMany({
      where: { id, userId: request.auth!.userId },
      data: input,
    });
    if (updated.count !== 1) throw new AppError(404, "Template not found", "TEMPLATE_NOT_FOUND");
    const template = await prisma.messageTemplate.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { template } });
  }),
);

communicationsRouter.delete(
  "/templates/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.messageTemplate.deleteMany({
      where: { id, userId: request.auth!.userId },
    });
    if (deleted.count !== 1) throw new AppError(404, "Template not found", "TEMPLATE_NOT_FOUND");
    response.status(204).end();
  }),
);

const messageSchema = z
  .object({
    templateId: z.string().min(1).optional().nullable(),
    subject: z.string().trim().max(240).optional().nullable(),
    content: z.string().trim().min(1).max(12000),
    recipient: z.string().trim().max(240).optional().nullable(),
    category: z.enum(["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"]),
    status: z.enum(["DRAFT", "READY", "COMPLETED"]).optional(),
    sourceType: z.enum(["MEETING", "TASK", "ACTIVITY", "MANUAL"]).optional().nullable(),
    sourceId: z.string().min(1).optional().nullable(),
  })
  .strict();

communicationsRouter.get(
  "/messages",
  asyncHandler(async (request, response) => {
    const messages = await prisma.personalMessage.findMany({
      where: { userId: request.auth!.userId },
      orderBy: { updatedAt: "desc" },
    });
    response.json({ data: { messages } });
  }),
);

communicationsRouter.post(
  "/messages",
  asyncHandler(async (request, response) => {
    const input = messageSchema.parse(request.body);
    if (input.templateId) {
      const template = await prisma.messageTemplate.findFirst({
        where: { id: input.templateId, userId: request.auth!.userId },
      });
      if (!template) throw new AppError(404, "Template not found", "TEMPLATE_NOT_FOUND");
    }
    const message = await prisma.personalMessage.create({
      data: { userId: request.auth!.userId, ...input, status: input.status ?? "DRAFT" },
    });
    response.status(201).json({ data: { message } });
  }),
);

communicationsRouter.patch(
  "/messages/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = messageSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.personalMessage.updateMany({
      where: { id, userId: request.auth!.userId },
      data: {
        ...input,
        sentAt: input.status === "COMPLETED" ? new Date() : undefined,
      },
    });
    if (updated.count !== 1) throw new AppError(404, "Message not found", "MESSAGE_NOT_FOUND");
    const message = await prisma.personalMessage.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { message } });
  }),
);

communicationsRouter.delete(
  "/messages/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.personalMessage.deleteMany({
      where: { id, userId: request.auth!.userId },
    });
    if (deleted.count !== 1) throw new AppError(404, "Message not found", "MESSAGE_NOT_FOUND");
    response.status(204).end();
  }),
);
