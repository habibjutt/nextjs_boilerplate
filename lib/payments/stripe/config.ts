import Stripe from "stripe";

/** Stripe is on when a secret key is set, unless NEXT_PUBLIC_ENABLE_STRIPE="false". */
export const isStripeEnabled =
  !!process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_ENABLE_STRIPE !== "false";

/** Returned by payment actions when Stripe is off, so the UI shows a message instead of a crash. */
export const BILLING_DISABLED = "Billing is not enabled";

let client: Stripe | undefined;

/**
 * Lazy client: importing this module never throws, so `next build` and products that
 * don't use Stripe work without STRIPE_SECRET_KEY. It only throws when actually used.
 */
export const stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    if (!isStripeEnabled) {
      throw new Error("Stripe is disabled or STRIPE_SECRET_KEY is not set");
    }
    client ??= new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2025-02-24.acacia",
      typescript: true,
    });
    return Reflect.get(client, prop);
  },
});

export const stripeConfig = {
  publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
  // No "" fallback: an empty secret would let anyone forge a valid-looking signature
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  currency: "usd",
};
