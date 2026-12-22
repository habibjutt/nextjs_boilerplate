"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LIVE_STATUSES } from "@/lib/payments/stripe/plans";

export interface PublicPlanPrice {
  id: string;
  interval: "month" | "year";
  amount: number;
}

export interface PublicPlan {
  id: string;
  name: string;
  description: string | null;
  isPopular: boolean;
  sortOrder: number;
  trialDays: number;
  marketingFeatures: string[];
  prices: PublicPlanPrice[];
}

/**
 * Plans for the pricing page: active, paid, with at least one active price, smallest first.
 * `trialEligible` is true for visitors and for users who never had a trial.
 * `currentPlanId` is set when the signed in user already has a live subscription.
 */
export const getActivePlans = async () => {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id;

    const [rows, user, live] = await Promise.all([
      prisma.plan.findMany({
        where: { isActive: true, isFree: false, prices: { some: { isActive: true } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: { prices: { where: { isActive: true } } },
      }),
      userId ? prisma.user.findUnique({ where: { id: userId }, select: { trialUsedAt: true } }) : null,
      userId
        ? prisma.subscription.findFirst({ where: { userId, status: { in: LIVE_STATUSES } }, orderBy: { createdAt: "desc" }, select: { planId: true } })
        : null,
    ]);

    const plans: PublicPlan[] = rows.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      isPopular: p.isPopular,
      sortOrder: p.sortOrder,
      trialDays: p.trialDays,
      marketingFeatures: p.marketingFeatures,
      prices: p.prices.map((pr) => ({ id: pr.id, interval: pr.interval as "month" | "year", amount: pr.amount })),
    }));

    return { plans, trialEligible: !user?.trialUsedAt, currentPlanId: live?.planId ?? null };
  } catch (error) {
    console.error("Error fetching plans:", error);
    return { error: "Failed to fetch plans", plans: [] as PublicPlan[], trialEligible: true, currentPlanId: null };
  }
};
