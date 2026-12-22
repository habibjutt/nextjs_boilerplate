import { requirePermission } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { Badge } from "@/components/ui/badge"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { ListFilters } from "@/components/list-filters"
import { ListPagination } from "@/components/list-pagination"
import { LIST_PAGE_SIZES } from "@/lib/list-url"
import { formatDate } from "@/lib/utils"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Prisma } from "@prisma/client"

const LEVELS = ["info", "warn", "error"]

type Meta = { eventType?: string; userId?: string; email?: string; ipAddress?: string; resourceId?: string }
const parse = (raw: string | null): Meta => {
  try { return raw ? JSON.parse(raw) : {} } catch { return {} }
}

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; q?: string; page?: string; limit?: string }>
}) {
  // Audit logs can contain emails and IPs: same permission as site settings
  await requirePermission("setting", "read")

  const { level: rawLevel, q = "", page, limit } = await searchParams
  const level = rawLevel && LEVELS.includes(rawLevel) ? rawLevel : ""
  const pageSize = LIST_PAGE_SIZES.includes(Number(limit)) ? Number(limit) : 10
  const current = Math.max(parseInt(page || "1") || 1, 1)
  const where: Prisma.LogWhereInput = {
    ...(level ? { level } : {}),
    ...(q ? { OR: [{ message: { contains: q, mode: "insensitive" } }, { metadata: { contains: q, mode: "insensitive" } }] } : {}),
  }

  const [logs, total] = await Promise.all([
    prisma.log.findMany({ where, orderBy: { createdAt: "desc" }, take: pageSize, skip: (current - 1) * pageSize }),
    prisma.log.count({ where }),
  ])
  const state = { q, filter: level, limit: pageSize }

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
                  <BreadcrumbPage>Audit logs</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="px-4 lg:px-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-semibold">Audit logs</h1>
                <p className="text-sm text-muted-foreground">Security and payment events ({total.toLocaleString()} matching)</p>
              </div>
              <div className="flex gap-2">
                <ListFilters
                  key={`${q}|${level}`}
                  basePath="/logs"
                  filterParam="level"
                  state={state}
                  title="Filter Logs"
                  description="Apply filters to find specific log entries."
                  searchPlaceholder="Search message, email, IP..."
                  filterLabel="Level"
                  options={LEVELS}
                />
              </div>
            </div>

            <div className="border rounded-lg">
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
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        {q || level ? "No log entries match the current filters." : "No log entries yet."}
                      </TableCell>
                    </TableRow>
                  )}
                  {logs.map((log) => {
                    const m = parse(log.metadata)
                    return (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap">{formatDate(log.createdAt)}</TableCell>
                        <TableCell><Badge variant={log.level === "error" ? "destructive" : log.level === "warn" ? "secondary" : "outline"} className="capitalize">{log.level}</Badge></TableCell>
                        <TableCell className="max-w-md truncate" title={log.message}>{log.message}</TableCell>
                        <TableCell>{m.email ?? m.userId ?? "—"}</TableCell>
                        <TableCell>{m.ipAddress ?? "—"}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <ListPagination basePath="/logs" filterParam="level" state={state} page={current} total={total} noun="entries" />
          </div>
        </div>
      </div>
    </div>
  )
}
