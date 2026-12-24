import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderEmail, validateParts } from "./render";
import { EMAILS, getEmailDef } from "./registry";
import { snapshot } from "./test-utils";

const fixture = (key: string) =>
  JSON.parse(readFileSync(join(process.cwd(), "lib/email/__fixtures__", `${key}.json`), "utf8"));

const ALL = [
  "otp", "reset_password", "welcome", "account_exists",
  "delete_account_confirmation", "account_deleted", "email_change_verification", "email_change_notification",
  "trial_started", "trial_ending", "subscription_created", "cancellation_scheduled",
  "subscription_cancelled", "plan_changed", "payment_receipt", "payment_failed", "contact_form", "organization_invitation",
];

for (const key of ALL) {
  test(`${key}: default render matches the snapshot taken before the refactor`, () => {
    const def = getEmailDef(key)!;
    const fx = fixture(key);
    assert.deepEqual(def.sample, fx.data);
    const out = renderEmail(key, def.sample);
    assert.deepEqual(snapshot(out.html, out.subject), { subject: fx.subject, text: fx.text, links: fx.links });
  });
}

test("every email has a non empty subject and heading part, and a sample for each declared variable", () => {
  assert.deepEqual(EMAILS.map((d) => d.key).sort(), [...ALL].sort());
  for (const def of EMAILS) {
    for (const k of ["subject", "heading"]) {
      const part = def.parts.find((p) => p.key === k);
      assert.ok(part && part.default.trim() && !part.optional, `${def.key} needs a required ${k}`);
    }
    const vars = def.vars(def.sample);
    for (const v of def.variables) assert.equal(vars[v.key], v.sample, `${def.key}.${v.key} sample`);
    for (const k of ["name", "appName", "appUrl", "supportEmail"]) assert.ok(k in vars, `${def.key} has ${k}`);
  }
});

test("only the security emails and the organization invitation are required", () => {
  const required = EMAILS.filter((d) => d.required).map((d) => d.key).sort();
  assert.deepEqual(required, ["delete_account_confirmation", "email_change_notification", "email_change_verification", "organization_invitation", "otp", "reset_password"]);
});

test("otp without a name greets 'there'", () => {
  const def = getEmailDef("otp")!;
  const out = renderEmail("otp", { ...(def.sample as object), recipientName: undefined });
  assert.match(snapshot(out.html, out.subject).text, /Hello there,/);
});

test("a name with markup is escaped", () => {
  const def = getEmailDef("otp")!;
  const out = renderEmail("otp", { ...(def.sample as object), recipientName: "<script>x</script>" });
  assert.ok(!out.html.includes("<script>x"));
  assert.ok(out.html.includes("&lt;script&gt;x"));
});

test("an override of body replaces the text, the code box stays", () => {
  const out = renderEmail("otp", getEmailDef("otp")!.sample, { body: "Your code, {{name}}:" });
  const text = snapshot(out.html, out.subject).text;
  assert.match(text, /Your code, Jane: 123456/);
  assert.ok(!text.includes("You have requested"));
});

test("an override that uses an unknown variable is ignored, the default is used", () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    const out = renderEmail("otp", getEmailDef("otp")!.sample, { heading: "Hi {{nope}}" });
    assert.match(snapshot(out.html, out.subject).text, /Verify Your Account/);
  } finally {
    console.warn = warn;
  }
});

test("a subject override is used as plain text with variables filled", () => {
  const out = renderEmail("otp", getEmailDef("otp")!.sample, { subject: "Code for {{name}} & co" });
  assert.equal(out.subject, "Code for Jane & co");
});

test("links stay even when every text part is overridden", () => {
  const def = getEmailDef("reset_password")!;
  const overrides = Object.fromEntries(def.parts.map((p) => [p.key, "x"]));
  const out = renderEmail("reset_password", def.sample, overrides);
  assert.ok(out.html.includes("https://app.example.com/reset-password?token=tok123"));
});

test("{{supportEmail}} in a body is a mailto link", () => {
  const out = renderEmail("account_deleted", getEmailDef("account_deleted")!.sample, { body: "Write to {{supportEmail}}." });
  assert.match(out.html, /<a href="mailto:[^"]+"[^>]*>[^<]+<\/a>\./);
});

test("validateParts rejects an unknown variable, an empty or long subject, an unknown part and an empty required part", () => {
  const def = getEmailDef("otp")!;
  assert.deepEqual(validateParts(def, { body: "Hello {{name}}" }), { ok: true });
  const bad = (parts: Record<string, string>) => {
    const r = validateParts(def, parts);
    assert.equal(r.ok, false);
    return r.ok ? {} : r.errors;
  };
  assert.ok(bad({ body: "Hi {{nope}}" }).body);
  assert.ok(bad({ subject: "   " }).subject);
  assert.ok(bad({ subject: "x".repeat(151) }).subject);
  assert.ok(bad({ nonsense: "x" }).nonsense);
  assert.ok(bad({ body: "" }).body);
  assert.deepEqual(validateParts(def, { subject: "x".repeat(150) }), { ok: true });
});

test("trial_started without plan and days reads 'free trial of your plan' with no double space", () => {
  const out = renderEmail("trial_started", { recipientEmail: "a@b.c", trialEnd: "January 5, 2027" });
  assert.match(snapshot(out.html, out.subject).text, /Hello there, Welcome! Your free trial of your plan is now active\./);
  assert.ok(!/free trial {2}of/.test(out.html));
});

test("plan_changed without a previous plan has no '(was' note", () => {
  const out = renderEmail("plan_changed", { recipientEmail: "a@b.c", planName: "Max" });
  const text = snapshot(out.html, out.subject).text;
  assert.match(text, /Your subscription is now on Max \./);
  assert.ok(!text.includes("(was"));
});

test("payment_receipt keeps its table whatever the text parts say, and accepts invoiceId", () => {
  const def = getEmailDef("payment_receipt")!;
  const overrides = Object.fromEntries(def.parts.map((p) => [p.key, "x"]));
  const out = renderEmail("payment_receipt", { ...(def.sample as object), transactionId: undefined, invoiceId: "in_42" }, overrides);
  for (const want of ["in_42", "19.00 USD", "December 22, 2026", "Pro (monthly)"]) assert.ok(out.html.includes(want), want);
});

test("contact_form shows the visitor's message escaped", () => {
  const out = renderEmail("contact_form", { fullName: "Sam", email: "sam@example.com", message: "<img src=x onerror=1> hi" });
  assert.ok(out.html.includes("&lt;img src=x onerror=1&gt; hi"));
  assert.ok(!out.html.includes("<img src=x"));
});

test("an email with a missing data field still renders (a login or security email must never be lost)", () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    const a = renderEmail("email_change_notification", { recipientEmail: "a@b.c" });
    assert.ok(a.html.includes("We received a request"));
    const b = renderEmail("payment_receipt", { recipientEmail: "a@b.c", amount: 5 });
    assert.ok(b.html.includes("5.00 EUR"));
  } finally {
    console.warn = warn;
  }
});
