import { z } from "zod";

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(2000).optional(),
    dueAt: z.string().datetime().optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
    category: z.string().trim().max(80).optional(),
    status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
    reminderAt: z.string().datetime().optional().nullable(),
    repeatRule: z.string().trim().max(120).optional().nullable(),
    meetingId: z.string().min(1).optional().nullable(),
    agreementId: z.string().min(1).optional().nullable(),
  })
  .strict();

export const updateTaskSchema = createTaskSchema
  .partial()
  .extend({ completed: z.boolean().optional() })
  .strict()
  .refine((value) => Object.keys(value).length > 0);
