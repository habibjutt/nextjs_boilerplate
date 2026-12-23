import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { paymentChangeFor, recordPaymentChange } from "./charges";

const tag = `chg-${Date.now()}`;
const pi = `pi_${tag}`;
let userId = "";

const ev = (type: string, object: object) => ({ id: `evt_${tag}`, type, data: { object } }) as unknown as Stripe.Event;

after(async () => {
  await prisma.payment.deleteMany({ where: { userId } });
  await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  await prisma.$disconnect();
});

test("paymentChangeFor maps each event to a payment status", () => {
  assert.deepEqual(paymentChangeFor(ev("charge.refunded", { payment_intent: pi, refunded: true })), { paymentIntent: pi, status: "refunded" });
  assert.deepEqual(paymentChangeFor(ev("charge.refunded", { payment_intent: pi, refunded: false, amount_refunded: 500 })), { paymentIntent: pi, status: "partially_refunded" });
  assert.deepEqual(paymentChangeFor(ev("charge.dispute.created", { payment_intent: pi, status: "needs_response" })), { paymentIntent: pi, status: "disputed" });
  assert.deepEqual(paymentChangeFor(ev("charge.dispute.closed", { payment_intent: pi, status: "won" })), { paymentIntent: pi, status: "succeeded" });
  assert.deepEqual(paymentChangeFor(ev("charge.dispute.closed", { payment_intent: { id: pi }, status: "lost" })), { paymentIntent: pi, status: "dispute_lost" });
});

test("paymentChangeFor ignores a charge with no payment intent and other events", () => {
  assert.equal(paymentChangeFor(ev("charge.refunded", { payment_intent: null, refunded: true })), null);
  assert.equal(paymentChangeFor(ev("invoice.payment_succeeded", { id: "in_1" })), null);
});

test("recordPaymentChange updates the stored payment, and ignores one we never stored", async () => {
  userId = (await prisma.user.create({ data: { name: "C", email: `${tag}@example.com` } })).id;
  await prisma.payment.create({ data: { userId, stripePaymentId: pi, amount: 1000, currency: "usd", status: "succeeded" } });

  const row = await recordPaymentChange(ev("charge.refunded", { payment_intent: pi, refunded: true }));
  assert.equal(row?.userId, userId);
  assert.equal((await prisma.payment.findUnique({ where: { stripePaymentId: pi } }))?.status, "refunded");

  assert.equal(await recordPaymentChange(ev("charge.refunded", { payment_intent: `pi_unknown_${tag}`, refunded: true })), null);
});
