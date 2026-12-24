# Deployment Guide

Deploy this SaaS boilerplate to Coolify (or any Docker-based host).

## Docker Compose (local team setup / VPS)

| File | Purpose |
|---|---|
| `docker-compose.yml` | App + Postgres. Containers `<PROJECT_NAME>-app` / `<PROJECT_NAME>-db`, volume `<PROJECT_NAME>-pgdata` |
| `docker-compose.dev.yml` | Overlay: bind-mounts the source and runs `next dev` (hot reload) |
| `docker-compose.prod.yml` | App only, external Postgres via `DATABASE_URL` (VPS / Coolify compose build pack) |

```bash
cp .env.example .env && docker compose up -d --build
```

On every container start the entrypoint runs `prisma migrate deploy`; if `ADMIN_EMAIL` and `ADMIN_PASSWORD`
are set it also creates/promotes that user to Super Admin (idempotent). Remove those two variables after
the first run in production. `NEXT_PUBLIC_*` values are baked in at **build** time (see issue #199).

## Prerequisites

- Server with 4GB+ RAM (add swap if needed)
- Docker installed
- PostgreSQL database
- Domain with DNS pointing to your server

## Quick Start

### 1. Create PostgreSQL Database

In Coolify: Resources > New > Database > PostgreSQL 18. Start it and note the connection string.

### 2. Create Application

- Source: GitHub App (connect your repo)
- Build Pack: **Dockerfile**
- Branch: `main`
- Dockerfile Location: `/Dockerfile`
- Port: `3000`
- Domain: your domain (e.g., `https://app.example.com`)

### 3. Set Environment Variables

Add these in Coolify under Environment Variables (both build + runtime):

| Variable | Example | Required |
|---|---|---|
| `DATABASE_URL` | `postgres://user:pass@db-host:5432/dbname` | Yes |
| `BETTER_AUTH_SECRET` | Random 32+ char string | Yes |
| `BETTER_AUTH_URL` | `https://app.example.com` | Yes |
| `TRUSTED_ORIGINS` | `https://www.example.com` | Only if users reach the app on another domain than `NEXT_PUBLIC_APP_URL` |
| `NEXT_PUBLIC_APP_NAME` | `My SaaS` | Yes |
| `NEXT_PUBLIC_APP_URL` | `https://app.example.com` | Yes |
| `NEXT_PUBLIC_APP_DESCRIPTION` | `Your app description` | No |
| `EMAIL_PROVIDER` | `smtp` / `resend` | For email (sign-up verification needs it) |
| `RESEND_API_KEY` | `re_...` | With `resend` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | from Google Cloud Console | For Google sign-in (redirect URI: `https://app.example.com/api/auth/callback/google`) |
| `SMTP_HOST` | `mail.example.com` | With `smtp` |
| `SMTP_PORT` | `465` | For email |
| `SMTP_USER` | `noreply@example.com` | For email |
| `SMTP_PASSWORD` | `your-password` | For email |
| `SMTP_SECURE` | `true` | For email |
| `EMAIL_FROM` | `noreply@example.com` | For email |
| `CRON_SECRET` | `openssl rand -hex 32` | For the daily cleanup job |
| `S3_BUCKET` / `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | from your S3-compatible provider | For image uploads (blog, profile pictures). Also `S3_REGION`, `S3_ENDPOINT`, `S3_PUBLIC_URL`, see `.env.example` |
| `STRIPE_SECRET_KEY` | `sk_test_...` | For payments |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_...` | For payments |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | For payments |
| `STRIPE_PORTAL_CONFIGURATION_ID` | `bpc_...` | No (run `npm run setup:stripe-portal`) |
| `FEATURE_BLOG` | `true`/`false` (default `true`): off = `/blog` and `/blogs` answer 404 | No |
| `FEATURE_ORGANIZATIONS` | `true`/`false` (`false` in `.env.example`, on when not set): off = `/organizations` and its API answer 404 | No |
| `FEATURE_API_KEYS` | `true`/`false` (default `true`): off = no API Keys tab, `/api/api-keys` and `/api/v1` answer 404 | No |
| `NEXT_PUBLIC_ENABLE_TWO_FACTOR` | `true`/`false` | No |
| `NEXT_PUBLIC_ENABLE_EMAIL_VERIFICATION` | `true`/`false` | No |
| `NODE_OPTIONS` | `--max-old-space-size=2048` | Low RAM servers |

### 4. Deploy

Click **Redeploy**. The Dockerfile handles everything:
- Installs dependencies
- Generates Prisma client
- Runs database migrations on container start (entrypoint), not at build time
- Builds the Next.js app

### 5. Post-Deploy Setup

Open the container terminal in Coolify and run:

```bash
# Create admin account (interactive prompts) - or set ADMIN_EMAIL/ADMIN_PASSWORD env vars and redeploy
npx tsx scripts/create-admin.ts
npx tsx scripts/create-blog-permissions.ts
npx tsx scripts/create-plan-permissions.ts   # or: npm run setup:plan-permissions
npx tsx scripts/create-email-permissions.ts  # or: npm run setup:email-permissions
```

Then, for payments:

1. In Stripe, add a webhook endpoint `https://<your-domain>/api/webhooks/stripe` with these events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.trial_will_end`, `invoice.payment_succeeded`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
2. Sign in as admin, open **Plans** and create your plans (name, monthly and yearly price in USD, trial days, features). Stripe products and prices are created for you. There is no seed script.
3. Optional: `npm run setup:stripe-portal` and set `STRIPE_PORTAL_CONFIGURATION_ID`.

## Low-Memory Servers

For servers with 4GB RAM or less:

1. Add swap:
```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

2. Set `NODE_OPTIONS=--max-old-space-size=2048` as an environment variable.

## Troubleshooting

| Issue | Fix |
|---|---|
| Build OOM killed | Add swap + set `NODE_OPTIONS` |
| Static page generation fails | Pages querying DB at build time need `export const dynamic = 'force-dynamic'` |
| Pre-deploy command fails | Leave pre-deployment empty; migrations run in the container entrypoint |
| Scripts fail with missing module | Verify `lib/` and `scripts/` are not in `.dockerignore` |


## Image storage with Cloudflare R2

Blog images, blog covers and profile pictures are uploaded by the server (`/api/upload`) to any S3 compatible bucket.
For Cloudflare R2:

1. R2 → *Create bucket*. In the bucket *Settings*, enable the *Public Development URL* (or add a custom domain, which is
   the right choice for production because the `r2.dev` URL is rate limited).
2. R2 → *Manage API tokens* → *Create Account API token* → *Object Read & Write*, limited to that bucket.
3. Set these variables (the account id is in the dashboard URL):

```bash
S3_BUCKET="<bucket name>"
S3_ACCESS_KEY_ID="<access key id>"
S3_SECRET_ACCESS_KEY="<secret access key>"
S3_REGION="auto"
S3_ENDPOINT="https://<account id>.r2.cloudflarestorage.com"
S3_PUBLIC_URL="https://pub-<hash>.r2.dev"   # or https://cdn.example.com
```

No CORS rule is needed, the browser never writes to the bucket. For AWS S3 leave `S3_ENDPOINT` and `S3_PUBLIC_URL` empty.

## Scheduled cleanup

Rate-limit rows, expired verification codes and sessions, abandoned (never verified) sign-ups older than 7 days
and audit logs older than `LOG_RETENTION_DAYS` (90) are removed by one endpoint. Set `CRON_SECRET`, then call it
once a day. In Coolify add a *Scheduled Task* on the app, or use any cron:

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://app.example.com/api/cron/cleanup
```

The endpoint returns 404 while `CRON_SECRET` is unset.

## Stripe emails and invoices

Failed renewals (`invoice.payment_failed`) email the customer a link to `/billing`; invoices and PDF receipts are
listed on the same page. Enable the *Customer portal* in the Stripe dashboard (Settings → Billing → Customer portal)
so "Payment method & invoices" works.
