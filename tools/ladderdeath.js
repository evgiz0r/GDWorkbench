// node tools/ladderdeath.js <id.route ...> | --route run15 [--all]   (PC only: reads local/ladder/ and local/community/)
//   What killed the player in a real-game play, for deaths the paths do not explain: GD's own killer object (the probe mod's death line), the
//   last ticks of both runs, and how far the player's box is from that object as our simulation has it on that tick (upright and with his
//   spin; negative = they overlap). --route: every play of that route that died in GD with no parting (--all: every death).
//   GD's object position is ours + 90 in y. A killer the simulation has moved, switched off or misses by the spin alone shows here.
"use strict";
const fs = require("fs"), path = require("path"), G = require("./gdruns.js");
const A = process.argv.slice(2), route = A.includes("--route") ? A[A.indexOf("--route") + 1] : null;
const plays = fs.readFileSync(path.join(__dirname, "..", "local", "ladder", "plays.jsonl"), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
const last = new Map(plays.map(p => [`${p.id}.${p.route}`, p]));
const names = route ? [...last.values()].filter(p => p.route === route && p.outcome === "died" && (A.includes("--all") || !p.first)).map(p => `${p.id}.${p.route}`) : A.filter(a => /^\d+\.\w+$/.test(a));

// how far two turned rectangles are apart (separating axes; negative = overlap)
function gap(a, b) {
  let g = -Infinity;
  for (const q of [a.r, a.r + Math.PI / 2, b.r, b.r + Math.PI / 2]) {
    const ux = Math.cos(q), uy = Math.sin(q), e = s => s.hw * Math.abs(Math.cos(q - s.r)) + s.hh * Math.abs(Math.sin(q - s.r));
    g = Math.max(g, Math.abs((a.cx - b.cx) * ux + (a.cy - b.cy) * uy) - e(a) - e(b));
  }
  return g;
}

for (const n of names) {
  const p = last.get(n); if (!p) { console.log(`${n}: no such play`); continue; }
  const { run, sim, w } = G.compare(n), t = run.tick, d = p.death, D = G.drift(sim, run);
  console.log(`\n${n} ${p.name || ""}: GD died tick ${t} (${p.pct} %), sim ${sim.dead ? "dies " + (sim.path.length - 1) : "clears"}${D ? `, drifts from ${D.t} up to ${D.max.toFixed(2)}` : ""}`);
  for (let k = t - 2; k <= t; k++) {
    const s = sim.path[k], g = run.rows[k];
    console.log(`  ${k} sim ${s ? `${s.x.toFixed(2)} ${s.y.toFixed(3)} vy ${(+s.vy).toFixed(3)} ${s.mode}${s.grav < 0 ? "^" : ""}${s.mini ? " mini" : ""} rot ${((s.rot || 0) % 360).toFixed(1)}` : "-"} | game ${g ? `${g.x} ${g.y.toFixed(3)} vy ${g.vy}` : "-"}`);
  }
  if (!d || !(d.obj > 0)) { console.log(`  GD names no object${d ? ` (player at ${d.x}, ${(d.y - 90).toFixed(2)})` : ""}: ground, roof or a rule`); continue; }
  const near = w.items.filter(b => b.o && +b.o.id === d.obj).sort((a, b) => Math.hypot(a.o.x - d.ox, a.o.y + 90 - d.oy) - Math.hypot(b.o.x - d.ox, b.o.y + 90 - d.oy))[0];
  console.log(`  GD's killer: ${d.obj} at ${d.ox}, ${(d.oy - 90).toFixed(2)}`);
  if (!near) { console.log("  the simulation has no such object with a hitbox"); continue; }
  const P = near.o.props || {}, off = Math.hypot(near.o.x - d.ox, near.o.y + 90 - d.oy);
  console.log(`  ours: ${near.kind}, placed ${near.o.x}, ${near.o.y}${off > 0.05 ? ` (${off.toFixed(1)} from where GD had it)` : ""}, turned ${near.o.rot || 0}, groups ${P[57] || P[33] || "none"}, ${near.dyn ? "moved / switched by triggers" : "still"}`);
  // the player where GD last had him, and a tick on by the simulation's own step (the tick he dies on has no row), against the object where GD had it
  const s = sim.path[t - 1], s1 = sim.path[t], g = run.rows[t - 1]; if (!s || !g) continue;
  const h = s.mode === "wave" ? (s.mini ? 3 : 5) : s.mini ? 9 : 15, r = -(s.rot || 0) * Math.PI / 180;   // the size he had BEFORE the dying tick
  for (const [name, x, y] of [["last tick", g.x, g.y]].concat(s1 ? [["a tick on", g.x + s1.x - s.x, g.y + s1.y - s.y]] : [])) {
    if (near.r) { console.log(`  ${name}: round, radius ${near.r}, upright box to its edge ${(Math.hypot(Math.max(0, Math.abs(x - d.ox) - h), Math.max(0, Math.abs(y - d.oy + 90) - h)) - near.r).toFixed(2)}`); continue; }
    const o = near.obb ? { cx: d.ox, cy: d.oy - 90, hw: near.obb.hw, hh: near.obb.hh, r: -(near.o.rot || 0) * Math.PI / 180 } : { cx: d.ox, cy: d.oy - 90, hw: (near.x1 - near.x0) / 2, hh: (near.y1 - near.y0) / 2, r: 0 };
    const q = r => gap({ cx: x, cy: y, hw: h, hh: h, r }, o).toFixed(2); console.log(`  ${name}: box gap upright ${q(0)}, with his spin ${q(r)}`);
  }
}
