import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getFeatures } from "@/lib/features";
import { findReport } from "@/lib/admin/reports";
import { parseRange, reportFilename } from "@/lib/admin/report-range";
import { CSV_BOM } from "@/lib/csv";
import { rateLimit, getClientIdentifier } from "@/lib/security/rate-limiter";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";

// GET /api/admin/reports/[key]?from=YYYY-MM-DD&to=YYYY-MM-DD: downloads one report as CSV.
// Reports hold personal data, so it needs the report.export permission and every download is logged.
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await hasPermission(session.user.id, "report", "export"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { key } = await params;
  const report = findReport(key);
  if (!report) return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  if (report.feature && !(await getFeatures())[report.feature]) {
    return NextResponse.json({ error: "This report is switched off" }, { status: 404 });
  }

  const url = new URL(request.url);
  const range = parseRange(url.searchParams.get("from") ?? "", url.searchParams.get("to") ?? "");
  if (!range.ok) return NextResponse.json({ error: range.error }, { status: 400 });

  const limited = await rateLimit(`report:${session.user.id}`, { limit: 30, windowSeconds: 3600 });
  if (!limited.success) {
    return NextResponse.json({ error: "Too many downloads. Try again later." }, { status: 429, headers: { "Retry-After": "3600" } });
  }

  const { csv, rows, truncated } = await report.build({ gte: range.gte, lte: range.lte });

  auditLogger.logSecurity(AuditEventType.DATA_EXPORTED, `Admin exported report "${report.key}"`, {
    userId: session.user.id,
    ipAddress: getClientIdentifier(requestHeaders),
    metadata: { report: report.key, rows, truncated, from: url.searchParams.get("from") || null, to: url.searchParams.get("to") || null },
  });

  const filename = reportFilename(report.key, url.searchParams.get("from") || undefined, url.searchParams.get("to") || undefined);
  return new NextResponse(CSV_BOM + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      // The page reads these to say how many rows came back
      "X-Report-Rows": String(rows),
      "X-Report-Truncated": String(truncated),
    },
  });
}
