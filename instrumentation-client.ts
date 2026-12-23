import posthog from "posthog-js"

// Analytics is optional: without a key PostHog is never started (init with no key logs an error on every page)
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
if (key) {
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    defaults: "2026-01-30",
    opt_out_capturing_by_default: true, // wait for cookie consent
  })
}
