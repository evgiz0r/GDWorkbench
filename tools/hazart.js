#!/usr/bin/env node
// node tools/hazart.js <level.gdlvl ...>
//   -> HAZARD DRAWINGS THAT MOVE AWAY FROM THEIR HITBOX (Evgeni 2026-12-14 on RainbowRoad v19: "still some rotating saws or something
//      on the screen during flying - bug"; v12: "triangles flying around not where they are from"). A spike or saw redrawn as deco
//      (tools/minimal.js, spikedesign.js) must stay on its hitbox: the build-in reveal moved whole chunks -- turning saws included --
//      in from below / above at the view's edge, which a flying camera shows in full.
//   Hazard art = a deco piece (not a trigger, not itself a hazard) whose centre lies within a hazard's drawn size of its centre.
//   MOVES = a move trigger (901, ...) aims at a group holding 3+ pieces of hazard art (a lone weather particle passing is not)
//   -- a move trigger (901, not a lock to player / camera, a real offset) aims at a group holding hazard art while the hazard
//   itself is not in that group. One line per trigger, with the hazards it pulls the drawing off.
//   A rotate trigger (1346) turning a saw's drawing about its own hub is fine (it stays on the hitbox).
//   check(objects) -> [{x, group, pieces, hazards, block}]; in tools/rules.js ("hazard art moves").
"use strict";
const { GD } = require("./io.js");
const TRIG = new Set([899, 901, 1006, 1007, 1049, 1268, 1346, 1347, 1585, 1595, 1611, 1616, 1811, 1812, 1813, 1814, 1815, 1816, 1817, 1912, 1913, 1914, 1916, 1917, 1931, 1932, 1934, 1935, 2015, 2062, 2066, 2067, 2899, 2900, 2903, 2904, 2905, 2907, 2909, 2910, 2911, 2912, 2913, 2914, 2915, 2916, 2917, 2919, 2920, 2921, 2922, 2923, 2924, 2925, 3006, 3007, 3008, 3009, 3010, 3011, 3012, 3013, 3014, 3015, 3016, 3017, 3018, 3019, 3020, 3021, 3022, 3023, 3024, 3029, 3030, 3031, 3600, 3602, 3603, 3604, 3605, 3606, 3607, 3608, 3609, 3612, 3613, 3614, 3615, 3617, 3618, 3619, 3620, 3640, 3641, 3642, 3643, 3660, 3661, 3662]);
const groupsOf = o => String((o.props || {})[57] || "").split(".").filter(Boolean).map(Number);
function check(objects) {
  const hz = [], deco = [];
  for (const o of objects) {
    if (TRIG.has(o.id)) continue;
    const info = GD.objInfo(o.id) || {};
    if (info.kind === "hazard") { const s = Math.abs(+((o.props || {})[32] || 1)), h = info.hit ? Math.max(info.hit.w || 0, info.hit.h || 0) : 12;
      hz.push({ o, x: o.x, y: o.y, r: Math.max(15, (info.r || h / 2) * s, 15 * s), g: new Set(groupsOf(o)) }); }
    else if (groupsOf(o).length) deco.push(o);
  }
  if (!hz.length) return [];
  const cell = new Map(), key = (x, y) => Math.floor(x / 90) + "," + Math.floor(y / 90);
  for (const h of hz) { const k = key(h.x, h.y); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(h); }
  const hazOf = o => { const cx = Math.floor(o.x / 90), cy = Math.floor(o.y / 90); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const h of cell.get((cx + i) + "," + (cy + j)) || []) if (Math.hypot(h.x - o.x, h.y - o.y) <= h.r * 1.05) return h; return null; };
  const byGroup = new Map();   // group -> {pieces, hazards (art pulled off)}
  for (const o of deco) { const h = hazOf(o); if (!h) continue;
    const big = 15 * Math.max(Math.abs(+((o.props || {})[32] || 1)), Math.abs(+((o.props || {})[128] || 0)), Math.abs(+((o.props || {})[129] || 0))); if (big > h.r * 2) continue;   // (a big background shape whose centre falls by a spike is not its drawing)
    for (const g of groupsOf(o)) { if (h.g.has(g)) continue; if (!byGroup.has(g)) byGroup.set(g, { pieces: 0, hazards: new Set() }); const b = byGroup.get(g); b.pieces++; b.hazards.add(h); } }
  const out = [];
  for (const t of objects) { if (t.id !== 901 || !t.props) continue;
    const g = +t.props[51], b = byGroup.get(g); if (!b || b.pieces < 3) continue;   // (a lone particle drifting past a spike is weather, not its drawing)
    const p = t.props; if (+p[58] || +p[59] || +p[141] || +p[142] || +p[100] || +p[101] || +p[71]) continue;   // locks / move to target: other machinery
    const dx = +(p[28] || 0), dy = +(p[29] || 0); if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    out.push({ x: Math.round(t.x), block: +(t.x / 30 - 0.5).toFixed(1), group: g, dx, dy, pieces: b.pieces, hazards: b.hazards.size }); }
  return out;
}
module.exports = { check };
if (require.main === module) {
  const files = process.argv.slice(2).filter(a => a.endsWith(".gdlvl"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level.objects); bad += r.length;
    console.log(`${L.name}: ${r.length ? r.length + " move trigger(s) pull hazard drawings off their hitbox (" + r.reduce((s, q) => s + q.hazards, 0) + " hazard-times)" : "every hazard drawing stays on its hitbox"}`);
    for (const q of r.slice(0, 10)) console.log(`   MOVES block ${q.block}: group ${q.group} by (${q.dx}, ${q.dy}) -- ${q.pieces} piece(s) of ${q.hazards} hazard(s)`); }
  process.exit(bad ? 2 : 0);
}
