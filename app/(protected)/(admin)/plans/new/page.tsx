import { requirePermission } from "@/lib/auth-helpers";
import { PlanForm } from "@/components/plan-form";

export default async function NewPlanPage() {
  await requirePermission("plan", "create");
  return <PlanForm />;
}
