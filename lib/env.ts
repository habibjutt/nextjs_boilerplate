import { z } from "zod";

// Single list of every variable the app reads. lib/env.test.ts fails when this and .env.example drift apart.
// Validated once at server start by instrumentation.ts. Add a new variable here AND to .env.example.
const text = z.string().optional();
const url = z.string().url().optional();
const flag = z.enum(["true", "false"]).optional();

export const envSchema = z.object({
  // App
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_NAME: text,
  NEXT_PUBLIC_APP_DESCRIPTION: text,
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_COMPANY_NAME: text,
  NEXT_PUBLIC_COMPANY_ADDRESS: text,
  NEXT_PUBLIC_TWITTER_URL: text,
  NEXT_PUBLIC_GITHUB_URL: text,
  NEXT_PUBLIC_LINKEDIN_URL: text,
  FEATURE_BLOG: flag,
  FEATURE_ORGANIZATIONS: flag,
  FEATURE_API_KEYS: flag,
  NEXT_PUBLIC_ENABLE_TWO_FACTOR: flag,
  NEXT_PUBLIC_ENABLE_EMAIL_VERIFICATION: flag,
  NEXT_PUBLIC_ENABLE_STRIPE: flag,
  ADMIN_NAME: text,
  ADMIN_EMAIL: text,
  ADMIN_PASSWORD: text,

  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Auth
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: url,
  TRUSTED_ORIGINS: z
    .string()
    .refine((v) => v.split(",").every((o) => !o.trim() || URL.canParse(o.trim())), "must be a comma list of full URLs, like https://www.example.com")
    .optional(),
  TRUSTED_PROXY_HOPS: text,
  TRUSTED_PROXIES: text,
  GOOGLE_CLIENT_ID: text,
  GOOGLE_CLIENT_SECRET: text,
  TURNSTILE_SITE_KEY: text,
  TURNSTILE_SECRET_KEY: text,

  // Stripe
  STRIPE_SECRET_KEY: text,
  STRIPE_WEBHOOK_SECRET: text,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: text,
  STRIPE_PORTAL_CONFIGURATION_ID: text,

  // Email
  EMAIL_PROVIDER: z.enum(["smtp", "resend", "none"]).optional(),
  RESEND_API_KEY: text,
  SMTP_HOST: text,
  SMTP_PORT: z.string().regex(/^\d+$/, "must be a port number").optional(),
  SMTP_USER: text,
  SMTP_PASSWORD: text,
  SMTP_SECURE: flag,
  EMAIL_FROM: text,
  SUPPORT_EMAIL: text,

  // Image storage (S3 compatible, Cloudflare R2, ...)
  S3_BUCKET: text,
  S3_ACCESS_KEY_ID: text,
  S3_SECRET_ACCESS_KEY: text,
  S3_REGION: text,
  S3_ENDPOINT: url,
  S3_PUBLIC_URL: url,

  // Jobs, limits, AI, analytics
  CRON_SECRET: text,
  LOG_RETENTION_DAYS: text,
  API_RATE_LIMIT_PER_MINUTE: text,
  AI_MODEL: text,
  OPENAI_API_KEY: text,
  ANTHROPIC_API_KEY: text,
  NEXT_PUBLIC_POSTHOG_KEY: text,
  NEXT_PUBLIC_POSTHOG_HOST: text,
  NEXT_PUBLIC_PLAUSIBLE_DOMAIN: text,
  NEXT_PUBLIC_GA_MEASUREMENT_ID: text,
});

export type Env = z.infer<typeof envSchema>;

/** Returns the checked variables, or throws one error that lists every problem. An empty value counts as not set. */
export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const set = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== "" && v !== undefined));
  const parsed = envSchema.safeParse(set);
  if (parsed.success) return parsed.data;

  const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment variables:\n${problems}\n\nFix your .env (see .env.example) or the host's environment settings.`);
}
