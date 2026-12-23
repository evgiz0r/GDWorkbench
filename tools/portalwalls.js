// node tools/portalwalls.js <level.gdlvl> [...] [--json]
//   -> stacked portal walls: columns of portals and runs of them close together (Evgeni / the Hellgate thread, 2026-11-28:
//      GDLM 44 v13 ~52-56 s has walls of 12 portals each, four of them in four columns -- cube, gravity, size, speed).
//      The official levels put a mode change in ONE portal (a few stacked only where the band is open), and a speed /
//      gravity portal beside it at most. Two findings:
//        TALL  a column with more than MAX_TALL portals of one kind (the wall over the whole height)
//        STACK more than MAX_RUN portal columns within RUN_GAP blocks of each other (portals stacked side by side)
//        SPREAD one change made of portals spread over more than MAX_SPREAD units (Evgeni 2026-11-29 on the full Hellgate: "the
//              2 portals can be even closer together, dont need to waste spot for the double portal"): a gate's mode, gravity
//              and speed portals belong together, overlapping, not a column apart
//   Soft rule: score.js gate "portalwalls" (WARN), never a FAIL; a level may break it with a stated reason.
"use strict";
const MAX_TALL = 4, MAX_RUN = 2, RUN_GAP = 3, MAX_SPREAD = 30;
// mode, gravity, size, speed, mirror, dual portals (lib/objects.js)
const PORTALS = new Set([12, 13, 47, 111, 660, 745, 1331, 1933, 10, 11, 2926, 99, 101, 200, 201, 202, 203, 1334, 45, 46, 286, 287]);

function walls(objects) {
  const cols = new Map();
  for (const o of objects) if (PORTALS.has(o.id) && String((o.props || {})["135"]) !== "1") {   // (hidden catch copies, tools/gatecatch.js, are no wall anyone sees)
    const k = Math.round(o.x);
    if (!cols.has(k)) cols.set(k, new Map());
    const m = cols.get(k); m.set(o.id, (m.get(o.id) || 0) + 1);
  }
  const xs = [...cols.keys()].sort((a, b) => a - b), out = [];
  for (const x of xs) for (const [id, n] of cols.get(x)) if (n > MAX_TALL) out.push({ kind: "TALL", x, id, n });
  // runs of columns within RUN_GAP blocks
  let run = [];
  const flush = () => { if (run.length > MAX_RUN) out.push({ kind: "STACK", x: run[0], x1: run[run.length - 1], n: run.length, ids: run.map(x => [...cols.get(x).keys()].join("/")) }); run = []; };
  for (const x of xs) { if (run.length && x - run[run.length - 1] > RUN_GAP * 30) flush(); run.push(x); }
  flush();
  // a gate: portals of different kinds within RUN_GAP blocks; spread past MAX_SPREAD units
  let g = [];
  const gflush = () => { if (g.length > 1 && g[g.length - 1] - g[0] > MAX_SPREAD) { const ids = new Set(); for (const x of g) for (const id of cols.get(x).keys()) ids.add(id); if (ids.size > 1) out.push({ kind: "SPREAD", x: g[0], x1: g[g.length - 1], n: ids.size, span: g[g.length - 1] - g[0] }); } g = []; };
  for (const x of xs) { if (g.length && x - g[g.length - 1] > RUN_GAP * 30) gflush(); g.push(x); }
  gflush();
  return out.sort((a, b) => a.x - b.x);
}
module.exports = { walls, MAX_TALL, MAX_RUN, RUN_GAP, MAX_SPREAD };

if (require.main === module) {
  const { GD, readGdlvl } = require("./io.js");
  const a = process.argv.slice(2), json = a.includes("--json");
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) {
    const lv = GD.parseLevel(readGdlvl(f).levelStr), w = walls(lv.objects);
    if (json) { console.log(JSON.stringify({ file: f, walls: w })); continue; }
    const tall = w.filter(q => q.kind === "TALL").length, st = w.filter(q => q.kind === "STACK").length, sp = w.filter(q => q.kind === "SPREAD").length;
    console.log(`${f}: ${tall} tall wall(s), ${st} stack(s), ${sp} spread gate(s)` + (w.length ? "" : " -- ok"));
    for (const q of w) console.log(q.kind === "SPREAD" ? `  SPREAD blocks ${(q.x / 30).toFixed(1)}-${(q.x1 / 30).toFixed(1)}: ${q.n} portal kinds of one change spread over ${q.span} units (max ${MAX_SPREAD}: overlap them)` : q.kind === "TALL" ? `  TALL  block ${(q.x / 30).toFixed(1)}: ${q.n} portals ${q.id} in one column (max ${MAX_TALL})`
      : `  STACK blocks ${(q.x / 30).toFixed(1)}-${(q.x1 / 30).toFixed(1)}: ${q.n} portal columns side by side (${q.ids.join(", ")}; max ${MAX_RUN} within ${RUN_GAP} blocks)`);
  }
}
