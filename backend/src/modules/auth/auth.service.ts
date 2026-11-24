import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";
import { sendPasswordResetEmail } from "../../shared/mail.js";
import { prisma } from "../../shared/prisma.js";
import type { CredentialsInput } from "./auth.schemas.js";

const refreshExpiry = (): Date =>
  new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

const equalTokenHash = (left: string, right: string): boolean => {
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
};

const createRefreshSecret = (): string => randomBytes(32).toString("base64url");
const encodeRefreshCookie = (sessionId: string, secret: string): string => `${sessionId}.${secret}`;

const makeAccessToken = (userId: string, sessionId: string): string =>
  jwt.sign({ sid: sessionId }, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions["expiresIn"],
  });

const publicUser = (user: {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: Date;
}) => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  createdAt: user.createdAt,
});

export const register = async (input: CredentialsInput) => {
  const email = input.email.toLowerCase();
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  try {
    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: { id: true, email: true, displayName: true, createdAt: true },
    });
    return publicUser(user);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new AppError(409, "An account with this email already exists", "EMAIL_IN_USE");
    }
    throw error;
  }
};

export const login = async (input: CredentialsInput) => {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });
  if (!user || !(await argon2.verify(user.passwordHash, input.password))) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }

  const refreshSecret = createRefreshSecret();
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashToken(refreshSecret),
      expiresAt: refreshExpiry(),
    },
    select: { id: true },
  });

  return {
    user: publicUser(user),
    accessToken: makeAccessToken(user.id, session.id),
    refreshToken: encodeRefreshCookie(session.id, refreshSecret),
  };
};

export const changePassword = async (
  userId: string,
  sessionId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
    throw new AppError(400, "Current password is incorrect", "INVALID_CURRENT_PASSWORD");
  }
  const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.updateMany({
      where: { userId, id: { not: sessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
};

export const refreshSession = async (refreshToken: string) => {
  const separator = refreshToken.indexOf(".");
  if (separator <= 0 || separator === refreshToken.length - 1) {
    throw new AppError(401, "Invalid refresh token", "INVALID_REFRESH_TOKEN");
  }

  const sessionId = refreshToken.slice(0, separator);
  const secret = refreshToken.slice(separator + 1);
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      user: { select: { id: true, email: true, displayName: true, createdAt: true } },
    },
  });
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !equalTokenHash(hashToken(secret), session.refreshTokenHash)
  ) {
    throw new AppError(401, "Invalid or expired refresh token", "INVALID_REFRESH_TOKEN");
  }

  const nextSecret = createRefreshSecret();
  const rotated = await prisma.session.updateMany({
    where: {
      id: session.id,
      refreshTokenHash: session.refreshTokenHash,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { refreshTokenHash: hashToken(nextSecret), expiresAt: refreshExpiry() },
  });
  if (rotated.count !== 1) {
    throw new AppError(401, "Refresh token has already been used", "INVALID_REFRESH_TOKEN");
  }

  return {
    user: publicUser(session.user),
    accessToken: makeAccessToken(session.userId, session.id),
    refreshToken: encodeRefreshCookie(session.id, nextSecret),
  };
};

export const revokeSession = async (sessionId: string, userId: string): Promise<void> => {
  await prisma.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
};

export const revokeByRefreshToken = async (refreshToken: string | undefined): Promise<void> => {
  if (!refreshToken) return;
  const separator = refreshToken.indexOf(".");
  if (separator <= 0) return;
  const sessionId = refreshToken.slice(0, separator);
  const secret = refreshToken.slice(separator + 1);
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { userId: true, refreshTokenHash: true, expiresAt: true, revokedAt: true },
  });
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !equalTokenHash(hashToken(secret), session.refreshTokenHash)
  ) {
    return;
  }

  await prisma.session.updateMany({
    where: {
      id: sessionId,
      userId: session.userId,
      refreshTokenHash: session.refreshTokenHash,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { revokedAt: new Date() },
  });
};

export const createPasswordResetToken = async (userId: string) => {
  const token = randomBytes(32).toString("base64url");
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  return token;
};

export const requestPasswordReset = async (email: string): Promise<void> => {
  if (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_FROM) {
    throw new AppError(503, "Password recovery email is not configured", "EMAIL_NOT_CONFIGURED");
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true },
  });
  if (!user) return;

  const token = await createPasswordResetToken(user.id);
  try {
    await sendPasswordResetEmail(user.email, token);
  } catch (error) {
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash: hashToken(token) } });
    if (error instanceof AppError) throw error;
    throw new AppError(503, "Password recovery email could not be sent", "EMAIL_DELIVERY_FAILED");
  }
};

export const resetPassword = async (token: string, password: string): Promise<void> => {
  const tokenHash = hashToken(token);
  const passwordResetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });
  const now = new Date();
  if (!passwordResetToken || passwordResetToken.usedAt || passwordResetToken.expiresAt <= now) {
    throw new AppError(400, "Invalid or expired reset link", "INVALID_RESET_TOKEN");
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await prisma.$transaction(async (transaction) => {
    const consumed = await transaction.passwordResetToken.updateMany({
      where: {
        id: passwordResetToken.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });
    if (consumed.count !== 1) {
      throw new AppError(400, "Invalid or expired reset link", "INVALID_RESET_TOKEN");
    }
    await transaction.user.update({
      where: { id: passwordResetToken.userId },
      data: { passwordHash },
    });
    await transaction.session.updateMany({
      where: { userId: passwordResetToken.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    await transaction.passwordResetToken.updateMany({
      where: {
        userId: passwordResetToken.userId,
        id: { not: passwordResetToken.id },
        usedAt: null,
      },
      data: { usedAt: now },
    });
  });
};
