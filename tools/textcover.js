// node tools/textcover.js [level.gdlvl ...]   (no args: every levels/*.gdlvl and levels/lab/*.gdlvl)
//   Words GD will not show: a text object (914) with a plain block (any non-text, non-trigger object with a picture, mostly
//   211 squares) on the SAME z layer under it. GD sorts the z order (key 25) only inside one sprite sheet, and a text object
//   draws from the font's sheet, so the block wins whatever its z order: GDLM 93 v1's pong word "BORING" sat on its B1 glass
//   and never showed in Evgeni's run (2026-11-30), while the tetris text on the open sky did. Fix: the plate one layer behind
//   (B2), the words in front (B1) -- tools/levelsigns.js and tools/arcadefx.js do it. knowledge/text_design.md.
//   Also LETTERS (v3's "the boring letters mangled up"): a word typed one letter per text object, letters on one row closer
//   than 90% of a letter's advance in GD's big font (arcadefx GLYPH_W) -- they print over each other in the game. And SMALL
//   (v3: "the fotnt bit too small"): a text whose size on screen (its scale times the camera zoom where it is, 1913 triggers)
//   is under 0.45 -- about 14 units, ~45 px at 1080p.
//   Positions are the objects' build spots (a plate and its words move together in our levels). Exit 1 when any level has one.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const layerOf = o => String((o.props && o.props["24"]) || "0");
function check(level) {
  const texts = level.objects.filter(o => o.id === 914), hits = [];
  if (!texts.length) return hits;
  const backs = level.objects.filter(o => o.id !== 914 && GD.objInfo(o.id).kind !== "trigger" && !(o.props && o.props["135"]));
  for (const t of texts) {
    const L = layerOf(t);
    if (L === "0") continue;                       // no layer key: each object takes its own default layer (not the same one)
    const under = backs.find(b => {
      if (layerOf(b) !== L) return false;
      const sx = +(b.props && (b.props["128"] || b.props["32"])) || 1, sy = +(b.props && (b.props["129"] || b.props["32"])) || 1;
      return Math.abs(b.x - t.x) < 15 * sx && Math.abs(b.y - t.y) < 15 * sy;
    });
    if (under) { let s = ""; try { s = Buffer.from(String(t.props["31"] || ""), "base64").toString(); } catch (e) {}
      hits.push({ x: Math.round(t.x), y: Math.round(t.y), text: s, under: under.id, layer: L }); }
  }
  return hits;
}
const scaleOf = o => +(o.props && (o.props["32"] || o.props["128"])) || 1;
const textOf = t => { try { return Buffer.from(String(t.props["31"] || "").replace(/-/g, "+").replace(/_/g, "/"), "base64").toString(); } catch (e) { return ""; } };
// letters typed one object each, printed over each other
function letters(level) {
  const GW = require("./arcadefx.js").GLYPH_W, one = level.objects.filter(o => o.id === 914 && textOf(o).length === 1), out = [];
  const rows = new Map(); for (const o of one) { const k = Math.round(o.y) + ":" + scaleOf(o); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(o); }
  for (const list of rows.values()) { list.sort((a, b) => a.x - b.x);
    for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i], need = (GW(textOf(a)) + GW(textOf(b))) / 2 * scaleOf(a) * 0.9;
      // (the same spot, gap <= 2, = one shown at a time: a countdown)
      if (b.x - a.x > 2 && b.x - a.x < need && b.x - a.x < 60 * scaleOf(a)) out.push({ x: Math.round(a.x), y: Math.round(a.y), text: textOf(a) + textOf(b), gap: Math.round(b.x - a.x), need: Math.round(need) }); } }
  return out;
}
// texts too small on screen: scale x the camera's zoom at the text's x (the last zoom trigger 1913 before it, key 371)
function small(level, min = 0.45) {
  const zs = level.objects.filter(o => o.id === 1913).map(o => ({ x: o.x, z: +(o.props && o.props["371"]) || 1 })).sort((a, b) => a.x - b.x), out = [];
  const zoomAt = x => { let z = 1; for (const q of zs) if (q.x <= x) z = q.z; else break; return z; };
  for (const t of level.objects) if (t.id === 914) { const s = scaleOf(t) * zoomAt(t.x); if (s < min) out.push({ x: Math.round(t.x), y: Math.round(t.y), text: textOf(t), screen: +s.toFixed(2) }); }
  return out;
}
if (require.main === module) {
  const a = process.argv.slice(2);
  const files = a.length ? a : ["levels", "levels/lab"].flatMap(d => { try { return fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, d, f)); } catch (e) { return []; } });
  let bad = 0;
  for (const f of files) {
    let R; try { R = readGdlvl(f); } catch (e) { continue; }
    const h = check(R.level), lt = letters(R.level), sm = small(R.level);
    if (h.length) { bad++; console.log(`${path.basename(f)}: ${h.length} word(s) under a same-layer block: ` + h.slice(0, 6).map(q => `"${q.text}" at ${q.x},${q.y} (on ${q.under}, layer ${q.layer})`).join("; ")); }
    if (lt.length) { bad++; console.log(`${path.basename(f)}: LETTERS ${lt.length} pair(s) printed over each other: ` + lt.slice(0, 6).map(q => `"${q.text}" ${q.gap} < ${q.need} at ${q.x},${q.y}`).join("; ")); }
    if (sm.length) console.log(`${path.basename(f)}: SMALL ${sm.length} text(s) under 0.45 on screen (warning): ` + sm.slice(0, 6).map(q => `"${q.text}" ${q.screen} at ${q.x}`).join("; "));
  }
  console.log(bad ? `${bad} level(s) with hidden or crowded words` : "no hidden or crowded words");
  process.exit(bad ? 1 : 0);
}
module.exports = { check, letters, small };
