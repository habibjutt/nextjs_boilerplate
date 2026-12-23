"use client"

import { useEffect } from "react"
import posthog from "posthog-js"
import { getConsent, onConsentChange, type Consent } from "@/lib/cookie-consent"

export function PostHogConsent() {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return // not started in instrumentation-client.ts
    const apply = (consent: Consent) => (consent === "accepted" ? posthog.opt_in_capturing() : posthog.opt_out_capturing())
    if (getConsent() === "accepted") apply("accepted")
    return onConsentChange(apply)
  }, [])

  return null
}
