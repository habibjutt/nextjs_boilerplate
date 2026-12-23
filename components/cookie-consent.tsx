"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Cookie } from "lucide-react"
import { getConsent, onConsentChange, onOpenCookieSettings, setConsent } from "@/lib/cookie-consent"

export function CookieConsent() {
  // "ssr" keeps the server render and the first client render empty
  const consent = useSyncExternalStore(onConsentChange, getConsent, () => "ssr" as const)
  const [reopened, setReopened] = useState(false)

  useEffect(() => onOpenCookieSettings(() => setReopened(true)), [])

  const showBanner = consent !== "ssr" && (consent === null || reopened)

  const choose = (value: "accepted" | "declined") => {
    setConsent(value)
    setReopened(false)
  }

  const handleAccept = () => choose("accepted")
  const handleDecline = () => choose("declined")

  if (!showBanner) return null

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-desc"
      className="fixed bottom-0 left-0 right-0 z-50 p-4 md:p-6 bg-background border-t shadow-lg"
    >
      <div className="container mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="flex items-start gap-3 flex-1">
          <Cookie className="h-5 w-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p id="cookie-consent-title" className="text-sm font-semibold mb-1">
              We use cookies
            </p>
            <p id="cookie-consent-desc" className="text-sm text-muted-foreground">
              We use analytics cookies to understand how the product is used. You can accept or decline them. See our{" "}
              <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDecline}
          >
            Decline
          </Button>
          <Button
            size="sm"
            onClick={handleAccept}
          >
            Accept
          </Button>
        </div>
      </div>
    </div>
  )
}
