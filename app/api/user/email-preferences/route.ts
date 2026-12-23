import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

// PATCH /api/user/email-preferences { marketingEmails: boolean }. Transactional emails have no switch.
export async function PATCH(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { marketingEmails } = await request.json().catch(() => ({}));
  if (typeof marketingEmails !== "boolean") {
    return NextResponse.json({ error: "marketingEmails must be true or false" }, { status: 400 });
  }

  await prisma.user.update({ where: { id: session.user.id }, data: { marketingEmails } });
  auditLogger.log({
    eventType: AuditEventType.MARKETING_EMAILS_CHANGED,
    userId: session.user.id,
    status: "success",
    message: `Marketing emails turned ${marketingEmails ? "on" : "off"}`,
    resourceType: "user",
    resourceId: session.user.id,
  });
  return NextResponse.json({ success: true, marketingEmails });
}
