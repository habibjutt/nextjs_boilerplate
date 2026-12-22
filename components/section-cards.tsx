import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import type { BillingStats } from "@/lib/admin/billing-stats"

const usd = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 })

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">{value}</CardTitle>
      </CardHeader>
      <CardFooter className="text-muted-foreground text-sm">{hint}</CardFooter>
    </Card>
  )
}

export function SectionCards({ stats }: { stats: BillingStats["cards"] }) {
  const n = (v: number) => v.toLocaleString("en-US")
  return (
    <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
      <Stat label="Total customers" value={n(stats.totalCustomers)} hint="All registered accounts" />
      <Stat label="Paid subscribers" value={n(stats.paidSubscribers)} hint={`${n(stats.cancelling)} set to cancel at period end`} />
      <Stat label="On free trial" value={n(stats.onTrial)} hint="Trials running now" />
      <Stat label="Trials expired" value={n(stats.trialsExpired)} hint="Trial ended, no paid plan" />
      <Stat label="Monthly recurring revenue" value={usd(stats.mrrCents)} hint="Active paid plans, yearly counted per month" />
      <Stat label="Revenue, last 30 days" value={usd(stats.revenueLast30Cents)} hint={`${usd(stats.revenueAllTimeCents)} all time`} />
      <Stat label="Past due" value={n(stats.pastDue)} hint="Payment failed, Stripe is retrying" />
      <Stat
        label="Trial conversion"
        value={stats.trialConversionPct === null ? "N/A" : `${stats.trialConversionPct}%`}
        hint="Ended trials that became paid"
      />
    </div>
  )
}
