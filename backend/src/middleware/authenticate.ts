import type { RequestHandler } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../shared/prisma.js";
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
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
    if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      throw new AppError(401, "Invalid access token", "UNAUTHENTICATED");
    }

    const session = await prisma.session.findFirst({
      where: {
        id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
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
