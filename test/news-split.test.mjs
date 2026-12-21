// The What's new split (tools/news-split.mjs): the newest entries stay in the app's code, the rest go to the archive.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { splitNews, NEWS_RECENT } from "../tools/news-split.mjs";

const entry = n => `  { id:"n${n}", date:"2026-01-01", title:"T${n}",\n    items:["one <b> ${n}"], go:"home" },`;
const file = (entries, eol = "\n") => ["/* note */", "", "const NEWS = [", ...entries, "];", "const AFTER = 1;", "function f() { return NEWS.length; }"].join("\n").replace(/\n/g, eol);
const listOf = text => JSON.parse(vm.runInNewContext(text + "\nJSON.stringify(NEWS)")); /* plain copies: the list comes from another context */

test("the real list splits into the newest entries and an archive, with nothing lost", () => {
  const src = readFileSync(new URL("../src/app/18-news.js", import.meta.url), "utf8");
  const { text, archive } = splitNews(src);
  assert.equal(text.split("\n").length, src.replace(/\r\n/g, "\n").split("\n").length, "the line count is kept");
  const from = text.indexOf("const NEWS = [\n"), recent = vm.runInNewContext(text.slice(from + 13, text.indexOf("\n];", from) + 2));
  assert.equal(recent.length, NEWS_RECENT);
  assert.ok(archive.length > 100);
  const ids = [...recent, ...archive].map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("a small list keeps its order and line count", () => {
  const src = file([1, 2, 3, 4, 5].map(entry));
  const { text, archive } = splitNews(src, 2);
  assert.deepEqual(listOf(text).map(x => x.id), ["n1", "n2"]);
  assert.deepEqual(archive.map(x => x.id), ["n3", "n4", "n5"]);
  assert.equal(text.split("\n").length, src.split("\n").length);
  assert.ok(!text.includes("<b>"), "a < in entry text is written as an escape");
  assert.equal(listOf(text)[0].items[0], "one <b> 1");
});

test("Windows line endings (CRLF) split the same way", () => {
  const { text, archive } = splitNews(file([1, 2, 3].map(entry), "\r\n"), 1);
  assert.deepEqual(listOf(text).map(x => x.id), ["n1"]);
  assert.deepEqual(archive.map(x => x.id), ["n2", "n3"]);
});

test("mistakes in the list stop the build instead of switching the split off", () => {
  assert.throws(() => splitNews(file([entry(1), entry(1)])), /share the id "n1"/);
  assert.throws(() => splitNews(file([`  { id:"a", date:"d", title:"t", items:["x"], extra:1 },`])), /doesn't know: extra/);
  assert.throws(() => splitNews(file([`  { id:"a", date:"d", title:"t", items:[1] },`])), /plain text/);
  assert.throws(() => splitNews(file([`  { id:"a", date:"d", title:"t", items:["x"], go:'x"y' },`])), /tab's name/);
  assert.throws(() => splitNews("const OTHER = 1;"), /couldn't find the NEWS list/);
  /* the file parses, but the list refers to something that only exists when the app runs */
  assert.throws(() => splitNews(file([`  { id:"a", date:"d", title:laterName, items:["x"] },`])), /must be plain entries/);
});

test("a syntax error in the file is left for the build's own check, which names the line", () => {
  const src = file([`  { id:"a", date:"d", title:"t" items:["x"] },`]);
  assert.deepEqual(splitNews(src), { text: src, archive: [] });
});
