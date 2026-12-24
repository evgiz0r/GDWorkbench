// node tests/one_run.js -- the quick "is there one run that lives" search (lib/difficulty.js findsOne, 2026-12-23) only ever
// makes a timing window wider, never narrower, than the search that plays every run side by side: each of its yeses is a run
// the sim played to the end. Compared on the cube stretch of prev_free.js and on
// three short built levels with their saved routes.
const { GD: G0 } = require("../tools/io.js"), GD = Object.assign({}, G0, require("../lib/difficulty.js"));
const path = require("path"), { readGdlvl } = require("../tools/io.js"), S = require("../tools/solutions.js");
let bad = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const cpu = f => { const a = process.cpuUsage(), r = f(), b = process.cpuUsage(a); return [r, (b.user + b.system) / 1000]; };
let slow = 0, quick = 0;
function both(name, w, events) {
  const [a, ta] = cpu(() => GD.measureWindows(w, events, { cache: false, oneRun: false })), [b, tb] = cpu(() => GD.measureWindows(w, events, { cache: false }));
  slow += ta; quick += tb;
  const narrower = a.filter((q, i) => !b[i] || b[i].tick !== q.tick || b[i].ms < q.ms - 0.01).length, wider = a.filter((q, i) => b[i] && b[i].ms > q.ms + 0.01).length;
  ok(a.length > 0 && a.length === b.length && !narrower, `${name}: ${a.length} inputs, ${narrower} narrower, ${wider} wider (${Math.round(ta)} -> ${Math.round(tb)} ms)`);
}
const objs = [], B = (x, y) => objs.push({ id: 1, x: x * 30 + 15, y: y * 30 + 15 });
for (let x = 10; x < 29; x++) objs.push({ id: 8, x: x * 30 + 15, y: 15 });
for (const [px, h, wd] of [[13, 2, 1], [18, 1, 2], [23, 2, 1]]) for (let k = 0; k < wd; k++) for (let y = 0; y < h; y++) B(px + k, y);
objs.push({ id: 1, x: 60 * 30, y: 15 });
{ const w = GD.makeWorld(objs), r = GD.solveAny(w); both("cube over pillars", w, r.events); }
for (const f of ["gdlm_44_hellgate_short", "gdlm_131_flow_lab", "gdlm_80_hellgate_chase"]) {
  const { levelStr } = readGdlvl(path.join(__dirname, "..", "levels", f + ".gdlvl")), L = GD.parseLevel(levelStr), sol = S.get(levelStr, true);
  if (!sol) { ok(false, f + ": no saved route"); continue; }
  both(f, GD.playWorld(GD.makeWorld(L.objects, L.header)), sol.events || sol);
}
ok(quick < slow, `the quick search is the cheaper one (${Math.round(slow)} -> ${Math.round(quick)} ms)`);
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
