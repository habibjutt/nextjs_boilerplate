import { test } from "node:test";
import assert from "node:assert/strict";
import { NEWSLETTER_DEFAULTS, newsletterEmailSchema, newsletterTexts } from "./newsletter";

test("normalizes the email", () => {
  assert.equal(newsletterEmailSchema.parse("  Foo@Bar.COM "), "foo@bar.com");
});

test("rejects bad emails", () => {
  const tooLong = "a".repeat(250) + "@b.co"; // 255 characters
  assert.equal(tooLong.length, 255);
  for (const bad of ["nope", "", "   ", tooLong]) {
    assert.equal(newsletterEmailSchema.safeParse(bad).success, false, JSON.stringify(bad.slice(0, 20)));
  }
});

test("newsletterTexts uses the defaults when settings are empty or blank", () => {
  assert.deepEqual(newsletterTexts({}), NEWSLETTER_DEFAULTS);
  assert.deepEqual(newsletterTexts({ newsletterHeading: "   ", newsletterText: "", newsletterSuccess: " " }), NEWSLETTER_DEFAULTS);
});

test("newsletterTexts uses the admin texts when set", () => {
  const texts = newsletterTexts({ newsletterHeading: "Join us" });
  assert.equal(texts.heading, "Join us");
  assert.equal(texts.text, NEWSLETTER_DEFAULTS.text);
  assert.equal(texts.success, NEWSLETTER_DEFAULTS.success);
});
