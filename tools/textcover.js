// node tools/textcover.js [level.gdlvl ...]   (no args: every levels/*.gdlvl and levels/lab/*.gdlvl)
//   Words GD will not show: a text object (914) with a plain block (any non-text, non-trigger object with a picture, mostly
//   211 squares) on the SAME z layer under it. GD sorts the z order (key 25) only inside one sprite sheet, and a text object
//   draws from the font's sheet, so the block wins whatever its z order: GDLM 93 v1's pong word "BORING" sat on its B1 glass
//   and never showed in Evgeni's run (2026-11-30), while the tetris text on the open sky did. Fix: the plate one layer behind
//   (B2), the words in front (B1) -- tools/levelsigns.js and tools/arcadefx.js do it. knowledge/text_design.md.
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
if (require.main === module) {
  const a = process.argv.slice(2);
  const files = a.length ? a : ["levels", "levels/lab"].flatMap(d => { try { return fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, d, f)); } catch (e) { return []; } });
  let bad = 0;
  for (const f of files) {
    let R; try { R = readGdlvl(f); } catch (e) { continue; }
    const h = check(R.level);
    if (h.length) { bad++; console.log(`${path.basename(f)}: ${h.length} word(s) under a same-layer block: ` + h.slice(0, 6).map(q => `"${q.text}" at ${q.x},${q.y} (on ${q.under}, layer ${q.layer})`).join("; ")); }
  }
  console.log(bad ? `${bad} level(s) with hidden words` : "no hidden words");
  process.exit(bad ? 1 : 0);
}
module.exports = { check };
