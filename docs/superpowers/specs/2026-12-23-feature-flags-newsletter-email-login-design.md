# Feature flags, newsletter signup and email code login

Date: 2026-12-23. Status: waiting for approval.

## Intent

A product built on this boilerplate should be able to switch optional features on and off from the admin panel, without a redeploy. Two new features come with it: a newsletter signup and a passwordless "sign in with email code".

Why: most of a new SaaS idea is business logic. The base should already cover login choices, a way to collect emails and a way to hide what the idea does not need.

## Goals

* Admin page to switch features on and off. The switch really changes the app: routes, navigation and UI.
* Newsletter signup: footer form, stored emails, on/off and texts editable in the admin Settings page.
* Email code login: the user types an email, gets a 6 digit code and is signed in. No password.

## Non-goals

* No subscriber list page in the admin, no double opt in email, no sending of newsletters.
* No flags for Stripe, Google login or analytics. They need keys, so they stay env only.
* No per user or per plan flags (that is what `lib/entitlements` is for).
* No magic link, passkeys or other login methods.

## Anti-goals

* A flag that does nothing (an admin switch that nothing reads).
* A way around two factor login.
* Email codes that make it easy to guess which emails have an account.
* A database query on every request.

## Constraints

* Keep `lib/config.ts` as the hard limit. Env `FEATURE_*` set to `"false"` means off for good. The admin can never turn on what env turned off.
* Admin list/settings pages follow the layout rules in `CLAUDE.md`. The newsletter texts go in the existing Settings page, in the same tab style.
* Use what is installed: the Better Auth `emailOTP` plugin, the `Setting` table, `lib/security/rate-limiter.ts`, `EmailService`, the shadcn `Switch`.
* The repo is public. Keep private notes out of code, commits and the PR.
* `.env` and `.env.example` stay the same. Add a variable to both if one is needed (none planned).
* Work on a branch with a PR. No commits on `main`.

## Approaches

| | Idea | Trade-off |
|---|---|---|
| **A. Env decides, admin can only turn off** | Feature is on when env allows it **and** the admin flag is on. Stored in `Setting`. | Safe. Env stays the limit. **Chosen.** |
| B. Admin replaces env | Env gives the first value, then the admin wins. | A flag could be turned on for a feature with no setup behind it. |
| C. Flags only for new features | Only newsletter and email login. | Not the flags page that was asked for. |

## Design

### 1. Feature flags

* **Flags:** `blog`, `organizations`, `apiKeys`, `newsletter`, `emailLogin`. One list in a shared file (for example `lib/features.ts`) with a key, a label and a short description for each flag. The admin page is built from this list, so a new flag is one entry.
* **Storage:** one row per flag in `Setting`, key `feature.<name>`, value `"true"` or `"false"`, type `boolean`. No row means on. No new table.
* **Rule:** `effective = env allows && admin flag on`. `env allows` is today's `appConfig.features.*`. `newsletter` has no env switch, so env always allows it. `emailLogin` is allowed by env only when an email provider is set up (`getEmailProviderName() !== "none"`), because a code that cannot be sent is a broken login option. Flags with no row default to on.
* **Helper:** `isFeatureOn(key)` on the server. It reads all flag rows in one cached query, refreshed with `updateTag` when the admin saves, the same way `lib/site-settings.ts` works. If the database cannot be read, it falls back to the env value.
* **Where it is read:**
  * `proxy.ts`: the 404 or `/feature-disabled` rewrite for blog, organizations and API keys paths. Today it reads env once at startup. It must read the live value without a database query on every request (see "Left to the builder").
  * The root layout: `FeaturesProvider` gets `blog` and the new flags from `isFeatureOn`.
  * `app/(protected)/(admin)/account/page.tsx` (API keys tab), the sidebar and header navigation, and `app/sitemap.ts`.
  * The newsletter API route and the email code login (below). Both refuse on the server when the flag is off.
* **Admin UI:** a "Features" tab in `app/(protected)/(admin)/settings/page.tsx`, next to Meta Tags, Social Media and so on. One row per flag: label, description, `Switch`. A flag that env turned off shows as off and locked, with the text "Turned off in the server settings". Saved with a new server action next to `update-settings.ts`, with the same permission check (`setting`, `update`).

### 2. Newsletter signup

* **Copy from** `saas_boilerplate_subscriptions`: `app/api/newsletter/route.ts`, `components/marketing/newsletter-form.tsx` and the migration `20260401000001_add_newsletter_subscribers`. Change what does not fit here: use `lib/security/rate-limiter.ts` instead of the missing `lib/rate-limit`, and use this repo's database client and Prisma migration style.
* **Table:** `NewsletterSubscriber` with `id`, `email` (unique, stored lowercase), `createdAt`. The `confirmedAt` column of the source is not used, because there is no double opt in. The builder may leave it out.
* **Route:** `POST /api/newsletter`. Checks the `newsletter` flag, rate limit per IP, email format with zod. A repeat email shows the same success text as a new one, so the form cannot be used to find out who is subscribed.
* **Form:** in the footer, shown only when the flag is on. Texts come from settings.
* **Settings:** new keys in `SETTING_KEYS`: `newsletterHeading`, `newsletterText`, `newsletterSuccess`. They are edited in a "Newsletter" section of the Settings page. On/off is the `newsletter` flag from the Features tab. Defaults are in code so an empty setting still shows sensible text.

### 3. Email code login

* **Server:** the `emailOTP` plugin is already installed and sends codes. `/sign-in/email-otp` already has a rate limit and `disableSignUp` is `false`, so an unknown email creates a user whose email counts as verified. Keep it that way.
* **Flag:** in `hooks.before` in `lib/auth.ts`, refuse `/email-otp/send-verification-otp` with `type: "sign-in"` and `/sign-in/email-otp` when `emailLogin` is off. This must be on the server, not only a hidden button.
* **Two factor:** Better Auth's two factor check covers only `/sign-in/email`, `/sign-in/username` and `/sign-in/phone-number`. `/sign-in/email-otp` is not covered, so a user with 2FA on could skip it. In `hooks.before`, when the email belongs to a user with two factor enabled (and 2FA is not switched off by `NEXT_PUBLIC_ENABLE_TWO_FACTOR`), refuse `/sign-in/email-otp` with a message that tells them to use their password and 2FA. The refusal happens at this verify step only, never when the code is requested, so the "send code" reply is identical for every email. My call, the safe default.
* **No account hints:** asking for a code for an unknown email and a known one must look the same to the caller. The plugin already creates the user on sign in, so the response of "send code" is the same either way.
* **Unverified accounts (pre-hijacking):** sign-up and Google linking already protect against someone registering a victim's email with their own password. The code sign in marks an existing unverified user as verified, so it needs the same rule: when `/sign-in/email-otp` succeeds for a user whose email was not verified, delete that user's password login (`providerId: "credential"`) and sessions. Use the same pending set pattern as `pendingWelcomeEmails`, so nothing is deleted when the code is wrong. My call, matches the existing rule.
* **New accounts:** a code sign in with an unknown email creates the user, as in the approved design. The login form sends `name` as the part of the email before the `@`, so the name is never empty. The existing Terms and Privacy line on the login page covers the notice.
* **Admins:** no extra rule. A code to the inbox is as strong as the password reset link that already exists, and 2FA users are covered above. My call.
* **UI:** `components/login-form.tsx` gets a "Sign in with email code" option, shown when the flag is on. Step 1: email, "Send code". Step 2: 6 digit code. Success goes through the same redirect as password login (`callbackUrl` or `getRedirectUrl()`). Resend and "use password instead" links.
* **Page:** `app/login/page.tsx` passes the flag in, next to `googleEnabled`. Signup page is unchanged.

## Testing

* Unit tests (the repo uses `tsx --test`): the flag rule (env off wins, no row means on, database error falls back to env), and the 2FA block decision for email code sign in. Add the files to the `test` script list in `package.json`.
* Manual run in the browser before the PR: toggle each flag and see the route, navigation and API change; subscribe twice; sign in with a code; a 2FA user is refused the code path; `/login` with the flag off.
* The PR description says plainly what was not tested.

## Left to the builder

* How `proxy.ts` reads a live flag without a database query on every request. It needs a short in memory cache, or moving the check into the layouts and route handlers. Constraint: a change in the admin must show on every instance within about a minute.
* Exact wording of default texts and the Features tab layout, within the Settings page style.
* Whether to keep `confirmedAt` in the newsletter table.

## Links

* Related: roadmap issue 234 (the "Product shell" and "Account & security" lists).
