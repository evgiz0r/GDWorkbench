#!/usr/bin/env node
// Usage: node tools/floordiff.js <old.gdlvl> <new.gdlvl> [--floors <old>.floors.json]
// Which tower floors changed between two builds: the gameplay objects (solids, hazards, portals, orbs, pads, slopes; not deco,
// not triggers) per floor band, as a sorted fingerprint. SAME = bit-for-bit the same gameplay; DIFF = how many objects only in
// one of them. The floor bands come from the floor record (towergen o.floorStore, <level>.floors.json: each floor's room top),
// else from --pitch <units> (default: one band per 600 units). For `towerlab --keep` / `--section`: the kept floors must be SAME.
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");

// the sealing blocks under a room belong to the floor above (towerlab seal(): the ceiling follows the next floor's layout)
const SEAL = 90;
const PLAY = new Set(["solid", "hazard", "portal", "orb", "pad", "slope", "speed", "coin"]);
function gameplay(file) {
  const R = readGdlvl(file);
  return R.level.objects.filter(q => { const k = (GD.objInfo(q.id) || {}).kind; return PLAY.has(k) || (k && /portal|orb|pad|slope/.test(k)); })
    .map(q => ({ y: q.y, key: [q.id, +(+q.x).toFixed(1), +(+q.y).toFixed(1), q.rot || 0, q.flipX ? 1 : 0, q.flipY ? 1 : 0, (q.props && (q.props["32"] || q.props["128"])) || ""].join(",") }));
}
function bands(argv, a) {
  const i = argv.indexOf("--floors"), f = i >= 0 ? argv[i + 1] : a.replace(/\.gdlvl$/, ".floors.json");
  try { const S = JSON.parse(fs.readFileSync(f, "utf8")), tops = Object.entries(S.floors).map(([k, v]) => [+k, JSON.parse(v.sig).top]).sort((p, q) => p[1] - q[1]);
    if (tops.length) return tops.map(([k, t], j) => ({ name: "floor " + (k + 1), y0: j ? t - SEAL : -Infinity, y1: j < tops.length - 1 ? tops[j + 1][1] - SEAL : Infinity })); } catch (e) {}
  const pi = argv.indexOf("--pitch"), P = pi >= 0 ? +argv[pi + 1] : 600;
  return Array.from({ length: 40 }, (_, j) => ({ name: "band " + (j + 1), y0: j ? j * P : -Infinity, y1: (j + 1) * P }));
}
function diff(a, b, argv = []) {
  const A = gameplay(a), B = gameplay(b), out = [];
  for (const bd of bands(argv, a)) {
    const fa = A.filter(q => q.y >= bd.y0 && q.y < bd.y1).map(q => q.key), fb = B.filter(q => q.y >= bd.y0 && q.y < bd.y1).map(q => q.key);
    if (!fa.length && !fb.length) continue;
    const cnt = new Map(); for (const k of fa) cnt.set(k, (cnt.get(k) || 0) + 1); let onlyB = 0; for (const k of fb) { const n = cnt.get(k) || 0; if (n) cnt.set(k, n - 1); else onlyB++; }
    const onlyA = [...cnt.values()].reduce((s, n) => s + n, 0);
    out.push({ name: bd.name, a: fa.length, b: fb.length, onlyA, onlyB, same: !onlyA && !onlyB });
  }
  return out;
}
module.exports = { diff, gameplay };
if (require.main === module) {
  const argv = process.argv.slice(2), [a, b] = argv.filter(s => !s.startsWith("--") && /\.gdlvl$/.test(s));
  if (!a || !b) { console.log("usage: node tools/floordiff.js <old.gdlvl> <new.gdlvl> [--floors f.json | --pitch units]"); process.exit(1); }
  for (const r of diff(path.resolve(a), path.resolve(b), argv)) console.log(`${r.name}: ${r.same ? "SAME" : "DIFF"} (${r.a} vs ${r.b} gameplay objects${r.same ? "" : `, ${r.onlyA} only in the old, ${r.onlyB} only in the new`})`);
}
