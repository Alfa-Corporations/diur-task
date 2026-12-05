import { randomBytes, randomUUID, createHash, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import type { QueryResultRow } from "pg";
import { emailConfigured, env, jwtAccessSecret } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";
import { sendPasswordResetEmail } from "../../shared/mail.js";
import { query, withTransaction } from "../../shared/db.js";
import type { CredentialsInput } from "./auth.schemas.js";

interface UserRow extends QueryResultRow {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string | null;
  createdAt: Date;
}

interface SessionRow extends QueryResultRow {
  id: string;
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  email: string;
  displayName: string | null;
  createdAt: Date;
}

/** Implementa la operación local denominada refreshExpiry. */
const refreshExpiry = (): Date =>
  new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

/** Implementa la operación local denominada hashToken. */
const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/** Implementa la operación local denominada equalTokenHash. */
const equalTokenHash = (left: string, right: string): boolean => {
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
};

/** Implementa la operación local denominada createRefreshSecret. */
const createRefreshSecret = (): string => randomBytes(32).toString("base64url");
/** Implementa la operación local denominada encodeRefreshCookie. */
const encodeRefreshCookie = (sessionId: string, secret: string): string => `${sessionId}.${secret}`;

/** Implementa la operación local denominada makeAccessToken. */
const makeAccessToken = (userId: string, sessionId: string): string =>
  jwt.sign({ sid: sessionId }, jwtAccessSecret, {
    subject: userId,
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions["expiresIn"],
  });

/** Implementa la operación local denominada publicUser. */
const publicUser = (user: Pick<UserRow, "id" | "email" | "displayName" | "createdAt">) => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  createdAt: user.createdAt,
});

/** Registra una cuenta con la contraseña cifrada y devuelve su usuario público. */
export const register = async (input: CredentialsInput) => {
  const email = input.email.toLowerCase();
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

  try {
    const {
      rows: [user],
    } = await query<UserRow>(
      `INSERT INTO "User" ("id", "email", "passwordHash", "createdAt", "updatedAt") VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       RETURNING "id", "email", "passwordHash", "displayName", "createdAt"`,
      [randomUUID(), email, passwordHash],
    );
    return publicUser(user!);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new AppError(409, "An account with this email already exists", "EMAIL_IN_USE");
    }
    throw error;
  }
};

/** Verifica las credenciales y crea una sesión con tokens de acceso y actualización. */
export const login = async (input: CredentialsInput) => {
  const {
    rows: [user],
  } = await query<UserRow>(`SELECT * FROM "User" WHERE "email" = $1`, [input.email.toLowerCase()]);
  if (!user || !(await argon2.verify(user.passwordHash, input.password))) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }

  const refreshSecret = createRefreshSecret();
  const {
    rows: [session],
  } = await query<{ id: string } & QueryResultRow>(
    `INSERT INTO "Session" ("id", "userId", "refreshTokenHash", "expiresAt") VALUES ($1, $2, $3, $4) RETURNING "id"`,
    [randomUUID(), user.id, hashToken(refreshSecret), refreshExpiry()],
  );

  return {
    user: publicUser(user),
    accessToken: makeAccessToken(user.id, session!.id),
    refreshToken: encodeRefreshCookie(session!.id, refreshSecret),
  };
};

/** Cambia la contraseña del usuario y revoca las demás sesiones activas. */
export const changePassword = async (
  userId: string,
  sessionId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> => {
  const {
    rows: [user],
  } = await query<{ passwordHash: string } & QueryResultRow>(
    `SELECT "passwordHash" FROM "User" WHERE "id" = $1`,
    [userId],
  );
  if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
    throw new AppError(400, "Current password is incorrect", "INVALID_CURRENT_PASSWORD");
  }
  const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE "User" SET "passwordHash" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $2`,
      [passwordHash, userId],
    );
    await client.query(
      `UPDATE "Session" SET "revokedAt" = CURRENT_TIMESTAMP WHERE "userId" = $1 AND "id" <> $2 AND "revokedAt" IS NULL`,
      [userId, sessionId],
    );
  });
};

/** Valida y rota un token de actualización, creando nuevos tokens de sesión. */
export const refreshSession = async (refreshToken: string) => {
  const separator = refreshToken.indexOf(".");
  if (separator <= 0 || separator === refreshToken.length - 1) {
    throw new AppError(401, "Invalid refresh token", "INVALID_REFRESH_TOKEN");
  }

  const sessionId = refreshToken.slice(0, separator);
  const secret = refreshToken.slice(separator + 1);
  const {
    rows: [session],
  } = await query<SessionRow>(
    `SELECT s."id", s."userId", s."refreshTokenHash", s."expiresAt", s."revokedAt",
            u."email", u."displayName", u."createdAt"
     FROM "Session" s JOIN "User" u ON u."id" = s."userId" WHERE s."id" = $1`,
    [sessionId],
  );
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !equalTokenHash(hashToken(secret), session.refreshTokenHash)
  ) {
    throw new AppError(401, "Invalid or expired refresh token", "INVALID_REFRESH_TOKEN");
  }

  const nextSecret = createRefreshSecret();
  const rotated = await query(
    `UPDATE "Session" SET "refreshTokenHash" = $1, "expiresAt" = $2
     WHERE "id" = $3 AND "refreshTokenHash" = $4 AND "revokedAt" IS NULL AND "expiresAt" > CURRENT_TIMESTAMP
     RETURNING "id"`,
    [hashToken(nextSecret), refreshExpiry(), session.id, session.refreshTokenHash],
  );
  if (rotated.rowCount !== 1) {
    throw new AppError(401, "Refresh token has already been used", "INVALID_REFRESH_TOKEN");
  }

  return {
    user: publicUser({
      id: session.userId,
      email: session.email,
      displayName: session.displayName,
      createdAt: session.createdAt,
    }),
    accessToken: makeAccessToken(session.userId, session.id),
    refreshToken: encodeRefreshCookie(session.id, nextSecret),
  };
};

/** Revoca una sesión concreta perteneciente al usuario. */
export const revokeSession = async (sessionId: string, userId: string): Promise<void> => {
  await query(
    `UPDATE "Session" SET "revokedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "revokedAt" IS NULL`,
    [sessionId, userId],
  );
};

/** Revoca una sesión si el token de actualización proporcionado es válido. */
export const revokeByRefreshToken = async (refreshToken: string | undefined): Promise<void> => {
  if (!refreshToken) return;
  const separator = refreshToken.indexOf(".");
  if (separator <= 0) return;
  const sessionId = refreshToken.slice(0, separator);
  const secret = refreshToken.slice(separator + 1);
  const {
    rows: [session],
  } = await query<
    Pick<SessionRow, "userId" | "refreshTokenHash" | "expiresAt" | "revokedAt"> & QueryResultRow
  >(
    `SELECT "userId", "refreshTokenHash", "expiresAt", "revokedAt" FROM "Session" WHERE "id" = $1`,
    [sessionId],
  );
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    !equalTokenHash(hashToken(secret), session.refreshTokenHash)
  ) {
    return;
  }

  await query(
    `UPDATE "Session" SET "revokedAt" = CURRENT_TIMESTAMP WHERE "id" = $1 AND "userId" = $2 AND "refreshTokenHash" = $3 AND "revokedAt" IS NULL AND "expiresAt" > CURRENT_TIMESTAMP`,
    [sessionId, session.userId, session.refreshTokenHash],
  );
};

/** Crea y almacena un token de recuperación de contraseña. */
export const createPasswordResetToken = async (userId: string) => {
  const token = randomBytes(32).toString("base64url");
  await query(
    `INSERT INTO "PasswordResetToken" ("id", "userId", "tokenHash", "expiresAt") VALUES ($1, $2, $3, $4)`,
    [randomUUID(), userId, hashToken(token), new Date(Date.now() + 60 * 60 * 1000)],
  );
  return token;
};

/** Solicita el envío seguro de un enlace de restablecimiento si existe la cuenta. */
export const requestPasswordReset = async (email: string): Promise<void> => {
  if (!emailConfigured) {
    throw new AppError(503, "Password recovery email is not configured", "EMAIL_NOT_CONFIGURED");
  }

  const {
    rows: [user],
  } = await query<Pick<UserRow, "id" | "email"> & QueryResultRow>(
    `SELECT "id", "email" FROM "User" WHERE "email" = $1`,
    [email.toLowerCase()],
  );
  if (!user) return;

  const token = await createPasswordResetToken(user.id);
  try {
    await sendPasswordResetEmail(user.email, token);
  } catch (error) {
    await query(`DELETE FROM "PasswordResetToken" WHERE "tokenHash" = $1`, [hashToken(token)]);
    if (error instanceof AppError) throw error;
    throw new AppError(503, "Password recovery email could not be sent", "EMAIL_DELIVERY_FAILED");
  }
};

/** Valida un token de recuperación y reemplaza la contraseña del usuario. */
export const resetPassword = async (token: string, password: string): Promise<void> => {
  const tokenHash = hashToken(token);
  const {
    rows: [passwordResetToken],
  } = await query<
    { id: string; userId: string; expiresAt: Date; usedAt: Date | null } & QueryResultRow
  >(
    `SELECT "id", "userId", "expiresAt", "usedAt" FROM "PasswordResetToken" WHERE "tokenHash" = $1`,
    [tokenHash],
  );
  const now = new Date();
  if (!passwordResetToken || passwordResetToken.usedAt || passwordResetToken.expiresAt <= now) {
    throw new AppError(400, "Invalid or expired reset link", "INVALID_RESET_TOKEN");
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await withTransaction(async (client) => {
    const consumed = await client.query(
      `UPDATE "PasswordResetToken" SET "usedAt" = $1 WHERE "id" = $2 AND "usedAt" IS NULL AND "expiresAt" > $1 RETURNING "userId"`,
      [now, passwordResetToken.id],
    );
    if (consumed.rowCount !== 1) {
      throw new AppError(400, "Invalid or expired reset link", "INVALID_RESET_TOKEN");
    }
    await client.query(
      `UPDATE "User" SET "passwordHash" = $1, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $2`,
      [passwordHash, passwordResetToken.userId],
    );
    await client.query(
      `UPDATE "Session" SET "revokedAt" = $1 WHERE "userId" = $2 AND "revokedAt" IS NULL`,
      [now, passwordResetToken.userId],
    );
    await client.query(
      `UPDATE "PasswordResetToken" SET "usedAt" = $1 WHERE "userId" = $2 AND "id" <> $3 AND "usedAt" IS NULL`,
      [now, passwordResetToken.userId, passwordResetToken.id],
    );
  });
};
