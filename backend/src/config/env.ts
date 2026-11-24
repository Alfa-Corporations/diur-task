import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().url(),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    ACCESS_TOKEN_TTL: z.enum(["5m", "10m", "15m"]).default("15m"),
    REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(7),
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
    COOKIE_DOMAIN: z.string().optional().default(""),
    FRONTEND_ORIGINS: z.string().default("http://localhost:5173"),
    CORS_ORIGINS: z.string().default("http://localhost:5173"),
    SMTP_HOST: z.string().optional().default(""),
    SMTP_PORT: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),
    SMTP_USER: z.string().optional().default(""),
    SMTP_PASSWORD: z.string().optional().default(""),
    SMTP_FROM: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.string().email().optional(),
    ),
    AI_PROVIDER: z.enum(["none", "openai", "anthropic"]).default("none"),
    AI_API_KEY: z.string().optional().default(""),
    AI_MODEL: z.string().optional().default(""),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
  })
  .superRefine((env, context) => {
    if (env.COOKIE_SAME_SITE === "none" && !env.COOKIE_SECURE) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["COOKIE_SECURE"],
        message: "COOKIE_SECURE must be true when COOKIE_SAME_SITE is none",
      });
    }
    if (
      env.NODE_ENV === "production" &&
      (!env.COOKIE_SECURE || env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["COOKIE_SECURE"],
        message: "Production requires secure cookies and distinct JWT secrets",
      });
    }
    if (
      Boolean(
        env.SMTP_HOST || env.SMTP_PORT || env.SMTP_USER || env.SMTP_PASSWORD || env.SMTP_FROM,
      ) &&
      (!env.SMTP_HOST ||
        !env.SMTP_PORT ||
        !env.SMTP_FROM ||
        Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD))
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SMTP_HOST"],
        message: "Configure SMTP host, port, sender and both authentication fields together",
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration", parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsedEnv.data;
export const corsOrigins = new Set(
  env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);
