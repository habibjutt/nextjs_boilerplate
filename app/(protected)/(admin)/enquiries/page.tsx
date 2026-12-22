import { checkPermission, requirePermission } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { updateContactStatus } from "@/actions/contact/update-contact-status"
import { CONTACT_STATUSES } from "@/lib/contact-status"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { formatDate } from "@/lib/utils"
import { ListFilters } from "@/components/list-filters"
import { LIST_PAGE_SIZES } from "@/lib/list-url"
import { ListPagination } from "@/components/list-pagination"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Prisma } from "@prisma/client"

export const dynamic = "force-dynamic"

export default async function EnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; limit?: string }>
}) {
  // Enquiries hold names, emails and phone numbers: read needs its own permission
  await requirePermission("contact", "read")
  const canUpdate = await checkPermission("contact", "update")

  const { status: rawStatus, q = "", page, limit } = await searchParams
  const status = rawStatus && (CONTACT_STATUSES as readonly string[]).includes(rawStatus) ? rawStatus : ""
  const pageSize = LIST_PAGE_SIZES.includes(Number(limit)) ? Number(limit) : 10
  const current = Math.max(parseInt(page || "1") || 1, 1)
  const where: Prisma.ContactSubmissionWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? { OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { message: { contains: q, mode: "insensitive" } },
        ] }
      : {}),
  }

  const [items, total, newCount] = await Promise.all([
    prisma.contactSubmission.findMany({ where, orderBy: { createdAt: "desc" }, take: pageSize, skip: (current - 1) * pageSize }),
    prisma.contactSubmission.count({ where }),
    prisma.contactSubmission.count({ where: { status: "new" } }),
  ])
  const state = { q, filter: status, limit: pageSize }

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
                  <BreadcrumbPage>Enquiries</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="px-4 lg:px-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-semibold">Contact enquiries</h1>
                <p className="text-sm text-muted-foreground">
                  Messages from the contact form ({total.toLocaleString()} matching, {newCount.toLocaleString()} new)
                </p>
              </div>
              <div className="flex gap-2">
                <ListFilters
                  key={`${q}|${status}`}
                  basePath="/enquiries"
                  filterParam="status"
                  state={state}
                  title="Filter Enquiries"
                  description="Apply filters to find specific enquiries in your list."
                  searchPlaceholder="Search name, email, message..."
                  filterLabel="Status"
                  options={CONTACT_STATUSES}
                />
              </div>
            </div>

            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Received</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Status</TableHead>
                    {canUpdate && <TableHead className="text-right">Mark as</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={canUpdate ? 5 : 4} className="text-center py-8 text-muted-foreground">
                        {q || status ? "No enquiries match the current filters." : "No enquiries yet."}
                      </TableCell>
                    </TableRow>
                  )}
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="whitespace-nowrap">{formatDate(item.createdAt)}</TableCell>
                      <TableCell>
                        <div className="font-medium">{item.fullName}</div>
                        <a href={`mailto:${item.email}`} className="text-muted-foreground text-xs underline">{item.email}</a>
                        {item.phoneNumber && <div className="text-muted-foreground text-xs">{item.phoneNumber}</div>}
                      </TableCell>
                      <TableCell className="max-w-md">
                        <details>
                          <summary className="cursor-pointer truncate">{item.message.slice(0, 80)}{item.message.length > 80 && "…"}</summary>
                          <p className="mt-2 whitespace-pre-wrap">{item.message}</p>
                        </details>
                      </TableCell>
                      <TableCell>
                        <Badge variant={item.status === "new" ? "default" : "secondary"} className="capitalize">{item.status}</Badge>
                      </TableCell>
                      {canUpdate && (
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {CONTACT_STATUSES.filter((s) => s !== item.status).map((s) => (
                              <form key={s} action={updateContactStatus.bind(null, item.id, s)}>
                                <Button type="submit" variant="outline" size="sm" className="capitalize">{s}</Button>
                              </form>
                            ))}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ListPagination basePath="/enquiries" filterParam="status" state={state} page={current} total={total} noun="enquiries" />
          </div>
        </div>
      </div>
    </div>
  )
}
