import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { EmailService } from "../email-service";
import { getEmailDef } from "./registry";
import { auditLogger, AuditEventType } from "../security/audit-logger";

// No database and no network: the transport and the store are passed in.
type Row = { enabled: boolean; overrides: Record<string, string> };
const audit = mock.method(auditLogger, "log", () => {}); // the real logger writes to the database
const setup = (row: Row) => {
  const sent: { to: string; subject: string; html: string; replyTo?: string }[] = [];
  const service = new EmailService({
    send: async (m) => { sent.push(m); },
    getRow: async () => row,
  });
  return { sent, service };
};
const on: Row = { enabled: true, overrides: {} };
const off: Row = { enabled: false, overrides: {} };
const data = (key: string) => getEmailDef(key)!.sample as never;

test("a disabled email is not sent", async () => {
  const { sent, service } = setup(off);
  await service.sendEmail({ type: "trial_started", data: data("trial_started") });
  assert.equal(sent.length, 0);
  assert.equal(audit.mock.calls.at(-1)?.arguments[0]?.eventType, AuditEventType.EMAIL_SKIPPED_DISABLED);
});

test("a required email is still sent when its row says disabled", async () => {
  const { sent, service } = setup(off);
  await service.sendEmail({ type: "otp", data: data("otp") });
  assert.equal(sent.length, 1);
  assert.match(sent[0].html, /123456/);
});

test("an enabled email goes to the recipient with the default subject", async () => {
  const { sent, service } = setup(on);
  await service.sendEmail({ type: "trial_started", data: data("trial_started") });
  assert.equal(sent[0].to, "jane@example.com");
  assert.equal(sent[0].subject, "Your free trial has started");
});

test("a recipients list wins over the address in the data", async () => {
  const { sent, service } = setup(on);
  await service.sendEmail({ type: "welcome", recipients: ["other@example.com"], data: data("welcome") });
  assert.equal(sent[0].to, "other@example.com");
});

test("a stored subject and text are used", async () => {
  const { sent, service } = setup({ enabled: true, overrides: { subject: "Hi {{name}}", body: "Custom {{name}}" } });
  await service.sendEmail({ type: "trial_started", data: data("trial_started") });
  assert.equal(sent[0].subject, "Hi Jane");
  assert.match(sent[0].html, /Custom Jane/);
});

test("a stored edit that uses a removed variable falls back to the default text", async () => {
  const { sent, service } = setup({ enabled: true, overrides: { subject: "Gone {{removedVar}}" } });
  await service.sendEmail({ type: "trial_started", data: data("trial_started") });
  assert.equal(sent[0].subject, "Your free trial has started");
});

test("the contact form passes replyTo through", async () => {
  const { sent, service } = setup(on);
  await service.sendEmail({ type: "contact_form", recipients: ["support@example.com"], replyTo: "sam@example.com", data: data("contact_form") });
  assert.equal(sent[0].to, "support@example.com");
  assert.equal(sent[0].replyTo, "sam@example.com");
  assert.equal(sent[0].subject.startsWith("New Contact Form Inquiry from Sam Visitor"), true);
});

test("an unknown type still throws", async () => {
  const { service } = setup(on);
  await assert.rejects(() => service.sendEmail({ type: "nope" as never, data: {} as never }), /Unknown email type/);
});

// Marketing emails: a made-up def, because the app has no marketing email yet.
import { EMAILS } from "./registry";
import { unsubscribeUrl, verifyUnsubscribe } from "./unsubscribe";
process.env.BETTER_AUTH_SECRET = "x".repeat(32);
EMAILS.push({ ...getEmailDef("welcome")!, key: "test_marketing", marketing: true });
const marketing = (optedIn: boolean | null) => {
  const sent: { html: string; headers?: Record<string, string> }[] = [];
  const service = new EmailService({
    send: async (m) => { sent.push(m); },
    getRow: async () => on,
    findUser: async () => (optedIn === null ? null : { id: "u1", marketingEmails: optedIn }),
  });
  return { sent, service };
};
const marketingData = () => getEmailDef("welcome")!.sample as never;

test("a marketing email goes to an opted in user with an unsubscribe link and header", async () => {
  const { sent, service } = marketing(true);
  await service.sendEmail({ type: "test_marketing" as never, data: marketingData() });
  assert.equal(sent.length, 1);
  assert.match(sent[0].html, /\/unsubscribe\?u=u1&t=/);
  assert.match(sent[0].headers!["List-Unsubscribe"], /unsubscribe\?u=u1/);
  assert.equal(sent[0].headers!["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

test("a marketing email is not sent to a user who opted out, or to an unknown address", async () => {
  for (const state of [false, null]) {
    const { sent, service } = marketing(state);
    await service.sendEmail({ type: "test_marketing" as never, data: marketingData() });
    assert.equal(sent.length, 0);
    assert.equal(audit.mock.calls.at(-1)?.arguments[0]?.eventType, AuditEventType.EMAIL_SKIPPED_UNSUBSCRIBED);
  }
});

test("a transactional email ignores the marketing opt out and has no unsubscribe link", async () => {
  const sent: { html: string; headers?: Record<string, string> }[] = [];
  const service = new EmailService({
    send: async (m) => { sent.push(m); },
    getRow: async () => on,
    findUser: async () => { throw new Error("must not look up the user"); },
  });
  await service.sendEmail({ type: "trial_started", data: data("trial_started") });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].headers, undefined);
  assert.doesNotMatch(sent[0].html, /unsubscribe/i);
});

test("an unsubscribe token only works for its own user", async () => {
  const link = new URL(unsubscribeUrl("u1"));
  const token = link.searchParams.get("t")!;
  assert.equal(verifyUnsubscribe("u1", token), true);
  assert.equal(verifyUnsubscribe("u2", token), false);
  assert.equal(verifyUnsubscribe("u1", "garbage"), false);
});
