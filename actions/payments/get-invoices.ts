"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { stripe, isStripeEnabled } from "@/lib/payments/stripe/config";
import { prisma } from "@/lib/prisma";

export interface InvoiceSummary {
  id: string;
  number: string | null;
  created: number; // unix seconds
  amountPaid: number; // cents
  currency: string;
  status: string | null;
  hostedUrl: string | null;
  pdfUrl: string | null;
}

/** The signed-in user's latest Stripe invoices (receipts + PDF links hosted by Stripe). */
export async function getInvoices(): Promise<{ invoices: InvoiceSummary[]; error?: string }> {
  if (!isStripeEnabled) return { invoices: [] };

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { invoices: [], error: "Authentication required" };

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { stripeCustomerId: true },
  });
  if (!user?.stripeCustomerId) return { invoices: [] };

  try {
    const list = await stripe.invoices.list({ customer: user.stripeCustomerId, limit: 24 });
    return {
      invoices: list.data
        .filter((i) => i.status !== "draft")
        .map((i) => ({
          id: i.id,
          number: i.number,
          created: i.created,
          amountPaid: i.amount_paid || i.amount_due,
          currency: i.currency,
          status: i.status,
          hostedUrl: i.hosted_invoice_url ?? null,
          pdfUrl: i.invoice_pdf ?? null,
        })),
    };
  } catch (error) {
    console.error("[Billing] Failed to list invoices:", error);
    return { invoices: [], error: "Could not load invoices" };
  }
}
