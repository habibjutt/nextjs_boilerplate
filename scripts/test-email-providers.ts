/**
 * Live check of the email provider switch. Run: npm run test:email -- you@example.com
 *
 * Uses the same sendMail() as the app and flips EMAIL_PROVIDER in memory, so .env is not changed.
 *  - smtp:   sends to a made-up address and finds it in Mailpit (MAILPIT_URL, default http://localhost:8025)
 *  - resend: sends ONE real email to the address you pass (needs RESEND_API_KEY and a verified domain)
 *  - the rest of the switch: auto-detect, "none" sends nothing, a bad Resend key fails with a clear error
 * Resend needs EMAIL_FROM on a verified domain: pass it as RESEND_TEST_FROM (defaults to EMAIL_FROM).
 */
import "dotenv/config";

const MAIL = process.env.MAILPIT_URL ?? "http://localhost:8025";
const to = process.argv[2];
const results: [string, boolean, string][] = [];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function check(name: string, fn: () => Promise<string | void>) {
  try {
    results.push([name, true, (await fn()) ?? ""]);
  } catch (e) {
    results.push([name, false, e instanceof Error ? e.message : String(e)]);
  }
  const [, ok, note] = results[results.length - 1];
  console.log(`${ok ? "✓" : "✗"} ${name}${note ? `: ${note}` : ""}`);
}

function setEnv(provider: string | undefined, from?: string) {
  if (provider === undefined) delete process.env.EMAIL_PROVIDER;
  else process.env.EMAIL_PROVIDER = provider;
  if (from) process.env.EMAIL_FROM = from;
}

async function main() {
  if (!to) throw new Error("Pass the address for the real Resend email: npm run test:email -- you@example.com");
  const realKey = process.env.RESEND_API_KEY;
  const smtpFrom = process.env.EMAIL_FROM;
  const resendFrom = process.env.RESEND_TEST_FROM ?? smtpFrom;

  // appConfig reads EMAIL_FROM when it is imported, so import after the env is ready and read it per call
  const { sendMail, getEmailProviderName } = await import("@/lib/email-provider");
  const { appConfig } = await import("@/lib/config");
  Object.defineProperty(appConfig, "emailFrom", { get: () => process.env.EMAIL_FROM, configurable: true });

  await check("auto-detect: key and SMTP host both set -> resend", async () => {
    setEnv(undefined);
    if (getEmailProviderName() !== "resend") throw new Error(`got ${getEmailProviderName()}`);
  });
  await check("auto-detect: no key, SMTP host set -> smtp", async () => {
    setEnv(undefined);
    delete process.env.RESEND_API_KEY;
    const got = getEmailProviderName();
    process.env.RESEND_API_KEY = realKey;
    if (got !== "smtp") throw new Error(`got ${got}`);
  });
  await check("explicit EMAIL_PROVIDER wins over auto-detect", async () => {
    setEnv("smtp");
    if (getEmailProviderName() !== "smtp") throw new Error("smtp not honoured");
    setEnv("resend");
    if (getEmailProviderName() !== "resend") throw new Error("resend not honoured");
  });

  await check("smtp: mail arrives in Mailpit", async () => {
    setEnv("smtp", smtpFrom);
    const rcpt = `provider-test-${Date.now().toString(36)}@example.com`;
    const subject = `SMTP switch test ${rcpt}`;
    await sendMail({ to: rcpt, subject, html: "<p>Sent through SMTP.</p>" });
    for (let i = 0; i < 10; i++) {
      const res = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${rcpt}`)}`);
      const json = (await res.json()) as { messages: { Subject: string }[] };
      if (json.messages.some((m) => m.Subject === subject)) return `found "${subject}"`;
      await sleep(500);
    }
    throw new Error("not found in Mailpit");
  });

  await check("none: sends nothing and does not throw", async () => {
    setEnv("none");
    const rcpt = `none-test-${Date.now().toString(36)}@example.com`;
    await sendMail({ to: rcpt, subject: "should not be sent", html: "<p>x</p>" });
    const json = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${rcpt}`)}`)).json()) as { messages: unknown[] };
    if (json.messages.length) throw new Error("a mail was sent");
  });

  await check("resend: bad key fails with a clear error", async () => {
    setEnv("resend", resendFrom);
    process.env.RESEND_API_KEY = "re_invalid_key_for_test";
    try {
      await sendMail({ to, subject: "never sent", html: "<p>x</p>" });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/Resend error 40[01]/.test(msg)) return msg.slice(0, 80);
      throw new Error(`unexpected error: ${msg}`);
    } finally {
      process.env.RESEND_API_KEY = realKey;
    }
    throw new Error("a bad key did not fail");
  });

  await check(`resend: real email to ${to}`, async () => {
    setEnv("resend", resendFrom);
    await sendMail({
      to,
      subject: "Resend switch test",
      html: "<p>This email was sent through the Resend provider of the Next.js boilerplate.</p>",
    });
    return `accepted by Resend (from ${resendFrom})`;
  });

  await check("switch back to smtp still works", async () => {
    setEnv("smtp", smtpFrom);
    await sendMail({ to: `back-${Date.now().toString(36)}@example.com`, subject: "back on smtp", html: "<p>x</p>" });
  });
}

main()
  .catch((e) => results.push(["setup", false, e instanceof Error ? e.message : String(e)]))
  .finally(() => {
    const failed = results.filter(([, ok]) => !ok);
    if (failed.length) console.log(`\n${failed.length} failed`);
    else console.log("\nAll passed");
    process.exit(failed.length ? 1 : 0);
  });
