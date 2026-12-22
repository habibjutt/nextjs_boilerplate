import { CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { verifyCheckoutSession } from "@/actions/payments";
import { redirect } from "next/navigation";

export default async function PaymentSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const params = await searchParams;
  const sessionId = params.session_id;

  // Redirect if no session_id - user shouldn't be here without completing payment
  if (!sessionId) {
    redirect("/billing");
  }

  // Fallback in case the webhook hasn't created the subscription yet.
  // Errors are ignored on purpose: the webhook (or the billing page) is the source of truth.
  const verified = await verifyCheckoutSession(sessionId);
  const trialing = "trialing" in verified && verified.trialing;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <CheckCircle className="h-10 w-10 text-green-600" />
          </div>
          <CardTitle className="text-2xl">{trialing ? "Your free trial has started!" : "Payment Successful!"}</CardTitle>
          <CardDescription>
            {trialing
              ? "Your card is saved and will not be charged until the trial ends."
              : "Thank you for your purchase. Your subscription is now active."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">
            You will receive a confirmation email shortly with your subscription details.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild className="flex-1">
              <Link href="/billing">View Subscription</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href="/profile">Go to Profile</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
