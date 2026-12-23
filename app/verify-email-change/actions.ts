"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const to = (status: "success" | "expired" | "invalid") => `/verify-email-change?status=${status}`;

/**
 * Runs only when the person presses "Confirm" (POST). Opening the emailed link just shows the button,
 * so mail scanners and link previews cannot use up the token.
 */
export async function confirmEmailChange(formData: FormData) {
  const token = formData.get("token");
  if (typeof token !== "string" || !token) redirect(to("invalid"));

  const request = await prisma.emailChangeRequest.findUnique({ where: { token } });
  if (!request) redirect(to("invalid"));

  if (request.expiresAt < new Date()) {
    await prisma.emailChangeRequest.delete({ where: { id: request.id } }).catch(() => {});
    redirect(to("expired"));
  }

  // The address could have been taken since the request was made
  const taken = await prisma.user.findUnique({ where: { email: request.newEmail }, select: { id: true } });
  if (taken && taken.id !== request.userId) {
    await prisma.emailChangeRequest.delete({ where: { id: request.id } }).catch(() => {});
    redirect(to("invalid"));
  }

  let done = false;
  try {
    // One transaction: the delete fails if a second click already used the token, and then nothing changes.
    // All sessions go too, so anyone who had the old login must sign in again.
    await prisma.$transaction([
      prisma.emailChangeRequest.delete({ where: { id: request.id } }),
      prisma.user.update({ where: { id: request.userId }, data: { email: request.newEmail, emailVerified: true } }),
      prisma.session.deleteMany({ where: { userId: request.userId } }),
    ]);
    done = true;
  } catch (error) {
    console.error("Email change confirm failed:", error);
  }
  redirect(to(done ? "success" : "invalid"));
}
