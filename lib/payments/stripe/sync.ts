import type Stripe from "stripe";
import type { Plan, PlanPrice, Subscription } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";
import { stripe } from "./config";

export type SyncResult =
  | { ignored: true }
  | { ignored: false; userId: string; subscription: Subscription; plan: Plan; planPrice: PlanPrice };

const toDate = (s: number | null | undefined) => (s ? new Date(s * 1000) : null);

/**
 * The one place a Stripe subscription becomes a Subscription row. Every subscription event, the
 * success page and every customer action call this, so event order does not matter and a plan change
 * made anywhere (app, billing portal, Stripe dashboard) lands the same way.
 *
 * Subscriptions that are not ours (another product on the same Stripe account) are ignored.
 * A subscription that carries our metadata but has an unknown price is a real problem and throws.
 */
export async function syncSubscription(sub: Stripe.Subscription, opts: { userId?: string } = {}): Promise<SyncResult> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const priceId = sub.items.data[0]?.price.id;
  const metaUserId = sub.metadata?.userId || opts.userId;

  const planPrice = priceId
    ? await prisma.planPrice.findUnique({ where: { stripePriceId: priceId }, include: { plan: true } })
    : null;
  if (!planPrice) {
    if (metaUserId) throw new Error(`Unknown Stripe price ${priceId} on subscription ${sub.id}`);
    auditLogger.logPayment(AuditEventType.SUBSCRIPTION_UPDATED, "warning", "Ignored a subscription that is not ours", {
      resourceId: sub.id,
      metadata: { priceId },
    });
    return { ignored: true };
  }

  const user = metaUserId
    ? await prisma.user.findUnique({ where: { id: metaUserId }, select: { id: true, trialUsedAt: true } })
    : await prisma.user.findUnique({ where: { stripeCustomerId: customerId }, select: { id: true, trialUsedAt: true } });
  if (!user) {
    // The user is gone (account deleted: its subscription is cancelled first, so Stripe's events arrive after the row is deleted).
    // Throwing would make Stripe retry an event that can never succeed.
    auditLogger.logPayment(AuditEventType.SUBSCRIPTION_UPDATED, "warning", "Ignored a subscription whose user no longer exists", {
      resourceId: sub.id,
      metadata: { userId: metaUserId ?? null },
    });
    return { ignored: true };
  }

  const { plan, ...price } = planPrice;
  const data = {
    planId: plan.id,
    planPriceId: price.id,
    status: sub.status,
    currentPeriodStart: toDate(sub.current_period_start)!,
    currentPeriodEnd: toDate(sub.current_period_end)!,
    trialEnd: toDate(sub.trial_end),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    canceledAt: toDate(sub.canceled_at),
  };
  const subscription = await prisma.subscription.upsert({
    where: { stripeSubscriptionId: sub.id },
    update: data,
    create: { ...data, userId: user.id, stripeSubscriptionId: sub.id, stripeCustomerId: customerId },
  });

  // One trial per customer: remember that this user has had one
  if (sub.trial_start && !user.trialUsedAt) {
    await prisma.user.update({ where: { id: user.id }, data: { trialUsedAt: new Date() } });
  }

  return { ignored: false, userId: user.id, subscription, plan, planPrice: price };
}

/** Fetch the latest state from Stripe and sync it, so a late or replayed event can never write stale data. */
export async function retrieveAndSync(subscriptionId: string, opts: { userId?: string } = {}): Promise<SyncResult> {
  return syncSubscription(await stripe.subscriptions.retrieve(subscriptionId), opts);
}
