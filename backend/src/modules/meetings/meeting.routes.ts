import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";
import { meetingSchema, updateMeetingSchema } from "./meeting.schemas.js";

export const meetingRouter = Router();
meetingRouter.use(authenticate);

meetingRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const meetings = await prisma.meeting.findMany({
      where: { userId: request.auth!.userId },
      include: { agendaItems: { orderBy: { position: "asc" } }, minutes: true },
      orderBy: { startsAt: "desc" },
    });
    response.json({ data: { meetings } });
  }),
);

meetingRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = meetingSchema.parse(request.body);
    const meeting = await prisma.meeting.create({
      data: {
        userId: request.auth!.userId,
        title: input.title,
        description: input.description,
        location: input.location,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        durationMinutes: input.durationMinutes ?? 60,
        status: input.status ?? "SCHEDULED",
        participants: input.participants ?? [],
      },
      include: { agendaItems: true, minutes: true },
    });
    response.status(201).json({ data: { meeting } });
  }),
);

meetingRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = updateMeetingSchema.parse(request.body);
    const updated = await prisma.meeting.updateMany({
      where: { id, userId: request.auth!.userId },
      data: {
        ...input,
        startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
        endsAt:
          input.endsAt === undefined ? undefined : input.endsAt ? new Date(input.endsAt) : null,
        participants: input.participants ?? undefined,
      },
    });
    if (updated.count !== 1) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const meeting = await prisma.meeting.findFirst({
      where: { id, userId: request.auth!.userId },
      include: { agendaItems: { orderBy: { position: "asc" } }, minutes: true },
    });
    response.json({ data: { meeting } });
  }),
);

meetingRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.meeting.deleteMany({
      where: { id, userId: request.auth!.userId },
    });
    if (deleted.count !== 1) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    response.status(204).end();
  }),
);
