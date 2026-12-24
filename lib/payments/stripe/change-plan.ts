import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";
import { classifyChange } from "@/lib/payments/classify-change";
import { stripe } from "./config";
import { LIVE_STATUSES } from "./plans";
import { syncSubscription } from "./sync";

export class PlanChangeError extends Error {}

const FIX_PAYMENT = "Your last payment failed. Fix your payment first in Manage Billing.";

function cardMessage(err: Stripe.errors.StripeError): string | null {
  if (err.type === "StripeCardError") return `${err.message} Your plan was not changed.`;
  if (err.type === "StripeInvalidRequestError" && err.code === "subscription_payment_intent_requires_action") {
    // ponytail: no in-app 3D Secure step. Upgrade path: payment_behavior "pending_if_incomplete" + the invoice's hosted page.
    return "Your bank needs to confirm this payment. Your plan was not changed. Update your card in Manage Billing and try again.";
  }
  return null;
}

/**
 * Move a subscriber to another plan price. Throws PlanChangeError with a message safe to show.
 * Upgrades and any interval change are charged now and fail without changing anything if the card fails.
 * A same interval downgrade applies now and the unused part is credited to the next invoice.
 * During a trial the price is swapped with no charge and the trial end is unchanged.
 */
export async function changePlan(userId: string, planPriceId: string): Promise<{ message: string; direction: "upgrade" | "downgrade" }> {
  const target = await prisma.planPrice.findUnique({ where: { id: planPriceId }, include: { plan: true } });
  if (!target || !target.isActive || !target.plan.isActive || target.plan.isFree) {
    throw new PlanChangeError("That plan is not available right now.");
  }

  const row = await prisma.subscription.findFirst({
    where: { userId, status: { in: LIVE_STATUSES } },
    orderBy: { createdAt: "desc" },
    include: { planPrice: { include: { plan: true } } },
  });
  if (!row) throw new PlanChangeError("Choose a plan to subscribe.");
  if (row.status === "past_due") throw new PlanChangeError(FIX_PAYMENT);

  let sub: Stripe.Subscription;
  try {
    sub = await stripe.subscriptions.retrieve(row.stripeSubscriptionId);
  } catch (err) {
    if (err instanceof Stripe.errors.StripeError && err.statusCode === 404) throw new PlanChangeError("Choose a plan to subscribe.");
    throw err;
  }
  if (sub.status === "past_due") throw new PlanChangeError(FIX_PAYMENT);
  if (sub.status !== "active" && sub.status !== "trialing") throw new PlanChangeError("Choose a plan to subscribe.");
  if (sub.items.data.length !== 1) throw new PlanChangeError("This subscription can't be changed here. Use Manage Billing.");

  const item = sub.items.data[0];
  if (item.price.id === target.stripePriceId) throw new PlanChangeError("You're already on this plan.");

  const current =
    (await prisma.planPrice.findUnique({ where: { stripePriceId: item.price.id }, include: { plan: true } })) ?? row.planPrice;
  const { direction, invoiceNow } = classifyChange(
    { sortOrder: current.plan.sortOrder, interval: current.interval, amount: current.amount },
    { sortOrder: target.plan.sortOrder, interval: target.interval, amount: target.amount },
  );
  const trialing = sub.status === "trialing";

  let updated: Stripe.Subscription;
  try {
    updated = await stripe.subscriptions.update(sub.id, {
      items: [{ id: item.id, price: target.stripePriceId }],
      metadata: { ...sub.metadata, planId: target.plan.id, planPriceId: target.id },
      ...(trialing
        ? { proration_behavior: "none" as const }
        : invoiceNow
          ? { proration_behavior: "always_invoice" as const, payment_behavior: "error_if_incomplete" as const }
          : { proration_behavior: "create_prorations" as const }),
    });
  } catch (err) {
    if (err instanceof Stripe.errors.StripeError) {
      const message = cardMessage(err);
      if (message) throw new PlanChangeError(message);
    }
    throw err;
  }

  // Stripe has changed the plan by now. The webhook writes the same row, so if this fails it heals itself.
  let synced = true;
  try {
    await syncSubscription(updated, { userId });
  } catch (err) {
    synced = false;
    console.error("Plan change: could not save the new plan", err);
  }

  auditLogger.logPayment(AuditEventType.PLAN_CHANGED, "success", `Plan changed (${direction})`, {
    userId,
    resourceId: row.id,
    metadata: { from: current.plan.slug, fromInterval: current.interval, to: target.plan.slug, toInterval: target.interval, invoiceNow, trialing, synced },
  });

  const where = `${target.plan.name} (${target.interval === "year" ? "yearly" : "monthly"})`;
  let message: string;
  if (trialing) message = `You're now on ${where}. Billing starts when your trial ends.`;
  else if (direction === "upgrade") message = `You're now on ${where}. The prorated difference was charged.`;
  else if (invoiceNow) message = `You're now on ${where}. Your new billing cycle started today and the unused part of your old plan was applied to the first invoice.`;
  else message = `You're now on ${where}. The unused part of your old plan is credited to your next invoice.`;
  if (!synced) message += " It may take a minute to show on your account.";
  return { message, direction };
}
