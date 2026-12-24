import { headers } from "next/headers"
import { isUserAdmin, redirectToLogin } from "@/lib/auth-utils"
import { auth } from "@/lib/auth"
import Link from "next/link"
import { listMyInvitations } from "@/lib/organizations"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { OrganizationManager } from "@/components/organization-manager"

export const metadata = {
  title: "Organizations",
  description: "Manage your teams and organizations",
}

export default async function OrganizationsPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return redirectToLogin()
  const invitations = await listMyInvitations(session.user)

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session.user} isAdmin={await isUserAdmin(session.user.id)} />
      <div className="container max-w-4xl mx-auto flex-1 py-10 px-4">
        {invitations.map((i) => (
          <Card key={i.token} className="mb-6">
            <CardContent className="flex items-center justify-between gap-4 p-4">
              <p className="text-sm">
                You are invited to join <strong>{i.organization.name}</strong> as {i.role}.
              </p>
              <Button size="sm" asChild>
                <Link href={`/organizations/invite/${i.token}`}>View invitation</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
        <OrganizationManager userId={session.user.id} />
      </div>
      <Footer />
    </div>
  )
}
