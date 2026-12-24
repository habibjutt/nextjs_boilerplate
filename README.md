<div align="center">

  <a href="https://github.com/habibjutt/nextjs_boilerplate">
    <img src="public/logo.svg" alt="Next.js SaaS Boilerplate Logo" width="128" height="128" />
  </a>

  <h1>Next.js SaaS Boilerplate</h1>

  <p><strong>Ship your SaaS in days, not months.</strong></p>
  <p>The open-source, production-ready starter kit with auth (email, Google, 2FA), Stripe billing, admin dashboard, blog CMS, RBAC, email system (Resend or SMTP), Turnstile captcha, and 50+ components — so you can focus on what makes your product unique.</p>

  <p>
    <a href="https://github.com/habibjutt/nextjs_boilerplate/stargazers"><img src="https://img.shields.io/github/stars/habibjutt/nextjs_boilerplate?style=for-the-badge&logo=github&color=yellow" alt="Stars" /></a>&nbsp;
    <a href="https://github.com/habibjutt/nextjs_boilerplate/network/members"><img src="https://img.shields.io/github/forks/habibjutt/nextjs_boilerplate?style=for-the-badge&logo=github&color=blue" alt="Forks" /></a>&nbsp;
    <a href="https://github.com/habibjutt/nextjs_boilerplate/blob/main/LICENSE"><img src="https://img.shields.io/github/license/habibjutt/nextjs_boilerplate?style=for-the-badge&color=green" alt="License" /></a>&nbsp;
    <a href="https://github.com/habibjutt/nextjs_boilerplate/issues"><img src="https://img.shields.io/github/issues/habibjutt/nextjs_boilerplate?style=for-the-badge" alt="Issues" /></a>&nbsp;
    <a href="https://github.com/habibjutt/nextjs_boilerplate/pulls"><img src="https://img.shields.io/github/issues-pr/habibjutt/nextjs_boilerplate?style=for-the-badge" alt="Pull Requests" /></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" alt="Next.js 16" />&nbsp;
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react" alt="React 19" />&nbsp;
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />&nbsp;
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />&nbsp;
    <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma" alt="Prisma" />&nbsp;
    <img src="https://img.shields.io/badge/Stripe-Payments-635BFF?style=flat-square&logo=stripe&logoColor=white" alt="Stripe" />&nbsp;
    <img src="https://img.shields.io/badge/Resend-Email-000000?style=flat-square&logo=resend&logoColor=white" alt="Resend" />&nbsp;
    <img src="https://img.shields.io/badge/PostgreSQL-Database-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />&nbsp;
    <img src="https://img.shields.io/badge/shadcn/ui-Components-000000?style=flat-square&logo=shadcnui" alt="shadcn/ui" />
  </p>

  <p>
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-features">Features</a> •
    <a href="#-screenshots">Screenshots</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-deployment">Deployment</a> •
    <a href="#-contributing">Contributing</a>
  </p>

</div>

<br />

> **Stop rebuilding the same SaaS infrastructure from scratch.** This boilerplate includes authentication (email, Google sign in, 2FA), Stripe payments & subscriptions, Cloudflare Turnstile captcha, Resend email, S3 file uploads, a full admin dashboard, blog CMS, transactional email system, RBAC, and 50+ production-ready UI components — all wired together and ready to deploy.

<br />

## 📸 Screenshots

<div align="center">
  <table>
    <tr>
      <td align="center"><strong>🏠 Landing Page</strong></td>
      <td align="center"><strong>📊 Admin Dashboard</strong></td>
    </tr>
    <tr>
      <td><img src="docs/images/frontend_screenshot.png" alt="Landing Page" width="480" /></td>
      <td><img src="docs/images/admin_screenshot.png" alt="Admin Dashboard" width="480" /></td>
    </tr>
  </table>
</div>

<br />

## ✨ Features

### 🔐 Authentication & Security

| Feature | Description |
|---------|-------------|
| **Email & Password** | Secure signup/login with email verification |
| **Sign in with Google** | One click on `/login` and `/signup`. Switches on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set (GitHub is planned) |
| **Back to the page you asked for** | A visitor who is not logged in is sent to `/login` and returned to the page after login (password, 2FA and Google) |
| **Two-Factor Auth (2FA)** | TOTP-based 2FA with QR code setup |
| **Account deletion & data export** | Self-service delete (password + emailed link, cancels Stripe, erases email-keyed data) and JSON export at `/api/user/export` |
| **OTP Verification** | Email-based one-time password verification |
| **Session Management** | Secure sessions with automatic token refresh |
| **Password Recovery** | Forgot password & reset password flow |
| **Rate Limiting** | IP-based rate limiting on auth endpoints and the contact form |
| **Captcha** | Optional Cloudflare Turnstile on the contact form. Switches on when `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set |
| **Security Headers** | CSP, HSTS, X-Frame-Options, and more |
| **Audit Logging** | Track auth events, payments, and security incidents |
| **RBAC** | Granular role-based access control with custom permissions |

### 💳 Payments & Billing

| Feature | Description |
|---------|-------------|
| **Stripe Integration** | Stripe Checkout, USD only, card required. Optional: billing switches on when `STRIPE_SECRET_KEY` is set |
| **Billing portal and invoices** | Customers update their card and download invoices (Stripe billing portal and in app invoice list) |
| **Plans from the admin panel** | Name, monthly and yearly price, trial days and features per plan. Stripe products and prices are created for you |
| **Feature gating** | `can(userId, "feature")` and `limitFor(userId, "feature")`. Features live in `lib/entitlements/catalog.ts`, each plan sets its values (and different values during the trial) in the admin panel |
| **Free trial** | Per plan, once per customer, with a reminder email before it ends |
| **Change plan** | Upgrade (prorated charge), downgrade (credit), monthly to yearly, cancel and resume |
| **Webhook Handling** | Signed, durable event store, safe to retry and replay. Refunds and disputes update the stored payment |
| **Emails** | Trial started and ending, receipts (first charge and every renewal), payment failed, plan changed, cancellation |
| **Admin dashboard** | Real numbers: customers per plan, paid, on trial, trials expired, past due, MRR, revenue |

### 🛠 Admin Dashboard

| Feature | Description |
|---------|-------------|
| **User Management** | List, create, edit, delete users with filters |
| **Blog CMS** | Rich text editor (Tiptap) with image support |
| **Role Management** | Create custom roles and assign permissions |
| **Permission System** | Fine-grained permissions for every feature |
| **Organization Support** | `/organizations`: create organizations and invite people by email as editor or viewer. Off in `.env.example`, set `FEATURE_ORGANIZATIONS="true"` to use it |
| **Dashboard Analytics** | Interactive charts with Recharts |
| **Emails** | See every email the app sends, switch one off, edit its wording with a live preview, send a test to yourself |
| **Contact enquiries** | Messages from the contact form with status (new, read, replied) and filters |
| **Reports** | Admin page with CSV downloads: users (with last sign in), subscriptions, payments, revenue by month, enquiries, newsletter, blog posts, organizations and audit logs. Optional date range, 50,000 rows per file, every download is written to the audit log. Needs `report.read` and `report.export`; run `npm run setup:report-permissions` once after deploying |
| **Plans** | Create plans and prices, Stripe products are created for you |
| **Logs** | Audit log of payments, security events and user actions |
| **Settings Panel** | App-wide configuration management |
| **Feature flags** | Settings, Features tab: switch the blog, organizations, API keys and newsletter on or off without a redeploy. A `FEATURE_*` variable set to `false` keeps a feature off for good. A change reaches every instance within about a minute |
| **Data Tables** | Sortable, filterable, paginated tables with drag-to-reorder columns |

### 📧 Email System

| Feature | Description |
|---------|-------------|
| **Transactional Email** | Pick the provider from `.env`: `EMAIL_PROVIDER=resend` (Resend API), `smtp` (Nodemailer) or `none` |
| **Resend** | Set `RESEND_API_KEY` and an `EMAIL_FROM` on a domain you verified in Resend. Checked live with `npm run test:email` |
| **SMTP and local inbox** | Any SMTP server, and a bundled Mailpit inbox at `http://localhost:8025` so nothing reaches real mailboxes while developing |
| **Email verification** | 6-digit code emailed at sign-up; required before sign-in (unverified users are sent back to `/verify-email`) |
| **17 emails** | HTML emails for every event, all editable from the admin panel |
| **Marketing opt out** | Each user can switch marketing emails off in their profile, and every marketing email has an unsubscribe link |
| **Welcome Email** | Sent after email verification |
| **OTP Email** | Verification codes with branded templates |
| **Password Reset** | Secure reset links with expiry |
| **Payment Receipts** | Detailed invoice-style receipts |
| **Subscription Updates** | Plan change & cancellation notifications |
| **Email Change** | Verification & notification for email updates |
| **Contact Form** | Auto-response to contact submissions |

### 🎨 UI & Design

| Feature | Description |
|---------|-------------|
| **50+ Components** | Full shadcn/ui library + custom components |
| **Dark Mode** | System, light, and dark theme toggle |
| **Responsive Design** | Mobile-first layouts across all pages |
| **Landing Page** | Hero, features, pricing, testimonials, FAQ sections |
| **Cookie Consent** | GDPR-compliant cookie consent banner |
| **Newsletter signup** | Email form in the footer. The switch is in Settings, Features tab, and the texts are in the Newsletter tab. Emails are stored in the `NewsletterSubscriber` table |
| **Loading States** | Skeleton loaders and spinners throughout |
| **Error Handling** | Custom error boundaries, 404, and error pages |
| **Toast Notifications** | Sonner-based notification system |
| **Profile picture upload** | Upload to any S3 compatible storage (AWS S3, Cloudflare R2, MinIO). Switches on when the `S3_*` variables are set |

### 📈 SEO & Analytics

| Feature | Description |
|---------|-------------|
| **SEO Optimized** | Dynamic sitemap.ts & robots.ts |
| **Open Graph** | OG and Twitter Card meta tags |
| **Analytics** | PostHog (`NEXT_PUBLIC_POSTHOG_KEY`), Google Analytics 4 with Consent Mode v2 (`NEXT_PUBLIC_GA_MEASUREMENT_ID`) and Plausible (`NEXT_PUBLIC_PLAUSIBLE_DOMAIN`). Each loads only when its variable is set, and the Content-Security-Policy allows only those domains |
| **Cookie consent** | Banner and a "Cookie settings" footer link, shown only when PostHog or GA4 is on (Plausible sets no cookies) |

### 🏗 Developer Experience

| Feature | Description |
|---------|-------------|
| **TypeScript** | Fully typed with strict mode |
| **Prisma ORM** | Type-safe database queries with migrations |
| **Zod Validation** | Runtime schema validation |
| **Server Actions** | 30+ server actions for all CRUD operations |
| **Server Components** | RSC-first architecture, minimal client JS |
| **API Keys** | Generate and manage API keys per user |
| **CLI Scripts** | Admin setup, permission setup, subscription sync, `.env` check |
| **Tests** | Unit tests (`npm test`), live billing proof on Stripe test clocks, live redirect test, live email provider test |
| **ESLint** | Pre-configured linting |

<br />

## 🔌 Services this boilerplate uses

The database and one email provider (Resend or SMTP) are needed, because sign up sends a code. Every other service is optional: leave its variables empty and that feature stays off, the rest of the app works.

| Service | What it does here | Switches on when | Details |
|---------|-------------------|------------------|---------|
| **PostgreSQL** | The database (Prisma) | Always needed | `DATABASE_URL` |
| **Stripe** | Subscriptions, trials, billing portal, invoices, refunds and disputes | `STRIPE_SECRET_KEY` is set | [Testing billing locally](#testing-billing-locally) |
| **Google sign in** | One click login and signup | `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set | Redirect URI: `<APP_URL>/api/auth/callback/google` |
| **Cloudflare Turnstile** | Captcha on the contact form | `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set | Free keys from the Cloudflare dashboard (Turnstile). Add your domains to the widget |
| **Resend** | Sending email in production (verification codes, receipts, resets) | `RESEND_API_KEY` is set, or `EMAIL_PROVIDER=resend` | Verify your sending domain in Resend and use it in `EMAIL_FROM` |
| **SMTP (Nodemailer)** | Sending email through any SMTP server, or the local Mailpit inbox | `SMTP_HOST` is set, or `EMAIL_PROVIDER=smtp` | Mailpit catches local email at `http://localhost:8025` |
| **S3 storage** | Profile picture uploads | `S3_BUCKET`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` are set | Works with AWS S3, Cloudflare R2, MinIO, Backblaze |
| **PostHog** | Product analytics | `NEXT_PUBLIC_POSTHOG_KEY` is set | Add `NEXT_PUBLIC_POSTHOG_HOST` (`https://eu.i.posthog.com` for the EU cloud) |
| **Google Analytics 4** | Analytics with Consent Mode v2 (denied until the visitor accepts) | `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set | Value like `G-XXXXXXXXXX` |
| **Plausible** | Cookie-free analytics | `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` is set | Your site domain, as added in Plausible |

`.env` and `.env.example` list the same variables. Run `npm run env:check` to see any difference.

<br />

## 🚀 Quick Start

### Option A: Docker (easiest, only Docker needed)

```bash
git clone https://github.com/habibjutt/nextjs_boilerplate.git
cd nextjs_boilerplate
cp .env.example .env
```

Edit `.env`: set `POSTGRES_PASSWORD` (and the same password inside `DATABASE_URL`), generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`, and set `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Then:

```bash
docker compose up -d --build
```

Open **[http://localhost:3000](http://localhost:3000)**. On start the app container applies all migrations and creates your Super Admin from `ADMIN_*`. Emails (verification codes, resets) are caught by a bundled inbox at **[http://localhost:8025](http://localhost:8025)**; nothing reaches real mailboxes.

**Develop inside Docker with hot reload** (edit files on your machine, the browser updates, same as running locally):

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build   # or: npm run docker:dev
```

This runs the dev server in the container with your source bind-mounted, plus the same migrations + admin bootstrap. Saving a file updates the open browser tab after a few seconds (it uses webpack with file polling, because Turbopack cannot see changes through Windows/macOS bind mounts; plain `npm run dev` on your machine still uses Turbopack). After changing `package.json` dependencies, re-run with `--build`.

### Option B: Node on your machine

**Prerequisites:** Node.js 20.9+ ([download](https://nodejs.org)) and a PostgreSQL database ([Neon](https://neon.tech), [Supabase](https://supabase.com), or `docker compose up -d db mail` for a local one). A Stripe account is optional: billing switches on only when `STRIPE_SECRET_KEY` is set.

```bash
git clone https://github.com/habibjutt/nextjs_boilerplate.git
cd nextjs_boilerplate
npm install
cp .env.example .env     # set DATABASE_URL, BETTER_AUTH_SECRET (openssl rand -base64 32), email settings
npx prisma migrate deploy   # applies the committed migrations (do NOT use `prisma db push`)
npm run setup:admin         # interactive: creates your Super Admin
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. If you use Stripe, add your keys to `.env`, sign in as admin and create your plans under **Plans**. Stripe products and prices are created for you.

> **Changing the schema later:** edit `prisma/schema.prisma`, run `npx prisma migrate dev --name what_changed`, and commit the new folder under `prisma/migrations`.

<br />

## 🛠 Tech Stack

<table>
  <tr>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=nextjs" width="48" height="48" alt="Next.js" /><br /><strong>Next.js 16</strong><br /><sub>App Router</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=react" width="48" height="48" alt="React" /><br /><strong>React 19</strong><br /><sub>Server Components</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=ts" width="48" height="48" alt="TypeScript" /><br /><strong>TypeScript 5</strong><br /><sub>Strict Mode</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=tailwind" width="48" height="48" alt="Tailwind" /><br /><strong>Tailwind v4</strong><br /><sub>Utility-First CSS</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=prisma" width="48" height="48" alt="Prisma" /><br /><strong>Prisma 7</strong><br /><sub>Type-Safe ORM</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=postgres" width="48" height="48" alt="PostgreSQL" /><br /><strong>PostgreSQL</strong><br /><sub>Database</sub></td>
  </tr>
  <tr>
    <td align="center" width="96"><img src="https://img.icons8.com/color/48/stripe.png" width="48" height="48" alt="Stripe" /><br /><strong>Stripe</strong><br /><sub>Payments</sub></td>
    <td align="center" width="96"><img src="https://authjs.dev/img/etc/logo-sm.webp" width="48" height="48" alt="Better Auth" /><br /><strong>Better Auth</strong><br /><sub>Authentication</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=nodejs" width="48" height="48" alt="Nodemailer" /><br /><strong>Nodemailer</strong><br /><sub>Transactional Email</sub></td>
    <td align="center" width="96"><img src="https://ui.shadcn.com/apple-touch-icon.png" width="48" height="48" alt="shadcn/ui" /><br /><strong>shadcn/ui</strong><br /><sub>UI Components</sub></td>
    <td align="center" width="96"><img src="https://zod.dev/logo.svg" width="48" height="48" alt="Zod" /><br /><strong>Zod</strong><br /><sub>Validation</sub></td>
    <td align="center" width="96"><img src="https://tiptap.dev/favicon.ico" width="48" height="48" alt="Tiptap" /><br /><strong>Tiptap</strong><br /><sub>Rich Text Editor</sub></td>
  </tr>
  <tr>
    <td align="center" width="96"><img src="https://cdn.simpleicons.org/resend" width="48" height="48" alt="Resend" /><br /><strong>Resend</strong><br /><sub>Email API</sub></td>
    <td align="center" width="96"><img src="https://cdn.simpleicons.org/google" width="48" height="48" alt="Google" /><br /><strong>Google</strong><br /><sub>Sign in</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=cloudflare" width="48" height="48" alt="Cloudflare" /><br /><strong>Turnstile</strong><br /><sub>Captcha</sub></td>
    <td align="center" width="96"><img src="https://skillicons.dev/icons?i=aws" width="48" height="48" alt="S3" /><br /><strong>S3</strong><br /><sub>File storage</sub></td>
  </tr>
</table>

<br />

## 📋 Environment Variables

Create a `.env` file from the template:

```bash
cp .env.example .env
```

<details>
<summary><strong>Click to expand full environment variable reference</strong></summary>

| Variable | Required | Description |
|----------|----------|-------------|
| **App** | | |
| `NEXT_PUBLIC_APP_NAME` | ✅ | Your app name (shown in UI & emails) |
| `NEXT_PUBLIC_APP_URL` | ✅ | Public URL (e.g., `http://localhost:3000`) |
| `NEXT_PUBLIC_APP_DESCRIPTION` | ❌ | App description for meta tags |
| `SUPPORT_EMAIL` | ❌ | Support address shown in the app (falls back to `EMAIL_FROM`) |
| **Database** | | |
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| **Authentication** | | |
| `BETTER_AUTH_SECRET` | ✅ | Secret key (min 32 chars) for signing tokens |
| `BETTER_AUTH_URL` | ✅ | Auth base URL (same as app URL) |
| `TRUSTED_ORIGINS` | ❌ | Extra origins allowed to sign in, comma list (www domain, preview URLs) |
| **Stripe** | | |
| `STRIPE_SECRET_KEY` | ✅ | Stripe secret key (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | ✅ | Webhook signing secret (`whsec_...`) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | ✅ | Publishable key (`pk_test_...`) |
| `STRIPE_PORTAL_CONFIGURATION_ID` | ❌ | Billing portal configuration from `npm run setup:stripe-portal` (keeps a shared account's default portal untouched) |
| **Contact form captcha** | | |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | ❌ | Cloudflare Turnstile keys. Set both to add a captcha to the contact form. Unset = no captcha. Read at runtime, no rebuild needed |
| **Email** | | |
| `EMAIL_PROVIDER` | ❌ | `smtp`, `resend` or `none` (auto-detected from `RESEND_API_KEY` / `SMTP_HOST` when unset) |
| `RESEND_API_KEY` | ❌ | Resend API key (when `EMAIL_PROVIDER=resend`) |
| `SMTP_HOST` | smtp | SMTP server host |
| `SMTP_PORT` | smtp | SMTP port (usually `587`) |
| `SMTP_USER` | smtp | SMTP username (empty for Mailpit) |
| `SMTP_PASSWORD` | smtp | SMTP password |
| `EMAIL_FROM` | ✅ | Sender email address |
| **OAuth (optional)** | | |
| `GOOGLE_CLIENT_ID` | ❌ | Google OAuth client ID. Redirect URI to register: `<APP_URL>/api/auth/callback/google` |
| `GOOGLE_CLIENT_SECRET` | ❌ | Google OAuth client secret |
| **File uploads (optional)** | | |
| `S3_BUCKET` | ❌ | Bucket for profile pictures |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | ❌ | Access keys for the bucket |
| `S3_REGION` | ❌ | Region (default `us-east-1`) |
| `S3_ENDPOINT` | ❌ | Only for R2, MinIO and other non AWS storage |
| `S3_PUBLIC_URL` | ❌ | CDN or custom domain the browser reads files from |
| **Analytics (optional)** | | |
| `NEXT_PUBLIC_POSTHOG_KEY` | ❌ | PostHog project API key |
| `NEXT_PUBLIC_POSTHOG_HOST` | ❌ | PostHog host (US or EU cloud) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | ❌ | Google Analytics 4 measurement ID |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | ❌ | Plausible analytics domain |

</details>

<br />

## 📁 Project Structure

```
nextjs_boilerplate/
├── app/                          # Next.js App Router
│   ├── (protected)/              # 🔒 Auth-required routes
│   │   ├── (admin)/              # Admin panel
│   │   │   ├── dashboard/        #   ├── Analytics dashboard
│   │   │   ├── users/            #   ├── User management (CRUD)
│   │   │   ├── blogs/            #   ├── Blog CMS (Tiptap editor)
│   │   │   ├── roles/            #   ├── Role management
│   │   │   ├── permissions/      #   ├── Permission management
│   │   │   ├── plans/            #   ├── Plans and prices (Stripe)
│   │   │   ├── emails/           #   ├── Email templates, on/off and wording
│   │   │   ├── enquiries/        #   ├── Contact form messages
│   │   │   ├── logs/             #   ├── Audit log
│   │   │   ├── settings/         #   └── App settings
│   │   │   └── account/          #   └── Admin account
│   │   ├── profile/              # User profile & settings
│   │   ├── billing/              # Subscription & billing
│   │   ├── organizations/        # Organizations, members and invitations
│   │   └── payment/              # Payment success/cancel
│   ├── api/                      # API routes
│   │   ├── auth/[...all]/        #   ├── Better Auth endpoints
│   │   ├── webhooks/stripe/      #   ├── Stripe webhooks
│   │   ├── api-keys/             #   ├── API key management
│   │   ├── upload/               #   ├── Profile picture upload (S3)
│   │   ├── unsubscribe/          #   ├── Marketing email unsubscribe link
│   │   └── health/               #   └── Health check
│   ├── blog/                     # 📝 Public blog
│   ├── login/                    # Auth pages
│   ├── signup/                   #
│   ├── forgot-password/          #
│   ├── reset-password/           #
│   ├── contact/                  # Contact form
│   ├── privacy/                  # Legal pages
│   ├── terms/                    #
│   └── page.tsx                  # 🏠 Landing page
│
├── components/                   # React components
│   ├── ui/                       # 40+ shadcn/ui components
│   ├── login-form.tsx            # Auth form components
│   ├── signup-form.tsx           #
│   ├── billing-client.tsx        # Billing management
│   ├── pricing-cards.tsx         # Pricing display
│   ├── data-table.tsx            # Reusable data table
│   ├── tiptap-editor.tsx         # Rich text editor
│   ├── two-factor-settings.tsx   # 2FA setup
│   ├── api-keys-manager.tsx      # API key management
│   └── ...                       # 20+ more components
│
├── actions/                      # Server Actions
│   ├── users/                    # User CRUD (8 actions)
│   ├── payments/                 # Stripe operations (8 actions)
│   ├── blogs/                    # Blog CRUD (5 actions)
│   ├── roles/                    # Role management
│   ├── permissions/              # Permission management
│   ├── settings/                 # Settings actions
│   └── contact/                  # Contact form handler
│
├── lib/                          # Core libraries
│   ├── auth.ts                   # Better Auth config
│   ├── prisma.ts                 # Prisma client
│   ├── email-service.ts          # Email sending
│   ├── email/                    # Email registry, rendering and admin edits
│   ├── email-templates/          # HTML email layouts
│   ├── entitlements/             # can() and limitFor() plan features
│   ├── turnstile.ts              # Captcha check (Cloudflare Turnstile)
│   ├── storage.ts                # S3 compatible uploads
│   ├── callback-url.ts           # Safe return to page after login
│   ├── payments/stripe/          # Stripe config & plans
│   ├── security/                 # Rate limiter, audit logger
│   ├── permissions.ts            # RBAC helpers
│   └── config.ts                 # App configuration
│
├── hooks/                        # Custom React hooks
│   ├── use-mobile.ts             # Mobile detection
│   └── use-permission.ts         # Permission checking
│
├── scripts/                      # CLI utilities
│   ├── create-admin.ts           # Create admin user
│   ├── create-email-permissions.ts # Permissions for the Emails screens
│   ├── create-report-permissions.ts # Permissions for the Reports screen
│   ├── sync-subscriptions.ts     # Sync subscription states
│   └── ...                       # More utilities
│
├── prisma/
│   └── schema.prisma             # Database schema
│
├── proxy.ts                      # Passes the requested page to the login redirect
│
└── types/                        # TypeScript definitions
```

<br />

## 🚀 Deployment

### ▲ Vercel (Recommended)

The fastest way to deploy:

1. Push your code to GitHub
2. Import the repository on [vercel.com/new](https://vercel.com/new)
3. Add your environment variables in the Vercel dashboard
4. Deploy — done! ✅

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/habibjutt/nextjs_boilerplate)

### 🐳 Docker

Step-by-step (including hot-reload development) is in [Quick Start, Option A](#-quick-start). Useful commands:

```bash
docker compose up -d --build     # or: npm run docker:up
docker compose logs -f app       # npm run docker:logs
docker compose down              # stop (data kept)   |   docker compose down -v  # stop AND delete the database
```

For a new product, change `PROJECT_NAME` / `POSTGRES_DB` in `.env`. On a VPS/Coolify with an external
Postgres use `docker-compose.prod.yml` or the Dockerfile build pack (see `docs/DEPLOYMENT.md`).

### 🔧 Self-Hosted

```bash
npm run build
npm run start
```

> **Tip:** Set up a reverse proxy (Nginx/Caddy) with SSL for production.

<br />

## 📝 Admin Setup

After deploying, create your first admin user:

```bash
# Option 1: Use the CLI script
npm run setup:admin

# Option 2: Sign up normally, then promote via Prisma Studio
npx prisma studio
# → Navigate to the User table → Set isAdmin to true
```

### Email management

**Emails** in the admin panel lists every email the app sends, when it is sent and who gets it. Switch an email off, or change its wording (subject, heading and text, with `{{variables}}` such as `{{name}}`) with a live preview, a test send to yourself and a reset to the default. Login codes and security links (login code, reset password, delete account, both email change emails) are required: they are always sent. Layout, links and the code box stay in code. The list lives in `lib/email/defs/`; to add an email, add an entry there and call `EmailService.sendEmail` with its key. Run `npm run setup:email-permissions` once after deploying.

### Testing billing locally

1. Put your Stripe **test** keys in `.env` and run `docker compose up -d db mail` and `npm run dev`.
2. Forward webhooks: `stripe listen --forward-to localhost:3000/api/webhooks/stripe --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.subscription.trial_will_end,invoice.payment_succeeded,invoice.payment_failed,charge.refunded,charge.dispute.created,charge.dispute.closed`. Copy the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET` and restart the dev server.
3. Sign in as admin, open **Plans** and create two plans (for example Pro with a trial and a higher Max).
4. `npm run test:billing` runs the whole life of a subscription in about 6 minutes, with Stripe test clocks standing in for time: trial, first charge, renewal, upgrade, downgrade, cancel, resume, failed renewal, declined card and webhook replays. It checks the database and the emails in Mailpit (`http://localhost:8025`) and cleans up after itself. If the Stripe account is shared with another project, run `npm run setup:stripe-portal` and set `STRIPE_PORTAL_CONFIGURATION_ID` so the default portal is not touched.
5. In the browser, test cards: `4242 4242 4242 4242` pays, `4000 0000 0000 0002` is declined, `4000 0025 0000 3155` asks for 3D Secure.

Webhook events: refunds and disputes (`charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`) set the status of the stored payment (`refunded`, `partially_refunded`, `disputed`, `dispute_lost`) and write an audit log line. The subscription is not touched: Stripe keeps billing it, and you decide in the Stripe dashboard. Other event types sent to the endpoint are acknowledged and ignored.

**Stripe API version.** The code is written for API version `2025-02-24.acacia`, pinned in `lib/payments/stripe/config.ts`. Your webhook endpoint can use a newer version: invoices are re-read through the pinned version, and subscriptions through the API. When you upgrade the `stripe` package or the pinned version, re-check that the subscription period dates (`current_period_start` and `current_period_end`) are still on the subscription. Newer versions move them to the subscription items. `npm run test:billing` catches this.

### Available CLI Scripts

| Script | Description |
|--------|-------------|
| `npm run setup:admin` | Create an admin user |
| `npm run setup:plan-permissions` | Give Super Admin the permissions for the Plans screens |
| `npm run setup:email-permissions` | Give Super Admin the permissions for the Emails screens |
| `npm run setup:contact-permissions` | Give Super Admin the permissions for the Enquiries screens |
| `npm run setup:report-permissions` | Give Super Admin the permissions for the Reports screen |
| `npm run setup:stripe-portal` | Create the Stripe billing portal configuration (card and invoices only) |
| `npm run sync:subscriptions` | Re-sync every subscription from Stripe |
| `npm test` | Unit tests (needs the database and Stripe test keys) |
| `npm run env:check` | Compare `.env` and `.env.example` (`-- --fix` rewrites `.env` in the layout of `.env.example`, keeps your values and adds the missing variables) |
| `npm run test:routes` | Live check that private pages send visitors to login and back (needs the app running; `PW_CHANNEL=chrome` uses your installed Chrome) |
| `npm run test:billing` | End to end billing proof on Stripe test clocks (see below) |
| `npm run test:email -- you@example.com` | Live check of the SMTP / Resend switch: sends one real email through Resend (set `RESEND_TEST_FROM` to a verified domain address) |
| `npm run setup:blog-permissions` | Set up blog-related permissions |
| `npm run studio` | Open Prisma Studio (database GUI) |

<br />

## 🔐 Security

This boilerplate takes security seriously:

- 🛡 **Security Headers** — CSP, HSTS, X-Frame-Options, X-Content-Type-Options
- 🚦 **Rate Limiting** — IP-based rate limiting on all auth and API endpoints
- 🤖 **Captcha** — Optional Cloudflare Turnstile on the contact form, plus a rate limit
- 🔑 **RBAC** — Fine-grained role-based access control
- 📋 **Audit Logging** — Track payments, security events, and user actions
- 🔒 **Session Management** — Secure cookie-based sessions with auto-refresh
- ✉️ **Email Verification** — Required before account activation
- 🔐 **2FA Support** — TOTP-based two-factor authentication
- 🪝 **Webhook Security** — Signature verification and idempotent processing

<br />

## 🤝 Contributing

Contributions are what make the open-source community amazing. Any contributions you make are **greatly appreciated**.

See [CONTRIBUTING.md](CONTRIBUTING.md) for detailed guidelines.

```bash
# Fork the repo, then:
git checkout -b feature/amazing-feature
git commit -m 'feat: add amazing feature'
git push origin feature/amazing-feature
# Open a Pull Request
```

<br />

## 📄 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for more information.

<br />

## ⭐ Show Your Support

If this project helped you build your SaaS faster, **please give it a star!** It helps others discover the project and motivates continued development.

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=habibjutt/nextjs_boilerplate&type=Date)](https://star-history.com/#habibjutt/nextjs_boilerplate&Date)

</div>

<div align="center">

  <a href="https://github.com/habibjutt/nextjs_boilerplate/stargazers">
    <img src="https://img.shields.io/github/stars/habibjutt/nextjs_boilerplate?style=for-the-badge&logo=github&label=Star%20this%20repo&color=yellow" alt="Star this repo" />
  </a>

</div>

<br />

## 📬 Contact

**Habib Jutt** — [@habibjutt](https://github.com/habibjutt) — habibjutt868@gmail.com

Project Link: [https://github.com/habibjutt/nextjs_boilerplate](https://github.com/habibjutt/nextjs_boilerplate)

---

<div align="center">
  <sub>Built with ❤️ by <a href="https://github.com/habibjutt">Habib Jutt</a> — If this saved you time, consider starring the repo ⭐</sub>
</div>
