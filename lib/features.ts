import { db } from "@/lib/db";
import { appConfig } from "@/lib/config";
import {
  loadFeatures,
  type FeatureKey,
  type FeatureMap,
} from "@/lib/features-shared";

export * from "@/lib/features-shared";

/** What the server environment allows. The admin can only switch off what is allowed here. */
export function featureEnv(): FeatureMap {
  return {
    blog: appConfig.features.blog,
    organizations: appConfig.features.organizations,
    apiKeys: appConfig.features.apiKeys,
    newsletter: true,
  };
}

// In memory, so no request needs its own query. Other instances catch up within this time.
const TTL_MS = 30_000;
let cache: { at: number; value: FeatureMap } | null = null;

export function clearFeaturesCache(): void {
  cache = null;
}

export async function getFeatures(): Promise<FeatureMap> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  const value = await loadFeatures(
    () => db.setting.findMany({ where: { key: { startsWith: "feature." } }, select: { key: true, value: true } }),
    featureEnv(),
  );
  cache = { at: Date.now(), value };
  return value;
}

export async function isFeatureOn(key: FeatureKey): Promise<boolean> {
  return (await getFeatures())[key];
}
