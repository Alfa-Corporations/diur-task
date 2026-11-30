import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { AppError } from "../../shared/errors.js";
import { env } from "../../config/env.js";

export const aiRouter = Router();
aiRouter.use(authenticate);

/** Atiende solicitudes GET en /status. */
aiRouter.get(
  "/status",
  asyncHandler(async (_request, response) => {
    response.json({
      data: {
        configured: env.AI_PROVIDER !== "none" && Boolean(env.AI_API_KEY),
        provider: env.AI_PROVIDER,
        model: env.AI_MODEL || null,
        requiresReview: true,
      },
    });
  }),
);

/** Atiende solicitudes POST en /preview. */
aiRouter.post(
  "/preview",
  asyncHandler(async (request, response) => {
    const input = z
      .object({
        action: z.enum([
          "SUMMARY",
          "AGENDA",
          "NOTES",
          "MINUTES",
          "MESSAGE",
          "PRIORITIES",
          "DAILY",
          "GOAL",
        ]),
        content: z.string().trim().min(1).max(12000),
        sourceTypes: z
          .array(z.enum(["TASK", "MEETING", "ACTIVITY", "GOAL", "NOTE"]))
          .max(10)
          .optional(),
        confirmExternalSharing: z.boolean(),
      })
      .strict()
      .parse(request.body);
    if (!input.confirmExternalSharing) {
      throw new AppError(
        400,
        "Human confirmation is required before sharing content",
        "AI_CONFIRMATION_REQUIRED",
      );
    }
    if (env.AI_PROVIDER === "none" || !env.AI_API_KEY) {
      response.status(202).json({
        data: {
          ready: false,
          message:
            "La IA externa no está configurada. Puedes revisar y preparar el borrador localmente.",
        },
      });
      return;
    }

    throw new AppError(
      501,
      "The configured AI provider adapter is not installed",
      "AI_PROVIDER_NOT_IMPLEMENTED",
    );
  }),
);
