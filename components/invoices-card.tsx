import { format } from "date-fns"
import { FileText } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { InvoiceSummary } from "@/actions/payments"

export function InvoicesCard({ invoices }: { invoices: InvoiceSummary[] }) {
  if (invoices.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Invoices
        </CardTitle>
        <CardDescription>Receipts and PDF invoices for your payments</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {invoices.map((inv) => (
            <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium">{inv.number ?? inv.id}</p>
                <p className="text-muted-foreground">{format(new Date(inv.created * 1000), "MMM dd, yyyy")}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-medium">
                  {new Intl.NumberFormat("en-US", { style: "currency", currency: inv.currency.toUpperCase() }).format(inv.amountPaid / 100)}
                </span>
                <Badge variant={inv.status === "paid" ? "default" : "secondary"} className="capitalize">
                  {inv.status}
                </Badge>
                {inv.hostedUrl && (
                  <a href={inv.hostedUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                    View
                  </a>
                )}
                {inv.pdfUrl && (
                  <a href={inv.pdfUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                    PDF
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
