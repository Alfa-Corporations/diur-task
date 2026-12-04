import "dotenv/config";
import { createHmac } from "node:crypto";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DB_NAME: z.string().min(1),
    DB_HOST: z.string().min(1),
    DB_PASSWORD: z.string(),
    DB_PORT: z.coerce.number().int().positive(),
    DB_USER: z.string().min(1),
    PORT: z.coerce.number().int().positive().default(1811),
    HOST: z.string().url(),
    SECRET_KEY: z.string().min(16),
    ACCESS_TOKEN_TTL: z.enum(["5m", "10m", "15m"]).default("15m"),
    REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(7),
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
    COOKIE_DOMAIN: z.string().optional().default(""),
    CORS_ORIGINS: z.string().optional(),
    FRONTEND_ORIGINS: z.string().optional().default(""),
    SMTP_HOST: z.string().optional().default(""),
    SMTP_PORT: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),
    SMTP_USER: z.string().optional().default(""),
    SMTP_PASSWORD: z.string().optional().default(""),
    G_NAME: z.union([z.string().email(), z.literal("")]).default(""),
    G_PASSWORD: z.string().optional().default(""),
    AWS_ACCESS_KEY_ID: z.string().optional().default(""),
    AWS_SECRET_ACCESS_KEY: z.string().optional().default(""),
    AWS_BUCKET_NAME: z.string().optional().default(""),
    AWS_REGION: z.string().default("us-east-1"),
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
  .superRefine((config, context) => {
    if (Boolean(config.G_NAME) !== Boolean(config.G_PASSWORD)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["G_PASSWORD"],
        message: "Configure both G_NAME and G_PASSWORD to enable Gmail",
      });
    }
    if (config.COOKIE_SAME_SITE === "none" && !config.COOKIE_SECURE) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["COOKIE_SECURE"],
        message: "COOKIE_SECURE must be true when COOKIE_SAME_SITE is none",
      });
    }
    if (config.NODE_ENV === "production" && !config.COOKIE_SECURE) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["COOKIE_SECURE"],
        message: "Production requires secure cookies",
      });
    }
    if (
      Boolean(
        config.SMTP_HOST ||
        config.SMTP_PORT ||
        config.SMTP_USER ||
        config.SMTP_PASSWORD ||
        config.SMTP_FROM,
      ) &&
      (!config.SMTP_HOST ||
        !config.SMTP_PORT ||
        !config.SMTP_FROM ||
        Boolean(config.SMTP_USER) !== Boolean(config.SMTP_PASSWORD))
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
export const emailConfigured = Boolean(
  (env.G_NAME && env.G_PASSWORD) || (env.SMTP_HOST && env.SMTP_PORT && env.SMTP_FROM),
);
export const jwtAccessSecret = createHmac("sha256", env.SECRET_KEY)
  .update("diur-task:access-token")
  .digest("hex");
export const corsOrigins = new Set(
  [
    env.HOST,
    "http://localhost:5173",
    "https://diur-task.web.app",
    ...(env.CORS_ORIGINS ?? "").split(","),
    ...env.FRONTEND_ORIGINS.split(","),
  ]
    .map((origin) => origin.trim())
    .filter(Boolean),
);
