import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { deleteRows, insertRow, query, updateRow } from "../../shared/db.js";
import { meetingSchema, updateMeetingSchema } from "./meeting.schemas.js";

export const meetingRouter = Router();
meetingRouter.use(authenticate);

/** Atiende solicitudes GET en /. */
meetingRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const { rows: meetings } = await query(
      `SELECT m.*,
        COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a."position" ASC) FROM "AgendaItem" a WHERE a."meetingId" = m."id"), '[]'::jsonb) AS "agendaItems",
        (SELECT to_jsonb(n) FROM "MeetingMinutes" n WHERE n."meetingId" = m."id") AS "minutes"
       FROM "Meeting" m WHERE m."userId" = $1 ORDER BY m."startsAt" DESC`,
      [request.auth!.userId],
    );
    response.json({ data: { meetings } });
  }),
);

/** Atiende solicitudes POST en /. */
meetingRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = meetingSchema.parse(request.body);
    const meeting = await insertRow("Meeting", {
      userId: request.auth!.userId,
      title: input.title,
      description: input.description,
      location: input.location,
      startsAt: new Date(input.startsAt),
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      durationMinutes: input.durationMinutes ?? 60,
      status: input.status ?? "SCHEDULED",
      participants: input.participants ?? [],
    });
    response
      .status(201)
      .json({ data: { meeting: { ...meeting, agendaItems: [], minutes: null } } });
  }),
);

/** Atiende solicitudes PATCH en /:id. */
meetingRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = updateMeetingSchema.parse(request.body);
    const updated = await updateRow(
      "Meeting",
      {
        ...input,
        startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
        endsAt:
          input.endsAt === undefined ? undefined : input.endsAt ? new Date(input.endsAt) : null,
        participants: input.participants ?? undefined,
      },
      { id, userId: request.auth!.userId },
    );
    if (!updated) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const {
      rows: [meeting],
    } = await query(
      `SELECT m.*,
        COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a."position" ASC) FROM "AgendaItem" a WHERE a."meetingId" = m."id"), '[]'::jsonb) AS "agendaItems",
        (SELECT to_jsonb(n) FROM "MeetingMinutes" n WHERE n."meetingId" = m."id") AS "minutes"
       FROM "Meeting" m WHERE m."id" = $1 AND m."userId" = $2`,
      [id, request.auth!.userId],
    );
    response.json({ data: { meeting } });
  }),
);

/** Atiende solicitudes DELETE en /:id. */
meetingRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await deleteRows("Meeting", { id, userId: request.auth!.userId });
    if (deleted !== 1) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    response.status(204).end();
  }),
);
