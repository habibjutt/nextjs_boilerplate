"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { changePlan, PlanChangeError } from "@/lib/payments/stripe/change-plan";

export const changePlanAction = async (planPriceId: string): Promise<{ success: true; message: string } | { error: string }> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return { error: "Authentication required" };
  if (!planPriceId || typeof planPriceId !== "string") return { error: "Invalid plan" };
  try {
    const { message } = await changePlan(session.user.id, planPriceId);
    revalidatePath("/billing");
    return { success: true, message };
  } catch (e) {
    if (e instanceof PlanChangeError) return { error: e.message };
    console.error("[changePlan]", e);
    return { error: "Unable to change plan. Please try again." };
  }
};
