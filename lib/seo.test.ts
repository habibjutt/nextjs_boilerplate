import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMetadata, descriptionFromHtml, seoMeta, organizationSchema, softwareAppSchema, articleSchema } from "./seo";

test("descriptionFromHtml strips tags, decodes entities and cuts at a word", () => {
  assert.equal(descriptionFromHtml("<h2>Hi</h2><p>a &amp; b&nbsp;c</p>"), "Hi a & b c");
  const long = descriptionFromHtml(`<p>${"word ".repeat(100)}</p>`);
  assert.ok(long.length <= 161 && long.endsWith("…") && !long.includes("wor…"));
});

test("a page gets its own canonical and only the keywords it was given", () => {
  const m = buildMetadata({ title: "T", description: "D", path: "/about", keywords: ["a"] });
  assert.match(String(m.alternates?.canonical), /\/about$/);
  assert.deepEqual(m.keywords, ["a"]);
  assert.equal(buildMetadata({ title: "T", description: "D", path: "/x" }).keywords, undefined);
});

test("an article carries its dates, author, tags and image", () => {
  const m = buildMetadata({ title: "T", description: "D", path: "/blog/x", ogType: "article", ogImage: "https://i/c.jpg", publishedTime: "2026-01-01", authors: ["Ann"], tags: ["t1"] });
  const og = m.openGraph as Record<string, unknown>;
  assert.equal(og.type, "article");
  assert.deepEqual(og.authors, ["Ann"]);
  assert.deepEqual(og.tags, ["t1"]);
  assert.equal(og.publishedTime, "2026-01-01");
});

test("seoMeta falls back to the generated social image when no page or admin image is set", async () => {
  const m = await seoMeta({ title: "T", description: "D", path: "/about" }); // no database here: empty settings
  assert.match(JSON.stringify(m.openGraph), /\/opengraph-image/);
  const own = await seoMeta({ title: "T", description: "D", path: "/b", ogImage: "https://i/c.jpg" });
  assert.match(JSON.stringify(own.openGraph), /https:\/\/i\/c\.jpg/);
});

test("organization schema uses the admin company name and address; no invented price", () => {
  const org = organizationSchema({ companyName: "Acme", address: "1 Main St", city: "Dubai", country: "AE" }) as Record<string, unknown>;
  assert.equal(org.name, "Acme");
  assert.deepEqual(org.address, { "@type": "PostalAddress", streetAddress: "1 Main St", addressLocality: "Dubai", addressCountry: "AE" });
  assert.equal("address" in (organizationSchema({}) as object), false);
  assert.equal("offers" in softwareAppSchema(), false);
  assert.deepEqual((articleSchema({ title: "T", description: "D", slug: "s", publishedAt: "x", image: "https://i/c.jpg" }) as Record<string, unknown>).image, ["https://i/c.jpg"]);
});

import { blogSchema } from "./blog-validation";
test("blog meta title and description are optional, trimmed and limited", () => {
  const base = { title: "T", slug: "t", content: "<p>x</p>" };
  const ok = blogSchema.parse({ ...base, metaTitle: "  Hi  ", metaDescription: "" });
  assert.equal(ok.metaTitle, "Hi");
  assert.equal(ok.metaDescription, undefined);
  assert.equal(blogSchema.safeParse({ ...base, metaTitle: "x".repeat(71) }).success, false);
  assert.equal(blogSchema.safeParse({ ...base, metaDescription: "x".repeat(161) }).success, false);
});
