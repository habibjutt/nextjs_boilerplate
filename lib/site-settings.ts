import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { SETTING_KEYS, type SiteSettings } from "@/lib/site-settings-shared";

export const SETTINGS_TAG = "site-settings";

const empty = () => Object.fromEntries(SETTING_KEYS.map((k) => [k, ""])) as SiteSettings;

const readSettings = unstable_cache(
  async () => {
    const rows = await db.setting.findMany({ where: { key: { in: [...SETTING_KEYS] } } });
    const out = empty();
    for (const r of rows) out[r.key as keyof SiteSettings] = r.value || "";
    return out;
  },
  ["site-settings"],
  { tags: [SETTINGS_TAG] },
);

// Cached until updateSettings() calls updateTag(SETTINGS_TAG).
// A DB error (e.g. no database during `next build`) is not cached: callers get empty values and fall back to appConfig.
export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    return await readSettings();
  } catch (error) {
    console.error("Error reading site settings:", error);
    return empty();
  }
}

export * from "@/lib/site-settings-shared";
