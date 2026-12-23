import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { LIVE_STATUSES } from "@/lib/payments/stripe/plans";
import { toCsv, type CsvColumn } from "@/lib/csv";
import type { FeatureKey } from "@/lib/features-shared";

// The admin Reports page and GET /api/admin/reports/[key] are built from this list.
// Not a server action on purpose: only the reports page and the download route (both admin only) import it.
// To add a report, add one defineReport() call to REPORTS.

/** At most this many rows per download. The page says so. A narrower date range gets the rest. */
export const MAX_ROWS = 50_000;

export type Range = { gte?: Date; lte?: Date };

export type ReportDef = {
  key: string;
  label: string;
  description: string;
  /** Hidden when this feature is switched off */
  feature?: FeatureKey;
  /** What the date range filters, for the page */
  rangeOn: string;
  build(range: Range): Promise<{ csv: string; rows: number; truncated: boolean }>;
};

function defineReport<T>(
  base: Omit<ReportDef, "build">,
  query: (range: Range, take: number) => Promise<T[]>,
  columns: CsvColumn<T>[],
): ReportDef {
  return {
    ...base,
    async build(range) {
      const found = await query(range, MAX_ROWS + 1);
      const truncated = found.length > MAX_ROWS;
      const rows = truncated ? found.slice(0, MAX_ROWS) : found;
      return { csv: toCsv(columns, rows), rows: rows.length, truncated };
    },
  };
}

const usd = (cents: number | bigint) => (Number(cents) / 100).toFixed(2);
const created = (r: Range) => ({ createdAt: { gte: r.gte, lte: r.lte } });

// Payment has no relation to User, so customers are looked up by id in chunks
async function emailsById(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  const map = new Map<string, string>();
  for (let i = 0; i < unique.length; i += 5000) {
    const users = await prisma.user.findMany({ where: { id: { in: unique.slice(i, i + 5000) } }, select: { id: true, email: true } });
    for (const u of users) map.set(u.id, u.email);
  }
  return map;
}

type LogMeta = { eventType?: string; userId?: string; email?: string; ipAddress?: string };
const parseMeta = (raw: string | null): LogMeta => {
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
};

export const REPORTS: ReportDef[] = [
  defineReport(
    { key: "users", label: "Users", rangeOn: "Joined", description: "Every user with role, plan, subscription status, when they joined and when they last signed in. Use it to see who stopped coming back." },
    (r, take) =>
      prisma.user.findMany({
        where: created(r), orderBy: { createdAt: "desc" }, take,
        select: {
          id: true, name: true, email: true, phone: true, isAdmin: true, emailVerified: true, marketingEmails: true,
          twoFactorEnabled: true, createdAt: true, lastSignInAt: true,
          role: { select: { name: true } },
          subscriptions: {
            where: { status: { in: LIVE_STATUSES } }, orderBy: { createdAt: "desc" }, take: 1,
            select: { status: true, trialEnd: true, currentPeriodEnd: true, cancelAtPeriodEnd: true, plan: { select: { name: true } }, planPrice: { select: { interval: true } } },
          },
        },
      }),
    [
      { header: "ID", value: (u) => u.id },
      { header: "Name", value: (u) => u.name },
      { header: "Email", value: (u) => u.email },
      { header: "Phone", value: (u) => u.phone },
      { header: "Role", value: (u) => u.role?.name },
      { header: "Admin", value: (u) => u.isAdmin },
      { header: "Email verified", value: (u) => u.emailVerified },
      { header: "Marketing emails", value: (u) => u.marketingEmails },
      { header: "Two factor", value: (u) => u.twoFactorEnabled },
      { header: "Plan", value: (u) => u.subscriptions[0]?.plan.name ?? "Free" },
      { header: "Subscription status", value: (u) => u.subscriptions[0]?.status },
      { header: "Billing interval", value: (u) => u.subscriptions[0]?.planPrice.interval },
      { header: "Trial ends", value: (u) => u.subscriptions[0]?.trialEnd },
      { header: "Renews or ends", value: (u) => u.subscriptions[0]?.currentPeriodEnd },
      { header: "Cancels at period end", value: (u) => u.subscriptions[0]?.cancelAtPeriodEnd },
      { header: "Joined", value: (u) => u.createdAt },
      { header: "Last sign in", value: (u) => u.lastSignInAt },
    ],
  ),
  defineReport(
    { key: "subscriptions", label: "Subscriptions", rangeOn: "Started", description: "All subscriptions with customer, plan, price, status, trial and renewal dates, and cancellations." },
    (r, take) =>
      prisma.subscription.findMany({
        where: created(r), orderBy: { createdAt: "desc" }, take,
        include: { user: { select: { name: true, email: true } }, plan: { select: { name: true } }, planPrice: { select: { amount: true, interval: true } } },
      }),
    [
      { header: "ID", value: (s) => s.id },
      { header: "Customer email", value: (s) => s.user.email },
      { header: "Customer name", value: (s) => s.user.name },
      { header: "Plan", value: (s) => s.plan.name },
      { header: "Billing interval", value: (s) => s.planPrice.interval },
      { header: "Price (USD)", value: (s) => usd(s.planPrice.amount) },
      { header: "Status", value: (s) => s.status },
      { header: "Trial ends", value: (s) => s.trialEnd },
      { header: "Period start", value: (s) => s.currentPeriodStart },
      { header: "Period end", value: (s) => s.currentPeriodEnd },
      { header: "Cancels at period end", value: (s) => s.cancelAtPeriodEnd },
      { header: "Canceled at", value: (s) => s.canceledAt },
      { header: "Started", value: (s) => s.createdAt },
    ],
  ),
  defineReport(
    { key: "payments", label: "Payments", rangeOn: "Paid", description: "Every payment with customer, amount and status, including refunds and failed payments." },
    async (r, take) => {
      const payments = await prisma.payment.findMany({ where: created(r), orderBy: { createdAt: "desc" }, take });
      const emails = await emailsById(payments.map((p) => p.userId));
      return payments.map((p) => ({ ...p, email: emails.get(p.userId) }));
    },
    [
      { header: "Payment ID", value: (p) => p.stripePaymentId },
      { header: "Customer email", value: (p) => p.email },
      { header: "Amount", value: (p) => usd(p.amount) },
      { header: "Currency", value: (p) => p.currency.toUpperCase() },
      { header: "Status", value: (p) => p.status },
      { header: "Description", value: (p) => p.description },
      { header: "Date", value: (p) => p.createdAt },
    ],
  ),
  defineReport(
    { key: "revenue", label: "Revenue by month", rangeOn: "Paid", description: "Payments added up per month, currency and status. Open it in a spreadsheet and filter on status “succeeded” for revenue." },
    (r) =>
      prisma.$queryRaw<{ month: string; currency: string; status: string; payments: number; cents: bigint }[]>(Prisma.sql`
        SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') AS month, currency, status,
               count(*)::int AS payments, COALESCE(sum(amount), 0)::bigint AS cents
        FROM "Payment"
        WHERE (${r.gte ?? null}::timestamp IS NULL OR "createdAt" >= ${r.gte ?? null}::timestamp)
          AND (${r.lte ?? null}::timestamp IS NULL OR "createdAt" <= ${r.lte ?? null}::timestamp)
        GROUP BY 1, 2, 3 ORDER BY 1 DESC, 2, 3`),
    [
      { header: "Month", value: (x) => x.month },
      { header: "Currency", value: (x) => x.currency.toUpperCase() },
      { header: "Status", value: (x) => x.status },
      { header: "Payments", value: (x) => x.payments },
      { header: "Amount", value: (x) => usd(x.cents) },
    ],
  ),
  defineReport(
    { key: "enquiries", label: "Contact enquiries", rangeOn: "Received", description: "Messages from the contact form with their status." },
    (r, take) => prisma.contactSubmission.findMany({ where: created(r), orderBy: { createdAt: "desc" }, take }),
    [
      { header: "Received", value: (c) => c.createdAt },
      { header: "Name", value: (c) => c.fullName },
      { header: "Email", value: (c) => c.email },
      { header: "Phone", value: (c) => c.phoneNumber },
      { header: "Status", value: (c) => c.status },
      { header: "Message", value: (c) => c.message },
    ],
  ),
  defineReport(
    { key: "newsletter", label: "Newsletter subscribers", feature: "newsletter", rangeOn: "Subscribed", description: "Email addresses from the footer signup form." },
    (r, take) => prisma.newsletterSubscriber.findMany({ where: created(r), orderBy: { createdAt: "desc" }, take }),
    [
      { header: "Email", value: (s) => s.email },
      { header: "Subscribed", value: (s) => s.createdAt },
    ],
  ),
  defineReport(
    { key: "blogs", label: "Blog posts", feature: "blog", rangeOn: "Created", description: "All posts with author, publish state and tags." },
    (r, take) =>
      prisma.blog.findMany({ where: created(r), orderBy: { createdAt: "desc" }, take, include: { author: { select: { name: true, email: true } } } }),
    [
      { header: "Title", value: (b) => b.title },
      { header: "Slug", value: (b) => b.slug },
      { header: "Author", value: (b) => b.author.name },
      { header: "Author email", value: (b) => b.author.email },
      { header: "Published", value: (b) => b.published },
      { header: "Published at", value: (b) => b.publishedAt },
      { header: "Tags", value: (b) => b.tags.join("; ") },
      { header: "Created", value: (b) => b.createdAt },
      { header: "Updated", value: (b) => b.updatedAt },
    ],
  ),
  defineReport(
    { key: "organizations", label: "Organizations", feature: "organizations", rangeOn: "Created", description: "Organizations with owner and member count." },
    (r, take) =>
      prisma.organization.findMany({ where: created(r), orderBy: { createdAt: "desc" }, take, include: { owner: { select: { email: true } }, _count: { select: { members: true } } } }),
    [
      { header: "Name", value: (o) => o.name },
      { header: "Slug", value: (o) => o.slug },
      { header: "Owner email", value: (o) => o.owner.email },
      { header: "Members", value: (o) => o._count.members },
      { header: "Created", value: (o) => o.createdAt },
    ],
  ),
  defineReport(
    { key: "logs", label: "Audit logs", rangeOn: "Logged", description: "Security and account events with user, email and IP address. Contains personal data." },
    (r, take) => prisma.log.findMany({ where: created(r), orderBy: { createdAt: "desc" }, take }),
    [
      { header: "ID", value: (l) => l.id },
      { header: "Time", value: (l) => l.createdAt },
      { header: "Level", value: (l) => l.level },
      { header: "Message", value: (l) => l.message },
      { header: "Event", value: (l) => parseMeta(l.metadata).eventType },
      { header: "User ID", value: (l) => parseMeta(l.metadata).userId },
      { header: "Email", value: (l) => parseMeta(l.metadata).email },
      { header: "IP address", value: (l) => parseMeta(l.metadata).ipAddress },
    ],
  ),
];

export const findReport = (key: string) => REPORTS.find((r) => r.key === key);
