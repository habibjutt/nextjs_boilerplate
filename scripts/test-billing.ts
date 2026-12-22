/**
 * End to end billing proof against REAL Stripe test mode. Run: npm run test:billing
 *
 * Needs, all running: the app (npm run dev), `stripe listen --forward-to localhost:3000/api/webhooks/stripe`,
 * Mailpit (docker compose up -d db mail) and the Pro and Max plans made in the admin panel (/plans).
 * Pro needs a trial and a monthly + yearly price. Max needs a monthly price and a higher sort order.
 *
 * It moves time with Stripe test clocks, so trial end, first charge and renewals happen in seconds.
 * Every user, customer and clock it makes is removed at the end.
 * The server actions (cancel button, checkout page) need a browser session, so those are tested in the browser.
 */
import "dotenv/config";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/payments/stripe/config";
import { changePlan, PlanChangeError } from "@/lib/payments/stripe/change-plan";
import { getEffectivePlan, limitFor, can } from "@/lib/entitlements";

const APP = process.env.TEST_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const MAIL = process.env.MAILPIT_URL ?? "http://localhost:8025";
const RUN = Date.now().toString(36);
const DAY = 86400;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function until<T>(label: string, fn: () => Promise<T | false | null | undefined>, ms = 90_000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await sleep(1500);
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

// ---------- mail ----------
async function subjects(email: string): Promise<string[]> {
  const res = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=200`);
  const json = (await res.json()) as { messages: { Subject: string }[] };
  return json.messages.map((m) => m.Subject);
}
const countOf = (all: string[], match: string) => all.filter((s) => s.includes(match)).length;

/** The mail arrives, and exactly n of them arrive (no duplicate from repeated events). */
async function expectMail(email: string, match: string, n: number) {
  await until(`${n}x email "${match}"`, async () => countOf(await subjects(email), match) >= n);
  await sleep(2500);
  const got = countOf(await subjects(email), match);
  assert(got === n, `expected ${n} email(s) "${match}", got ${got}`);
}

// ---------- fixtures ----------
interface Cust { tag: string; clock: string; customer: string; userId: string; email: string; now: number; sub?: string }
const made: Cust[] = [];

async function newCustomer(tag: string, card = "pm_card_visa"): Promise<Cust> {
  const now = Math.floor(Date.now() / 1000);
  const clock = await stripe.testHelpers.testClocks.create({ frozen_time: now, name: `billing-test ${tag} ${RUN}` });
  const email = `billing-test-${tag}-${RUN}@example.com`;
  const user = await prisma.user.create({ data: { name: `Billing test ${tag}`, email, emailVerified: true } });
  const customer = await stripe.customers.create({ email, test_clock: clock.id, metadata: { userId: user.id } });
  await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId: customer.id } });
  const c: Cust = { tag, clock: clock.id, customer: customer.id, userId: user.id, email, now };
  made.push(c);
  await setCard(c, card);
  return c;
}

async function setCard(c: Cust, card: string) {
  const pm = await stripe.paymentMethods.attach(card, { customer: c.customer });
  await stripe.customers.update(c.customer, { invoice_settings: { default_payment_method: pm.id } });
}

async function price(slug: string, interval: "month" | "year") {
  const p = await prisma.planPrice.findFirst({ where: { interval, isActive: true, plan: { slug, isActive: true } }, include: { plan: true } });
  assert(p, `Plan "${slug}" with an active ${interval}ly price is missing. Create it in the admin panel (/plans) first.`);
  return p;
}

async function subscribe(c: Cust, p: Awaited<ReturnType<typeof price>>, o: { trial?: number; behavior?: Stripe.SubscriptionCreateParams.PaymentBehavior } = {}) {
  const sub = await stripe.subscriptions.create({
    customer: c.customer,
    items: [{ price: p.stripePriceId }],
    ...(o.trial ? { trial_period_days: o.trial } : {}),
    payment_behavior: o.behavior ?? "error_if_incomplete",
    metadata: { userId: c.userId, planId: p.planId, planPriceId: p.id },
  });
  c.sub = sub.id;
  return sub;
}

async function advance(c: Cust, days: number) {
  c.now += days * DAY;
  await stripe.testHelpers.testClocks.advance(c.clock, { frozen_time: c.now });
  await until("test clock ready", async () => (await stripe.testHelpers.testClocks.retrieve(c.clock)).status === "ready", 180_000);
}

const row = (c: Cust) => prisma.subscription.findFirst({ where: { userId: c.userId }, orderBy: { createdAt: "desc" }, include: { plan: true, planPrice: true } });
const waitRow = (c: Cust, label: string, ok: (r: NonNullable<Awaited<ReturnType<typeof row>>>) => boolean) =>
  until(label, async () => {
    const r = await row(c);
    return r && ok(r) ? r : false;
  });
const payments = (c: Cust) => prisma.payment.findMany({ where: { userId: c.userId }, orderBy: { createdAt: "asc" } });
const waitPayments = (c: Cust, n: number) => until(`${n} payment row(s)`, async () => ((await payments(c)).length >= n ? payments(c) : false));

// ---------- runner ----------
const results: { name: string; ok: boolean; note?: string }[] = [];
async function scenario(name: string, fn: () => Promise<void>) {
  if (process.env.ONLY && !name.startsWith(process.env.ONLY)) return; // ONLY=2 npm run test:billing
  console.log(`\n${name}`);
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (e) {
    const note = e instanceof Error ? e.message : String(e);
    console.log(`  ✗ ${note}`);
    results.push({ name, ok: false, note });
  }
}
const ok = (msg: string) => console.log(`  ✓ ${msg}`);

// ---------- scenarios ----------
async function main() {
  const pre = await fetch(`${APP}/api/webhooks/stripe`, { method: "POST", body: "{}" }).catch(() => null);
  assert(pre && pre.status === 400, `The app is not answering at ${APP} (is npm run dev running, with STRIPE_WEBHOOK_SECRET set?)`);
  assert((await fetch(`${MAIL}/api/v1/messages?limit=1`).catch(() => null))?.ok, `Mailpit is not answering at ${MAIL} (docker compose up -d mail)`);

  const proM = await price("pro", "month");
  const proY = await price("pro", "year");
  const maxM = await price("max", "month");
  assert(proM.plan.trialDays > 0, "Pro needs trial days > 0 for this test");
  assert(proM.plan.sortOrder < maxM.plan.sortOrder, "Max must have a higher sort order than Pro");

  await scenario("1. Trial, first charge, renewal, plan changes, cancel, resume, end", async () => {
    const c = await newCustomer("life");
    await subscribe(c, proM, { trial: proM.plan.trialDays });

    await waitRow(c, "trialing row", (r) => r.status === "trialing");
    await expectMail(c.email, "free trial has started", 1);
    ok("trial started: row is trialing and the trial email was sent once");
    const trial = await limitFor(c.userId, "projects");
    assert(trial === 3 && (await can(c.userId, "csv_export")), `trial limits wrong (projects=${trial})`);
    ok("trial values apply (projects limit 3, CSV export on)");
    assert((await payments(c)).length === 0, "no payment should exist during the trial");

    await advance(c, proM.plan.trialDays - 3);
    await expectMail(c.email, "free trial ends soon", 1);
    ok("trial ending reminder email sent");

    await advance(c, 4);
    await waitRow(c, "active row after trial", (r) => r.status === "active");
    const p1 = await waitPayments(c, 1);
    assert(p1[0].amount === proM.amount && p1[0].currency === "usd", "first charge amount wrong");
    await expectMail(c.email, "Payment Receipt", 1);
    await expectMail(c.email, "Subscription Confirmed", 1);
    ok(`trial ended: charged $${proM.amount / 100}, row active, receipt and confirmation emails sent`);
    assert((await limitFor(c.userId, "projects")) === 10, "paid limits should apply after the trial");

    await advance(c, 31);
    await waitPayments(c, 2);
    await expectMail(c.email, "Payment Receipt", 2);
    ok("renewal: second charge recorded and a second receipt email sent");

    const up = await changePlan(c.userId, maxM.id);
    assert(up.direction === "upgrade", "expected upgrade");
    await waitRow(c, "max row", (r) => r.plan.slug === "max");
    await waitPayments(c, 3);
    await expectMail(c.email, "Your plan has changed", 1);
    await expectMail(c.email, "Payment Receipt", 3);
    assert((await limitFor(c.userId, "projects")) === null, "Max should have unlimited projects");
    ok("upgrade Pro to Max: charged the prorated difference, receipt and plan changed emails sent, new limits apply");

    const down = await changePlan(c.userId, proM.id);
    assert(down.direction === "downgrade", "expected downgrade");
    await waitRow(c, "pro row again", (r) => r.plan.slug === "pro");
    await expectMail(c.email, "Your plan has changed", 2);
    assert((await payments(c)).length === 3, "a downgrade must not charge");
    ok("downgrade Max to Pro: applied, no charge, plan changed email sent");

    await changePlan(c.userId, proY.id);
    await waitRow(c, "yearly row", (r) => r.planPrice.interval === "year");
    await waitPayments(c, 4);
    ok("monthly to yearly: charged now");

    await stripe.subscriptions.update(c.sub!, { cancel_at_period_end: true });
    await waitRow(c, "cancel scheduled", (r) => r.cancelAtPeriodEnd);
    await expectMail(c.email, "Your subscription will end", 1);
    assert((await getEffectivePlan(c.userId)).plan.slug === "pro", "plan stays until period end");
    ok("cancel: scheduled for period end, email sent, access kept");

    await stripe.subscriptions.update(c.sub!, { cancel_at_period_end: false });
    await waitRow(c, "resumed", (r) => !r.cancelAtPeriodEnd);
    ok("resume: cancellation removed");

    await stripe.subscriptions.update(c.sub!, { cancel_at_period_end: true });
    await waitRow(c, "cancel scheduled again", (r) => r.cancelAtPeriodEnd);
    await advance(c, 183);
    await advance(c, 183);
    await waitRow(c, "canceled row", (r) => r.status === "canceled");
    await expectMail(c.email, "Subscription Cancelled", 1);
    const eff = await getEffectivePlan(c.userId);
    assert(eff.plan.isFree && eff.state === "free", "after the end the user must be on the Free plan");
    ok("period ended: subscription canceled, cancelled email sent, user is back on Free");
  });

  await scenario("2. Renewal payment fails, then the customer fixes the card", async () => {
    const c = await newCustomer("renewfail");
    await subscribe(c, proM);
    await waitRow(c, "active row", (r) => r.status === "active");
    await waitPayments(c, 1);
    await setCard(c, "pm_card_chargeCustomerFail");
    await advance(c, 32); // a month can be 31 days, Stripe charges an hour after the invoice is created, and retries a failed card 3+ days later
    if (process.env.DEBUG_BILLING) {
      await sleep(10_000);
      const s = await stripe.subscriptions.retrieve(c.sub!);
      const inv = await stripe.invoices.list({ subscription: c.sub!, limit: 3 });
      console.log("  [debug] stripe sub", s.status, inv.data.map((i) => `${i.status}/${i.billing_reason}/attempts=${i.attempt_count}`), "db", (await row(c))?.status);
      console.log("  [debug] events", (await prisma.stripeEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 6 })).map((e) => `${e.type}:${e.processedAt ? "ok" : e.error}`));
    }
    await waitRow(c, "past_due row", (r) => r.status === "past_due");
    await expectMail(c.email, "payment failed", 1);
    assert((await getEffectivePlan(c.userId)).plan.slug === "pro", "past_due keeps the plan while Stripe retries");
    ok("renewal failed: row is past_due, payment failed email sent, plan kept during retries");

    let blocked = false;
    try {
      await changePlan(c.userId, maxM.id);
    } catch (e) {
      blocked = e instanceof PlanChangeError;
    }
    assert(blocked, "plan change must be blocked while past due");
    ok("plan change is blocked while past due");

    await setCard(c, "pm_card_visa");
    const open = await stripe.invoices.list({ subscription: c.sub!, status: "open", limit: 1 });
    assert(open.data[0], "expected an open invoice");
    await stripe.invoices.pay(open.data[0].id);
    await waitRow(c, "active again", (r) => r.status === "active");
    await waitPayments(c, 2);
    await expectMail(c.email, "Payment Receipt", 2);
    ok("card fixed: invoice paid, row active again, receipt email sent");
  });

  await scenario("3. First payment is declined", async () => {
    const c = await newCustomer("decline", "pm_card_chargeCustomerFail");
    await subscribe(c, proM, { behavior: "allow_incomplete" });
    await expectMail(c.email, "payment failed", 1);
    const eff = await getEffectivePlan(c.userId);
    assert(eff.plan.isFree, "a declined first payment must not give paid access");
    assert((await payments(c)).length === 0, "no payment should be recorded");
    ok("declined: no paid access, no payment row, payment failed email sent");
  });

  await scenario("4. Upgrade with a card that fails changes nothing", async () => {
    const c = await newCustomer("upfail");
    await subscribe(c, proM);
    await waitRow(c, "active row", (r) => r.status === "active");
    await waitPayments(c, 1);
    await setCard(c, "pm_card_chargeCustomerFail");
    let msg = "";
    try {
      await changePlan(c.userId, maxM.id);
    } catch (e) {
      msg = e instanceof PlanChangeError ? e.message : `unexpected: ${e}`;
    }
    assert(/not changed/i.test(msg), `expected a "plan was not changed" message, got: ${msg}`);
    const live = await stripe.subscriptions.retrieve(c.sub!);
    assert(live.items.data[0].price.id === proM.stripePriceId, "Stripe plan must be unchanged");
    assert((await row(c))!.plan.slug === "pro", "database plan must be unchanged");
    ok(`failed card on upgrade: "${msg}"`);
  });

  await scenario("5. Plan change during a trial is free", async () => {
    const c = await newCustomer("trialswitch");
    await subscribe(c, proM, { trial: proM.plan.trialDays });
    const before = await waitRow(c, "trialing row", (r) => r.status === "trialing");
    await changePlan(c.userId, maxM.id);
    const after = await waitRow(c, "max row", (r) => r.plan.slug === "max");
    assert(after.status === "trialing" && after.trialEnd?.getTime() === before.trialEnd?.getTime(), "trial end must not move");
    assert((await payments(c)).length === 0, "no charge during a trial");
    ok("switched to Max during the trial: still trialing, same trial end, nothing charged");
  });

  await scenario("6. Webhook endpoint safety", async () => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET!;
    const post = (body: string, sig?: string) => fetch(`${APP}/api/webhooks/stripe`, { method: "POST", body, headers: sig ? { "stripe-signature": sig } : {} });
    assert((await post("{}")).status === 400, "missing signature must be 400");
    assert((await post("{}", "t=1,v1=bad")).status === 400, "bad signature must be 400");
    ok("missing and bad signatures are rejected with 400");

    const id = `evt_billing_test_${RUN}`;
    const payload = JSON.stringify({ id, object: "event", type: "charge.succeeded", data: { object: { id: "ch_test" } } });
    const sig = stripe.webhooks.generateTestHeaderString({ payload, secret });
    const first = await (await post(payload, sig)).json();
    const second = await (await post(payload, sig)).json();
    assert(first.received && first.processed !== false, "first delivery must be processed");
    assert(second.processed === false && second.reason === "duplicate", "replayed event id must be ignored");
    await prisma.stripeEvent.deleteMany({ where: { id } });
    ok("a replayed event id is acknowledged and ignored");
  });
}

async function cleanup() {
  for (const c of made) {
    await stripe.testHelpers.testClocks.del(c.clock).catch(() => {}); // removes its customer and subscriptions too
    await prisma.payment.deleteMany({ where: { userId: c.userId } });
    await prisma.subscription.deleteMany({ where: { userId: c.userId } });
    await prisma.user.delete({ where: { id: c.userId } }).catch(() => {});
  }
}

main()
  .catch((e) => {
    console.error(`\nSetup problem: ${e instanceof Error ? e.message : e}`);
    results.push({ name: "setup", ok: false, note: String(e) });
  })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
    console.log("\n──────── result ────────");
    for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.note ? `\n      ${r.note}` : ""}`);
    process.exit(results.every((r) => r.ok) ? 0 : 1);
  });
