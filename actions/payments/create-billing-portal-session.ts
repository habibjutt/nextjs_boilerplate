"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { stripe, isStripeEnabled, BILLING_DISABLED } from "@/lib/payments/stripe/config";
import { appConfig } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";
import { getClientIdentifier } from "@/lib/security/rate-limiter";

export const createBillingPortalSession = async () => {
  if (!isStripeEnabled) return { error: BILLING_DISABLED };
  const requestHeaders = await headers();
  const clientIp = getClientIdentifier(requestHeaders);
  
  try {
    const session = await auth.api.getSession({
      headers: requestHeaders,
    });

    if (!session?.user) {
      auditLogger.logSecurity(
        AuditEventType.UNAUTHORIZED_ACCESS_ATTEMPT,
        "Unauthorized billing portal access attempt",
        {
          ipAddress: clientIp,
        }
      );
      return { error: "Authentication required" };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { stripeCustomerId: true },
    });

    if (!user?.stripeCustomerId) {
      auditLogger.logPayment(
        AuditEventType.BILLING_PORTAL_ACCESSED,
        "failure",
        "No billing information found",
        {
          userId: session.user.id,
          email: session.user.email,
          ipAddress: clientIp,
        }
      );
      return { error: "No billing information available" };
    }

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      // optional: the portal configuration made by `npm run setup:stripe-portal` (card + invoices only)
      ...(process.env.STRIPE_PORTAL_CONFIGURATION_ID ? { configuration: process.env.STRIPE_PORTAL_CONFIGURATION_ID } : {}),
      return_url: `${appConfig.url}/billing`,
    });

    auditLogger.logPayment(
      AuditEventType.BILLING_PORTAL_ACCESSED,
      "success",
      "Billing portal session created",
      {
        userId: session.user.id,
        email: session.user.email,
        ipAddress: clientIp,
        resourceId: portalSession.id,
        metadata: {
          customerId: user.stripeCustomerId,
        },
      }
    );

    return { url: portalSession.url };
  } catch (error) {
    auditLogger.logPayment(
      AuditEventType.BILLING_PORTAL_ACCESSED,
      "failure",
      "Failed to create billing portal session",
      {
        ipAddress: clientIp,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    
    return { error: "Unable to access billing portal" };
  }
};
