import { test } from "node:test";
import assert from "node:assert/strict";
import { safeCallbackUrl, loginPath } from "./callback-url";

test("keeps a normal in-app path with its query", () => {
  assert.equal(safeCallbackUrl("/billing?plan=pro"), "/billing?plan=pro");
});

test("rejects anything that could leave the site", () => {
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "evil", "", "/a\nb", undefined, null]) {
    assert.equal(safeCallbackUrl(bad as string | null | undefined), null, String(bad));
  }
});

test("does not send people back to the login or signup pages", () => {
  assert.equal(safeCallbackUrl("/login"), null);
  assert.equal(safeCallbackUrl("/login?x=1"), null);
  assert.equal(safeCallbackUrl("/signup"), null);
});

test("loginPath adds the encoded callback, or none for a bad one", () => {
  assert.equal(loginPath("/billing?plan=pro"), "/login?callbackUrl=%2Fbilling%3Fplan%3Dpro");
  assert.equal(loginPath("//evil.com"), "/login");
  assert.equal(loginPath(null), "/login");
});
