import { Prisma, type Plan, type PlanPrice } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { appConfig } from "@/lib/config";
import { parseEntitlements, parseOverrides } from "@/lib/entitlements/catalog";
import { stripe, isStripeEnabled } from "./config";

export const LIVE_STATUSES = ["trialing", "active", "past_due"];
const INTERVALS = ["month", "year"] as const;
type Interval = (typeof INTERVALS)[number];

// Stripe's minimum charge is 50 cents
const amountSchema = z.number().int().min(50, "Minimum price is $0.50").max(99_999_999).nullable();

export const planInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Name is required").max(60),
  slug: z.string().trim().max(60).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: lowercase letters, numbers and dashes only"),
  description: z.string().trim().max(300).nullable().optional(),
  isPopular: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
  trialDays: z.number().int().min(0, "Trial days cannot be negative").max(730),
  marketingFeatures: z.array(z.string().trim().min(1).max(120)).max(20),
  entitlements: z.unknown(),
  trialEntitlements: z.unknown().nullable().optional(),
  monthlyAmount: amountSchema,
  yearlyAmount: amountSchema,
});
export type PlanInput = z.input<typeof planInputSchema>;

export type PlanWithPrices = Plan & { prices: PlanPrice[] };
export type SavePlanResult = { plan: PlanWithPrices } | { error: string };

/** Undo what a failed save created in Stripe, so no orphan price stays purchasable. */
async function rollbackStripe(created: { productId?: string; priceIds: string[] }) {
  await Promise.allSettled([
    ...created.priceIds.map((id) => stripe.prices.update(id, { active: false })),
    ...(created.productId ? [stripe.products.update(created.productId, { active: false })] : []),
  ]);
}

/**
 * Create or update a plan and keep Stripe in step. Stripe is written first, the database second,
 * in one transaction. If the database step fails, what was created in Stripe is archived again.
 *
 * Stripe prices are immutable: a changed amount creates a new price, the old PlanPrice is deactivated
 * and its Stripe price archived. Existing subscribers stay on the old price row until they change plan.
 */
export async function savePlan(raw: unknown, db: typeof prisma = prisma): Promise<SavePlanResult> {
  const parsed = planInputSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid plan" };
  const input = parsed.data;

  const existing = input.id
    ? await db.plan.findUnique({ where: { id: input.id }, include: { prices: true } })
    : null;
  if (input.id && !existing) return { error: "Plan not found" };

  const clash = await db.plan.findFirst({
    where: { slug: input.slug, ...(existing ? { id: { not: existing.id } } : {}) },
  });
  if (clash) return { error: "Another plan already uses this slug" };

  const entitlements = parseEntitlements(input.entitlements);
  const trialEntitlements = input.trialEntitlements == null ? null : parseOverrides(input.trialEntitlements);
  const description = input.description?.trim() || null;

  // The Free plan: no prices, no trial, always active, never touches Stripe. Only content can change.
  if (existing?.isFree) {
    const plan = await db.plan.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        description,
        marketingFeatures: input.marketingFeatures,
        entitlements: entitlements as Prisma.InputJsonValue,
      },
      include: { prices: true },
    });
    return { plan };
  }

  if (input.sortOrder < 1) return { error: "Sort order must be 1 or higher (0 is the Free plan)" };

  const wanted: Record<Interval, number | null> = { month: input.monthlyAmount, year: input.yearlyAmount };
  const changes = INTERVALS.map((interval) => ({
    interval,
    want: wanted[interval],
    cur: existing?.prices.find((p) => p.interval === interval && p.isActive),
  }));
  const needsNewPrice = changes.filter((c) => c.want != null && c.cur?.amount !== c.want);
  if (needsNewPrice.length && !isStripeEnabled) {
    return { error: "Stripe is not configured. Add your Stripe keys to set prices." };
  }

  // Removing every price of a plan that people are paying for would strand them
  if (existing && input.isActive && changes.every((c) => c.want == null) && existing.prices.some((p) => p.isActive)) {
    const live = await db.subscription.count({
      where: { planId: existing.id, status: { in: LIVE_STATUSES } },
    });
    if (live > 0) {
      return { error: `${live} customer(s) are subscribed to this plan. Archive it instead of removing all its prices.` };
    }
  }

  const created: { productId?: string; priceIds: string[] } = { priceIds: [] };
  const toDeactivate: PlanPrice[] = [];
  const toCreate: { interval: Interval; amount: number; stripePriceId: string }[] = [];
  let productId = existing?.stripeProductId ?? null;

  try {
    if (isStripeEnabled) {
      const meta = { source: appConfig.name, plan_slug: input.slug };
      if (productId) {
        await stripe.products.update(productId, { name: input.name, description: description ?? "", metadata: meta });
      } else if (needsNewPrice.length) {
        const product = await stripe.products.create({
          name: input.name,
          description: description ?? undefined,
          metadata: meta,
        });
        productId = product.id;
        created.productId = product.id;
      }
    }
    for (const c of changes) {
      if (c.want == null) {
        if (c.cur) toDeactivate.push(c.cur);
        continue;
      }
      if (c.cur?.amount === c.want) continue;
      const price = await stripe.prices.create({
        product: productId!,
        unit_amount: c.want,
        currency: "usd",
        recurring: { interval: c.interval },
        metadata: { source: appConfig.name, plan_slug: input.slug },
      });
      created.priceIds.push(price.id);
      toCreate.push({ interval: c.interval, amount: c.want, stripePriceId: price.id });
      if (c.cur) toDeactivate.push(c.cur);
    }
  } catch (e) {
    await rollbackStripe(created);
    console.error("[plans] Stripe error while saving plan:", e);
    return { error: `Stripe rejected the change: ${e instanceof Error ? e.message : "unknown error"}` };
  }

  let plan: PlanWithPrices;
  try {
    plan = await db.$transaction(async (tx) => {
      const data = {
        name: input.name,
        slug: input.slug,
        description,
        sortOrder: input.sortOrder,
        isPopular: input.isPopular,
        isActive: input.isActive,
        trialDays: input.trialDays,
        marketingFeatures: input.marketingFeatures,
        entitlements: entitlements as Prisma.InputJsonValue,
        trialEntitlements: trialEntitlements === null ? Prisma.JsonNull : (trialEntitlements as Prisma.InputJsonValue),
        stripeProductId: productId,
      };
      const saved = existing
        ? await tx.plan.update({ where: { id: existing.id }, data })
        : await tx.plan.create({ data });
      if (toDeactivate.length) {
        await tx.planPrice.updateMany({ where: { id: { in: toDeactivate.map((p) => p.id) } }, data: { isActive: false } });
      }
      for (const c of toCreate) {
        await tx.planPrice.create({
          data: { planId: saved.id, interval: c.interval, amount: c.amount, currency: "usd", stripePriceId: c.stripePriceId },
        });
      }
      return tx.plan.findUniqueOrThrow({ where: { id: saved.id }, include: { prices: true } });
    });
  } catch (e) {
    await rollbackStripe(created);
    console.error("[plans] Database error while saving plan:", e);
    return { error: "Could not save the plan. Nothing was changed." };
  }

  // Old prices stop being purchasable. Subscribers on them are not affected. Failure here is harmless.
  if (isStripeEnabled) {
    await Promise.allSettled(toDeactivate.map((p) => stripe.prices.update(p.stripePriceId, { active: false })));
  }
  return { plan };
}

/** Archive hides a plan from the pricing page and checkout. Current subscribers keep it. The Free plan cannot be archived. */
export async function archivePlan(id: string): Promise<{ ok: true } | { error: string }> {
  const plan = await prisma.plan.findUnique({ where: { id } });
  if (!plan) return { error: "Plan not found" };
  if (plan.isFree) return { error: "The Free plan cannot be archived" };
  await prisma.plan.update({ where: { id }, data: { isActive: false } });
  return { ok: true };
}

/** Admin list: every plan with its prices and how many customers are on it. */
export async function getPlansForAdmin() {
  const plans = await prisma.plan.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { prices: { orderBy: [{ interval: "asc" }, { createdAt: "desc" }] } },
  });
  const counts = await prisma.subscription.groupBy({
    by: ["planId"],
    where: { status: { in: LIVE_STATUSES } },
    _count: { _all: true },
  });
  const byPlan = new Map(counts.map((c) => [c.planId, c._count._all]));
  return plans.map((p) => ({ ...p, subscribers: byPlan.get(p.id) ?? 0 }));
}
