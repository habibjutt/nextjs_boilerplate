import { randomBytes } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { appConfig } from "@/lib/config"
import { EmailService } from "@/lib/email-service"
import { inviteSchema } from "@/lib/organization-roles"
import { INVITATION_DAYS, requireOrgRole } from "@/lib/organizations"
import { prisma } from "@/lib/prisma"
import { rateLimit } from "@/lib/security/rate-limiter"

type Params = { params: Promise<{ id: string }> }

// Inviting the same address again sends a new link and replaces the old one.
export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params
  const access = await requireOrgRole(id, "owner")
  if (access.error) return access.error
  const { user } = access.session

  const parsed = inviteSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  const { email, role } = parsed.data

  const member = await prisma.organizationMember.findFirst({
    where: { organizationId: id, user: { email: { equals: email, mode: "insensitive" } } },
    select: { id: true },
  })
  if (member) return NextResponse.json({ error: "This person is already a member" }, { status: 409 })

  // Invitations go to any address, so limit how many one user can send
  const limit = await rateLimit(`org-invite:${user.id}`, { limit: 20, windowSeconds: 3600 })
  if (!limit.success) return NextResponse.json({ error: "Too many invitations. Try again later." }, { status: 429 })

  const invitation = await prisma.organizationInvitation.create({
    data: {
      organizationId: id,
      email,
      role,
      token: randomBytes(32).toString("hex"),
      expiresAt: new Date(Date.now() + INVITATION_DAYS * 24 * 60 * 60 * 1000),
    },
    include: { organization: { select: { name: true } } },
  })

  try {
    await new EmailService().sendEmail({
      type: "organization_invitation",
      recipients: [email],
      data: {
        recipientEmail: email,
        inviterName: user.name,
        organizationName: invitation.organization.name,
        role,
        inviteUrl: `${appConfig.url}/organizations/invite/${invitation.token}`,
        expiryDays: INVITATION_DAYS,
      },
    })
  } catch (error) {
    console.error("[Organizations] Failed to send invitation:", error)
    await prisma.organizationInvitation.deleteMany({ where: { id: invitation.id } })
    return NextResponse.json({ error: "Could not send the invitation email. Please try again." }, { status: 502 })
  }

  await prisma.organizationInvitation.deleteMany({
    where: { organizationId: id, email, acceptedAt: null, id: { not: invitation.id } },
  })
  return NextResponse.json({ success: true }, { status: 201 })
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params
  const access = await requireOrgRole(id, "owner")
  if (access.error) return access.error

  const body = await request.json().catch(() => null)
  const invitationId = typeof body?.invitationId === "string" ? body.invitationId : ""
  const { count } = await prisma.organizationInvitation.deleteMany({
    where: { id: invitationId, organizationId: id, acceptedAt: null },
  })
  if (!count) return NextResponse.json({ error: "Invitation not found" }, { status: 404 })
  return NextResponse.json({ success: true })
}
