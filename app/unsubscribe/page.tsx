import Link from "next/link"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { seoMeta } from "@/lib/seo"
import { verifyUnsubscribe } from "@/lib/email/unsubscribe"

export const generateMetadata = () => seoMeta({
  title: "Unsubscribe",
  description: "Stop receiving marketing emails.",
  path: "/unsubscribe",
  noIndex: true,
})

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ u?: string; t?: string; done?: string }> }) {
  const { u = "", t = "", done } = await searchParams
  const valid = !!u && !!t && verifyUnsubscribe(u, t)

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="container mx-auto flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
        {done ? (
          <>
            <h1 className="text-3xl font-bold tracking-tight">You are unsubscribed</h1>
            <p className="max-w-md text-muted-foreground">You will not get marketing emails any more. Account and billing emails, like login codes and receipts, still reach you.</p>
          </>
        ) : valid ? (
          <>
            <h1 className="text-3xl font-bold tracking-tight">Unsubscribe from marketing emails?</h1>
            <p className="max-w-md text-muted-foreground">Account and billing emails, like login codes and receipts, will still reach you.</p>
            <form method="post" action={`/api/unsubscribe?u=${encodeURIComponent(u)}&t=${encodeURIComponent(t)}`}>
              <Button type="submit">Unsubscribe</Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight">This link is not valid</h1>
            <p className="max-w-md text-muted-foreground">Sign in and open Profile Settings, Notifications, to change your email preferences.</p>
          </>
        )}
        <Button asChild variant="outline"><Link href="/">Back to home</Link></Button>
      </main>
      <Footer />
    </div>
  )
}
