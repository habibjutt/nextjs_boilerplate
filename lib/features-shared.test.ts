import { test } from "node:test";
import assert from "node:assert/strict";
import { FEATURE_KEYS, loadFeatures, resolveFeatures, type FeatureMap } from "./features-shared";

const allTrue = Object.fromEntries(FEATURE_KEYS.map((k) => [k, true])) as FeatureMap;

test("env off wins over an admin flag that is on", () => {
  const result = resolveFeatures([{ key: "feature.blog", value: "true" }], { ...allTrue, blog: false });
  assert.equal(result.blog, false);
});

test("no row means on when env allows", () => {
  const result = resolveFeatures([], allTrue);
  for (const key of FEATURE_KEYS) assert.equal(result[key], true, key);
});

test("admin false turns a feature off", () => {
  const result = resolveFeatures([{ key: "feature.newsletter", value: "false" }], allTrue);
  assert.equal(result.newsletter, false);
  assert.equal(result.blog, true);
  assert.equal(result.organizations, true);
  assert.equal(result.apiKeys, true);
});

test("only the exact string false turns a feature off", () => {
  for (const value of ["yes", "", "TRUE", "False", "0"]) {
    const result = resolveFeatures([{ key: "feature.blog", value }], allTrue);
    assert.equal(result.blog, true, JSON.stringify(value));
  }
});

test("ignores unknown keys and non feature keys", () => {
  const result = resolveFeatures(
    [
      { key: "siteTitle", value: "false" },
      { key: "feature.nope", value: "false" },
    ],
    allTrue,
  );
  assert.deepEqual(result, allTrue);
  assert.deepEqual(Object.keys(result).sort(), [...FEATURE_KEYS].sort());
});

test("loadFeatures falls back to env when the read throws", async () => {
  const env = { ...allTrue, apiKeys: false };
  const originalError = console.error;
  console.error = () => {};
  try {
    const result = await loadFeatures(async () => {
      throw new Error("db down");
    }, env);
    assert.deepEqual(result, env);
  } finally {
    console.error = originalError;
  }
});
