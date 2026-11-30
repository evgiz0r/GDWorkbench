// node tools/basecolour.js <level.gdlvl> [...] [--fix]  -- GD's own white showing through a dressed level
//
// Evgeni 2026-11-30 on ThroughHell v5.5 in GD: "some blocks are sticking in normal form", "some white outline on the spike",
// "some fires are still white". Two causes, both invisible in the viewer's checks:
//   OBJ WHITE   play blocks, slopes and spikes draw on channel 1004 (Obj), white by default: wherever the block design does not
//               cover a block to its edge, and on every spike's rim, GD shows the white outline of the plain block. In a
//               dressed level (most objects deco) 1004 should be the theme's light: fix() sets it to the most used bright
//               channel of the design layers (the glowing edges)
//   DETAIL      a two-part object (fire, smoke, lava tops: a base sprite and a detail sprite) coloured with key 21 only: key
//               21 colours the base, the detail keeps its default (white). fix() gives it key 22 = its key 21
//   check(level) -> {objWhite: n, detail: n, spots}   fix(level) -> {obj: rgb|null, detail: n}   make.js runs fix() on every
//   write; rules.js "base colour" gates on check()
"use strict";
const ART = require("../lib/objects_art.js").ART;
const twoPart = id => { const a = ART[id]; return !!(a && a[6] === "b" && Array.isArray(a[7]) && a[7].some(c => c[1] === "d")); };
const usesObj = id => { const a = ART[id]; return !!(a && a[2] === 1004); };
function colours(header) {
  const m = /(^|,)kS38,([^,]*)/.exec(header || ""), out = new Map(); if (!m) return out;
  for (const d of m[2].split("|").filter(Boolean)) { const a = d.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1];
    if (f[6] != null) out.set(+f[6], [+f[1], +f[2], +f[3]]); }
  return out;
}
const dressed = level => { const n = level.objects.length, deco = level.objects.filter(o => [211, 693, 1764, 1293].includes(o.id)).length; return n > 200 && deco > 0.3 * n; };
function check(level) {
  const C = colours(level.header), obj = C.get(1004) || [255, 255, 255], white = obj.every(v => v > 235);
  const plain = level.objects.filter(o => usesObj(o.id) && !(o.props || {})[21]);
  const det = level.objects.filter(o => twoPart(o.id) && (o.props || {})[21] && !(o.props || {})[22]);
  const objWhite = white && dressed(level) ? plain.length : 0, spots = new Set();
  for (const o of det) spots.add(Math.round(o.x / 30));
  return { objWhite, detail: det.length, ids: [...new Set(det.map(o => o.id))], spots: [...spots].sort((a, b) => a - b).slice(0, 12) };
}
function fix(level, o = {}) {
  const r = { obj: null, detail: 0 };
  for (const o of level.objects) if (twoPart(o.id) && o.props && o.props[21] && !o.props[22]) { o.props[22] = o.props[21]; r.detail++; }
  const C = colours(level.header), obj = C.get(1004) || [255, 255, 255];
  if (Array.isArray(o.obj)) { setObj(level, o.obj); r.obj = o.obj; }
  else if (o.obj === "auto" && obj.every(v => v > 235) && dressed(level)) {
    // the most used bright, coloured channel of the design layers (T1 and up): the structures' glowing edges
    const n = new Map(); for (const o of level.objects) { const p = o.props || {}; if (o.id !== 211 || +(p[24] || 0) < 5) continue; const c = +(p[21] || 0); n.set(c, (n.get(c) || 0) + 1); }
    const pick = [...n].map(([c, k]) => [C.get(c), k]).filter(([rgb]) => rgb && Math.max(...rgb) > 180 && Math.max(...rgb) - Math.min(...rgb) > 60).sort((a, b) => b[1] - a[1])[0];
    if (pick && setObj(level, pick[0])) r.obj = pick[0];
  }
  return r;
}
function setObj(level, rgb) {
  const m = /(^|,)kS38,([^,]*)/.exec(level.header), entry = `1_${rgb[0]}_2_${rgb[1]}_3_${rgb[2]}_11_255_12_255_13_255_4_-1_6_1004_7_1_15_1_18_0_8_1`;
  if (!m) return false; const parts = m[2].split("|").filter(Boolean).filter(d => !/(^|_)6_1004(_|$)/.test(d)); parts.push(entry);
  level.header = level.header.replace(m[0], `${m[1]}kS38,${parts.join("|")}|`); return true;
}
module.exports = { check, fix, twoPart };

if (require.main === module) {
  const files = process.argv.slice(2).filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, writeGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level); if (r.objWhite || r.detail) bad++;
    console.log(`${r.objWhite || r.detail ? "WHITE" : "ok   "} ${L.name}: ${r.objWhite} plain blocks / spikes on a white Obj (1004) in a dressed level, ${r.detail} two-part objects with a white detail${r.detail ? " (ids " + r.ids.join(", ") + "; blocks " + r.spots.join(", ") + ")" : ""}`);
    if (process.argv.includes("--fix") && (r.objWhite || r.detail)) { const x = fix(L.level, { obj: "auto" }); writeGdlvl(f, L.rec, L.level); console.log(`   fixed: Obj ${x.obj ? "-> rgb " + x.obj.join(",") : "unchanged"}, ${x.detail} details coloured`); } }
  process.exit(bad ? 1 : 0);
}
