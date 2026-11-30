import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { deleteRows, insertRow, query, updateRow } from "../../shared/db.js";

export const communicationsRouter = Router();
communicationsRouter.use(authenticate);

const templateSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    category: z.enum(["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"]),
    content: z.string().trim().min(1).max(12000),
  })
  .strict();

/** Atiende solicitudes GET en /templates. */
communicationsRouter.get(
  "/templates",
  asyncHandler(async (request, response) => {
    const { rows: templates } = await query(
      `SELECT * FROM "MessageTemplate" WHERE "userId" = $1 ORDER BY "updatedAt" DESC`,
      [request.auth!.userId],
    );
    response.json({ data: { templates } });
  }),
);

/** Atiende solicitudes POST en /templates. */
communicationsRouter.post(
  "/templates",
  asyncHandler(async (request, response) => {
    const input = templateSchema.parse(request.body);
    const template = await insertRow("MessageTemplate", {
      userId: request.auth!.userId,
      ...input,
    });
    response.status(201).json({ data: { template } });
  }),
);

/** Atiende solicitudes PATCH en /templates/:id. */
communicationsRouter.patch(
  "/templates/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = templateSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const template = await updateRow("MessageTemplate", input, {
      id,
      userId: request.auth!.userId,
    });
    if (!template) throw new AppError(404, "Template not found", "TEMPLATE_NOT_FOUND");
    response.json({ data: { template } });
  }),
);

/** Atiende solicitudes DELETE en /templates/:id. */
communicationsRouter.delete(
  "/templates/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await deleteRows("MessageTemplate", { id, userId: request.auth!.userId });
    if (deleted !== 1) throw new AppError(404, "Template not found", "TEMPLATE_NOT_FOUND");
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

/** Atiende solicitudes GET en /messages. */
communicationsRouter.get(
  "/messages",
  asyncHandler(async (request, response) => {
    const { rows: messages } = await query(
      `SELECT * FROM "PersonalMessage" WHERE "userId" = $1 ORDER BY "updatedAt" DESC`,
      [request.auth!.userId],
    );
    response.json({ data: { messages } });
  }),
);

/** Atiende solicitudes POST en /messages. */
communicationsRouter.post(
  "/messages",
  asyncHandler(async (request, response) => {
    const input = messageSchema.parse(request.body);
    if (input.templateId) {
      const { rowCount } = await query(
        `SELECT 1 FROM "MessageTemplate" WHERE "id" = $1 AND "userId" = $2`,
        [input.templateId, request.auth!.userId],
      );
      if (!rowCount) throw new AppError(404, "Template not found", "TEMPLATE_NOT_FOUND");
    }
    const message = await insertRow("PersonalMessage", {
      userId: request.auth!.userId,
      ...input,
      status: input.status ?? "DRAFT",
    });
    response.status(201).json({ data: { message } });
  }),
);

/** Atiende solicitudes PATCH en /messages/:id. */
communicationsRouter.patch(
  "/messages/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = messageSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const message = await updateRow(
      "PersonalMessage",
      {
        ...input,
        sentAt: input.status === "COMPLETED" ? new Date() : undefined,
      },
      { id, userId: request.auth!.userId },
    );
    if (!message) throw new AppError(404, "Message not found", "MESSAGE_NOT_FOUND");
    response.json({ data: { message } });
  }),
);

/** Atiende solicitudes DELETE en /messages/:id. */
communicationsRouter.delete(
  "/messages/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await deleteRows("PersonalMessage", { id, userId: request.auth!.userId });
    if (deleted !== 1) throw new AppError(404, "Message not found", "MESSAGE_NOT_FOUND");
    response.status(204).end();
  }),
);
