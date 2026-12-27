// node tests/roomyline.js -- lib/roomyline.js + tools/roomy.js: a hard timing is left for the easy line right beside it (an orb taken) (5 s)
"use strict";
const { GD } = require("../tools/io.js"); Object.assign(GD, require("../lib/natural.js"));
const RL = require("../lib/roomyline.js"), RM = require("../tools/roomy.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
// three spikes in a row: over them in one jump by a tick or two, or by a jump and the orb above the middle one, whenever
const level = (orb, more = []) => { const o = [21, 22, 23].map(c => ({ id: 8, x: c * 30 + 15, y: 15 })); o.push(orb, { id: 1, x: 45 * 30 + 15, y: 15 }, { id: 1, x: 60 * 30, y: 315 }, ...more); return GD.playWorld(GD.makeWorld(o, {})); };
const jump = t => [{ tick: t, type: "press" }, { tick: t + 14, type: "release" }];
function tightRoute(w) {   // the one jump over all three, then the block at 45
  const second = [980, 960, 1000, 940].flatMap(jump).slice(0, 2);
  for (let t = 380; t < 520; t++) for (let u = 900; u < 1100; u += 20) { const ev = jump(t).concat(jump(u)); if (GD.run(w, ev).done) return ev; }
  return second;
}
const still = { id: 36, x: 20.5 * 30, y: 90 };
for (const [name, w] of [["an orb that stands", level(still)],
  ["an orb a trigger has moved there", level({ id: 36, x: still.x, y: 390, props: { 57: "5" } }, [{ id: 901, x: 45, y: 500, props: { 28: "0", 29: "-300", 10: "0.1", 51: "5" } }])]]) {
  const ev = tightRoute(w), r = GD.run(w, ev); ok(r.done, name + ": the tight route clears");
  const room = RL.roomOf(GD, w, ev)[0], low = Math.min(room.early, room.late); ok(low < 7, `its jump has ${room.early} / ${room.late} ticks`);
  const q = RM.check(GD, w, ev, { fix: true }), z = GD.run(w, q.events), after = RL.roomOf(GD, w, q.events, { to: ev[2].tick - 30 });
  ok(z.done, "the easy line clears"); ok(after.length === 2, `${after.length} presses: the orb is taken`);
  ok(after.every(x => Math.min(x.early, x.late) > low + 2), "each with more room: " + after.map(x => `${x.early}/${x.late}`).join(" "));
  ok(JSON.stringify(RM.check(GD, w, q.events, { fix: true }).events) === JSON.stringify(q.events), "an easy line stays as it is");
}
// tools/tapcentre.js: a whole click a tick from its death goes to the middle of its room, and stays there
{ const TC = require("../tools/tapcentre.js"), w = level(still, []), ev = tightRoute(level({ id: 1, x: 900, y: 600 })), base = RM.check(GD, w, ev, { fix: true }).events, i = base.length - 2;
  let v = base; for (let d = 1; d < 80; d++) { const q = base.map((e, k) => ({ ...e, tick: e.tick + (k >= i ? d : 0) })); if (!GD.run(w, q).done) break; v = q; }
  const was = TC.rooms(GD, w, v), q = TC.centre(GD, w, v); ok(was.length > 0 && was.some(x => x.i === i && x.late === 0), "a click on its last tick is seen: " + was.map(x => `-${x.early} +${x.late}`).join(" "));
  ok(q.moved > 0 && GD.run(w, q.events).done && !TC.rooms(GD, w, q.events).some(x => x.i === i), "moved to where it has room");
  ok(TC.centre(GD, w, q.events).moved === 0, "and left alone there"); }
process.exit(bad ? 1 : 0);
