import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../shared/errors.js";

export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof ZodError) {
    response.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Invalid request", details: error.flatten() },
    });
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  const errorMetadata =
    typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  const safeDatabaseDetails = ["code", "table", "column", "constraint"].reduce<
    Record<string, string>
  >((details, key) => {
    const value = errorMetadata[key];
    if (typeof value === "string") details[key] = value;
    return details;
  }, {});
  console.error("Unhandled request error", {
    name: error instanceof Error ? error.name : "UnknownError",
    ...safeDatabaseDetails,
    ...(env.NODE_ENV !== "production" && error instanceof Error ? { stack: error.stack } : {}),
  });
  response.status(500).json({
    error: { code: "INTERNAL_SERVER_ERROR", message: "Internal server error" },
  });
};
