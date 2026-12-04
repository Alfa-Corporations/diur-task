import nodemailer from "nodemailer";
import { emailConfigured, env } from "../config/env.js";
import { AppError } from "./errors.js";

/** Envía por correo el enlace de recuperación de contraseña. */
export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const origin = env.FRONTEND_ORIGINS.split(",")[0]?.trim() || new URL(env.HOST).origin;
  if (!emailConfigured || !origin) {
    throw new AppError(503, "Password recovery email is not configured", "EMAIL_NOT_CONFIGURED");
  }

  const isGmailConfigured = Boolean(env.G_NAME && env.G_PASSWORD);
  const transport = nodemailer.createTransport(
    isGmailConfigured
      ? {
          host: "smtp.gmail.com",
          port: 465,
          secure: true,
          auth: { user: env.G_NAME, pass: env.G_PASSWORD },
        }
      : {
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_PORT === 465,
          ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
        },
  );
  const resetUrl = new URL("/reset-password", origin);
  resetUrl.searchParams.set("token", token);
  try {
    await transport.sendMail({
      from: env.SMTP_FROM || env.G_NAME,
      to: email,
      subject: "Restablece tu contraseña de DIUR TASK",
      text: `Usa este enlace para restablecer tu contraseña (válido por 1 hora): ${resetUrl.toString()}`,
    });
  } catch {
    throw new AppError(503, "Password recovery email could not be sent", "EMAIL_DELIVERY_FAILED");
  } finally {
    transport.close();
  }
}
