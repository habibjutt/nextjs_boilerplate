import "dotenv/config";
import { test, after, mock } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import { getRow, saveRow, resetOverrides } from "./store";

// DB test: uses its own keys and removes them afterwards, real template rows are never touched.
const tag = `store-test-${Date.now()}`;
const keys = [`${tag}-a`, `${tag}-b`];

after(async () => {
  await prisma.emailTemplate.deleteMany({ where: { key: { in: keys } } });
  await prisma.$disconnect();
});

test("no row means on with no edits", async () => {
  assert.deepEqual(await getRow(keys[0]), { enabled: true, overrides: {} });
});

test("save then read returns the edits; a second save replaces the whole map and keeps the switch", async () => {
  await saveRow(keys[0], { overrides: { subject: "Hi", body: "A" } }, "admin-1");
  assert.deepEqual(await getRow(keys[0]), { enabled: true, overrides: { subject: "Hi", body: "A" } });
  await saveRow(keys[0], { enabled: false }, "admin-1");
  assert.deepEqual(await getRow(keys[0]), { enabled: false, overrides: { subject: "Hi", body: "A" } });
  await saveRow(keys[0], { overrides: { subject: "Only" } }, "admin-2");
  assert.deepEqual(await getRow(keys[0]), { enabled: false, overrides: { subject: "Only" } });
});

test("reset clears the edits and keeps the switch; resetting a missing row is harmless", async () => {
  await saveRow(keys[1], { enabled: false, overrides: { subject: "X" } }, "admin-1");
  await resetOverrides(keys[1], "admin-1");
  assert.deepEqual(await getRow(keys[1]), { enabled: false, overrides: {} });
  await resetOverrides(`${tag}-missing`, "admin-1");
});

test("a failing read gives the defaults instead of throwing", async () => {
  const err = mock.method(console, "error", () => {});
  const broken = { emailTemplate: { findUnique: async () => { throw new Error("db down"); } } } as never;
  try {
    assert.deepEqual(await getRow("otp", broken), { enabled: true, overrides: {} });
    assert.equal(err.mock.callCount(), 1);
  } finally {
    err.mock.restore();
  }
});
