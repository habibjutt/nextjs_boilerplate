import { prisma } from "@/lib/prisma";
import { LIVE_STATUSES } from "@/lib/payments/stripe/plans";

// Not a server action on purpose: only the admin dashboard page imports it, and it checks report.read first.
// ponytail: live subscriptions are loaded in memory and the 90 day series are bucketed in JS.
// Fine for thousands of customers; move to SQL aggregates (group by date_trunc) when it is not.

const DAY = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const monthlyCents = (amount: number, interval: string) => (interval === "year" ? amount / 12 : amount);
const LIST_LIMIT = 50;

export interface CustomerRow {
  name: string;
  email: string;
  plan: string;
  interval: string;
  amount: number;
  date: Date; // trial end, or when the status last changed (past due)
  daysLeft: number; // days until `date` (0 when in the past)
  status: string;
}

export interface BillingStats {
  cards: {
    totalCustomers: number;
    paidSubscribers: number;
    onTrial: number;
    trialsExpired: number;
    pastDue: number;
    cancelling: number;
    mrrCents: number;
    revenueLast30Cents: number;
    revenueAllTimeCents: number;
    trialConversionPct: number | null; // converted / (converted + expired), null until a trial has ended
  };
  byPlan: { name: string; free: number; paid: number; pastDue: number; trial: number }[];
  series: { date: string; newTrials: number; newPaid: number; revenue: number }[]; // last 90 days, revenue in dollars
  onTrial: CustomerRow[];
  trialsExpired: CustomerRow[];
  pastDue: CustomerRow[];
}

export async function getBillingStats(now = new Date()): Promise<BillingStats> {
  const since = new Date(now.getTime() - 89 * DAY);
  since.setUTCHours(0, 0, 0, 0);

  // A trial counts as expired when it ended and the customer is not on a live subscription now
  const expiredWhere = { trialEnd: { lt: now }, user: { subscriptions: { none: { status: { in: LIVE_STATUSES } } } } };
  const rowSelect = {
    status: true, trialEnd: true, updatedAt: true, cancelAtPeriodEnd: true,
    user: { select: { name: true, email: true } },
    plan: { select: { name: true, isFree: true } },
    planPrice: { select: { amount: true, interval: true } },
  } as const;

  const [totalCustomers, live, plans, expiredCount, expiredRows, converted, recentSubs, recentPayments, revenueAll] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.findMany({ where: { status: { in: LIVE_STATUSES } }, select: { ...rowSelect, planId: true } }),
    prisma.plan.findMany({ where: { isFree: false }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.subscription.count({ where: expiredWhere }),
    prisma.subscription.findMany({ where: expiredWhere, orderBy: { trialEnd: "desc" }, take: LIST_LIMIT, select: rowSelect }),
    prisma.subscription.count({ where: { trialEnd: { lt: now }, status: { in: ["active", "past_due"] } } }),
    prisma.subscription.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, trialEnd: true } }),
    prisma.payment.findMany({ where: { status: "succeeded", createdAt: { gte: since } }, select: { createdAt: true, amount: true } }),
    prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "succeeded" } }),
  ]);

  const trialing = live.filter((s) => s.status === "trialing");
  const paid = live.filter((s) => s.status === "active");
  const pastDue = live.filter((s) => s.status === "past_due");

  const row = (s: (typeof live)[number], date: Date): CustomerRow => ({
    name: s.user.name,
    email: s.user.email,
    plan: s.plan.name,
    interval: s.planPrice.interval,
    amount: s.planPrice.amount,
    date,
    daysLeft: Math.max(0, Math.ceil((date.getTime() - now.getTime()) / DAY)),
    status: s.status,
  });

  // Customers per plan. Anyone without a live subscription is on Free.
  const byPlan = [
    { name: "Free", free: Math.max(0, totalCustomers - live.length), paid: 0, pastDue: 0, trial: 0 },
    ...plans.map((p) => {
      const mine = live.filter((s) => s.planId === p.id);
      return {
        name: p.name,
        free: 0,
        paid: mine.filter((s) => s.status === "active").length,
        pastDue: mine.filter((s) => s.status === "past_due").length,
        trial: mine.filter((s) => s.status === "trialing").length,
      };
    }),
  ];

  const days = new Map<string, { date: string; newTrials: number; newPaid: number; revenue: number }>();
  for (let t = since.getTime(); t <= now.getTime(); t += DAY) {
    const date = dayKey(new Date(t));
    days.set(date, { date, newTrials: 0, newPaid: 0, revenue: 0 });
  }
  for (const s of recentSubs) {
    const d = days.get(dayKey(s.createdAt));
    if (!d) continue;
    if (s.trialEnd) d.newTrials++;
    else d.newPaid++;
  }
  let revenueLast30 = 0;
  for (const p of recentPayments) {
    const d = days.get(dayKey(p.createdAt));
    if (d) d.revenue += p.amount / 100;
    if (p.createdAt.getTime() >= now.getTime() - 30 * DAY) revenueLast30 += p.amount;
  }

  const ended = converted + expiredCount;
  return {
    cards: {
      totalCustomers,
      paidSubscribers: paid.length,
      onTrial: trialing.length,
      trialsExpired: expiredCount,
      pastDue: pastDue.length,
      cancelling: live.filter((s) => s.cancelAtPeriodEnd).length,
      mrrCents: Math.round(paid.reduce((sum, s) => sum + monthlyCents(s.planPrice.amount, s.planPrice.interval), 0)),
      revenueLast30Cents: revenueLast30,
      revenueAllTimeCents: revenueAll._sum.amount ?? 0,
      trialConversionPct: ended > 0 ? Math.round((converted / ended) * 1000) / 10 : null,
    },
    byPlan,
    series: [...days.values()],
    onTrial: trialing
      .filter((s) => s.trialEnd)
      .sort((a, b) => a.trialEnd!.getTime() - b.trialEnd!.getTime())
      .slice(0, LIST_LIMIT)
      .map((s) => row(s, s.trialEnd!)),
    trialsExpired: expiredRows.map((s) => row(s as (typeof live)[number], s.trialEnd!)),
    pastDue: pastDue.slice(0, LIST_LIMIT).map((s) => row(s, s.updatedAt)),
  };
}
