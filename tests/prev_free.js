// node tests/prev_free.js -- a tight input's window counts the input before it as free to move (lib/difficulty.js prevFree;
// the showcase thread 2026-11-29: Jumper 71 -> 79 ms, Can't Let Go 50 -> 88, ToE2 33 -> 75 once the earlier jump may move).
// A made-up cube stretch over a spike floor: pillars 2 / 1x2 / 2 high; the solver's last jump reads 46 ms with the jump
// before it fixed, ~220 ms with that jump moved 16 ticks; the first jump (nothing before it) stays as it was.
const { GD: G0 } = require("../tools/io.js");
const GD = Object.assign({}, G0, require("../lib/difficulty.js"));
const objs = [], B = (x, y) => objs.push({ id: 1, x: x * 30 + 15, y: y * 30 + 15 });
for (let x = 10; x < 29; x++) objs.push({ id: 8, x: x * 30 + 15, y: 15 });
for (const [px, h, wd] of [[13, 2, 1], [18, 1, 2], [23, 2, 1]]) for (let k = 0; k < wd; k++) for (let y = 0; y < h; y++) B(px + k, y);
objs.push({ id: 1, x: 60 * 30, y: 15 });
const w = GD.makeWorld(objs), r = GD.solveAny(w);
let bad = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
ok(r.events && r.events.length >= 8, "the stretch solves (" + (r.events ? r.events.length : 0) + " events)");
const fixed = GD.measureWindows(w, r.events, { prevFree: false, cache: false });
const free = GD.measureWindows(w, r.events, { cache: false });
const t1 = fixed.find(a => a.ms < 60 && a.tick > fixed[0].tick), f1 = t1 && free.find(a => a.tick === t1.tick);
ok(!!t1, "a tight later jump with the earlier one fixed" + (t1 ? ` (${t1.ms.toFixed(0)} ms at ${t1.tick})` : ""));
ok(f1 && f1.ms >= 2 * t1.ms && f1.fixedMs === t1.ms && f1.prevShift, "with the earlier jump free it is 2x+ wider" + (f1 ? ` (${f1.ms.toFixed(0)} ms, earlier moved ${f1.prevShift})` : ""));
ok(free[0].ms === fixed[0].ms && free[0].fixedMs === undefined, "the first jump (nothing before it) unchanged");
ok(free.every((a, i) => a.ms >= fixed[i].ms), "no window gets narrower");
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
