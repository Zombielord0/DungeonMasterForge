import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../src/app/04-storage.js", import.meta.url),"utf8");
const start = src.indexOf("const CLOUD_LISTS"), end = src.indexOf("const Cloud =",start);
const { defs, base, merge } = vm.runInNewContext(src.slice(start,end) + "\n({defs:CLOUD_LISTS,base:cloudListBase,merge:cloudListMerge})", {LS_KEY:"campaigns"});
const row = (id,name=id) => ({id,name});
const plain = x => JSON.parse(JSON.stringify(x));

for (const [key,def] of Object.entries(defs)) {
  test(`${key}: independent additions, edits and offline deletions converge`, () => {
    const before=def.make([row("deleted-remotely"),row("deleted-locally"),row("edited-locally"),row("edited-remotely")]);
    const local=def.make([row("deleted-remotely"),row("edited-locally","local"),row("edited-remotely"),row("new-local")]);
    const remote=def.make([row("deleted-locally"),row("edited-locally"),row("edited-remotely","remote"),row("new-remote")]);
    const r=plain(merge(def,local,remote,base(def,before)));
    assert.deepEqual(r.conflicts,[]);
    assert.deepEqual(plain(def.items(r.data)),[row("edited-locally","local"),row("edited-remotely","remote"),row("new-local"),row("new-remote")]);
  });
}
test("delete vs an actual concurrent edit is offered as a choice, not auto-restored or auto-discarded", () => {
  const d=defs.world, before=d.make([row("a"),row("b")]), local=d.make([row("b")]), remote=d.make([row("a","kept edit"),row("b")]), known=base(d,before);
  assert.deepEqual(plain(merge(d,local,remote,known).conflicts),["a"]);
  assert.deepEqual(plain(merge(d,local,remote,known).data.places),[row("b")]);
  assert.deepEqual(plain(merge(d,local,remote,known,false).data.places),[row("b"),row("a","kept edit")]);
});
test("legacy dirty browser with no baseline does not infer deletions", () => {
  const d=defs.npclib;
  assert.deepEqual(plain(merge(d,[row("a")],[row("b")],undefined).data),[row("a"),row("b")]);
});
test("the latest atlas and unrelated World place edit both survive, including an explicit atlas removal", () => {
  const d=defs.world, before={places:[row("p")],atlas:{seed:"old"}}, local={places:[row("p","edited")],atlas:{seed:"old"}};
  assert.deepEqual(plain(merge(d,local,{...before,atlas:{seed:"new"}},base(d,before)).data),{places:[row("p","edited")],atlas:{seed:"new"}});
  assert.deepEqual(plain(merge(d,local,{places:[row("p")]},base(d,before)).data),{places:[row("p","edited")]});
});
