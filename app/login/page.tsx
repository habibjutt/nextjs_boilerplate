import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { Logo } from "@/components/logo"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { LoginForm } from "@/components/login-form"
import { appConfig } from "@/lib/config"
import { seoMeta } from "@/lib/seo"
import { safeCallbackUrl } from "@/lib/callback-url"

export const generateMetadata = () => seoMeta({
  title: "Sign In",
  description: "Sign in to your account to access your dashboard, manage your subscription, and more.",
  path: "/login",
  keywords: ["sign in", "login", "account access"],
  noIndex: true,
});

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>
}) {
  const { error, callbackUrl } = await searchParams
  const returnTo = safeCallbackUrl(callbackUrl)
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (session) {
    redirect(returnTo ?? "/dashboard")
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="bg-muted flex flex-1 flex-col items-center justify-center gap-6 p-6 md:p-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <h1 className="sr-only">Sign in to your account</h1>
          <Logo className="self-center" />
          <LoginForm googleEnabled={appConfig.features.googleAuth} oauthError={error} callbackUrl={returnTo ?? undefined} />
        </div>
      </div>
      <Footer />
    </div>
  )
}
