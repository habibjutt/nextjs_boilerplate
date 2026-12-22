import Link from "next/link"
import { checkPermission } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

// Dashboard card: unread contact enquiries. Renders nothing without contact.read.
export async function NewEnquiries() {
  if (!(await checkPermission("contact", "read"))) return null

  const [count, latest] = await Promise.all([
    prisma.contactSubmission.count({ where: { status: "new" } }),
    prisma.contactSubmission.findMany({ where: { status: "new" }, orderBy: { createdAt: "desc" }, take: 5 }),
  ])

  return (
    <Card>
      <CardHeader>
        <CardDescription>Contact enquiries</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{count.toLocaleString("en-US")} new</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {latest.length === 0 && <p className="text-muted-foreground">No new enquiries.</p>}
        {latest.map((e) => (
          <div key={e.id} className="flex justify-between gap-4">
            <span className="truncate"><span className="font-medium">{e.fullName}</span> <span className="text-muted-foreground">{e.message.slice(0, 60)}</span></span>
            <span className="text-muted-foreground whitespace-nowrap text-xs">{e.createdAt.toISOString().slice(0, 10)}</span>
          </div>
        ))}
        <Link href="/enquiries" className="text-primary inline-block pt-1 underline">View all enquiries</Link>
      </CardContent>
    </Card>
  )
}
