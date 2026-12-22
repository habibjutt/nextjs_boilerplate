"use server";

import { revalidatePath } from "next/cache";
import { getSession, requirePermission } from "@/lib/auth-helpers";
import { applyEmailEdit, previewEmail } from "@/lib/email/admin";
import { getEmailDef } from "@/lib/email/registry";
import { resetOverrides } from "@/lib/email/store";
import { sendMail } from "@/lib/email-provider";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";

type Result = { success: true } | { error: string; errors?: Record<string, string> };

const audit = (eventType: AuditEventType, userId: string, key: string, message: string) =>
  auditLogger.log({ eventType, status: "success", message, userId, resourceType: "email", resourceId: key });

/** Saves the on/off switch and/or the edited texts of one email. */
export async function saveEmailAction(key: string, input: { enabled?: boolean; overrides?: Record<string, string> }): Promise<Result> {
  await requirePermission("email", "update");
  const session = await getSession();
  const userId = session?.user.id ?? "";

  const result = await applyEmailEdit(key, input, userId);
  if (!result.ok) return { error: result.error, errors: result.errors };

  if (input.enabled !== undefined) audit(AuditEventType.EMAIL_TEMPLATE_TOGGLED, userId, key, `Email "${key}" switched ${input.enabled ? "on" : "off"}`);
  if (input.overrides) audit(AuditEventType.EMAIL_TEMPLATE_UPDATED, userId, key, `Email "${key}" text edited`);
  revalidatePath("/emails");
  return { success: true };
}

/** Back to the default texts; the switch stays as it is. */
export async function resetEmailAction(key: string): Promise<Result> {
  await requirePermission("email", "update");
  if (!getEmailDef(key)) return { error: "Unknown email" };
  const session = await getSession();
  const userId = session?.user.id ?? "";

  await resetOverrides(key, userId);
  audit(AuditEventType.EMAIL_TEMPLATE_RESET, userId, key, `Email "${key}" reset to the default text`);
  revalidatePath("/emails");
  return { success: true };
}

export async function previewEmailAction(key: string, parts: Record<string, string>) {
  await requirePermission("email", "read");
  if (!getEmailDef(key)) return { error: "Unknown email" };
  return previewEmail(key, parts);
}

/** Sends the email as it is being edited, with sample data, to the signed in admin only. Ignores the on/off switch. */
export async function sendTestEmailAction(key: string, parts: Record<string, string>): Promise<{ success: true; to: string } | { error: string }> {
  await requirePermission("email", "update");
  if (!getEmailDef(key)) return { error: "Unknown email" };
  const session = await getSession();
  const to = session?.user.email;
  if (!to) return { error: "Your account has no email address" };

  const { subject, html } = previewEmail(key, parts);
  try {
    await sendMail({ to, subject: `[Test] ${subject}`, html });
  } catch (error) {
    return { error: `Could not send the test email: ${error instanceof Error ? error.message : "unknown error"}` };
  }
  return { success: true, to };
}
