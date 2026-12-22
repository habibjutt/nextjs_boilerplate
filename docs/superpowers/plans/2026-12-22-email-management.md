# Email Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin area where all 17 emails are listed with their trigger, can be switched on or off (required ones locked) and have their wording edited.

**Architecture:** A code registry (`lib/email/`) describes each email: trigger, variables, required flag, editable parts with defaults, and an `html()` that builds the layout from already rendered parts. A new `EmailTemplate` table stores only edits and on/off. `EmailService.sendEmail` stays the one entry point: it reads the row, skips a disabled non-required email, merges edits over defaults and sends.

**Tech Stack:** Next.js app router, Prisma 7 + Postgres, zod 4, shadcn/ui, `node:test` through `tsx --test`.

**Spec:** `docs/superpowers/specs/2026-12-22-email-management-design.md` (read its "Decisions after the builder check" section too).

## Global Constraints

- Editable text is plain text: blank line = paragraph, single newline = line break, `**bold**`, `{{variable}}`. Nothing else. Escape all text and all variable values for HTML first. Subjects are not escaped; line breaks are removed from them.
- Replace `{{x}}` in one pass only. Unknown variable in an edit is rejected on save.
- Limits: subject 150 chars, heading 150, each text part 2000.
- Required emails (never switchable): `otp`, `reset_password`, `delete_account_confirmation`, `email_change_verification`, `email_change_notification`. Enforced in the sender and in the save action, not only the UI.
- Fixed in code, never editable: links and targets, the code box, the welcome link list, the payment table and labels, contact form fields, box styles, logo header and footer.
- Un-edited emails look the same as today: same visible text and same link addresses for the normal data case (tags and whitespace ignored).
- A database error while reading a template must not stop an email: send with defaults, treat as on.
- Permissions: resource `email`, actions `read` and `update`. Audit log every save, switch and reset.
- Writing style in UI copy: short, simple English. Tests: `npm test` glob must include `lib/email/*.test.ts`.

## Review Focus

1. A name or plan name containing `<script>`, `&` or `{{x}}` → escaped in heading and body, not expanded again. Pinned in Task 1.
2. Missing data (no name, no plan name, no trial days) → fallbacks, never "Hello ," or "trial of  is". Pinned in Tasks 3 and 4.
3. A stored edit that uses a variable later removed, or is invalid → default text for that part, send still works. Pinned in Task 5.
4. Row says disabled for a required email → still sent; save action refuses to disable it. Pinned in Tasks 5 and 6.
5. Template read fails (database error) → email still sent with defaults. Pinned in Task 5.
6. Subject with `&` and with a line break → `&` kept as is, line break removed. Pinned in Task 1.

---

### Task 1: Text engine

**Files:**
- Create: `lib/email/text.ts`, `lib/email/text.test.ts`
- Modify: `package.json` (`test` script glob adds `lib/email/*.test.ts`)

**Interfaces:**
- Produces:
  - `expand(text: string, vars: Record<string, string>): string`: single pass `{{key}}` → value, unknown key → `""`.
  - `textToHtml(text: string, vars: Record<string, string>): string`: escape text, expand with escaped values, `**x**` → `<strong>`, blank-line separated blocks → `<p>…</p>`, single newline → `<br>`. Empty or whitespace text → `""`.
  - `lineToHtml(text, vars): string`: one line, escaped, no bold, no `<p>`.
  - `lineToPlain(text, vars): string`: for subjects: values not escaped, `\r` and `\n` removed, trimmed.
  - `usedVariables(text: string): string[]`.

- [ ] **Step 1: Write the failing tests** in `text.test.ts`: `expand` replaces known and blanks unknown; a value `"{{name}}"` is not expanded again; `textToHtml("Hi **{{n}}**\n\nBye", {n:"<b>&"})` equals `<p>Hi <strong>&lt;b&gt;&amp;</strong></p><p>Bye</p>`; admin text `<script>` is escaped; single newline gives `<br>`; empty gives `""`; `lineToPlain("Tom {{n}}\r\nx", {n:"A & B"})` equals `Tom A & Bx`... use input without the break eaten wrongly: assert result has no `\n` and keeps `&`; `usedVariables("{{a}} {{b}} {{a}}")` equals `["a","b"]`.
- [ ] **Step 2: Run** `npx tsx --test lib/email/text.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the five functions in `lib/email/text.ts` (regex `/\{\{\s*(\w+)\s*\}\}/g`; escape `& < > " '`).
- [ ] **Step 4: Run** the test file again. Expected: PASS.
- [ ] **Step 5: Commit** `feat: email text engine (escape, variables, bold, paragraphs)`.

### Task 2: Schema, audit events, permissions script

**Files:**
- Modify: `prisma/schema.prisma`, `lib/security/audit-logger.ts`, `package.json`
- Create: `prisma/migrations/<timestamp>_email_templates/migration.sql` (generated), `scripts/create-email-permissions.ts`

**Interfaces:**
- Produces: Prisma model `EmailTemplate { key String @id; enabled Boolean @default(true); overrides Json @default("{}"); updatedAt DateTime @updatedAt; updatedById String? }`. Audit events `EMAIL_TEMPLATE_UPDATED`, `EMAIL_TEMPLATE_TOGGLED`, `EMAIL_TEMPLATE_RESET`, `EMAIL_SKIPPED_DISABLED`. npm script `setup:email-permissions`.

- [ ] **Step 1: Add the model**, run `npx prisma migrate dev --name email_templates`, then `npx prisma generate`.
- [ ] **Step 2: Add the four audit event types** next to the `PLAN_*` ones.
- [ ] **Step 3: Create `scripts/create-email-permissions.ts`** as a copy of `scripts/create-plan-permissions.ts` for resource `email` with actions `read` ("View emails") and `update` ("Edit and switch emails"); add `"setup:email-permissions": "tsx scripts/create-email-permissions.ts"`. Run it once.
- [ ] **Step 4: Verify** `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code` shows no drift, and `npx tsc --noEmit` is clean.
- [ ] **Step 5: Commit** `feat: EmailTemplate table, audit events, email permissions script`.

### Task 3: Registry core and the sign-in and account emails (8)

**Files:**
- Create: `lib/email/types.ts`, `lib/email/registry.ts`, `lib/email/render.ts`, `lib/email/defs/account.ts`, `lib/email/render.test.ts`, `lib/email/__fixtures__/<key>.json` (one per email)
- Modify: the 7 account templates in `lib/email-templates/` (`otp`, `reset-password`, `welcome`, `account-exists`, `delete-account-templates` (2), `email-change-verification`, `email-change-notification`); delete `booking-confirmation-template.ts`, `booking-update-template.ts` and their types.

**Interfaces:**
- Produces (`lib/email/types.ts`):
  - `PartDef { key: string; label: string; kind: "line" | "text"; default: string; optional?: boolean }`
  - `VarDef { key: string; description: string; sample: string }`
  - `EmailDef<D = any> { key: string; name: string; group: "Sign-in and account" | "Billing" | "Other"; trigger: string; recipient: string; required: boolean; variables: VarDef[]; subject: string; parts: PartDef[]; vars(data: D): Record<string,string>; html(t: Record<string,string>, data: D): string; sample: D }` where `subject` is the default subject text and `t` holds each part already rendered to HTML (`line` via `lineToHtml`, `text` via `textToHtml`).
  - `registry.ts`: `EMAILS: EmailDef[]` (assembled from `defs/*.ts`), `getEmailDef(key: string): EmailDef | undefined`.
  - `render.ts`: `renderEmail(key: string, data: unknown, overrides?: Record<string,string>): { subject: string; html: string }`. Pure: no database. Override for a part wins; an override that fails `validateParts` for that part is ignored (log once with `console.warn`).
  - `render.ts`: `validateParts(def: EmailDef, parts: Record<string,string>): { ok: true } | { ok: false; errors: Record<string,string> }`: unknown part keys, empty subject/heading, length limits, variables not declared by the email.
- Every def's `vars(data)` returns at least `name` (fallback `"there"`), `appName`, `appUrl`, `supportEmail`, plus the email's own.

- [ ] **Step 1: Capture snapshots BEFORE changing any template.** Write a throwaway `scripts/capture-email-golden.ts` that calls each current template function with a fixed normal data set and writes `lib/email/__fixtures__/<key>.json` = `{ text: <visible text, tags and whitespace collapsed>, links: <sorted href list>, subject: <current subject> }`. Run it, commit the fixtures, delete the script. (Billing and contact fixtures are captured the same way in Task 4, before those templates change; do that capture now too.)
- [ ] **Step 2: Write the failing test** `render.test.ts`: for each email in the account group, `renderEmail(key, def.sample)` has the same visible text, links and subject as its fixture; `renderEmail("otp", {...sample, recipientName: undefined})` greets "there" (no "Hello ,"); a `<script>` name is escaped; override of `body` replaces the text; override with `{{nope}}` is ignored (default used); `validateParts` rejects an unknown variable, an empty subject, a 151 char subject; every email in `EMAILS` has `subject` and `heading` parts. Add: `otp` html still contains the sample code, `reset_password` html still contains the sample reset URL (links are fixed, so no part edit can remove them).
- [ ] **Step 3: Run** `npx tsx --test lib/email/render.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement** `types.ts`, `render.ts`, `registry.ts`, `defs/account.ts` with the 8 account entries (trigger and recipient wording and required flags from the spec table). Change each account template function to `(data, t)` and build HTML from `t`; split each email's text into parts so the default output matches (styled boxes keep their own part). `welcome` default subject `Welcome to {{appName}}! 🎉`. Delete the booking templates and types.
- [ ] **Step 5: Run** the test file. Expected: PASS. Then `npx tsc --noEmit` (callers of the old template signatures are fixed in Task 5; if tsc fails only there, continue).
- [ ] **Step 6: Commit** `feat: email registry and account emails with editable parts`.

### Task 4: Billing emails (8) and the contact form

**Files:**
- Create: `lib/email/defs/billing.ts`, `lib/email/defs/other.ts`
- Modify: `lib/email-templates/subscription-template.ts` (6 variants), `payment-receipt-template.ts`, `payment-failed-template.ts`, `contact-form-template.ts`, `lib/email-templates/types.ts` (add `contact_form` to `EmailType`, `ContactFormEmailData` into the data union), `lib/email/render.test.ts`

**Interfaces:**
- Consumes: Task 3 types and `render.ts`.
- Produces: registry entries for `trial_started`, `trial_ending`, `subscription_created`, `cancellation_scheduled`, `subscription_cancelled`, `plan_changed`, `payment_receipt`, `payment_failed`, `contact_form`. Computed variables: `trialLength` ("14 day free trial" or "free trial"), `planName` fallback "your plan". Optional data driven sentences (price, previous plan, period end, trial end) stay in the fixed info boxes.

- [ ] **Step 1: Extend the failing tests**: default render equals fixture for each of the 9; `trial_started` with no `planName` and no `trialDays` reads "free trial of your plan" and not a double space; `payment_receipt` html contains the transaction id, amount and date from the sample (fixed table); `contact_form` html contains the sender's message escaped.
- [ ] **Step 2: Run** the test file. Expected: new tests FAIL.
- [ ] **Step 3: Implement** the defs and convert the templates to `(data, t)` like Task 3. The subscription template's six variants each become their own def sharing one helper.
- [ ] **Step 4: Run** the test file. Expected: PASS. `npx tsc --noEmit` expected to still show only the `EmailService` call sites.
- [ ] **Step 5: Commit** `feat: billing and contact form emails in the registry`.

### Task 5: Store, sender integration, callers

**Files:**
- Create: `lib/email/store.ts`, `lib/email/store.test.ts`, `lib/email/send.test.ts`
- Modify: `lib/email-service.ts`, `lib/email-templates/types.ts` (remove `subject` from `SendEmailRequest`, add `replyTo?: string`), `lib/auth.ts` (welcome: drop the `subject` line), `actions/contact/submit-contact.ts` (send through `EmailService` as `contact_form`, `replyTo` = sender), `lib/email-templates/index.ts`

**Interfaces:**
- Produces (`lib/email/store.ts`): `getRow(key: string): Promise<{ enabled: boolean; overrides: Record<string,string> }>`, returns `{ enabled: true, overrides: {} }` when no row and when the read throws (log once); `saveRow(key: string, patch: { enabled?: boolean; overrides?: Record<string,string> }, userId: string): Promise<void>` (upsert; `overrides` replaces the whole map); `resetOverrides(key: string, userId: string): Promise<void>` (keeps `enabled`).
- `EmailService.sendEmail(request)` behavior: look up the def; row = `getRow`; if `!def.required && !row.enabled` → audit `EMAIL_SKIPPED_DISABLED`, return without sending; else `renderEmail(key, data, row.overrides)` and `sendMail({ to, subject, html, replyTo })`. Unknown type still throws.

- [ ] **Step 1: Write failing tests** (real database, clean up rows in `after`): `store.test.ts`: no row → defaults and on; save then read returns overrides; reset clears overrides but keeps `enabled`. `send.test.ts` (mock `sendMail` through a swappable module function or a `process.env.EMAIL_PROVIDER=none` plus a spy on the exported function; use whatever `node:test` `mock.method` can reach on `email-provider`): disabled `trial_started` sends nothing; a disabled row for `otp` still sends; an override subject is used; a stored override using `{{removedVar}}` falls back to the default text; `getRow` failing (mock `prisma.emailTemplate.findUnique` to throw) still sends with defaults; contact form passes `replyTo`.
- [ ] **Step 2: Run** `npx tsx --test --test-concurrency=1 lib/email/store.test.ts lib/email/send.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `store.ts` and the new `EmailService.sendEmail`; remove the old `switch`; fix callers (`tsc` is the checklist: welcome subject, contact form, any template import).
- [ ] **Step 4: Run** all email tests, `npm test`, `npx tsc --noEmit`. Expected: all PASS, tsc clean.
- [ ] **Step 5: Run the existing billing proof's email parts** is covered in Task 8; here only confirm `npm run test:email -- <your address>` still passes if a Resend key is set (skip otherwise, and say so).
- [ ] **Step 6: Commit** `feat: send emails through the registry, honor on/off and edits`.

### Task 6: Admin actions

**Files:**
- Create: `actions/emails/email-actions.ts`, `actions/emails/email-actions.test.ts` (test the pure helpers the actions call; actions themselves need a session)
- Create: `lib/email/admin.ts`

**Interfaces:**
- Produces (`lib/email/admin.ts`, no session, testable): `listEmailsForAdmin(): Promise<{ key; name; group; trigger; recipient; required; enabled; edited: boolean }[]>`; `getEmailForAdmin(key): Promise<{ def info; enabled; parts: { key; label; kind; default; value: string }[]; variables: VarDef[] } | null>`; `applyEmailEdit(key: string, input: { enabled?: boolean; overrides?: Record<string,string> }, userId: string): Promise<{ ok: true } | { ok: false; error: string }>`: refuses `enabled: false` for a required email, validates with `validateParts`, drops overrides equal to the default; `previewEmail(key, parts: Record<string,string>): { subject: string; html: string }` using the def's `sample`.
- Produces (server actions, each starts with `requirePermission("email", …)`; `read` for list/preview, `update` for the rest; audit log; `revalidatePath("/emails")`): `saveEmailAction(key, input)`, `resetEmailAction(key)`, `sendTestEmailAction(key, parts)` (renders with the given parts, sample data, to the signed in admin's own address, subject prefixed `[Test] `, ignores the switch), `previewEmailAction(key, parts)`.

- [ ] **Step 1: Write failing tests** for `applyEmailEdit`/`previewEmail`/`listEmailsForAdmin`: disabling `otp` returns `ok:false`; disabling `receipt` works and shows `enabled:false` in the list; an edit with `{{nope}}` returns `ok:false` with the part named; an override equal to the default is not stored; `edited` is true only with stored overrides; preview escapes a `<script>` typed into `body`.
- [ ] **Step 2: Run** the test file. Expected: FAIL.
- [ ] **Step 3: Implement** `admin.ts` and the actions (pattern: `actions/plans/save-plan.ts`).
- [ ] **Step 4: Run** the tests. Expected: PASS. `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `feat: admin actions for email templates`.

### Task 7: Admin screens

**Files:**
- Create: `app/(protected)/(admin)/emails/page.tsx`, `app/(protected)/(admin)/emails/[key]/page.tsx`, `components/email-list.tsx`, `components/email-editor.tsx`
- Modify: `components/app-sidebar.tsx` (an "Emails" entry), `README.md` (CLI scripts table: `setup:email-permissions`; a line in the Payments and Billing or an Admin section), `docs/DEPLOYMENT.md` (post-deploy: run `create-email-permissions.ts`)

**Interfaces:**
- Consumes: Task 6 `lib/email/admin.ts` and actions.
- List page: server component, `requirePermission("email","read")`, `force-dynamic`, table like the Plans page: Name, Group, Sent when, Recipient, Status. Status cell: lock badge "Required" for required, otherwise a switch (client, calls `saveEmailAction(key, { enabled })`, toasts the result, optimistic with rollback on error). An "Edited" badge when `edited`.
- Editor page: `requirePermission("email","update")`. Left: one field per part (`line` → input, `text` → textarea), a variables list (click inserts `{{key}}` at the cursor) and an on/off switch (disabled with a note for required). Right: preview in an `iframe srcDoc` fed by `previewEmailAction` (debounced about 400 ms). Buttons: Save, Send test to me, Reset to default. Show per part errors from `applyEmailEdit`.

- [ ] **Step 1: Build the list page, sidebar entry and switch.** Verify in the browser: all 17 rows, grouped, lock on the 5 required, switch a non-required email off and on, reload keeps it.
- [ ] **Step 2: Build the editor.** Verify in the browser: preview updates while typing, an unknown `{{x}}` shows an error and does not save, Save then reload keeps the edit and the list shows "Edited", Reset restores the default, Send test arrives in Mailpit with `[Test]` and the edited text.
- [ ] **Step 3: `npx tsc --noEmit` and eslint on the new files** are clean. Take screenshots of both screens.
- [ ] **Step 4: Commit** `feat: admin screens for email management`.

### Task 8: End to end proof, checks, PR

**Files:**
- Modify: `scripts/test-billing.ts` only if a scenario needs the default state (it should not).

- [ ] **Step 1: Real flow with an edit.** In the browser change "Trial started" subject and body and switch "Receipt" off. Run `ONLY=5 npm run test:billing` (it starts a trial) and read Mailpit for that test user: the edited subject and text arrived. Run `ONLY=2 npm run test:billing` (a paid charge): it is expected to fail at its last "Payment Receipt" check, and Mailpit must show no "Payment Receipt" for that user while the payment row exists. Then switch Receipt on, reset the Trial started edit, and run `ONLY=2` again: it passes.
- [ ] **Step 2: Real flow with a required email.** Sign up a test user through the app and confirm the login code still arrives with the code in it. Try to disable "Login code" through the UI (no switch) and through a direct call to `applyEmailEdit` (refused, covered by the test).
- [ ] **Step 3: Run** `npm test`, `npx tsc --noEmit`, eslint on changed files, `npm run build`. Expected: all green (lint noise in files this branch did not touch is allowed, say so).
- [ ] **Step 4: Push the branch and open the PR** with `gh pr create` (body: what it does, how tested, what was not tested; end with the Claude Code line). Do not merge; wait for "merge".
