#!/usr/bin/env node
// node tools/islandmotion.js <level.gdlvl> [...]  -- floating blocks that do not move with the light on their structures
//
// Evgeni 2026-12-02 (deco workbook): "i want the blocks in the middle to be part of the movements on the structure. if
// something moves on them but not on the blocks themselves which are on air or something, it looks wierd."
// Then the same evening: "it should be consistent, as if the whole board is full of bricks" -- ONE pattern over the whole
// board (every cell, floor rows and floating blocks too), each block showing its own cell of it. So the island's light is
// right when it carries its slice of the board pattern (texfx islands "world", the default) or pulses as one ("unit", an
// option); what is wrong is a floating block left out of the pattern while the structures round it move:
//   BARE   none of its cells carries the light layer while the grounded structures do (it stands still beside them)
//   DIM    a stretch of 0.5 s+ where under a quarter of the light cells in view are lit (alpha 0.6+ of the peak), or the
//          layer itself is under 0.45 opacity (Evgeni 2026-12-03 on the workbook's part 1: "still nothing happens in the start,
//          no effects ... the pattern should be like at least on like 1/4 of the blocks ... always ... fully vibrant from the
//          start"). The alpha triggers on the light groups are played along x (the start speed, fades in seconds; the view is
//          the 600 units round the player); dim(level) -> [{x0, x1, share}]
// check(file) -> {issues, skipped} for tools/rules.js "island motion" (a soft rule: WARN).
"use strict";
const path = require("path");
const { readGdlvl } = require("./io.js"), D = require("./structdesign.js");
const TEX0 = 6230, UNIT = null;   // decochunk.js texfx groups: 6230 up to ~6330 (families, the row family is as tall as the board, then the island unit option)

function scan(level) {
  const O = level.objects, gs = o => String((o.props || {})[57] || "").split(".").filter(Boolean).map(Number);
  const blocks = O.filter(o => (o.id >= 1 && o.id <= 7) || o.id === 1338).map(o => ({ id: o.id, x: o.x, y: o.y, props: o.props }));
  const light = new Map();   // cell -> its texfx groups
  for (const o of O) { const g = gs(o).filter(v => v >= TEX0 && v < 6330); if (g.length && (o.id === 211 || o.id === 693)) light.set(Math.floor(o.x / 30) + "," + Math.floor(o.y / 30), g); }
  if (!light.size) return { skipped: "no light layer on the blocks" };
  const out = [];
  for (const st of D.structures(blocks)) {
    const cs = [...st.S].map(q => q.split(",").map(Number)).map(([c, r]) => [Math.floor((st.ox + c * 30 + 15) / 30), Math.floor((st.oy + r * 30 + 15) / 30)]);
    if (cs.some(([, r]) => r <= 0)) continue;   // stands on the ground row: one with the floor
    if (cs.length > 60 || Math.max(...cs.map(c => c[1])) - Math.min(...cs.map(c => c[1])) >= 3) continue;   // a big floating structure is a structure of its own (decochunk.js isIsland)
    const G = cs.map(([c, r]) => light.get(c + "," + r)).filter(Boolean), col = Math.min(...cs.map(c => c[0])), row = Math.min(...cs.map(c => c[1]));
    if (!G.length) { out.push({ kind: "BARE", col, row, cells: cs.length }); continue; }
    if (G.length < cs.length) out.push({ kind: "BARE", col, row, cells: cs.length - G.length });   // part of it left out of the board
  }
  return { islands: out };
}

const SPEED = { 0: 311.58, 1: 251.16, 2: 387.42, 3: 468, 4: 576 };   // units a second by the header's kA4
function dim(level, o = {}) {
  const O = level.objects, gs = q => String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number), v = SPEED[+((level.header || {}).kA4 || 0)] || 311.58;
  const cells = []; for (const q of O) { const g = gs(q).filter(x => x >= TEX0 && x < 6400); if (g.length && (q.id === 211 || q.id === 693)) cells.push({ x: q.x, g }); }
  if (!cells.length) return null;
  const ch = (() => { const c = cells.map(q => +((O.find(z => z.x === q.x && gs(z).length) || {}).props || {})[21]).find(Boolean); return c; })();
  const hdr = String((level.header || {}).kS38 || ""), m = hdr.split("|").map(t => t.split("_")).find(a => { for (let i = 0; i + 1 < a.length; i += 2) if (a[i] === "6" && +a[i + 1] === ch) return true; });
  let layer = null; if (m) for (let i = 0; i + 1 < m.length; i += 2) if (m[i] === "7") layer = +m[i + 1];
  const by = new Map(); for (const q of O) { if (q.id !== 1007 || !q.props) continue; const g = +q.props[51]; if (g < TEX0 || g >= 6400) continue;
    if (!by.has(g)) by.set(g, []); by.get(g).push({ x: q.x, to: +(q.props[35] ?? 1), len: +(q.props[10] ?? 0.5) * v }); }
  const tl = new Map(); for (const [g, L] of by) { L.sort((a, b) => a.x - b.x); tl.set(g, L.map(e => ({ x: e.x, from: null, to: e.to, len: e.len }))); }
  // a fade that is cut by the next trigger starts from where the last one got to
  for (const L of tl.values()) { let val = 1; for (let k = 0; k < L.length; k++) { L[k].from = val; const nx = L[k + 1]; val = nx && nx.x < L[k].x + L[k].len ? L[k].from + (L[k].to - L[k].from) * (nx.x - L[k].x) / L[k].len : L[k].to; } }
  const val = (g, X) => { const L = tl.get(g); if (!L) return 1; let e = null; for (const q of L) { if (q.x > X) break; e = q; } if (!e) return 1; return e.len > 0 && X < e.x + e.len ? e.from + (e.to - e.from) * (X - e.x) / e.len : e.to; };
  const xMax = Math.max(...cells.map(c => c.x)) - 600, step = 0.1 * v, out = []; let run = null; const minRun = (o.secs || 0.5) * v;
  for (let X = 0; X <= xMax; X += step) { const vis = cells.filter(c => c.x >= X - 150 && c.x <= X + 450); if (vis.length < 8) continue;
    const vals = vis.map(c => c.g.reduce((p, g) => p * val(g, X), 1)), pk = 1, lit = vals.filter(a => a >= 0.6 * pk).length / vis.length;
    if (lit < 0.25) { if (!run) run = { x0: X, x1: X, share: lit }; run.x1 = X; run.share = Math.min(run.share, lit); } else if (run) { if (run.x1 - run.x0 >= minRun) out.push(run); run = null; } }
  if (run && run.x1 - run.x0 >= minRun) out.push(run);
  return { runs: out, layer, v };
}

function check(file) {
  const L = readGdlvl(file).level, r = scan(L); if (r.skipped) return { skipped: r.skipped, issues: [] };
  const d = dim(L) || { runs: [] };
  return { issues: r.islands.map(i => `BARE floating structure at block ${i.col}, row ${i.row} (${i.cells} cells with no light): left out of the board pattern while the structures around it move`)
    .concat(d.runs.map(q => `DIM board light from ${(q.x0 / d.v).toFixed(1)} s to ${(q.x1 / d.v).toFixed(1)} s (block ${(q.x0 / 30).toFixed(0)}-${(q.x1 / 30).toFixed(0)}): ${Math.round(q.share * 100)}% of the blocks in view lit, under a quarter`))
    .concat(d.layer != null && d.layer < 0.45 ? [`DIM board light layer at opacity ${d.layer}: under 0.45 reads as nothing happening`] : [])
    // STILL: the board's first move comes late (Evgeni 2026-12-03, decobook parts 1 / 2: "only now it appears and starts moving,
    // needs from time 0"; beat 0 fell out of the first span and the board stood still for a whole step)
    .concat((() => { const xs = L.objects.filter(o => o.id === 1007 && +((o.props || {})[51]) >= 6230 && +((o.props || {})[51]) < 6400 && o.x > -15).map(o => o.x);
      if (!xs.length || !d.v) return []; const x = Math.min(...xs); return x > 0.6 * d.v ? [`STILL board light: its first move is at ${(x / d.v).toFixed(1)} s (block ${(x / 30).toFixed(0)}), it must move from the start`] : []; })()) };
}

module.exports = { scan, dim, check };
if (require.main === module) {
  const files = process.argv.slice(2); if (!files.length) { console.log("usage: node tools/islandmotion.js <level.gdlvl> [...]"); process.exit(1); }
  for (const f of files) { const r = check(f); console.log(path.basename(f) + ": " + (r.skipped ? "skipped (" + r.skipped + ")" : r.issues.length ? "\n  " + r.issues.join("\n  ") : "ok")); }
}
