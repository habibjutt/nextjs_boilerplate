# Stripe billing: plans from the admin, trial, plan changes, tested locally

Status: draft, waiting for approval. Date: 2026-12-22.

## Intent

Every SaaS built on this boilerplate needs subscriptions that work like a production product. Today checkout, cancel and a webhook exist, but plans come from a seed script with hand-copied Stripe IDs, the trial is only a sentence on the pricing page, and a customer cannot change plan. The owner wants:

- Plans created, named and priced in the admin panel (2 to 3 paid plans plus Free), USD only.
- Each plan decides which features it unlocks and how much of each. A trial can have its own, smaller values.
- Customer flows that work end to end: subscribe, trial, upgrade, downgrade, cancel, resume, failed payment, with emails.
- Everything proven locally against Stripe test mode, including webhooks and the emails.

Later, real product features will be gated by plan ("only on Pro"). This work builds the mechanism and proves it with one example feature. It does not gate real product features.

## Goals

1. Admin creates, edits, orders, activates and archives plans. Stripe products and prices are created by the app, never copied by hand.
2. A plan has an optional monthly and an optional yearly USD price. The public pricing page shows a monthly/yearly switch.
3. A **feature catalog in code** lists what can be gated (key, label, kind: on/off or number limit). Each plan stores a value per catalog feature, plus optional trial values that override them during a trial.
4. One server API answers every access question: `can(userId, key)` and `limitFor(userId, key)`. It knows if the user is on a paid plan, in a trial, past due, or on Free.
5. Trial: per plan `trialDays` (0 = no trial). Card required. Once per customer. A truthful pricing page (shows the trial only when the plan has one).
6. Plan change in the app: upgrade, downgrade, switch monthly/yearly. Cancel at period end, resume. Payment method and invoices through the Stripe billing portal.
7. Webhooks are the source of truth, are idempotent, survive restarts, and are verified locally with the Stripe CLI.
8. Emails: trial started, trial ending (3 days before), subscription active, plan changed, payment receipt, payment failed, cancel scheduled, cancelled.

## Non-goals

- Gating real product features. One example feature only.
- Multi currency, taxes, coupons, seat based billing, metered usage, one time purchases, marketplace/Connect.
- Mobile in app purchases.
- Counting usage against limits. `limitFor` returns the limit. The product counts its own usage.
- Customer facing invoice PDF generation (Stripe hosts invoices).

## Anti-goals (a failure even if it "works")

- A plan change that leaves the customer on the new plan with a failed payment.
- A fake or replayed webhook changing a subscription.
- The pricing page promising a trial the checkout does not give.
- Gate checks scattered across the code with hardcoded plan names.
- Prices edited in the admin silently changing what existing customers pay.

## Constraints

- Public repo. Nothing private in code, commits, or docs.
- Next.js app router, Prisma, Postgres, `stripe` ^17 with `apiVersion` `2025-02-24.acacia` (period dates are on the subscription in this version; if the SDK is upgraded, they move to the subscription items).
- Stripe must stay optional: the app still builds and runs without keys (`isStripeEnabled`). Admin plans screens show a clear "Stripe is not configured" state.
- Reuse existing pieces: `lib/payments/stripe/config.ts`, `createOrRetrieveCustomer`, `EmailService` and templates in `lib/email-templates`, `auditLogger`, the roles and permissions system (`requirePermission`), the `(admin)` layout and its list/form patterns, `Setting` and site settings, `components/pricing-cards.tsx`, `billing-client.tsx`.
- Local tools: Postgres and Mailpit already run in Docker (Mailpit UI and API on port 8025). Stripe CLI is not installed and must be installed.
- Test mode only. No live keys are touched.

## Approaches considered

| | Idea | Trade off |
|---|---|---|
| A | Plans and limits are constants in code | Simple and typed, but the admin cannot create or change plans. Fails the main goal |
| B | Admin edits everything, feature names are free text | Flexible, but a typo silently breaks a gate and the admin form has nothing to pick from |
| **C** | Feature catalog in code, plan values in the database | One extra line per new feature in code (needed anyway, the code must check it). Admin form builds itself from the catalog. **Chosen by the owner** |

## Design

### Data model (Prisma)

Replace the one-row-per-interval `Plan` with a plan that owns prices.

- `Plan`: `id`, `name`, `slug` (unique), `description`, `sortOrder`, `isPopular`, `isActive`, `isFree` (the Free plan has no prices and applies to anyone without a paid subscription; exactly one), `trialDays` (default 0), `marketingFeatures String[]` (the bullet text on the pricing page, separate from gating), `entitlements Json`, `trialEntitlements Json?`, `stripeProductId String?`.
- `PlanPrice` (new): `id`, `planId`, `interval` (`month` or `year`), `amount` (cents, USD), `currency` (fixed `usd`), `stripePriceId` (unique), `isActive`. A plan has at most one active price per interval.
- `Subscription`: keep the fields, point `planId` at `Plan`, add `planPriceId` (to `PlanPrice`), `trialEnd DateTime?`, `canceledAt DateTime?`. `status` stays the raw Stripe status string.
- `User`: add `trialUsedAt DateTime?` (set when a subscription with a trial is created). Trial eligibility = `trialUsedAt` is null.
- `StripeEvent` (new): `id` (Stripe event id, primary key), `type`, `processedAt`, `error String?`. Replaces the in-memory dedupe in `lib/security/webhook-event-store.ts`.
- A migration moves existing `Plan` rows: group rows by `stripeProductId` and name into one `Plan` with up to two `PlanPrice` rows, and repoint existing `Subscription` rows. Existing subscriptions keep working.

### Feature catalog and entitlements

- `lib/entitlements/catalog.ts`: a typed list, for example `{ key: "csv_export", label: "CSV export", kind: "boolean" }` and `{ key: "projects", label: "Projects", kind: "limit" }`. A limit value of `null` means unlimited. The catalog ships with exactly one example boolean and one example limit, clearly marked as examples to replace.
- `entitlements` and `trialEntitlements` are validated against the catalog on every admin save (zod). Unknown keys are dropped on read, missing keys fall back to off / 0.
- `lib/entitlements/index.ts` exports:
  - `getEffectivePlan(userId)` returning `{ plan, state }` where state is `trialing | active | past_due | free`.
  - `can(userId, key)` and `limitFor(userId, key)`.
- Resolution rules (the owner may change these, they are in one function):
  - `trialing`: plan values overridden by `trialEntitlements` where set.
  - `active`: plan values.
  - `past_due`: plan values stay (grace) while Stripe retries. The billing page shows a fix payment banner.
  - `canceled`, `unpaid`, `incomplete_expired`, no subscription: Free plan values.
  - `cancelAtPeriodEnd`: plan values until the period ends, then the `customer.subscription.deleted` event moves the user to Free.
- A `node:test` file covers the resolver (all states, override rules, unknown keys). No new dependency.

### Admin: plans

- New `(admin)/plans` list and editor, behind a new permission `plan` with actions `read`, `create`, `update` (seeded into the permissions system, granted to the admin role). Follows the layout and patterns of the existing roles screens.
- Editor fields: name, slug, description, popular, active, sort order, trial days, monthly price, yearly price, marketing bullets, and a table with one row per catalog feature and two columns (plan value, trial value, blank = same as plan).
- Saving creates or updates Stripe in this order, and writes the database only after Stripe succeeds:
  1. Plan name, description change: update the Stripe product (create it on first save).
  2. Price amount change: Stripe prices are immutable, so create a new Stripe price, mark the old `PlanPrice` inactive, archive the old Stripe price. Existing subscribers stay on the old price until they change plan. The editor shows a one line warning about this.
  3. Price removed: archive the Stripe price, mark inactive. Blocked if it would leave an active plan with no price while it still has active subscribers on it (message explains).
- A plan with active subscribers cannot be deleted, only archived (`isActive = false`). Archived plans disappear from the pricing page but keep working for current subscribers.
- Stripe not configured: the screens load, saving works for the Free plan only, paid prices show "Add Stripe keys to enable".
- Every change goes to the audit log.

### Pricing page and checkout

- `components/pricing-cards.tsx` and `pricing-section.tsx` read active plans and prices from the database, show a monthly/yearly switch, show "N day free trial" only when `trialDays > 0` and the user is trial eligible. The hard coded "All plans include a 14-day free trial" line is removed.
- `createCheckoutSession(priceId)`: validates the price is an active `PlanPrice`, sets `subscription_data.trial_period_days` when the plan has trial days and the user is eligible, `payment_method_collection: "always"`, and `metadata` with user, plan and price ids on both the session and the subscription. Idempotency key stays. A user with a live subscription cannot start a second checkout (they change plan instead).
- Success page keeps working with `verify-checkout-session`, now also handling `trialing` and $0 sessions.

### Webhooks

- One function `syncSubscription(stripeSubscription)` writes the whole `Subscription` row (status, price, plan, period, trial end, cancel flags) from Stripe data. Every subscription event calls it, so a plan change made anywhere (app, portal, dashboard) lands correctly, and event order does not matter.
- Events handled: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.trial_will_end`, `invoice.payment_succeeded`, `invoice.payment_failed`.
- Durability: insert the event id into `StripeEvent` first (unique); a duplicate is acknowledged without work. If processing throws, the row stores the error, the endpoint answers 500 and Stripe retries; the retry reprocesses. Handlers are idempotent (upserts), so a retry is safe.
- Kept: refuse with 503 when the secret is missing, signature verification, amount and currency checks against `PlanPrice`, audit logging.
- Emails are sent from the handler after the database write, failures are logged and do not fail the webhook. Each email is sent at most once per Stripe event (guarded by the event row).

### Customer billing page

- Shows plan, price, status, trial end or next renewal, a banner for `past_due` and for "cancels on DATE".
- **Change plan**: list of other active plans and intervals. Rules (the Fixpenses behaviour the owner already uses):
  - Upgrade or any interval change: `proration_behavior: always_invoice`, `payment_behavior: error_if_incomplete`. If the card fails, nothing changes and the user sees why.
  - Same interval downgrade: applies now, unused part credited to the next invoice.
  - During a trial: the price swaps, no charge, trial end unchanged.
  - Blocked while `past_due` (fix the payment first).
- **Cancel** at period end (works during a trial: it ends at trial end, never charges). **Resume** while still before the end date.
- **Manage payment method and invoices**: Stripe billing portal, configured for payment method update and invoice history, with plan switching and cancellation turned off there so there is one place for those.

### Emails

New templates `trial_started`, `trial_ending`, `plan_changed`, `cancellation_scheduled`, next to the existing ones (`subscription_created`, `payment_receipt`, `payment_failed`, `subscription_cancelled`). Plan names come from the database, never raw ids (the current created email prints the plan id).

### Local testing and proof (part of the deliverable)

1. Install Stripe CLI, `stripe login`, `stripe listen --forward-to localhost:3000/api/webhooks/stripe`; its signing secret goes in `.env`. Test keys are copied from the Stripe dashboard (test mode) into the gitignored `.env`.
2. `scripts/test-billing.ts`: drives Stripe test mode with a **test clock** against the running app and local database, and asserts database state and received emails (Mailpit API). Scenarios:
   - Subscribe with trial, trial ending email, trial converts to paid, receipt.
   - Subscribe without trial plan.
   - Card declined at checkout, and card that attaches but fails on renewal (`past_due`, failed email, recovery by retry).
   - Upgrade (charged), downgrade (credited), interval switch, upgrade with a failing card changes nothing.
   - Cancel at period end, resume, final cancellation, back to Free.
   - Duplicate and replayed webhook event, bad signature, missing secret.
   - Second trial attempt refused.
3. Browser run in Chrome with Stripe test cards: admin creates a plan with trial, pricing page shows it, hosted Checkout with `4242...`, decline card `4000000000000002`, 3D Secure card, billing page change plan, cancel, resume, portal. Screenshots and the Mailpit inbox checked for each email.
4. `npm run lint`, type check and build must pass. The `node:test` resolver tests run with one npm script.
5. Final report lists exactly what was and was not tested.

## Decisions I made (owner may change)

- Free plan is a real plan row. Past due keeps access (grace). Billing portal does not switch plans.
- Entitlements stored as validated JSON on the plan, not as separate rows.
- Trial: 3 day warning email, card required, once per customer, set per plan.
- No new test framework: `node:test` plus one scripted scenario runner plus a browser run.

Added after the builder check (also my calls):

- **3D Secure on an in app upgrade:** the charge uses `error_if_incomplete`, so a card that needs authentication fails with a clear message ("Your bank needs to confirm this payment. Your plan was not changed. Update your card in Manage Billing and try again.") and nothing changes. Known ceiling: such cards cannot upgrade in the app. Upgrade path later: `pending_if_incomplete` plus the invoice's hosted page.
- **Upgrade versus downgrade:** between different plans, direction is decided by plan `sortOrder` (higher = bigger plan). Any change of interval (even a downgrade, or the same plan monthly to yearly) invoices now with `always_invoice`. The unused part of the old price is credited against that new invoice. If the credit is bigger than the new invoice, the rest stays as Stripe customer credit on the next invoices. Nothing is refunded to the card. Only a same interval downgrade uses `create_prorations` (credit on the next invoice).
- **One live subscription per user:** enforced in the app (checkout and change plan refuse a second one). No database unique index, because a second subscription created from the Stripe dashboard must still sync instead of making the webhook fail and retry forever. If more than one live row exists, the resolver uses the newest.
- **Editing a plan changes access for current subscribers at once.** That is how an admin edited plan should behave. To keep old terms for existing customers, create a new plan and archive the old one. Trial values and trial days follow the plan's current values, also for someone already in a trial.

Added later at the owner's request (admin dashboard on real data):

- The admin dashboard drops its template dummy data (chart and table) and shows data from the database: total customers, paid subscribers, customers on a free trial, trials expired (trial ended, no live subscription), past due, cancelling, MRR (active plans only, yearly counted per month), revenue last 30 days and all time, trial conversion (ended trials that became paid), customers per plan (Free, trial, paid, past due), new subscriptions and revenue per day (90 days), and lists of customers on trial, with expired trials, and past due.
- Computed in `lib/admin/billing-stats.ts`, a plain server module (not a server action, so it is not callable from outside the admin page).

## Left to the builder

File and component names, exact zod schemas, the migration SQL for existing rows, form styling (follow the existing admin screens), email copy and design (follow `base-template.ts`), Stripe CLI install method on Windows, and the exact order of commits. Work happens on a feature branch with a PR, never on `main`.
