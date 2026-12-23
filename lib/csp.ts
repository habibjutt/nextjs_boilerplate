// Content-Security-Policy built from env: only the domains of the analytics providers that are switched on.
// No imports, because next.config.ts loads this file.
type Env = Record<string, string | undefined>;

const originOf = (url: string | undefined, fallback: string) => {
  try {
    return new URL(url || fallback).origin;
  } catch {
    return fallback;
  }
};

export function buildCsp(env: Env = process.env): string {
  const script = ["'self'", "'unsafe-eval'", "'unsafe-inline'", "https://challenges.cloudflare.com"]; // Turnstile
  const connect = ["'self'"];

  if (env.NEXT_PUBLIC_POSTHOG_KEY) {
    const host = originOf(env.NEXT_PUBLIC_POSTHOG_HOST, "https://us.i.posthog.com");
    // PostHog Cloud (US, EU, legacy app.posthog.com) loads scripts from a separate *-assets host
    const allowed = new URL(host).hostname.endsWith(".posthog.com") ? "https://*.posthog.com" : host;
    script.push(allowed);
    connect.push(allowed);
  }
  if (env.NEXT_PUBLIC_GA_MEASUREMENT_ID) {
    script.push("https://www.googletagmanager.com");
    connect.push(
      "https://www.google-analytics.com",
      "https://*.google-analytics.com",
      "https://*.analytics.google.com",
      "https://*.googletagmanager.com",
    );
  }
  if (env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN) {
    script.push("https://plausible.io");
    connect.push("https://plausible.io");
  }

  return [
    "default-src 'self'",
    `script-src ${script.join(" ")}`,
    "frame-src https://challenges.cloudflare.com", // Turnstile captcha on the contact form
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https:",
    "font-src 'self' data:",
    `connect-src ${connect.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}
