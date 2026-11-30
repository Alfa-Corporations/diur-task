import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { deleteRows, insertRow, query, updateRow } from "../../shared/db.js";

export const activityRouter = Router();
activityRouter.use(authenticate);

const activitySchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(4000).optional().nullable(),
    kind: z.enum(["SERVICE", "FELLOWSHIP", "MEETING_PREP", "ASSIGNMENT", "ADMINISTRATIVE"]),
    location: z.string().trim().max(240).optional().nullable(),
    responsible: z.string().trim().max(100).optional().nullable(),
    materials: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime().optional().nullable(),
    status: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  })
  .strict();

/** Atiende solicitudes GET en /. */
activityRouter.get(
  "/",
  asyncHandler(async (request, response) => {
    const { rows: activities } = await query(
      `SELECT * FROM "ServiceActivity" WHERE "userId" = $1 ORDER BY "startsAt" ASC`,
      [request.auth!.userId],
    );
    response.json({ data: { activities } });
  }),
);

/** Atiende solicitudes POST en /. */
activityRouter.post(
  "/",
  asyncHandler(async (request, response) => {
    const input = activitySchema.parse(request.body);
    const activity = await insertRow("ServiceActivity", {
      userId: request.auth!.userId,
      title: input.title,
      description: input.description,
      kind: input.kind,
      location: input.location,
      responsible: input.responsible,
      materials: input.materials ?? [],
      startsAt: new Date(input.startsAt),
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      status: input.status ?? "PLANNED",
    });
    response.status(201).json({ data: { activity } });
  }),
);

/** Atiende solicitudes PATCH en /:id. */
activityRouter.patch(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = activitySchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const activity = await updateRow(
      "ServiceActivity",
      {
        ...input,
        startsAt: input.startsAt ? new Date(input.startsAt) : undefined,
        endsAt:
          input.endsAt === undefined ? undefined : input.endsAt ? new Date(input.endsAt) : null,
      },
      { id, userId: request.auth!.userId },
    );
    if (!activity) throw new AppError(404, "Activity not found", "ACTIVITY_NOT_FOUND");
    response.json({ data: { activity } });
  }),
);

/** Atiende solicitudes DELETE en /:id. */
activityRouter.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await deleteRows("ServiceActivity", { id, userId: request.auth!.userId });
    if (deleted !== 1) throw new AppError(404, "Activity not found", "ACTIVITY_NOT_FOUND");
    response.status(204).end();
  }),
);
