import { getActivePlans } from "@/actions/payments/get-plans";
import { PricingCards } from "./pricing-cards";
import { isStripeEnabled } from "@/lib/payments/stripe/config";

interface PricingSectionProps {
  isLoggedIn: boolean;
}

export const PricingSection = async ({ isLoggedIn }: PricingSectionProps) => {
  if (!isStripeEnabled) return null;

  const { plans, trialEligible, currentPlanId } = await getActivePlans();

  if (!plans || plans.length === 0) {
    return null;
  }

  return (
    <section id="pricing" className="w-full py-20 border-t">
      <div className="container mx-auto px-4">
        <div className="mx-auto max-w-3xl text-center mb-12 animate-fade-in-up">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Choose Your Plan
          </h2>
          <p className="mt-3 text-muted-foreground">
            Simple, transparent pricing. Change or cancel any time.
          </p>
        </div>

        <div className="mt-12">
          <PricingCards plans={plans} isLoggedIn={isLoggedIn} trialEligible={trialEligible} currentPlanId={currentPlanId} />
        </div>
      </div>
    </section>
  );
};
