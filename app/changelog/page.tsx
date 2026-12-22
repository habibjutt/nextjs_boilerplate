import { headers } from "next/headers"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { appConfig } from "@/lib/config"
import { auth } from "@/lib/auth"
import { isUserAdmin } from "@/lib/auth-utils"
import { seoMeta } from "@/lib/seo"
import { changelog } from "@/content/changelog"

export const generateMetadata = () => seoMeta({
  title: `Changelog — ${appConfig.name}`,
  description: `What is new in ${appConfig.name}.`,
  path: "/changelog",
})

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  const isAdmin = await isUserAdmin(session?.user?.id)

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session?.user} isAdmin={isAdmin} />
      <main className="container mx-auto max-w-3xl flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">Changelog</h1>
        <p className="text-muted-foreground mb-8">New features and improvements.</p>
        <div className="space-y-10">
          {changelog.map((entry) => (
            <article key={entry.version}>
              <p className="text-muted-foreground text-sm">v{entry.version} · {entry.date}</p>
              <h2 className="mt-1 text-xl font-semibold">{entry.title}</h2>
              <ul className="text-muted-foreground mt-3 list-disc space-y-1 pl-5">
                {entry.changes.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}
