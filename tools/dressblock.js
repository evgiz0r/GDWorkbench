// node tools/dressblock.js <level.gdlvl> [--bare] [--at x,y;x,y ...] [--out f] [--dry]   -- dress plain blocks like their neighbours
//
// Play blocks left with GD's plain grid look in a designed level (tools/bareblocks.js BARE; a holder block put over a hanging spike,
// tools/spikebase.js): each one gets a copy of the deco of the NEAREST dressed solid block of the same id within 10 blocks --
// every non-solid, non-hazard, non-trigger object covering that block's centre (pieces of a group a move / rotate / follow
// trigger moves stay their own); a wide structure-design strip is copied cut to one block wide, on the plain block's x, at its
// own height offset. So it matches its neighbours in the level's own structure style (Hellgate v13: 3 blocks at block 1986).
//   --bare      every solid no deco covers (as bareblocks' isBare) in a level where most solids are dressed
//   --at x,y    the solids at these centres (units), e.g. the holders just added
// dressLike(level, solids) -> number of deco objects added (in place). Check after: node tools/bareblocks.js <level>.
"use strict";
const { GD, readGdlvl, writeGdlvl } = require("./io.js");

function coverers(level) {
  const kind = q => (GD.objInfo(q.id) || {}).kind, sc = (q, k) => +((q.props && (q.props[k] || q.props["32"])) || 1);
  const deco = level.objects.filter(d => { const k = kind(d); return k !== "solid" && k !== "trigger" && k !== "hazard" && k !== "slope"; });
  const covers = (s, d) => { const hw = 15 * sc(d, "128"), hh = 15 * sc(d, "129"); if (d.id === 211 && (hw > 600 || hh > 600)) return false;   // a sky / backdrop strip is not a block's dressing (as tools/bareblocks.js)
    return s.x > d.x - hw && s.x < d.x + hw && s.y > d.y - hh && s.y < d.y + hh; };
  return { deco, covers, kind };
}


// clip(d, cx, cy): a copied piece cut to the 30 x 30 cell it dresses (2026-12-20, GDLM 120 room 7: a tall row-design strip
// (scale y 4) copied onto one fixer block hung a pale column 3 rows over air). A 211 square is cut to the cell; any other piece
// (triangles, glows) is kept only when its centre is in the cell. Returns the cut piece, or null when nothing is left.
function clip(d, cx, cy, h = 15) {
  if (d.id !== 211) return Math.abs(d.x - cx) <= h + 1 && Math.abs(d.y - cy) <= h + 1 ? d : null;
  const p = { ...(d.props || {}) }, s = +(p["32"] || 1), sx = +(p["128"] || 1) * s, sy = +(p["129"] || 1) * s;
  const x0 = Math.max(d.x - 15 * sx, cx - h), x1 = Math.min(d.x + 15 * sx, cx + h), y0 = Math.max(d.y - 15 * sy, cy - h), y1 = Math.min(d.y + 15 * sy, cy + h);
  if (x1 - x0 < 1 || y1 - y0 < 1) return null;
  if (x1 - x0 >= 30 * sx - 0.01 && y1 - y0 >= 30 * sy - 0.01) return d;
  delete p["32"]; p["128"] = String(+((x1 - x0) / 30).toFixed(3)); p["129"] = String(+((y1 - y0) / 30).toFixed(3));
  return { ...d, props: p, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

function dressLike(level, targets) {
  const { deco, covers, kind } = coverers(level), sc = (q, k) => +((q.props && (q.props[k] || q.props["32"])) || 1);
  const solids = level.objects.filter(q => kind(q) === "solid");
  const dressed = solids.filter(s => deco.some(d => covers(s, d)));
  const moved = new Set(level.objects.filter(q => [901, 1346, 1347, 2067].includes(q.id) && q.props && q.props["51"]).map(q => String(q.props["51"])));
  let added = 0;
  for (const t of targets) {
    // within 300 first; a run-out past the level's last structure (TowerOfSkill v16's ending floor: none within 300) takes the
    // nearest one of its colour channel up to 1500 away
    const near = r => dressed.filter(s => s.id === t.id && Math.abs(s.x - t.x) < r && s !== t && (r <= 300 || String((s.props || {})["21"]) === String((t.props || {})["21"])));
    // the richest nearby one (a block at a structure's edge is covered by one strip only: v17's ending copied that strip):
    // the count of deco over or in its cell, less a piece per 100 units away
    const nParts = s0 => deco.filter(d => covers(s0, d) || (Math.abs(d.x - s0.x) <= 15 && Math.abs(d.y - s0.y) <= 15)).length;
    const src = (near(300).length ? near(300) : near(1500)).map(s0 => [s0, nParts(s0) - Math.hypot(s0.x - t.x, s0.y - t.y) / 100]).sort((a, b) => b[1] - a[1]).map(p => p[0])[0];
    if (!src) continue;
    // its groups come along (block lights pulse by group), unless a move / rotate / follow trigger moves that group
    // what dresses it: the deco covering the neighbour's centre (structure designs are row strips many blocks wide), each piece
    // cut to one block wide (128 at most 1) and put on the plain block -- the same layered look, one cell of it
    // and the small pieces drawn inside its cell (block designs are bevels, rims and corner bits, none over the centre: v17's
    // ending floor got 1 piece for 6 blocks with covers alone)
    const inCell = d => Math.abs(d.x - src.x) <= 15 && Math.abs(d.y - src.y) <= 15 && d.id !== 211 || (d.id === 211 && Math.abs(d.x - src.x) <= 15 && Math.abs(d.y - src.y) <= 15 && 15 * sc(d, "128") <= 30 && 15 * sc(d, "129") <= 30);
    const parts = deco.filter(d => (covers(src, d) || inCell(d)) && !String((d.props || {})["57"] || "").split(".").some(g => moved.has(g)));
    for (const d of parts) { const p = { ...(d.props || {}) }, sx = +(p["128"] || p["32"] || 1);
      if (sx > 1) { p["128"] = "1"; if (p["32"] && !p["129"]) { p["129"] = p["32"]; delete p["32"]; } }
      const c = clip({ ...d, props: p, x: sx > 1 ? t.x : d.x - src.x + t.x, y: d.y - src.y + t.y }, t.x, t.y); if (c) { level.objects.push(c); added++; } }
  }
  return added;
}

function bareSolids(level) {
  const { deco, covers, kind } = coverers(level);
  return level.objects.filter(q => kind(q) === "solid" && !deco.some(d => covers(q, d)));
}

// dressPlain(level): every solid with no colour channel in a level whose solids are mostly coloured (bareblocks PLAIN: a block a
// fixer added after the deco pass) takes its nearest coloured same-id neighbour's colours and layer, then its deco (dressLike)
function dressPlain(level) {
  const { GD } = require("./io.js"), sol = level.objects.filter(q => (GD.objInfo(q.id) || {}).kind === "solid");
  const col = sol.filter(q => q.props && q.props[21]); if (!sol.length || col.length / sol.length < 0.8) return { plain: 0, added: 0 };
  const plain = sol.filter(q => !(q.props && q.props[21]));
  for (const q of plain) { let b = null, bd = Infinity; for (const c of col) { if (c.id !== q.id) continue; const d = Math.hypot(c.x - q.x, c.y - q.y); if (d < bd) { bd = d; b = c; } }
    if (!b) continue; q.props = q.props || {}; for (const k of ["21", "22", "24", "25", "96"]) if (b.props[k] != null) q.props[k] = b.props[k]; }
  return { plain: plain.length, added: plain.length ? dressLike(level, plain) : 0 };
}
// dressRun(level, runs): rows of blocks a fixer added in one go (tools/bandroof.js's roof rows: runs [{x0, x1, y}] = block
// centres) dressed as ONE piece each: the richest nearby dressed block's covering deco, each piece stretched over the whole run
// (Evgeni 2026-12-01 on TowerOfSkill v17: "we patched the top but its normal blocks" -- dressLike's one-block copies of the
// structure strips repeat a seam every block, a grid that reads as GD's plain blocks). Returns the number of pieces added.
function dressRun(level, runs) {
  const { deco, covers, kind } = coverers(level), sc = (q, k) => +((q.props && (q.props[k] || q.props["32"])) || 1);
  const solids = level.objects.filter(q => kind(q) === "solid"), moved = new Set(level.objects.filter(q => [901, 1346, 1347, 2067].includes(q.id) && q.props && q.props["51"]).map(q => String(q.props["51"])));
  const wide = d => 15 * sc(d, "128") >= 30;   // a strip of 2+ blocks: a structure's row design, not a corner bit
  let added = 0;
  for (const r of runs) { const cx = (r.x0 + r.x1) / 2, w = r.x1 - r.x0 + 30;
    const cand = solids.filter(b => Math.abs(b.y - r.y) < 400 && Math.abs(b.x - cx) < 1500 && !(b.y === r.y && b.x >= r.x0 - 1 && b.x <= r.x1 + 1));
    const partsOf = b => deco.filter(d => covers(b, d) && wide(d) && !String((d.props || {})["57"] || "").split(".").some(g => moved.has(g)));
    const src = cand.map(b => [b, partsOf(b)]).filter(p => p[1].length).sort((a, b) => (b[1].length - Math.hypot(b[0].x - cx, b[0].y - r.y) / 100) - (a[1].length - Math.hypot(a[0].x - cx, a[0].y - r.y) / 100))[0];
    if (!src) continue;
    for (const d of src[1]) { const p = { ...(d.props || {}) }; delete p["32"]; p["128"] = String(+(w / 30).toFixed(3)); if (!p["129"]) p["129"] = String(sc(d, "129"));
      const c = clip({ ...d, props: p, x: cx, y: d.y - src[0].y + r.y }, cx, r.y, 15); if (c && c.id === 211) { const q = { ...c.props }; q["128"] = String(+(w / 30).toFixed(3)); c.props = q; c.x = cx; }
      if (c) { level.objects.push(c); added++; } } }
  return added;
}
module.exports = { clip, dressRun, dressLike, bareSolids, dressPlain };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--")), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const R = readGdlvl(f), L = R.level;
  let targets = [];
  if (a.includes("--bare")) targets = bareSolids(L);
  if (opt("--at")) for (const p of opt("--at").split(";")) { const [x, y] = p.split(",").map(Number); targets.push(...L.objects.filter(q => Math.abs(q.x - x) < 1 && Math.abs(q.y - y) < 1 && (GD.objInfo(q.id) || {}).kind === "solid")); }
  const n = dressLike(L, targets);
  console.log(`${R.name}: ${targets.length} plain block(s), ${n} deco object(s) copied from their nearest dressed neighbours`);
  if (!a.includes("--dry")) { const out = opt("--out") || f; writeGdlvl(out, R.rec, L); console.log("wrote " + out); }
}
