// node tests/landskip.js [level.gdlvl ...]  -- tools/landskip.js tries each press a little early and late from the route's own state and
// stops once it is back on the route; this plays every try whole, from the first tick, and wants the same findings. ~10 s.
"use strict";
const path = require("path"), { GD, readGdlvl } = require("../tools/io.js"), { landings } = require("../tools/landskip.js"), { routeOf } = require("../tools/autoclose.js");
const GROUND = new Set(["cube", "robot", "ball", "spider"]), cell = s => s.grounded && s.snapCy != null && s.snapCy > 0 ? s.snapCx + "," + s.snapCy : null;
function whole(level, events, SH = 48) {
  const w = GD.playWorld(GD.makeWorld(level.objects, level.header)), ev = events.filter(e => typeof e === "object").slice().sort((a, b) => a.tick - b.tick);
  const P = GD.run(w, ev).path, stood = [...new Set(P.map(cell).filter(Boolean))].map(c => c.split(",").map(Number)), memo = new Map(), found = new Map();
  const planned = c => { if (!memo.has(c)) { const [x, y] = c.split(",").map(Number); memo.set(c, stood.some(q => q[1] === y && Math.abs(q[0] - x) <= 90)); } return memo.get(c); };
  for (let i = 0; i < ev.length; i++) {
    if (ev[i].type !== "press" || !GROUND.has((P[Math.min(ev[i].tick, P.length - 1)] || {}).mode)) continue;
    const rel = ev.findIndex((r, j) => j > i && r.type === "release");
    for (let d = -SH; d <= SH; d += 4) {
      const t = ev[i].tick + d; if (!d || t < 1) continue;
      const r = GD.run(w, ev.map((e, j) => j === i || j === rel ? { ...e, tick: e.tick + d } : e).sort((a, b) => a.tick - b.tick)), Q = r.path;
      const k = Q.findIndex((s, n) => n >= t && cell(s) && !planned(cell(s)));
      if (k < 0 || Q.length - 1 - k < 120) continue;
      const kind = !r.dead && Q[Q.length - 1].done ? "SKIP" : "LAND", c = cell(Q[k]), was = found.get(c);
      if (!was || (kind === "SKIP" && was.kind !== "SKIP")) found.set(c, { kind, shift: d });
    }
  }
  return [...found].map(([c, q]) => `${c} ${q.kind} ${q.shift}`).sort();
}
let bad = 0;
const files = process.argv.slice(2).length ? process.argv.slice(2) : ["gdlm_99_thumper_jumper", "gdlm_44_hellgate_short", "gdlm_79_dual_lab"].map(n => path.join(__dirname, "..", "levels", n + ".gdlvl"));
for (const f of files) {
  const L = readGdlvl(f), ev = routeOf(f, L.levelStr); if (!ev) { console.log("--   " + path.basename(f) + ": no route"); continue; }
  const t0 = Date.now(), a = landings(L.levelStr, ev), t1 = Date.now(), b = whole(L.level, ev), t2 = Date.now();
  const same = JSON.stringify(a.list.map(q => `${q.x},${q.y} ${q.kind} ${q.shift}`).sort()) === JSON.stringify(b); if (!same) bad++;
  console.log(`${same ? "ok  " : "FAIL"} ${path.basename(f)}: ${a.presses} presses, ${a.list.length} landing(s), ${((t1 - t0) / 1000).toFixed(1)} s against ${((t2 - t1) / 1000).toFixed(1)} s whole`);
  if (!same) console.log("     " + JSON.stringify(a.list.map(q => `${q.x},${q.y} ${q.kind} ${q.shift}`).sort()) + "\n     " + JSON.stringify(b));
}
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
