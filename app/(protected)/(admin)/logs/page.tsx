import { requirePermission } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Prisma } from "@prisma/client"

const PAGE_SIZE = 50
const LEVELS = ["info", "warn", "error"]

type Meta = { eventType?: string; userId?: string; email?: string; ipAddress?: string; resourceId?: string }
const parse = (raw: string | null): Meta => {
  try { return raw ? JSON.parse(raw) : {} } catch { return {} }
}

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; q?: string; page?: string }>
}) {
  // Audit logs can contain emails and IPs: same permission as site settings
  await requirePermission("setting", "read")

  const { level, q, page } = await searchParams
  const current = Math.max(parseInt(page || "1") || 1, 1)
  const where: Prisma.LogWhereInput = {
    ...(level && LEVELS.includes(level) ? { level } : {}),
    ...(q ? { OR: [{ message: { contains: q, mode: "insensitive" } }, { metadata: { contains: q, mode: "insensitive" } }] } : {}),
  }

  const [logs, total] = await Promise.all([
    prisma.log.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE_SIZE, skip: (current - 1) * PAGE_SIZE }),
    prisma.log.count({ where }),
  ])
  const pages = Math.max(Math.ceil(total / PAGE_SIZE), 1)
  const link = (p: number) => `/logs?${new URLSearchParams({ ...(level ? { level } : {}), ...(q ? { q } : {}), page: String(p) })}`

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 py-4 md:gap-6 md:py-6 lg:px-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Audit logs</h1>
        <p className="text-muted-foreground mt-2">Security and payment events ({total.toLocaleString()} matching)</p>
      </div>

      <form method="get" className="flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Search message, email, IP…" className="max-w-xs" />
        <select name="level" defaultValue={level ?? ""} className="border-input bg-background h-9 rounded-md border px-3 text-sm">
          <option value="">All levels</option>
          {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <Button type="submit">Filter</Button>
        {(q || level) && <Button variant="ghost" asChild><a href="/logs">Clear</a></Button>}
      </form>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Time</TableHead>
              <TableHead>Level</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>User</TableHead>
              <TableHead>IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-muted-foreground py-8 text-center">No log entries</TableCell></TableRow>
            )}
            {logs.map((log) => {
              const m = parse(log.metadata)
              return (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap text-xs">{log.createdAt.toISOString().replace("T", " ").slice(0, 19)}</TableCell>
                  <TableCell><Badge variant={log.level === "error" ? "destructive" : log.level === "warn" ? "secondary" : "outline"}>{log.level}</Badge></TableCell>
                  <TableCell className="max-w-md truncate text-sm" title={log.message}>{log.message}</TableCell>
                  <TableCell className="text-xs">{m.email ?? m.userId ?? "—"}</TableCell>
                  <TableCell className="text-xs">{m.ipAddress ?? "—"}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Page {current} of {pages}</span>
        <div className="flex gap-2">
          {current > 1 && <Button variant="outline" size="sm" asChild><a href={link(current - 1)}>Previous</a></Button>}
          {current < pages && <Button variant="outline" size="sm" asChild><a href={link(current + 1)}>Next</a></Button>}
        </div>
      </div>
    </div>
  )
}
