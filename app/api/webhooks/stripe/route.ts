import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe, stripeConfig, isStripeEnabled } from "@/lib/payments/stripe/config";
import { prisma } from "@/lib/prisma";
import { getClientIdentifier } from "@/lib/security/rate-limiter";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";
import { EmailService } from "@/lib/email-service";
import { claimEvent, completeEvent, failEvent } from "@/lib/payments/stripe/events";
import { retrieveAndSync, type SyncResult } from "@/lib/payments/stripe/sync";
import { recordPaymentChange } from "@/lib/payments/stripe/charges";
import { formatDate, formatPrice } from "@/lib/payments/stripe/utils";

type Synced = Extract<SyncResult, { ignored: false }>;

export async function POST(request: NextRequest) {
  const requestHeaders = await headers();
  const clientIp = getClientIdentifier(requestHeaders);

  // Disabled or misconfigured: refuse rather than verify against a missing secret.
  // (No rate limiting here: signature verification is the control, and Stripe bursts from few IPs.)
  const webhookSecret = stripeConfig.webhookSecret;
  if (!isStripeEnabled || !webhookSecret) {
    return NextResponse.json({ error: "Stripe webhooks are not configured" }, { status: 503 });
  }

  const body = await request.text();
  const signature = requestHeaders.get("stripe-signature");
  if (!signature) {
    auditLogger.logSecurity(AuditEventType.WEBHOOK_SIGNATURE_INVALID, "Missing webhook signature", { ipAddress: clientIp });
    return NextResponse.json({ error: "Signature required" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    // constructEvent also rejects signatures older than 5 minutes, which stops replays of captured requests
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (error) {
    auditLogger.logWebhook(AuditEventType.WEBHOOK_SIGNATURE_INVALID, "failure", "Webhook signature verification failed", {
      ipAddress: clientIp,
      error: error instanceof Error ? error : new Error(String(error)),
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Durable dedupe: a processed event id is acknowledged without doing the work again.
  // A previously failed event is claimed again, so Stripe's retry is processed.
  if (!(await claimEvent(event.id, event.type))) {
    return NextResponse.json({ received: true, processed: false, reason: "duplicate" });
  }

  try {
    await handleEvent(event);
    await completeEvent(event.id);
    return NextResponse.json({ received: true });
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    await failEvent(event.id, err.message);
    auditLogger.logWebhook(AuditEventType.WEBHOOK_PROCESSING_ERROR, "failure", "Error processing webhook", {
      webhookEventId: event.id,
      stripeEventType: event.type,
      error: err,
    });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

async function handleEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
      return handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.trial_will_end":
      return handleSubscriptionEvent(event);
    case "invoice.payment_succeeded":
      return handleInvoicePaid(await freshInvoice(event));
    case "invoice.payment_failed":
      return handleInvoiceFailed(await freshInvoice(event));
    case "charge.refunded":
    case "charge.dispute.created":
    case "charge.dispute.closed":
      return handleChargeChange(event);
    // Only sent for delayed payment methods. Checkout is card only today, so these are here for when a method is added.
    case "checkout.session.async_payment_succeeded":
      return handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
    case "checkout.session.async_payment_failed":
      return handleAsyncPaymentFailed(event.data.object as Stripe.Checkout.Session);
    default:
      // Not an error: the endpoint may receive more event types than we use. Acknowledge so Stripe does not retry.
      return;
  }
}

// The event payload uses the endpoint's API version, which can be newer than ours (newer versions moved
// invoice.subscription). Re-reading the invoice gives the shape this code is written for, and the current state.
async function freshInvoice(event: Stripe.Event): Promise<Stripe.Invoice> {
  const id = (event.data.object as { id: string }).id;
  return stripe.invoices.retrieve(id);
}

// ---------- emails (a failure is logged and never fails the webhook) ----------

async function sendEmail(userId: string, type: Parameters<EmailService["sendEmail"]>[0]["type"], extra: Record<string, unknown>) {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
    if (!user) return;
    await new EmailService().sendEmail({
      type,
      recipients: [user.email],
      data: { recipientEmail: user.email, recipientName: user.name || user.email.split("@")[0], ...extra },
    });
  } catch (e) {
    console.error(`[Stripe] Failed to send ${type} email:`, e);
  }
}

const planEmailData = (s: Synced) => ({
  planName: s.plan.name,
  priceText: formatPrice(s.planPrice.amount, s.planPrice.interval),
  currentPeriodEnd: formatDate(s.subscription.currentPeriodEnd),
  trialEnd: s.subscription.trialEnd ? formatDate(s.subscription.trialEnd) : undefined,
});

// ---------- handlers ----------

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.mode !== "subscription" || !session.subscription) return;
  const userId = session.metadata?.userId;
  const planPriceId = session.metadata?.planPriceId;
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;

  if (!userId || !planPriceId) {
    auditLogger.logPayment(AuditEventType.CHECKOUT_SESSION_FAILED, "failure", "Missing metadata in checkout session", {
      resourceId: session.id,
      metadata: { hasUserId: !!userId, hasPlanPriceId: !!planPriceId },
    });
    return;
  }

  // Defense in depth: what was paid must match the price in our database
  const planPrice = await prisma.planPrice.findUnique({ where: { id: planPriceId } });
  const fail = (message: string, metadata: Record<string, unknown>) => {
    auditLogger.logPayment(AuditEventType.PAYMENT_VALIDATION_FAILED, "failure", message, { userId, resourceId: session.id, metadata });
    throw new Error(message);
  };
  if (!planPrice) return fail("Price not found for checkout session", { planPriceId });
  if (session.currency !== planPrice.currency) return fail("Currency mismatch in checkout session", { expected: planPrice.currency, received: session.currency });

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { stripeCustomerId: true } });
  if (!user) return fail("User not found for checkout session", {});
  if (user.stripeCustomerId && customerId !== user.stripeCustomerId) {
    return fail("Customer ID mismatch in checkout session", { expected: user.stripeCustomerId, received: customerId });
  }

  const synced = await retrieveAndSync(subscriptionId, { userId });
  if (synced.ignored) return;
  if (synced.planPrice.id !== planPriceId) return fail("Subscription price differs from the checkout price", { planPriceId, actual: synced.planPrice.id });

  // A trial charges nothing today. Otherwise the amount must match the price (less any discount).
  if (synced.subscription.status !== "trialing") {
    const expected = planPrice.amount - (session.total_details?.amount_discount ?? 0);
    if (session.amount_total !== expected) return fail("Amount mismatch in checkout session", { expected, received: session.amount_total });
  }

  if (!user.stripeCustomerId && customerId) {
    await prisma.user.update({ where: { id: userId }, data: { stripeCustomerId: customerId } });
  }
  auditLogger.logPayment(AuditEventType.CHECKOUT_SESSION_COMPLETED, "success", "Checkout completed", {
    userId,
    resourceId: session.id,
    metadata: { subscriptionId, status: synced.subscription.status },
  });
}

async function handleSubscriptionEvent(event: Stripe.Event) {
  const stripeSub = event.data.object as Stripe.Subscription;
  const prev = (event.data.previous_attributes ?? {}) as Partial<Stripe.Subscription>;
  const synced = await retrieveAndSync(stripeSub.id);
  if (synced.ignored) return;
  const { subscription: row } = synced;
  const data = planEmailData(synced);

  auditLogger.logPayment(
    event.type === "customer.subscription.deleted" ? AuditEventType.SUBSCRIPTION_DELETED : AuditEventType.SUBSCRIPTION_UPDATED,
    "success",
    `Subscription ${event.type.replace("customer.subscription.", "")}`,
    { userId: synced.userId, resourceId: row.id, metadata: { status: row.status, plan: synced.plan.slug, cancelAtPeriodEnd: row.cancelAtPeriodEnd } },
  );

  // Which email? Decided from the event itself (previous_attributes), so it does not depend on who synced the row first.
  const wasPending = prev.status === "incomplete";
  const created = event.type === "customer.subscription.created";

  if (event.type === "customer.subscription.trial_will_end") {
    return sendEmail(synced.userId, "trial_ending", data);
  }
  if (event.type === "customer.subscription.deleted") {
    return sendEmail(synced.userId, "subscription_cancelled", { planName: synced.plan.name });
  }
  if (row.status === "trialing" && (created || wasPending)) {
    return sendEmail(synced.userId, "trial_started", { ...data, trialDays: synced.plan.trialDays || undefined });
  }
  if (row.status === "active" && (created || wasPending || prev.status === "trialing")) {
    return sendEmail(synced.userId, "subscription_created", data);
  }
  if (prev.cancel_at_period_end === false && row.cancelAtPeriodEnd) {
    return sendEmail(synced.userId, "cancellation_scheduled", { ...data, endDate: formatDate(row.trialEnd && row.status === "trialing" ? row.trialEnd : row.currentPeriodEnd) });
  }
  const prevPriceId = (prev.items as Stripe.ApiList<Stripe.SubscriptionItem> | undefined)?.data?.[0]?.price?.id;
  if (prevPriceId && prevPriceId !== stripeSub.items.data[0]?.price.id) {
    const old = await prisma.planPrice.findUnique({ where: { stripePriceId: prevPriceId }, include: { plan: true } });
    return sendEmail(synced.userId, "plan_changed", { ...data, previousPlanName: old?.plan.name });
  }
}

async function handleInvoicePaid(invoice: Stripe.Invoice) {
  const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id;
  if (!subscriptionId) return;
  const synced = await retrieveAndSync(subscriptionId);
  if (synced.ignored) return;

  // $0 invoices (trial start, credit covering the whole amount) have no payment to record and no receipt
  const paymentIntent = typeof invoice.payment_intent === "string" ? invoice.payment_intent : invoice.payment_intent?.id;
  if (!paymentIntent || invoice.amount_paid <= 0) return;

  await prisma.payment.upsert({
    where: { stripePaymentId: paymentIntent },
    update: {},
    create: {
      userId: synced.userId,
      stripePaymentId: paymentIntent,
      amount: invoice.amount_paid,
      currency: invoice.currency,
      status: "succeeded",
      description: `${synced.plan.name} (${synced.planPrice.interval === "year" ? "yearly" : "monthly"})`,
    },
  });
  auditLogger.logPayment(AuditEventType.PAYMENT_SUCCEEDED, "success", "Invoice payment recorded", {
    userId: synced.userId,
    resourceId: paymentIntent,
    metadata: { amount: invoice.amount_paid, currency: invoice.currency, invoiceId: invoice.id },
  });
  await sendEmail(synced.userId, "payment_receipt", {
    invoiceId: invoice.number ?? invoice.id,
    amount: invoice.amount_paid / 100,
    currency: invoice.currency.toUpperCase(),
    paymentDate: formatDate(new Date()),
    description: `${synced.plan.name} (${synced.planPrice.interval === "year" ? "yearly" : "monthly"})`,
  });
}

async function handleChargeChange(event: Stripe.Event) {
  const payment = await recordPaymentChange(event);
  if (!payment) return; // a charge we never stored (not from a subscription invoice)
  const dispute = event.type.startsWith("charge.dispute");
  auditLogger.logPayment(
    dispute ? AuditEventType.PAYMENT_DISPUTED : AuditEventType.PAYMENT_REFUNDED,
    dispute && payment.status !== "succeeded" ? "warning" : "success",
    `Payment marked ${payment.status}`,
    { userId: payment.userId, resourceId: payment.stripePaymentId, metadata: { status: payment.status, eventType: event.type } },
  );
}

async function handleAsyncPaymentFailed(session: Stripe.Checkout.Session) {
  auditLogger.logPayment(AuditEventType.CHECKOUT_SESSION_FAILED, "failure", "Delayed payment for a checkout failed", {
    userId: session.metadata?.userId,
    resourceId: session.id,
  });
}

async function handleInvoiceFailed(invoice: Stripe.Invoice) {
  const subscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id;
  if (!subscriptionId) return;
  const synced = await retrieveAndSync(subscriptionId); // Stripe marks it past_due; we mirror that
  if (synced.ignored) return;

  auditLogger.logPayment(AuditEventType.PAYMENT_FAILED, "failure", "Invoice payment failed", {
    userId: synced.userId,
    resourceId: invoice.id,
    metadata: { amount: invoice.amount_due, currency: invoice.currency, subscriptionId: synced.subscription.id },
  });
  await sendEmail(synced.userId, "payment_failed", {
    planName: synced.plan.name,
    amount: invoice.amount_due,
    currency: invoice.currency,
    nextAttempt: invoice.next_payment_attempt ? formatDate(new Date(invoice.next_payment_attempt * 1000)) : undefined,
  });
}
