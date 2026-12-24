#!/bin/sh
set -e

# Fail fast: the secret in .env.example is public, so sessions could be forged with it
case "$NODE_ENV:$BETTER_AUTH_SECRET" in
  production:your-secret-key*|production:*change-me*|production:)
    echo "[entrypoint] BETTER_AUTH_SECRET is missing or still the example value. Generate one: openssl rand -base64 32" >&2
    exit 1 ;;
esac

# The example admin password was public too: anyone could log in as Super Admin with it
case "$NODE_ENV:$ADMIN_PASSWORD" in
  production:*change-me*)
    echo "[entrypoint] ADMIN_PASSWORD is still the example value. Set your own, or leave it empty. If an admin was already created with it, change that password now." >&2
    exit 1 ;;
esac

echo "[entrypoint] Applying database migrations..."
node node_modules/prisma/build/index.js migrate deploy

# Optional first-run bootstrap: set ADMIN_EMAIL + ADMIN_PASSWORD (and optionally ADMIN_NAME).
# Idempotent: an existing user with that email is promoted to Super Admin.
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  echo "[entrypoint] Bootstrapping admin $ADMIN_EMAIL..."
  node_modules/.bin/tsx scripts/create-admin.ts || echo "[entrypoint] admin bootstrap failed (continuing)"
  node_modules/.bin/tsx scripts/create-blog-permissions.ts || echo "[entrypoint] blog permissions failed (continuing)"
  node_modules/.bin/tsx scripts/create-report-permissions.ts || echo "[entrypoint] report permissions failed (continuing)"
fi

exec "$@"
