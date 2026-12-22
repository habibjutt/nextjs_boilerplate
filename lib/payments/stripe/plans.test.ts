import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import { getEffectivePlan } from "@/lib/entitlements";
import { stripe, isStripeEnabled } from "./config";
import { savePlan, type PlanInput } from "./plans";

// Integration test: real Stripe test mode + local database. Skipped without Stripe keys.
const opts = { skip: !isStripeEnabled && "STRIPE_SECRET_KEY not set" };
const slug = `test-plan-${Date.now()}`;
const base: PlanInput = {
  name: "Test Plan",
  slug,
  description: "created by plans.test.ts",
  isPopular: false,
  isActive: true,
  sortOrder: 500,
  trialDays: 14,
  marketingFeatures: ["one", "two"],
  entitlements: { csv_export: true, projects: 50 },
  trialEntitlements: { projects: 5 },
  monthlyAmount: 1900,
  yearlyAmount: 19000,
};
let planId = "";
let userId = "";
let productId: string | null = null;

after(async () => {
  if (userId) {
    await prisma.subscription.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  }
  if (planId) {
    await prisma.planPrice.deleteMany({ where: { planId } });
    await prisma.plan.delete({ where: { id: planId } }).catch(() => {});
  }
  if (productId && isStripeEnabled) await stripe.products.update(productId, { active: false }).catch(() => {});
  await prisma.$disconnect();
});

test("creates a plan with a monthly and a yearly price in Stripe and the database", opts, async () => {
  const res = await savePlan(base);
  assert.ok("plan" in res, "error" in res ? res.error : "");
  planId = res.plan.id;
  productId = res.plan.stripeProductId;
  assert.equal(res.plan.prices.filter((p) => p.isActive).length, 2);
  const monthly = res.plan.prices.find((p) => p.interval === "month")!;
  const sp = await stripe.prices.retrieve(monthly.stripePriceId);
  assert.equal(sp.unit_amount, 1900);
  assert.equal(sp.currency, "usd");
  assert.equal(sp.recurring?.interval, "month");
});

test("a price change adds a new price, archives the old one, and subscribers keep the old one", opts, async () => {
  const before = await prisma.planPrice.findMany({ where: { planId } });
  const oldMonthly = before.find((p) => p.interval === "month")!;
  const yearly = before.find((p) => p.interval === "year")!;
  const user = await prisma.user.create({ data: { name: "T", email: `${slug}@example.com` } });
  userId = user.id;
  await prisma.subscription.create({
    data: {
      userId, planId, planPriceId: oldMonthly.id, stripeSubscriptionId: `sub_${slug}`, stripeCustomerId: `cus_${slug}`,
      status: "active", currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 86_400_000),
    },
  });

  const res = await savePlan({ ...base, id: planId, monthlyAmount: 2500 });
  assert.ok("plan" in res, "error" in res ? res.error : "");
  const monthlyRows = res.plan.prices.filter((p) => p.interval === "month");
  assert.equal(monthlyRows.length, 2);
  const active = monthlyRows.filter((p) => p.isActive);
  assert.equal(active.length, 1);
  assert.equal(active[0].amount, 2500);
  assert.equal(res.plan.prices.find((p) => p.interval === "year")!.stripePriceId, yearly.stripePriceId, "yearly untouched");
  assert.equal((await stripe.prices.retrieve(oldMonthly.stripePriceId)).active, false);

  const sub = await prisma.subscription.findFirstOrThrow({ where: { userId } });
  assert.equal(sub.planPriceId, oldMonthly.id, "subscriber stays on the old price row");
  const eff = await getEffectivePlan(userId);
  assert.equal(eff.plan.id, planId);
  assert.equal(eff.state, "active");
});

test("Stripe succeeds but the database fails: the new Stripe price is archived, nothing is saved", opts, async () => {
  const failing = new Proxy(prisma, {
    get: (t, prop, r) => (prop === "$transaction" ? async () => { throw new Error("boom"); } : Reflect.get(t, prop, r)),
  });
  const res = await savePlan({ ...base, id: planId, monthlyAmount: 3100 }, failing);
  assert.ok("error" in res);
  const rows = await prisma.planPrice.findMany({ where: { planId, interval: "month", isActive: true } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].amount, 2500);
  const leaked = (await stripe.prices.list({ product: productId!, limit: 20 })).data.filter((p) => p.unit_amount === 3100);
  assert.ok(leaked.length >= 1, "the 3100 price was created in Stripe");
  assert.ok(leaked.every((p) => !p.active), "and archived again");
});

test("cannot remove every price while customers are subscribed", opts, async () => {
  const res = await savePlan({ ...base, id: planId, monthlyAmount: null, yearlyAmount: null });
  assert.ok("error" in res);
  assert.match(res.error, /subscribed/);
});

test("rejects bad input before touching Stripe", opts, async () => {
  for (const bad of [{ ...base, slug: "Bad Slug" }, { ...base, monthlyAmount: 10 }, { ...base, trialDays: -1 }, { ...base, slug: `${slug}-x`, sortOrder: 0 }]) {
    const res = await savePlan(bad);
    assert.ok("error" in res);
  }
});
