import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { syncSubscription } from "./sync";
import { claimEvent, completeEvent, failEvent } from "./events";

// DB only (no Stripe calls): subscriptions are built by hand.
const tag = `sync-${Date.now()}`;
const ids = { plan: "", planB: "", monthly: "", monthlyB: "", user: "" };
const now = Math.floor(Date.now() / 1000);

function fakeSub(o: { id?: string; status?: string; priceId: string; customer?: string; trial?: boolean; metadata?: Record<string, string>; cancelAtPeriodEnd?: boolean }) {
  return {
    id: o.id ?? `sub_${tag}`,
    status: o.status ?? "active",
    customer: o.customer ?? `cus_${tag}`,
    metadata: o.metadata ?? {},
    items: { data: [{ id: "si_1", price: { id: o.priceId } }] },
    current_period_start: now,
    current_period_end: now + 30 * 86400,
    trial_start: o.trial ? now : null,
    trial_end: o.trial ? now + 14 * 86400 : null,
    cancel_at_period_end: o.cancelAtPeriodEnd ?? false,
    canceled_at: null,
  } as unknown as Stripe.Subscription;
}

after(async () => {
  await prisma.subscription.deleteMany({ where: { userId: ids.user } });
  await prisma.user.delete({ where: { id: ids.user } }).catch(() => {});
  await prisma.planPrice.deleteMany({ where: { planId: { in: [ids.plan, ids.planB] } } });
  await prisma.plan.deleteMany({ where: { id: { in: [ids.plan, ids.planB] } } });
  await prisma.stripeEvent.deleteMany({ where: { id: { startsWith: `evt_${tag}` } } });
  await prisma.$disconnect();
});

test("setup: two plans with a monthly price each, and a user", async () => {
  const a = await prisma.plan.create({ data: { name: "A", slug: `a-${tag}`, sortOrder: 901, trialDays: 14, prices: { create: { interval: "month", amount: 1000, stripePriceId: `price_a_${tag}` } } }, include: { prices: true } });
  const b = await prisma.plan.create({ data: { name: "B", slug: `b-${tag}`, sortOrder: 902, prices: { create: { interval: "month", amount: 3000, stripePriceId: `price_b_${tag}` } } }, include: { prices: true } });
  ids.plan = a.id; ids.planB = b.id; ids.monthly = a.prices[0].id; ids.monthlyB = b.prices[0].id;
  ids.user = (await prisma.user.create({ data: { name: "S", email: `${tag}@example.com`, stripeCustomerId: `cus_${tag}` } })).id;
});

test("out of order events converge on one row", async () => {
  const meta = { userId: ids.user };
  // 'updated' arrives before anything else created the row, then 'created', then the success page: all the same subscription
  await syncSubscription(fakeSub({ priceId: `price_a_${tag}`, status: "active", metadata: meta }));
  await syncSubscription(fakeSub({ priceId: `price_a_${tag}`, status: "incomplete", metadata: meta }), { userId: ids.user });
  await syncSubscription(fakeSub({ priceId: `price_a_${tag}`, status: "active", metadata: meta }));
  const rows = await prisma.subscription.findMany({ where: { userId: ids.user } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "active");
  assert.equal(rows[0].planPriceId, ids.monthly);
});

test("a plan change repoints plan and price", async () => {
  const res = await syncSubscription(fakeSub({ priceId: `price_b_${tag}`, metadata: { userId: ids.user } }));
  assert.equal(res.ignored, false);
  const row = await prisma.subscription.findFirstOrThrow({ where: { userId: ids.user } });
  assert.equal(row.planId, ids.planB);
  assert.equal(row.planPriceId, ids.monthlyB);
});

test("a trial records trialEnd and marks the user as having used their trial", async () => {
  const before = await prisma.user.findUniqueOrThrow({ where: { id: ids.user } });
  assert.equal(before.trialUsedAt, null);
  await syncSubscription(fakeSub({ priceId: `price_a_${tag}`, status: "trialing", trial: true, cancelAtPeriodEnd: true, metadata: { userId: ids.user } }));
  const row = await prisma.subscription.findFirstOrThrow({ where: { userId: ids.user } });
  assert.equal(row.status, "trialing");
  assert.ok(row.trialEnd);
  assert.equal(row.cancelAtPeriodEnd, true);
  assert.ok((await prisma.user.findUniqueOrThrow({ where: { id: ids.user } })).trialUsedAt);
});

test("unknown price: foreign subscriptions are ignored, ours throw", async () => {
  const foreign = await syncSubscription(fakeSub({ id: `sub_f_${tag}`, priceId: "price_not_ours", customer: "cus_other" }));
  assert.equal(foreign.ignored, true);
  await assert.rejects(syncSubscription(fakeSub({ id: `sub_g_${tag}`, priceId: "price_not_ours", metadata: { userId: ids.user } })), /Unknown Stripe price/);
});

test("event claims: duplicate is refused once processed, retried while failed", async () => {
  const id = `evt_${tag}_1`;
  assert.equal(await claimEvent(id, "x"), true);
  await failEvent(id, "boom");
  assert.equal(await claimEvent(id, "x"), true, "failed event is retried");
  await completeEvent(id);
  assert.equal(await claimEvent(id, "x"), false, "processed event is a duplicate");
});
