import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyChange } from "./classify-change";

const pro = { sortOrder: 1, amount: 1900 };
const max = { sortOrder: 2, amount: 4900 };

test("higher sortOrder is an upgrade, charged now", () => {
  assert.deepEqual(classifyChange({ ...pro, interval: "month" }, { ...max, interval: "month" }), { direction: "upgrade", invoiceNow: true });
});

test("same interval, lower plan is a downgrade, credited to the next invoice (not charged now)", () => {
  assert.deepEqual(classifyChange({ ...max, interval: "month" }, { ...pro, interval: "month" }), { direction: "downgrade", invoiceNow: false });
});

test("same plan monthly to yearly is an upgrade and invoices now", () => {
  assert.deepEqual(classifyChange({ ...pro, interval: "month" }, { ...pro, interval: "year" }), { direction: "upgrade", invoiceNow: true });
});

test("same plan yearly to monthly is a downgrade that still invoices now (interval change resets the cycle)", () => {
  assert.deepEqual(classifyChange({ ...pro, interval: "year" }, { ...pro, interval: "month" }), { direction: "downgrade", invoiceNow: true });
});

test("a downgrade combined with an interval change invoices now", () => {
  assert.deepEqual(classifyChange({ ...max, interval: "year" }, { ...pro, interval: "month" }), { direction: "downgrade", invoiceNow: true });
});

test("an upgrade combined with a switch to monthly is an upgrade (plan decides)", () => {
  assert.deepEqual(classifyChange({ ...pro, interval: "year" }, { ...max, interval: "month" }), { direction: "upgrade", invoiceNow: true });
});

test("plans with the same sortOrder: the higher price is the upgrade", () => {
  const big = { ...max, sortOrder: pro.sortOrder };
  assert.deepEqual(classifyChange({ ...pro, interval: "month" }, { ...big, interval: "month" }), { direction: "upgrade", invoiceNow: true });
  assert.deepEqual(classifyChange({ ...big, interval: "month" }, { ...pro, interval: "month" }), { direction: "downgrade", invoiceNow: false });
});
