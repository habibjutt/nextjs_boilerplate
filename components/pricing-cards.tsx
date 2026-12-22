"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { createCheckoutSession } from "@/actions/payments/create-checkout-session";
import type { PublicPlan } from "@/actions/payments/get-plans";
import { toast } from "sonner";

interface PricingCardsProps {
  plans: PublicPlan[];
  isLoggedIn: boolean;
  trialEligible: boolean;
  currentPlanId: string | null;
}

const money = (cents: number) => (cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });

export const PricingCards = ({ plans, isLoggedIn, trialEligible, currentPlanId }: PricingCardsProps) => {
  const router = useRouter();
  const [interval, setInterval] = useState<"month" | "year">("month");
  const [isPending, startTransition] = useTransition();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const hasYearly = plans.some((p) => p.prices.some((x) => x.interval === "year"));
  const shown = plans.filter((p) => p.prices.some((x) => x.interval === interval));

  // Biggest yearly saving across plans that have both prices (real numbers, not a hard coded badge)
  const saving = Math.max(
    0,
    ...plans.map((p) => {
      const m = p.prices.find((x) => x.interval === "month");
      const y = p.prices.find((x) => x.interval === "year");
      return m && y ? Math.round((1 - y.amount / (m.amount * 12)) * 100) : 0;
    }),
  );

  const buy = (priceId: string) => {
    if (!isLoggedIn) {
      toast.error("Please log in to subscribe");
      router.push("/login");
      return;
    }
    setLoadingId(priceId);
    startTransition(async () => {
      const result = await createCheckoutSession(priceId);
      if (result.error) {
        toast.error(result.error);
        setLoadingId(null);
        return;
      }
      if (result.url) window.location.assign(result.url);
    });
  };

  const pill = (value: "month" | "year", label: string, badge?: string) => (
    <button
      type="button"
      onClick={() => setInterval(value)}
      aria-pressed={interval === value}
      className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-all ${
        interval === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
      {badge && <Badge variant="secondary" className="border-0 bg-foreground px-1.5 py-0 text-[10px] text-background">{badge}</Badge>}
    </button>
  );

  return (
    <div className="space-y-10">
      {hasYearly && (
        <div className="flex items-center justify-center">
          <div className="inline-flex items-center rounded-full border bg-muted/50 p-1">
            {pill("month", "Monthly")}
            {pill("year", "Yearly", saving > 0 ? `Save ${saving}%` : undefined)}
          </div>
        </div>
      )}

      <div
        className={cn(
          "mx-auto grid gap-8",
          shown.length === 1 && "max-w-sm",
          shown.length === 2 && "max-w-3xl md:grid-cols-2",
          shown.length >= 3 && "md:grid-cols-3",
        )}
      >
        {shown.map((plan) => {
          const price = plan.prices.find((x) => x.interval === interval)!;
          const isCurrent = currentPlanId === plan.id;
          const hasSubscription = currentPlanId !== null;
          const trial = trialEligible && plan.trialDays > 0 ? plan.trialDays : 0;
          return (
            <Card
              key={plan.id}
              className={`relative flex flex-col transition-all duration-300 ${plan.isPopular ? "scale-[1.02] border-2 border-foreground shadow-md" : "hover:shadow-sm"}`}
            >
              {plan.isPopular && (
                <div className="absolute -top-4 left-0 right-0 flex justify-center">
                  <Badge className="border-0 bg-foreground px-4 py-1 text-background shadow-sm">Most Popular</Badge>
                </div>
              )}
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-6">
                <div className="text-center">
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-4xl font-bold">${money(price.amount)}</span>
                    <span className="text-muted-foreground">/{interval === "month" ? "mo" : "yr"}</span>
                  </div>
                  {trial > 0 && <p className="mt-2 text-sm text-muted-foreground">{trial} day free trial</p>}
                </div>
                <ul className="space-y-3">
                  {plan.marketingFeatures.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="h-5 w-5 shrink-0 text-primary" />
                      <span className="text-sm text-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                {hasSubscription ? (
                  <Button className="w-full" size="lg" variant="outline" disabled={isCurrent} asChild={!isCurrent}>
                    {isCurrent ? <span>Current plan</span> : <Link href="/billing">Change plan</Link>}
                  </Button>
                ) : (
                  <Button
                    className="w-full"
                    size="lg"
                    variant={plan.isPopular ? "default" : "outline"}
                    onClick={() => buy(price.id)}
                    disabled={isPending && loadingId === price.id}
                  >
                    {isPending && loadingId === price.id ? "Loading..." : trial > 0 ? `Start ${trial} day free trial` : "Subscribe"}
                  </Button>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
