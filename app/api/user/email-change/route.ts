import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EmailService } from "@/lib/email-service";
import { appConfig } from "@/lib/config";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { verifyPassword } from "better-auth/crypto";
import { rateLimit } from "@/lib/security/rate-limiter";

const EMAIL_CHANGE_TOKEN_EXPIRY_HOURS = 24;
// A user without a password (Google only) must have signed in recently instead
const FRESH_SESSION_MINUTES = 15;
// Same answer whether or not the address is free, so this cannot be used to find out who has an account
const ACCEPTED_MESSAGE =
  "If this address can be used, we sent a verification email to it. Please check your inbox to complete the change.";

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 3 requests per hour per user: each call sends two emails
    const limited = await rateLimit(`email-change:${session.user.id}`, { limit: 3, windowSeconds: 3600 });
    if (!limited.success) {
      return NextResponse.json(
        { error: "Too many email change requests. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(Math.max(Math.ceil((limited.resetAt - Date.now()) / 1000), 1)) },
        }
      );
    }

    const body = await request.json();
    const { newEmail, currentPassword } = body;

    if (!newEmail) {
      return NextResponse.json(
        { error: "New email is required" },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    const normalizedEmail = newEmail.trim().toLowerCase();

    if (normalizedEmail === session.user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "New email must be different from current email" },
        { status: 400 }
      );
    }

    // Prove it is the owner, not only someone holding a stolen session: password, or a fresh sign in without one
    const credential = await prisma.account.findFirst({
      where: { userId: session.user.id, providerId: "credential", password: { not: null } },
      select: { password: true },
    });
    if (credential?.password) {
      const ok = typeof currentPassword === "string" && currentPassword !== "" &&
        (await verifyPassword({ hash: credential.password, password: currentPassword }));
      if (!ok) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 403 });
      }
    } else if (Date.now() - new Date(session.session.createdAt).getTime() > FRESH_SESSION_MINUTES * 60 * 1000) {
      return NextResponse.json({ error: "Please sign in again, then change your email." }, { status: 403 });
    }

    // Taken address: do nothing, but answer exactly like a success
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existingUser) {
      return NextResponse.json({ success: true, message: ACCEPTED_MESSAGE });
    }

    // Invalidate any previous pending requests for this user
    await prisma.emailChangeRequest.deleteMany({
      where: { userId: session.user.id },
    });

    // Generate secure token
    const token = crypto.randomBytes(32).toString("hex");

    // Create email change request
    await prisma.emailChangeRequest.create({
      data: {
        userId: session.user.id,
        newEmail: normalizedEmail,
        token,
        expiresAt: new Date(
          Date.now() + EMAIL_CHANGE_TOKEN_EXPIRY_HOURS * 60 * 60 * 1000
        ),
      },
    });

    const verificationUrl = `${appConfig.url}/verify-email-change?token=${token}`;
    const emailService = new EmailService();
    const userName = session.user.name || session.user.email.split("@")[0];

    // Send verification email to NEW address
    await emailService.sendEmail({
      type: "email_change_verification",
      recipients: [normalizedEmail],
      data: {
        recipientEmail: normalizedEmail,
        recipientName: userName,
        newEmail: normalizedEmail,
        verificationUrl,
        expiryHours: EMAIL_CHANGE_TOKEN_EXPIRY_HOURS,
      },
    });

    // Send notification to OLD address
    await emailService.sendEmail({
      type: "email_change_notification",
      recipients: [session.user.email],
      data: {
        recipientEmail: session.user.email,
        recipientName: userName,
        newEmail: normalizedEmail,
      },
    });

    return NextResponse.json({ success: true, message: ACCEPTED_MESSAGE });
  } catch (error) {
    console.error("Email change request error:", error);
    return NextResponse.json(
      { error: "Failed to process email change request" },
      { status: 500 }
    );
  }
}
