import { checkPermission, requirePermission } from "@/lib/auth-helpers"
import { getFeatures } from "@/lib/features"
import { REPORTS, MAX_ROWS } from "@/lib/admin/reports"
import { ReportCard } from "@/components/report-card"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"

export const dynamic = "force-dynamic"

export default async function ReportsPage() {
  await requirePermission("report", "read")
  const [canExport, features] = await Promise.all([checkPermission("report", "export"), getFeatures()])
  const reports = REPORTS.filter((r) => !r.feature || features[r.feature])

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
                  <BreadcrumbPage>Reports</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="px-4 lg:px-6">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold">Reports</h1>
              <p className="text-sm text-muted-foreground">
                Download your data as CSV. Leave the dates empty for everything. Each download is limited to {MAX_ROWS.toLocaleString()} rows.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Reports contain personal data and every download is written to the audit log. Dates are in UTC.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {reports.map((r) => (
                <ReportCard key={r.key} reportKey={r.key} label={r.label} description={r.description} rangeOn={r.rangeOn} canExport={canExport} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
