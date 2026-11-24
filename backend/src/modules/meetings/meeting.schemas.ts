import { z } from "zod";

export const meetingSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(4000).optional().nullable(),
    location: z.string().trim().max(240).optional().nullable(),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime().optional().nullable(),
    durationMinutes: z.number().int().min(5).max(1440).optional(),
    status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
    participants: z
      .array(
        z
          .object({ name: z.string().trim().min(1).max(100), note: z.string().max(200).optional() })
          .strict(),
      )
      .max(30)
      .optional(),
  })
  .strict();

export const updateMeetingSchema = meetingSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);
