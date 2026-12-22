/**
 * The feature catalog: what a plan can unlock. Code declares the features (the code must check them
 * anyway); the admin decides, per plan, which are on and how big each limit is.
 *
 * To gate a new feature: add a line here, then check it with can()/limitFor() from "@/lib/entitlements".
 * The two entries below are EXAMPLES. Replace them with your product's real features.
 */
export type FeatureKind = "boolean" | "limit";

export interface FeatureDef {
  key: string;
  label: string;
  kind: FeatureKind;
}

export const FEATURES: readonly FeatureDef[] = [
  { key: "csv_export", label: "CSV export (example)", kind: "boolean" },
  { key: "projects", label: "Projects (example)", kind: "limit" },
];

/** boolean features: on/off. limit features: a number, or null for unlimited. */
export type EntitlementValue = boolean | number | null;
export type Entitlements = Record<string, EntitlementValue>;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** A valid value for this feature, or undefined when `value` is missing or of the wrong type. */
function validValue(def: FeatureDef, value: unknown): EntitlementValue | undefined {
  if (def.kind === "boolean") return typeof value === "boolean" ? value : undefined;
  if (value === null) return null;
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) return Math.floor(value);
  return undefined;
}

/** Full set: every catalog feature gets a value. Unknown keys are dropped, missing or bad ones default to off / 0. */
export function parseEntitlements(raw: unknown): Entitlements {
  const src = isRecord(raw) ? raw : {};
  const out: Entitlements = {};
  for (const def of FEATURES) {
    const v = validValue(def, src[def.key]);
    // not `??`: null is a real value (unlimited) and must survive
    out[def.key] = v !== undefined ? v : def.kind === "boolean" ? false : 0;
  }
  return out;
}

/** Partial set (trial values): only keys that are present and valid; everything else stays "same as the plan". */
export function parseOverrides(raw: unknown): Partial<Entitlements> {
  const src = isRecord(raw) ? raw : {};
  const out: Partial<Entitlements> = {};
  for (const def of FEATURES) {
    if (!(def.key in src)) continue;
    const v = validValue(def, src[def.key]);
    if (v !== undefined) out[def.key] = v;
  }
  return out;
}
