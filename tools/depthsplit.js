// node tools/depthsplit.js <level.gdlvl> [--from x] [--to x] [--out f] [--dry]   -- moving deco in front, still deco behind
//
// tools/depthflip.js (SHARED) flags a moving background piece that passes over static deco of its own z layer: GD keeps two
// objects of one layer in order only inside one sprite-sheet / blending batch, so the piece flickers in front and behind
// (Hellgate's chase, 2026-11-30: the demons on B2 over the fire props on B2, the dragons on B3 over the fire glows on B3, the
// gate ending's pieces on B4 / B5). This splits the background in a stretch of x:
//   - every MOVED deco object (in a group a move / rotate / follow / scale trigger targets) on B4 or B5 goes up to B3;
//   - every STATIC deco object (no such group) on B3, B2 or B1 goes back to B4.
// So everything that moves sits in front of everything still: a creature crosses the fire, never flickers through it.
// Solids, hazards, triggers and the T layers are left alone. depthsplit(level, {from, to}) -> {lifted, dropped} (in place).
// hellgate_full.js runs it on the auto and ending part; check after with tools/depthflip.js.
"use strict";
const MOVERS = new Set([901, 1346, 1347, 2067]);   // move, rotate, follow, scale
const B = { B5: -5, B4: -3, B3: -1, B2: 1, B1: 3 };

function depthsplit(level, o = {}) {
  const OBJ = require("../lib/objects.js");
  const from = o.from != null ? o.from : -Infinity, to = o.to != null ? o.to : Infinity;
  const moved = new Set();
  for (const q of level.objects) if (MOVERS.has(q.id) && q.props && q.props["51"]) moved.add(String(q.props["51"]));
  let lifted = 0, dropped = 0;
  for (const q of level.objects) {
    if (q.x < from || q.x > to || !q.props) continue;
    const info = OBJ.objInfo(q.id) || {};
    if (["solid", "hazard", "slope", "trigger"].includes(info.kind) || MOVERS.has(q.id)) continue;
    if (q.props["24"] == null) continue;   // the object's default layer: left alone (most are play pieces)
    const z = +q.props["24"], isMoved = String(q.props["57"] || "").split(".").some(g => moved.has(g));
    if (isMoved && (z === B.B4 || z === B.B5)) { q.props["24"] = String(B.B3); lifted++; }
    else if (!isMoved && (z === B.B3 || z === B.B2 || z === B.B1)) { q.props["24"] = String(B.B4); dropped++; }
  }
  return { lifted, dropped };
}
module.exports = { depthsplit };

if (require.main === module) {
  const { readGdlvl, writeGdlvl } = require("./io.js");
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--")), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const R = readGdlvl(f), r = depthsplit(R.level, { from: opt("--from") != null ? +opt("--from") : undefined, to: opt("--to") != null ? +opt("--to") : undefined });
  console.log(`${R.name}: ${r.lifted} moving deco object(s) lifted to B3, ${r.dropped} still deco object(s) dropped to B4`);
  if (!a.includes("--dry")) { const out = opt("--out") || f; writeGdlvl(out, R.rec, R.level); console.log("wrote " + out); }
}
