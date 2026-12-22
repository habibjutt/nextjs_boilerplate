import { test } from "node:test";
import assert from "node:assert/strict";
import { expand, textToHtml, lineToHtml, lineToPlain, usedVariables } from "./text";

test("expand fills known variables and blanks unknown ones", () => {
  assert.equal(expand("Hi {{name}} {{nope}}!", { name: "Al" }), "Hi Al !");
  assert.equal(expand("Hi {{ name }}", { name: "Al" }), "Hi Al");
});

test("expand runs once: a value that contains {{x}} is not expanded again", () => {
  assert.equal(expand("{{a}}", { a: "{{b}}", b: "X" }), "{{b}}");
});

test("textToHtml escapes values, bolds and splits paragraphs", () => {
  assert.equal(
    textToHtml("Hi **{{n}}**\n\nBye", { n: "<b>&" }),
    "<p>Hi <strong>&lt;b&gt;&amp;</strong></p><p>Bye</p>",
  );
});

test("textToHtml escapes HTML typed by the admin", () => {
  const html = textToHtml("<script>alert(1)</script> \"q\" 'q'", {});
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("&quot;q&quot;") && html.includes("&#39;q&#39;"));
});

test("textToHtml turns a single newline into a line break", () => {
  assert.equal(textToHtml("a\nb", {}), "<p>a<br>b</p>");
});

test("textToHtml returns an empty string for empty or blank text", () => {
  assert.equal(textToHtml("", {}), "");
  assert.equal(textToHtml("  \n \n", {}), "");
});

test("lineToHtml escapes and does not bold", () => {
  assert.equal(lineToHtml("Hi {{n}} & **co**", { n: "<i>" }), "Hi &lt;i&gt; &amp; **co**");
});

test("lineToPlain keeps & as is and removes line breaks", () => {
  const out = lineToPlain("Tom {{n}}\r\nx", { n: "A & B" });
  assert.ok(out.includes("A & B"));
  assert.ok(!/[\r\n]/.test(out));
});

test("lineToPlain removes line breaks that come from a value", () => {
  assert.ok(!/[\r\n]/.test(lineToPlain("Hi {{n}}", { n: "a\r\nBcc: x@y.z" })));
});

test("usedVariables lists each variable once, in order", () => {
  assert.deepEqual(usedVariables("{{a}} {{ b }} {{a}}"), ["a", "b"]);
});

test("textToHtml inline: no <p>, paragraphs joined by a double <br>", () => {
  assert.equal(textToHtml("**Note:** {{n}}\n\nSecond", { n: "a" }, { inline: true }), "<strong>Note:</strong> a<br><br>Second");
});

test("textToHtml html option: a variable becomes ready made HTML, other values stay escaped", () => {
  const out = textToHtml("Mail {{mail}} and {{n}}", { mail: "x@y.z", n: "<i>" }, { html: { mail: '<a href="mailto:x@y.z">x@y.z</a>' } });
  assert.equal(out, '<p>Mail <a href="mailto:x@y.z">x@y.z</a> and &lt;i&gt;</p>');
});

test("a variable whose value is missing renders as empty instead of throwing", () => {
  const vars = { a: undefined } as unknown as Record<string, string>;
  assert.equal(textToHtml("x {{a}} y", vars), "<p>x  y</p>");
  assert.equal(lineToHtml("x {{a}} y", vars), "x  y");
  assert.equal(lineToPlain("x {{a}} y", vars), "x  y");
});
