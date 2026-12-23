# Feature flags, newsletter signup and email code login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin switches for optional features, a newsletter signup with texts editable in Settings, and passwordless sign in with a 6 digit email code.

**Architecture:** One flag helper (`lib/features.ts`) combines the env switch with an admin flag stored in the `Setting` table (`feature.<key>`), cached 30 seconds in memory. Every place that read `appConfig.features.{blog,organizations,apiKeys}` reads it instead. Newsletter is a table, one API route and a footer form. Email code login reuses the installed Better Auth `emailOTP` plugin; a pure decision function drives the server checks in `lib/auth.ts`.

**Tech Stack:** Next.js 16, Prisma 7 (Postgres), Better Auth `emailOTP`, zod 4, shadcn `Switch`, `node:test` run with `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-23-feature-flags-newsletter-email-login-design.md`

## Global Constraints

* Env is the hard limit: effective flag = env allows **and** admin flag on. Admin can never turn on what env turned off.
* Flag storage: `Setting` rows, key `feature.<name>`, value `"true"`/`"false"`, type `boolean`. No row means on. Flags: `blog`, `organizations`, `apiKeys`, `newsletter`, `emailLogin`.
* `emailLogin` env allows only when `getEmailProviderName() !== "none"`. `newsletter` env always allows.
* No database query on every request: flags are cached in memory for 30 seconds. A change must show on every instance within about a minute.
* Admin list/settings pages follow the layout rules in `CLAUDE.md`. Newsletter texts live in the admin Settings page.
* Use what is installed: Better Auth `emailOTP`, `Setting` table, `lib/security/rate-limiter.ts` (`rateLimit`, `getClientIdentifier`), `EmailService`, shadcn `Switch`. No new dependency.
* `.env` and `.env.example` stay the same. No new env variable is planned.
* The repo is public: keep private notes out of code, commits and the PR.
* Work on branch `feat/feature-flags-newsletter-email-login`. Never commit on `main`. Never force push. Open the PR with `gh pr create`, then wait. Merge only when the user says "merge".
* Before any Prisma command, confirm `DATABASE_URL` points at the local Docker database. Do not print it.
* Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. The PR body ends with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## Review Focus

Inputs the spec implies but its sections do not spell out. Each has a test in the task that owns the code.

1. Email typed with capitals or spaces (`"  Foo@Bar.COM "`) for the newsletter: stored as `foo@bar.com`. Task 4.
2. Subscribing the same email twice: same `200` reply as the first time, one row only. Task 4.
3. A flag row with a strange value (`"yes"`, `""`, `"TRUE"`): counts as on, only the exact `"false"` turns it off. Task 1.
4. Database unreadable when flags load: fall back to the env values, never throw. Task 1.
5. Code sign in: a 2FA user is refused only at the verify step; an unknown email and a 2FA email get the same "send code" reply; a wrong code never deletes an unverified user's password. Task 5.

---

## File Structure

| File | Responsibility |
|---|---|
| `lib/features-shared.ts` (new) | Pure: keys, labels, `resolveFeatures`, `loadFeatures`. No server imports. |
| `lib/features-shared.test.ts` (new) | Tests for the above. |
| `lib/features.ts` (new) | Server: env map, 30 s cache, `getFeatures`, `isFeatureOn`, `clearFeaturesCache`. |
| `actions/settings/feature-flags.ts` (new) | Server actions `getFeatureRows`, `setFeature`. |
| `components/feature-flags-panel.tsx` (new) | Features tab content. |
| `lib/newsletter.ts`, `lib/newsletter.test.ts` (new) | Email schema and default texts. |
| `app/api/newsletter/route.ts` (new) | `POST` subscribe. |
| `components/newsletter-form.tsx` (new) | Footer form. |
| `lib/email-code-login.ts`, `lib/email-code-login.test.ts` (new) | Pure decision for code sign in. |
| `components/email-code-login.tsx` (new) | Two step code form. |
| Modified | `proxy.ts`, `app/layout.tsx`, `app/sitemap.ts`, `app/(protected)/(admin)/account/page.tsx`, `components/features-provider.tsx`, `components/footer.tsx`, `lib/site-settings-shared.ts`, `app/(protected)/(admin)/settings/page.tsx`, `prisma/schema.prisma`, `lib/auth.ts`, `components/login-form.tsx`, `app/login/page.tsx`, `package.json` (`test` script) |

---

### Task 1: Flag core

**Files:**
- Create: `lib/features-shared.ts`, `lib/features-shared.test.ts`, `lib/features.ts`
- Modify: `package.json` (add `lib/features-shared.test.ts` to the `test` script list)

**Interfaces:**
- Produces (`lib/features-shared.ts`):
  - `FEATURE_KEYS` = `["blog","organizations","apiKeys","newsletter","emailLogin"] as const`; `type FeatureKey`; `type FeatureMap = Record<FeatureKey, boolean>`
  - `FEATURE_INFO: Record<FeatureKey, { label: string; description: string }>`
  - `featureSettingKey(key: FeatureKey): string` returns `feature.<key>`
  - `resolveFeatures(rows: { key: string; value: string }[], envAllows: FeatureMap): FeatureMap`
  - `loadFeatures(readRows: () => Promise<{ key: string; value: string }[]>, envAllows: FeatureMap): Promise<FeatureMap>`
- Produces (`lib/features.ts`, server only):
  - `featureEnv(): FeatureMap` (blog/organizations/apiKeys from `appConfig.features`, `newsletter: true`, `emailLogin: getEmailProviderName() !== "none"`)
  - `getFeatures(): Promise<FeatureMap>` (30 s memory cache), `isFeatureOn(key: FeatureKey): Promise<boolean>`, `clearFeaturesCache(): void`

- [ ] **Step 1: Write the failing tests** in `lib/features-shared.test.ts` (`node:test`, `assert/strict`, same style as `lib/callback-url.test.ts`). Names and assertions:
  - `env off wins over an admin flag that is on`: rows `[{key:"feature.blog",value:"true"}]`, env `blog:false` → `blog === false`.
  - `no row means on when env allows`: rows `[]`, env all true → every key true.
  - `admin false turns a feature off`: row `feature.newsletter = "false"` → `newsletter === false`, others true.
  - `only the exact string false turns a feature off`: values `"yes"`, `""`, `"TRUE"` → `blog === true`.
  - `ignores unknown keys and non feature keys`: rows `siteTitle`, `feature.nope` → result equals all true, and has exactly the five keys.
  - `loadFeatures falls back to env when the read throws`: reader throws, env `{...allTrue, apiKeys:false}` → resolves to that env map.
- [ ] **Step 2: Run** `npx tsx --test lib/features-shared.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `lib/features-shared.ts`** with the signatures above. `resolveFeatures`: for each key, `envAllows[key] && row?.value !== "false"`. `loadFeatures`: try `readRows()`, on error `console.error` and return a copy of `envAllows`. Labels and descriptions are plain English, one line each (for example blog: "Blog", "Public blog and the blog admin pages").
- [ ] **Step 4: Run** the same command. Expected: 6 tests PASS.
- [ ] **Step 5: Implement `lib/features.ts`.** `getFeatures` keeps `{ at: number; value: FeatureMap } | null` at module level and reuses it for 30 000 ms; otherwise calls `loadFeatures(() => db.setting.findMany({ where: { key: { startsWith: "feature." } }, select: { key: true, value: true } }), featureEnv())`. `clearFeaturesCache` sets it to null. Add the test file to the `test` script in `package.json`.
- [ ] **Step 6: Run** `npm test` and `npx tsc --noEmit`. Expected: all pass, no type errors.
- [ ] **Step 7: Commit** `feat: feature flag core (env limit plus admin flag, cached 30s)`.

---

### Task 2: Features tab in admin Settings

**Files:**
- Create: `actions/settings/feature-flags.ts`, `components/feature-flags-panel.tsx`
- Modify: `app/(protected)/(admin)/settings/page.tsx`

**Interfaces:**
- Consumes: `FEATURE_KEYS`, `FEATURE_INFO`, `featureSettingKey`, `FeatureKey` (Task 1); `featureEnv`, `clearFeaturesCache` (Task 1).
- Produces (`actions/settings/feature-flags.ts`, `'use server'`):
  - `type FeatureRow = { key: FeatureKey; label: string; description: string; envAllows: boolean; enabled: boolean }`
  - `getFeatureRows(): Promise<{ success: true; data: FeatureRow[] } | { error: string }>`: `requirePermission("setting", "read")`; `enabled` is the admin flag alone (row is not `"false"`), `envAllows` from `featureEnv()`.
  - `setFeature(key: string, enabled: boolean): Promise<{ success: true } | { error: string }>`: `requirePermission("setting", "update")`; rejects a key not in `FEATURE_KEYS` with `{ error: "Unknown feature" }`; upserts the `Setting` row (`type: "boolean"`, value `"true"`/`"false"`); then `clearFeaturesCache()` and `revalidatePath("/", "layout")`.

- [ ] **Step 1: Implement the two actions** as above, same error style as `actions/settings/update-settings.ts` (try/catch, `console.error`, `{ error }`).
- [ ] **Step 2: Implement `FeatureFlagsPanel`** (client): loads rows with `getFeatureRows()` on mount; one `Card` row per flag with label, description and a `Switch` (`components/ui/switch.tsx`). A switch saves at once through `setFeature` with an optimistic update and `toast`; on error it flips back and shows the message. A row with `envAllows === false` shows the switch off and disabled with the text "Turned off in the server settings".
- [ ] **Step 3: Add the tab** in `settings/page.tsx`: `TabsTrigger value="features"` labelled "Features" and a `TabsContent` rendering `<FeatureFlagsPanel />`. The page's "Save Changes" button does not apply to this tab (say so in the tab's `CardDescription`: "Switches save at once").
- [ ] **Step 4: Run** `npx tsc --noEmit` and `npx eslint actions/settings components/feature-flags-panel.tsx "app/(protected)/(admin)/settings/page.tsx"`. Expected: clean.
- [ ] **Step 5: Check by hand** (dev server, signed in as the admin): open `/settings`, Features tab, toggle `blog`, reload, the switch keeps its value. Check the `Setting` table has `feature.blog` with `false`.
- [ ] **Step 6: Commit** `feat: Features tab in admin settings`.

---

### Task 3: Make the app read the flags

**Files:**
- Modify: `proxy.ts`, `app/layout.tsx`, `app/sitemap.ts`, `app/(protected)/(admin)/account/page.tsx`, `components/features-provider.tsx`

**Interfaces:**
- Consumes: `getFeatures()`, `isFeatureOn()` (Task 1).
- Produces: `ClientFeatures = { billing: boolean; blog: boolean; newsletter: boolean }` and `FeaturesContext` default `{ billing: true, blog: true, newsletter: true }` (Task 4 reads `useFeatures().newsletter`).

- [ ] **Step 1:** `proxy.ts`: make `proxy` `async`; per request call `await getFeatures()` and build the disabled prefixes from it (same prefixes as today: blog → `/blog`, `/blogs`; organizations → `/organizations`, `/api/organizations`; apiKeys → `/api/api-keys`, `/api/v1`). Keep the matcher and the `x-return-to` header.
- [ ] **Step 2:** `app/layout.tsx`: `const features = await getFeatures()`; pass `{ billing: isStripeEnabled, blog: features.blog, newsletter: features.newsletter }` to `FeaturesProvider`. Update the provider type and default.
- [ ] **Step 3:** `app/sitemap.ts` (blog) and `account/page.tsx` (API keys tab and tab count): replace `appConfig.features.blog` / `appConfig.features.apiKeys` with `await getFeatures()` values. Run `grep -rn "features\.\(blog\|organizations\|apiKeys\)" app lib components actions proxy.ts` and replace any remaining reads. `twoFactor`, `stripe`, `googleAuth`, `analytics` stay as they are.
- [ ] **Step 4: Check by hand** (dev server): with `blog` switched off in `/settings`, `GET /blog` answers 404 (the rewrite) within 30 seconds, the header "Blog" link is gone after reload, `/sitemap.xml` has no blog posts. Switch it on: all return. With `FEATURE_BLOG=false` in `.env` the admin switch shows locked. If the proxy cannot read the database, say so in the PR and fall back to the env value there (do not skip the check silently).
- [ ] **Step 5: Run** `npx tsc --noEmit`, `npx eslint proxy.ts app components`. Expected: clean.
- [ ] **Step 6: Commit** `feat: blog, organizations and API keys follow the admin feature flags`.

---

### Task 4: Newsletter signup

**Files:**
- Create: `lib/newsletter.ts`, `lib/newsletter.test.ts`, `app/api/newsletter/route.ts`, `components/newsletter-form.tsx`, `prisma/migrations/20261223130000_newsletter_subscriber/migration.sql`
- Modify: `prisma/schema.prisma`, `lib/site-settings-shared.ts`, `app/(protected)/(admin)/settings/page.tsx`, `components/footer.tsx`, `package.json` (`test` script)

**Interfaces:**
- Consumes: `isFeatureOn("newsletter")` (Task 1), `useFeatures().newsletter` (Task 3), `rateLimit`, `getClientIdentifier` (`lib/security/rate-limiter.ts`), `useSiteSettings()`.
- Produces: `newsletterEmailSchema` (zod: trim, lowercase, valid email, max 254); `NEWSLETTER_DEFAULTS = { heading: "Stay in the loop", text: "Product news and updates. No spam.", success: "Thanks! You are subscribed." }`; `newsletterTexts(s: Partial<SiteSettings>): { heading: string; text: string; success: string }` (uses settings `newsletterHeading`, `newsletterText`, `newsletterSuccess`, falls back to the defaults when empty or only spaces); `POST /api/newsletter`.

- [ ] **Step 1: Write the failing tests** in `lib/newsletter.test.ts`:
  - `normalizes the email`: `newsletterEmailSchema.parse("  Foo@Bar.COM ") === "foo@bar.com"`.
  - `rejects bad emails`: `"nope"`, `""`, a 255 character address → `safeParse(...).success === false`.
  - `newsletterTexts uses the defaults when settings are empty or blank`: `{}` and `{ newsletterHeading: "   " }` → `NEWSLETTER_DEFAULTS`.
  - `newsletterTexts uses the admin texts when set`: `{ newsletterHeading: "Join us" }` → heading `"Join us"`, text and success default.
- [ ] **Step 2: Run** `npx tsx --test lib/newsletter.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `lib/newsletter.ts`** and add the test file to the `test` script. Run again: 4 PASS.
- [ ] **Step 4: Add the model** to `prisma/schema.prisma`: `NewsletterSubscriber { id String @id @default(cuid()); email String @unique; createdAt DateTime @default(now()) }`. Write the migration by hand in the style of `20261223090000_user_marketing_emails` (`CREATE TABLE "NewsletterSubscriber"` plus the unique index on `email`). Confirm `DATABASE_URL` points at the local Docker database, run `npx prisma migrate deploy` and `npx prisma generate`.
- [ ] **Step 5: Implement the route** `POST /api/newsletter`: flag off → `404 { error: "Not found" }`; rate limit `rateLimit("newsletter:" + getClientIdentifier(request.headers), { limit: 5, windowSeconds: 3600 })`, over the limit → `429`; invalid JSON → `400`; invalid email → `422 { error: "Please enter a valid email address." }`; then `db.newsletterSubscriber.createMany({ data: [{ email }], skipDuplicates: true })` and `200 { success: true }` for new and repeat emails alike.
- [ ] **Step 6: Settings keys and tab.** Add `newsletterHeading`, `newsletterText`, `newsletterSuccess` to `SETTING_KEYS`, to `SettingsData` and its initial state in the settings page, and add a "Newsletter" tab with three inputs (placeholders show the defaults; helper text says the on/off switch is in the Features tab).
- [ ] **Step 7: Form and footer.** `NewsletterForm` (client): heading, text, email `Input`, "Subscribe" `Button`; posts to `/api/newsletter`; success shows `newsletterTexts(settings).success` and clears the field; errors show the API message in a `toast`. In `footer.tsx`, render it only when `useFeatures().newsletter` is true.
- [ ] **Step 8: Check by hand:** subscribe `A@B.com` twice: both show the success text, the table has one row `a@b.com`; send 6 requests in an hour from one address: the sixth is `429`; switch the flag off: the form disappears and `curl -X POST /api/newsletter` answers 404; change the heading in Settings → Newsletter and see it in the footer.
- [ ] **Step 9: Run** `npm test`, `npx tsc --noEmit`, `npx eslint app components lib`. Expected: clean.
- [ ] **Step 10: Commit** `feat: newsletter signup with texts and switch in admin settings`.

---

### Task 5: Sign in with email code

**Files:**
- Create: `lib/email-code-login.ts`, `lib/email-code-login.test.ts`, `components/email-code-login.tsx`
- Modify: `lib/auth.ts`, `components/login-form.tsx`, `app/login/page.tsx`, `package.json` (`test` script)

**Interfaces:**
- Consumes: `isFeatureOn("emailLogin")` (Task 1); `authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" })` and `signIn.emailOtp({ email, otp, name })` from `lib/auth-client.ts`; `getRedirectUrl` from `actions/users/get-redirect-url`.
- Produces (`lib/email-code-login.ts`):
  - `type EmailCodeStep = "send" | "verify"`
  - `type EmailCodeDecision = "allow" | "disabled" | "use-password" | "reset-unverified"`
  - `emailCodeSignInDecision(input: { step: EmailCodeStep; flagOn: boolean; twoFactorFeatureOn: boolean; user: { twoFactorEnabled: boolean; emailVerified: boolean } | null }): EmailCodeDecision`. Order: flag off → `disabled`; step `send` → `allow`; no user → `allow`; 2FA feature on and user has 2FA → `use-password`; user not verified → `reset-unverified`; else `allow`.

- [ ] **Step 1: Write the failing tests** in `lib/email-code-login.test.ts`:
  - `flag off refuses both steps`: `send` and `verify` → `"disabled"`.
  - `send step never depends on the account`: for users `null`, 2FA user, unverified user → all `"allow"` (same reply for every email).
  - `verify step refuses a 2FA user`: → `"use-password"`.
  - `verify step allows a 2FA user when the 2FA feature is off`: `twoFactorFeatureOn:false` → `"allow"`.
  - `verify step flags an unverified user for reset`: → `"reset-unverified"`.
  - `verify step allows unknown and normal users`: `null` and `{twoFactorEnabled:false,emailVerified:true}` → `"allow"`.
- [ ] **Step 2: Run** `npx tsx --test lib/email-code-login.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `lib/email-code-login.ts`**; add the test file to the `test` script. Run again: 6 PASS.
- [ ] **Step 4: Wire the server in `lib/auth.ts`.** In `hooks.before`, **before** the existing `if (ctx.path !== "/sign-up/email") return;` line, handle `ctx.path === "/email-otp/send-verification-otp"` when `ctx.body?.type === "sign-in"` (step `send`) and `ctx.path === "/sign-in/email-otp"` (step `verify`). Lowercase the body email, look up `prisma.user.findUnique({ where: { email }, select: { id: true, twoFactorEnabled: true, emailVerified: true } })`, call `emailCodeSignInDecision` with `flagOn: await isFeatureOn("emailLogin")` and `twoFactorFeatureOn: isTwoFactorEnabled`. `disabled` → `APIError("BAD_REQUEST", { message: "Sign in with email code is turned off." })`; `use-password` → `APIError("BAD_REQUEST", { message: "This account uses two factor sign in. Use your password instead." })`; `reset-unverified` → add the email to a module level `Set` (same pattern as `pendingWelcomeEmails`). Add `hooks.after` (`createAuthMiddleware`): for `/sign-in/email-otp`, when `ctx.context.newSession` exists and the email is in the set, delete that user's `providerId: "credential"` accounts and their sessions other than the new one; always remove the email from the set. A wrong code leaves the set entry unused and deletes nothing.
- [ ] **Step 5: Implement `EmailCodeLogin`** (client, props `{ callbackUrl?: string; onUsePassword: () => void }`). Step 1: email field and "Send code" (calls `sendVerificationOtp`, then shows step 2 whatever the answer, so nothing reveals the account). Step 2: 6 digit code field (`inputMode="numeric"`, `autoComplete="one-time-code"`) and "Sign in" (calls `signIn.emailOtp({ email, otp, name: email.split("@")[0] })`; success redirects like the password login: `router.push(callbackUrl ?? (await getRedirectUrl()))`; errors in a `toast`). Links: "Send a new code" (3 per minute is the server limit, show its message) and "Use password instead". Use the same `Field`, `Input`, `Button` pieces as `login-form.tsx`.
- [ ] **Step 6: Login page and form.** `app/login/page.tsx` passes `emailLoginEnabled={await isFeatureOn("emailLogin")}` to `LoginForm`. In `login-form.tsx` add the prop, a `mode` state (`"password" | "code"`), and an outline "Sign in with email code" button under the form (shown only when the prop is true); in `code` mode render `<EmailCodeLogin ... onUsePassword={() => setMode("password")} />` instead of the password form.
- [ ] **Step 7: Check by hand** (dev server with the Mailpit inbox at `http://localhost:8025`): a verified user signs in with a code and lands on the dashboard; a new email creates an account with name = text before `@`; a user with 2FA gets the code, then is refused with the "use your password" message, and "send code" looked the same as for any other email; an unverified user with a password signs in with a code and then cannot sign in with the old password; a wrong code deletes nothing; with `emailLogin` off in Features the button is gone and `POST /api/auth/email-otp/send-verification-otp` with `type: "sign-in"` answers 400; with `EMAIL_PROVIDER=none` the flag shows locked.
- [ ] **Step 8: Run** `npm test`, `npx tsc --noEmit`, `npx eslint lib components app`. Expected: clean.
- [ ] **Step 9: Commit** `feat: sign in with an email code`.

---

### Task 6: Final check and PR

- [ ] **Step 1:** `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run env:check`. Expected: pass, no env differences.
- [ ] **Step 2:** Update the README feature tables (one row each for feature flags, newsletter, email code login) and add `FEATURE_*` notes only where they already exist.
- [ ] **Step 3:** Push the branch and open the PR with `gh pr create`. The description lists what was built, what was checked by hand, and plainly what was not tested. Reply with the PR link and stop. Merge only when the user says "merge".
