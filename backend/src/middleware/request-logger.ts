import type { RequestHandler } from "express";
import { env } from "../config/env.js";

export const requestLogger: RequestHandler = (request, response, next) => {
  const startedAt = Date.now();
  /** Registra el resultado de la petición cuando termina la respuesta. */
  response.on("finish", () => {
    const entry = JSON.stringify({
      method: request.method,
      path: request.path,
      statusCode: response.statusCode,
      durationMs: Date.now() - startedAt,
    });

    if (response.statusCode >= 500) {
      console.error(entry);
    } else if (response.statusCode >= 400) {
      if (env.LOG_LEVEL !== "error") console.warn(entry);
    } else if (env.LOG_LEVEL === "debug" || env.LOG_LEVEL === "info") {
      console.info(entry);
    }
  });
  next();
};
