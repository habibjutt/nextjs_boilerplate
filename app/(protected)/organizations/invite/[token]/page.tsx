import { headers } from "next/headers"
import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { isUserAdmin, redirectToLogin } from "@/lib/auth-utils"
import { acceptInvitation, declineInvitation, getOpenInvitation } from "@/lib/organizations"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export const metadata = { title: "Invitation", referrer: "no-referrer" as const }

type Props = { params: Promise<{ token: string }> }

export default async function InvitationPage({ params }: Props) {
  const { token } = await params
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return redirectToLogin()

  const invitation = await getOpenInvitation(token)
  const isForMe = invitation?.email.toLowerCase() === session.user.email.toLowerCase()

  async function accept() {
    "use server"
    const current = await auth.api.getSession({ headers: await headers() })
    if (!current) return redirectToLogin()
    const ok = await acceptInvitation(token, current.user)
    // Not valid any more: load this page again, it explains why
    redirect(ok ? "/organizations" : `/organizations/invite/${encodeURIComponent(token)}`)
  }

  async function decline() {
    "use server"
    const current = await auth.api.getSession({ headers: await headers() })
    if (!current) return redirectToLogin()
    await declineInvitation(token, current.user.email)
    redirect("/organizations")
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session.user} isAdmin={await isUserAdmin(session.user.id)} />
      <div className="container mx-auto flex max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Card>
          {invitation && isForMe ? (
            <>
              <CardHeader className="text-center">
                <CardTitle className="text-xl">Join {invitation.organization.name}</CardTitle>
                <CardDescription>
                  {invitation.organization.owner.name} invited you as {invitation.role === "editor" ? "an editor" : "a viewer"}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form action={accept} className="flex flex-col gap-2">
                  <Button type="submit" className="w-full">Accept invitation</Button>
                  <Button type="submit" variant="outline" className="w-full" formAction={decline}>Decline</Button>
                </form>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader className="text-center">
                <CardTitle className="text-xl">
                  {invitation ? "This invitation is for another account" : "This invitation is not valid"}
                </CardTitle>
                <CardDescription>
                  {invitation
                    ? `You are signed in as ${session.user.email}. Log out, then open the link again and sign in with the address that was invited.`
                    : "It was already used, cancelled or has expired. Ask the owner for a new one."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/organizations">My organizations</Link>
                </Button>
              </CardContent>
            </>
          )}
        </Card>
      </div>
      <Footer />
    </div>
  )
}
