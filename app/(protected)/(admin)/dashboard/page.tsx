import { BillingTables } from "@/components/billing-tables"
import { ChartAreaInteractive } from "@/components/chart-area-interactive"
import { NewEnquiries } from "@/components/new-enquiries"
import { PlanBreakdownChart } from "@/components/plan-breakdown-chart"
import { SectionCards } from "@/components/section-cards"
import { getBillingStats } from "@/lib/admin/billing-stats"

export const dynamic = "force-dynamic"

export default async function Page() {
  const stats = await getBillingStats()

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <SectionCards stats={stats.cards} />
          <div className="grid gap-4 px-4 lg:grid-cols-5 lg:px-6">
            <div className="lg:col-span-3"><ChartAreaInteractive series={stats.series} /></div>
            <div className="lg:col-span-2"><PlanBreakdownChart data={stats.byPlan} /></div>
          </div>
          <div className="px-4 lg:px-6">
            <NewEnquiries />
          </div>
          <div className="px-4 lg:px-6">
            <BillingTables stats={stats} />
          </div>
        </div>
      </div>
    </div>
  )
}
