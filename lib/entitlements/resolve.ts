import { parseEntitlements, parseOverrides, type Entitlements } from "./catalog";

/**
 * What a user is on right now:
 *  - trialing: the plan, with its trial values layered on top
 *  - active / past_due: the plan (past_due keeps access while Stripe retries the card)
 *  - free: no live subscription (never subscribed, canceled, unpaid, expired)
 */
export type PlanState = "trialing" | "active" | "past_due" | "free";

export function planStateFromStatus(status: string | null | undefined): PlanState {
  if (status === "trialing" || status === "active" || status === "past_due") return status;
  return "free";
}

export function resolveEntitlements(input: {
  state: PlanState;
  plan: { entitlements: unknown; trialEntitlements: unknown } | null;
  free: { entitlements: unknown };
}): Entitlements {
  const { state, plan, free } = input;
  if (state === "free" || !plan) return parseEntitlements(free.entitlements);
  const base = parseEntitlements(plan.entitlements);
  if (state === "trialing") return { ...base, ...parseOverrides(plan.trialEntitlements) } as Entitlements;
  return base;
}
