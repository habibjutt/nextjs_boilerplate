import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";

// What happens to a stored Payment after the money has moved: a refund or a dispute (chargeback).
// The subscription itself is left alone. Stripe keeps billing it, and the owner decides in the Stripe dashboard.

export type PaymentChange = { paymentIntent: string; status: string };

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : (v?.id ?? null));

/** The payment status an event asks for, or null when the event is not about a payment. */
export function paymentChangeFor(event: Stripe.Event): PaymentChange | null {
  const o = event.data.object as { payment_intent?: string | { id: string } | null; refunded?: boolean; status?: string };
  const paymentIntent = idOf(o.payment_intent);
  if (!paymentIntent) return null;
  switch (event.type) {
    case "charge.refunded":
      return { paymentIntent, status: o.refunded ? "refunded" : "partially_refunded" };
    case "charge.dispute.created":
      return { paymentIntent, status: "disputed" };
    case "charge.dispute.closed":
      // won, or an early inquiry that closed without a chargeback: the payment stands
      return { paymentIntent, status: o.status === "lost" ? "dispute_lost" : "succeeded" };
    default:
      return null;
  }
}

/** Applies the event to the stored payment. Returns the payment, or null when we never stored it. */
export async function recordPaymentChange(event: Stripe.Event) {
  const change = paymentChangeFor(event);
  if (!change) return null;
  const payment = await prisma.payment.findUnique({ where: { stripePaymentId: change.paymentIntent } });
  if (!payment) return null;
  return prisma.payment.update({ where: { id: payment.id }, data: { status: change.status } });
}
