// Date range of a report download (the "created between" filter). No server imports.

export type RangeResult = { ok: true; gte: Date | undefined; lte: Date | undefined } | { ok: false; error: string };

const DAY_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

/** "YYYY-MM-DD" to a real date at the given UTC time, or null when it is not a real day. */
function day(value: string, time: string): Date | null {
  if (!DAY_FORMAT.test(value)) return null;
  const date = new Date(`${value}T${time}Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

/** from = start of that day, to = end of that day (UTC), so both days are included. Empty means no limit. */
export function parseRange(from: string | null | undefined, to: string | null | undefined): RangeResult {
  const gte = from ? day(from, "00:00:00.000") : undefined;
  const lte = to ? day(to, "23:59:59.999") : undefined;
  if (gte === null) return { ok: false, error: "The start date is not a valid date (use YYYY-MM-DD)." };
  if (lte === null) return { ok: false, error: "The end date is not a valid date (use YYYY-MM-DD)." };
  if (gte && lte && gte > lte) return { ok: false, error: "The start date is after the end date." };
  return { ok: true, gte, lte };
}

export function reportFilename(key: string, from?: string | null, to?: string | null, now = new Date()): string {
  if (from && to) return `${key}-${from}-to-${to}.csv`;
  if (from) return `${key}-from-${from}.csv`;
  if (to) return `${key}-until-${to}.csv`;
  return `${key}-${now.toISOString().slice(0, 10)}.csv`;
}
