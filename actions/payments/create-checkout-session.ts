"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { stripe, isStripeEnabled, BILLING_DISABLED } from "@/lib/payments/stripe/config";
import { createOrRetrieveCustomer } from "@/lib/payments/stripe/utils";
import { LIVE_STATUSES } from "@/lib/payments/stripe/plans";
import { appConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";
import { getClientIdentifier } from "@/lib/security/rate-limiter";

/** Start Stripe Checkout for one price of a plan (monthly or yearly). Adds the plan's trial when the user has never had one. */
export const createCheckoutSession = async (planPriceId: string): Promise<{ url?: string | null; error?: string }> => {
  if (!isStripeEnabled) return { error: BILLING_DISABLED };
  const requestHeaders = await headers();
  const clientIp = getClientIdentifier(requestHeaders);

  try {
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (!session?.user) {
      auditLogger.logSecurity(AuditEventType.UNAUTHORIZED_ACCESS_ATTEMPT, "Unauthorized checkout session attempt", {
        ipAddress: clientIp,
        metadata: { planPriceId },
      });
      return { error: "Authentication required" };
    }
    if (!planPriceId || typeof planPriceId !== "string") return { error: "Invalid plan" };

    const planPrice = await prisma.planPrice.findUnique({ where: { id: planPriceId }, include: { plan: true } });
    if (!planPrice || !planPrice.isActive || !planPrice.plan.isActive || planPrice.plan.isFree) {
      auditLogger.logPayment(AuditEventType.CHECKOUT_SESSION_FAILED, "failure", "Invalid or inactive plan", {
        userId: session.user.id,
        ipAddress: clientIp,
        metadata: { planPriceId, found: !!planPrice },
      });
      return { error: "Plan not available" };
    }
    const { plan } = planPrice;

    // One live subscription per user: a second one would double charge. Changing plan happens on the billing page.
    const live = await prisma.subscription.findFirst({ where: { userId: session.user.id, status: { in: LIVE_STATUSES } } });
    if (live) return { error: "You already have a subscription. Change your plan from the billing page." };

    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { trialUsedAt: true } });
    const trialDays = plan.trialDays > 0 && !user?.trialUsedAt ? plan.trialDays : 0;

    const customerId = await createOrRetrieveCustomer(session.user.id, session.user.email);
    const metadata = { userId: session.user.id, planId: plan.id, planPriceId: planPrice.id, trialDays: String(trialDays) };

    // Only one open checkout per customer, or two tabs could both be paid. The same choice gets the same page back.
    const { data: open } = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 });
    const same = open.find((s) => s.metadata?.planPriceId === planPrice.id && s.metadata?.trialDays === metadata.trialDays);
    await Promise.all(open.filter((s) => s !== same).map((s) => stripe.checkout.sessions.expire(s.id)));
    if (same?.url) return { url: same.url };

    const checkoutSession = await stripe.checkout.sessions.create(
      {
        customer: customerId,
        mode: "subscription",
        adaptive_pricing: { enabled: false }, // USD only: no local currency conversion at Checkout
        payment_method_types: ["card"],
        payment_method_collection: "always", // a card is required even for a free trial
        line_items: [{ price: planPrice.stripePriceId, quantity: 1 }],
        subscription_data: { metadata, ...(trialDays ? { trial_period_days: trialDays } : {}) },
        success_url: `${appConfig.url}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appConfig.url}/payment/cancel?from=checkout`,
        metadata,
      },
      // A double click gets the same session back. The closed session is in the key, or going back to an earlier
      // choice within a minute would return the page that was just closed.
      { idempotencyKey: `checkout_${session.user.id}_${planPrice.id}_${trialDays}_${Math.floor(Date.now() / 60_000)}_${open[0]?.id ?? ""}` },
    );

    auditLogger.logPayment(AuditEventType.CHECKOUT_SESSION_CREATED, "success", "Checkout session created", {
      userId: session.user.id,
      email: session.user.email,
      ipAddress: clientIp,
      resourceId: checkoutSession.id,
      metadata: { plan: plan.slug, interval: planPrice.interval, amount: planPrice.amount, trialDays },
    });
    return { url: checkoutSession.url };
  } catch (error) {
    auditLogger.logPayment(AuditEventType.CHECKOUT_SESSION_FAILED, "failure", "Failed to create checkout session", {
      ipAddress: clientIp,
      error: error instanceof Error ? error : new Error(String(error)),
      metadata: { planPriceId },
    });
    return { error: "Unable to process request" };
  }
};
