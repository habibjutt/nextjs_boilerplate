import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { rateLimit } from "./security/rate-limiter";

export interface ApiKeyUser {
  keyId: string;
  user: { id: string; name: string; email: string };
}

/**
 * Authenticates `Authorization: Bearer sk_live_...` against the ApiKey table (SHA-256 hash lookup,
 * revoked/expired keys rejected). Returns the key owner, or a ready-to-return error response.
 * Applies a per-key limit (API_RATE_LIMIT_PER_MINUTE, default 60).
 *
 *   const auth = await authenticateApiKey(request);
 *   if (auth instanceof NextResponse) return auth;
 */
export async function authenticateApiKey(request: Request): Promise<ApiKeyUser | NextResponse> {
  const unauthorized = () =>
    NextResponse.json({ error: "Invalid or missing API key" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(sk_live_[a-f0-9]+)$/i)?.[1];
  if (!token) return unauthorized();

  const key = await prisma.apiKey.findUnique({
    where: { keyHash: crypto.createHash("sha256").update(token).digest("hex") },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!key || key.revokedAt || (key.expiresAt && key.expiresAt < new Date())) return unauthorized();

  const limit = parseInt(process.env.API_RATE_LIMIT_PER_MINUTE || "60");
  const limited = await rateLimit(`api-key:${key.id}`, { limit, windowSeconds: 60 });
  if (!limited.success) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  // Touch lastUsedAt at most once a minute to avoid a write per request
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60_000) {
    prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  }

  return { keyId: key.id, user: key.user };
}
