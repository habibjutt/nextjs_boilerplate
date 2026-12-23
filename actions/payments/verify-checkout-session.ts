"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { stripe, isStripeEnabled, BILLING_DISABLED } from "@/lib/payments/stripe/config";
import { retrieveAndSync } from "@/lib/payments/stripe/sync";

/**
 * For when the success page loads before the Stripe webhook has run. It uses the same sync as the
 * webhook, so the two can race safely. Emails and payment records are left to the webhook.
 */
export const verifyCheckoutSession = async (sessionId: string) => {
  if (!isStripeEnabled) return { error: BILLING_DISABLED };
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) return { error: "Unauthorized" };

    const checkout = await stripe.checkout.sessions.retrieve(sessionId);
    // A free trial ends Checkout with "no_payment_required"
    if (checkout.payment_status !== "paid" && checkout.payment_status !== "no_payment_required") {
      return { error: "Payment not completed" };
    }

    const subscriptionId = typeof checkout.subscription === "string" ? checkout.subscription : checkout.subscription?.id;
    const userId = checkout.metadata?.userId;
    if (!userId || !subscriptionId) return { error: "Invalid session data" };
    if (userId !== session.user.id) return { error: "Unauthorized" }; // only the user who started this checkout

    const synced = await retrieveAndSync(subscriptionId, { userId });
    if (synced.ignored) return { error: "Invalid session data" };
    return { success: true, trialing: synced.subscription.status === "trialing" };
  } catch (error) {
    console.error("[VERIFY] Error verifying checkout session:", error);
    return { error: "Failed to verify checkout session" };
  }
};
