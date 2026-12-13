#!/usr/bin/env node
// node tools/growpulse.js <level.gdlvl> [...]  -- growth pulses: deco scaled up and back down again and again (on the beat)
//
// Evgeni 2026-12-13 (RGB dream v21): "when i say pulsing i mean that object scale up and down" -- "lets do that general rule
// no just those grothw pulses on the whole level its very crude and no pattern like". Earlier (12-13, project memory): big
// objects all pulsing together to the song is an anti-pattern; soft scenes get soft effects, motion on small details, staggered.
//   GROW   one group scaled (2067) up and back 4+ times (a pulse train), with 30+ objects in it, or 3+ such trains starting
//          within the same beat (many groups growing together). Small details (under 30 objects) pulsing alone stay allowed.
//   BOB    a group of 30+ objects moved back and forth by small steps (under 12 units) 4+ times in a row: when that group is
//          a PART of each piece (the RGB dream v21 moved only the cloud puffs' highlights, the bodies stayed), every piece
//          reads as swelling and shrinking -- the same growth pulse with no scale trigger at all.
//   NATIVE GD's own music-pulsing objects (GDLM_PULSE_IDS): the bgart thread checked in GD (12-13) that circles 497 / 236 /
//          1764 do NOT pulse, so this stays empty unless a pulsing id is found.
// check(file) -> {issues, skipped} for tools/rules.js "grow pulse" (a soft rule: WARN).
"use strict";
const { readGdlvl } = require("./io.js");
// measured in GD (pulse lab, laptop 2026-12-13): these scale with the music by themselves; 1764 / 1765 / 222 / 1293 / 211 stay still
const NATIVE = new Set((process.env.GDLM_PULSE_IDS || "497,236,50,148,405").split(",").filter(Boolean).map(Number));
const BIG = 30, TRAIN = 4;

function scan(level) {
  const O = level.objects, size = new Map();
  for (const o of O) for (const g of String((o.props || {})[57] || "").split(".").filter(Boolean)) size.set(+g, (size.get(+g) || 0) + 1);
  const by = new Map();
  for (const o of O) if (o.id === 2067) { const p = o.props || {}, g = +p[51]; if (!g) continue;
    (by.get(g) || by.set(g, []).get(g)).push({ x: o.x, div: p[153] === "1" || p[154] === "1", k: Math.max(+p[150] || 1, +p[151] || 1) }); }
  const trains = [];
  for (const [g, ts] of by) { ts.sort((a, b) => a.x - b.x); const ups = ts.filter(t => !t.div && t.k > 1.001), downs = ts.filter(t => t.div);
    const n = Math.min(ups.length, downs.length); if (n >= TRAIN) trains.push({ g, n, size: size.get(g) || 0, x0: ts[0].x, x1: ts[ts.length - 1].x }); }
  const mv = new Map();
  for (const o of O) if (o.id === 901) { const p = o.props || {}, g = +p[51]; if (!g || p[100] || p[101] || p[58] || p[59]) continue;
    const dx = +p[28] || 0, dy = +p[29] || 0; if (!dx && !dy) continue; (mv.get(g) || mv.set(g, []).get(g)).push({ x: o.x, dx, dy }); }
  const bobs = [];
  for (const [g, ms] of mv) { if ((size.get(g) || 0) < BIG) continue; ms.sort((a, b) => a.x - b.x); let run = 1, best = 1, at = ms[0].x;
    for (let i = 1; i < ms.length; i++) { const a = ms[i - 1], b = ms[i], small = Math.hypot(b.dx, b.dy) < 12;
      if (small && Math.sign(a.dx) === -Math.sign(b.dx) && Math.sign(a.dy) === -Math.sign(b.dy)) { run++; if (run > best) { best = run; } } else { run = 1; at = b.x; } }
    if (best >= TRAIN) bobs.push({ g, n: best, size: size.get(g), x0: at }); }
  const issues = [];
  for (const b of bobs) issues.push(`BOB: group ${b.g} (${b.size} objects) moved back and forth ${b.n} times from block ${(b.x0 / 30) | 0} (a part of each piece bobbing reads as the pieces growing and shrinking)`);
  for (const t of trains.filter(t => t.size >= BIG))
    issues.push(`GROW: group ${t.g} (${t.size} objects) scaled up and back ${t.n} times, blocks ${(t.x0 / 30) | 0}-${(t.x1 / 30) | 0} (Evgeni 2026-12-13: "grothw pulses on the whole level its very crude")`);
  const small = trains.filter(t => t.size < BIG).sort((a, b) => a.x0 - b.x0);
  for (let i = 0; i < small.length; i++) { const tog = small.filter(t => Math.abs(t.x0 - small[i].x0) < 60);
    if (tog.length >= 3 && small[i] === tog[0]) issues.push(`GROW: ${tog.length} groups pulse in size together from block ${(small[i].x0 / 30) | 0} (stagger them or use light, not scale)`); }
  if (NATIVE.size) { const n = O.filter(o => NATIVE.has(o.id)).length; if (n >= BIG) issues.push(`NATIVE: ${n} objects GD pulses with the music by itself (ids ${[...NATIVE].join(", ")})`); }
  return { issues, trains, bobs };
}
function check(file) { return scan(readGdlvl(file).level); }
module.exports = { scan, check, NATIVE };
if (require.main === module) {
  const files = process.argv.slice(2); if (!files.length) { console.log("usage: node tools/growpulse.js <level.gdlvl> [...]"); process.exit(1); }
  for (const f of files) { const r = check(f); console.log(`${f}: ${r.issues.length ? r.issues.length + " issue(s)" : "ok"}`); for (const i of r.issues) console.log("  " + i); }
}
