import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { prisma } from "../../shared/prisma.js";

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

privateContentRouter.get(
  "/diary",
  asyncHandler(async (request, response) => {
    const query = z.object({ search: z.string().trim().max(200).optional() }).parse(request.query);
    const entries = await prisma.diaryEntry.findMany({
      where: {
        userId: request.auth!.userId,
        deletedAt: null,
        ...(query.search
          ? {
              OR: [
                { title: { contains: query.search, mode: "insensitive" } },
                { content: { contains: query.search, mode: "insensitive" } },
                { tags: { has: query.search } },
              ],
            }
          : {}),
      },
      orderBy: { entryDate: "desc" },
    });
    response.json({ data: { entries } });
  }),
);

privateContentRouter.post(
  "/diary",
  asyncHandler(async (request, response) => {
    const input = diarySchema.parse(request.body);
    const entry = await prisma.diaryEntry.create({
      data: {
        userId: request.auth!.userId,
        title: input.title,
        content: input.content,
        tags: input.tags ?? [],
        entryDate: input.entryDate ? new Date(input.entryDate) : new Date(),
      },
    });
    response.status(201).json({ data: { entry } });
  }),
);

privateContentRouter.patch(
  "/diary/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = diarySchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.diaryEntry.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: {
        ...input,
        entryDate: input.entryDate ? new Date(input.entryDate) : undefined,
        version: { increment: 1 },
      },
    });
    if (updated.count !== 1)
      throw new AppError(404, "Diary entry not found", "DIARY_ENTRY_NOT_FOUND");
    const entry = await prisma.diaryEntry.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { entry } });
  }),
);

privateContentRouter.delete(
  "/diary/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.diaryEntry.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    if (deleted.count !== 1)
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
    const items = await prisma.libraryItem.findMany({
      where: {
        userId: request.auth!.userId,
        deletedAt: null,
        ...(query.category ? { category: query.category } : {}),
        ...(query.favorite ? { favorite: query.favorite === "true" } : {}),
        ...(query.search
          ? {
              OR: [
                { title: { contains: query.search, mode: "insensitive" } },
                { author: { contains: query.search, mode: "insensitive" } },
                { category: { contains: query.search, mode: "insensitive" } },
                { tags: { has: query.search } },
              ],
            }
          : {}),
      },
      orderBy: [{ favorite: "desc" }, { createdAt: "desc" }],
    });
    response.json({ data: { items } });
  }),
);

privateContentRouter.post(
  "/library",
  asyncHandler(async (request, response) => {
    const input = librarySchema.parse(request.body);
    const item = await prisma.libraryItem.create({
      data: { userId: request.auth!.userId, ...input, tags: input.tags ?? [] },
    });
    response.status(201).json({ data: { item } });
  }),
);

privateContentRouter.patch(
  "/library/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = librarySchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.libraryItem.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { ...input, version: { increment: 1 } },
    });
    if (updated.count !== 1)
      throw new AppError(404, "Library item not found", "LIBRARY_ITEM_NOT_FOUND");
    const item = await prisma.libraryItem.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { item } });
  }),
);

privateContentRouter.delete(
  "/library/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.libraryItem.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    if (deleted.count !== 1)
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

privateContentRouter.get(
  "/scripture",
  asyncHandler(async (request, response) => {
    const query = z.object({ search: z.string().trim().max(200).optional() }).parse(request.query);
    const entries = await prisma.scriptureStudy.findMany({
      where: {
        userId: request.auth!.userId,
        deletedAt: null,
        ...(query.search
          ? {
              OR: [
                { reference: { contains: query.search, mode: "insensitive" } },
                { title: { contains: query.search, mode: "insensitive" } },
                { theme: { contains: query.search, mode: "insensitive" } },
                { notes: { contains: query.search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { studiedAt: "desc" },
    });
    response.json({ data: { entries } });
  }),
);

privateContentRouter.post(
  "/scripture",
  asyncHandler(async (request, response) => {
    const input = scriptureSchema.parse(request.body);
    const entry = await prisma.scriptureStudy.create({
      data: {
        userId: request.auth!.userId,
        ...input,
        studiedAt: input.studiedAt ? new Date(input.studiedAt) : new Date(),
      },
    });
    response.status(201).json({ data: { entry } });
  }),
);

privateContentRouter.patch(
  "/scripture/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const input = scriptureSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0)
      .parse(request.body);
    const updated = await prisma.scriptureStudy.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: {
        ...input,
        studiedAt: input.studiedAt ? new Date(input.studiedAt) : undefined,
        version: { increment: 1 },
      },
    });
    if (updated.count !== 1)
      throw new AppError(404, "Study entry not found", "STUDY_ENTRY_NOT_FOUND");
    const entry = await prisma.scriptureStudy.findFirst({
      where: { id, userId: request.auth!.userId },
    });
    response.json({ data: { entry } });
  }),
);

privateContentRouter.delete(
  "/scripture/:id",
  asyncHandler(async (request, response) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const deleted = await prisma.scriptureStudy.updateMany({
      where: { id, userId: request.auth!.userId, deletedAt: null },
      data: { deletedAt: new Date(), version: { increment: 1 } },
    });
    if (deleted.count !== 1)
      throw new AppError(404, "Study entry not found", "STUDY_ENTRY_NOT_FOUND");
    response.status(204).end();
  }),
);
