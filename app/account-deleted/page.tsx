import Link from "next/link"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { seoMeta } from "@/lib/seo"

export const generateMetadata = () => seoMeta({
  title: "Account deleted",
  description: "Your account has been deleted.",
  path: "/account-deleted",
  noIndex: true,
})

export default function AccountDeletedPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="container mx-auto flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Your account has been deleted</h1>
        <p className="max-w-md text-muted-foreground">Your data was removed and any subscription cancelled. We sent a confirmation to your email.</p>
        <Button asChild><Link href="/">Back to home</Link></Button>
      </main>
      <Footer />
    </div>
  )
}
