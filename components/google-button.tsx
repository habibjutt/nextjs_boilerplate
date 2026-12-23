"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { signIn } from "@/lib/auth-client"

// One button for both sign-in and sign-up: Google creates the account on first use.
// Render it only when the server reports Google is configured (GOOGLE_CLIENT_ID/SECRET).
export function GoogleButton({ label = "Continue with Google", callbackUrl }: { label?: string; callbackUrl?: string }) {
  const [isLoading, setIsLoading] = useState(false)

  async function handleClick() {
    setIsLoading(true)
    const { error } = await signIn.social({
      provider: "google",
      callbackURL: callbackUrl ? `/auth/callback?next=${encodeURIComponent(callbackUrl)}` : "/auth/callback",
      errorCallbackURL: "/login",
    })
    if (error) {
      toast.error(error.message || "Could not start Google sign-in")
      setIsLoading(false)
    }
  }

  return (
    <Button type="button" variant="outline" className="w-full" onClick={handleClick} disabled={isLoading}>
      <svg viewBox="0 0 24 24" className="mr-2 h-4 w-4" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.8V6.5H1.4a12 12 0 0 0 0 11l4-3.1z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
      </svg>
      {isLoading ? "Redirecting…" : label}
    </Button>
  )
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
