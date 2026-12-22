import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { buildUserExport } from "@/lib/privacy";
import { rateLimit, getClientIdentifier } from "@/lib/security/rate-limiter";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";

// GET /api/user/export: downloads everything we store about the signed-in user as JSON.
export const dynamic = "force-dynamic";

export async function GET() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await rateLimit(`export:${session.user.id}`, { limit: 5, windowSeconds: 3600 });
  if (!limited.success) {
    return NextResponse.json({ error: "Too many export requests. Try again later." }, { status: 429, headers: { "Retry-After": "3600" } });
  }

  const data = await buildUserExport(session.user.id);
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });

  auditLogger.logSecurity(AuditEventType.DATA_EXPORTED, "User exported their data", {
    userId: session.user.id,
    ipAddress: getClientIdentifier(requestHeaders),
  });

  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="my-data-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
