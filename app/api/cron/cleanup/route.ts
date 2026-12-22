import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Housekeeping, meant to run daily from any scheduler (Coolify scheduled task, host cron, GitHub Actions):
//   curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://your.app/api/cron/cleanup
// Disabled (404) until CRON_SECRET is set.
export const dynamic = "force-dynamic";

const DAY = 24 * 60 * 60 * 1000;

function authorized(request: Request, secret: string) {
  const given = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(secret).digest();
  return crypto.timingSafeEqual(a, b);
}

async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!authorized(request, secret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = Date.now();
  const logDays = parseInt(process.env.LOG_RETENTION_DAYS || "90");

  const [rateLimits, verifications, sessions, unverifiedUsers, logs] = await Promise.all([
    prisma.rateLimit.deleteMany({ where: { lastRequest: { lt: BigInt(now - DAY) } } }),
    prisma.verification.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }),
    prisma.session.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }),
    // Abandoned sign-ups: never verified, older than a week (admin-created users are always verified)
    prisma.user.deleteMany({ where: { emailVerified: false, isAdmin: false, createdAt: { lt: new Date(now - 7 * DAY) } } }),
    prisma.log.deleteMany({ where: { createdAt: { lt: new Date(now - logDays * DAY) } } }),
  ]);

  return NextResponse.json({
    ok: true,
    deleted: {
      rateLimits: rateLimits.count,
      verifications: verifications.count,
      sessions: sessions.count,
      unverifiedUsers: unverifiedUsers.count,
      logs: logs.count,
    },
  });
}

export const POST = run;
export const GET = run;
