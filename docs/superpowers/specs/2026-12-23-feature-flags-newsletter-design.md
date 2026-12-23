# Feature flags and newsletter signup

Date: 2026-12-23. Status: waiting for approval after a change (email code login was removed).

## Intent

A product built on this boilerplate should be able to switch optional features on and off from the admin panel, without a redeploy. A newsletter signup comes with it.

Why: most of a new SaaS idea is business logic. The base should already cover a way to collect emails and a way to hide what the idea does not need.

## Goals

* Admin page to switch features on and off. The switch really changes the app: routes, navigation and UI.
* Newsletter signup: footer form, stored emails, on/off and texts editable in the admin Settings page.

## Non-goals

* No subscriber list page in the admin, no double opt in email, no sending of newsletters.
* No flags for Stripe, Google login or analytics. They need keys, so they stay env only.
* No per user or per plan flags (that is what `lib/entitlements` is for).
* No new login methods. Email code login was considered and dropped: it was judged not secure enough. Login stays as it is today.

## Anti-goals

* A flag that does nothing (an admin switch that nothing reads).
* A database query on every request.

## Constraints

* Keep `lib/config.ts` as the hard limit. Env `FEATURE_*` set to `"false"` means off for good. The admin can never turn on what env turned off.
* Admin list/settings pages follow the layout rules in `CLAUDE.md`. The newsletter texts go in the existing Settings page, in the same tab style.
* Use what is installed: the `Setting` table, `lib/security/rate-limiter.ts`, the shadcn `Switch`.
* The repo is public. Keep private notes out of code, commits and the PR.
* `.env` and `.env.example` stay the same. Add a variable to both if one is needed (none planned).
* Work on a branch with a PR. No commits on `main`.

## Approaches

| | Idea | Trade-off |
|---|---|---|
| **A. Env decides, admin can only turn off** | Feature is on when env allows it **and** the admin flag is on. Stored in `Setting`. | Safe. Env stays the limit. **Chosen.** |
| B. Admin replaces env | Env gives the first value, then the admin wins. | A flag could be turned on for a feature with no setup behind it. |
| C. Flag only for the newsletter | One switch for the new feature. | Not the flags page that was asked for. |

## Design

### 1. Feature flags

* **Flags:** `blog`, `organizations`, `apiKeys`, `newsletter`. One list in a shared file (`lib/features-shared.ts`) with a key, a label and a short description for each flag. The admin page is built from this list, so a new flag is one entry.
* **Storage:** one row per flag in `Setting`, key `feature.<name>`, value `"true"` or `"false"`, type `boolean`. No row means on. No new table.
* **Rule:** `effective = env allows && admin flag on`. `env allows` is today's `appConfig.features.*`. `newsletter` has no env switch, so env always allows it. Flags with no row default to on.
* **Helper:** `isFeatureOn(key)` and `getFeatures()` on the server. They read all flag rows in one query and keep the result in memory for 30 seconds, so a change shows on every instance within about a minute and no request needs its own query. The cache is cleared at once on the instance where the admin saves. If the database cannot be read, the env values are used.
* **Where it is read:**
  * `proxy.ts`: the 404 or `/feature-disabled` rewrite for blog, organizations and API keys paths. Today it reads env once at startup. It must read the live value through the helper above.
  * The root layout: `FeaturesProvider` gets `blog` and `newsletter` from the helper.
  * `app/(protected)/(admin)/account/page.tsx` (API keys tab), the header and sidebar navigation (through `FeaturesProvider`), and `app/sitemap.ts`.
  * The newsletter API route. It refuses on the server when the flag is off.
* **Admin UI:** a "Features" tab in `app/(protected)/(admin)/settings/page.tsx`, next to Meta Tags, Social Media and so on. One row per flag: label, description, `Switch`. A flag that env turned off shows as off and locked, with the text "Turned off in the server settings". Switches save at once through a new server action next to `update-settings.ts`, with the same permission check (`setting`, `update`).

### 2. Newsletter signup

* **Copy from** `saas_boilerplate_subscriptions`: `app/api/newsletter/route.ts`, `components/marketing/newsletter-form.tsx` and the migration `20260401000001_add_newsletter_subscribers`. Change what does not fit here: use `lib/security/rate-limiter.ts` instead of the missing `lib/rate-limit`, and use this repo's database client and Prisma migration style.
* **Table:** `NewsletterSubscriber` with `id`, `email` (unique, stored lowercase), `createdAt`. The `confirmedAt` column of the source is not used, because there is no double opt in.
* **Route:** `POST /api/newsletter`. Checks the `newsletter` flag, rate limit per IP, email format with zod. A repeat email shows the same success text as a new one, so the form cannot be used to find out who is subscribed.
* **Form:** in the footer, shown only when the flag is on. Texts come from settings.
* **Settings:** new keys in `SETTING_KEYS`: `newsletterHeading`, `newsletterText`, `newsletterSuccess`. They are edited in a "Newsletter" tab of the Settings page. On/off is the `newsletter` flag from the Features tab. Defaults are in code so an empty setting still shows sensible text.

## Testing

* Unit tests (the repo uses `tsx --test`): the flag rule (env off wins, no row means on, database error falls back to env) and the newsletter email and text helpers. Add the files to the `test` script list in `package.json`.
* Manual run in the browser before the PR: toggle each flag and see the route, navigation and API change; subscribe twice.
* The PR description says plainly what was not tested.

## Left to the builder

* Exact wording of default texts and the Features tab layout, within the Settings page style.

## Links

* Related: roadmap issue 234 (the "Product shell" list).
