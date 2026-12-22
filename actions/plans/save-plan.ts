"use server";

import { revalidatePath } from "next/cache";
import { getSession, requirePermission } from "@/lib/auth-helpers";
import { savePlan, archivePlan, type PlanInput } from "@/lib/payments/stripe/plans";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";

export async function savePlanAction(input: PlanInput): Promise<{ error: string } | { success: true; planId: string }> {
  await requirePermission("plan", input.id ? "update" : "create");
  const session = await getSession();

  const result = await savePlan(input);
  if ("error" in result) return result;

  auditLogger.logPayment(input.id ? AuditEventType.PLAN_UPDATED : AuditEventType.PLAN_CREATED, "success", `Plan ${result.plan.name} saved`, {
    userId: session?.user.id,
    resourceId: result.plan.id,
    metadata: { slug: result.plan.slug, prices: result.plan.prices.filter((p) => p.isActive).map((p) => `${p.interval}:${p.amount}`) },
  });
  revalidatePath("/pricing");
  revalidatePath("/plans");
  return { success: true, planId: result.plan.id };
}

export async function archivePlanAction(id: string): Promise<{ error: string } | { success: true }> {
  await requirePermission("plan", "update");
  const session = await getSession();
  const result = await archivePlan(id);
  if ("error" in result) return result;
  auditLogger.logPayment(AuditEventType.PLAN_ARCHIVED, "success", "Plan archived", { userId: session?.user.id, resourceId: id });
  revalidatePath("/pricing");
  revalidatePath("/plans");
  return { success: true };
}
