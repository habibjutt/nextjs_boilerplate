import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { stripe, stripeConfig, isStripeEnabled } from "@/lib/payments/stripe/config";
import { prisma } from "@/lib/prisma";
import Stripe from "stripe";
import { getClientIdentifier } from "@/lib/security/rate-limiter";
import { auditLogger, AuditEventType } from "@/lib/security/audit-logger";
import { createEventGuard } from "@/lib/security/webhook-event-store";
import { EmailService } from "@/lib/email-service";

export async function POST(request: NextRequest) {
  const requestHeaders = await headers();
  const clientIp = getClientIdentifier(requestHeaders);
  
  // Disabled or misconfigured: refuse rather than verify against a missing secret.
  // (No rate limiting here: signature verification is the control, and Stripe bursts from few IPs.)
  const webhookSecret = stripeConfig.webhookSecret;
  if (!isStripeEnabled || !webhookSecret) {
    return NextResponse.json({ error: "Stripe webhooks are not configured" }, { status: 503 });
  }

  const body = await request.text();
  const signature = requestHeaders.get("stripe-signature");

  if (!signature) {
    auditLogger.logSecurity(
      AuditEventType.WEBHOOK_SIGNATURE_INVALID,
      "Missing webhook signature",
      { ipAddress: clientIp }
    );
    
    return NextResponse.json(
      { error: "Signature required" },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      webhookSecret
    );
    
    auditLogger.logWebhook(
      AuditEventType.WEBHOOK_SIGNATURE_VALID,
      "success",
      "Webhook signature verified",
      {
        ipAddress: clientIp,
        webhookEventId: event.id,
        stripeEventType: event.type,
      }
    );
  } catch (error) {
    auditLogger.logWebhook(
      AuditEventType.WEBHOOK_SIGNATURE_INVALID,
      "failure",
      "Webhook signature verification failed",
      {
        ipAddress: clientIp,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    
    return NextResponse.json(
      { error: "Invalid signature" },
      { status: 400 }
    );
  }

  // Check for replay attacks and duplicate processing
  const eventGuard = createEventGuard(event.id, event.type, event.created);
  if (!eventGuard.shouldProcess) {
    auditLogger.logWebhook(
      AuditEventType.WEBHOOK_PROCESSING_ERROR,
      "warning",
      `Event skipped: ${eventGuard.reason}`,
      {
        webhookEventId: event.id,
        stripeEventType: event.type,
        metadata: { reason: eventGuard.reason },
      }
    );
    
    return NextResponse.json({ received: true, processed: false, reason: eventGuard.reason });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session);
        break;

      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case "invoice.payment_succeeded":
        await handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;

      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      default:
        auditLogger.logWebhook(
          AuditEventType.WEBHOOK_PROCESSING_ERROR,
          "warning",
          `Unhandled event type: ${event.type}`,
          {
            webhookEventId: event.id,
            stripeEventType: event.type,
          }
        );
    }

    eventGuard.markProcessed();

    return NextResponse.json(
      { received: true },
      {
        headers: {
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
        },
      }
    );
  } catch (error) {
    auditLogger.logWebhook(
      AuditEventType.WEBHOOK_PROCESSING_ERROR,
      "failure",
      "Error processing webhook",
      {
        webhookEventId: event.id,
        stripeEventType: event.type,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    
    return NextResponse.json(
      { error: "Processing failed" },
      { status: 500 }
    );
  }
}

async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  const subscriptionId = session.subscription as string;
  const customerId = session.customer as string;
  const userId = session.metadata?.userId;
  const planId = session.metadata?.planId;

  auditLogger.logPayment(
    AuditEventType.CHECKOUT_SESSION_COMPLETED,
    "success",
    "Processing checkout session completed",
    {
      userId,
      resourceId: session.id,
      metadata: { subscriptionId, customerId, planId },
    }
  );

  if (!userId || !planId) {
    auditLogger.logPayment(
      AuditEventType.CHECKOUT_SESSION_FAILED,
      "failure",
      "Missing metadata in checkout session",
      {
        resourceId: session.id,
        metadata: { hasUserId: !!userId, hasPlanId: !!planId },
      }
    );
    return;
  }

  if (!subscriptionId) {
    auditLogger.logPayment(
      AuditEventType.CHECKOUT_SESSION_FAILED,
      "failure",
      "No subscription ID in checkout session",
      {
        userId,
        resourceId: session.id,
      }
    );
    return;
  }

  try {
    // --- Server-side payment validation (defense-in-depth) ---

    // 1. Look up the plan to get expected amounts
    const plan = await prisma.plan.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      auditLogger.logPayment(
        AuditEventType.PAYMENT_VALIDATION_FAILED,
        "failure",
        "Plan not found for checkout session",
        {
          userId,
          resourceId: session.id,
          metadata: { planId },
        }
      );
      throw new Error(`Plan not found: ${planId}`);
    }

    // 2. Validate payment amount matches expected plan price
    if (session.amount_total !== plan.amount) {
      auditLogger.logPayment(
        AuditEventType.PAYMENT_VALIDATION_FAILED,
        "failure",
        "Amount mismatch in checkout session",
        {
          userId,
          resourceId: session.id,
          metadata: {
            expected: plan.amount,
            received: session.amount_total,
            sessionId: session.id,
          },
        }
      );
      throw new Error(
        `Amount mismatch: expected ${plan.amount}, got ${session.amount_total}`
      );
    }

    // 3. Validate currency matches expected plan currency
    if (session.currency !== plan.currency) {
      auditLogger.logPayment(
        AuditEventType.PAYMENT_VALIDATION_FAILED,
        "failure",
        "Currency mismatch in checkout session",
        {
          userId,
          resourceId: session.id,
          metadata: {
            expected: plan.currency,
            received: session.currency,
          },
        }
      );
      throw new Error(
        `Currency mismatch: expected ${plan.currency}, got ${session.currency}`
      );
    }

    // 4. Fetch user early — needed for customer validation and email notification
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { stripeCustomerId: true, email: true, name: true },
    });

    // 5. Validate the Stripe customer ID belongs to this user
    if (user?.stripeCustomerId && session.customer !== user.stripeCustomerId) {
      auditLogger.logPayment(
        AuditEventType.PAYMENT_VALIDATION_FAILED,
        "failure",
        "Customer ID mismatch in checkout session",
        {
          userId,
          resourceId: session.id,
          metadata: {
            expected: user.stripeCustomerId,
            received: session.customer,
          },
        }
      );
      throw new Error(
        `Customer mismatch: expected ${user.stripeCustomerId}, got ${session.customer}`
      );
    }

    // 6. Retrieve subscription and validate interval
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);

    const subscriptionInterval =
      subscription.items.data[0]?.price?.recurring?.interval;
    if (!subscriptionInterval || subscriptionInterval !== plan.interval) {
      auditLogger.logPayment(
        AuditEventType.PAYMENT_VALIDATION_FAILED,
        "failure",
        "Subscription interval mismatch in checkout session",
        {
          userId,
          resourceId: session.id,
          metadata: {
            expected: plan.interval,
            received: subscriptionInterval ?? null,
          },
        }
      );
      throw new Error(
        `Interval mismatch: expected ${plan.interval}, got ${subscriptionInterval}`
      );
    }

    // --- All validations passed — proceed with database writes ---

    const dbSubscription = await prisma.subscription.upsert({
      where: { stripeSubscriptionId: subscriptionId },
      update: {
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
      create: {
        userId,
        planId,
        stripeSubscriptionId: subscriptionId,
        stripeCustomerId: customerId,
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    });

    auditLogger.logPayment(
      AuditEventType.SUBSCRIPTION_CREATED,
      "success",
      "Subscription created successfully",
      {
        userId,
        resourceId: dbSubscription.id,
        metadata: {
          stripeSubscriptionId: subscriptionId,
          planId,
          status: subscription.status,
        },
      }
    );

    // Send subscription confirmation email (reuse user fetched above)
    try {
      if (user) {
        const emailService = new EmailService();
        await emailService.sendEmail({
          recipients: [user.email],
          type: 'subscription_created',
          data: {
            recipientEmail: user.email,
            recipientName: user.name || user.email.split('@')[0],
            planName: planId,
            currentPeriodEnd: new Date(subscription.current_period_end * 1000).toLocaleDateString(),
          },
        });
      }
    } catch (emailError) {
      console.error('Failed to send subscription confirmation email:', emailError);
    }

    if (session.payment_intent) {
      // upsert: the invoice.payment_succeeded event and the success page write the same payment
      await prisma.payment.upsert({
        where: { stripePaymentId: session.payment_intent as string },
        update: {},
        create: {
          userId,
          stripePaymentId: session.payment_intent as string,
          // Non-null: amount_total and currency were validated equal to plan values above
          amount: session.amount_total!,
          currency: session.currency!,
          status: "succeeded",
          description: `Subscription payment for plan ${planId}`,
        },
      });

      auditLogger.logPayment(
        AuditEventType.PAYMENT_SUCCEEDED,
        "success",
        "Payment record created",
        {
          userId,
          resourceId: session.payment_intent as string,
          metadata: {
            amount: session.amount_total,
            currency: session.currency,
          },
        }
      );
    }
  } catch (error) {
    auditLogger.logPayment(
      AuditEventType.CHECKOUT_SESSION_FAILED,
      "failure",
      "Error in handleCheckoutSessionCompleted",
      {
        userId,
        resourceId: session.id,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    throw error;
  }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  try {
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    });

    auditLogger.logPayment(
      AuditEventType.SUBSCRIPTION_UPDATED,
      "success",
      "Subscription updated",
      {
        resourceId: subscription.id,
        metadata: {
          status: subscription.status,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
        },
      }
    );
  } catch (error) {
    auditLogger.logPayment(
      AuditEventType.SUBSCRIPTION_UPDATED,
      "failure",
      "Failed to update subscription",
      {
        resourceId: subscription.id,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    throw error;
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  try {
    // Fetch before update so we can notify the user
    const dbSubscription = await prisma.subscription.findFirst({
      where: { stripeSubscriptionId: subscription.id },
    });

    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: "canceled",
      },
    });

    auditLogger.logPayment(
      AuditEventType.SUBSCRIPTION_DELETED,
      "success",
      "Subscription deleted",
      {
        resourceId: subscription.id,
      }
    );

    // Send cancellation email
    if (dbSubscription) {
      try {
        const user = await prisma.user.findUnique({
          where: { id: dbSubscription.userId },
          select: { email: true, name: true },
        });
        if (user) {
          const emailService = new EmailService();
          await emailService.sendEmail({
            recipients: [user.email],
            type: 'subscription_cancelled',
            data: {
              recipientEmail: user.email,
              recipientName: user.name || user.email.split('@')[0],
            },
          });
        }
      } catch (emailError) {
        console.error('Failed to send subscription cancellation email:', emailError);
      }
    }
  } catch (error) {
    auditLogger.logPayment(
      AuditEventType.SUBSCRIPTION_DELETED,
      "failure",
      "Failed to delete subscription",
      {
        resourceId: subscription.id,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    throw error;
  }
}

async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { stripeSubscriptionId: invoice.subscription as string },
    });

    if (!subscription) {
      auditLogger.logPayment(
        AuditEventType.PAYMENT_SUCCEEDED,
        "warning",
        "Subscription not found for invoice payment",
        {
          resourceId: invoice.id,
          metadata: { subscriptionId: invoice.subscription },
        }
      );
      return;
    }

    // $0 invoices (trials, 100% coupons) have no payment_intent: nothing to record
    if (!invoice.payment_intent) return;

    await prisma.payment.upsert({
      where: { stripePaymentId: invoice.payment_intent as string },
      update: {},
      create: {
        userId: subscription.userId,
        stripePaymentId: invoice.payment_intent as string,
        amount: invoice.amount_paid,
        currency: invoice.currency,
        status: "succeeded",
        description: `Invoice payment for subscription ${subscription.id}`,
      },
    });

    auditLogger.logPayment(
      AuditEventType.PAYMENT_SUCCEEDED,
      "success",
      "Invoice payment recorded",
      {
        userId: subscription.userId,
        resourceId: invoice.payment_intent as string,
        metadata: {
          amount: invoice.amount_paid,
          currency: invoice.currency,
          invoiceId: invoice.id,
        },
      }
    );

    // Send payment receipt email
    try {
      const user = await prisma.user.findUnique({
        where: { id: subscription.userId },
        select: { email: true, name: true },
      });
      if (user) {
        const emailService = new EmailService();
        await emailService.sendEmail({
          recipients: [user.email],
          type: 'payment_receipt',
          data: {
            recipientEmail: user.email,
            recipientName: user.name || user.email.split('@')[0],
            invoiceId: invoice.payment_intent as string,
            amount: invoice.amount_paid / 100,
            currency: invoice.currency.toUpperCase(),
            paymentDate: new Date().toLocaleDateString(),
            description: `Invoice payment for subscription ${subscription.id}`,
          },
        });
      }
    } catch (emailError) {
      console.error('Failed to send payment receipt email:', emailError);
    }
  } catch (error) {
    auditLogger.logPayment(
      AuditEventType.PAYMENT_FAILED,
      "failure",
      "Failed to record invoice payment",
      {
        resourceId: invoice.id,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    throw error;
  }
}

async function handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { stripeSubscriptionId: invoice.subscription as string },
    });

    if (!subscription) {
      auditLogger.logPayment(
        AuditEventType.PAYMENT_FAILED,
        "warning",
        "Subscription not found for failed invoice",
        {
          resourceId: invoice.id,
          metadata: { subscriptionId: invoice.subscription },
        }
      );
      return;
    }

    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: "past_due" },
    });

    // Dunning: tell the customer so they can fix their card (Stripe retries on its own schedule)
    const [owner, plan] = await Promise.all([
      prisma.user.findUnique({ where: { id: subscription.userId }, select: { email: true, name: true } }),
      prisma.plan.findUnique({ where: { id: subscription.planId }, select: { name: true } }),
    ]);
    if (owner) {
      await new EmailService()
        .sendEmail({
          type: "payment_failed",
          recipients: [owner.email],
          data: {
            recipientEmail: owner.email,
            recipientName: owner.name,
            planName: plan?.name,
            amount: invoice.amount_due,
            currency: invoice.currency,
            nextAttempt: invoice.next_payment_attempt
              ? new Date(invoice.next_payment_attempt * 1000).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
              : undefined,
          },
        })
        .catch((e) => console.error("[Stripe] Failed to send payment-failed email:", e));
    }

    auditLogger.logPayment(
      AuditEventType.PAYMENT_FAILED,
      "failure",
      "Invoice payment failed",
      {
        userId: subscription.userId,
        resourceId: invoice.id,
        metadata: {
          amount: invoice.amount_due,
          currency: invoice.currency,
          subscriptionId: subscription.id,
        },
      }
    );
  } catch (error) {
    auditLogger.logPayment(
      AuditEventType.PAYMENT_FAILED,
      "failure",
      "Failed to process failed invoice",
      {
        resourceId: invoice.id,
        error: error instanceof Error ? error : new Error(String(error)),
      }
    );
    throw error;
  }
}
