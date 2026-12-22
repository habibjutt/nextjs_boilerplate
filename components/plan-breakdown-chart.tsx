"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import type { BillingStats } from "@/lib/admin/billing-stats"

const config = {
  free: { label: "Free", color: "var(--chart-4)" },
  trial: { label: "On trial", color: "var(--chart-2)" },
  paid: { label: "Paid", color: "var(--chart-1)" },
  pastDue: { label: "Past due", color: "var(--chart-3)" },
} satisfies ChartConfig

export function PlanBreakdownChart({ data }: { data: BillingStats["byPlan"] }) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Customers by plan</CardTitle>
        <CardDescription>Everyone without a paid subscription is on Free</CardDescription>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
          <BarChart data={data}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="free" stackId="a" fill="var(--color-free)" radius={[0, 0, 4, 4]} />
            <Bar dataKey="paid" stackId="a" fill="var(--color-paid)" />
            <Bar dataKey="pastDue" stackId="a" fill="var(--color-pastDue)" />
            <Bar dataKey="trial" stackId="a" fill="var(--color-trial)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
