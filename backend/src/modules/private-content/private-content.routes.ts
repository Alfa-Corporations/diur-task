import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { insertRow, query as dbQuery, updateRow } from "../../shared/db.js";

export const privateContentRouter = Router();
privateContentRouter.use(authenticate);

const diarySchema = z
  .object({
    title: z.string().trim().max(160).optional().nullable(),
    content: z.string().trim().min(1).max(20000),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
    entryDate: z.string().datetime().optional(),
  })
  .strict();

/** Atiende solicitudes GET en /diary. */
privateContentRouter.get(
  "/diary",
  asyncHandler(async (request, response) => {
    /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
    const query = z.object({ search: z.string().trim().max(200).optional() }).parse(request.query);
    const values: unknown[] = [request.auth!.userId];
    const search = query.search
      ? (values.push(`%${query.search}%`), values.push(query.search), true)
      : false;
    const { rows: entries } = await dbQuery(
      `SELECT * FROM "DiaryEntry" WHERE "userId" = $1 AND "deletedAt" IS NULL${search ? ` AND ("title" ILIKE $2 OR "content" ILIKE $2 OR "tags" @> ARRAY[$3]::text[])` : ""} ORDER BY "entryDate" DESC`,
      values,
    );
    response.json({ data: { entries } });
  }),
);

/** Atiende solicitudes POST en /diary. */
privateContentRouter.post(
  "/diary",
  asyncHandler(async (request, response) => {
    const input = diarySchema.parse(request.body);
    const entry = await insertRow("DiaryEntry", {
      userId: request.auth!.userId,
      title: input.title,
      content: input.content,
      tags: input.tags ?? [],
      entryDate: input.entryDate ? new Date(input.entryDate) : new Date(),
    });
    response.status(201).json({ data: { entry } });
  }),
);

/** Atiende solicitudes PATCH en /diary/:id. */
privateContentRouter.patch(
  "/diary/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = diarySchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const entry = await updateRow(
      "DiaryEntry",
      {
        ...input,
        entryDate: input.entryDate ? new Date(input.entryDate) : undefined,
      },
      { id, userId: request.auth!.userId, deletedAt: null },
      true,
      ["version"],
    );
    if (!entry) throw new AppError(404, "Diary entry not found", "DIARY_ENTRY_NOT_FOUND");
    response.json({ data: { entry } });
  }),
);

/** Atiende solicitudes DELETE en /diary/:id. */
privateContentRouter.delete(
  "/diary/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await dbQuery(
      `UPDATE "DiaryEntry" SET "deletedAt" = CURRENT_TIMESTAMP, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL RETURNING "id"`,
      [id, request.auth!.userId],
    );
    if (deleted.rowCount !== 1)
      throw new AppError(404, "Diary entry not found", "DIARY_ENTRY_NOT_FOUND");
    response.status(204).end();
  }),
);

const librarySchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    itemType: z.enum(["BOOK", "DOCUMENT", "RESOURCE", "LINK", "MEETING_NOTE"]).optional(),
    category: z.string().trim().max(80).optional().nullable(),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
    url: z.string().trim().url().max(2000).optional().nullable(),
    author: z.string().trim().max(160).optional().nullable(),
    notes: z.string().trim().max(12000).optional().nullable(),
    favorite: z.boolean().optional(),
  })
  .strict();

/** Atiende solicitudes GET en /library. */
privateContentRouter.get(
  "/library",
  asyncHandler(async (request, response) => {
    const query = z
      .object({
        search: z.string().trim().max(200).optional(),
        category: z.string().trim().max(80).optional(),
        favorite: z.enum(["true", "false"]).optional(),
      })
      .parse(request.query);
    const values: unknown[] = [request.auth!.userId];
    const conditions = [`"userId" = $1`, `"deletedAt" IS NULL`];
    if (query.category) {
      values.push(query.category);
      conditions.push(`"category" = $${values.length}`);
    }
    if (query.favorite) {
      values.push(query.favorite === "true");
      conditions.push(`"favorite" = $${values.length}`);
    }
    if (query.search) {
      values.push(`%${query.search}%`);
      values.push(query.search);
      conditions.push(
        `("title" ILIKE $${values.length - 1} OR "author" ILIKE $${values.length - 1} OR "category" ILIKE $${values.length - 1} OR "tags" @> ARRAY[$${values.length}]::text[])`,
      );
    }
    const { rows: items } = await dbQuery(
      `SELECT * FROM "LibraryItem" WHERE ${conditions.join(" AND ")} ORDER BY "favorite" DESC, "createdAt" DESC`,
      values,
    );
    response.json({ data: { items } });
  }),
);

/** Atiende solicitudes POST en /library. */
privateContentRouter.post(
  "/library",
  asyncHandler(async (request, response) => {
    const input = librarySchema.parse(request.body);
    const item = await insertRow("LibraryItem", {
      userId: request.auth!.userId,
      ...input,
      tags: input.tags ?? [],
    });
    response.status(201).json({ data: { item } });
  }),
);

/** Atiende solicitudes PATCH en /library/:id. */
privateContentRouter.patch(
  "/library/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = librarySchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const item = await updateRow(
      "LibraryItem",
      input,
      { id, userId: request.auth!.userId, deletedAt: null },
      true,
      ["version"],
    );
    if (!item) throw new AppError(404, "Library item not found", "LIBRARY_ITEM_NOT_FOUND");
    response.json({ data: { item } });
  }),
);

/** Atiende solicitudes DELETE en /library/:id. */
privateContentRouter.delete(
  "/library/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await dbQuery(
      `UPDATE "LibraryItem" SET "deletedAt" = CURRENT_TIMESTAMP, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL RETURNING "id"`,
      [id, request.auth!.userId],
    );
    if (deleted.rowCount !== 1)
      throw new AppError(404, "Library item not found", "LIBRARY_ITEM_NOT_FOUND");
    response.status(204).end();
  }),
);

const scriptureSchema = z
  .object({
    reference: z.string().trim().min(1).max(240),
    title: z.string().trim().max(160).optional().nullable(),
    notes: z.string().trim().max(12000).optional().nullable(),
    reflection: z.string().trim().max(12000).optional().nullable(),
    theme: z.string().trim().max(100).optional().nullable(),
    goal: z.string().trim().max(240).optional().nullable(),
    studiedAt: z.string().datetime().optional(),
  })
  .strict();

/** Atiende solicitudes GET en /scripture. */
privateContentRouter.get(
  "/scripture",
  asyncHandler(async (request, response) => {
    /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
    const query = z.object({ search: z.string().trim().max(200).optional() }).parse(request.query);
    const values: unknown[] = [request.auth!.userId];
    if (query.search) values.push(`%${query.search}%`);
    const { rows: entries } = await dbQuery(
      `SELECT * FROM "ScriptureStudy" WHERE "userId" = $1 AND "deletedAt" IS NULL${query.search ? ` AND ("reference" ILIKE $2 OR "title" ILIKE $2 OR "theme" ILIKE $2 OR "notes" ILIKE $2)` : ""} ORDER BY "studiedAt" DESC`,
      values,
    );
    response.json({ data: { entries } });
  }),
);

/** Atiende solicitudes POST en /scripture. */
privateContentRouter.post(
  "/scripture",
  asyncHandler(async (request, response) => {
    const input = scriptureSchema.parse(request.body);
    const entry = await insertRow("ScriptureStudy", {
      userId: request.auth!.userId,
      ...input,
      studiedAt: input.studiedAt ? new Date(input.studiedAt) : new Date(),
    });
    response.status(201).json({ data: { entry } });
  }),
);

/** Atiende solicitudes PATCH en /scripture/:id. */
privateContentRouter.patch(
  "/scripture/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = scriptureSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const entry = await updateRow(
      "ScriptureStudy",
      {
        ...input,
        studiedAt: input.studiedAt ? new Date(input.studiedAt) : undefined,
      },
      { id, userId: request.auth!.userId, deletedAt: null },
      true,
      ["version"],
    );
    if (!entry) throw new AppError(404, "Study entry not found", "STUDY_ENTRY_NOT_FOUND");
    response.json({ data: { entry } });
  }),
);

/** Atiende solicitudes DELETE en /scripture/:id. */
privateContentRouter.delete(
  "/scripture/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await dbQuery(
      `UPDATE "ScriptureStudy" SET "deletedAt" = CURRENT_TIMESTAMP, "version" = "version" + 1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "deletedAt" IS NULL RETURNING "id"`,
      [id, request.auth!.userId],
    );
    if (deleted.rowCount !== 1)
      throw new AppError(404, "Study entry not found", "STUDY_ENTRY_NOT_FOUND");
    response.status(204).end();
  }),
);
