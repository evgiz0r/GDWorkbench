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
      level.objects.push({ ...d, props: p, x: sx > 1 ? t.x : d.x - src.x + t.x, y: d.y - src.y + t.y }); added++; }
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
module.exports = { dressLike, bareSolids, dressPlain };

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
