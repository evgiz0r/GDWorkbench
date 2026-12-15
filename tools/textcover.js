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
//   Also COVERED (Evgeni 2026-11-30 on GDLM 93: "we need the signs above the gameplay ( the blocks sometimes hide them )"): a
//   text with any object drawn over it -- a higher z layer (key 24, else the object's default from knowledge/objects/
//   catalogue.tsv: blocks and spikes are T1) or the same layer (the sprite sheet rule) -- anywhere the text goes: its build
//   spot, swept along the x a lock-to-camera / lock-to-player move carries it (a zero-press run gives how far). Fails.
//   Positions are the objects' build spots (a plate and its words move together in our levels). Exit 1 when any level has one.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const layerOf = o => String((o.props && o.props["24"]) || "0");
// the start's black cover (tools/startfade.js): gone by 1.4 s, before any word needs reading
const isCover = o => o.id === 211 && String((o.props || {})["21"]) === "1010" && +((o.props || {})["128"] || 0) >= 30 && !!(o.props || {})["57"];
function check(level) {
  const texts = level.objects.filter(o => o.id === 914), hits = [];
  if (!texts.length) return hits;
  const backs = level.objects.filter(o => o.id !== 914 && GD.objInfo(o.id).kind !== "trigger" && !(o.props && o.props["135"]) && !isCover(o));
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
// WORDS (Evgeni 2026-12-15 on the prison code bubble: "the worst font ever ... letters are cluttered ... according to the
// theme"): a sentence (3+ letters) in GD's text object smaller than 0.6 on screen reads as clutter, and its font is the same in
// every theme. Words in a level are tools/glyphs.js lettering (themed, drawn the same in GD and the viewer). Warning.
function words(level, min = 0.6) { return small(level, min).filter(q => (String(q.text).match(/[A-Za-z]/g) || []).length >= 3); }
// ---- COVERED ----
const RANK = { B5: -5, B4: -3, B3: -1, B2: 1, B1: 3, T1: 5, T2: 7, T3: 9, T4: 11 };
let DEF = null;
const defLayer = id => { if (!DEF) { DEF = new Map(); try { for (const line of fs.readFileSync(path.join(ROOT, "knowledge/objects/catalogue.tsv"), "utf8").split("\n").slice(1)) {
  const c = line.split("\t"); if (c[7] && RANK[c[7]] != null && !DEF.has(+c[0])) DEF.set(+c[0], RANK[c[7]]); } } catch (e) {} }
  if (DEF.has(id)) return DEF.get(id); const k = GD.objInfo(id).kind; return ["solid", "hazard", "slope"].includes(k) ? 5 : 3; };
const rankOf = o => { const v = o.props && o.props["24"]; return v != null && v !== "0" && v !== "" ? +v : defLayer(o.id); };
const groupsOf = o => String((o.props && o.props["57"]) || "").split(".").filter(Boolean);
function covered(level, o = {}) {
  const texts = level.objects.filter(q => q.id === 914), out = [];
  if (!texts.length) return out;
  const GW = require("./arcadefx.js").GLYPH_W;
  // how far a locked group travels: lock triggers (901 with 58 lock to player x or 141 lock to camera x) per group
  const locks = new Map(); for (const q of level.objects) if (q.id === 901 && q.props && (q.props["58"] === "1" || q.props["141"] === "1")) {
    const g = String(q.props["51"]); if (!locks.has(g)) locks.set(g, []); locks.get(g).push({ x: q.x, secs: +q.props["10"] || 0 }); }
  let P = null; const travel = (x, secs) => { if (!P) { try { const w = GD.makeWorld(level.objects, level.header); P = GD.run(w, []).path.map(st => GD.progressX ? GD.progressX(st) : st.x); } catch (e) { P = []; } }
    let i = P.findIndex(v => v >= x); if (i < 0) return secs * 311.6; const j = Math.min(P.length - 1, i + Math.round(secs * 240)); return j > i && P[j] > x ? P[j] - x : secs * 311.6; };
  // movers: groups any move trigger targets. A moving object is not a static cover (its spot changes; pong / tetris panels are
  // parked out of the view until they slide in); a moving TEXT is checked where its first move takes it (a sign's settle, a
  // panel's slide into the view)
  const moves = new Map(); for (const q of level.objects) if (q.id === 901 && q.props && q.props["51"]) { const g = String(q.props["51"]);
    if (!moves.has(g)) moves.set(g, []); moves.get(g).push(q); }
  const firstDy = gs => { let best = null; for (const g of gs) for (const q of moves.get(g) || []) if (!(q.props["58"] === "1" || q.props["141"] === "1") && (+q.props["29"] || 0) !== 0 && (!best || q.x < best.x)) best = q; return best ? +best.props["29"] : 0; };
  const others = level.objects.filter(q => GD.objInfo(q.id).kind !== "trigger" && !(q.props && q.props["135"]) && !isCover(q) && !groupsOf(q).some(g => moves.has(g)));
  for (const t of texts) {
    const str = textOf(t); if (!str.trim()) continue;
    const sc = scaleOf(t), w = [...str].reduce((a, c) => a + GW(c), 0) * sc, h = 32 * sc, rt = rankOf(t), tg = new Set(groupsOf(t));
    let x0 = t.x - w / 2, x1 = t.x + w / 2;
    for (const g of tg) for (const L of locks.get(g) || []) x1 = Math.max(x1, t.x + w / 2 + travel(L.x, L.secs));
    const ty = t.y + firstDy(tg);
    // the panel the text rides in (objects sharing a moved group with it) is checked at the build spot too: they move as one
    // (v7: GDLM 93's pong net, a B1 dash through the B1 word, cut its R in GD and was missed here)
    const mates = level.objects.filter(b => b !== t && b.id !== 914 && GD.objInfo(b.id).kind !== "trigger" && !(b.props && b.props["135"]) &&
      groupsOf(b).some(g => tg.has(g) && moves.has(g)));
    const hit = [...others, ...mates].find(b => { if (b === t || (groupsOf(b).some(g => tg.has(g)) && !mates.includes(b))) return false;
      const rb = rankOf(b); if (rb < rt || (rb === rt && b.id === 914)) return false;
      const sx = +(b.props && (b.props["128"] || b.props["32"])) || 1, sy = +(b.props && (b.props["129"] || b.props["32"])) || 1;
      // a mate moves with the text; it may touch the word's estimated edge by 4 units (a mark set beside its line)
      const mate = mates.includes(b), m4 = mate ? 4 : 0, bx1 = mate ? t.x + w / 2 : x1, by = mate ? t.y : ty;
      return b.x + 15 * sx > x0 + m4 && b.x - 15 * sx < bx1 - m4 && Math.abs(b.y - by) < h / 2 + 15 * sy; });
    if (hit) out.push({ x: Math.round(t.x), y: Math.round(t.y), text: str, by: hit.id, at: [Math.round(hit.x), Math.round(hit.y)], layer: rt, over: rankOf(hit) });
  }
  return out;
}
module.exports = { check, letters, small, covered, words };

if (require.main === module) {
  const a = process.argv.slice(2);
  const files = a.length ? a : ["levels", "levels/lab"].flatMap(d => { try { return fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, d, f)); } catch (e) { return []; } });
  let bad = 0;
  for (const f of files) {
    let R; try { R = readGdlvl(f); } catch (e) { continue; }
    const h = check(R.level), lt = letters(R.level), sm = small(R.level), cv = covered(R.level);
    if (h.length) { bad++; console.log(`${path.basename(f)}: ${h.length} word(s) under a same-layer block: ` + h.slice(0, 6).map(q => `"${q.text}" at ${q.x},${q.y} (on ${q.under}, layer ${q.layer})`).join("; ")); }
    if (lt.length) { bad++; console.log(`${path.basename(f)}: LETTERS ${lt.length} pair(s) printed over each other: ` + lt.slice(0, 6).map(q => `"${q.text}" ${q.gap} < ${q.need} at ${q.x},${q.y}`).join("; ")); }
    if (cv.length) { bad++; console.log(`${path.basename(f)}: COVERED ${cv.length} text(s) with an object drawn over them: ` + cv.slice(0, 6).map(q => `"${q.text}" at ${q.x},${q.y} (layer ${q.layer}) under ${q.by} at ${q.at} (layer ${q.over})`).join("; ")); }
    const wd = words(R.level); if (wd.length) console.log(`${path.basename(f)}: WORDS ${wd.length} sentence(s) in GD's small font (warning; use tools/glyphs.js): ` + wd.slice(0, 4).map(q => `"${q.text}" ${q.screen}`).join("; "));
    if (sm.length) console.log(`${path.basename(f)}: SMALL ${sm.length} text(s) under 0.45 on screen (warning): ` + sm.slice(0, 6).map(q => `"${q.text}" ${q.screen} at ${q.x}`).join("; "));
  }
  console.log(bad ? `${bad} level(s) with hidden or crowded words` : "no hidden or crowded words");
  process.exit(bad ? 1 : 0);
}
