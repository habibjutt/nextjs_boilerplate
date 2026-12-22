import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { BillingStats, CustomerRow } from "@/lib/admin/billing-stats"

const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
const day = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" })

function List({ rows, dateLabel, empty, showDaysLeft }: { rows: CustomerRow[]; dateLabel: string; empty: string; showDaysLeft?: boolean }) {
  if (rows.length === 0) return <p className="text-muted-foreground py-10 text-center text-sm">{empty}</p>
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Customer</TableHead>
            <TableHead>Plan</TableHead>
            <TableHead>Price</TableHead>
            <TableHead>{dateLabel}</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={`${r.email}-${r.plan}-${r.status}`}>
              <TableCell>
                <div className="font-medium">{r.name}</div>
                <div className="text-muted-foreground text-xs">{r.email}</div>
              </TableCell>
              <TableCell>{r.plan}</TableCell>
              <TableCell>{usd(r.amount)} / {r.interval === "year" ? "yr" : "mo"}</TableCell>
              <TableCell>
                {day(r.date)}
                {showDaysLeft && <span className="text-muted-foreground ml-2 text-xs">{r.daysLeft} days left</span>}
              </TableCell>
              <TableCell><Badge variant={r.status === "past_due" || r.status === "canceled" ? "destructive" : "secondary"} className="capitalize">{r.status.replace("_", " ")}</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function BillingTables({ stats }: { stats: Pick<BillingStats, "onTrial" | "trialsExpired" | "pastDue" | "cards"> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Customers to watch</CardTitle>
        <CardDescription>The first 50 of each list</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="trial">
          <TabsList>
            <TabsTrigger value="trial">On trial ({stats.cards.onTrial})</TabsTrigger>
            <TabsTrigger value="expired">Trial expired ({stats.cards.trialsExpired})</TabsTrigger>
            <TabsTrigger value="pastdue">Past due ({stats.cards.pastDue})</TabsTrigger>
          </TabsList>
          <TabsContent value="trial" className="mt-4">
            <List rows={stats.onTrial} dateLabel="Trial ends" empty="Nobody is on a free trial right now." showDaysLeft />
          </TabsContent>
          <TabsContent value="expired" className="mt-4">
            <List rows={stats.trialsExpired} dateLabel="Trial ended" empty="No expired trials." />
          </TabsContent>
          <TabsContent value="pastdue" className="mt-4">
            <List rows={stats.pastDue} dateLabel="Last change" empty="No failed payments." />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
