import { requirePermission } from "@/lib/auth-helpers";
import { listEmailsForAdmin } from "@/lib/email/admin";
import { EmailList } from "@/components/email-list";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";

export const dynamic = "force-dynamic";

export default async function EmailsPage() {
  await requirePermission("email", "read");
  const emails = await listEmailsForAdmin();

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Emails</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="mb-6">
            <h1 className="text-2xl font-semibold">Emails</h1>
            <p className="text-sm text-muted-foreground">Every email the app sends, when it is sent and who gets it. Switch one off or change its wording. Emails with a login code or a security link are required and stay on.</p>
          </div>

          <EmailList emails={emails} />
        </div>
      </div>
    </div>
  );
}
