import type { RequestHandler } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { jwtAccessSecret } from "../config/env.js";
import { query } from "../shared/db.js";
import { AppError } from "../shared/errors.js";

declare module "express-serve-static-core" {
  interface Request {
    auth?: { userId: string; sessionId: string };
  }
}

export const authenticate: RequestHandler = async (request, _response, next) => {
  const token = request.cookies?.diur_access;
  if (!token) {
    next(new AppError(401, "Authentication required", "UNAUTHENTICATED"));
    return;
  }

  try {
    const payload = jwt.verify(token, jwtAccessSecret) as JwtPayload;
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      throw new AppError(401, "Invalid access token", "UNAUTHENTICATED");
    }

    const session = await query(
      `SELECT "id" FROM "Session" WHERE "id" = $1 AND "userId" = $2 AND "revokedAt" IS NULL AND "expiresAt" > CURRENT_TIMESTAMP`,
      [payload.sid, payload.sub],
    );
    if (!session) {
      throw new AppError(401, "Session expired", "UNAUTHENTICATED");
    }

    request.auth = { userId: payload.sub, sessionId: payload.sid };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError(401, "Invalid or expired access token", "UNAUTHENTICATED"));
  }
};
