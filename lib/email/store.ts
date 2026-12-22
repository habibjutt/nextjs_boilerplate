import { prisma } from "@/lib/prisma";

export type TemplateRow = { enabled: boolean; overrides: Record<string, string> };

const isTextMap = (v: unknown): v is Record<string, string> =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "string");

/** One primary key read. No row, or a failing read, means on with the default texts: a login code must never be lost. */
export async function getRow(key: string, db: Pick<typeof prisma, "emailTemplate"> = prisma): Promise<TemplateRow> {
  try {
    const row = await db.emailTemplate.findUnique({ where: { key } });
    if (!row) return { enabled: true, overrides: {} };
    return { enabled: row.enabled, overrides: isTextMap(row.overrides) ? row.overrides : {} };
  } catch (error) {
    console.error(`[email] could not read the template row for "${key}", using the defaults:`, error);
    return { enabled: true, overrides: {} };
  }
}

/** Upsert. `overrides` replaces the whole map; a field left out keeps its stored value. */
export async function saveRow(key: string, patch: { enabled?: boolean; overrides?: Record<string, string> }, userId: string): Promise<void> {
  await prisma.emailTemplate.upsert({
    where: { key },
    create: { key, enabled: patch.enabled ?? true, overrides: patch.overrides ?? {}, updatedById: userId },
    update: { ...(patch.enabled !== undefined && { enabled: patch.enabled }), ...(patch.overrides && { overrides: patch.overrides }), updatedById: userId },
  });
}

/** Back to the default texts. The on/off choice stays. */
export async function resetOverrides(key: string, userId: string): Promise<void> {
  await prisma.emailTemplate.updateMany({ where: { key }, data: { overrides: {}, updatedById: userId } });
}

/** Every stored row at once, for the admin list. */
export async function listRows(): Promise<Map<string, TemplateRow>> {
  const rows = await prisma.emailTemplate.findMany();
  return new Map(rows.map((r) => [r.key, { enabled: r.enabled, overrides: isTextMap(r.overrides) ? r.overrides : {} }]));
}
