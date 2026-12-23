import { headers } from "next/headers"
import { redirectToLogin } from "@/lib/auth-utils"
import { auth } from "@/lib/auth"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { OrganizationManager } from "@/components/organization-manager"

export const metadata = {
  title: "Organizations",
  description: "Manage your teams and organizations",
}

export default async function OrganizationsPage() {
  const headersList = await headers()
  const session = await auth.api.getSession({ headers: headersList })
  if (!session) return redirectToLogin()

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="px-4 lg:px-6">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Organizations</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="px-4 lg:px-6">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold">Organizations</h1>
              <p className="text-sm text-muted-foreground">
                Create and manage organizations to collaborate with your team.
              </p>
            </div>
            <OrganizationManager />
          </div>
        </div>
      </div>
    </div>
  )
}
