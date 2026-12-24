import test from "node:test";
import assert from "node:assert/strict";
import { sponsorHTML, buildPages } from "../tools/pages.mjs";

test("an empty sponsor file says the spot is open and links the advertise page", () => {
  assert.match(sponsorHTML({ name: "" }), /This spot is open[\s\S]*href="\/advertise\.html"/);
});
test("a sponsor's text is escaped, labelled and linked as sponsored", () => {
  const html = sponsorHTML({ name: "<b>Dice</b>", line: 'Metal "d20s"', url: "https://example.com/?a=1&b=2" });
  assert.match(html, /Sponsor</);
  assert.match(html, /&lt;b&gt;Dice&lt;\/b&gt;/);
  assert.match(html, /href="https:\/\/example\.com\/\?a=1&amp;b=2" target="_blank" rel="sponsored noopener"/);
  assert.doesNotMatch(html, /<b>/);
});
test("a sponsor with an unsafe link, no line or an odd picture name stops the build", () => {
  assert.throws(() => sponsorHTML({ name: "X", line: "y", url: "javascript:alert(1)" }), /https/);
  assert.throws(() => sponsorHTML({ name: "X", line: "", url: "https://x.test" }), /line/);
  assert.throws(() => sponsorHTML({ name: "X", line: "y", url: "https://x.test", image: "../a.webp" }), /webp/);
});
test("a page naming a picture the build doesn't make stops the build", () => {
  assert.throws(() => buildPages({ text: () => '<img src="/assets/page-gone.webp">', sponsor: {}, assets: {} }), /page-gone/);
});
