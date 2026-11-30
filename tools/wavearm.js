// node tools/wavearm.js <level.gdlvl> [--out <file>] [--dry]  -- arm the wave entries of a FINISHED level with D tiles
//
// Evgeni 2026-11-29 (Hellgate): "in the wave transitions, sometimes there are no D blocks on the floors so if i dont click i just
// die". typebuild arms every wave entry it builds (its waveArm on the section map); a level built before that (the full Hellgate
// the lives versions are made from: tools/transitions.js FAIL at 6 wave entries, 2026-11-30) gets the same rule here on its
// objects: the level's solids and slopes as a 30-unit grid, then from 5 columns before each wave portal (660) to as far as a wave
// let go from the top of its run falls (the run's height + 3 columns, at most 14), every floor top and roof bottom of every open
// run gets a D tile (1755: the wave slides a block face safely); and the 6 columns before each wave EXIT (the next mode portal). Writes in place unless --out; prints the D tiles per portal.
// Check after: node tools/transitions.js <level>.
"use strict";
const fs = require("fs");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const WAVE = 660, D = 1755, ROWS = 40;

function arm(level) {
  const objs = level.objects, kind = o => (GD.objInfo(o.id) || {}).kind;
  const have = new Set(objs.filter(o => o.id === D).map(o => Math.floor(o.x / 30) + "," + Math.floor(o.y / 30)));
  const ports = objs.filter(o => o.id === WAVE).map(o => ({ x: o.x, y: o.y })).sort((a, b) => a.x - b.x);
  // the wave's EXITS too (Evgeni 2026-11-30, TowerOfSkill v6: "i cant slide with my wave into the swing, need d blocks in the
  // entrance"): the mode portal after a wave portal gets D tiles on the floors / roofs of the 6 columns before it, so a wave
  // sliding in on a surface lives to take it
  const modes = objs.filter(o => kind(o) === "mode").sort((a, b) => a.x - b.x), exits = [];
  modes.forEach((o, i) => { if (o.id !== WAVE && i > 0 && modes[i - 1].id === WAVE && o.x - modes[i - 1].x > 60) exits.push({ x: -o.x, y: o.y }); });
  const added = [], per = [];
  for (const pp of ports.concat(exits)) {
    // the grid is a 40-row window around the portal (TowerOfSkill v7: the tower's upper floors sit at y 1800+, past a window
    // from the ground, so their D tiles went to the ground row and the wave died sliding into the swing): base = its lowest row
    const px = pp.x, base = Math.max(0, Math.floor(pp.y / 30) - 20);
    const exit = px < 0, ax = Math.abs(px), pc = Math.floor(ax / 30), c0 = Math.max(0, pc - (exit ? 7 : 5)), c1 = exit ? pc + 1 : pc + 16;
    // the grid around this portal: "#" solid, "/" slope (both a floor or a roof), rows from the ground (row 0 = y 0..30)
    const cells = new Map();
    for (const o of objs) { const k = kind(o); if (k !== "solid" && k !== "slope") continue; if (o.x < c0 * 30 - 60 || o.x > c1 * 30 + 60) continue;
      const p = o.props || {}, s = +(p[32] || 1), w = 30 * s * +(p[128] || 1), h = 30 * s * +(p[129] || 1), info = GD.objInfo(o.id) || {};
      const hb = info.hit || { w: 30, h: 30 }, bw = hb.w * s * +(p[128] || 1), bh = hb.h * s * +(p[129] || 1);
      const rot = Math.abs(+(o.rot || 0)) % 180 === 90, ww = rot ? bh : bw, hh = rot ? bw : bh;
      for (let x = o.x - ww / 2 + 1; x < o.x + ww / 2; x += 15) for (let y = o.y - hh / 2 + 1; y < o.y + hh / 2; y += 15) {
        const c = Math.floor(x / 30), r = Math.floor(y / 30) - base; if (r >= 0 && r < ROWS) cells.set(c + "," + r, k === "slope" ? "/" : "#"); } }
    const at = (c, r) => r < 0 ? (base ? "." : "#") : r >= ROWS ? "." : cells.get(c + "," + r) || (have.has(c + "," + (r + base)) ? "D" : ".");
    let reach = 0, n = 0;
    for (let c = c0; c <= c1; c++) { let r = 0;
      while (r < ROWS) { while (r < ROWS && at(c, r) !== "." && at(c, r) !== "D") r++; const a = r; while (r < ROWS && (at(c, r) === "." || at(c, r) === "D")) r++; const b = r - 1;
        if (a > b || a >= ROWS) break; if (c <= pc && !exit) reach = Math.max(reach, Math.min(b - a, 12) + 4);
        if (b >= ROWS - 1) { /* open sky above: only the floor */ }
        const put = rr => { rr += base; if (base && Math.abs(rr - Math.floor(pp.y / 30)) > 8) return;  // high up: only the portal's own room (its band is 10 rows)
        const key = c + "," + rr; if (have.has(key)) return; have.add(key); added.push({ id: D, x: c * 30 + 15, y: rr * 30 + 15, rot: 0, props: {} }); n++; };
        if ("#/".includes(at(c, a - 1)) && at(c, a) === ".") put(a);
        if (b + 1 < ROWS && "#/".includes(at(c, b + 1)) && b > a && at(c, b) === ".") put(b);
        // a slope's face runs through its own cell: the D tile goes on the slope too (the wave meets it inside that cell)
        if (at(c, a - 1) === "/") put(a - 1);
        if (b + 1 < ROWS && at(c, b + 1) === "/") put(b + 1); }
      if (!exit && c > pc && c - pc >= Math.min(14, reach)) break; }
    per.push({ block: Math.round(ax / 30), tiles: n, exit });
  }
  return { added, per };
}
// slides(GD, world, events): the wave let go or held for good from 0.12 / 0.25 / 0.5 s before each wave exit along the route
// (Evgeni on TowerOfSkill v7: "i die when i try to slide with my wave into the swing"): a player sliding the floor or the roof
// into the next mode must live through the portal. SLIDE = one dies on a block face / slope in the last 0.5 s before it or the
// first 0.1 s after. Presence of D tiles is not enough: this runs the slide. rules.js "wave D".
function slides(GD, w, events) {
  const R = GD.run(w, events), P = R.path, out = [];
  for (let i = 1; i < P.length; i++) { if (P[i - 1].mode !== "wave" || P[i].mode === "wave") continue;
    const bad = [];
    for (const back of [30, 60, 120]) { const t0 = i - back; if (t0 < 1 || P[t0].mode !== "wave") continue;
      for (const hold of [true, false]) {
        const e2 = events.filter(e => e.tick < t0), down = e2.filter(e => e.type === "press").length > e2.filter(e => e.type === "release").length;
        if (hold !== down) e2.push({ tick: t0, type: hold ? "press" : "release" });
        const r = GD.run(w, e2, { maxTicks: i + 60 }), n = r.path.length - 1, k = r.killer;
        if (r.dead && n < i + 24 && k && /solid|slope/.test((GD.objInfo(k.id) || {}).kind || "")) bad.push(`${hold ? "held" : "let go"} from ${(back / 240).toFixed(2)} s`); } }
    if (bad.length) out.push({ tick: i, block: Math.round(GD.worldXY(P[i])[0] / 30), to: P[i].mode, how: [...new Set(bad)] }); }
  return out;
}
module.exports = { arm, slides };

if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; }, f = a.find(x => !x.startsWith("--") && x !== opt("--out"));
  if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const R = readGdlvl(f), r = arm(R.level);
  for (const p of r.per) console.log(`  wave ${p.exit ? "exit" : "portal"} at block ${p.block}: ${p.tiles} D tile(s)`);
  console.log(`${R.name}: ${r.added.length} D tiles at ${r.per.length} wave portal(s)`);
  if (!a.includes("--dry") && r.added.length) { const out = opt("--out") || f; writeGdlvl(out, R.rec, { header: R.level.header, objects: R.level.objects.concat(r.added) }); console.log("wrote " + out); }
}
