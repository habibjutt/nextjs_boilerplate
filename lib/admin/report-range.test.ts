import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRange, reportFilename } from "./report-range";

test("no dates means no limit", () => {
  assert.deepEqual(parseRange(null, null), { ok: true, gte: undefined, lte: undefined });
  assert.deepEqual(parseRange("", ""), { ok: true, gte: undefined, lte: undefined });
});

test("from is the start of that day and to is the end of that day, in UTC", () => {
  const r = parseRange("2026-01-01", "2026-01-31");
  assert.ok(r.ok);
  assert.equal(r.gte?.toISOString(), "2026-01-01T00:00:00.000Z");
  assert.equal(r.lte?.toISOString(), "2026-01-31T23:59:59.999Z");
});

test("a single day works (from equals to)", () => {
  const r = parseRange("2026-03-05", "2026-03-05");
  assert.ok(r.ok);
  assert.ok(r.gte && r.lte && r.gte < r.lte);
});

test("rejects dates that are not real or not in YYYY-MM-DD", () => {
  for (const bad of ["2026-02-31", "2026-13-01", "01/02/2026", "tomorrow", "2026-1-1", "20260101"]) {
    assert.equal(parseRange(bad, null).ok, false, bad);
    assert.equal(parseRange(null, bad).ok, false, bad);
  }
});

test("rejects a start after the end", () => {
  const r = parseRange("2026-02-01", "2026-01-01");
  assert.equal(r.ok, false);
});

test("file name has the report key and the range or today's date", () => {
  const now = new Date("2026-12-23T10:00:00Z");
  assert.equal(reportFilename("users", undefined, undefined, now), "users-2026-12-23.csv");
  assert.equal(reportFilename("payments", "2026-01-01", "2026-01-31", now), "payments-2026-01-01-to-2026-01-31.csv");
  assert.equal(reportFilename("payments", "2026-01-01", "", now), "payments-from-2026-01-01.csv");
  assert.equal(reportFilename("payments", "", "2026-01-31", now), "payments-until-2026-01-31.csv");
});
