import type { Plan, Subscription } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { type Entitlements } from "./catalog";
import { planStateFromStatus, resolveEntitlements, type PlanState } from "./resolve";

export { FEATURES, type FeatureDef, type Entitlements } from "./catalog";
export type { PlanState } from "./resolve";

const LIVE_STATUSES = ["trialing", "active", "past_due"];

export async function getFreePlan(): Promise<Plan> {
  const free = await prisma.plan.findFirst({ where: { isFree: true } });
  if (!free) throw new Error("Free plan is missing. Run `npx prisma migrate deploy`.");
  return free;
}

export interface EffectivePlan {
  plan: Plan;
  state: PlanState;
  subscription: Subscription | null;
  free: Plan;
}

/** The plan a user is on right now. If several live subscriptions exist (e.g. made from the Stripe dashboard), the newest wins. */
export async function getEffectivePlan(userId: string): Promise<EffectivePlan> {
  const [sub, free] = await Promise.all([
    prisma.subscription.findFirst({
      where: { userId, status: { in: LIVE_STATUSES } },
      orderBy: { createdAt: "desc" },
      include: { plan: true },
    }),
    getFreePlan(),
  ]);
  if (!sub) return { plan: free, state: "free", subscription: null, free };
  const { plan, ...subscription } = sub;
  return { plan, state: planStateFromStatus(sub.status), subscription, free };
}

export async function getEntitlements(userId: string): Promise<Entitlements> {
  const { plan, state, free } = await getEffectivePlan(userId);
  return resolveEntitlements({ state, plan: state === "free" ? null : plan, free });
}

/** Is the feature available? A limit feature counts as available when its limit is above 0 or unlimited. */
export async function can(userId: string, key: string): Promise<boolean> {
  const v = (await getEntitlements(userId))[key];
  return v === true || v === null || (typeof v === "number" && v > 0);
}

/** The limit for a limit feature: a number, or null for unlimited. Boolean or unknown features give 0. */
export async function limitFor(userId: string, key: string): Promise<number | null> {
  const v = (await getEntitlements(userId))[key];
  return typeof v === "number" || v === null ? v : 0;
}
