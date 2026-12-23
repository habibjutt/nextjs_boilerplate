import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import type { FeatureMap } from "./features-shared";

const requireModule = createRequire(__filename);
const path = requireModule.resolve("./features-cache.ts");

// Next.js gives proxy.ts, each route handler and the server actions their own copy of a module.
// Loading it twice (with the require cache cleared in between) is the same situation.
function loadCopy(): typeof import("./features-cache") {
  delete requireModule.cache[path];
  return requireModule(path);
}

const value: FeatureMap = { blog: false, organizations: true, apiKeys: true, newsletter: true };

test("a copy of the cache module sees what another copy stored", () => {
  const a = loadCopy();
  const b = loadCopy();
  a.clearFeaturesCache();
  a.setCachedFeatures(value, 1000);
  assert.deepEqual(b.getCachedFeatures(30_000, 2000), value);
});

test("clearing in one copy clears it in every copy", () => {
  const a = loadCopy();
  const b = loadCopy();
  a.setCachedFeatures(value, 1000);
  b.clearFeaturesCache();
  assert.equal(a.getCachedFeatures(30_000, 2000), null);
});

test("an entry older than the time to live is not returned", () => {
  const a = loadCopy();
  a.setCachedFeatures(value, 1000);
  assert.deepEqual(a.getCachedFeatures(30_000, 30_999), value);
  assert.equal(a.getCachedFeatures(30_000, 31_000), null);
});
