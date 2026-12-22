import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import { getBillingStats } from "./billing-stats";

// DB test: creates one customer per state, compares the dashboard numbers before and after.
const tag = `stats-${Date.now()}`;
const DAY = 86_400_000;
const created: { users: string[]; plan: string } = { users: [], plan: "" };

after(async () => {
  await prisma.subscription.deleteMany({ where: { userId: { in: created.users } } });
  await prisma.user.deleteMany({ where: { id: { in: created.users } } });
  await prisma.planPrice.deleteMany({ where: { planId: created.plan } });
  await prisma.plan.deleteMany({ where: { id: created.plan } });
  await prisma.$disconnect();
});

test("dashboard counts trials, paid, past due, expired trials, plan split and MRR", async () => {
  const before = await getBillingStats();
  const now = Date.now();
  const plan = await prisma.plan.create({
    data: {
      name: `Stats ${tag}`, slug: tag, sortOrder: 950,
      prices: { create: [{ interval: "month", amount: 1200, stripePriceId: `pm_${tag}` }, { interval: "year", amount: 12000, stripePriceId: `py_${tag}` }] },
    },
    include: { prices: true },
  });
  created.plan = plan.id;
  const monthly = plan.prices.find((p) => p.interval === "month")!;
  const yearly = plan.prices.find((p) => p.interval === "year")!;

  const make = async (key: string, status: string, price: typeof monthly, trialEnd: Date | null, extra: { trialStart?: boolean } = {}) => {
    const u = await prisma.user.create({ data: { name: key, email: `${key}-${tag}@example.com`, trialUsedAt: trialEnd ? new Date() : null } });
    created.users.push(u.id);
    await prisma.subscription.create({
      data: {
        userId: u.id, planId: plan.id, planPriceId: price.id, stripeSubscriptionId: `sub_${key}_${tag}`, stripeCustomerId: `cus_${key}_${tag}`,
        status, currentPeriodStart: new Date(now - 5 * DAY), currentPeriodEnd: new Date(now + 25 * DAY), trialEnd,
        cancelAtPeriodEnd: key === "cancelling",
      },
    });
    void extra;
  };
  await make("trial", "trialing", monthly, new Date(now + 5 * DAY));
  await make("paid", "active", monthly, null);
  await make("paidyear", "active", yearly, null);
  await make("converted", "active", monthly, new Date(now - 10 * DAY)); // trial ended, now paying
  await make("pastdue", "past_due", monthly, null);
  await make("cancelling", "active", monthly, null);
  await make("expired", "canceled", monthly, new Date(now - 3 * DAY)); // trial ended, never converted

  const after_ = await getBillingStats();
  const d = (f: (s: typeof before) => number) => f(after_) - f(before);
  assert.equal(d((s) => s.cards.totalCustomers), 7);
  assert.equal(d((s) => s.cards.onTrial), 1);
  assert.equal(d((s) => s.cards.paidSubscribers), 4, "paid, paidyear, converted, cancelling");
  assert.equal(d((s) => s.cards.pastDue), 1);
  assert.equal(d((s) => s.cards.trialsExpired), 1);
  assert.equal(d((s) => s.cards.cancelling), 1);
  // MRR: 3 x $12 monthly + $120/12 yearly = 36 + 10 = $46 (the past due one is not counted)
  assert.equal(d((s) => s.cards.mrrCents), 3 * 1200 + 1000);
  assert.ok(after_.trialsExpired.some((r) => r.email === `expired-${tag}@example.com` && r.status === "canceled"));
  assert.ok(after_.onTrial.some((r) => r.email === `trial-${tag}@example.com`));
  assert.ok(!after_.trialsExpired.some((r) => r.email === `converted-${tag}@example.com`), "a converted trial is not expired");
  const row = after_.byPlan.find((p) => p.name === `Stats ${tag}`)!;
  assert.deepEqual({ paid: row.paid, trial: row.trial, pastDue: row.pastDue }, { paid: 4, trial: 1, pastDue: 1 });
  assert.equal(after_.byPlan[0].name, "Free");
  assert.equal(after_.series.length, 90);
  assert.equal(after_.series.reduce((n, s) => n + s.newTrials + s.newPaid, 0) - before.series.reduce((n, s) => n + s.newTrials + s.newPaid, 0), 7);
});
