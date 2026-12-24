import { BillingTables } from "@/components/billing-tables"
import { ChartAreaInteractive } from "@/components/chart-area-interactive"
import { NewEnquiries } from "@/components/new-enquiries"
import { PlanBreakdownChart } from "@/components/plan-breakdown-chart"
import { SectionCards } from "@/components/section-cards"
import { getBillingStats } from "@/lib/admin/billing-stats"
import { checkPermission } from "@/lib/auth-helpers"
import { requireAdmin } from "@/lib/auth-utils"

export const dynamic = "force-dynamic"

export default async function Page() {
  // Checked here too: Next.js can render a page without running its layout (client navigation requests)
  await requireAdmin()
  // Revenue and customer emails need the same right as the Reports page
  const stats = (await checkPermission("report", "read")) ? await getBillingStats() : null

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          {stats ? (
            <>
              <SectionCards stats={stats.cards} />
              <div className="grid gap-4 px-4 lg:grid-cols-5 lg:px-6">
                <div className="lg:col-span-3"><ChartAreaInteractive series={stats.series} /></div>
                <div className="lg:col-span-2"><PlanBreakdownChart data={stats.byPlan} /></div>
              </div>
            </>
          ) : (
            <p className="px-4 text-sm text-muted-foreground lg:px-6">
              Customer and revenue numbers need the permission report.read.
            </p>
          )}
          <div className="px-4 lg:px-6">
            <NewEnquiries />
          </div>
          {stats && (
            <div className="px-4 lg:px-6">
              <BillingTables stats={stats} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
