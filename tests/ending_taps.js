// Usage: node tests/ending_taps.js
// Inputs after a run is done (a story level's ending taps, GDLM 95) have no timing window: the beat report
// (lib/sync.js pressWindows) and the window measure (lib/difficulty.js measureWindows) skip them instead of
// crashing. Before the fix make.js crashed in the beat report, and with no windows saved the prejump check
// fell back to a full solve of the whole level (90+ min, 2026-12-01).
const assert = require("assert");
const GD = require("../tools/io.js").GD; Object.assign(GD, require("../lib/sync.js"), require("../lib/difficulty.js"));
const objs = [];
for (let c = 12; c <= 30; c += 6) objs.push({ id: 8, x: c * 30 + 15, y: 15 });   // a few spikes on the ground
const w = GD.makeWorld(objs, {});
const r = GD.solveAny(w); assert(r.ok, "the little level solves");
const end = GD.run(w, r.events).path.length;
const ev = r.events.concat([{ type: "press", tick: end + 50 }, { type: "release", tick: end + 52 }]);
const pw = GD.SYNC.pressWindows(w, ev);
assert(pw && pw.windows.length === r.events.filter(e => e.type === "press").length, "beat report: the ending tap gets no window");
const ms = GD.measureWindows(w, ev, {});
assert(ms.every(a => a.tick < end), "window measure: no window past the end");
console.log("ok: ending taps have no window (" + pw.windows.length + " presses measured)");
