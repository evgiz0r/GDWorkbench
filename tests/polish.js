// node tests/polish.js  -- checks for tools/polish.js (POLISH.md), ~35 s
// 1. a cube tap (press + release next tick) is one input, a dash hold is a press and a release
// 2. a tap's window is measured with its press and release moving together: both ends clear, one tick past them dies
// 3. the read + deco passes add only objects without collision, and the level still solves
const assert = require("assert");
const { GD, readGdlvl } = require("../tools/io.js");
const P = require("../tools/polish.js");

const L = readGdlvl(__dirname + "/../examples/cube_timings.gdlvl");
const w = GD.makeWorld(L.level.objects, L.level.header);
const r = GD.solveAny(w);
assert(r.ok, "cube timings solves");
const ev = r.events.slice().sort((a, b) => a.tick - b.tick);
const ins = P.inputs(ev);
const taps = ins.filter(i => i.type === "tap").length, pairs = ev.filter((e, i) => e.type === "press" && ev[i + 1] && ev[i + 1].tick - e.tick <= 4).length;
assert(taps >= 5 && taps === pairs, `every press let go within a frame (4 ticks) is one tap: ${taps} of ${pairs}`);
assert(ins.some(i => i.type === "press") && ins.some(i => i.type === "release"), "the dash orb hold is a press and a release");
const path = GD.run(w, ev).path;
// a tap's window: the press and its release move together; every shift inside clears, one tick past either end dies
const tapAt = ins.map((i, k) => k).filter(k => ins[k].type === "tap");
let checked = 0;
for (const k of tapAt) {
  const win = P.windowOf(w, ev, ins, k); if (!win || win.bounded) continue;
  const at = d => P.clears(w, ev.map((e, j) => ins[k].idx.includes(j) ? { ...e, tick: e.tick + d } : e)), t0 = ev[ins[k].idx[0]].tick;
  assert(at(win.lo - t0) && at(win.hi - t0) && !at(win.lo - t0 - 1) && !at(win.hi - t0 + 1), `the window of the tap at block ${(path[ins[k].tick].x / 30).toFixed(1)}: ${win.ms} ms`);
  checked++;
}
assert(checked >= 4, "windows of at least 4 taps, got " + checked);
console.log("ok  inputs and windows");

const res = P.polish(__dirname + "/../examples/cube_timings.gdlvl", { passes: ["read", "deco"] });
const before = new Set(L.level.objects.map(o => o.id + "," + o.x + "," + o.y));
const added = res.objs.filter(o => !before.has(o.id + "," + o.x + "," + o.y));
const solidOrHazard = added.filter(o => ["hazard", "orb", "pad", "mode", "gravity", "speed"].includes(GD.objInfo(o.id).kind));
assert.strictEqual(solidOrHazard.length, 0, "read/deco add no gameplay objects");
assert(res.r1.ok, "still solves after read + deco");
assert(res.log.some(l => l.pass === "read" && !l.kept), "indicators added");
console.log(`ok  read + deco: ${added.length} objects added or reskinned, still solves`);
