import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { NewsletterForm } from "./newsletter-form";

// Screen readers only announce a live region that is already on the page when its text changes.
test("the success message has a live region that exists before anyone subscribes", () => {
  const html = renderToStaticMarkup(<NewsletterForm />);
  const region = html.match(/<p[^>]*role="status"[^>]*>(.*?)<\/p>/);
  assert.ok(region, "no role=status element in the first render");
  assert.equal(region[1], "", "the live region starts empty");
});

test("the email field keeps its accessible name", () => {
  const html = renderToStaticMarkup(<NewsletterForm />);
  assert.match(html, /<input[^>]*aria-label="Email address"/);
});
