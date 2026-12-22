import "dotenv/config";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/prisma";
import { listEmailsForAdmin, getEmailForAdmin, applyEmailEdit, previewEmail } from "@/lib/email/admin";
import { getEmailDef } from "@/lib/email/registry";

// DB test on two real keys. Whatever the rows were before is put back afterwards.
const KEYS = ["payment_receipt", "trial_started"];
let saved: Awaited<ReturnType<typeof prisma.emailTemplate.findMany>> = [];

before(async () => {
  saved = await prisma.emailTemplate.findMany({ where: { key: { in: KEYS } } });
  await prisma.emailTemplate.deleteMany({ where: { key: { in: KEYS } } });
});
after(async () => {
  await prisma.emailTemplate.deleteMany({ where: { key: { in: KEYS } } });
  for (const r of saved) await prisma.emailTemplate.create({ data: { key: r.key, enabled: r.enabled, overrides: r.overrides ?? {}, updatedById: r.updatedById } });
  await prisma.$disconnect();
});

const row = async (key: string) => (await listEmailsForAdmin()).find((e) => e.key === key)!;

test("a required email cannot be switched off", async () => {
  const r = await applyEmailEdit("otp", { enabled: false }, "admin-1");
  assert.equal(r.ok, false);
  assert.equal((await row("otp")).enabled, true);
});

test("a normal email can be switched off and shows as off in the list", async () => {
  assert.deepEqual(await applyEmailEdit("payment_receipt", { enabled: false }, "admin-1"), { ok: true });
  assert.equal((await row("payment_receipt")).enabled, false);
  await applyEmailEdit("payment_receipt", { enabled: true }, "admin-1");
  assert.equal((await row("payment_receipt")).enabled, true);
});

test("an edit with an unknown variable is refused and names the part", async () => {
  const r = await applyEmailEdit("trial_started", { overrides: { body: "Hi {{nope}}" } }, "admin-1");
  assert.equal(r.ok, false);
  assert.ok(!r.ok && r.errors?.body);
  assert.equal((await row("trial_started")).edited, false);
});

test("an unknown email is refused", async () => {
  assert.equal((await applyEmailEdit("nope", { enabled: false }, "admin-1")).ok, false);
});

test("an override equal to the default is not stored; edited is true only with a real change", async () => {
  const def = getEmailDef("trial_started")!;
  const sameAsDefault = def.parts.find((p) => p.key === "heading")!.default;
  await applyEmailEdit("trial_started", { overrides: { heading: sameAsDefault } }, "admin-1");
  assert.equal((await row("trial_started")).edited, false);

  await applyEmailEdit("trial_started", { overrides: { heading: "Welcome aboard", subject: def.parts[0].default } }, "admin-1");
  assert.equal((await row("trial_started")).edited, true);
  const detail = (await getEmailForAdmin("trial_started"))!;
  assert.equal(detail.parts.find((p) => p.key === "heading")!.value, "Welcome aboard");
  assert.equal(detail.parts.find((p) => p.key === "subject")!.value, def.parts[0].default);
  assert.equal(detail.parts.find((p) => p.key === "subject")!.default, def.parts[0].default);
  assert.ok(detail.variables.some((v) => v.key === "planName"));
});

test("getEmailForAdmin returns null for an unknown key", async () => {
  assert.equal(await getEmailForAdmin("nope"), null);
});

test("the list has all 17 emails with their group, trigger and recipient", async () => {
  const list = await listEmailsForAdmin();
  assert.equal(list.length, 17);
  assert.ok(list.every((e) => e.group && e.trigger && e.recipient));
});

test("preview uses the sample data and escapes markup typed into a text", () => {
  const out = previewEmail("otp", { body: "<script>alert(1)</script> {{name}}" });
  assert.ok(!out.html.includes("<script>alert"));
  assert.ok(out.html.includes("&lt;script&gt;alert(1)&lt;/script&gt; Jane"));
  assert.ok(out.html.includes("123456"));
});

test("preview shows the default for a part that does not validate and says why", () => {
  const out = previewEmail("otp", { heading: "Hi {{nope}}" });
  assert.ok(out.html.includes("Verify Your Account"));
  assert.ok(out.errors?.heading);
});
