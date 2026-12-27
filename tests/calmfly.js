// node tests/calmfly.js -- lib/calmfly.js: a twitchy flight is flown again with few inputs, the same way through (2 s)
"use strict";
const { GD } = require("../tools/io.js"); Object.assign(GD, require("../lib/natural.js"));
const CF = require("../lib/calmfly.js"), FH = require("../lib/flyhand.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
// a ship tunnel between two block rows, open in the middle, with a pillar from below and one from above
const objects = [{ id: 13, x: 75, y: 45 }];
for (let c = 9; c < 44; c++) objects.push({ id: 1, x: c * 30 + 15, y: 15 }, { id: 1, x: c * 30 + 15, y: 285 });
for (const y of [45, 75, 105]) objects.push({ id: 1, x: 18 * 30 + 15, y });
for (const y of [255, 225, 195]) objects.push({ id: 1, x: 30 * 30 + 15, y });
const w = GD.playWorld(GD.makeWorld(objects, {})), tick = [];
// the twitchy pilot: looks every 6 ticks at where he should be and corrects with a jab
const s = GD.startState(w); let on = false;
while (!s.dead && !s.done && s.tick < 4000) {
  let want = on; if (s.mode === "ship" && s.tick % 6 === 0) { const c = s.x / 30, y = c > 11 && c < 21 ? 195 : c >= 21 && c < 33 ? 100 : 150; want = s.y + s.vy * 14 < y; }
  if (want !== on) tick.push({ tick: s.tick, type: want ? "press" : "release" });
  GD.step(w, s, { press: want && !on, held: want }); on = want;
}
const before = GD.run(w, tick); ok(before.done, `the twitchy pilot clears (${tick.filter(e => e.type === "press").length} presses)`);
const a = CF.stretches(GD, w, tick)[0]; ok(a.mode === "ship" && a.short > 10, `${a.short} legs under 100 ms`);
const r = CF.calmAll(GD, w, tick, { hand: FH }), after = GD.run(w, r.events), z = CF.stretches(GD, w, r.events)[0];
ok(after.done, "the calm flight clears"); ok(z.short === 0 && z.presses <= 6, `${z.presses} presses, ${z.short} short legs`);
ok(r.done.length === 1 && r.done[0].hand[1] <= r.done[0].hand[0] + 0.1, `a hand dies ${r.done.length ? r.done[0].hand.join(" -> ") : "?"}`);
ok(!CF.calm(GD, w, r.events, { from: z.from, to: z.to }), "a calm flight stays as it is");
// a wave in a straight tube 4 blocks high, flown with few clicks from wall to wall: more clicks in the middle are the easier way
const tube = [{ id: 660, x: 75, y: 45 }]; for (let c = 8; c < 44; c++) tube.push({ id: 1, x: c * 30 + 15, y: 15 }, ...[165, 195, 225, 255, 285].map(y => ({ id: 1, x: c * 30 + 15, y })));
const v = GD.playWorld(GD.makeWorld(tube, {})), wide = [], q = GD.startState(v); let up = false;
while (!q.dead && !q.done && q.tick < 4000) { const want = up ? q.y < 144 : q.y < 35; if (want !== up) wide.push({ tick: q.tick, type: want ? "press" : "release" }); GD.step(v, q, { press: want && !up, held: want }); up = want; }
const run0 = GD.run(v, wide); ok(run0.done, `wall to wall clears (${wide.length} inputs)`);
const zz = CF.stretches(GD, v, wide)[0], e = CF.ease(GD, v, wide, { from: zz.from, to: zz.to, hand: FH, debug: process.argv[2] ? console.log : null });
if (process.argv[2]) console.log(zz, FH.rate(GD, v, run0, { mode: "wave", a: zz.from, b: zz.to, events: wide, trials: 12 }).mean);
ok(e && e.now < e.was / 2 && GD.run(v, e.events).done, e ? `with room: a hand dies ${e.was} -> ${e.now}, presses ${e.presses.join(" -> ")}` : "no roomier flight found");
ok(!e || !CF.ease(GD, v, e.events, { from: zz.from, to: zz.to, hand: FH, floor: 0.1 }), "a roomy flight stays as it is");
process.exit(bad ? 1 : 0);
