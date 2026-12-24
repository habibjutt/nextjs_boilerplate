import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { Logo } from "@/components/logo"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { VerifyEmailForm } from "@/components/verify-email-form"
import { seoMeta } from "@/lib/seo"
import { safeCallbackUrl } from "@/lib/callback-url"

export const generateMetadata = () => seoMeta({
  title: "Verify Your Email",
  description: "Enter the code we emailed you to verify your account.",
  path: "/verify-email",
  noIndex: true,
})

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; sent?: string; callbackUrl?: string }>
}) {
  const { email, sent, callbackUrl } = await searchParams
  const returnTo = safeCallbackUrl(callbackUrl)
  const session = await auth.api.getSession({ headers: await headers() })
  if (session) redirect(returnTo ?? "/dashboard")
  // Nothing to verify without an address
  if (!email) redirect("/signup")

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <div className="bg-muted flex flex-1 flex-col items-center justify-center gap-6 p-6 md:p-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <h1 className="sr-only">Verify your email</h1>
          <Logo className="self-center" />
          <VerifyEmailForm email={email} justSent={sent === "1"} callbackUrl={returnTo ?? undefined} />
        </div>
      </div>
      <Footer />
    </div>
  )
}
