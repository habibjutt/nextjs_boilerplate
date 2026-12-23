"use client"

import { useState } from "react"
import { IconDownload } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

type Props = { reportKey: string; label: string; description: string; rangeOn: string; canExport: boolean }

// One report: optional date range, then a CSV download. Done with fetch so errors show here and not as a JSON page.
export function ReportCard({ reportKey, label, description, rangeOn, canExport }: Props) {
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  async function download() {
    setBusy(true)
    setMessage(null)
    try {
      const query = new URLSearchParams()
      if (from) query.set("from", from)
      if (to) query.set("to", to)
      const res = await fetch(`/api/admin/reports/${reportKey}?${query}`)
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        setMessage({ text: body?.error ?? "Download failed.", error: true })
        return
      }
      const blob = await res.blob()
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? `${reportKey}.csv`
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = name
      link.click()
      URL.revokeObjectURL(link.href)
      const rows = Number(res.headers.get("X-Report-Rows") ?? 0)
      const truncated = res.headers.get("X-Report-Truncated") === "true"
      setMessage({
        text: `${rows.toLocaleString()} rows downloaded.${truncated ? " The report was cut at this limit. Pick a shorter date range to get the rest." : ""}`,
        error: truncated,
      })
    } catch {
      setMessage({ text: "Download failed. Check your connection and try again.", error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{label}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor={`${reportKey}-from`}>{rangeOn} from</Label>
          <Input id={`${reportKey}-from`} type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${reportKey}-to`}>{rangeOn} to</Label>
          <Input id={`${reportKey}-to`} type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
      </CardContent>
      <CardFooter className="flex-col items-start gap-2">
        <Button onClick={download} disabled={busy || !canExport} title={canExport ? undefined : "You do not have permission to export reports"}>
          <IconDownload className="size-4" />
          {busy ? "Preparing..." : "Download CSV"}
        </Button>
        {/* Always mounted so screen readers announce the result */}
        <p role="status" className={`text-sm ${message?.error ? "text-destructive" : "text-muted-foreground"}`}>
          {message?.text}
        </p>
      </CardFooter>
    </Card>
  )
}
