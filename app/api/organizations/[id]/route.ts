import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { orgSchema } from "@/lib/organization-roles"
import { requireOrgRole } from "@/lib/organizations"

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const access = await requireOrgRole(id, "editor")
  if (access.error) return access.error

  const parsed = orgSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

  // The slug stays the same, so links to the organization keep working
  const { name, description } = parsed.data
  await prisma.organization.update({ where: { id }, data: { name, description: description || null } })
  return NextResponse.json({ success: true })
}
