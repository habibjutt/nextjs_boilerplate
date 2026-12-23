import { test } from "node:test";
import assert from "node:assert/strict";
import { csvCell, toCsv, CSV_BOM } from "./csv";

test("plain values stay as they are", () => {
  assert.equal(csvCell("hello"), "hello");
  assert.equal(csvCell(42), "42");
  assert.equal(csvCell(true), "true");
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(undefined), "");
});

test("values with commas, quotes or line breaks are quoted and quotes doubled", () => {
  assert.equal(csvCell("a,b"), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell("line1\nline2"), '"line1\nline2"');
  assert.equal(csvCell("line1\r\nline2"), '"line1\r\nline2"');
});

test("text that Excel would run as a formula gets a quote in front", () => {
  for (const bad of ["=1+1", "+1", "-1", "@SUM(A1)", "\t=1", "\r=1"]) {
    assert.ok(csvCell(bad).replace(/^"/, "").startsWith("'"), bad);
  }
  assert.equal(csvCell("=HYPERLINK(\"x\")"), '"\'=HYPERLINK(""x"")"');
});

test("real numbers and dates are not treated as formulas", () => {
  assert.equal(csvCell(-5), "-5");
  assert.equal(csvCell(new Date("2026-01-02T03:04:05.000Z")), "2026-01-02T03:04:05.000Z");
  assert.equal(csvCell(new Date("invalid")), "");
});

test("toCsv writes a header, CRLF rows, and fills missing cells", () => {
  const out = toCsv(
    [
      { header: "Name", value: (r: { name: string; n?: number }) => r.name },
      { header: "Count", value: (r) => r.n },
    ],
    [{ name: "A", n: 1 }, { name: "B, Inc" }],
  );
  assert.equal(out, 'Name,Count\r\nA,1\r\n"B, Inc",\r\n');
});

test("toCsv with no rows still has the header", () => {
  assert.equal(toCsv([{ header: "Email", value: () => "" }], []), "Email\r\n");
});

test("the byte order mark lets Excel read UTF-8", () => {
  assert.equal(CSV_BOM, "﻿");
});
