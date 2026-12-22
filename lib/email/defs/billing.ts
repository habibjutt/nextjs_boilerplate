import { getSubscriptionEmailTemplate } from "@/lib/email-templates/subscription-template";
import { getPaymentReceiptTemplate, receiptId } from "@/lib/email-templates/payment-receipt-template";
import { getPaymentFailedTemplate, formatMoney } from "@/lib/email-templates/payment-failed-template";
import type { PaymentFailedEmailData, PaymentReceiptEmailData, SubscriptionEmailData } from "@/lib/email-templates/types";
import type { EmailDef, PartDef, VarDef } from "../types";
import { commonVars, commonVarDefs } from "./common";

const GROUP = "Billing" as const;
const nameOf = (d: { recipientName?: string }) => d.recipientName || "there";
const jane = { recipientEmail: "jane@example.com", recipientName: "Jane" };
const NAME = commonVarDefs("Jane", ", or 'there' if we don't know it");
const v = (key: string, description: string, sample: string): VarDef => ({ key, description, sample });

const subject = (d: string): PartDef => ({ key: "subject", label: "Subject", kind: "line", default: d });
const heading = (d: string): PartDef => ({ key: "heading", label: "Heading", kind: "line", default: d });
const button = (d: string): PartDef => ({ key: "button", label: "Button", kind: "line", default: d });
const footer = (label: string, d: string): PartDef => ({ key: "footer", label, kind: "text", optional: true, default: d });
const TEAM_LINE = "Questions? Contact {{supportEmail}}.\n**{{appName}} Team**";

/** Values for the six subscription emails. Missing data gets a readable fallback, never an empty gap. */
const subVars = (d: SubscriptionEmailData) => ({
  ...commonVars(nameOf(d)),
  planName: d.planName || "your plan",
  trialLength: d.trialDays ? `${d.trialDays} day free trial` : "free trial",
  trialEnd: d.trialEnd ?? "",
  priceText: d.priceText ?? "",
  currentPeriodEnd: d.currentPeriodEnd ?? "",
  endDate: d.endDate || "the end of your billing period",
  previousPlanNote: d.previousPlanName ? ` (was ${d.previousPlanName})` : "",
});

const PLAN = v("planName", "The plan name, or 'your plan' if unknown", "Pro");
const html = (event: Parameters<typeof getSubscriptionEmailTemplate>[1]) =>
  (t: Record<string, string>, d: SubscriptionEmailData) => getSubscriptionEmailTemplate(d, event, t);

const trialStarted: EmailDef<SubscriptionEmailData> = {
  key: "trial_started",
  name: "Trial started",
  group: GROUP,
  trigger: "A subscription starts with a free trial",
  recipient: "The user",
  required: false,
  variables: [...NAME, PLAN, v("trialLength", "For example '14 day free trial', or 'free trial'", "14 day free trial"), v("trialEnd", "The day the trial ends", "January 5, 2027")],
  parts: [
    subject("Your free trial has started"),
    heading("Your free trial has started"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nWelcome! Your {{trialLength}} of **{{planName}}** is now active." },
    button("Manage subscription"),
    footer("Text below", TEAM_LINE),
  ],
  vars: subVars,
  html: html("trial_started"),
  sample: { ...jane, planName: "Pro", trialDays: 14, trialEnd: "January 5, 2027", priceText: "$19.00 / month" },
};

const trialEnding: EmailDef<SubscriptionEmailData> = {
  key: "trial_ending",
  name: "Trial ending soon",
  group: GROUP,
  trigger: "3 days before a free trial ends",
  recipient: "The user",
  required: false,
  variables: [...NAME, PLAN, v("trialEnd", "The day the trial ends, or 'soon' if unknown", "January 5, 2027")],
  parts: [
    subject("Your free trial ends soon"),
    heading("Your trial ends soon"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nYour free trial of **{{planName}}** ends on **{{trialEnd}}**." },
    button("Manage subscription"),
    footer("Text below", TEAM_LINE),
  ],
  vars: (d) => ({ ...subVars(d), trialEnd: d.trialEnd ?? "soon" }),
  html: html("trial_ending"),
  sample: { ...jane, planName: "Pro", trialEnd: "January 5, 2027", priceText: "$19.00 / month" },
};

const subscriptionCreated: EmailDef<SubscriptionEmailData> = {
  key: "subscription_created",
  name: "Subscription confirmed",
  group: GROUP,
  trigger: "A subscription becomes active (new, or a trial turned paid)",
  recipient: "The user",
  required: false,
  variables: [...NAME, PLAN],
  parts: [
    subject("Subscription Confirmed"),
    heading("🎉 Subscription Confirmed!"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nThank you for subscribing! Your subscription is now active and you have full access to all features." },
    { key: "boxTitle", label: "Green box title", kind: "line", default: "✓ Subscription Active" },
    button("View Subscription"),
    footer("Text below", "Thank you for choosing {{appName}}!\n**{{appName}} Team**"),
  ],
  vars: subVars,
  html: html("created"),
  sample: { ...jane, planName: "Pro", currentPeriodEnd: "January 22, 2027" },
};

const cancellationScheduled: EmailDef<SubscriptionEmailData> = {
  key: "cancellation_scheduled",
  name: "Cancellation scheduled",
  group: GROUP,
  trigger: "The user cancels and keeps access until the period ends",
  recipient: "The user",
  required: false,
  variables: [...NAME, PLAN, v("endDate", "The day access ends", "January 22, 2027")],
  parts: [
    subject("Your subscription will end"),
    heading("Your subscription will end"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nWe have received your cancellation of **{{planName}}**. You keep full access until **{{endDate}}** and you will not be charged again." },
    { key: "notice", label: "Yellow box", kind: "box", default: "Changed your mind? You can resume your subscription any time before it ends." },
    button("Resume subscription"),
    footer("Text below", TEAM_LINE),
  ],
  vars: subVars,
  html: html("cancellation_scheduled"),
  sample: { ...jane, planName: "Pro", endDate: "January 22, 2027" },
};

const subscriptionCancelled: EmailDef<SubscriptionEmailData> = {
  key: "subscription_cancelled",
  name: "Subscription ended",
  group: GROUP,
  trigger: "A subscription has ended",
  recipient: "The user",
  required: false,
  variables: [...NAME, PLAN],
  parts: [
    subject("Subscription Cancelled"),
    heading("Subscription Cancelled"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nYour subscription has been cancelled. You will continue to have access until the end of your current billing period." },
    { key: "boxTitle", label: "Yellow box title", kind: "line", default: "Subscription Ended" },
    { key: "boxText", label: "Yellow box text", kind: "box", default: "We're sorry to see you go. If you change your mind, you can resubscribe at any time." },
    button("Resubscribe"),
    footer("Text below", "If you have any questions, please contact our support team.\n**{{appName}} Team**"),
  ],
  vars: subVars,
  html: html("cancelled"),
  sample: { ...jane, planName: "Pro" },
};

const planChanged: EmailDef<SubscriptionEmailData> = {
  key: "plan_changed",
  name: "Plan changed",
  group: GROUP,
  trigger: "The user moves to another plan or billing interval",
  recipient: "The user",
  required: false,
  variables: [
    ...NAME,
    v("planName", "The new plan name, or 'a new plan' if unknown", "Max"),
    v("previousPlanNote", "' (was Pro)' when the old plan is known, otherwise empty", " (was Pro)"),
  ],
  parts: [
    subject("Your plan has changed"),
    heading("Your plan has changed"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nYour subscription is now on **{{planName}}**{{previousPlanNote}}." },
    button("View subscription"),
    footer("Text below", TEAM_LINE),
  ],
  vars: (d) => ({ ...subVars(d), planName: d.planName || "a new plan" }),
  html: html("plan_changed"),
  sample: { ...jane, planName: "Max", previousPlanName: "Pro", priceText: "$49.00 / month", currentPeriodEnd: "January 22, 2027" },
};

const paymentReceipt: EmailDef<PaymentReceiptEmailData> = {
  key: "payment_receipt",
  name: "Payment receipt",
  group: GROUP,
  trigger: "An invoice with an amount is paid (first charge, renewals, upgrades)",
  recipient: "The user",
  required: false,
  variables: [
    ...NAME,
    v("amount", "The amount paid with its currency", "19.00 USD"),
    v("transactionId", "The invoice number", "INV-0001"),
    v("paymentDate", "The payment date", "December 22, 2026"),
  ],
  parts: [
    subject("Payment Receipt"),
    heading("💳 Payment Receipt"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nThank you for your payment. This email confirms that we have received your payment successfully." },
    { key: "successTitle", label: "Green box title", kind: "line", default: "✓ Payment Successful" },
    { key: "successText", label: "Green box text", kind: "box", default: "Your transaction has been processed successfully." },
    { key: "notice", label: "Yellow box", kind: "box", default: "**📄 Keep this receipt:** Save this email for your records. You may need it for refunds, warranty claims, or accounting purposes." },
    button("View All Transactions"),
    footer("Text below", "If you have any questions about this payment, please contact us at {{supportEmail}} and include your transaction ID.\n\nThank you for choosing {{appName}}!\n**{{appName}} Team**"),
  ],
  vars: (d) => ({
    ...commonVars(nameOf(d)),
    amount: `${d.amount.toFixed(2)} ${d.currency ?? "EUR"}`,
    transactionId: receiptId(d),
    paymentDate: d.paymentDate,
  }),
  html: (t, d) => getPaymentReceiptTemplate(d, t),
  sample: { ...jane, transactionId: "INV-0001", amount: 19, currency: "USD", paymentDate: "December 22, 2026", description: "Pro (monthly)" },
};

const paymentFailed: EmailDef<PaymentFailedEmailData> = {
  key: "payment_failed",
  name: "Payment failed",
  group: GROUP,
  trigger: "A payment attempt failed",
  recipient: "The user",
  required: false,
  variables: [
    ...NAME,
    v("amount", "The amount that failed", "$19.00"),
    v("forPlan", "' for the Pro plan' when the plan is known, otherwise empty", " for the Pro plan"),
  ],
  parts: [
    subject("Action needed: your {{appName}} payment failed"),
    heading("We couldn't process your payment"),
    { key: "body", label: "Text above the box", kind: "text", default: "Hello {{name}},\n\nYour latest payment of **{{amount}}**{{forPlan}} didn't go through." },
    { key: "notice", label: "Yellow box (after the retry date)", kind: "box", default: "To avoid losing access, please update your payment method." },
    button("Update payment method"),
    footer("Text below", "Need help? Contact {{supportEmail}}.\n**{{appName}} Team**"),
  ],
  vars: (d) => ({
    ...commonVars(nameOf(d)),
    amount: formatMoney(d.amount, d.currency),
    forPlan: d.planName ? ` for the ${d.planName} plan` : "",
  }),
  html: (t, d) => getPaymentFailedTemplate(d, t),
  sample: { ...jane, planName: "Pro", amount: 1900, currency: "usd", nextAttempt: "December 25, 2026" },
};

export const billingEmails: EmailDef[] = [
  trialStarted, trialEnding, subscriptionCreated, cancellationScheduled, subscriptionCancelled, planChanged, paymentReceipt, paymentFailed,
];
