import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { inviteRoleSchema } from "@/lib/organization-roles"
import { requireOrgRole } from "@/lib/organizations"

type Params = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params
  const access = await requireOrgRole(id, "viewer")
  if (access.error) return access.error

  const [members, invitations] = await Promise.all([
    prisma.organizationMember.findMany({
      where: { organizationId: id },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
      orderBy: { joinedAt: "asc" },
    }),
    // Only the owner manages invitations. The token is never sent to the browser: it proves who owns the mailbox.
    access.membership.role === "owner"
      ? prisma.organizationInvitation.findMany({
          where: { organizationId: id, acceptedAt: null },
          select: { id: true, email: true, role: true, expiresAt: true },
          orderBy: { createdAt: "asc" },
        })
      : [],
  ])

  return NextResponse.json({ members, invitations })
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params
  const access = await requireOrgRole(id, "owner")
  if (access.error) return access.error

  const body = await request.json().catch(() => null)
  const role = inviteRoleSchema.safeParse(body?.role)
  if (!role.success) return NextResponse.json({ error: role.error.issues[0].message }, { status: 400 })
  const userId = typeof body?.userId === "string" ? body.userId : ""

  // An owner keeps their role, so an organization always has one
  const { count } = await prisma.organizationMember.updateMany({
    where: { organizationId: id, userId, role: { not: "owner" } },
    data: { role: role.data },
  })
  if (!count) return NextResponse.json({ error: "Member not found" }, { status: 404 })
  return NextResponse.json({ success: true })
}

// The owner removes anyone else; everyone else can only remove themselves (leave).
export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params
  const access = await requireOrgRole(id, "viewer")
  if (access.error) return access.error

  const body = await request.json().catch(() => null)
  const userId = typeof body?.userId === "string" ? body.userId : ""
  if (!userId) return NextResponse.json({ error: "userId is required" }, { status: 400 })
  if (access.membership.role !== "owner" && userId !== access.session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { count } = await prisma.organizationMember.deleteMany({
    where: { organizationId: id, userId, role: { not: "owner" } },
  })
  if (!count) return NextResponse.json({ error: "Member not found, or is the owner" }, { status: 404 })
  return NextResponse.json({ success: true })
}
