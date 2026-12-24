import test from "node:test";
import assert from "node:assert/strict";
import { sponsorHTML, buildPages, googleAds } from "../tools/pages.mjs";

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
test("with no publisher ID nothing of Google's is added", () => {
  assert.deepEqual(googleAds({ publisher: "", slot: "" }), { meta: "", script: "", unit: "", adsTxt: "" });
});
test("a publisher ID adds the ownership tag, the script and ads.txt; an ad shows only once there is a slot", () => {
  const id = "pub-1234567890123456", a = googleAds({ publisher: id });
  assert.equal(a.meta, `<meta name="google-adsense-account" content="ca-${id}">`);
  assert.equal(a.adsTxt, `google.com, ${id}, DIRECT, f08c47fec0942fa0\n`);
  assert.match(a.script, new RegExp(`client=ca-${id}"`));
  assert.equal(a.unit, "");
  assert.match(googleAds({ publisher: id, slot: "1234567890" }).unit, /Advertisements[\s\S]*data-ad-slot="1234567890"/);
});
test("a mistyped publisher ID or slot stops the build", () => {
  assert.throws(() => googleAds({ publisher: "ca-pub-1234567890123456" }), /publisher/);
  assert.throws(() => googleAds({ publisher: "", slot: "1234567890" }), /publisher/);
  assert.throws(() => googleAds({ publisher: "pub-1234567890123456", slot: 'x"' }), /slot/);
});
test("only the discover page gets Google's script", () => {
  const text = name => name === "discover.html" ? "<!--ADS_HEAD--><!--AD-->" : "";
  const pages = buildPages({ text, sponsor: {}, ads: { publisher: "pub-1234567890123456", slot: "1234567890" }, assets: {} });
  assert.match(pages["discover.html"], /adsbygoogle\.js[\s\S]*data-ad-slot/);
  assert.doesNotMatch(pages["privacy.html"], /google/);
});
