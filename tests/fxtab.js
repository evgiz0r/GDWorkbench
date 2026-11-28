// node tests/fxtab.js -- the catalogue's Effects tab data (tools/fxtab.js): every effect of tools/effects.js is in it, on a
// structure the zero-press run clears, each with its objects / triggers and a fire time per trigger; and the notequeue reads
// the tab's notes and ratings.
"use strict";
const assert = require("assert");
const FX = require("../tools/effects.js"), d = require("../tools/fxtab.js").build(), NQ = require("../tools/notequeue.js");
assert.deepStrictEqual(d.effects.filter(e => e.kind !== "blocks").map(e => e.name).sort(), Object.keys(FX.doc).sort(), "every effect has a card");
assert(d.path.length > d.dur * d.fps * 0.95, "the structure's run lasts the whole preview");
assert(d.play.some(q => q.id === 35) && d.play.some(q => q.id === 1), "pads and blocks in the structure");
// the block light styles (tools/blockfx.js) as cards too, with cells and take-offs to light
{ const src = require("fs").readFileSync(require("path").join(__dirname, "../tools/blockfx.js"), "utf8"), w = {}; new Function("window", src)(w);
  const styles = Object.keys(w.BlockFX.FXS).filter(k => w.BlockFX.FXS[k].light).sort();
  assert.deepStrictEqual(d.effects.filter(e => e.kind === "blocks").map(e => e.name).sort(), styles, "every block light style has a card");
  assert(d.blocks.cells.length > 100 && d.blocks.taps.length >= 2, "blocks to light and jumps for 'on the jumps'"); }
for (const e of d.effects.filter(e => e.kind !== "blocks")) {
  assert(e.objs.length + e.trig.length > 0, e.name + ": something to show");
  for (const t of e.trig) assert(t.length === 4 && t[3] >= 0 && t[3] <= d.dur + 1, e.name + ": trigger fire time " + t);
  for (const o of e.objs) for (const g of o.g || []) assert(Number.isInteger(g), e.name + ": group ids");
}
const q = NQ.open({ fxrating: [{ _id: "ring", key: "ring", score: 7, at: "2026-11-28T10:00:00Z" }], fxnotes: [{ _id: "ring", part: "fx:ring", note: "nice", at: "2026-11-28T10:00:01Z" }], claudestatus: [] });
assert.deepStrictEqual(q.map(n => n.part), ["fx:ring:rating", "fx:ring"]);
assert.strictEqual(NQ.open({ fxrating: [{ _id: "ring", key: "ring", score: 7, at: "2026-11-28T10:00:00Z" }], claudestatus: [{ part: "fx:ring", at: "2026-11-28T11:00:00Z" }] }).length, 0, "a fx: answer closes the rating");
console.log(`ok: ${d.effects.length} effects on the small structure`);
