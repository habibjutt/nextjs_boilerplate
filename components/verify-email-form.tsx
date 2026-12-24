"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { withCallbackUrl } from "@/lib/callback-url"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { emailOtp } from "@/lib/auth-client"
import { getRedirectUrl } from "@/actions/users/get-redirect-url"

const RESEND_SECONDS = 60

// Shared by sign-up and login: both send the user here when the email is not verified yet.
// `justSent` = a code was emailed right before arriving, so the resend button starts on cooldown.
export function VerifyEmailForm({ email, justSent, callbackUrl }: { email: string; justSent: boolean; callbackUrl?: string }) {
  const router = useRouter()
  const [otp, setOtp] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [cooldown, setCooldown] = useState(justSent ? RESEND_SECONDS : 0)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    const { error: err } = await emailOtp.verifyEmail({ email, otp })
    if (err) {
      setOtp("")
      setIsLoading(false)
      if (err.code === "OTP_EXPIRED" || err.code === "TOO_MANY_ATTEMPTS") {
        setError(
          err.code === "OTP_EXPIRED"
            ? "This code has expired. Request a new one below."
            : "Too many incorrect attempts. Request a new code below."
        )
      } else if (err.code === "INVALID_OTP") {
        setError("That code is incorrect. Check your email and try again.")
      } else {
        setError(err.message || "Could not verify your email. Please try again.")
      }
      return
    }
    // The correct code also signs the user in
    toast.success("Email verified!")
    router.push(callbackUrl ?? (await getRedirectUrl()))
    router.refresh()
  }

  async function handleResend() {
    setIsLoading(true)
    setError("")
    const { error: err } = await emailOtp.sendVerificationOtp({ email, type: "email-verification" })
    setIsLoading(false)
    if (err) {
      setError(err.message || "Could not send a new code. Please try again shortly.")
      return
    }
    toast.success("A new code is on its way")
    setOtp("")
    setCooldown(RESEND_SECONDS)
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-xl">Verify your email</CardTitle>
        <CardDescription>
          We sent a 6-digit code to <strong>{email}</strong>. It expires in 5 minutes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleVerify}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="otp">Verification code</FieldLabel>
              <Input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                required
                autoFocus
                disabled={isLoading}
                className="text-center text-2xl tracking-widest"
                aria-invalid={!!error}
                aria-describedby={error ? "otp-error" : undefined}
              />
              {error && (
                <p id="otp-error" role="alert" className="text-sm font-medium text-red-600 mt-1">
                  {error}
                </p>
              )}
              <FieldDescription>Can&apos;t find it? Check your spam folder.</FieldDescription>
            </Field>
            <Field>
              <Button type="submit" disabled={isLoading || otp.length !== 6}>
                {isLoading ? "Verifying…" : "Verify email"}
              </Button>
              <Button type="button" variant="ghost" onClick={handleResend} disabled={isLoading || cooldown > 0}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </Button>
              <FieldDescription className="text-center">
                Wrong email? <a href={withCallbackUrl("/signup", callbackUrl)}>Start over</a> · <a href={withCallbackUrl("/login", callbackUrl)}>Back to sign in</a>
              </FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
