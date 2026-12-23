import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyUnsubscribe } from "@/lib/email/unsubscribe";

// POST /api/unsubscribe?u=<userId>&t=<token>: used by the button on /unsubscribe and by the
// one-click List-Unsubscribe header. Never GET: mail scanners open links and must not unsubscribe anyone.
export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const u = searchParams.get("u") ?? "";
  const t = searchParams.get("t") ?? "";
  if (!u || !t || !verifyUnsubscribe(u, t)) {
    return NextResponse.json({ error: "Invalid link" }, { status: 400 });
  }
  await prisma.user.updateMany({ where: { id: u }, data: { marketingEmails: false } });
  return NextResponse.redirect(new URL("/unsubscribe?done=1", request.url), 303);
}
