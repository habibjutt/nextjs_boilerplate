import Link from "next/link";
import { IconPlus, IconPencil } from "@tabler/icons-react";
import { requirePermission } from "@/lib/auth-helpers";
import { getPlansForAdmin } from "@/lib/payments/stripe/plans";
import { isStripeEnabled } from "@/lib/payments/stripe/config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { ArchivePlanButton } from "@/components/archive-plan-button";

export const dynamic = "force-dynamic";

const usd = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export default async function PlansPage() {
  await requirePermission("plan", "read");
  const plans = await getPlansForAdmin();

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
        <div className="px-4 lg:px-6">
          <Breadcrumb className="mb-6">
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Plans</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold">Plans</h1>
              <p className="text-sm text-muted-foreground">Name, price and unlock features for each plan. Prices are in USD.</p>
            </div>
            <Button size="sm" asChild>
              <Link href="/plans/new"><IconPlus className="mr-2 h-4 w-4" />Create Plan</Link>
            </Button>
          </div>

          {!isStripeEnabled && (
            <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              Stripe is not configured. Add <code>STRIPE_SECRET_KEY</code> to set prices on paid plans.
            </div>
          )}

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead>Monthly</TableHead>
                  <TableHead>Yearly</TableHead>
                  <TableHead>Trial</TableHead>
                  <TableHead>Customers</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.map((plan) => {
                  const price = (i: string) => plan.prices.find((p) => p.interval === i && p.isActive);
                  return (
                    <TableRow key={plan.id}>
                      <TableCell>
                        <div className="font-medium">{plan.name} {plan.isPopular && <Badge variant="secondary" className="ml-1">Popular</Badge>}</div>
                        <div className="text-xs text-muted-foreground">{plan.slug}</div>
                      </TableCell>
                      <TableCell>{plan.isFree ? "Free" : price("month") ? usd(price("month")!.amount) : "-"}</TableCell>
                      <TableCell>{plan.isFree ? "Free" : price("year") ? usd(price("year")!.amount) : "-"}</TableCell>
                      <TableCell>{plan.trialDays ? `${plan.trialDays} days` : "-"}</TableCell>
                      <TableCell>{plan.subscribers}</TableCell>
                      <TableCell>
                        {plan.isFree ? <Badge variant="outline">Free plan</Badge> : plan.isActive ? <Badge>Active</Badge> : <Badge variant="secondary">Archived</Badge>}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="secondary" size="sm" asChild>
                            <Link href={`/plans/${plan.id}`} aria-label={`Edit ${plan.name}`}><IconPencil className="h-4 w-4" /></Link>
                          </Button>
                          {!plan.isFree && plan.isActive && <ArchivePlanButton planId={plan.id} planName={plan.name} subscribers={plan.subscribers} />}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  );
}
