/**
 * Postgres-backed fixed-window rate limiter for app routes and server actions
 * (better-auth rate-limits its own /api/auth/* endpoints, see lib/auth.ts).
 * Counters live in the "RateLimit" table, so they are shared across instances and restarts.
 */
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

export interface RateLimitConfig {
  /** Max requests allowed in the window */
  limit: number;
  /** Window size in seconds */
  windowSeconds: number;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  /** Epoch ms when the current window ends */
  resetAt: number;
}

export async function rateLimit(
  identifier: string,
  config: RateLimitConfig = { limit: 10, windowSeconds: 60 }
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = config.windowSeconds * 1000;
  // "app:" prefix keeps these keys apart from better-auth's own rows
  const key = `app:${identifier}`;

  try {
    // One atomic statement: start a new window if the old one expired, else increment
    const [row] = await prisma.$queryRaw<{ count: number; lastRequest: bigint }[]>`
      INSERT INTO "RateLimit" ("id", "key", "count", "lastRequest")
      VALUES (${randomUUID()}, ${key}, 1, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."lastRequest" <= ${now - windowMs} THEN 1 ELSE "RateLimit"."count" + 1 END,
        "lastRequest" = CASE WHEN "RateLimit"."lastRequest" <= ${now - windowMs} THEN ${now} ELSE "RateLimit"."lastRequest" END
      RETURNING "count", "lastRequest"`;

    return {
      success: row.count <= config.limit,
      limit: config.limit,
      remaining: Math.max(config.limit - row.count, 0),
      resetAt: Number(row.lastRequest) + windowMs,
    };
  } catch (error) {
    // Fail open: a database hiccup must not lock every user out
    console.error("[rate-limit] check failed, allowing request:", error);
    return { success: true, limit: config.limit, remaining: config.limit, resetAt: now + windowMs };
  }
}

/** Rate limiter factory: `const check = createRateLimitMiddleware(10, 3600_000); await check(key)` */
export function createRateLimitMiddleware(maxRequests = 10, windowMs = 60 * 1000) {
  return async (identifier: string) => {
    const r = await rateLimit(identifier, {
      limit: maxRequests,
      windowSeconds: Math.ceil(windowMs / 1000),
    });
    return { allowed: r.success, remaining: r.remaining, resetAt: r.resetAt };
  };
}

/**
 * Client IP behind a reverse proxy. Clients can put anything at the START of X-Forwarded-For,
 * but each trusted proxy appends the address it saw, so count from the END.
 * TRUSTED_PROXY_HOPS = number of proxies in front of the app (default 1, e.g. Traefik/Coolify/nginx).
 * Set 0 when the app is exposed directly: forwarded headers are then ignored entirely.
 */
export function getClientIdentifier(headers: Headers, fallback = "unknown"): string {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 1);
  if (!(hops > 0)) return fallback;

  const forwarded = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  if (forwarded?.length) return forwarded[Math.max(forwarded.length - hops, 0)];

  return headers.get("x-real-ip") || fallback;
}
