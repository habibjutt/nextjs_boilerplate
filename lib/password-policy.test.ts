import { test } from "node:test";
import assert from "node:assert/strict";
import { isAllowedPassword } from "./password-policy";

test("a password needs 10 characters, a letter and a number", () => {
  for (const ok of ["abcdefghi1", "correct horse 9", "ABCDEFGHI1"]) assert.equal(isAllowedPassword(ok), true, ok);
  for (const bad of ["", "abcdefgh1", "abcdefghij", "1234567890"]) assert.equal(isAllowedPassword(bad), false, bad);
});
