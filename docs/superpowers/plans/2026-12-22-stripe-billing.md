# Stripe Billing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin managed plans (monthly/yearly USD prices, per plan feature values, trial values), a trial, in app plan change, cancel/resume, durable webhooks and emails, all proven locally against Stripe test mode.

**Architecture:** Feature catalog in code, plan values in Postgres (validated JSON). Stripe is the source of truth for subscription state: every subscription event calls one `syncSubscription`. Admin plan saves create Stripe products and prices; prices are immutable so a price change creates a new `PlanPrice`.

**Tech Stack:** Next.js app router, Prisma 7 (`@prisma/adapter-pg`), Postgres, `stripe` ^17 (`2025-02-24.acacia`), zod, `node:test` via `tsx`, Mailpit (API :8025), Stripe CLI, test clocks.

**Spec:** `docs/superpowers/specs/2026-12-22-stripe-billing-design.md`

## Global Constraints

- Branch `feat/stripe-billing`, never `main`; PR at the end; no force push.
- USD only; amounts in cents; `currency` fixed `"usd"`.
- Stripe optional: `isStripeEnabled` false must still build and run.
- `apiVersion` stays `"2025-02-24.acacia"`; period dates read from the subscription.
- Webhook answers 503 when the secret is missing (keep), 400 on bad/missing signature.
- Plan changes: upgrade or any interval change uses `proration_behavior: "always_invoice"` + `payment_behavior: "error_if_incomplete"`; same interval downgrade uses `"create_prorations"`.
- Trial: card required (`payment_method_collection: "always"`), once per customer (`User.trialUsedAt`), warning email 3 days before (`customer.subscription.trial_will_end`).
- Access rules: `trialing` = plan values overridden by trial values; `active` and `past_due` = plan values; everything else = Free plan values.
- Public repo: nothing private in code or commits.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Trial user starts a second trial (new subscription after cancel) → refused, charged normally; test in Task 5.
- Admin edits a price while subscribers exist → old subscribers keep old price row and still resolve to their plan; test in Task 3.
- Webhook events arrive out of order (`updated` before `checkout.session.completed`) → same final row; test in Task 5.
- Stripe call succeeds but DB write fails in admin save → no orphan active price visible; error shown; test in Task 3.
- `past_due` user tries plan change → refused with "fix payment" message; test in Task 6.

---

### Task 1: Branch, environment, Stripe CLI

**Files:** Modify `.env` (gitignored), `.env.example`, `docs/DEPLOYMENT.md` (Stripe section).

**Interfaces:** Produces env keys `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` set locally (test mode).

- [ ] Step 1: `git switch -c feat/stripe-billing` after commiting nothing else; the spec and plan files commit on it.
- [ ] Step 2: Read the test mode publishable and secret keys from the Stripe dashboard (Chrome) into `.env`. Never print them.
- [ ] Step 3: Install Stripe CLI (winget or scoop, verify with `stripe --version`), `stripe login`, start `stripe listen --forward-to localhost:3000/api/webhooks/stripe` in the background and put its `whsec_` in `.env`.
- [ ] Step 4: Run `curl -s -o /dev/null -w "%{http_code}" -X POST localhost:3000/api/webhooks/stripe` → expect `400` (secret now set, no signature).
- [ ] Step 5: Commit spec, plan, `.env.example` (Stripe comment lines only).

### Task 2: Schema and migration

**Files:** Modify `prisma/schema.prisma`; create `prisma/migrations/<ts>_plans_prices_entitlements/migration.sql`; modify `types/payment.ts`.

**Interfaces:** Produces models `Plan` (fields per spec), `PlanPrice`, `StripeEvent`, `Subscription.planPriceId/trialEnd/canceledAt`, `User.trialUsedAt`.

- [ ] Step 1: Edit schema per the spec's Data model (keep `Plan.id`; drop `stripePriceId, stripeProductId(not null), amount, currency, interval, features`; rename `features` → `marketingFeatures`).
- [ ] Step 2: Hand write the migration SQL: create `PlanPrice`, copy each old `Plan` row's price into it, merge monthly+yearly rows with same `stripeProductId`+`name` into one `Plan` (keep the lowest-id row), repoint `Subscription.planId` and set `planPriceId`, delete merged rows, then drop old columns. Insert the Free plan (`isFree = true`).
- [ ] Step 3: `npx prisma migrate dev` on the local DB (verify `DATABASE_URL` points at localhost `nextjs_boilerplate` first), then `npx prisma generate`.
- [ ] Step 4: `npx tsc --noEmit` will fail in files using the old fields; list them (fixed in later tasks). Commit.

### Task 3: Entitlements and plan service (with tests)

**Files:** Create `lib/entitlements/catalog.ts`, `lib/entitlements/resolve.ts`, `lib/entitlements/index.ts`, `lib/entitlements/resolve.test.ts`, `lib/payments/stripe/plans.ts`; modify `package.json` (`"test": "tsx --test lib/**/*.test.ts"`).

**Interfaces:**
- `catalog.ts`: `FEATURES: readonly { key: string; label: string; kind: "boolean" | "limit" }[]` (one example of each, marked EXAMPLE); `type Entitlements = Record<string, boolean | number | null>`; `parseEntitlements(raw: unknown): Entitlements` (drops unknown keys, fills missing: boolean→false, limit→0, `null` kept as unlimited).
- `resolve.ts` (pure): `type PlanState = "trialing" | "active" | "past_due" | "free"`; `planStateFromStatus(status: string | null): PlanState`; `resolveEntitlements(input: { state: PlanState; plan: { entitlements: unknown; trialEntitlements: unknown } | null; free: { entitlements: unknown } }): Entitlements`.
- `index.ts`: `getEffectivePlan(userId: string): Promise<{ plan: Plan; state: PlanState }>`, `can(userId: string, key: string): Promise<boolean>`, `limitFor(userId: string, key: string): Promise<number | null>`.
- `plans.ts`: `savePlan(input: PlanInput): Promise<{ plan: Plan } | { error: string }>` where `PlanInput = { id?: string; name; slug; description; isPopular; isActive; sortOrder; trialDays; marketingFeatures: string[]; entitlements; trialEntitlements; monthlyAmount: number | null; yearlyAmount: number | null }`; `archivePlan(id: string)`.

- [ ] Step 1: Write `resolve.test.ts`: test names `trial overrides only set keys`, `past_due keeps plan values`, `canceled/no subscription falls back to free`, `unknown keys are dropped`, `null limit means unlimited`, `missing key defaults off/0`. Assert exact outputs.
- [ ] Step 2: `npm test` → fails (module missing). Implement `catalog.ts` + `resolve.ts` → pass.
- [ ] Step 3: Implement `index.ts` (reads user's `Subscription` with `status in (trialing, active, past_due)` and its `Plan`, else Free plan).
- [ ] Step 4: Implement `savePlan`: validate entitlements through `parseEntitlements`; Stripe first (product create/update; new price when amount differs from the active `PlanPrice`, archive old Stripe price after the DB commit succeeds); write DB in one transaction; on any Stripe or DB failure return `{ error }` and leave the previous active prices untouched. Block removing the last active price of an active plan with live subscribers. `archivePlan` sets `isActive=false` (never deletes). Free plan: no Stripe calls.
- [ ] Step 5: Add test (needs Stripe test keys, skipped when `STRIPE_SECRET_KEY` unset) `lib/payments/stripe/plans.test.ts`: create plan with monthly price, change amount → two `PlanPrice` rows, one active, old Stripe price archived; subscriber on old price row still resolves to the plan.
- [ ] Step 6: `npm test` passes. Commit.

### Task 4: Admin plans screens and permission

**Files:** Create `app/(protected)/(admin)/plans/page.tsx`, `plans/[id]/page.tsx`, `plans/new/page.tsx`, `components/plan-form.tsx`, `actions/plans/save-plan.ts`, `actions/plans/archive-plan.ts`, `scripts/create-plan-permissions.ts` (model on `scripts/create-blog-permissions.ts`); modify `components/app-sidebar.tsx`, `package.json` (`setup:plan-permissions`), delete `scripts/seed-plans.ts` and its npm script (replaced by admin).

**Interfaces:** Consumes `savePlan`, `archivePlan`, `FEATURES`. Produces permission `plan` with `read | create | update`, granted to the admin role.

- [ ] Step 1: Permission script, run it. Server actions call `requirePermission("plan", ...)` first, audit log each change.
- [ ] Step 2: List page (name, state, prices, subscribers, sort) and form (fields per spec, feature table from `FEATURES` with plan and trial columns, warning line on price change, "Stripe not configured" state). Follow the roles screens' components.
- [ ] Step 3: Verify in Chrome: create "Pro" ($19/$190, 14 days), edit price, archive; check Stripe dashboard shows product, two prices, old archived. Commit.

### Task 5: Pricing page, checkout, webhook sync, emails

**Files:** Modify `components/pricing-cards.tsx`, `components/pricing-section.tsx`, `app/pricing/page.tsx`, `actions/payments/get-plans.ts`, `actions/payments/create-checkout-session.ts`, `actions/payments/verify-checkout-session.ts`, `actions/payments/get-user-subscription.ts`, `app/api/webhooks/stripe/route.ts`, `lib/email-templates/{types,subscription-template}.ts`, `lib/email-service.ts`, `types/payment.ts`; create `lib/payments/stripe/sync.ts`, `lib/payments/stripe/events.ts`, `lib/payments/stripe/sync.test.ts`; delete `lib/security/webhook-event-store.ts` and its use.

**Interfaces:**
- `getActivePlans(): Promise<{ plans: (Plan & { prices: PlanPrice[]; trialEligible?: boolean })[] }>`.
- `createCheckoutSession(planPriceId: string): Promise<{ url?: string; error?: string }>`.
- `syncSubscription(sub: Stripe.Subscription): Promise<void>`: upserts the row by `stripeSubscriptionId`, resolving `planPriceId` from `sub.items.data[0].price.id`, sets `trialEnd`, `canceledAt`, `User.trialUsedAt` when `sub.trial_end` is set. Throws if the price is unknown.
- `claimEvent(id: string, type: string): Promise<boolean>` (false = duplicate already processed), `failEvent(id: string, message: string): Promise<void>`.
- `EmailType` adds `'trial_started' | 'trial_ending' | 'plan_changed' | 'cancellation_scheduled'`.

- [ ] Step 1: Failing test `sync.test.ts` (DB): `out of order events converge`, `second trial is refused (trialUsedAt set → no trial_period_days)`, `unknown price throws`. Run → fail.
- [ ] Step 2: Implement `sync.ts`, `events.ts`; rewrite webhook to: verify → `claimEvent` → switch on the seven events, each calling `syncSubscription` (invoice events resolve their subscription via `invoice.subscription`) → emails once per event (trial started on first sync with trial, trial ending, plan changed when price changed, cancellation scheduled when `cancel_at_period_end` flips true, receipt, failed, cancelled). Handler failure: `failEvent`, answer 500. Keep amount/currency check against `PlanPrice`.
- [ ] Step 3: Checkout: reject live subscription; `trial_period_days` when `plan.trialDays > 0 && !user.trialUsedAt`; `payment_method_collection: "always"`; metadata on session and `subscription_data.metadata`.
- [ ] Step 4: Pricing UI from DB with monthly/yearly switch; trial text only when applicable; remove the hard coded 14-day line.
- [ ] Step 5: Tests pass; `npx tsc --noEmit` clean for these files. Commit.

### Task 6: Billing page: change plan, cancel, resume, portal

**Files:** Create `actions/payments/change-plan.ts`, `lib/payments/stripe/change-plan.ts`, `lib/payments/stripe/change-plan.test.ts`; modify `components/billing-client.tsx`, `app/(protected)/billing/page.tsx`, `actions/payments/{cancel,resume}-subscription.ts`, `actions/payments/create-billing-portal-session.ts`, `actions/payments/index.ts`.

**Interfaces:** `changePlan(planPriceId: string): Promise<{ success: true; message: string } | { error: string }>`; pure helper `classifyChange(current: {tier order, interval}, target): { direction: "upgrade" | "downgrade"; invoiceNow: boolean }` (order = plan `sortOrder`).

- [ ] Step 1: Failing unit tests for `classifyChange`: `higher sortOrder is upgrade`, `monthly to yearly same plan is upgrade and invoices now`, `same interval lower plan is downgrade, no invoice now`, `yearly to monthly invoices now`.
- [ ] Step 2: Implement `classifyChange` and `changePlan` (rules in Global Constraints; trial: swap only; refuse `past_due`, same price, store errors mapped to messages like the existing card error text; on card error nothing changes). Call `syncSubscription` with the updated subscription.
- [ ] Step 3: Billing UI: status, trial end/renewal, past_due banner, "cancels on DATE", change plan list, cancel/resume, portal button for card and invoices. Cancel/resume read the subscription row, use new fields.
- [ ] Step 4: Configure the Stripe billing portal (test mode) via API: payment method update + invoice history only. Script `scripts/configure-portal.ts`, npm `setup:stripe-portal`.
- [ ] Step 5: Tests pass. Commit.

### Task 7: End to end proof

**Files:** Create `scripts/test-billing.ts`; modify `package.json` (`test:billing`), `docs/DEPLOYMENT.md`, `README.md` (Stripe local test section).

**Interfaces:** Consumes the running app (`localhost:3000`), `stripe listen`, Mailpit API `http://localhost:8025/api/v1/messages`, Stripe test clocks.

- [ ] Step 1: Script scenarios with assertions on DB rows and Mailpit subjects: trial subscribe → trial_will_end email → advance clock → paid + receipt; no trial plan; renewal failure with `pm_card_chargeCustomerFail` → `past_due` + failed email → recovery; upgrade charged, downgrade credited, interval switch, upgrade with failing card changes nothing; cancel, resume, final cancel → Free; replayed event id ignored; bad signature 400; second trial refused.
- [ ] Step 2: Run it; every scenario must pass. Fix real bugs found in earlier tasks.
- [ ] Step 3: Chrome run per spec (admin plan, pricing, hosted Checkout `4242…`, decline `4000000000000002`, 3DS `4000002500003155`, change plan, cancel, resume, portal) with screenshots; check each email in Mailpit.
- [ ] Step 4: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test` all green.
- [ ] Step 5: Docs, commit, push branch, `gh pr create`. Report what was and was not tested.
