"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { signIn, authClient } from "@/lib/auth-client"
import { GoogleButton, OrDivider } from "@/components/google-button"
import { getRedirectUrl } from "@/actions/users/get-redirect-url"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { withCallbackUrl } from "@/lib/callback-url"
import { toast } from "sonner"
import { z } from "zod"
import { Eye, EyeOff } from "lucide-react"

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

// Messages for ?error=<code> that better-auth appends when Google sign-in fails
const OAUTH_ERRORS: Record<string, string> = {
  access_denied: "Google sign-in was cancelled.",
  "account not linked": "This email is already registered. Sign in with your password instead.",
  signup_disabled: "Sign-ups are currently disabled.",
}

export function LoginForm({
  className,
  googleEnabled = false,
  oauthError,
  callbackUrl,
  ...props
}: React.ComponentProps<"div"> & { googleEnabled?: boolean; oauthError?: string; callbackUrl?: string }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showTwoFactor, setShowTwoFactor] = useState(false)
  const [totpCode, setTotpCode] = useState("")
  const [useBackupCode, setUseBackupCode] = useState(false)
  const [email, setEmail] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (oauthError) toast.error(OAUTH_ERRORS[oauthError] || "Sign-in failed. Please try again.")
  }, [oauthError])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsLoading(true)
    setErrors({})

    const formData = new FormData(e.currentTarget)
    const emailValue = formData.get("email") as string
    const password = formData.get("password") as string

    // Validate with Zod
    const validation = loginSchema.safeParse({ email: emailValue, password })

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {}
      validation.error.issues.forEach((err) => {
        if (err.path[0]) {
          fieldErrors[err.path[0] as string] = err.message
        }
      })
      setErrors(fieldErrors)
      setIsLoading(false)
      return
    }

    try {
      const { data, error } = await signIn.email({
        email: emailValue,
        password,
      })

      if (error) {
        // Correct password but email not verified: the server just emailed a fresh code
        if (error.code === "EMAIL_NOT_VERIFIED") {
          router.push(withCallbackUrl(`/verify-email?email=${encodeURIComponent(emailValue)}&sent=1`, callbackUrl))
          return
        }

        toast.error(error.message || "Invalid email or password")
        setIsLoading(false)
        return
      }

      // Better Auth sets twoFactorRedirect when 2FA is required after credential check
      if ((data as any)?.twoFactorRedirect) {
        setEmail(emailValue)
        setShowTwoFactor(true)
        setIsLoading(false)
        return
      }

      toast.success("Logged in successfully!")
      router.push(callbackUrl ?? (await getRedirectUrl()))
    } catch (error: any) {
      toast.error(error.message || "Failed to login")
      setIsLoading(false)
    }
  }

  async function handleTwoFactorVerification(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsLoading(true)
    try {
      const { twoFactor } = authClient as any
      const { error } = useBackupCode
        ? await twoFactor.verifyBackupCode({ code: totpCode.trim() })
        : await twoFactor.verifyTotp({ code: totpCode })
      if (error) {
        toast.error(error.message || "Invalid authentication code")
        setIsLoading(false)
        return
      }
      toast.success("Logged in successfully!")
      router.push(callbackUrl ?? (await getRedirectUrl()))
    } catch (error: any) {
      toast.error(error.message || "Failed to verify code")
      setIsLoading(false)
    }
  }

  if (showTwoFactor) {
    return (
      <div className={cn("flex flex-col gap-6", className)} {...props}>
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Two-Factor Authentication</CardTitle>
            <CardDescription>
              {useBackupCode
                ? "Enter one of the backup codes you saved"
                : "Enter the 6-digit code from your authenticator app"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTwoFactorVerification}>
              <FieldGroup>
                {useBackupCode ? (
                  <Field>
                    <FieldLabel htmlFor="backup-code">Backup Code</FieldLabel>
                    <Input
                      key="backup-code"
                      id="backup-code"
                      type="text"
                      placeholder="xxxxx-xxxxx"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      required
                      disabled={isLoading}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="text-center font-mono"
                      autoFocus
                    />
                    <FieldDescription>
                      You got these codes when you turned on two-factor. Each code works once.
                    </FieldDescription>
                  </Field>
                ) : (
                  <Field>
                    <FieldLabel htmlFor="totp-login">Authentication Code</FieldLabel>
                    <Input
                      key="totp-login"
                      id="totp-login"
                      type="text"
                      inputMode="numeric"
                      placeholder="000000"
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                      required
                      disabled={isLoading}
                      autoComplete="one-time-code"
                      className="text-center text-2xl tracking-widest"
                      autoFocus
                    />
                    <FieldDescription>
                      Open your authenticator app and enter the current 6-digit code
                    </FieldDescription>
                  </Field>
                )}
                <Field>
                  <Button type="submit" disabled={isLoading || (useBackupCode ? !totpCode.trim() : totpCode.length !== 6)}>
                    {isLoading ? "Verifying…" : "Verify"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => { setShowTwoFactor(false); setUseBackupCode(false); setTotpCode("") }}
                    disabled={isLoading}
                  >
                    Back to Login
                  </Button>
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => { setUseBackupCode(!useBackupCode); setTotpCode("") }}
                    disabled={isLoading}
                  >
                    {useBackupCode ? "Use your authenticator app" : "Lost your phone? Use a backup code"}
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>
            Login with your email and password
          </CardDescription>
        </CardHeader>
        <CardContent>
          {googleEnabled && (
            <div className="mb-6 flex flex-col gap-4">
              <GoogleButton label="Continue with Google" callbackUrl={callbackUrl} />
              <OrDivider />
            </div>
          )}
          <form method="post" onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email" className={errors.email ? "text-red-600" : ""}>
                  Email
                </FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="m@example.com"
                  required
                  disabled={isLoading}
                  autoComplete="email"
                  className={errors.email ? "border-red-500 focus-visible:ring-red-500" : ""}
                  aria-invalid={errors.email ? "true" : "false"}
                  aria-describedby={errors.email ? "email-error" : undefined}
                />
                {errors.email && (
                  <p id="email-error" className="text-sm font-medium text-red-600 mt-1">
                    {errors.email}
                  </p>
                )}
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password" className={errors.password ? "text-red-600" : ""}>
                    Password
                  </FieldLabel>
                  <a
                    href="/forgot-password"
                    className="ml-auto text-sm underline-offset-4 hover:underline"
                  >
                    Forgot your password?
                  </a>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    disabled={isLoading}
                    autoComplete="current-password"
                    className={errors.password ? "border-red-500 focus-visible:ring-red-500" : ""}
                    aria-invalid={errors.password ? "true" : "false"}
                    aria-describedby={errors.password ? "password-error" : undefined}
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p id="password-error" className="text-sm font-medium text-red-600 mt-1">
                    {errors.password}
                  </p>
                )}
              </Field>
              <Field>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Logging in..." : "Login"}
                </Button>
                <FieldDescription className="text-center">
                  Don&apos;t have an account? <a href={withCallbackUrl("/signup", callbackUrl)}>Sign up</a>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
      <FieldDescription className="px-6 text-center">
        By clicking continue, you agree to our <a href="/terms">Terms of Service</a>{", "}
        and <a href="/privacy">Privacy Policy</a>.
      </FieldDescription>
    </div>
  )
}
