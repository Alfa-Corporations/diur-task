import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { deleteRows, insertRow, query, updateRow } from "../../shared/db.js";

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

/** Atiende solicitudes GET en /. */
agreementRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const { rows: agreements } = await query(
      `SELECT a.*,
        CASE WHEN m."id" IS NULL THEN NULL ELSE jsonb_build_object('id', m."id", 'title', m."title") END AS "meeting",
        COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t."id", 'title', t."title")) FROM "Task" t WHERE t."agreementId" = a."id"), '[]'::jsonb) AS "tasks"
       FROM "Agreement" a
       LEFT JOIN "Meeting" m ON m."id" = a."meetingId"
       WHERE a."userId" = $1
       ORDER BY a."completedAt" ASC, a."dueAt" ASC`,
      [request.auth!.userId],
    );
    response.json({ data: { agreements } });
  }),
);

/** Atiende solicitudes POST en /. */
agreementRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = agreementSchema.parse(request.body);
    if (input.meetingId) {
      const { rowCount } = await query(
        `SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`,
        [input.meetingId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    const agreement = await insertRow("Agreement", {
      userId: request.auth!.userId,
      title: input.title,
      description: input.description,
      responsible: input.responsible,
      observations: input.observations,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      meetingId: input.meetingId,
    });
    response.status(201).json({ data: { agreement } });
  }),
);

/** Atiende solicitudes PATCH en /:id. */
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
      const { rowCount } = await query(
        `SELECT 1 FROM "Meeting" WHERE "id" = $1 AND "userId" = $2`,
        [input.meetingId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Meeting not found", "MEETING_NOT_FOUND");
    }
    const { completed, ...fields } = input;
    const agreement = await updateRow(
      "Agreement",
      {
        ...fields,
        dueAt:
          fields.dueAt === undefined ? undefined : fields.dueAt ? new Date(fields.dueAt) : null,
        completedAt: completed === undefined ? undefined : completed ? new Date() : null,
      },
      { id, userId: request.auth!.userId },
    );
    if (!agreement) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    response.json({ data: { agreement } });
  }),
);

/** Atiende solicitudes DELETE en /:id. */
agreementRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await deleteRows("Agreement", { id, userId: request.auth!.userId });
    if (deleted !== 1) throw new AppError(404, "Agreement not found", "AGREEMENT_NOT_FOUND");
    response.status(204).end();
  }),
);
