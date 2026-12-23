import { headers } from "next/headers"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { PricingSection } from "@/components/pricing-section"
import { appConfig } from "@/lib/config"
import { auth } from "@/lib/auth"
import { isUserAdmin } from "@/lib/auth-utils"
import { isStripeEnabled } from "@/lib/payments/stripe/config"
import { seoMeta } from "@/lib/seo"

export const generateMetadata = () => seoMeta({
  title: "Pricing",
  description: `Simple, transparent pricing for ${appConfig.name}.`,
  path: "/pricing",
})

export default async function PricingPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  const isAdmin = await isUserAdmin(session?.user?.id)

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session?.user} isAdmin={isAdmin} />
      <main className="flex-1">
        <h1 className="sr-only">Pricing</h1>
        {isStripeEnabled ? (
          <PricingSection isLoggedIn={!!session?.user} />
        ) : (
          <p className="text-muted-foreground container mx-auto px-4 py-20 text-center">
            Pricing is not available yet. <a className="underline" href="/contact">Contact us</a> for details.
          </p>
        )}
      </main>
      <Footer />
    </div>
  )
}
