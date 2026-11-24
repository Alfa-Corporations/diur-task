import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

export const agendaRouter = Router();
agendaRouter.use(authenticate);

const agendaSchema = z
  .object({
    title: z.string().trim().min(1).max(240),
    notes: z.string().trim().max(4000).optional().nullable(),
    conclusion: z.string().trim().max(4000).optional().nullable(),
    responsible: z.string().trim().max(100).optional().nullable(),
    position: z.number().int().min(0).optional(),
  })
  .strict();

agendaRouter.get(
  "/:meetingId/items",
  asyncHandler(async (request, response) => {
    const { meetingId } = z.object({ meetingId: z.string().min(1) }).parse(request.params);
    const meeting = await prisma.meeting.findFirst({
      where: { id: meetingId, userId: request.auth!.userId },
    });
    if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const items = await prisma.agendaItem.findMany({
      where: { meetingId, userId: request.auth!.userId },
      orderBy: { position: "asc" },
    });
    response.json({ data: { items } });
  }),
);

agendaRouter.post(
  "/:meetingId/items",
  asyncHandler(async (request, response) => {
    const { meetingId } = z.object({ meetingId: z.string().min(1) }).parse(request.params);
    const input = agendaSchema.parse(request.body);
    const meeting = await prisma.meeting.findFirst({
      where: { id: meetingId, userId: request.auth!.userId },
    });
    if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const item = await prisma.agendaItem.create({
      data: { ...input, meetingId, userId: request.auth!.userId },
    });
    response.status(201).json({ data: { item } });
  }),
);

agendaRouter.patch(
  "/:meetingId/items/:itemId",
  asyncHandler(async (request, response) => {
    const { meetingId, itemId } = z
      .object({ meetingId: z.string().min(1), itemId: z.string().min(1) })
      .parse(request.params);
    const input = agendaSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.agendaItem.updateMany({
      where: { id: itemId, meetingId, userId: request.auth!.userId },
      data: input,
    });
    if (updated.count !== 1)
      throw new AppError(404, "Agenda item not found", "AGENDA_ITEM_NOT_FOUND");
    const item = await prisma.agendaItem.findFirst({
      where: { id: itemId, meetingId, userId: request.auth!.userId },
    });
    response.json({ data: { item } });
  }),
);

agendaRouter.delete(
  "/:meetingId/items/:itemId",
  asyncHandler(async (request, response) => {
    const { meetingId, itemId } = z
      .object({ meetingId: z.string().min(1), itemId: z.string().min(1) })
      .parse(request.params);
    const deleted = await prisma.agendaItem.deleteMany({
      where: { id: itemId, meetingId, userId: request.auth!.userId },
    });
    if (deleted.count !== 1)
      throw new AppError(404, "Agenda item not found", "AGENDA_ITEM_NOT_FOUND");
    response.status(204).end();
  }),
);

agendaRouter.put(
  "/:meetingId/minutes",
  asyncHandler(async (request, response) => {
    const { meetingId } = z.object({ meetingId: z.string().min(1) }).parse(request.params);
    const input = z
      .object({
        title: z.string().trim().max(160).optional().nullable(),
        content: z.string().trim().min(1).max(12000),
      })
      .strict()
      .parse(request.body);
    const meeting = await prisma.meeting.findFirst({
      where: { id: meetingId, userId: request.auth!.userId },
    });
    if (!meeting) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const minutes = await prisma.meetingMinutes.upsert({
      where: { meetingId },
      create: { ...input, meetingId, userId: request.auth!.userId },
      update: input,
    });
    response.json({ data: { minutes } });
  }),
);
