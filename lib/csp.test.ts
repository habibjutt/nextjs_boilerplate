import test from "node:test";
import assert from "node:assert/strict";
import { buildCsp } from "./csp";

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(name + " ")) ?? "";

test("no analytics: no third-party analytics domains", () => {
  const csp = buildCsp({});
  assert.doesNotMatch(csp, /posthog|google|plausible/);
  assert.match(directive(csp, "script-src"), /challenges\.cloudflare\.com/);
  assert.equal(directive(csp, "connect-src"), "connect-src 'self'");
});

test("PostHog: US, EU and the legacy host all work, a custom host only allows itself", () => {
  for (const host of [undefined, "https://us.i.posthog.com", "https://eu.i.posthog.com", "https://app.posthog.com"]) {
    const csp = buildCsp({ NEXT_PUBLIC_POSTHOG_KEY: "phc_x", NEXT_PUBLIC_POSTHOG_HOST: host });
    assert.match(directive(csp, "script-src"), /https:\/\/\*\.posthog\.com/, String(host));
    assert.match(directive(csp, "connect-src"), /https:\/\/\*\.posthog\.com/, String(host));
  }
  const own = buildCsp({ NEXT_PUBLIC_POSTHOG_KEY: "phc_x", NEXT_PUBLIC_POSTHOG_HOST: "https://ph.example.com/ingest" });
  assert.match(directive(own, "connect-src"), /https:\/\/ph\.example\.com(?!\/)/);
  assert.doesNotMatch(own, /posthog\.com/);
});

test("GA4 and Plausible add only their own domains", () => {
  const ga = buildCsp({ NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-X" });
  assert.match(directive(ga, "script-src"), /googletagmanager\.com/);
  assert.match(directive(ga, "connect-src"), /google-analytics\.com/);
  assert.doesNotMatch(ga, /plausible|posthog/);
  const pl = buildCsp({ NEXT_PUBLIC_PLAUSIBLE_DOMAIN: "example.com" });
  assert.match(directive(pl, "script-src"), /plausible\.io/);
  assert.doesNotMatch(pl, /google|posthog/);
});

test("a malformed PostHog host falls back to the default instead of throwing", () => {
  assert.doesNotThrow(() => buildCsp({ NEXT_PUBLIC_POSTHOG_KEY: "phc_x", NEXT_PUBLIC_POSTHOG_HOST: "not a url" }));
});
