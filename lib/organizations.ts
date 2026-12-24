import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import { prisma } from "./prisma";
import { hasOrgRole, type OrgRole } from "./organization-roles";

export const INVITATION_DAYS = 7;

/** For the API routes: the session and membership, or the error response to return. */
export async function requireOrgRole(organizationId: string, min: OrgRole) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const membership = await prisma.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId, userId: session.user.id } },
  });
  if (!membership || !hasOrgRole(membership.role, min)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { session, membership };
}

/** An invitation that can still be accepted, or null. */
export async function getOpenInvitation(token: string) {
  return prisma.organizationInvitation.findFirst({
    where: { token, acceptedAt: null, expiresAt: { gt: new Date() } },
    include: { organization: { select: { name: true, owner: { select: { name: true } } } } },
  });
}

/** Invitations waiting for this address, for people who already have an account and missed the email. */
export async function listMyInvitations(user: { email: string; emailVerified: boolean }) {
  if (!user.emailVerified) return []; // not proven to be their address: they need the link from the email
  return prisma.organizationInvitation.findMany({
    where: { email: user.email.toLowerCase(), acceptedAt: null, expiresAt: { gt: new Date() } },
    select: { token: true, role: true, organization: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function declineInvitation(token: string, email: string) {
  await prisma.organizationInvitation.deleteMany({ where: { token, email: email.toLowerCase(), acceptedAt: null } });
}

/** Only the invited address can accept, so a forwarded link is useless to anyone else. False = not valid (any more). */
export async function acceptInvitation(token: string, user: { id: string; email: string }): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const open = { token, email: user.email.toLowerCase(), acceptedAt: null, expiresAt: { gt: new Date() } };
    const invitation = await tx.organizationInvitation.findFirst({ where: open });
    if (!invitation) return false;
    // Claim it with the same conditions: two clicks, or an owner who cancels right now, cannot both win
    const { count } = await tx.organizationInvitation.updateMany({ where: { id: invitation.id, ...open }, data: { acceptedAt: new Date() } });
    if (count !== 1) return false;
    await tx.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: invitation.organizationId, userId: user.id } },
      create: { organizationId: invitation.organizationId, userId: user.id, role: invitation.role },
      update: {}, // already a member: keep the current role
    });
    return true;
  });
}
