import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { PlanForm, type PlanFormInitial } from "@/components/plan-form";

export const dynamic = "force-dynamic";

export default async function EditPlanPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("plan", "update");
  const { id } = await params;
  const plan = await prisma.plan.findUnique({ where: { id }, include: { prices: { where: { isActive: true } } } });
  if (!plan) notFound();

  const initial: PlanFormInitial = {
    id: plan.id,
    name: plan.name,
    slug: plan.slug,
    description: plan.description ?? "",
    sortOrder: plan.sortOrder,
    isPopular: plan.isPopular,
    isActive: plan.isActive,
    isFree: plan.isFree,
    trialDays: plan.trialDays,
    marketingFeatures: plan.marketingFeatures,
    entitlements: plan.entitlements,
    trialEntitlements: plan.trialEntitlements,
    monthlyAmount: plan.prices.find((p) => p.interval === "month")?.amount ?? null,
    yearlyAmount: plan.prices.find((p) => p.interval === "year")?.amount ?? null,
  };
  return <PlanForm initial={initial} />;
}
