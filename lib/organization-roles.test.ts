import { test } from "node:test";
import assert from "node:assert/strict";
import { hasOrgRole, inviteSchema, orgSchema } from "./organization-roles";

test("each role has its own rights and those below it", () => {
  const rights = (role: string) => (["viewer", "editor", "owner"] as const).filter((min) => hasOrgRole(role, min));
  assert.deepEqual(rights("viewer"), ["viewer"]);
  assert.deepEqual(rights("editor"), ["viewer", "editor"]);
  assert.deepEqual(rights("owner"), ["viewer", "editor", "owner"]);
  for (const unknown of ["", "admin", "member", "constructor"]) assert.deepEqual(rights(unknown), [], unknown);
});

test("an invitation is for an editor or a viewer, never an owner, and the email is normalized", () => {
  assert.deepEqual(inviteSchema.parse({ email: " Jane@Example.com ", role: "editor" }), { email: "jane@example.com", role: "editor" });
  assert.equal(inviteSchema.safeParse({ email: "jane@example.com", role: "viewer" }).success, true);
  for (const role of ["owner", "admin", undefined]) assert.equal(inviteSchema.safeParse({ email: "jane@example.com", role }).success, false);
  assert.equal(inviteSchema.safeParse({ email: "nope", role: "viewer" }).success, false);
});

test("a name of only spaces is refused", () => {
  assert.equal(orgSchema.safeParse({ name: "    " }).success, false);
});
