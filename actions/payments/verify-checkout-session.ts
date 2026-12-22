"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { stripe } from "@/lib/payments/stripe/config";
import { prisma } from "@/lib/prisma";

/**
 * Fallback for when the success page loads before the Stripe webhook has run.
 * Both paths write idempotently (upsert) so they can race safely.
 */
export const verifyCheckoutSession = async (sessionId: string) => {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) return { error: "Unauthorized" };

    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId);

    if (checkoutSession.payment_status !== "paid") {
      return { error: "Payment not completed" };
    }

    const subscriptionId = checkoutSession.subscription as string;
    const customerId = checkoutSession.customer as string;
    const userId = checkoutSession.metadata?.userId;
    const planId = checkoutSession.metadata?.planId;

    if (!userId || !planId || !subscriptionId) {
      return { error: "Invalid session data" };
    }

    // Ownership: only the user who started this checkout may verify it
    if (userId !== session.user.id) {
      return { error: "Unauthorized" };
    }

    const existing = await prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscriptionId },
    });
    if (existing) return { success: true, alreadyExists: true };

    const stripeSubscription = await stripe.subscriptions.retrieve(subscriptionId);
    const periodData = {
      status: stripeSubscription.status,
      currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
      currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
      cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
    };

    await prisma.subscription.upsert({
      where: { stripeSubscriptionId: subscriptionId },
      update: periodData,
      create: {
        userId,
        planId,
        stripeSubscriptionId: subscriptionId,
        stripeCustomerId: customerId,
        ...periodData,
      },
    });

    // payment_intent is null for $0 checkouts (trials, 100% coupons)
    if (checkoutSession.payment_intent) {
      const stripePaymentId = checkoutSession.payment_intent as string;
      await prisma.payment.upsert({
        where: { stripePaymentId },
        update: {},
        create: {
          userId,
          stripePaymentId,
          amount: checkoutSession.amount_total || 0,
          currency: checkoutSession.currency || "usd",
          status: "succeeded",
          description: `Subscription payment for plan ${planId}`,
        },
      });
    }

    return { success: true };
  } catch (error) {
    console.error("[VERIFY] Error verifying checkout session:", error);
    return { error: "Failed to verify checkout session" };
  }
};
