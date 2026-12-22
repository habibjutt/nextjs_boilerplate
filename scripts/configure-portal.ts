import "dotenv/config";
import { stripe } from "../lib/payments/stripe/config";

// Creates a Stripe billing portal configuration for payment method and invoices only.
// Plan changes and cancellation happen in the app, so there is one place for them.
// It does NOT touch your account's default portal configuration (other products may share the account).
// Then set STRIPE_PORTAL_CONFIGURATION_ID to the printed id. Usage: npm run setup:stripe-portal
async function main() {
  const config = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Manage your payment method and invoices" },
    default_return_url: `${process.env.NEXT_PUBLIC_APP_URL}/billing`,
    features: {
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "name", "address"] },
      subscription_cancel: { enabled: false },
      subscription_update: { enabled: false },
    },
    metadata: { source: "nextjs_boilerplate" },
  });
  console.log(`Created portal configuration. Add to your env:\nSTRIPE_PORTAL_CONFIGURATION_ID=${config.id}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
