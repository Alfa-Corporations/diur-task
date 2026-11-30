import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { deleteRows, insertRow, query, updateRow } from "../../shared/db.js";
import { randomUUID } from "node:crypto";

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

/** Atiende solicitudes GET en /:meetingId/items. */
agendaRouter.get(
  "/:meetingId/items",
  asyncHandler(async (request, response) => {
    const { meetingId } = z.object({ meetingId: z.string().min(1) }).parse(request.params);
    const { rowCount } = await query(`SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`, [
      meetingId,
      request.auth!.userId,
    ]);
    if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const { rows: items } = await query(
      `SELECT * FROM "AgendaItem" WHERE "meetingId" = $1 AND "userId" = $2 ORDER BY "position" ASC`,
      [meetingId, request.auth!.userId],
    );
    response.json({ data: { items } });
  }),
);

/** Atiende solicitudes POST en /:meetingId/items. */
agendaRouter.post(
  "/:meetingId/items",
  asyncHandler(async (request, response) => {
    const { meetingId } = z.object({ meetingId: z.string().min(1) }).parse(request.params);
    const input = agendaSchema.parse(request.body);
    const { rowCount } = await query(`SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`, [
      meetingId,
      request.auth!.userId,
    ]);
    if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const item = await insertRow("AgendaItem", {
      ...input,
      meetingId,
      userId: request.auth!.userId,
    });
    response.status(201).json({ data: { item } });
  }),
);

/** Atiende solicitudes PATCH en /:meetingId/items/:itemId. */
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
    const item = await updateRow("AgendaItem", input, {
      id: itemId,
      meetingId,
      userId: request.auth!.userId,
    });
    if (!item) throw new AppError(404, "Agenda item not found", "AGENDA_ITEM_NOT_FOUND");
    response.json({ data: { item } });
  }),
);

/** Atiende solicitudes DELETE en /:meetingId/items/:itemId. */
agendaRouter.delete(
  "/:meetingId/items/:itemId",
  asyncHandler(async (request, response) => {
    const { meetingId, itemId } = z
      .object({ meetingId: z.string().min(1), itemId: z.string().min(1) })
      .parse(request.params);
    const deleted = await deleteRows("AgendaItem", {
      id: itemId,
      meetingId,
      userId: request.auth!.userId,
    });
    if (deleted !== 1) throw new AppError(404, "Agenda item not found", "AGENDA_ITEM_NOT_FOUND");
    response.status(204).end();
  }),
);

/** Atiende solicitudes PUT en /:meetingId/minutes. */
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
    const { rowCount } = await query(`SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`, [
      meetingId,
      request.auth!.userId,
    ]);
    if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    const {
      rows: [minutes],
    } = await query(
      `INSERT INTO "MeetingMinutes" ("id", "meetingId", "userId", "title", "content", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT ("meetingId") DO UPDATE SET "title" = EXCLUDED."title", "content" = EXCLUDED."content", "updatedAt" = CURRENT_TIMESTAMP
       RETURNING *`,
      [randomUUID(), meetingId, request.auth!.userId, input.title ?? null, input.content],
    );
    response.json({ data: { minutes } });
  }),
);
