# Email management in the admin panel: design

Date: 2026-12-22. Status: draft for approval.

## Intent

Today every email the app sends is wording hard-coded in a template file. To change a sentence or stop one email, someone edits code and deploys. This boilerplate is the base of every new SaaS, so the admin of each product needs an **Emails** area where they can:

1. see every email the app sends, with what triggers it and who receives it,
2. turn an email on or off,
3. change its wording.

Only the wording. Layout, colors and logo stay in code. Emails that carry a login code or a security link are **required**: they cannot be turned off.

## Goals, non-goals, anti-goals

Goals
- One screen lists all emails (17 today), grouped: Sign-in and account, Billing, Other.
- One screen per email: subject, heading, text paragraphs, button label (where there is a button), live preview with sample data, "send me a test", "reset to default".
- A switch per email. Required emails show a lock and no switch.
- A new deploy works with no seeding: defaults live in code.

Non-goals (first version)
- Editing layout, colors, logo, or the shared header and footer.
- HTML editing, other languages, per recipient rules, scheduling.
- A log of sent emails (can come later).
- Creating new email types from the screen (a new email is still code: add it to the registry).

Anti-goals (this would be a failure even if it technically works)
- An edit that leaves a person unable to log in, reset a password, confirm a deletion or verify a new email address.
- Admin text that injects HTML or script into an email.
- Changing what an email looks like when nobody edited it.

## Approaches

| | What it is | Trade off |
|---|---|---|
| **A. Editable wording in a fixed structure (chosen)** | Code registry describes each email; database stores only the admin's edits and on/off. The code and link boxes, buttons and info tables stay in code. | Cannot restructure an email. The code or link can never be removed, because it is not part of the editable text. |
| B. Whole body as free text | Admin edits the full body, `{{otp}}` and `{{resetUrl}}` are placeholders that save must check for. | More freedom, but easy to break the layout, and every save needs validation. |
| C. Raw HTML or visual editor | Full control. | More than was asked for, most work, easiest to break. |

The user asked for wording only and to keep required emails locked, and chose to let me make the "how" calls. A it is.

## The emails (the registry)

`lib/email/registry.ts` is the single list. Each entry: `key`, `name`, `group`, `trigger` (plain words), `recipient` (plain words), `required`, `variables` (name, description, sample value), `parts` (the editable texts with their defaults), and a `render` function that builds the HTML from the resolved texts.

| key | group | trigger | recipient | required |
|---|---|---|---|---|
| `otp` | Sign-in and account | Email verification, sign-in code, password reset code | the user | yes |
| `reset_password` | Sign-in and account | "Forgot password" | the user | yes |
| `welcome` | Sign-in and account | First verified sign-in after sign-up | the user | no |
| `account_exists` | Sign-in and account | Someone signs up with an address that already has an account | the address owner | no |
| `delete_account_confirmation` | Sign-in and account | User asks to delete their account | the user | yes |
| `account_deleted` | Sign-in and account | After the account is deleted | the former user | no |
| `email_change_verification` | Sign-in and account | User asks to change their email | the new address | yes |
| `email_change_notification` | Sign-in and account | User asks to change their email | the old address | yes |
| `trial_started` | Billing | Stripe: subscription starts in a trial | the user | no |
| `trial_ending` | Billing | Stripe: 3 days before the trial ends | the user | no |
| `subscription_created` | Billing | Stripe: subscription becomes active (new, or trial turned paid) | the user | no |
| `cancellation_scheduled` | Billing | User cancels, ends at period end | the user | no |
| `subscription_cancelled` | Billing | Subscription has ended | the user | no |
| `plan_changed` | Billing | User moves to another plan or interval | the user | no |
| `payment_receipt` | Billing | Stripe: an invoice with an amount was paid (first charge, renewals, upgrades) | the user | no |
| `payment_failed` | Billing | Stripe: a payment attempt failed | the user | no |
| `contact_form` | Other | Someone submits the contact form | the support address (Settings > email) | no |

(17 emails. The login code is one email with three triggers.)

Required (my call, confirm): `otp`, `reset_password`, `delete_account_confirmation`, `email_change_verification`, and `email_change_notification` (a security alert to the old address). `account_exists` and `account_deleted` can be switched off.

Removed (my call): `booking-confirmation-template.ts` and `booking-update-template.ts` and their types. Nothing imports them. They are not shown because they are never sent.

## Editable parts

Every email has a subset of these four texts, each with the current wording as its default:

- `subject` (one line)
- `heading` (one line)
- `body` (paragraphs shown above the fixed block, if any)
- `footer` (paragraphs shown below the fixed block, if any)
- `button` (label), only for emails that have a button

Fixed in code, never editable: the one-time code box, every link and its target, the button's link, the payment table (id, amount, date, description), the colored box styles, the logo header and footer.

Text rules
- Plain text. A blank line starts a new paragraph, a single line break is a line break, `**word**` is bold. Nothing else. All text is HTML-escaped first, then those two forms are turned into tags.
- `{{variable}}` is replaced by the value, which is HTML-escaped. Each email declares its variables (for example `name`, `appName`, `planName`, `trialEnd`, `priceText`, `expiryMinutes`). Save is refused if a text uses a variable the email does not declare. A declared variable with no value renders as empty.
- Limits: subject 150 characters, heading 150, each paragraph block 2000.
- This also fixes an existing hole: today names and plan names are put into the HTML unescaped.

## Data

New table `EmailTemplate`: `key` (primary key), `enabled` (boolean, default true), `overrides` (JSON map of part key to text), `updatedAt`, `updatedById`. A row exists only for an email that was switched off or edited. No row means defaults and on. "Reset to default" deletes the overrides (and keeps the on/off choice).

## Sending

`EmailService.sendEmail` stays the one entry point for all callers (auth hooks, email change route, Stripe webhook). It looks up the row for the email's key, then:
- if `enabled` is false and the email is not required: nothing is sent, one audit log line is written, the caller sees success;
- otherwise it renders with the overrides on top of the defaults and sends.

The contact form stops calling `sendMail` directly and goes through the same path (it keeps its reply-to). A disabled contact form email still stores the message.

Required emails ignore `enabled` even if a row says false (enforced in the sender and in the save action, not only in the UI).

A lookup is one primary key read per email sent. No cache in the first version.

## Admin screens

Routes `/emails` and `/emails/[key]` in the admin layout, new "Emails" entry in the sidebar.

```
Emails
Name                    Group     Sent when                        Status
Login code              Sign-in   verification, sign-in, reset     🔒 Required   Edit
Welcome                 Sign-in   first verified sign-in           ● On          Edit
Trial started           Billing   Stripe: a trial begins           ● On  edited  Edit
Receipt                 Billing   Stripe: an invoice was paid      ○ Off         Edit
```

Editor: left, the fields and the list of variables you may use (click to insert); right, a live preview in the real layout with sample data. Buttons: Save, Send test to me, Reset to default. A required email shows a note that it cannot be switched off.

Permissions: new resource `email` with `read` and `update`, granted to the admin roles by a script like `setup:plan-permissions`. The list needs `email.read`; switch, save, reset and test need `email.update`. Every save, switch and reset is written to the audit log.

## Testing the builder must leave behind

- Default render of every registry email matches the old output for the same data (text and links), so un-edited emails do not change.
- Override replaces the text; unknown variable is rejected; HTML in a name or in an edit is escaped; `**bold**` and paragraphs work.
- Disabled email is not sent; a required email is still sent when its row says disabled; the save action refuses to disable a required email.
- Live: edit "Trial started" wording in the browser, run the billing trial scenario, see the edited subject in Mailpit; switch "Receipt" off and see no receipt; "Send test to me" works; Reset restores the default.

## Left to the builder

- The exact split of each email's existing text into `subject`, `heading`, `body`, `footer`, `button`, so the default output stays identical.
- Sample values for each variable and the preview rendering (an iframe with `srcDoc` is fine).
- Whether the permission setup reuses `create-plan-permissions.ts` or is a sibling script; new installs must get it too.

## Decisions I made (not asked)

- Registry in code, database holds only edits (approach A).
- The two email change emails are required.
- `account_exists` and `account_deleted` are switchable.
- Unused booking templates are deleted.
- No sent log and no cache in the first version.
- Preview and test send use sample data, never a real customer's.

## Decisions after the builder check (my calls)

- **Parts are per email, not a fixed list of five.** Each email declares its own editable parts (`key`, `label`, `kind` line or text, `default`). Text that sits in a styled box (a warning, a tip, a box title) is its own part, so the box keeps its look. Subject and heading are always present and cannot be empty. Other parts may be emptied, and then render nothing.
- **Not everything is editable.** Fixed in code: links and their targets, the bullet list of links in the welcome email, the payment table and its labels, the contact form fields, every box style. Only prose is a part.
- **No link syntax in the text.** The support address and the app address are available as variables (`{{supportEmail}}`, `{{appUrl}}`) and show as plain text.
- **Variables have fallbacks computed in code**, so a missing value never leaves a hole: `{{name}}` falls back to "there", `{{planName}}` to "your plan", and a computed `{{trialLength}}` is "14 day free trial" or "free trial". Optional sentences that depend on data (price, plan before the change, period end) stay in the fixed info boxes of the template.
- **"Identical by default" means:** the visible text and the link addresses are the same as today for the normal data case of each email (compared with tags and whitespace ignored, against snapshots taken from the current templates before they are changed). Wording for missing data may improve ("Hello there," stays, "free trial of  is" becomes "free trial of your plan is").
- **Subject order:** admin edit, then the email's registry default. Callers no longer pass a subject. The registry default for `welcome` is the current emoji subject, "Welcome to {{appName}}! 🎉". The `subject` field is removed from the send request.
- **Subjects are not HTML-escaped** (they are plain text); line breaks are removed from them. Headings and bodies are escaped.
- **A stored edit that no longer validates** (for example it uses a variable that was later removed from the registry) is ignored at send time for that part, the default is used, and a line is logged.
- **If the database lookup fails**, the email is sent with the defaults and counted as on. A login code must never be lost because of a template read.
- **"Send test to me"** ignores the on/off switch, uses sample data, goes to the signed in admin's own address and has "[Test]" in front of the subject.
- **Replacing `{{x}}` happens once**, so a value that itself contains `{{...}}` is not expanded again.
