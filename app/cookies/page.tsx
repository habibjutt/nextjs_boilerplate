import { headers } from "next/headers"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { appConfig } from "@/lib/config"
import { auth } from "@/lib/auth"
import { isUserAdmin } from "@/lib/auth-utils"
import { seoMeta } from "@/lib/seo"


export const generateMetadata = () => seoMeta({
  title: "Cookie Policy",
  description: `How ${appConfig.name} uses cookies and similar technologies.`,
  path: "/cookies",
})

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  const isAdmin = await isUserAdmin(session?.user?.id)

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session?.user} isAdmin={isAdmin} />
      <main className="container mx-auto max-w-3xl flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">Cookie Policy</h1>
        <p className="text-muted-foreground mb-8">What we store in your browser, and why.</p>
        <div className="space-y-6">
          <section>
            <h2 className="mb-2 text-xl font-semibold">Essential cookies</h2>
            <p className="text-muted-foreground leading-relaxed">
              A session cookie keeps you signed in and protects against cross-site requests. It is required for the service to work and cannot be switched off.
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-xl font-semibold">Preferences</h2>
            <p className="text-muted-foreground leading-relaxed">
              We remember your theme (light/dark) and your cookie choice in your browser&apos;s local storage.
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-xl font-semibold">Analytics</h2>
            <p className="text-muted-foreground leading-relaxed">
              {appConfig.features.consentRequired
                ? "We use analytics to understand how the product is used. Analytics cookies are only used if you accept them in the banner, and you can change your mind at any time with “Cookie settings” in the footer."
                : appConfig.features.analytics
                  ? "We use cookie-free analytics to count visits. It does not use cookies or collect personal data."
                  : "We do not currently use analytics cookies."}
            </p>
          </section>
          <p className="text-muted-foreground text-sm">
            Questions? <a className="underline" href="/contact">Contact us</a>. See also our <a className="underline" href="/privacy">Privacy Policy</a>.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}
