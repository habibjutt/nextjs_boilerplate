"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { stripe, isStripeEnabled, BILLING_DISABLED } from "@/lib/payments/stripe/config";
import { prisma } from "@/lib/prisma";
import { syncSubscription } from "@/lib/payments/stripe/sync";
import { LIVE_STATUSES } from "@/lib/payments/stripe/plans";

/** Undo a scheduled cancellation while the subscription is still running. */
export const resumeSubscription = async (subscriptionId: string) => {
  if (!isStripeEnabled) return { error: BILLING_DISABLED };
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) return { error: "Unauthorized" };

    const subscription = await prisma.subscription.findUnique({ where: { id: subscriptionId, userId: session.user.id } });
    if (!subscription) return { error: "Subscription not found" };
    if (!LIVE_STATUSES.includes(subscription.status)) return { error: "This subscription has ended. Choose a plan to subscribe again." };
    if (!subscription.cancelAtPeriodEnd) return { error: "This subscription is not scheduled to cancel" };

    const updated = await stripe.subscriptions.update(subscription.stripeSubscriptionId, { cancel_at_period_end: false });
    await syncSubscription(updated, { userId: session.user.id });
    return { success: true };
  } catch (error) {
    console.error("Error resuming subscription:", error);
    return { error: "Failed to resume subscription" };
  }
};
