/**
 * Pure, safe to import in client components.
 *
 * Different plans: the plan's sortOrder decides (higher = bigger = upgrade). Plans with the same sortOrder: the price decides.
 * Same plan: monthly to yearly is an upgrade, yearly to monthly a downgrade.
 * Any change of interval invoices now, because Stripe starts a new billing cycle; the unused part of the
 * old price is credited against that invoice. Only a same-interval downgrade waits for the next invoice.
 */
export interface PriceRef {
  sortOrder: number;
  interval: string;
  amount: number;
}

export function classifyChange(current: PriceRef, target: PriceRef): { direction: "upgrade" | "downgrade"; invoiceNow: boolean } {
  const intervalChanges = current.interval !== target.interval;
  const direction: "upgrade" | "downgrade" =
    target.sortOrder !== current.sortOrder
      ? target.sortOrder > current.sortOrder ? "upgrade" : "downgrade"
      : intervalChanges
        ? target.interval === "year" ? "upgrade" : "downgrade"
        : target.amount > current.amount ? "upgrade" : "downgrade";
  return { direction, invoiceNow: direction === "upgrade" || intervalChanges };
}
