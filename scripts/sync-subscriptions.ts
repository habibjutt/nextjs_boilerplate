import "dotenv/config";
import { prisma } from "../lib/prisma";
import { stripe } from "../lib/payments/stripe/config";
import { syncSubscription } from "../lib/payments/stripe/sync";

// Repairs the database from Stripe: every subscription of every user with a Stripe customer is synced.
// Safe to run any time (it is the same sync the webhook uses). Usage: npm run sync:subscriptions
async function main() {
  const users = await prisma.user.findMany({ where: { stripeCustomerId: { not: null } }, select: { id: true, email: true, stripeCustomerId: true } });
  let synced = 0;
  let ignored = 0;
  for (const user of users) {
    for await (const sub of stripe.subscriptions.list({ customer: user.stripeCustomerId!, status: "all" })) {
      try {
        const res = await syncSubscription(sub, { userId: user.id });
        if (res.ignored) ignored++;
        else {
          synced++;
          console.log(`${user.email}: ${sub.id} -> ${res.plan.name} (${sub.status})`);
        }
      } catch (e) {
        console.error(`${user.email}: ${sub.id} failed:`, e instanceof Error ? e.message : e);
      }
    }
  }
  console.log(`Done. ${synced} synced, ${ignored} ignored (not from this app).`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
