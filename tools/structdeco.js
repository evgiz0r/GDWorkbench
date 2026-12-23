// node tools/structdeco.js <level.gdlvl> [--route <wip.json | solution.json>] [--spec '<json>'] [--out <file>]
//   -> the level's gameplay structures dressed by the structure deco pass (what make.js runs as its deco step)
//
// THE STRUCTURE DECO PASS (DECOART.md "The structure deco pass"; Evgeni 2026-11-26: "i want to use the deco knowledge we
// now gaining later during the deco stage"). One place that applies what the deco-art thread learned, so every new level
// gets it, not only the Hellgate copies:
//   designs per structure   a design follows the whole structure (tools/structdesign.js: outline, inline, inner base,
//                           corners and notches, slopes both ways), not one box per block
//   one look per section    one block design (+ palette + 3D effect) per section, changed only when the vibe changes,
//                           2-3 looks a level at most ("the director"): a structure takes the look of the section its left
//                           end is in, so a structure is never cut in two looks
//   3D                      effects: depth, bevel, long depth, depth + bevel
//   big structures inside   panel seams, rivets, lamps, a layer line along the shape, a top-lit gradient (interior/shade)
//   holders                 islands held by ropes / chains / rods near their ends, bridges between close islands, never
//                           where the route passes, never across a portal (tools/connect.js)
// Jump indicators (style, a colour away from the hazards) stay in make.js's indicator step (tools/indstyles.js).
// Spec key (make.js):
//   "structures": true                                      the defaults: layered, fire palette (ice for an ice theme),
//                                                           chain holders, inside on
//   "structures": {"design": "inner base", "pal": "ice", "effects": ["depth"], "holders": "rope", "interior": true}
//   "structures": {"sections": [{"from": 0, "design": "layered", "pal": "fire"}, {"from": 120, "design": "nested frames",
//                  "pal": "ice", "effects": ["bevel"]}], "holders": "chain"}      from = block column
//   "theme": a design theme (tools/designthemes.js: hellgate, frost, toxic, void, temple) for the level or a section; any
//   field next to it overrides the theme's ({"theme": "frost", "spikes": "glow"}), or no theme and every field given:
//   themes are presets, changed or extended on the fly when making a level (Evgeni). Its spikes / saws designs dress the
//   section's hazards (tools/spikedesign.js) in the same palette; its indicator goes to make.js's indicator step.
//   pal: a name in tools/blockdesigns.js PAL (ice, fire, toxic, void, gold), {role: [r, g, b], ...} for every role, or
//   {"extends": "ice", "line": [r, g, b]} = another palette with some roles changed
//   holders: false = none. Channels: a look's palette takes 10 channels (912, 922, 933 for the 1st-3rd palette), its hazards 7 (943, 950, 957); "ch0" / "hazCh0" lists change them.
//   pass(level, events, opts) -> {objects, header, notes}: deco only, the gameplay never changes (no re-solve)
"use strict";
const fs = require("fs");
const K = require("./scenekit.js"), SD = require("./structdesign.js"), CN = require("./connect.js"), B = require("./blockdesigns.js");
const SOLID = id => (id >= 1 && id <= 7) || id === 1338;
const PORTAL = new Set([12, 13, 47, 111, 660, 745, 1331, 1933, 10, 11, 200, 201, 202, 203, 1334, 99, 101, 286, 287]);
const CH0 = [912, 922, 933, 600, 610, 640, 650], HAZ0 = [943, 950, 957, 620, 627, 660, 667], MAX_LOOKS = 3;   // 4th / 5th palette (sectionlook materials, 2026-11-30) on 600-633, 6th / 7th (a rainbow level: 7 colours, GDLM 113, 2026-12-11) on 640-673   // blocks 10 channels each, hazards 7

// a section's look: the level's defaults, then its design theme (tools/designthemes.js resolve: a name, a theme with fields
// changed, or a whole new combination), then the section's own fields
// the structures' patterns join PATTERN groups by their block cell, so a scene can move the pattern (scenes/decochunk.js
// `texfx`): column mod 8 (TEX_COL + 0..7: strips running sideways), row mod 8 (TEX_ROW + 0..7: rows rising / falling) and
// chess parity (TEX_CHESS + 0..1). Fixed shapes the eye reads at once (Evgeni 2026-11-30: a dip sliding along columns
// felt "stuck sometimes and moves on very big structures"; "strips, or chess style, or up down ... with clear visibility").
// 18 groups for any level length; a piece joins all three, a scene drives one family.
const TEX_W = 30, TEX_G0 = 6200, TEX_COL = 6200, TEX_ROW = 6210, TEX_CHESS = 6220, M8 = v => ((v % 8) + 8) % 8;
const TEXG = q => { const c = Math.floor(q.x / TEX_W), r = Math.floor(q.y / TEX_W); return [TEX_COL + M8(c), TEX_ROW + M8(r), TEX_CHESS + (((c + r) % 2) + 2) % 2]; };
function normalise(opts, spec = {}) {
  if (opts === true || opts == null) opts = {};
  const DT = require("./designthemes.js");
  const themeName = spec.theme && (typeof spec.theme === "string" ? spec.theme : spec.theme.name);
  const look = e => { const t = e.theme ? DT.resolve(typeof e.theme === "string" ? e.theme : e.theme) : null;
    const own = Object.assign({}, e); delete own.theme; delete own.sections; delete own.from;
    return Object.assign({}, t || {}, ...Object.entries(own).filter(([, v]) => v !== undefined).map(([k, v]) => ({ [k]: v }))); };
  const top = look(opts);
  const base = Object.assign({ design: "layered", pal: themeName === "ice" ? "ice" : "fire", effects: [] }, top);
  const secs = (opts.sections && opts.sections.length ? opts.sections : [{ from: 0 }]).map(s => Object.assign({}, base, look(s), { from: s.from || 0 })).sort((a, b) => a.from - b.from);
  return { secs, holders: opts.holders === undefined ? (top.holders || "chain") : opts.holders, interior: opts.interior !== false, lights: opts.lights, ch0: opts.ch0, hazCh0: opts.hazCh0, bgCh0: opts.bgCh0, maxLooks: opts.maxLooks, backdrops: opts.backdrops !== false, sky: opts.sky || {}, floor: opts.floor === undefined ? 4 : opts.floor === false ? 0 : opts.floor,   /* NO GROUND by default (Evgeni 2026-12-14, g165): GD's ground hidden, our own floor rows */ skies: opts.skies !== false && !spec.theme, separation: opts.separation, bgart: opts.bgart };
}

// DETAIL LEVELS AND AN OBJECT BUDGET (Evgeni 2026-12-09: GDLM 111, the 3-minute tower, came out at 87.9k objects; GD marks a
// level over 40,000 -- tools/levelbudget.js). opts.budget = the most objects this pass may add: it dresses at the richest
// detail level that fits, each level cheaper than the one before, the look kept as long as it can be:
//   0  everything
//   1  3D sides as one sweep + one strip a face (not three of each); no flank pebbles or banded bodies on spikes
//   2  the insides' shade steps every 2 rows, their plates twice as long and tall; no costly shapes (spikedesign cost() over 8)
//      in the hazards' mix
//   3  the shade every 3 rows, seams without their lit edge or studs; 3D spikes only the faces and edges that show (prismlite)
//   4  the insides: the shade alone, one band a piece (no seams, no lamps)
//   5  the insides of big structures one flat fill in the base colour (still covers the body: tools/thin.js hollows it)
//   6  3D spikes as their showing side faces only (prismmin), no hazard glow, only the cheapest designs (cost 3 or less) mixed in
//   7  3D blocks as their lit faces only: no groove down the faces, no far rim, no corner edges, of the bevel only the lit top
//   8  3D hazards plain: the prism / disc with its own small front part, no design on top (3D blocks keep 3D hazards)
//   9  flat hazards (no 3D spikes / saws)
//   10 no 3D on the blocks
// opts.lod = start at that level (no budget: just that level). The note says which level was used and why.
const LOD_MAX = 10, LOD_NOTE = ["full", "lite 3D sides, no spike flanks / grain", "shade every 2 rows, plates 2x, no costly spike shapes", "shade every 3 rows, seams plain, lite 3D spikes",
  "insides: one shade band, no seams", "insides one flat fill", "3D spikes: faces only, no hazard glow, cheap designs", "3D blocks: lit faces only (no groove, rim, corner edges, bevel lines but the top)", "3D hazards plain (the prism / disc alone, no design; kept hazards: no 3D blocks in every 2nd section)", "flat hazards (kept hazards: no 3D blocks in 2 of 3 sections)", "no 3D blocks"];
// HAZARDS IN THEIR OWN COLOURS (Evgeni 2026-12-11 on Hellgate 1:30 v11: "its hard to tell from background to the actual hazards
// ... super black or those fountains just look like hazards ... while some spikes are less visible. we need to clearly
// differentiate"): with spec.contrast.hazards the hazards no longer wear the section's structure palette (a red spike on an
// orange block vanished). "black" = black means danger: near-black bodies, a white-hot edge and core, a glow in the hue
// opposite the structures (nothing else in the level may be black: the board / fountains / towers keep off it); "hue" = one
// reserved hue opposite the structures', bright, with a white edge. Without contrast: the section's palette, as before.
const hsv = (h, sat, v) => { h = ((h % 360) + 360) % 360 / 60; const c = v * sat, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c;
  const [r, g, b] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x]; return [r, g, b].map(q => Math.round((q + m) * 255)); };
// THE DEFAULT since Evgeni's pick (2026-12-11, card: "C: black hazards + sweeping bands"): every dressed level (spec.structures)
// gets black hazards, a screen-wide board lit in sweeping bands and the light stepping every half beat; spec.contrast = {...}
// to change a part, false = the old look (hazards in the section palette, no board, the section's own pace)
const CONTRAST_DEFAULT = { hazards: "black", board: "bands", pace: true };
function contrastOf(spec) {
  if (!spec || spec.contrast === false) return null;
  if (spec.contrast && typeof spec.contrast === "object") return Object.assign({}, CONTRAST_DEFAULT, spec.contrast);
  return spec.structures ? Object.assign({}, CONTRAST_DEFAULT) : null;
}
function hazardPal(P, s, ct) {
  const mode = ct && ct.hazards; if (!mode) return P;
  const hue = ct.hazardHue != null ? +ct.hazardHue : ((s && s.hue != null ? +s.hue : 0) + 180) % 360;
  if (mode === "hue") return { line: [255, 255, 255], inner: hsv(hue, 0.85, 1), deep: hsv(hue, 1, 0.55), shadow: hsv(hue, 1, 0.18), glow: hsv(hue, 0.9, 1), core: hsv(hue, 0.25, 1), detail: [255, 255, 255] };
  // "ember" (Evgeni 2026-12-14 on Hellgate: "the spikes/saws are very ugly compared to the rest"): still black bodies with a
  // white-hot rim (his pick C), but the inside burns -- a dark-red heart and an ember-gold glow and core in the theme's own heat,
  // not the opposite hue (a cyan halo in a red world read as foreign)
  if (mode === "ember") { const eh = ct.hazardHue != null ? +ct.hazardHue : 38;
    return { line: [255, 244, 225], inner: [70, 10, 6], deep: [10, 2, 2], shadow: [0, 0, 0], glow: hsv(eh, 0.8, 1), core: hsv(eh, 0.45, 1), detail: [255, 236, 200] }; }
  return { line: [255, 250, 240], inner: [12, 6, 10], deep: [4, 2, 4], shadow: [0, 0, 0], glow: hsv(hue, 0.85, 1), core: [255, 255, 255], detail: [255, 255, 255] };
}
function pass(level, events, opts, spec) {
  const b = opts && typeof opts === "object" && opts.budget != null && opts.budget !== false ? Math.max(1, +opts.budget) : 0, lod0 = opts && typeof opts === "object" ? +opts.lod || 0 : 0;
  if (!b) return lod0 ? passAt(level, events, opts, spec, lod0) : passAt(level, events, opts, spec, 0);
  const tried = [];
  for (let lod = lod0; ; lod++) { const r = passAt(level, events, opts, spec, lod); tried.push(r.objects.length);
    if (r.objects.length <= b || lod >= LOD_MAX) { r.lod = lod;
      r.notes.unshift(`${r.objects.length <= b ? "" : "!! "}detail level ${lod} (${LOD_NOTE[lod]}): ${r.objects.length} objects for a budget of ${b}` + (tried.length > 1 ? ` (levels ${lod0}-${lod}: ${tried.join(" -> ")})` : ""));
      return r; } }
}
function passAt(level, events, opts, spec, lod) {
  const o = normalise(opts, spec), notes = [];
  // hazards in their own colours (contrastOf) are the one thing the budget never takes from: their glow, design and 3D stay
  // whatever the detail level (2026-12-11: at level 8 the black spikes lost their white rim and vanished on dark blocks)
  const keepHaz = !!(contrastOf(spec) || {}).hazards, hl = keepHaz ? Math.min(lod, 5) : lod;
  // with the hazards kept, levels 8 / 9 (hazard steps) take the blocks' 3D off every 2nd / 2 of 3 sections instead, so a tight
  // budget keeps 3D in part of the level rather than none (GDLM 110 v12: 24.0k at level 7, 18.1k at 10, budget 23.2k)
  const flat3d = i => lod >= 10 || (keepHaz && (lod === 8 ? i % 2 === 1 : lod === 9 ? i % 3 !== 0 : false));
  if (lod >= 1) o.secs = o.secs.map((s, i) => Object.assign({}, s, { flank: false, grain: false }, hl >= 6 ? { hazardGlow: false } : {}, hl >= 9 ? { hazards3d: false } : {}, flat3d(i) ? { effects: [] } : {}));

  // palettes: one channel block per distinct palette
  const palKey = p => typeof p === "string" ? p : JSON.stringify(p), pals = new Map(), hpals = new Map();
  const ch0 = o.ch0 || CH0, hz0 = o.hazCh0 || HAZ0, SPK = require("./spikedesign.js");
  // MORE PALETTES THAN CHANNEL SLOTS (Hellgate 90 v8, 2026-12-07: a new world every 4 bars on a 94 s level asked for 15+
  // palettes and the whole deco pass was skipped): keep the first slots' palettes and give every later section the kept
  // palette nearest its own (base, deep, glow, line, inner by RGB distance); the section keeps its own design, material,
  // effects and items, only its colours are shared
  const palOf = p => typeof p === "string" ? B.PAL[p] : p, keyRgb = ["base", "deep", "glow", "line", "inner"];
  const palDist = (a, b) => keyRgb.reduce((d, k) => d + (a[k] && b[k] ? a[k].reduce((e, v, j) => e + (v - b[k][j]) ** 2, 0) : 0), 0);
  { const kept = []; let shared = 0;
    for (const s of o.secs) { const k = palKey(s.pal); if (kept.some(q => palKey(q) === k)) continue;
      if (kept.length < ch0.length) { kept.push(s.pal); continue; }
      const P = palOf(s.pal); if (!P) continue;
      let best = kept[0], bd = Infinity; for (const q of kept) { const Q = palOf(q), d = Q ? palDist(P, Q) : Infinity; if (d < bd) { bd = d; best = q; } }
      const from = k; o.secs.forEach(t => { if (palKey(t.pal) === from) t.pal = best; }); shared++; }
    if (shared) notes.push(`structures: ${shared} section palette(s) past the ${ch0.length} channel slots share the nearest kept palette`); }
  for (const s of o.secs) if (!pals.has(palKey(s.pal))) {
    if (pals.size >= ch0.length) throw new Error(`structures: more than ${ch0.length} palettes`);
    const P = typeof s.pal === "string" ? B.PAL[s.pal] : s.pal; if (!P) throw new Error("structures: no palette " + s.pal);
    pals.set(palKey(s.pal), B.channels(P, ch0[pals.size]));
    // the hazards' roles from the same palette (spikedesign's 7 roles), on their own channels
    const HP = hazardPal(P, s, contrastOf(spec));
    const C = {}, defs = {}; SPK.ROLES.forEach((r, i) => { C[r] = hz0[hpals.size] + i; defs[C[r]] = Object.assign({ rgb: HP[r] },
      r === "glow" ? { opacity: 0.6, blend: true } : r === "core" ? { opacity: 0.8, blend: true } : r === "detail" ? { blend: true } : {}); });
    hpals.set(palKey(s.pal), { C, defs });
  }
  let header = level.header;
  for (const p of pals.values()) header = K.channels(header, p.defs);
  if (o.secs.some(s => s.spikes || s.saws)) for (const p of hpals.values()) header = K.channels(header, p.defs);
  const looks = new Set(o.secs.map(s => s.design + "|" + palKey(s.pal) + "|" + [].concat(s.effects || []).join("+")));
  if (looks.size > (o.maxLooks || MAX_LOOKS)) notes.push(`WARN ${looks.size} structure looks: the rule is 2-3 a level (knowledge/checklist.md "One block design and one spike design at a time")`);
  // whole structures, each to the section of its left end
  const blocks = level.objects.filter(b => SOLID(b.id));
  // ONE FLOOR (Evgeni 2026-11-30 on the deco chunk: "they all seem like they have a cut in the middle ... this half old half
  // new looks ugly"): GD's own ground (hexagon tiles) under our designed structures read as two levels in one. floor: N
  // hides GD's ground and middleground (options 2899, confirmed in GD; the ground still holds the player) and lays N rows
  // of blocks under y 0 as deco cells, dressed with the structures (blocks standing on the ground join it)
  const nFloor = o.floor === true ? 4 : +o.floor || 0, floorB = [];
  if (nFloor) { const xs = playXs(level), xa = Math.floor((Math.min(0, ...xs) - 600) / 30), xb = Math.ceil((Math.max(...xs) + 600) / 30)   /* as far as the sky (a screen past the last gameplay); further would lengthen the level: GD ends it after its last object */;
    for (let c = xa; c <= xb; c++) for (let r = 1; r <= nFloor; r++) floorB.push({ id: 1, x: c * 30 + 15, y: 15 - r * 30, floor: true }); }
  const secOf = x => { let k = 0; o.secs.forEach((s, i) => { if (x >= s.from * 30 - 1) k = i; }); return k; };
  // SMOOTH CORRIDOR WALLS in the structures' palette (Evgeni 2026-12-14 on Hellgate's smooth ship: "there is no deco, its just
  // ugly"): tools/smoothfly.js draws its curved walls on 890 (fill) / 891 (edge) / 892 (inlines, ribs) in a fixed blue; they take
  // the look of the section they stand in -- the body in its base, the edge in its line colour, the panels in its inner colour
  { const sw = level.objects.filter(q => q.id === 211 && q.props && ["890", "891", "892"].includes(String(q.props[21])));
    if (sw.length) { const xm = sw.reduce((a, q) => a + q.x, 0) / sw.length, P = palOf(o.secs[secOf(xm)].pal) || {};
      const dk = (c, f) => c && c.map(v => Math.round(v * f));
      header = K.channels(header, { 890: { rgb: P.base || dk(P.deep, 2) || [40, 12, 10] }, 891: { rgb: P.line || P.glow || [255, 120, 40] }, 892: { rgb: dk(P.inner || P.line, 0.75) || [150, 50, 20] } });
      notes.push(`smooth walls: ${sw.length} pieces in the look at x ${Math.round(xm)}`); } }
  const groups = o.secs.map(() => []);
  // THE FLOOR CHANGES WITH THE SECTION (Evgeni 2026-11-30: "complete different texture on the blocks" per section): with
  // more than one look, the floor rows go by each block's own x (a seam at the section change), not with the structure
  // they touch (the whole floor was one structure, so section 0's look covered the level)
  const splitFloor = nFloor && new Set(o.secs.map(s => s.design + "|" + palKey(s.pal))).size > 1;
  if (splitFloor) for (const b of floorB) groups[secOf(b.x - 15)].push(b);
  const dressB = splitFloor ? blocks : blocks.concat(floorB);
  for (const st of SD.structures(dressB)) {
    let cmin = Infinity; for (const k of st.S) cmin = Math.min(cmin, +k.split(",")[0]);
    const x0 = cmin * 30 + st.ox;
    const mine = dressB.filter(b => st.S.has(Math.round((b.x - 15 - st.ox) / 30) + "," + Math.round((b.y - 15 - st.oy) / 30)));
    // A LONG STRUCTURE CHANGES WITH THE SECTION TOO (the jade section of ThroughHell's section looks kept the hell ceiling and
    // floor it passed under): with more than one look, a structure over 12 blocks wide that crosses a section change is dressed
    // in parts, each block by its own x, like the floor
    let cmax = -Infinity; for (const k of st.S) cmax = Math.max(cmax, +k.split(",")[0]);
    if (splitFloor && cmax - cmin > 12 && secOf(x0) !== secOf((cmax + 1) * 30 + st.ox - 1)) for (const b of mine) groups[secOf(b.x - 15)].push(b);
    else groups[secOf(x0)].push(...mine);
  }
  // holders first, so their pieces are known before the structures are dressed
  let tally = {}, conns = [], brick = [];
  const styleOf = i => (o.holders && o.secs[i].holders) || o.holders;
  // SMALL TOPS HANG SOFT (Evgeni 2026-11-27, hellgate: "1 block tops, we would usually hold with rope or chain or whatever
  // we have"): a brick pillar is for big structures; an island SMALL_TOP wide or less keeps the soft holder (chain)
  // and a triangle top too (Evgeni 2026-11-27: "1 block should be by chain, same for triangle top"): a brick pillar whose
  // end meets a slope hangs on a chain instead
  const slopeEnd = q => blocks.some(b => b.id === 1338 && Math.abs(b.x - q.x0) < 16 && (Math.abs(b.y - q.y1) < 31 || Math.abs(b.y - q.y0) < 31));
  const SMALL_TOP = 2, styleFor = q => { const st = styleOf(secOf(Math.min(q.x0, q.x1))); return st === "brick" && ((q.w || 1) <= SMALL_TOP || slopeEnd(q) || q.uneven) ? "chain" : st; };   // an uneven top hangs soft (connect.js)
  if (o.holders) {
    const pathCells = events ? CN.routeCells(level, events) : new Set();
    if (!events) notes.push("WARN holders without a route: nothing kept clear for the player");
    const breaks = level.objects.filter(b => PORTAL.has(b.id)).map(b => b.x);
    const hazCells = new Set(level.objects.filter(h => SPK.kindOf(h.id)).map(h => Math.floor(h.x / 30) + "," + Math.floor(h.y / 30)));
    const anyBrick = o.secs.some((s, i) => styleOf(i) === "brick");
    conns = CN.connectors(blocks, { pathCells, breaks, hazCells, pairFrom: anyBrick ? 5 : 2 });
    for (const q of conns) tally[q.kind] = (tally[q.kind] || 0) + 1;
    const solid = blocks.map(b => Math.floor(b.x / 30) + "," + Math.floor(b.y / 30));
    brick = conns.filter(q => styleFor(q) === "brick" && q.x0 === q.x1);
    const squares = new Set(blocks.filter(b => b.id !== 1338).map(b => Math.floor(b.x / 30) + "," + Math.floor(b.y / 30)));
    CN.brickParts(brick, solid, squares).forEach((g, k) => { brick[k].brick = g;
      const i = secOf(Math.min(brick[k].x0, brick[k].x1));
      /* fillets are drawn by connect.js in the hanger's look (Evgeni: "of the hanger type, not the structure") */ });
  }
  const out = [];
  if (nFloor) { out.push(K.trig(2899, -2, { 161: "1", 195: "1" }));
    // past the floor's end: one wide slab whose centre stays inside the level (GD ends a level 90 after its last object's
    // centre, so a wide piece covers the run to the end wall without making the level longer)
    const fC = pals.get(palKey(o.secs[o.secs.length - 1].pal)).C, fx1 = Math.max(...floorB.map(b => b.x)) + 15;
    // round 6 ("in some places the background is just squares ... in the end"): 3000 wide (the viewer's end screen looks
    // past the end wall), in the floor's deep colour with its row seams and its lit top line, so it reads as the same floor
    const SW = 3000, sc = fx1 - 150;
    out.push(K.obj(211, sc, -nFloor * 15, { ch: fC.deep || fC.base, z: "T1", zo: 3, sx: SW / 30, sy: nFloor }));
    for (let r = 1; r < nFloor; r++) out.push(K.obj(211, sc, -r * 30, { ch: fC.inline || fC.line, z: "T1", zo: 4, sx: SW / 30, sy: 2.6 / 30 }));
    out.push(K.obj(211, sc, -1.5, { ch: fC.line || fC.hi, z: "T1", zo: 4, sx: SW / 30, sy: 3 / 30 })); notes.push(`floor: ${nFloor} rows of designed blocks under the ground, GD's ground and middleground hidden`); }
  // NO LOOK SPILLS INTO THE NEXT (Thumper jumper, Evgeni 2026-11-30: "some kind of color mering in the connecting point"):
  // a structure dressed in parts gives each part its own outer rim, halo and light strips, and the part's edge at the cut is
  // not an outer edge -- its glow and light ran over the other section's blocks. A part's pieces that reach over 4 units
  // into a block of another part are left out (the forged joint covers the cut). the joint sheet (tools/joints.js) crops every seam to check it by eye.
  const ownerOf = new Map(); groups.forEach((g, i) => { for (const b of g) ownerOf.set(Math.round((b.x - 15) / 30) + "," + Math.round((b.y - 15) / 30), i); });
  const drawnBox = require("./decogeom.js").drawn, spills = (q, i) => { const b = drawnBox(q); if (!b) return false;
    for (let c = Math.floor((b.x0 + 4) / 30); c <= Math.floor((b.x1 - 4) / 30); c++) for (let r = Math.floor((b.y0 + 4) / 30); r <= Math.floor((b.y1 - 4) / 30); r++) { const g = ownerOf.get(c + "," + r); if (g != null && g !== i && o.secs[g] && (o.secs[g].design !== o.secs[i].design || palKey(o.secs[g].pal) !== palKey(o.secs[i].pal))) return true; } return false; };
  let nSpill = 0;
  o.secs.forEach((s, i) => { if (!groups[i].length) return;
    const d = SD.dress(groups[i], s.design, pals.get(palKey(s.pal)).C, { effects: [].concat(s.effects || []), interior: o.interior, lod, texture: s.texture, shapes: s.shapes, texGroup: o.texGroup || TEXG, motif: s.motif != null ? s.motif : i });
    const keep = splitFloor ? d.filter(q => !spills(q, i)) : d; nSpill += d.length - keep.length; out.push(...keep); });
  if (nSpill) notes.push(`${nSpill} deco piece(s) that reached into another section's blocks left out`);
  // THE SEAM WHERE TWO LOOKS MEET (Evgeni 2026-11-30: "just the connecting points need to make not too wierd ... how to stitch
  // two decos on blocks together"; 2026-12-01 on grey lattice glued to red panels: "what can we do with such connections" ->
  // "Pillar or trim", "something fittin the deco not just blank"): where a structure runs on across a section change, a PILLAR
  // stands over the cut, built from the two looks' own parts -- a shaft in the old look's deep colour, the new look's rim
  // (line) down both edges, the old look's glow as a thin core, a small diamond stud per row in the new look's hot colour, and a
  // capital on top and a base below that stand 4 units proud in the rim colours -- drawn above the textures (zo 20+), so the
  // handover reads as architecture, not as a texture cut in half. tools/blockpattern.js seams() is the check.
  // Where it stands: every edge between two touching blocks of different looks -- a long structure cut at a section change,
  // and two structures of different sections that touch (tools/blockpattern.js seams() is the check)
  if (splitFloor) { const lookOf = i => palKey(o.secs[i].pal) + "|" + o.secs[i].design, cols = new Map();
    for (const [key, i] of ownerOf) { const [c, r] = key.split(",").map(Number), j = ownerOf.get((c + 1) + "," + r);
      if (j == null || j === i || lookOf(j) === lookOf(i)) continue;
      const xb = (c + 1) * 30; if (!cols.has(xb)) cols.set(xb, []); cols.get(xb).push({ r, A: i, B: j }); }
    const has = (c, r) => ownerOf.has(c + "," + r);
    const pillar = (xb, r0, r1, A, Bc) => { const cb = xb / 30, yb = r0 * 30, yt = (r1 + 1) * 30, ym = (yb + yt) / 2, H = yt - yb;
      const W = 12, piece = (x, y, w, h, ch, zo, extra) => out.push(K.obj(211, x, y, Object.assign({ ch, z: "T1", zo, sx: w / 30, sy: h / 30 }, extra || {})));
      piece(xb, ym, W, H, A.deep || A.base, 20);                                   // the shaft
      piece(xb - W / 2 + 1, ym, 2, H, Bc.line || Bc.hi, 21); piece(xb + W / 2 - 1, ym, 2, H, Bc.line || Bc.hi, 21);   // rims
      piece(xb, ym, 1.6, H - 8, A.glow || A.core || A.line, 21);                    // the glowing core
      for (let r = r0; r <= r1; r++) out.push(K.obj(211, xb, r * 30 + 15, { ch: Bc.core || Bc.glow || Bc.hi, z: "T1", zo: 22, sx: 0.2, sy: 0.2, rot: 45 }));   // studs
      const top = has(cb - 1, r1 + 1) || has(cb, r1 + 1), bot = has(cb - 1, r0 - 1) || has(cb, r0 - 1);
      if (!top) { piece(xb, yt - 2.5, W + 8, 5, Bc.line || Bc.hi, 22); piece(xb, yt - 0.8, W + 8, 1.6, Bc.hi || Bc.line, 23, { hsv: "0a1a1.15a0a0" }); }   // capital
      if (!bot) { piece(xb, yb + 2.5, W + 8, 5, A.line || A.hi, 22); } };                                                                               // base
    const runs = rows => { rows.sort((p, q) => p.r - q.r); const out2 = []; for (let i = 0; i < rows.length;) { let j = i; while (j + 1 < rows.length && rows[j + 1].r === rows[j].r + 1) j++; out2.push([rows[i], rows[j]]); i = j + 1; } return out2; };
    for (const [xb, list] of [...cols].sort((p, q) => p[0] - q[0])) { let nj = 0;
      for (const [f, l] of runs(list)) { pillar(xb, f.r, l.r, pals.get(palKey(o.secs[f.A].pal)).C, pals.get(palKey(o.secs[f.B].pal)).C); nj++; }
      notes.push(`seam at x ${xb}: ${nj} pillar(s)`); }
    // a brick HOLDER drawn in its own (hanger's) look beside a structure's body: the same pillar on each side where they touch,
    // in the structure's look (ThroughHell v5.13 at 12.8 s: a pale brick holder glued to the dark ceiling; Evgeni 2026-12-01 on the
    // grey lattice against red panels: "Pillar or trim")
    let nh = 0;
    for (const bq of brick) { const g = bq.brick; if (!g || !g.bw) continue;
      for (const [xs, side] of [[g.cx - g.bw / 2, -1], [g.cx + g.bw / 2, 0]]) { if (Math.abs(xs / 30 - Math.round(xs / 30)) > 0.01) continue;
        const cb = Math.round(xs / 30), rows = [];
        for (let y = Math.min(bq.y0, bq.y1) + 15; y < Math.max(bq.y0, bq.y1); y += 30) { const r = Math.floor(y / 30), i = ownerOf.get((cb + side) + "," + r); if (i != null) rows.push({ r, A: i }); }
        for (const [f, l] of runs(rows)) { const C0 = pals.get(palKey(o.secs[f.A].pal)).C; pillar(xs, f.r, l.r, C0, C0); nh++; } } }
    if (nh) notes.push(`holder joints: ${nh} pillar(s) where a brick holder meets a structure`); }
  // SEPARATION: OUTLINE, DARK RIM, DROP SHADOW (Evgeni 2026-12-12, on top levels' shots: "a good outline difference between the
  // background and structures/hazards ... the outline + small shadows, or clearer edges and consistent coloring"): every
  // structure (blocks + slopes as one shape, tools/outline.js) gets, behind it on B2 (over the board on B3, under the body):
  // a dark rim SEP.rim units wide hugging the whole outline, and a soft shadow SEP.shadow units further, shifted down-right,
  // so a structure stands off any background. One rim colour for every structure (dark, in the level's first palette's hue),
  // so the class reads the same all level. 2 rectangles an edge. spec.structures.separation: false = off, {rim, shadow} widths.
  const SEP = o.separation === false ? null : Object.assign({ rim: 4, shadow: 9, dx: 5, dy: -5 }, typeof o.separation === "object" ? o.separation : {});
  if (SEP) { const OL = require("./outline.js"), cellsOf = new Set(), slp = [];
    for (const b of dressB) { const c = Math.floor(b.x / 30), r = Math.floor(b.y / 30); if (b.id === 1338) slp.push({ c, r, flipX: !!b.flipX, flipY: !!b.flipY }); else cellsOf.add(c + "," + r); }
    const lps = OL.loops(cellsOf, slp), onGround = e => !nFloor && e.a[1] === 0 && e.b[1] === 0;
    const P0 = palOf(o.secs[0].pal) || {}, base = P0.deep || P0.base || [40, 20, 30], dark = base.map(v => Math.round(v * 0.18));
    header = K.channels(header, { 836: { rgb: dark }, 837: { rgb: [0, 0, 0], opacity: 0.45 } });
    let nr = 0;
    for (const L of OL.inlines(lps, [[-SEP.rim / 2, SEP.rim, "rim"], [-(SEP.rim + SEP.shadow / 2), SEP.shadow, "shadow"]], { skip: onGround })) {
      const sh = L.tag === "shadow"; out.push(K.obj(211, L.x + (sh ? SEP.dx : 0), L.y + (sh ? SEP.dy : 0), { ch: sh ? 837 : 836, z: "B2", zo: sh ? -2 : -1, sx: L.len / 30, sy: L.th / 30, rot: L.rot })); nr++; }
    notes.push(`separation: ${lps.length} outlines, ${nr} rim / shadow pieces (dark rim ${SEP.rim}, shadow ${SEP.shadow} at ${SEP.dx},${SEP.dy})`); }
  // skies and backdrops: a section with a theme gets its sky (colour triggers at its start, unless a theme kit owns the
  // colours) and its backdrop option drawn over its span, on 4 channels per palette (880, 884, 888 ...)
  const BD = require("./backdrops.js"), bg0 = o.bgCh0 || [880, 884, 888, 892, 896], bgs = new Map(), warned = new Set(); let nb = 0, ns = 0;
  const end = Math.max(...playXs(level)) + 300;   // from the last GAMEPLAY object: from the last object, each deco pass added a screen (decobook th-p4, Evgeni 2026-12-03: "why such long ending into no texture": 46 blocks after the last play)
  const hell = [];   // sections of a theme with ladder "hell": drawn by tools/hellsky.js after this loop
  // BACKGROUND ART (Evgeni 2026-12-14 on Hellgate 1:30: "hellish deco parts for hell ... no default background"): structures.bgart =
  // {scenes: ["hell", ...], every: N} draws the background art kit's painted scenes (tools/bgart.js: sun, mountains, volcano, burnt
  // city, dead trees, lava, a frame) behind the whole level, one stretch per N song sections (spec.sectionsInfo, else the looks),
  // each crossfading into the next; the section skies and backdrops step aside. Stretches of one scene share channels.
  if (o.bgart) { const BA = require("./bgart.js"), ba = o.bgart === true ? {} : o.bgart, names = ba.scenes || ["hell"], every = Math.max(1, ba.every || 1);
    const info = (spec && spec.sectionsInfo) || [], froms = (info.length ? info.map(q => q.from) : o.secs.map(q => q.from)).filter((v, k, a) => a.indexOf(v) === k).sort((p, q) => p - q);
    const cuts = froms.filter((_, k) => k > 0 && k % every === 0).map(c => c * 30), edges = [0, ...cuts, end], W = ba.screen || 820, chOf = new Map();
    let nArt = 0;
    for (let i = 0; i + 1 < edges.length; i++) { const name = names[i % names.length], x0 = edges[i], x1 = edges[i + 1];
      const key = name + "#" + (i % 2); if (!chOf.has(key)) chOf.set(key, 520 + chOf.size * 20);   // same scene, same colours: 2 sets so neighbours can crossfade
      // dim (0..1): the scene's colours stepped down so the play stands in front (deco weaker than hazards and structures)
      const f = ba.dim == null ? 0.72 : 1 - ba.dim, lean = ba.lean !== false, dimC = c => c.map(v => Math.round(v * f)), S0 = BA.SCENES[name],
        S = (f === 1 && !lean) || !S0 ? name : Object.assign({}, S0, { pal: Object.fromEntries(Object.entries(S0.pal).map(([k, v]) => [k, dimC(v)])), layers: S0.layers.filter((l, k, a) => ba.lean === false || !(l.row === "specks" || (l.row === "trees" && a.some((m, j) => j < k && m.row === "trees")))).map(l => Object.assign({}, l, l.tint ? { tint: dimC(l.tint) } : {})) });   // lean (default): one tree row, no specks -- the lag budget (59k objects with all rows on Hellgate 1:30)
      const sc = BA.scene(S, Math.max(0, x0 - W / 2), x1 + W / 2, { ch0: chOf.get(key), g0: 7200 + i * 20, seed: (ba.seed || 11) + i, skip: ba.skip || (nFloor ? ["under"] : []),   /* our floor rows cover the scene's foot */ screen: W, order: i, fade: [i ? x0 : 0, i + 2 < edges.length ? x1 : 1e7] });
      out.push(...sc.objects); header = K.channels(header, sc.channels); nArt += sc.objects.length; }
    if (chOf.size > 4) notes.push(`!! bgart: ${chOf.size} channel sets (520-${520 + chOf.size * 20}) run into the palettes at 600`);
    notes.push(`background art: ${names.join(" / ")} in ${edges.length - 1} stretches (cut at x ${cuts.join(", ") || "none"}), ${nArt} pieces`); }
  if (!o.bgart) o.secs.forEach((s, i) => {
    const x0 = s.from * 30, x1 = i + 1 < o.secs.length ? o.secs[i + 1].from * 30 : end;
    if (s.ladder === "hell" && o.backdrops) { hell.push({ x0, x1, rung: s.rung ?? 2, hue: s.hue }); return; }
    const skies = s.skies || [], sky0 = skies.length ? skies[(s.sky != null ? s.sky : i) % skies.length] : null;
    // lifted until the blocks stand out of it (backdrops.fit); what still fails the contrast rules is a warning
    const P = typeof s.pal === "string" ? B.PAL[s.pal] : s.pal, sky = sky0 && P ? BD.fit(P, sky0) : sky0;
    if (sky && P) for (const w of BD.check(P, sky)) if (!warned.has(w)) { warned.add(w); notes.push(`!! contrast (section ${s.from}): ${w}`); }
    // the middleground (1013 / 1014) too: left undefined the game draws lilac hills (fire kit's note)
    if (sky && o.skies) { const mg = sky.mid || sky.bg.map((v, k) => Math.round((v + sky.ground[k]) / 2)), xt = Math.max(0, x0 - 60);
      out.push(K.colour(xt, 1000, sky.bg, 0.6), K.colour(xt, 1001, sky.ground, 0.6), K.colour(xt, 1013, mg, 0.6), K.colour(xt, 1014, sky.ground, 0.6)); ns++;
      if (i === 0) header = K.channels(header, { 1000: { rgb: sky.bg }, 1001: { rgb: sky.ground }, 1013: { rgb: mg }, 1014: { rgb: sky.ground } }); }
    if (!o.backdrops || !s.backdrops) return;
    const opt = s.backdrop || Object.keys(s.backdrops)[0], names = Array.isArray(opt) ? opt : s.backdrops[opt]; if (!names) return;
    const key = palKey(s.pal) + JSON.stringify(sky && sky.bg);
    if (!bgs.has(key)) { if (bgs.size >= bg0.length) return; const cols = BD.colours(P, sky || { bg: [20, 20, 30] }), b = bg0[bgs.size];
      const C = { far: b, mid: b + 1, light: b + 2, glow: b + 3 };
      header = K.channels(header, { [C.far]: { rgb: cols.far }, [C.mid]: { rgb: cols.mid }, [C.light]: { rgb: cols.light }, [C.glow]: { rgb: cols.glow, blend: true, opacity: 0.35 } });
      bgs.set(key, C); }
    const objs = require("./scenekit.js").splitLong(BD.draw(names, x0, x1, bgs.get(key), { seed: i + 1 }));   // long backdrop strips cut too (decogeom LONG) out.push(...objs); nb += objs.length;
  });
  if (hell.length) { const CTs = contrastOf(spec), HS = require("./hellsky.js").draw(hell, Object.assign({ ch0: 1150, group: 7900 }, o.sky, CTs && CTs.hazards === "black" ? { bright: Math.max(+(o.sky || {}).bright || 0, CTs.skyBright != null ? +CTs.skyBright : 0.45) } : {}));   // black hazards: no near-black ranges behind them (tools/hazcontrast.js LOOKALIKE)   // o.sky: {continuous, moon} (hellsky.js). 1150-1159: 860-869 clashed with themeprops 860-865 (2026-11-30: the first section's mountains came out peach, its "hi" colour)
    out.push(...HS.objects); header = K.channels(header, HS.defs);
    notes.push(`hell sky: ${hell.length} sections, rungs ${hell.map(h => h.rung).join(" ")}, ${HS.objects.length} pieces`); }
  if (ns || nb) notes.push(`backdrops: ${ns} skies, ${nb} background pieces`);
  // block lights: a calm light on the play blocks over the whole level, by section (tools/blocklights.js; Evgeni 2026-11-28)
  if (o.lights !== false) try {
    const BL = require("./blocklights.js"), GD = require("./io.js").GD; Object.assign(GD, require("../lib/sync.js"));
    const tl = GD.SYNC.timeline(GD.makeWorld(level.objects, level.header)), info = (spec && spec.sectionsInfo) || [];
    const parts = info.length ? info.map((s, i) => ({ from: s.from, to: info[i + 1] ? info[i + 1].from : null, kind: s.kind || s.look }))
      : o.secs.map((s, i) => ({ from: s.from, to: o.secs[i + 1] ? o.secs[i + 1].from : null, kind: s.kind }));
    const secs = parts.map(p => { const k = secOf(p.from * 30 + 1), s = o.secs[k], P = typeof s.pal === "string" ? B.PAL[s.pal] : s.pal, ch = pals.get(palKey(s.pal));
      return { x0: p.from * 30, x1: p.to != null ? p.to * 30 : end, kind: p.kind, C: ch.C, defs: ch.defs, pal: P }; });
    const g = (spec && spec.grid) || {}, lo = typeof o.lights === "object" ? o.lights : {};
    const objs = BL.lights(Object.assign({ secs, bpm: g.bpm, t0: (g.t0 || 0) - ((spec && spec.offset) || 0), xOfT: t => GD.SYNC.xOfT(tl, t), tOfX: x => GD.SYNC.tOfX(tl, x), seed: 7 }, lo));
    out.push(...objs); notes.push(`block lights: ${BL.lights.last.styles.join(", ")} (${objs.length} colour triggers)`);
  } catch (e) { notes.push("block lights skipped: " + e.message); }
  // spikes and saws: each in its section's design and palette (deco only, the hazard untouched)
  let nh = 0, fireN = 0;
  // A SPIKE SITS BEHIND THE STRUCTURE IT STANDS ON (Evgeni 2026-11-30, Thumper jumper's wave: "the spike block is seen inside
  // and is squaish, just keep the spikes on the lower layers so we see ony the outside"; "we usually dont want to layer things
  // into the structure as a side effect of something else"): a spike whose base is on a block or slope goes to B1, over the
  // 3D faces but under the structure's T1 body, with its design's front parts on the same layer -- whatever of it reaches
  // into the structure is hidden, only the part out in the open shows. tools/hazlayer.js flags any left above a body.
  const SB = require("./hazlayer.js");
  // which sides of a square spike have something to stand on: a solid in the cell beside its base cell, or the ground
  const GDS = require("./io.js").GD, solidAt = new Set(level.objects.filter(b => { const i = GDS.objInfo(b.id); return i && i.kind === "solid"; }).map(b => Math.round(b.x / 15) + "," + Math.round(b.y / 15)));
  const flankSides = h => { const r = ((h.rot || 0) % 360 + 360) % 360; if (r) return "";
    const by = h.flipY ? h.y + 30 : h.y - 30, ground = !h.flipY && h.y - 15 <= 1;
    return ["L", "R"].filter(sd => ground || solidAt.has(Math.round((h.x + (sd === "L" ? -30 : 30)) / 15) + "," + Math.round(by / 15))).join(""); };
  for (const h of SB.onStructure(level.objects)) { h.props = h.props || {}; h.props[24] = "3"; h.props[25] = "9"; }
  const spinRaw = [];
  o.secs.forEach((s, i) => { if (!s.spikes && !s.saws) return; const C = hpals.get(palKey(s.pal)).C;
    for (const h of level.objects) { const k = SPK.kindOf(h.id); if (!k || secOf(h.x) !== i) continue;
      // a set of designs per section (s.mix false = the one design everywhere), one per hazard by its place
      const base = k === "spike" ? s.spikes : s.saws; if (!base) continue;
      let name = s.mix === false || typeof base !== "string" && !Array.isArray(base) ? base : SPK.pickFor(SPK.mix(base, k, i + 1, hl >= 6 ? 3 : hl >= 2 ? 8 : 0), h); if (!name) continue;   // detail level 2+: no costly shapes (snake 46, totem 18, vase 10 objects) in the mix
      // FIRE ON THE GROUND, sometimes (Evgeni 2026-11-27): a section's "fire": N burns every Nth standing spike instead
      if (k === "spike" && s.fire && !h.flipY && !((h.rot || 0) % 360) && (fireN = (fireN || 0) + 1) % s.fire === 0) name = "fire";
      // 3D blocks -> 3D hazards (Evgeni 2026-12-03: "if 3d structures we need to make sure spike and hazards also bit of 3d";
      // tools/spikedesign.js prism / disc): the hazard swept back by the section's own block depth, under its design
      const d3 = [].concat(s.effects || []).join(" "), D3 = /long depth/.test(d3) ? "long" : /depth/.test(d3) ? "" : null;
      if (D3 != null && s.hazards3d !== false && !/prism|disc/.test(name) && !(SPK.DESIGNS[name] || {}).hideBody) name = (k === "spike" ? "prism" : "disc") + D3 + "+" + name;
      // a 3D hazard wears no bigger flat copy behind it (halo, double): over the side face it read as "two 2d spikes"
      // (Evgeni 2026-12-03); the rest of its design stays
      if (D3 != null && /prism|disc/.test(name)) name = name.split("+").filter(n => !/^(halo|double)$/.test(n)).join("+");
      if (hl >= 8 && /prism|disc/.test(name)) name = name.split("+").filter(n => /prism|disc/.test(n)).join("+");   // detail level 8: the 3D hazard alone
      if (hl >= 3) name = name.replace(/\bprism(long)?\b(?!lite|min)/, (m, l) => "prism" + (l || "") + (hl >= 6 ? "min" : "lite"));
      // VARIANCE AND TEXTURE ON EVERY SPIKE (Evgeni 2026-12-03: "more variance in the spikes. more small small spikes on the
      // side, bit more texture"): little flank spikes (a set picked by place, only on a side with a block or the ground under
      // it) and, on every other spike, the banded body; s.flank / s.grain false = off
      // a shape design (snake, vase, totem) replaces the triangle: no flank spikes or banded body on it
      const shaped = name.split("+").some(n => (SPK.DESIGNS[n] || {}).hideBody);
      if (k === "spike" && s.flank !== false && !shaped) { h._flank = flankSides(h); if (h._flank) name += "+flank"; }
      if (k === "spike" && !shaped && s.grain !== false && (Math.round(h.x / 30) + Math.round(h.y / 30)) % 2 === 0 && !/grain/.test(name)) name += "+grain";
      // LIT HAZARDS (Evgeni 2026-12-03: "the spikes are still much weaker than the structures"): every hazard glows like the
      // lit blocks round it -- a soft glow behind a spike, a round glow behind a saw -- unless its design brings one
      if (s.hazardGlow !== false) { if (k === "spike" && !shaped && !/glow|halo/.test(name)) name += "+glow"; if (k === "saw" && !/glow|forge/.test(name)) name += "+sawglow"; }
      // the square its base stands on, if a block (drawn over the hazard) or the ground is there: the lite prisms leave out
      // what lies inside it (spikedesign prismFaces h._held)
      if (k === "spike" && /prism(long)?(lite|min)/.test(name)) { const r = (h.rot || 0) * Math.PI / 180, up = h.flipY ? -1 : 1, ux = Math.sin(r) * up, uy = Math.cos(r) * up, bx = h.x - 30 * ux, by2 = h.y - 30 * uy;
        if (by2 + 15 <= 1 || solidAt.has(Math.round(bx / 15) + "," + Math.round(by2 / 15))) h._held = [bx - 15, by2 - 15, bx + 15, by2 + 15]; }
      const raw = SPK.dress(h, name, C); delete h._held; if (raw.some(p => p._part && (p._part.spin || p._part.hideBody))) spinRaw.push(...raw);
      const parts = SPK.strip(raw); delete h._flank; nh += parts.length ? 1 : 0; out.push(...parts); } });
  // spinning saw designs (swirlspin, slashspin): a group per saw's parts + its hub, one rotate trigger each (props are shared
  // with the stripped copies, so the groups land on them)
  if (spinRaw.length) { const tr = SPK.spin(level.objects.concat(out), spinRaw), hd = SPK.hideBodies(level.objects.concat(out, tr), spinRaw); out.push(...tr, ...hd);
    if (tr.length) notes.push(`spinning saws: ${tr.length}`); if (hd.length) notes.push("shape spikes: their own triangles faded out (alpha trigger), the shapes drawn in their place"); }
  // THEME PROPS (tools/themeprops.js; Evgeni 2026-11-27: GD's hellish deco, never plain: tinted, lit, grouped, off the route)
  if (o.secs.some(s => s.props && s.props.length)) { const TP = require("./themeprops.js"), clear = events ? CN.routeCells(level, events) : new Set();
    let np = 0, chDone = false;
    o.secs.forEach((s, i) => { if (!s.props || !s.props.length) return;
      const P = typeof s.pal === "string" ? B.PAL[s.pal] : s.pal; if (!chDone && P) { header = K.channels(header, TP.channels(P)); chDone = true; }
      const x0 = s.from * 30, x1 = i + 1 < o.secs.length ? o.secs[i + 1].from * 30 : Infinity, xe = Math.min(x1, Math.max(...level.objects.map(b => b.x)));
      const objs = TP.place(s.props, level, clear, x0, xe, { seed: i + 3, isHazard: h => !!SPK.kindOf(h.id) }); out.push(...objs); np += objs.length; });
    notes.push(`props: ${np} objects (${[...new Set(o.secs.flatMap(s => s.props || []))].join(", ")})${events ? "" : " -- WARN no route: nothing kept clear"}`); }
  // THE HAZARDS' OWN COLOUR GOES WITH THE SECTION (Evgeni 2026-11-30, the teal section: its spikes kept the hell rims): GD
  // draws spikes, saws and plain blocks in Obj (1004), one colour for the whole level; with "objColour": "auto" and more than
  // one palette, a colour trigger on 1004 at each section change turns it to that palette's edge colour
  if (spec && spec.objColour === "auto" && pals.size > 1) { const SK = require("./scenekit.js"); let last = "";
    o.secs.forEach((s, i) => { const P0 = typeof s.pal === "string" ? B.PAL[s.pal] : s.pal, P = P0 && hazardPal(P0, s, contrastOf(spec)), rgb = P && ((contrastOf(spec) || {}).hazards === "black" ? P.inner : (contrastOf(spec) || {}).hazards === "ember" ? P.deep : P.line || P.glow); if (!rgb || rgb.join() === last) return; last = rgb.join();
      out.push(SK.colour(Math.max(15, s.from * 30 - 45), 1004, rgb, i ? 0.4 : 0)); });
    notes.push("Obj colour: one per section palette (colour triggers on 1004)"); }
  if (nh) notes.push(`hazards: ${nh} dressed (${[...new Set(o.secs.map(s => [s.spikes, s.saws].filter(Boolean).join("/")))].join(", ")})`);
  if (o.holders) o.secs.forEach((s, i) => { const mine = conns.filter(q => secOf(Math.min(q.x0, q.x1)) === i);
    // 3D HOLDERS (Evgeni 2026-11-27: "the holders are not 3d but the platform is, a bit annoying"): a section whose
    // structures have depth gives its holders the same side face (connect.js draw depth)
    const fx = [].concat(s.effects || []).join("+"), d = /long depth/.test(fx) ? 14 : /depth/.test(fx) ? 7 : 0;
    for (const st of new Set(mine.map(styleFor))) { const le = CN.looseEnds(mine.filter(q => styleFor(q) === st), { style: st }); if (le.length) console.warn(`structdeco: ${le.length} loose ${st} holder end(s), e.g. x ${Math.round(mine[le[0].i].x0)} (connect.js looseEnds)`); }
    for (const st of new Set(mine.map(styleFor))) out.push(...CN.draw(mine.filter(q => styleFor(q) === st), pals.get(palKey(s.pal)).C, { style: st, depth: d })); });   // 3D again (23:48: "the holder is not 3d so the whole illusion there is wierd"; the 17:58 "no 3d on the holders" was the brick pillars' side face, now a chain twice)
  notes.unshift(`structures: ${SD.structures(blocks).length} dressed in ${looks.size} look(s) (${o.secs.map(s => `${s.from}: ${s.design}/${typeof s.pal === "string" ? s.pal : "custom"}${[].concat(s.effects || []).length ? "+" + [].concat(s.effects).join("+") : ""}`).join(", ")}), +${out.length} objects; holders ${o.holders ? JSON.stringify(tally) : "off"}`);
  return { objects: out, header, notes };
}

// make.js: dress level in place (deco only)
function apply(level, events, spec) {
  if (!spec || !spec.structures) return;
  try {
    // GD'S 40k OBJECT CAP (Hellgate 1:30 v11 came out at 74k, 2026-12-11): with no budget of its own the pass takes what is left
    // under tools/levelbudget.js's mark after the gameplay and the scene, less a reserve for the passes after it (indicators,
    // signature, gate signs), and steps its detail level down to fit; "budget": false = no cap
    let opts = spec.structures; const SO = typeof opts === "object" ? opts : {};
    // Lossless first (tools/thin.js): the scene's deco never in GD's view along the route goes before the pass, and the block
    // insides nothing can reach after it (hollowed blocks before the pass would cut the structures it dresses into rings); the
    // budget counts the hollow it will get
    let hollowAfter = 0;
    if (SO.budget == null) { const LB = require("./levelbudget.js"), TH = require("./thin.js");
      if (events && events.length && SO.thin !== false) { try { const t = TH.thin({ level }, events, { hollow: false }); console.log("   structures: " + t.note); hollowAfter = TH.hollow(level).size; } catch (e) { console.log("   structures: thin skipped (" + e.message + ")"); } }
      const left = LB.MARGIN_OBJ - level.objects.length - (SO.reserve != null ? +SO.reserve : 200) + hollowAfter;
      opts = Object.assign({}, SO, { budget: Math.max(3000, left) });
      console.log(`   structures: object budget ${opts.budget} (${level.objects.length} objects before the pass, ${hollowAfter} block insides to hollow after it, mark ${LB.MARGIN_OBJ})`); }
    const r = pass(level, events, opts, spec);
    for (const o of r.objects) level.objects.push(o); level.header = r.header;
    if (hollowAfter) { const t = require("./thin.js").thin({ level }, events, { cull: false }); console.log("   structures: " + t.note); }
    // NO GLOW ON DRESSED BLOCKS (Evgeni 2026-11-28: "why is our block design not crisp?"): GD draws its own soft glow
    // sprite round blocks 1-7 (square_0N_glow) unless the object's key 96 ("no glow") is 1. Our design covers the block,
    // but the glow spills a few units past every edge: a blur round each structure, in the game and in the viewer. A
    // block under our design gets no glow; decogeom.js GLOW counts the ones left
    const GLOWS = new Set([1, 2, 3, 4, 6, 7, 40, 1903]); let ng = 0;
    for (const b of level.objects) if (GLOWS.has(b.id)) { b.props = b.props || {}; if (b.props[96] !== "1") { b.props[96] = "1"; ng++; } }
    if (ng) console.log(`   structures: glow off on ${ng} blocks (key 96)`);
    for (const n of r.notes) console.log("   " + n);
  } catch (e) {   // loud (2026-12-03: a syntax slip in hellsky.js built five workbook looks with no deco pass and only a quiet line);
    // GDLM_DECO_STRICT=1 (tools/decobook.js) makes it fail the build
    console.log("   !!! structures: the deco pass FAILED and was skipped (" + e.message + ")");
    if (process.env.GDLM_DECO_STRICT === "1") throw e; }
}

// the jump indicators from the design themes: each section's indicator style and an "auto" colour (opposite its hazards),
// unless the spec's "indicators" names its own style / colour
function indicators(spec) {
  const ind = spec.indicators; if (!ind || !spec.structures) return ind;
  let o; try { o = normalise(spec.structures, spec); } catch (e) { return ind; }
  if (!o.secs.some(s => s.indicator)) return ind;
  return Object.assign({}, ind, ind.style ? {} : { style: o.secs.map(s => [s.from, s.indicator || "chevron"]) },
    ind.colour ? {} : { colour: o.secs.map(s => [s.from, s.indicatorColour || "auto"]) });
}
// the x of every gameplay object (blocks, hazards, portals, orbs, pads): deco and triggers left out, so passes that reach "a screen
// past the end" measure from the play, not from the deco an earlier pass already stretched out (GD ends a level after its last object)
function playXs(level) { const GD = require("./io.js").GD, xs = level.objects.filter(b => { const k = (GD.objInfo(b.id) || {}).kind; return k && k !== "decoration" && k !== "trigger"; }).map(b => b.x);
  return xs.length ? xs : level.objects.map(b => b.x); }
// x (units) -> true where the deco pass will give hazards 3D faces (a section with depth blocks, hazards3d not false); for
// scenes that run before the pass (scenes/decochunk.js keeps its flat spike halos off 3D spikes)
function depthAt(spec) {
  let o; try { o = spec && spec.structures ? normalise(spec.structures, spec) : null; } catch (e) { o = null; }
  if (!o) return () => false;
  return x => { let s = o.secs[0]; for (const q of o.secs) if (x >= q.from * 30 - 1) s = q;
    return s.hazards3d !== false && /depth/.test([].concat(s.effects || []).join(" ")); };
}
module.exports = { CONTRAST_DEFAULT, contrastOf, hazardPal, LOD_MAX, LOD_NOTE, passAt, TEX_W, TEX_G0, TEX_COL, TEX_ROW, TEX_CHESS, TEXG, pass, apply, normalise, indicators, depthAt };
if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  const { readGdlvl, writeGdlvl } = require("./io.js"), R = readGdlvl(a[0]);
  let events = null;
  if (opt("--route")) { const j = JSON.parse(fs.readFileSync(opt("--route"), "utf8")); events = (j.solution || j).events; }
  const r = pass(R.level, events, opt("--spec") ? JSON.parse(opt("--spec")) : true, {});
  r.notes.forEach(n => console.log(n));
  const out = opt("--out") || a[0].replace(/\.gdlvl$/, "_dressed.gdlvl");
  writeGdlvl(out, R.rec, { header: r.header, objects: R.level.objects.concat(r.objects) }); console.log("-> " + out);
}
