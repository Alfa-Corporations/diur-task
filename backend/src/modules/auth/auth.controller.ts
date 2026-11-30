import type { RequestHandler } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { query } from "../../shared/db.js";
import { credentialsSchema, emailSchema, resetPasswordSchema } from "./auth.schemas.js";
import {
  changePassword,
  login,
  requestPasswordReset,
  refreshSession,
  register,
  resetPassword,
  revokeByRefreshToken,
  revokeSession,
} from "./auth.service.js";

const cookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  path: "/",
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
} as const;
const accessCookieMaxAge = {
  "5m": 5 * 60 * 1000,
  "10m": 10 * 60 * 1000,
  "15m": 15 * 60 * 1000,
}[env.ACCESS_TOKEN_TTL];
const refreshCookieMaxAge = env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000;

const setSessionCookies = (
  response: Parameters<RequestHandler>[1],
  accessToken: string,
  refreshToken: string,
) => {
  response.cookie("diur_access", accessToken, {
    ...cookieOptions,
    maxAge: accessCookieMaxAge,
  });
  response.cookie("diur_refresh", refreshToken, {
    ...cookieOptions,
    maxAge: refreshCookieMaxAge,
  });
};

/** Elimina las cookies de acceso y actualización de la respuesta. */
const clearSessionCookies = (response: Parameters<RequestHandler>[1]) => {
  response.clearCookie("diur_access", cookieOptions);
  response.clearCookie("diur_refresh", cookieOptions);
};

export const registerController: RequestHandler = asyncHandler(async (request, response) => {
  const input = credentialsSchema.parse(request.body);
  const user = await register(input);
  response.status(201).json({ data: { user } });
});

export const loginController: RequestHandler = asyncHandler(async (request, response) => {
  const input = credentialsSchema.parse(request.body);
  const result = await login(input);
  setSessionCookies(response, result.accessToken, result.refreshToken);
  response.json({ data: { user: result.user } });
});

export const refreshController: RequestHandler = asyncHandler(async (request, response) => {
  const token = request.cookies?.diur_refresh;
  if (!token) {
    throw new AppError(401, "Refresh token required", "UNAUTHENTICATED");
  }
  const result = await refreshSession(token);
  setSessionCookies(response, result.accessToken, result.refreshToken);
  response.json({ data: { user: result.user } });
});

export const logoutController: RequestHandler = asyncHandler(async (request, response) => {
  if (request.auth) {
    await revokeSession(request.auth.sessionId, request.auth.userId);
  } else {
    await revokeByRefreshToken(request.cookies?.diur_refresh);
  }
  clearSessionCookies(response);
  response.status(204).end();
});

export const meController: RequestHandler = asyncHandler(async (request, response) => {
  const {
    rows: [user],
  } = await query(`SELECT "id", "email", "displayName", "createdAt" FROM "User" WHERE "id" = $1`, [
    request.auth!.userId,
  ]);
  if (!user) throw new AppError(401, "Session user no longer exists", "UNAUTHENTICATED");
  response.json({ data: { user } });
});

export const requestPasswordResetController: RequestHandler = asyncHandler(
  async (request, response) => {
    const { email } = emailSchema.parse(request.body);
    await requestPasswordReset(email);
    response.status(202).json({
      data: { message: "If the account exists, password reset instructions will be sent." },
    });
  },
);

export const resetPasswordController: RequestHandler = asyncHandler(async (request, response) => {
  const { token, password } = resetPasswordSchema.parse(request.body);
  await resetPassword(token, password);
  clearSessionCookies(response);
  response.status(204).end();
});

export const changePasswordController: RequestHandler = asyncHandler(async (request, response) => {
  const input = z
    .object({
      currentPassword: z.string().min(1).max(128),
      newPassword: z.string().min(12).max(128),
    })
    .strict()
    .parse(request.body);
  await changePassword(
    request.auth!.userId,
    request.auth!.sessionId,
    input.currentPassword,
    input.newPassword,
  );
  response.status(204).end();
});
