import { z } from "zod";

export const credentialsSchema = z
  .object({
    email: z.string().trim().email().max(254),
    password: z.string().min(12).max(128),
  })
  .strict();

export const emailSchema = z.object({ email: z.string().trim().email().max(254) }).strict();
export const resetPasswordSchema = z
  .object({
    token: z.string().min(32).max(256),
    password: z.string().min(12).max(128),
  })
  .strict();

export type CredentialsInput = z.infer<typeof credentialsSchema>;
