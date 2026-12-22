"use client"

import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { BillingStats } from "@/lib/admin/billing-stats"

type Metric = "subscriptions" | "revenue"

const config = {
  newTrials: { label: "Trials started", color: "var(--chart-2)" },
  newPaid: { label: "Paid signups", color: "var(--chart-1)" },
  revenue: { label: "Revenue ($)", color: "var(--chart-1)" },
} satisfies ChartConfig

export function ChartAreaInteractive({ series }: { series: BillingStats["series"] }) {
  const [range, setRange] = React.useState("90")
  const [metric, setMetric] = React.useState<Metric>("subscriptions")
  const data = series.slice(-Number(range))
  const empty = data.every((d) => d.newTrials + d.newPaid + d.revenue === 0)

  const area = (key: keyof typeof config, stack?: string) => (
    <Area key={key} dataKey={key} type="monotone" stackId={stack} stroke={`var(--color-${key})`} fill={`var(--color-${key})`} fillOpacity={0.25} />
  )

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>{metric === "subscriptions" ? "New subscriptions" : "Revenue"}</CardTitle>
        <CardDescription>
          {metric === "subscriptions" ? "Trials started and paid signups per day" : "Succeeded payments per day, in USD"}
        </CardDescription>
        <CardAction className="flex flex-wrap gap-2">
          <ToggleGroup type="single" value={metric} onValueChange={(v) => v && setMetric(v as Metric)} variant="outline" size="sm">
            <ToggleGroupItem value="subscriptions" aria-label="Show new subscriptions">Subscriptions</ToggleGroupItem>
            <ToggleGroupItem value="revenue" aria-label="Show revenue">Revenue</ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup type="single" value={range} onValueChange={(v) => v && setRange(v)} variant="outline" size="sm">
            <ToggleGroupItem value="90">90 days</ToggleGroupItem>
            <ToggleGroupItem value="30">30 days</ToggleGroupItem>
            <ToggleGroupItem value="7">7 days</ToggleGroupItem>
          </ToggleGroup>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {empty ? (
          <p className="text-muted-foreground py-16 text-center text-sm">
            {metric === "subscriptions" ? "No subscriptions in this period yet." : "No payments in this period yet."}
          </p>
        ) : (
          <ChartContainer config={config} className="aspect-auto h-[250px] w-full">
            <AreaChart data={data}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32}
                tickFormatter={(v) => new Date(`${v}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
              />
              <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={metric === "revenue"} />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="dot" labelFormatter={(v) => new Date(`${v}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} />}
              />
              {metric === "subscriptions" ? [area("newPaid", "a"), area("newTrials", "a")] : area("revenue")}
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
