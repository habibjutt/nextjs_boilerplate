import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEntitlements, parseOverrides } from "./catalog";
import { planStateFromStatus, resolveEntitlements } from "./resolve";

// Catalog examples: csv_export (boolean), projects (limit)
const plan = {
  entitlements: { csv_export: true, projects: 50 },
  trialEntitlements: { projects: 5 },
};
const free = { entitlements: { csv_export: false, projects: 1 } };

test("trial overrides only set keys", () => {
  const out = resolveEntitlements({ state: "trialing", plan, free });
  assert.deepEqual(out, { csv_export: true, projects: 5 });
});

test("trial without trial values uses plan values", () => {
  const out = resolveEntitlements({
    state: "trialing",
    plan: { entitlements: plan.entitlements, trialEntitlements: null },
    free,
  });
  assert.deepEqual(out, { csv_export: true, projects: 50 });
});

test("active and past_due keep plan values", () => {
  for (const state of ["active", "past_due"] as const) {
    assert.deepEqual(resolveEntitlements({ state, plan, free }), { csv_export: true, projects: 50 });
  }
});

test("canceled / no subscription falls back to free", () => {
  assert.deepEqual(resolveEntitlements({ state: "free", plan: null, free }), { csv_export: false, projects: 1 });
  assert.deepEqual(resolveEntitlements({ state: "free", plan, free }), { csv_export: false, projects: 1 });
});

test("unknown keys are dropped", () => {
  assert.deepEqual(parseEntitlements({ csv_export: true, projects: 3, hacked: true }), { csv_export: true, projects: 3 });
  assert.deepEqual(parseOverrides({ hacked: 1 }), {});
});

test("null limit means unlimited", () => {
  assert.deepEqual(parseEntitlements({ csv_export: false, projects: null }), { csv_export: false, projects: null });
});

test("missing key defaults off / 0, bad types are ignored", () => {
  assert.deepEqual(parseEntitlements({}), { csv_export: false, projects: 0 });
  assert.deepEqual(parseEntitlements(null), { csv_export: false, projects: 0 });
  assert.deepEqual(parseEntitlements({ csv_export: "yes", projects: -4 }), { csv_export: false, projects: 0 });
  assert.deepEqual(parseOverrides({ csv_export: "yes", projects: "x" }), {});
});

test("planStateFromStatus", () => {
  assert.equal(planStateFromStatus("trialing"), "trialing");
  assert.equal(planStateFromStatus("active"), "active");
  assert.equal(planStateFromStatus("past_due"), "past_due");
  for (const s of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused", null, undefined]) {
    assert.equal(planStateFromStatus(s as string | null | undefined), "free");
  }
});
