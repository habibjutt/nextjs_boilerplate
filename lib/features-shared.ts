// No server imports here: the pure part of the feature flags, safe to test and to use anywhere.
// Server side reading (database, cache, env) lives in lib/features.ts.

export const FEATURE_KEYS = ["blog", "organizations", "apiKeys", "newsletter"] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];
export type FeatureMap = Record<FeatureKey, boolean>;

export const FEATURE_INFO: Record<FeatureKey, { label: string; description: string }> = {
  blog: { label: "Blog", description: "Public blog pages and the blog admin pages" },
  organizations: { label: "Organizations", description: "Teams with members and invitations" },
  apiKeys: { label: "API keys", description: "API keys for users and the public /api/v1 routes" },
  newsletter: { label: "Newsletter signup", description: "Email signup form in the footer" },
};

// Admin flags live in the Setting table under this key
export const featureSettingKey = (key: FeatureKey) => `feature.${key}`;

type Row = { key: string; value: string };

/**
 * A feature is on when the server environment allows it AND the admin flag is on.
 * No row means on. Only the exact value "false" turns it off. Unknown rows are ignored.
 */
export function resolveFeatures(rows: Row[], envAllows: FeatureMap): FeatureMap {
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as FeatureMap;
  for (const key of FEATURE_KEYS) {
    out[key] = envAllows[key] && byKey.get(featureSettingKey(key)) !== "false";
  }
  return out;
}

/** Reads the admin flags and resolves them. If the read fails (for example no database), the env values are used. */
export async function loadFeatures(readRows: () => Promise<Row[]>, envAllows: FeatureMap): Promise<FeatureMap> {
  try {
    return resolveFeatures(await readRows(), envAllows);
  } catch (error) {
    console.error("Error reading feature flags, using the env values:", error);
    return { ...envAllows };
  }
}
