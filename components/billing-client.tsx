"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
import { CreditCard, CheckCircle, XCircle, Calendar, ArrowRight, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cancelSubscription, resumeSubscription, createBillingPortalSession, changePlanAction } from "@/actions/payments";
import type { PublicPlan } from "@/actions/payments/get-plans";
import { classifyChange } from "@/lib/payments/classify-change";

interface BillingSubscription {
  id: string;
  status: string;
  currentPeriodEnd: Date;
  trialEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  plan: { id: string; name: string; description: string | null; sortOrder: number; marketingFeatures: string[] };
  planPrice: { id: string; amount: number; interval: string };
}

interface BillingClientProps {
  subscription: BillingSubscription | null;
  plans: PublicPlan[];
}

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (d: Date | string) => format(new Date(d), "MMMM dd, yyyy");
const per = (interval: string) => (interval === "year" ? "year" : "month");

export default function BillingClient({ subscription, plans }: BillingClientProps) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [change, setChange] = useState<{ priceId: string; label: string; detail: string } | null>(null);

  const run = (fn: () => Promise<{ error?: string; success?: boolean; message?: string; url?: string | null }>, okMessage?: string) =>
    start(async () => {
      try {
        const result = await fn();
        if (result.error) return void toast.error(result.error);
        if (result.url) return void window.location.assign(result.url);
        toast.success(result.message ?? okMessage ?? "Done");
        router.refresh();
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });

  if (!subscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><XCircle className="h-5 w-5 text-muted-foreground" />No Active Subscription</CardTitle>
          <CardDescription>You don&apos;t have an active subscription yet. Choose a plan to get started.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild><Link href="/pricing">View Available Plans<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </CardContent>
      </Card>
    );
  }

  const { plan, planPrice } = subscription;
  const trialing = subscription.status === "trialing";
  const pastDue = subscription.status === "past_due";
  const endDate = trialing && subscription.trialEnd ? subscription.trialEnd : subscription.currentPeriodEnd;

  const askChange = (target: PublicPlan, price: PublicPlan["prices"][number]) => {
    const { direction, invoiceNow } = classifyChange(
      { sortOrder: plan.sortOrder, interval: planPrice.interval, amount: planPrice.amount },
      { sortOrder: target.sortOrder, interval: price.interval, amount: price.amount },
    );
    const detail = trialing
      ? "You are in your trial, so nothing is charged now. Billing starts at the new price when your trial ends."
      : direction === "upgrade"
        ? "You will be charged the prorated difference now, and your plan changes right away. If your card is declined, nothing changes."
        : invoiceNow
          ? "Your billing cycle restarts today and the unused part of your current plan is applied to the first invoice."
          : "Your plan changes now and the unused part of your current plan is credited to your next invoice.";
    setChange({ priceId: price.id, label: `${target.name} (${price.interval === "year" ? "yearly" : "monthly"}, ${usd(price.amount)})`, detail });
  };

  return (
    <div className="space-y-6">
      {pastDue && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive bg-destructive/10 p-4" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" />
          <div className="flex-1 text-sm">
            <p className="font-medium text-destructive">Your last payment failed</p>
            <p className="text-destructive/80">Update your payment method so we can retry. You keep access while we retry.</p>
          </div>
          <Button size="sm" onClick={() => run(createBillingPortalSession)} disabled={pending}>Update payment method</Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-600" />{plan.name} Plan</CardTitle>
              <CardDescription className="mt-1">{plan.description}</CardDescription>
            </div>
            <Badge variant={subscription.status === "active" ? "default" : "secondary"} className="capitalize">
              {trialing ? "Free trial" : pastDue ? "Past due" : subscription.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold">{usd(planPrice.amount)}</span>
            <span className="text-muted-foreground">/ {per(planPrice.interval)}</span>
          </div>

          {subscription.cancelAtPeriodEnd ? (
            <div className="rounded-lg border border-destructive bg-destructive/10 p-4">
              <p className="text-sm font-medium text-destructive">Subscription scheduled for cancellation</p>
              <p className="mt-1 text-sm text-destructive/80">
                It will end on {day(endDate)}. You keep access until then{trialing ? " and you will not be charged" : ""}.
              </p>
            </div>
          ) : trialing ? (
            <div className="rounded-lg border bg-muted/50 p-4">
              <p className="text-sm font-medium">Free trial ends</p>
              <p className="text-lg font-semibold">{day(endDate)}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Your card will be charged {usd(planPrice.amount)} then, unless you cancel before.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border bg-muted/50 p-4">
              <p className="flex items-center gap-2 text-sm font-medium"><Calendar className="h-4 w-4 text-muted-foreground" />Next billing date</p>
              <p className="text-lg font-semibold">{day(subscription.currentPeriodEnd)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{usd(planPrice.amount)} will be charged to your payment method</p>
            </div>
          )}

          {plan.marketingFeatures.length > 0 && (
            <ul className="grid gap-2 sm:grid-cols-2">
              {plan.marketingFeatures.map((f, i) => (
                <li key={i} className="flex items-center gap-2 text-sm"><div className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /><span>{f}</span></li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {plans.length > 0 && !pastDue && (
        <Card id="change-plan">
          <CardHeader>
            <CardTitle>Change plan</CardTitle>
            <CardDescription>Upgrade, downgrade or switch between monthly and yearly.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {plans.map((p) => (
              <div key={p.id} className="rounded-lg border p-4">
                <p className="font-medium">{p.name}</p>
                {p.description && <p className="text-sm text-muted-foreground">{p.description}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {p.prices.map((price) => {
                    const isCurrent = price.id === planPrice.id;
                    return (
                      <Button
                        key={price.id}
                        size="sm"
                        variant={isCurrent ? "secondary" : "outline"}
                        disabled={isCurrent || pending}
                        onClick={() => askChange(p, price)}
                        aria-label={`${isCurrent ? "Current: " : "Switch to "}${p.name} ${price.interval === "year" ? "yearly" : "monthly"}`}
                      >
                        {isCurrent ? "Current plan" : `${price.interval === "year" ? "Yearly" : "Monthly"} ${usd(price.amount)}`}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" />Manage Subscription</CardTitle>
          <CardDescription>Update your payment method, see invoices, or cancel.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button variant="outline" onClick={() => run(createBillingPortalSession)} disabled={pending} className="w-full">
            Payment method &amp; invoices
          </Button>
          <div className="border-t pt-4">
            {subscription.cancelAtPeriodEnd ? (
              <Button onClick={() => run(() => resumeSubscription(subscription.id), "Subscription resumed")} disabled={pending} className="w-full">
                Resume Subscription
              </Button>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="destructive" className="w-full">Cancel Subscription</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel your subscription?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {trialing
                        ? `Your trial ends on ${day(endDate)}. If you cancel, you keep access until then and you will not be charged.`
                        : `Your subscription ends on ${day(endDate)}. You keep access until then and you will not be charged again.`}
                      {" "}You can resume any time before it ends.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep Subscription</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => run(() => cancelSubscription(subscription.id), "Subscription will end on " + day(endDate))}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Yes, Cancel Subscription
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={!!change} onOpenChange={(o) => !o && setChange(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch to {change?.label}?</AlertDialogTitle>
            <AlertDialogDescription>{change?.detail}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const id = change!.priceId; setChange(null); run(() => changePlanAction(id)); }}>
              Confirm change
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
