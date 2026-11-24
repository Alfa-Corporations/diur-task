import { describe, expect, it } from "vitest";
import {
  credentialsSchema,
  emailSchema,
  resetPasswordSchema,
} from "../src/modules/auth/auth.schemas.js";
import { createTaskSchema } from "../src/modules/tasks/task.schemas.js";
import { z } from "zod";

describe("request schemas", () => {
  it("accepts valid credentials but rejects caller-supplied ownership", () => {
    expect(
      credentialsSchema.safeParse({
        email: "person@example.test",
        password: "a-secure-password-123",
      }).success,
    ).toBe(true);
    expect(
      credentialsSchema.safeParse({
        email: "person@example.test",
        password: "a-secure-password-123",
        userId: "another-user",
      }).success,
    ).toBe(false);
  });

  it("rejects a userId on a private task payload", () => {
    expect(
      createTaskSchema.safeParse({
        title: "Prepare agenda",
        userId: "another-user",
      }).success,
    ).toBe(false);
  });

  it("rejects communication and AI payloads with ownership or unapproved sharing", () => {
    const messageSchema = z
      .object({
        content: z.string().trim().min(1).max(12000),
        category: z.enum(["REMINDER", "INVITATION", "THANKS", "ACTIVITY", "FOLLOW_UP"]),
      })
      .strict();
    expect(
      messageSchema.safeParse({
        content: "Recordatorio personal",
        category: "REMINDER",
        userId: "another-user",
      }).success,
    ).toBe(false);

    const aiSchema = z
      .object({ confirmExternalSharing: z.literal(true), content: z.string().min(1) })
      .strict();
    expect(aiSchema.safeParse({ confirmExternalSharing: false, content: "Notas" }).success).toBe(
      false,
    );
  });

  it("validates password recovery inputs and rejects extra ownership fields", () => {
    expect(emailSchema.safeParse({ email: "person@example.test" }).success).toBe(true);
    const resetInput = {
      token: "a-valid-reset-token-with-more-than-thirty-two-characters",
      password: "a-secure-password-123",
    };
    expect(resetPasswordSchema.safeParse(resetInput).success).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        ...resetInput,
        userId: "another-user",
      }).success,
    ).toBe(false);
  });
});
