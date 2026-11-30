// node tools/bareblocks.js [level.gdlvl ...]   (no args: every levels/*.gdlvl)   -- play blocks left with GD's plain grid look
//
// Evgeni 2026-11-30 on GDLM 93 v7 at 19%: "in the auto on the cliff, the blocks dont have texture". The ramp's fill had been
// built, then the deco pass's clip (no deco reaching into the pong screen) took its designs away, so GD drew its bare grid
// blocks. A level whose blocks are designed (most solids under a deco piece) must have ALL of them designed.
//   BARE  a run of 3+ solid blocks (within 2 columns of each other) with no deco object covering its centre, in a level where
//         over half the solids are covered (a level with no structure deco at all is not judged here: decogeom / taste do)
// bare(level) -> {solids, covered, runs: [{from, to, count, rows: [lo, hi]}]} in blocks. Exit 1 when a level has a run.
// Spans left bare on purpose: knowledge/bare_ok.json {level base: [[fromBlock, toBlock, why]]} (Hellgate's auto shows the
// gameplay behind the scenes). In tools/rules.js ("bare blocks").
"use strict";
const fs = require("fs"), path = require("path");
const { readGdlvl, GD } = require("./io.js");
const ROOT = path.join(__dirname, "..");

function allowed(file) {
  try { const a = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "bare_ok.json"), "utf8")); return a[path.basename(String(file || "")).replace(/\.gdlvl$/, "")] || []; } catch (e) { return []; }
}
function bare(level, o = {}) {
  const ok = o.ok || allowed(o.file);
  const minRun = o.minRun ?? 3, O = level.objects;
  const sc = (q, k) => +((q.props && (q.props[k] || q.props["32"])) || 1);
  const kind = q => GD.objInfo(q.id).kind;
  // blocks a group hides from the start (an alpha trigger to 0 before x 0, never raised again) are not drawn at all: a part
  // whose gameplay is hidden under its own drawing (HouseAdventure's ball room, 2026-11-30: 171 such blocks were flagged)
  const hidden = new Set(), shown = new Set();
  for (const t of O) if (t.id === 1007 && t.props) { const g = String(t.props[51] || ""), op = +(t.props[35] ?? 1); if (!g) continue; if (op <= 0.01 && t.x < 0) hidden.add(g); else if (op > 0.05) shown.add(g); }
  const invisible = q => String((q.props && q.props[57]) || "").split(".").some(g => hidden.has(g) && !shown.has(g));
  const solids = O.filter(q => kind(q) === "solid" && !invisible(q));
  const cells = new Map();
  for (const d of O) {
    const k = kind(d); if (k === "solid" || k === "trigger" || k === "hazard") continue;
    const hw = 15 * sc(d, "128"), hh = 15 * sc(d, "129");
    if (d.id === 211 && (hw > 600 || hh > 600)) continue;   // a backdrop (sky shapes, B4 / B5) behind a block does not dress it (TowerOfSkill v15's ending floor)
    for (let b = Math.floor((d.x - hw) / 90); b <= Math.floor((d.x + hw) / 90); b++) { if (!cells.has(b)) cells.set(b, []); cells.get(b).push([d.x - hw, d.x + hw, d.y - hh, d.y + hh]); }
  }
  const isBare = s => !(cells.get(Math.floor(s.x / 90)) || []).some(([a, b, c, e]) => s.x > a && s.x < b && s.y > c && s.y < e);
  const left = solids.filter(isBare), covered = solids.length - left.length;
  // PLAIN (Evgeni 2026-11-30 on TowerOfSkill v15: "this block helps not to die, but its just like a plaster with no deco"): a
  // solid with no colour channel at all in a level whose solids are mostly coloured -- a block a fixer added after the deco
  // pass (portal flat, holders, band edges); flagged even alone (a backdrop behind it does not make it dressed)
  const chd = solids.filter(q => q.props && q.props[21]).length;
  const plain = solids.length && chd / solids.length >= 0.8 ? solids.filter(q => !(q.props && q.props[21])).map(q => [Math.round(q.x / 30 - 0.5), Math.round(q.y / 30 - 0.5)]) : [];
  const res = { solids: solids.length, covered, runs: [], plain };
  if (!solids.length || covered / solids.length <= 0.5) return res;
  const xs = left.map(b => [Math.round(b.x / 30 - 0.5), Math.round(b.y / 30 - 0.5)]).sort((a, b) => a[0] - b[0]);
  const runs = [];
  for (const [x, y] of xs) { const r = runs[runs.length - 1]; if (r && x - r.to <= 2) { r.to = x; r.count++; r.rows[0] = Math.min(r.rows[0], y); r.rows[1] = Math.max(r.rows[1], y); } else runs.push({ from: x, to: x, count: 1, rows: [y, y] }); }
  res.runs = runs.filter(r => r.count >= minRun && !ok.some(([a, b]) => r.from >= a && r.to <= b));
  return res;
}
module.exports = { bare, allowed };

if (require.main === module) {
  const a = process.argv.slice(2);
  const files = a.length ? a : fs.readdirSync(path.join(ROOT, "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, "levels", f));
  let bad = 0;
  for (const f of files) {
    let r; try { r = bare(readGdlvl(f).level, { file: f }); } catch (e) { console.log(`${path.basename(f)}: skipped (${e.message})`); continue; }
    if (r.runs.length) { bad++; console.log(`${path.basename(f)}: BARE ${r.runs.reduce((s, q) => s + q.count, 0)} of ${r.solids} blocks: ` + r.runs.slice(0, 6).map(q => `blocks ${q.from}-${q.to} rows ${q.rows[0]}..${q.rows[1]} (${q.count})`).join("; ")); }
  }
  console.log(bad ? `${bad} level(s) with bare blocks` : "no bare blocks");
  process.exit(bad ? 1 : 0);
}
