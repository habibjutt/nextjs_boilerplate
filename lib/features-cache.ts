import type { FeatureMap } from "./features-shared";

// Kept on globalThis: Next.js gives proxy.ts, each route handler and the server actions their own copy
// of this module, so plain module state would not be cleared when the admin saves a flag.
// (lib/prisma.ts shares its client the same way.)
type Entry = { at: number; value: FeatureMap } | null;
const g = globalThis as typeof globalThis & { __featuresCache?: { entry: Entry } };
const state = () => (g.__featuresCache ??= { entry: null });

export function getCachedFeatures(ttlMs: number, now = Date.now()): FeatureMap | null {
  const { entry } = state();
  return entry && now - entry.at < ttlMs ? entry.value : null;
}

export function setCachedFeatures(value: FeatureMap, now = Date.now()): void {
  state().entry = { at: now, value };
}

export function clearFeaturesCache(): void {
  state().entry = null;
}
