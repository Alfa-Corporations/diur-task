import type { RequestHandler } from "express";
import { AppError } from "../shared/errors.js";
import { corsOrigins } from "../config/env.js";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export const originGuard: RequestHandler = (request, _response, next) => {
  const origin = request.get("origin");
  if (!safeMethods.has(request.method) && origin && !corsOrigins.has(origin)) {
    next(new AppError(403, "Request origin is not allowed", "ORIGIN_NOT_ALLOWED"));
    return;
  }
  next();
};
