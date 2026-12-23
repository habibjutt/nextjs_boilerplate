import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyTurnstile } from "./turnstile";

const reply = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

test("accepts a token Cloudflare approves, and sends the secret, token and ip", async () => {
  let sent = new URLSearchParams();
  const fetcher = (async (_url: string, init: { body: URLSearchParams }) => {
    sent = init.body;
    return { ok: true, json: async () => ({ success: true }) };
  }) as unknown as typeof fetch;
  assert.equal(await verifyTurnstile("tok", "1.2.3.4", { secret: "sec", fetcher }), true);
  assert.equal(sent.get("secret"), "sec");
  assert.equal(sent.get("response"), "tok");
  assert.equal(sent.get("remoteip"), "1.2.3.4");
});

test("rejects a token Cloudflare refuses", async () => {
  assert.equal(await verifyTurnstile("tok", null, { secret: "sec", fetcher: reply({ success: false, "error-codes": ["invalid-input-response"] }) }), false);
});

test("rejects a missing token without calling Cloudflare", async () => {
  const fetcher = (async () => { throw new Error("must not be called"); }) as unknown as typeof fetch;
  assert.equal(await verifyTurnstile(undefined, null, { secret: "sec", fetcher }), false);
  assert.equal(await verifyTurnstile("", null, { secret: "sec", fetcher }), false);
});

test("rejects when Cloudflare cannot be reached or answers badly", async () => {
  const down = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
  assert.equal(await verifyTurnstile("tok", null, { secret: "sec", fetcher: down }), false);
  assert.equal(await verifyTurnstile("tok", null, { secret: "sec", fetcher: reply({}, false) }), false);
});
