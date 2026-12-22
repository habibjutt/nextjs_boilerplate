import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Durable webhook dedupe. The Stripe event id is the primary key, so two deliveries of the same event
 * (or two server instances) cannot both claim it. processedAt stays null until the handler succeeds,
 * so Stripe's retry of a failed event is processed again. Handlers are idempotent upserts.
 *
 * ponytail: rows are never deleted. Prune old ones (e.g. older than 30 days) if the table ever matters.
 */
export async function claimEvent(id: string, type: string): Promise<boolean> {
  try {
    await prisma.stripeEvent.create({ data: { id, type } });
    return true;
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    const row = await prisma.stripeEvent.findUnique({ where: { id } });
    if (row?.processedAt) return false;
    await prisma.stripeEvent.update({ where: { id }, data: { error: null } });
    return true;
  }
}

export const completeEvent = (id: string) =>
  prisma.stripeEvent.update({ where: { id }, data: { processedAt: new Date(), error: null } });

export const failEvent = (id: string, message: string) =>
  prisma.stripeEvent.update({ where: { id }, data: { error: message.slice(0, 500) } }).catch(() => {});
