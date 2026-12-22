import { headers } from "next/headers"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { appConfig } from "@/lib/config"
import { auth } from "@/lib/auth"
import { isUserAdmin } from "@/lib/auth-utils"
import { seoMeta } from "@/lib/seo"


export const generateMetadata = () => seoMeta({
  title: `About — ${appConfig.name}`,
  description: `About ${appConfig.name}`,
  path: "/about",
})

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  const isAdmin = await isUserAdmin(session?.user?.id)

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session?.user} isAdmin={isAdmin} />
      <main className="container mx-auto max-w-3xl flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">About</h1>
        <p className="text-muted-foreground mb-8">{appConfig.description}</p>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Our story</h2>
          <p className="text-muted-foreground leading-relaxed">
            Tell visitors who you are and why you built {appConfig.name}. Edit this page in <code>app/about/page.tsx</code>.
          </p>
        </section>
        <section className="mt-8 space-y-3">
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="text-muted-foreground leading-relaxed">
            {appConfig.company.name} · {appConfig.company.address}
            <br />
            <a className="underline" href={`mailto:${appConfig.supportEmail}`}>{appConfig.supportEmail}</a> or use the <a className="underline" href="/contact">contact form</a>.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  )
}
