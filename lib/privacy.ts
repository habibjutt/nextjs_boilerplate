import { prisma } from "./prisma";
import { stripe, isStripeEnabled } from "./payments/stripe/config";
import { deleteByUrl } from "./storage";

// Account deletion + data export (GDPR/CCPA style). Used by better-auth hooks, the admin delete and /api/user/export.

/** Reasons the account cannot be deleted right now (empty = ok). Shown in the UI and enforced server-side. */
export async function getDeletionBlockers(userId: string): Promise<string[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      isAdmin: true,
      _count: { select: { blogs: true } },
      ownedOrganizations: { select: { name: true, _count: { select: { members: true } } } },
    },
  });
  if (!user) return [];

  const blockers: string[] = [];
  // Admin accounts own content and permissions: another administrator removes them from the admin panel
  if (user.isAdmin) {
    blockers.push("Administrator accounts must be removed by another administrator.");
  } else if (user._count.blogs > 0) {
    // Former editors: deleting the user row would delete their posts too. The admin delete moves the posts first
    blockers.push("You are the author of blog posts. Ask an administrator to remove your account.");
  }
  for (const org of user.ownedOrganizations) {
    // The owner is usually a member too; anyone beyond that would lose their organization
    if (org._count.members > 1) {
      blockers.push(`You own the organization "${org.name}" which has other members. Transfer or remove them first.`);
    }
  }
  return blockers;
}

/** Cancels subscriptions immediately and deletes the Stripe customer. Throws if Stripe refuses, so nothing is half-deleted. */
export async function closeBilling(userId: string): Promise<void> {
  if (!isStripeEnabled) return;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true, subscriptions: { select: { stripeSubscriptionId: true, status: true } } },
  });
  if (!user) return;

  for (const sub of user.subscriptions) {
    if (sub.status === "canceled") continue;
    try {
      await stripe.subscriptions.cancel(sub.stripeSubscriptionId);
    } catch (e) {
      // Already gone on Stripe's side is fine
      if ((e as { code?: string }).code !== "resource_missing") throw e;
    }
  }
  if (user.stripeCustomerId) {
    try {
      // Invoices stay available to the merchant in the Stripe dashboard for tax records
      await stripe.customers.del(user.stripeCustomerId);
    } catch (e) {
      if ((e as { code?: string }).code !== "resource_missing") console.error("[Privacy] Could not delete Stripe customer:", e);
    }
  }
}

// Identifiers of the better-auth emailOTP plugin: "<type>-otp-<email>"
const OTP_TYPES = ["email-verification", "sign-in", "forget-password", "change-email"];

/** Removes personal data that is keyed by email rather than by a user relation. */
export async function eraseEmailKeyedData(email: string): Promise<void> {
  const e = email.toLowerCase();
  // Exact matches only: "ann@x.com" is also a part of "joann@x.com". In the log JSON the address is a quoted value,
  // and LIKE wildcards are escaped ("_" is common in addresses).
  const quoted = JSON.stringify(e).replace(/[\\%_]/g, "\\$&");
  await prisma.$transaction([
    prisma.contactSubmission.deleteMany({ where: { email: { equals: e, mode: "insensitive" } } }),
    prisma.organizationInvitation.deleteMany({ where: { email: { equals: e, mode: "insensitive" } } }),
    prisma.verification.deleteMany({ where: { identifier: { in: OTP_TYPES.map((type) => `${type}-otp-${e}`) } } }),
    // Audit entries embed the address in their JSON metadata
    prisma.log.deleteMany({ where: { metadata: { contains: quoted, mode: "insensitive" } } }),
  ]);
}

/** What is left of a user after the row is gone. Never throws: the user is already deleted. */
export async function erasePersonalData(user: { id: string; email: string; image?: string | null }): Promise<void> {
  // The profile accepts any image address, so only a file this user uploaded may go
  if (user.image?.includes(`/avatars/${user.id}/`)) await deleteByUrl(user.image);
  await eraseEmailKeyedData(user.email).catch((e) => console.error("[Privacy] Failed to erase email-keyed data:", e));
}

/** Everything we hold about a user, without secrets (no password hash, tokens, 2FA secrets, API key hashes). */
export async function buildUserExport(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true, name: true, email: true, emailVerified: true, phone: true, image: true,
      createdAt: true, updatedAt: true, twoFactorEnabled: true, marketingEmails: true,
      accounts: { select: { providerId: true, accountId: true, scope: true, createdAt: true } },
      sessions: { select: { ipAddress: true, userAgent: true, createdAt: true, expiresAt: true } },
      subscriptions: {
        select: {
          status: true, currentPeriodStart: true, currentPeriodEnd: true, cancelAtPeriodEnd: true, createdAt: true,
          plan: { select: { name: true } },
          planPrice: { select: { amount: true, currency: true, interval: true } },
        },
      },
      apiKeys: { select: { name: true, keyPrefix: true, createdAt: true, lastUsedAt: true, expiresAt: true, revokedAt: true } },
      ownedOrganizations: { select: { name: true, slug: true, description: true, createdAt: true } },
      organizationMemberships: { select: { role: true, joinedAt: true, organization: { select: { name: true, slug: true } } } },
      blogs: { select: { title: true, slug: true, excerpt: true, metaTitle: true, metaDescription: true, content: true, tags: true, published: true, publishedAt: true, createdAt: true } },
      emailChangeRequests: { select: { newEmail: true, createdAt: true, expiresAt: true } },
    },
  });
  if (!user) return null;

  const [payments, contactSubmissions] = await Promise.all([
    prisma.payment.findMany({
      where: { userId },
      select: { amount: true, currency: true, status: true, description: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.contactSubmission.findMany({
      where: { email: { equals: user.email, mode: "insensitive" } },
      select: { fullName: true, email: true, phoneNumber: true, message: true, createdAt: true },
    }),
  ]);

  return { exportedAt: new Date().toISOString(), format: "v1", user, payments, contactSubmissions };
}
