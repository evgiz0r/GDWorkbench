#!/usr/bin/env node
// node tools/minimal.js <level.gdlvl> [--route route.json] [--spec specs/X.json] [--hue 270] [--shapes orbs|tiles|shards|mix]
//                       [--seed N] [--out levels/<name>.gdlvl] [--name "GDLM ..."] [--seeds] [--no-hazards] [--no-outline]
//                       [--playful [--no-crystal] [--no-reveal]] [--looks red=0,orange=28,...]  (the playful variant, a hue per section look: MINIMAL.md "Playful")
//   --seeds: the route from the spec's seedPresses (a typebuild level's checked section routes, tools/seedsolve.js), when no --route
//   -> MINIMAL DECO: one colour concept over a whole level (Evgeni 2026-12-08: "minimal decoration of single colors ... the
//      background is many layers of soft color of whatever the concept of the theme is ... those shapes move in background
//      layers, where the closer, bigger layers are a bit more visible, are moving faster, and the backwards are moving slower
//      ... a 3D background effect. And the gameplay itself with the blocks is some kind of solid structures ... of the same
//      color ... vibrant ... and on top some effects and shapes moving and some other pattern or symmetrical stuff").
//   The style (MINIMAL.md):
//     - one hue: sky, ground, four background layers, blocks, edges and the pattern all from it (value / saturation steps);
//       each song section turns the hue a little (never out of its family), drops a bit brighter
//     - four parallax layers of flat soft shapes (discs 497, squares / diamonds 211, triangles 693), each locked to the
//       player's x at its own share: the far one follows 88% (slides by slowly, faint, big shapes), the near one 30%
//       (slides fast, brighter, smaller); each layer sways up / down on the bars and its colour breathes on the bar's first beat
//     - the blocks one solid flat colour (211 over each run of cells), a lit line on every open top, inner cells a shade
//       darker; slopes a flat triangle; an OUTLINE round every structure (Evgeni 2026-12-10: "the structures to have some kind of
//       an out line"): a thin line on every open side and bottom, the top line a bit thicker
//     - MINIMAL HAZARDS (Evgeni 2026-12-10: "the spikes also to be minimal"): GD's black-bodied spike / saw is faded out (alpha
//       0 on a group, the hitbox untouched) and drawn again as flat shapes: a near-white triangle (disc) with a vivid core of
//       the hue -- the brightest thing on screen, no black, no glow
//     - a symmetric pattern per section (two rings of shapes round the view's middle, turning slowly, locked to the camera,
//       behind the play); drops add mirrored light bands at the view's top and bottom that breathe on the beats
//   Everything is plain GD objects and triggers (colour 899, move 901 with lock to player / camera, rotate 1346, alpha 1007):
//   GD-doable. Nothing changes the gameplay.
//   The route (--route, {events}) gives the camera path, so the layers fill the height the view really visits; without it
//   the layers cover the ground view (-90 .. 360).
//   As a module: style(level, {path, hue, shapes, seed, sections, grid, offset, GD}) -> {objects (new), header, notes}
//   make.js: spec "scene": "tools/scenes/minimal.js", "minimal": {hue, shapes, seed, route}
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js");
const FX = require("./effects.js"), T = FX.T;
const ROOT = path.join(__dirname, "..");

// colour channels 850-870 and groups 4001-4999 belong to this style (effects 800-849 / 2001-3999, decoart 700-799)
const CH = { L4: 850, L3: 851, L2: 852, L1: 853, BLOCK: 854, INNER: 855, EDGE: 856, HAZ: 857, PAT: 858, BAND: 859, LINE: 860, CORE: 861,
  SKY: 862, INL: 863, WAVE0: 881, HGLOW: 864, MOTE: 865, DOT: 866, BGP: 867, BGA: 868, GLINE: 869, SHINE: 870, IN2: 879, IN3: 880 };   // 870: crystal shine (v4)   // 862-869: the playful variant (cover, hazard inline + glow,
// motes, block pattern, the background patterns' main and accent (tools/bgpatterns.js), the structures' glow outline)
// the hazards redrawn flat: which ids are spikes / saws and their drawn size (half = 15 x size units) come from tools/spikedesign.js
const SD = require("./spikedesign.js");
const G0 = 4001;

function hsv(h, s, v) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); v = Math.max(0, Math.min(1, v));
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map(q => Math.round((q + m) * 255));
}
// the palette of one hue: value steps from the sky (dark) through the layers to the blocks (vivid) and the hazards (near white)
function palette0(h, lift = 0, mood) {
  if (mood === "crystal") return crystalPalette(h, lift);
  if (mood === "playful") return playfulPalette(h, lift);
  return {
    1000: hsv(h, 0.62, 0.22 + lift * 0.5),            // sky
    1001: hsv(h, 0.70, 0.30 + lift),                  // GD's ground (under y 0): the blocks' inner shade
    1002: hsv(h, 0.30, 0.95),                         // ground line
    1004: hsv(h, 0.72, 0.62 + lift),                  // Obj: plain block / slope outlines as the blocks
    1013: hsv(h + 6, 0.55, 0.34 + lift * 0.6),        // GD's middleground hills (MG, MG2): far shapes of the hue
    1014: hsv(h - 6, 0.50, 0.40 + lift * 0.6),
    [CH.L4]: hsv(h + 8, 0.55, 0.30 + lift * 0.6),
    [CH.L3]: hsv(h + 4, 0.55, 0.36 + lift * 0.6),
    [CH.L2]: hsv(h, 0.55, 0.43 + lift * 0.6),
    [CH.L1]: hsv(h - 4, 0.50, 0.50 + lift * 0.6),
    [CH.BLOCK]: hsv(h, 0.72, 0.66 + lift),
    [CH.INNER]: hsv(h, 0.75, 0.52 + lift),
    [CH.EDGE]: hsv(h, 0.32, 0.96),
    [CH.HAZ]: hsv(h, 0.10, 1.00),
    [CH.CORE]: hsv(h + 12, 0.85, 0.95),               // the hazards' vivid core: the hue at its strongest
    [CH.LINE]: hsv(h, 0.30, 0.90),                    // the structures' outline (sides and bottoms)
    [CH.PAT]: hsv(h - 10, 0.40, 0.70),
    [CH.BAND]: hsv(h, 0.45, 0.85),
  };
}
// PLAYFUL (Evgeni 2026-12-11 on GDLM 113 v1: "nothing of the default stuff in the background. much more playful atmosphere,
// things moving. much less ugly spikes, lets just do pretty 2d stuff. with just good inlines and patterns. Sometimes the
// background stuff look like hazards, so the real hazards and blocks need to be more understood somehow. can use some more
// glowy or effect stuff"): a lighter, more saturated sky, round shapes only behind the play, hazards white with an inline of
// the hue and a soft glow, blocks the most solid thing with a dot pattern inside. Yellow / green hues get more value (a dark
// yellow reads olive, a dark green muddy).
// CRYSTAL (v4, Evgeni 2026-12-12, four pictures of "really clear standing structures with good inlines ... strong patterns,
// they are very visible from the rest"): dark bodies, the light in the edges -- a white-hot outline, nested inlines of the hue
// stepping inward and fading --, a glow bloom behind, and a darker world so the structures stand out.
function crystalPalette(h, lift = 0) {
  const P = playfulPalette(h, lift), hh = ((h % 360) + 360) % 360, warm = hh > 40 && hh < 70 ? 0.1 : hh > 35 && hh < 160 ? 0.05 : 0;
  return Object.assign(P, {
    1000: hsv(h, 0.7, 0.10 + lift * 0.5), [CH.SKY]: hsv(h, 0.7, 0.10 + lift * 0.5),
    [CH.L4]: hsv(h + 14, 0.6, 0.15), [CH.L3]: hsv(h + 8, 0.6, 0.17), [CH.L2]: hsv(h, 0.55, 0.19), [CH.L1]: hsv(h - 8, 0.55, 0.21),
    [CH.BGP]: hsv(h - 12, 0.6, 0.24), [CH.BGA]: hsv(h + 18, 0.55, 0.6),
    [CH.BLOCK]: hsv(h, 0.8, 0.24 + warm), [CH.INNER]: hsv(h, 0.85, 0.18 + warm), 1001: hsv(h, 0.85, 0.18 + warm),   // (v20: brighter, "more vibrant strcutrues"; v19 0.15 / 0.11)
    [CH.EDGE]: hsv(h, 0.12, 1.00), [CH.LINE]: hsv(h, 0.62, 1.00), [CH.IN2]: hsv(h, 0.8, 0.82), [CH.IN3]: hsv(h, 0.85, 0.55),
    [CH.GLINE]: hsv(h, 0.65, 1.00), [CH.SHINE]: hsv(h, 0.35, 1.00), [CH.DOT]: hsv(h, 0.55, 1.00),
    [CH.HAZ]: hsv(h, 0.05, 1.00), [CH.INL]: hsv(h, 0.7, 1.00), [CH.CORE]: hsv(h, 0.8, 0.08),
  });
}
function playfulPalette(h, lift = 0) {
  const hh = ((h % 360) + 360) % 360, warm = hh > 40 && hh < 70 ? 0.2 : hh > 35 && hh < 160 ? 0.08 : 0;
  return {
    1000: hsv(h, 0.55, 0.36 + warm + lift * 0.5),
    1001: hsv(h, 0.80, 0.30 + lift),
    1002: hsv(h, 0.25, 1.00),
    1004: hsv(h, 0.80, 0.72 + warm + lift),
    1013: hsv(h + 6, 0.50, 0.46 + warm), 1014: hsv(h - 6, 0.45, 0.52 + warm),
    [CH.SKY]: hsv(h, 0.55, 0.36 + warm + lift * 0.5),
    [CH.L4]: hsv(h + 14, 0.45, 0.46 + warm + lift * 0.6),
    [CH.L3]: hsv(h + 8, 0.45, 0.53 + warm + lift * 0.6),
    [CH.L2]: hsv(h, 0.42, 0.60 + warm + lift * 0.6),
    [CH.L1]: hsv(h - 8, 0.38, 0.68 + warm + lift * 0.6),
    [CH.BLOCK]: hsv(h, 0.85, 0.60 + warm + lift),
    [CH.INNER]: hsv(h, 0.90, 0.44 + warm + lift),
    [CH.EDGE]: hsv(h, 0.20, 1.00),
    [CH.HAZ]: hsv(h, 0.04, 1.00),
    [CH.INL]: hsv(h + 10, 0.95, 0.80),
    [CH.CORE]: hsv(h, 0.15, 1.00),
    [CH.HGLOW]: hsv(h + 10, 0.55, 1.00),
    [CH.LINE]: hsv(h, 0.25, 0.98),
    [CH.PAT]: hsv(h - 10, 0.35, 0.85),
    [CH.BAND]: hsv(h, 0.40, 0.95),
    [CH.MOTE]: hsv(h + 20, 0.35, 1.00),
    [CH.DOT]: hsv(h, 0.80, 0.70 + warm),
    [CH.BGP]: hsv(h - 12, 0.50, 0.62 + warm),
    [CH.BGA]: hsv(h + 18, 0.45, 1.00),
    [CH.GLINE]: hsv(h + 8, 0.60, 1.00),
    [CH.SHINE]: hsv(h + 20, 0.12, 1.00),
    [CH.IN2]: hsv(h, 0.80, 0.80), [CH.IN3]: hsv(h, 0.85, 0.52),
  };
}
const OPACITY = { [CH.L4]: 0.45, [CH.L3]: 0.45, [CH.L2]: 0.45, [CH.L1]: 0.4, [CH.PAT]: 0.4, [CH.BAND]: 0.5, [CH.HGLOW]: 0.55, [CH.MOTE]: 0.7, [CH.DOT]: 0.9, [CH.BGP]: 0.5, [CH.BGA]: 0.5, [CH.GLINE]: 0.6, [CH.SHINE]: 0.7 };
const BLEND = { [CH.BAND]: true, [CH.PAT]: true, [CH.HGLOW]: true, [CH.MOTE]: true, [CH.BGA]: true, [CH.GLINE]: true, [CH.SHINE]: true };

// the four layers, far to near: the share of the player's motion each follows (1 = stays on screen), shape size (units), how
// many a screen, the layer (key 24) and how far it sways
const LAYERS = [
  { ch: CH.L4, mod: 0.88, size: [260, 380], per: 1.8, z: "B5", sway: 8 },
  { ch: CH.L3, mod: 0.72, size: [170, 260], per: 2.2, z: "B4", sway: 12 },
  { ch: CH.L2, mod: 0.52, size: [110, 170], per: 2.4, z: "B3", sway: 16 },
  { ch: CH.L1, mod: 0.30, size: [70, 110], per: 2.2, z: "B2", sway: 22 },
];
const SCREEN = 570, VIEW_H = 320;
const SPIKE_DESIGNS = ["nested", "spine", "split", "crown"];
// crystal: a world per section inside the structures (pattern + its own soft motion); a rainbow level by colour
const WORLDS = ["crystal", "embers", "stripes", "honeycomb", "circuit", "water", "stars"];
const WORLD_BY_COLOUR = { red: "embers", orange: "stripes", yellow: "honeycomb", green: "circuit", blue: "water", indigo: "stars", violet: "crystal" };   // crystal spikes, one per section in turn

function shape(kind, x, y, size, R, o) {
  const k = kind === "mix" ? ["orbs", "tiles", "shards"][Math.floor(R() * 3)] : kind;
  if (k === "orbs") return K.obj(497, x, y, Object.assign({ s: size / 50 }, o));
  if (k === "tiles") return K.obj(211, x, y, Object.assign({ s: size / 30 / 1.42, rot: R() < 0.5 ? 45 : 0 }, o));
  return K.obj(693, x, y, Object.assign({ s: size / 30 / 1.2, rot: Math.round(R() * 4) * 90, flipX: R() < 0.5 }, o));
}

// opts: path (sim states: x, y, mode...), cam (window bottom per tick), hue, shapes, seed, sections [{x0, x1, kind}],
//       beats [level s], tOfX, xOfT, GD
function style(level, o) {
  const R = K.rng(o.seed || 7), out = [], notes = [], hue = o.hue ?? 265, mood = o.playful ? "playful" : null, kind = o.playful ? "orbs" : o.shapes || "orbs";
  const palette = (h, lift) => palette0(h, lift, mood === "playful" && o.crystal !== false ? "crystal" : mood);
  // playful structures are a little see-through (GD's own block drawing hidden), so the background story shows through them
  // CRYSTAL (v4, Evgeni 2026-12-12 on v3: "the spikes/saws/strcutures are not glowy enough ... something moving on the
  // structures ... more crystal, more shiny"; the background "too random and messy ... not to mix too much stuff"): facets of
  // shine that sweep through the structures on the beats, a stronger glow outline, gem spikes (a white face and a tinted one)
  // with a twinkling glow, one calm background family per level, and parts of the level that build in ahead and fall away
  // behind (o.reveal). On by default for playful; o.crystal === false = v3.
  const crystal = mood === "playful" && o.crystal !== false;
  const OP = mood === "playful" ? Object.assign({}, OPACITY, { [CH.BLOCK]: 0.84, [CH.INNER]: 0.8 }, crystal ? { [CH.MOTE]: 0.3, [CH.GLINE]: 0.42, [CH.HGLOW]: 0.75, [CH.BLOCK]: 0.97, [CH.INNER]: 0.97, [CH.SHINE]: 0.8 } : {}) : OPACITY;
  const GW = crystal ? 0.62 : 0.42;   // the glow band's width (cells)
  const objs = level.objects, GD = o.GD;
  const info = q => (GD.objInfo(q.id) || {});
  const play = objs.filter(q => { const k = info(q).kind; return k && k !== "decoration" && k !== "trigger" && k !== "deco"; });
  const endX = Math.max(...play.map(q => q.x)) + 120;
  const tOfX = o.tOfX || (x => x / 311.58), xOfT = o.xOfT || (t => t * 311.58);
  const T_END = tOfX(endX) + 2;
  // the view's vertical window by player x (from the camera path), else the ground view
  const camAt = x => { if (!o.path || !o.cam) return [-90, 230];
    let lo = 0, hi = o.path.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (o.path[m].x >= x) hi = m; else lo = m + 1; }
    const b = o.cam[lo] - 93; return [b, b + VIEW_H]; };
  let g = G0; const grp = () => g++;

  // ---- sections: hue turns and lifts
  const secs = (o.sections && o.sections.length ? o.sections : [{ x0: 0, x1: endX, kind: "groove" }]).map((s, i) => {
    const turn = [0, 14, -10, 22, -16, 8, -22, 16][i % 8], drop = /drop/.test(s.kind || "");
    return Object.assign({}, s, { i, hue: o.hueOf && o.hueOf(s, i) != null ? o.hueOf(s, i) : hue + turn, lift: drop ? 0.06 : /break|calm/.test(s.kind || "") ? -0.02 : 0, drop });
  });
  const pal0 = palette(secs[0].hue, secs[0].lift);
  const defs = {}; for (const [c, rgb] of Object.entries(pal0)) defs[c] = { rgb, blend: !!BLEND[c], opacity: OP[c] ?? 1 };
  if (crystal) Object.assign(defs, require("./rainbowfx.js").header());
  const FLOOR_UNION = crystal && o.floor !== false;   // (the floor traced with the structures: the neon pass below)
  const PWAVE0 = 897, NPW = 8, pwCh = x => PWAVE0 + ((Math.floor(x / 120) % NPW) + NPW) % NPW;   // the pattern's gradient channels 897-904 (4-block bands)
  const NWAVE = 16, WBAND = 60, waveCh = x => CH.WAVE0 + ((Math.floor(x / WBAND) % NWAVE) + NWAVE) % NWAVE;
  if (crystal) for (let k = 0; k < NWAVE; k++) defs[CH.WAVE0 + k] = Object.assign({}, defs[CH.LINE]);
  const patRest = h => hsv(h, 0.7, 0.5), patHot = h => hsv(h + 15, 0.4, 1);   // the pattern's own tone at rest and as the wave passes
  if (crystal) for (let k = 0; k < NPW; k++) defs[PWAVE0 + k] = { rgb: patRest(secs[0].hue), blend: false, opacity: 1 };
  const HFL = 905;   // the hazards' flashing heart: warning yellow / black on the beats (Evgeni 2026-12-12: "switch between yellow black")
  if (crystal) defs[HFL] = { rgb: hsv(secs[0].hue + 15, 0.3, 1), blend: false, opacity: 1 };
  const header = K.channels(level.header, defs);
  for (const s of secs.slice(1)) {   // the new hue fades in over a beat just before the section, so it lands on its first beat
    const P = palette(s.hue, s.lift), x = Math.max(0, s.x0 - xOfT(0.4));
    for (const [c, rgb] of Object.entries(P)) out.push(K.colour(x, +c, rgb, 0.4, OP[c] ?? 1));
    if (crystal) for (let k = 0; k < NWAVE; k++) out.push(K.colour(x, CH.WAVE0 + k, P[CH.LINE], 0.4, OP[CH.LINE] ?? 1), ...(k < NPW ? [K.colour(x, PWAVE0 + k, patRest(s.hue), 0.4, 1)] : []));
    // the switch PULSES (Evgeni 2026-12-12: "On every switch, there is some effect ( small pulse maybe ) that switches the color"):
    // the structures' inlines flash white on the section's first beat and settle into the new hue
    if (crystal && s.x0 > 0) { const t0 = tOfX(s.x0);
      for (const c of [CH.LINE, CH.IN2, CH.IN3, CH.GLINE, ...Array.from({ length: NWAVE }, (_, k) => CH.WAVE0 + k)]) out.push(K.colour(xOfT(t0), c, [255, 255, 255], 0.06, 1), K.colour(xOfT(t0 + 0.1), c, P[c] || P[CH.LINE], 0.5, OP[c] ?? OP[CH.LINE] ?? 1)); }
  }
  // crystal: the typefx moments' soft slabs, pillars and light rays (effects.js riseReveal / slabsFall / rays on channels 800-849)
  // go: on the dark world they read as pale platforms and mix a second look in (Evgeni 2026-12-12: "not to mix too much
  // stuff"); the colour changes get the rainbow's own transition instead (tools/rainbowfx.js)
  if (crystal) { let nGone = 0;
    for (let k = objs.length - 1; k >= 0; k--) { const q = objs[k], P = q.props || {}, ch = +P[21];
      if (![211, 1293, 1753, 1011].includes(q.id) || !(ch >= 800 && ch <= 849)) continue;   // shapes and rays; particles (1764) stay
      objs.splice(k, 1); nGone++; }
    notes.push(`crystal: ${nGone} big soft effect shapes taken out`); }
  // the builder's own sky / ground colour triggers give way
  for (let k = objs.length - 1; k >= 0; k--) { const q = objs[k]; if (q.id === 899 && q.props && [1000, 1001, 1002, 1004].includes(+q.props[23])) objs.splice(k, 1); }

  // ---- the blocks: one flat colour per run of cells, lit open tops, inner cells darker
  const isBlock = q => info(q).kind === "solid" && q.id !== 1755 && !(q.props && (q.props[121] === "1" || q.props[134] === "1"));
  const cell = q => [Math.round(q.x / 30 - 0.5), Math.round(q.y / 30 - 0.5)];
  const at = new Set(); const blocks = objs.filter(isBlock);
  for (const b of blocks) at.add(cell(b).join(","));
  let slopes = objs.filter(q => info(q).kind === "slope");
  { // a slope boxed in on both open sides is drawn as a block (tools/outline.js boxedSlopes; Evgeni 2026-12-12 on v12: "a wierd
    // artifact on the structure" -- the slope's empty half was a triangle hole inside the structure, traced as its own nested loop)
    const bs = new Set(blocks.map(b => cell(b).join(","))), sc = slopes.map(b => { const [c, r] = cell(b); return { c, r, flipX: !!b.flipX, flipY: !!b.flipY, b }; });
    const boxed = require("./outline.js").boxedSlopes(sc, (c, r) => r < 0 || bs.has(c + "," + r)).map(x => x.b);
    if (boxed.length) { notes.push(`${boxed.length} slope(s) boxed in by blocks: drawn as blocks`); blocks.push(...boxed); boxed.forEach(b => at.add(cell(b).join(","))); slopes = slopes.filter(b => !boxed.includes(b)); } }
  for (const b of slopes) at.add(cell(b).join(","));
  const rows = new Map();
  for (const b of blocks) { const [c, r] = cell(b); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(c); }
  let nFill = 0, nEdge = 0;
  for (const [r, cs0] of rows) {
    const cs = [...new Set(cs0)].sort((a, b) => a - b);
    const open = c => !at.has(c + "," + (r + 1));
    // inner = all 8 neighbours filled: a bevel one cell in from every edge
    // crystal: ONE dark body for the whole structure (its nested inlines are the bevel). The cell bevel there made blocky
    // dark squares against the slopes' diagonals (Evgeni 2026-12-12 on v5's wave: "grey dashed squares" in the background)
    const inner = c => crystal || [-1, 0, 1].every(dx => [-1, 0, 1].every(dy => at.has((c + dx) + "," + (r + dy))));
    // runs of the same style, at most 8 cells (GD draws an object by its centre's section: LONG PIECES SPLIT, scenekit.js)
    let i = 0;
    while (i < cs.length) {
      let j = i; const st = inner(cs[i]);
      while (j + 1 < cs.length && cs[j + 1] === cs[j] + 1 && inner(cs[j + 1]) === st && j + 1 - i < 8) j++;
      const n = j - i + 1, cx = (cs[i] + cs[j] + 1) * 15;
      out.push(K.obj(211, cx, r * 30 + 15, { ch: st ? CH.INNER : CH.BLOCK, z: "T1", zo: 2, sx: n * 1.02, sy: 1.02 })); nFill++;
      i = j + 1;
    }
    // lit tops (crystal: the neon pass below draws every edge)
    i = 0; const tops = crystal ? [] : cs.filter(open);
    while (i < tops.length) { let j = i; while (j + 1 < tops.length && tops[j + 1] === tops[j] + 1 && j + 1 - i < 8) j++;
      const n = j - i + 1; out.push(K.obj(211, (tops[i] + tops[j] + 1) * 15, r * 30 + 28.5, { ch: CH.EDGE, z: "T1", zo: 4, sx: n * 1.02, sy: 0.1 })); nEdge++;
      // the glow: INSIDE the structure, a gradient (1293 turned over: bright at the edge) under the lit top. Never outside: a
      // band over the open top lay in front of the player (T1 is over the player) and read as a "weird artifact of semi 3d"
      // (Evgeni 2026-12-12 on v3; tools/overplayer.js catches deco over the player)
      if (mood === "playful") out.push(K.obj(1293, (tops[i] + tops[j] + 1) * 15, r * 30 + 30 - 12 * GW, { ch: CH.GLINE, z: "T1", zo: 3, sx: n * 2.04, sy: 0.8 * GW, flipY: true }));
      i = j + 1; }
  }
  // playful: a pattern inside the structures, a small dot on every other inner cell (checker), so blocks read as made things
  // (Evgeni 2026-12-11 on v2: "more variaty ( smaller patterns, more structural movement )"): each section its own small pattern
  // (dots, squares, plus signs, stripes, small rings), and a shimmer that runs through it on the bars, column band by band
  let nDot = 0; const SHIM = crystal ? 8 : 6, shim = mood === "playful" ? Array.from({ length: SHIM }, () => grp()) : [];
  const secAt = x => secs.find(s => x >= s.x0 && x < s.x1) || secs[secs.length - 1];
  const INNER_PAT = ["dots", "squares", "plus", "stripes", "rings", "dots2"];
  const full = (c, r) => [-1, 0, 1].every(dx => [-1, 0, 1].every(dy => at.has((c + dx) + "," + (r + dy))));
  // crystal: A WORLD PER SECTION inside the structures (Evgeni 2026-12-12: "the look of the structures is veryt similar across all
  // sections besides color", "what about some soft movement/effects in the structures themselves?"): each section's own small
  // pattern and its own soft motion through it -- embers that flicker, stripes / water that sweep, honeycomb cells that light in
  // turn, circuit dots that chase, stars that twinkle, crystal facets that catch a moving light. A rainbow level picks by colour
  // (sec.kind), any other level by section in turn. All dim at rest, slow, inside the bodies; no hitbox moves.
  const worldOf = sec => WORLD_BY_COLOUR[sec.kind] || WORLDS[sec.i % WORLDS.length];
  const hash = (c, r) => ((c * 73856093) ^ (r * 19349663)) >>> 0;
  // EVEN, CLEAR OF THE OUTLINE, BIG ENOUGH (Evgeni 2026-12-12 on v11: "these patterns are bad / they are not evenly spread, the
  // hit the outline. their effect is small"): a motif only on a cell with all 8 neighbours inside the structure (its centre a
  // full block in from the edge, past the nested inlines), on one 2-block lattice for the whole level (staggered for the
  // honeycomb and the stars), no random jitter, each motif ~0.8 of a block and lit brighter at rest. tools/patcheck.js checks it.
  const even = v => ((v % 2) + 2) % 2 === 0;
  const worldCell = (c, r) => {
    const w = worldOf(secAt(c * 30 + 15)), stag = w === "honeycomb" || w === "stars" || w === "embers";
    if (!even(r) || (stag ? !even(c + (even(r / 2) ? 0 : 1)) : !even(c))) return;
    worldAt(c * 30 + 15, r * 30 + 15); };
  const worldAt = (x, y) => tileAt(Math.floor(x / 30), Math.floor(y / 30));
  const tileAt = (c, r) => {
    const x = c * 30 + 15, y = r * 30 + 15, w = worldOf(secAt(x)), ph = Math.floor(x / 60) % SHIM;
    const gs = [shim[(ph + SHIM) % SHIM]], o2 = (ch, z) => ({ ch, z: "T1", zo: z || 3, groups: gs }), pw = pwCh(x);
    const add = (...a) => { out.push(...a); nDot += a.length; };
    // each motif stays inside its 30 x 30 cell; the ones that touch the cell's sides (stripes, circuit, water) join their neighbours'
    // ONE object a cell (the level's object budget: GD's cap is ~40k)
    if (w === "crystal") add(K.obj(211, x, y, Object.assign({ s: 0.45, rot: 45 }, o2(pw))));
    else if (w === "embers") add(K.obj(1764, x, y, Object.assign({ s: (c + r) % 2 ? 0.6 : 1.0 }, o2(pw))));
    else if (w === "stripes") add(K.obj(211, x, y, Object.assign({ sx: 1.38, sy: 0.14, rot: 45 }, o2(pw))));
    else if (w === "honeycomb") add(K.obj(211, x, y, Object.assign({ s: (c + r) % 2 ? 0.32 : 0.6, rot: 45 }, o2(pw))));
    else if (w === "circuit") add(K.obj(211, x, y, Object.assign((c + r) % 2 ? { sx: 1, sy: 0.08 } : { sx: 0.08, sy: 1 }, o2(pw))));
    else if (w === "water") add(K.obj(211, x, y, Object.assign({ sx: 1.04, sy: 0.12, rot: c % 2 ? -16 : 16 }, o2(pw))));
    else if (w === "stars") add(K.obj(211, x, y, Object.assign({ s: (c * 7 + r * 3) % 5 ? 0.18 : 0.36, rot: 45 }, o2(pw))));
  };
  if (mood === "playful" && !crystal) for (const k of at) { const [c, r] = k.split(",").map(Number);
    const sec = secAt(c * 30 + 15), pat = INNER_PAT[sec.i % INNER_PAT.length], every = /dots2|squares/.test(pat) ? 1 : 2;
    if ((every === 2 && (c + r) % 2) || ![-1, 0, 1].every(dx => [-1, 0, 1].every(dy => at.has((c + dx) + "," + (r + dy))))) return;
    const x = c * 30 + 15, y = r * 30 + 15, gs = [shim[Math.floor(c / 2) % SHIM]], o2 = { ch: CH.DOT, z: "T1", zo: 3, groups: gs };
    if (pat === "dots") out.push(K.obj(1764, x, y, Object.assign({ s: 1.3 }, o2)));
    else if (pat === "dots2") out.push(K.obj(1764, x - 7, y - 7, Object.assign({ s: 0.75 }, o2)), K.obj(1764, x + 7, y + 7, Object.assign({ s: 0.75 }, o2)));
    else if (pat === "squares") out.push(K.obj(211, x, y, Object.assign({ s: 0.28 }, o2)));
    else if (pat === "plus") out.push(K.obj(211, x, y, Object.assign({ sx: 0.5, sy: 0.12 }, o2)), K.obj(211, x, y, Object.assign({ sx: 0.12, sy: 0.5 }, o2)));
    else if (pat === "stripes") out.push(K.obj(211, x, y, Object.assign({ sx: 0.75, sy: 0.12, rot: 45 }, o2)));
    else out.push(K.obj(1764, x, y, Object.assign({ s: 1.6 }, o2)), K.obj(1764, x, y, Object.assign({ s: 0.9, ch: CH.INNER, zo: 4 }, o2)));
    nDot++; }
  if (mood === "playful" && !crystal) {   // the shimmer: each bar a wave of light runs left to right through the patterns (band by band)
    const P1 = o.period || 60 / 145;
    for (const t of (o.beats || []).filter((t, k) => k % 2 === 0)) shim.forEach((gS, k) => { const t1 = t + k * P1 * 0.1;
      out.push(T.alpha(xOfT(t1), gS, 0.35, P1 * 0.25), T.alpha(xOfT(t1 + P1 * 0.25), gS, 1, P1 * 0.55)); });
  };
  // (Evgeni 2026-12-12 on v9: "still not much is happening within the structures, no textures no patterns": most structures
  // are 2-3 rows thick, so a cell with all 8 neighbours was rare -- now any cell with its 4 side neighbours carries the world)
  const inner4 = (c, r) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => at.has((c + dx) + "," + (r + dy)));
  const inner8 = (c, r) => [-1, 0, 1].every(dx => [-1, 0, 1].every(dy => at.has((c + dx) + "," + (r + dy))));
  // ONE PATTERN OVER THE WHOLE SCREEN, SEEN ONLY THROUGH THE BLOCKS (Evgeni 2026-12-12, after v11 / v12's motifs fitted into each
  // structure kept landing uneven, off centre or on the lines: "so its like we have a pattern on the whole screen. but only the
  // structures/blocks get the effect of the textures ... i want the 1 gap blocks ... also to have the texture"): every block cell
  // (1-wide ones too; the floor's top rows with our floor) gets its own tile of the section world's pattern, cut to the cell,
  // so neighbouring cells join into one continuous pattern; slopes keep their plain fill. The tiles lie under the outline and
  // inlines (zo 3-4 under 5), so the lines always cover them; the moving gradient: each tile's lit piece is on the pattern
  // wave channel of its 2-block band (PWAVE, gliding with the outline's colour wave), plus the shine sweep's alpha.
  // tools/patcheck.js checks it: a tile outside a block cell (OUTSIDE), block cells with no tile (coverage).
  if (crystal) { const cellsP = new Set(blocks.map(b => cell(b).join(",")));
    if (FLOOR_UNION) for (let c = Math.floor(-600 / 30); c <= Math.ceil((endX + 600) / 30); c++) cellsP.add(c + ",-1");   // the floor's top row (the rows under it are out of view)
    for (const k of cellsP) { const [c, r] = k.split(",").map(Number); tileAt(c, r); } }
  if (crystal) {   // each world's motion: everything rests dim; per beat a sweep (left to right, its own speed), a chase, or a twinkle
    const P1 = o.period || 60 / 145, secOfT = t => { const x = xOfT(t); return secs.find(s => x >= s.x0 && x < s.x1) || secs[secs.length - 1]; };
    out.push(...shim.map(gS => K.alpha(0, gS, 0.75, 0)));   // rest at 0.75 (v11: 0.6, "their effect is small") (was 0.25: v9's patterns could not be seen)
    // THE PATTERN MOVES (Evgeni 2026-12-14 on v19: "the pattern in the deco ( not the rainbow ) its barely moving , if at all" --
    // v19's sweep was an alpha 0.75 <-> 1 that cost ~3500 triggers and read as still): a TURNING WAVE through the pattern -- each
    // bar (each 2 beats in a drop) the motifs of each 2-block band turn a quarter about their own centre (rotate 1346, no centre
    // group), band after band left to right, so the whole texture visibly rolls like a crowd doing the wave; the stripes / circuit
    // / water turn the other way every other bar. A quarter turn lands every motif back on its own shape, so nothing leaves its cell.
    // Embers (circles) twinkle instead, deeper than before (1 <-> 0.4: a step tools/structmotion.js sees).
    let bar = 0;
    for (const [n, t] of (o.beats || []).entries()) { const sec = secOfT(t), w = worldOf(sec);
      if (w === "embers") { for (const k of [(n * 3) % SHIM, (n * 3 + 4) % SHIM, ...(sec.drop ? [(n * 3 + 2) % SHIM] : [])])
          out.push(T.alpha(xOfT(t), shim[k], 1, P1 * 0.3), T.alpha(xOfT(t + P1 * 0.3), shim[k], 0.4, P1 * 1.2));
        continue; }
      if (n % (sec.drop ? 2 : 4)) continue; bar++;
      const dir = /stripes|circuit|water/.test(w) && bar % 2 ? -1 : 1;
      shim.forEach((gS, k) => out.push(T.rotate(xOfT(t + k * P1 * 0.12), gS, 90 * dir, P1 * 0.9, { ease: 2 }))); }
    // back to rest at each section's start (a twinkle may have left a group dim)
    for (const sec of secs) if (sec.x0 > 0) out.push(...shim.map(gS => T.alpha(sec.x0 + 2, gS, 0.75, 0.3)));
  }
  // playful: GD's own drawing of the blocks hidden (the hitboxes stay), so the flat fills above are the structure, see-through
  if (mood === "playful") { const hb = grp();
    for (const b of blocks.concat(slopes)) { b.props = b.props || {}; b.props[57] = (b.props[57] ? b.props[57] + "." : "") + hb; }
    out.push(K.alpha(0, hb, 0, 0)); }
  for (const b of slopes) {
    out.push(K.obj(693, b.x, b.y, { ch: crystal ? CH.INNER : CH.BLOCK, z: "T1", zo: 2, flipX: b.flipX, flipY: b.flipY, rot: b.rot || 0, s: +(b.props && b.props[32]) || 1 }));
    if (!crystal) { out.push(K.obj(211, b.x, b.y, { ch: CH.EDGE, z: "T1", zo: 4, sx: 1.42, sy: 0.1, rot: (!!b.flipX !== !!b.flipY) ? 45 : -45 })); nEdge++; }
    // crystal: the slope's lines come from the structure's outline loops (the neon pass), joined to the flats beside it
  }
  // ---- crystal: the NEON pass. Every open side of a structure gets a white-hot outline and up to three inlines of the hue,
  // stepping inward and fading (a frame inside a frame; shortened at open corners so they nest), and a glow bloom OUTSIDE on
  // B1 (behind the player: never over it, tools/overplayer.js). A structure too thin for an inline gets fewer.
  if (crystal) {
    const has = (c, r) => at.has(c + "," + r), INS = [[1.4, 3, CH.EDGE], [6.2, 2.4, CH.LINE], [10.6, 2, CH.IN2]];   // (v20: the 4th inline IN3 dropped: "a bit less glow lines ... these look crude")
    // ONE unbroken line per depth round the whole structure (Evgeni 2026-12-12 on v5: "The connections of the outsides are not
    // smooth on the structures. Should be consistent solid uninterupted lines across any strcuture"): the union of block cells
    // and slope triangles traced as loops (tools/outline.js), each inline that loop offset inward with mitred corners, so the
    // lines run through flats, slopes, steps and corners with no cut; bottoms on the ground draw nothing and their
    // neighbours run on down into the floor's own line of that depth. tools/outline.js check finds any line end nothing joins.
    const OL = require("./outline.js"), slopeCells = slopes.map(b => { const [c, r] = cell(b); return { c, r, flipX: !!b.flipX, flipY: !!b.flipY }; });
    const blockSet = new Set(blocks.map(b => cell(b).join(",")));
    // THE FLOOR IS PART OF THE STRUCTURE (Evgeni 2026-12-12 on v11's purple robot: "the purple structures seem unconnected" --
    // a structure standing on the floor was its own loop, so its slope's nested lines ran down through the floor's own lines in
    // crossing V tails): with our floor on, one row of ground cells joins the union, so the floor top and everything standing
    // on it trace as ONE loop and the lines nest through the foot of every slope and step. Long lines are cut in 8-block pieces.
    if (FLOOR_UNION) for (let c = Math.floor(-600 / 30); c <= Math.ceil((endX + 600) / 30); c++) for (const r of [-1, -2, -3, -4]) blockSet.add(c + "," + r);   // four rows: the floor and the low structures on it hold patterns too
    const lps = OL.loops(blockSet, slopeCells), sMap = new Map(slopeCells.map(sc => [sc.c + "," + sc.r, sc]));
    const isGround = e => e.a[1] === e.b[1] && e.b[0] > e.a[0] && e.a[1] <= 0;
    for (const L of OL.inlines(lps, INS, { skip: isGround, skipOff: d => -d, solid: OL.solidAt(blockSet, sMap) })) {
      // the main inline (CH.LINE) carries the COLOUR WAVE: cut into pieces no longer than a band, each on its band's channel
      const wave = L.tag === CH.LINE, r = (L.rot || 0) * Math.PI / 180, ux = Math.cos(r), uy = -Math.sin(r), n = Math.max(1, Math.ceil(Math.abs(L.len * ux) / (wave ? WBAND : 240))), pl = L.len / n;
      for (let i = 0; i < n; i++) { const d = (i + 0.5) * pl - L.len / 2, px = L.x + ux * d, py = L.y + uy * d;
        out.push(K.obj(211, +px.toFixed(2), +py.toFixed(2), { ch: wave ? waveCh(px) : L.tag, z: "T1", zo: 5, sx: +((pl + (n > 1 ? L.th * 0.5 : 0)) / 30).toFixed(3), sy: +(L.th / 30).toFixed(3), rot: L.rot || 0 })); nEdge++; } }
    // THE COLOUR WAVE (Evgeni 2026-12-12 on v11: "i want something more happening on the structures themselves, some color passing
    // by, or some gradient change ... its just feels much slower than the deco"): every 2 beats a band of the next rainbow hue runs
    // left to right through every structure's main inline, band by band (8 channels, 4 blocks each), and settles back -- the
    // structures move as fast as the background. tools/structmotion.js checks a dressed level has it.
    { const P1 = o.period || 60 / 145, secOfT = t => { const x = xOfT(t); return secs.find(s => x >= s.x0 && x < s.x1) || secs[secs.length - 1]; };
      for (const [n, t] of (o.beats || []).entries()) { if (n % ((o.thin || 0) >= 3 ? 8 : (o.thin || 0) >= 1 ? 4 : 2)) continue; const sec = secOfT(t), hot = hsv(sec.hue + 15, 0.35, 1), rest = palette(sec.hue, sec.lift)[CH.LINE];
        if (xOfT(t) < sec.x0 + 30 || xOfT(t + P1) > sec.x1) continue;   // never across a section change (its own colour fade runs then)
        // (Evgeni 2026-12-12 on v12: "sometimes the outline switches" -- 8 bands of 4 blocks with a hue 50 deg off cut hard along a
        // line: now 16 bands of 2 blocks, a lighter tint of the section's own hue, slow fades that overlap, so it reads as a glide)
        for (let k = 0; k < NWAVE; k++) { const t1 = t + k * P1 * 0.06;
          out.push(K.colour(xOfT(t1), CH.WAVE0 + k, hot, P1 * 0.3, 1), K.colour(xOfT(t1 + P1 * 0.3), CH.WAVE0 + k, rest, P1 * 0.9, OP[CH.LINE] ?? 1),
            ...(k % 2 ? [] : [K.colour(xOfT(t1), PWAVE0 + k / 2, patHot(sec.hue), P1 * 0.4, 1), K.colour(xOfT(t1 + P1 * 0.4), PWAVE0 + k / 2, patRest(sec.hue), P1 * 1.0, 1)])); }
        // the bodies breathe with it (Evgeni 2026-12-12: "the structures are just solid, nothing happening ... just hard black"): the
        // inner shade lifts toward the line's hue and settles, every 2 beats
        for (const [ch, v] of [[CH.INNER, 0.6], [CH.BLOCK, 0.66]]) { const r0 = palette(sec.hue, sec.lift)[ch], hi = hsv(sec.hue + 12, 0.7, v);   // (v20: 0.27 / 0.32 read as still)
          out.push(K.colour(xOfT(t), ch, hi, P1 * 0.25, OP[ch] ?? 1), K.colour(xOfT(t + P1 * 0.3), ch, r0, P1 * 1.4, OP[ch] ?? 1)); } } }
    // the bloom: a gradient bright at the edge, fading outwards, behind the player (B1), on the straight sides
    // (tight: 7 units -- Evgeni 2026-12-12 on v4's 18: "its a bit too much outside the structure")
    for (const lp of lps) for (const e of lp) { if (isGround(e)) continue;
      const ax = e.a[0] * 30, ay = e.a[1] * 30, bx = e.b[0] * 30, by = e.b[1] * 30;
      if (ay === by) { const inw = bx > ax ? 1 : -1, len = Math.abs(bx - ax), np = Math.max(1, Math.ceil(len / 240)), pl = len / np, x0 = Math.min(ax, bx);
        for (let i = 0; i < np; i++) out.push(K.obj(1293, x0 + (i + 0.5) * pl, ay - inw * 2.2, { ch: CH.GLINE, z: "B1", zo: 9, sx: +(pl / 15).toFixed(3), sy: 0.14, flipY: inw > 0 })); }
      else if (ax === bx) { const inw = by < ay ? 1 : -1, bl = Math.abs(by - ay) / 15;
        out.push(K.obj(1293, ax - inw * 2.2, (ay + by) / 2, { ch: CH.GLINE, z: "B1", zo: 9, sx: +bl.toFixed(3), sy: 0.14, rot: inw > 0 ? -90 : 90 })); }   // (v12 had these the wrong way: the bright end away from the line, "shifted ... standing")
      else {   // slopes glow too, the same bloom along the diagonal (Evgeni 2026-12-12: "the slopes dont have that glow line")
        const L = Math.hypot(bx - ax, by - ay), ox = (by - ay) / L, oy = -(bx - ax) / L;   // outward = right of the CCW edge
        out.push(K.obj(1293, (ax + bx) / 2 + ox * 2.2, (ay + by) / 2 + oy * 2.2, { ch: CH.GLINE, z: "B1", zo: 9, sx: +(L / 15).toFixed(3), sy: 0.14,
          rot: +(-Math.atan2(-ox, oy) * 180 / Math.PI).toFixed(2) })); } }
    // a jewel in big structures: a lit diamond with a dark heart and a white point, on a sparse grid, in the shine sweep
    for (const k of at) { const [c, r] = k.split(",").map(Number); if ((c % 5 + 5) % 5 || (r % 4 + 4) % 4 !== 1) continue;
      if (![-2, -1, 0, 1, 2].every(dx => [-2, -1, 0, 1, 2].every(dy => has(c + dx, r + dy)))) continue;
      const x = c * 30 + 15, y = r * 30 + 15, gs = [shim[Math.floor(c / 2) % SHIM]];
      out.push(K.obj(211, x, y, { ch: CH.LINE, z: "T1", zo: 6, s: 0.62, rot: 45, groups: gs }), K.obj(211, x, y, { ch: CH.INNER, z: "T1", zo: 7, s: 0.46, rot: 45 }),
        K.obj(211, x, y, { ch: CH.IN2, z: "T1", zo: 8, s: 0.28, rot: 45, groups: gs }), K.obj(1764, x, y, { ch: CH.EDGE, z: "T1", zo: 9, s: 0.7 })); nDot += 4; }
  }
  // the outline: a thin line on every open side and bottom (the top has its lit strip), runs of up to 8 cells
  let nLine = 0;
  if (o.outline !== false && !crystal) {
    const W = 0.1, line = (x, y, sx, sy) => { out.push(K.obj(211, x, y, { ch: CH.LINE, z: "T1", zo: 4, sx, sy })); nLine++;
      // playful: a soft glow band along the outline, half outside the structure (blending: it lights what is behind it)
      // playful: the glow along the outline, INSIDE the structure (a gradient bright at the edge, fading inwards)
      if (mood === "playful") out.push(sy === W ? K.obj(1293, x, y + 12 * GW - 1.2, { ch: CH.GLINE, z: "T1", zo: 3, sx: sx * 2, sy: 0.8 * GW })
        : K.obj(1293, x + (x % 30 < 15 ? 12 * GW - 1.2 : -(12 * GW - 1.2)), y, { ch: CH.GLINE, z: "T1", zo: 3, sx: sy * 2, sy: 0.8 * GW, rot: x % 30 < 15 ? 90 : -90 })); };
    for (const [r, cs0] of rows) {   // bottoms (not on GD's ground)
      if (r <= 0) continue;
      const bs = [...new Set(cs0)].sort((a, b) => a - b).filter(c => !at.has(c + "," + (r - 1)));
      for (let i = 0; i < bs.length;) { let j = i; while (j + 1 < bs.length && bs[j + 1] === bs[j] + 1 && j + 1 - i < 8) j++;
        line((bs[i] + bs[j] + 1) * 15, r * 30 + 1.2, (j - i + 1) * 1.02, W); i = j + 1; }
    }
    const cols = new Map();
    for (const b of blocks) { const [c, r] = cell(b); if (!cols.has(c)) cols.set(c, new Set()); cols.get(c).add(r); }
    for (const [c, rs0] of cols) for (const side of [-1, 1]) {   // left / right sides
      const rs = [...rs0].sort((a, b) => a - b).filter(r => !at.has((c + side) + "," + r));
      for (let i = 0; i < rs.length;) { let j = i; while (j + 1 < rs.length && rs[j + 1] === rs[j] + 1 && j + 1 - i < 8) j++;
        line(c * 30 + 15 + side * 13.8, (rs[i] + rs[j] + 1) * 15, W, (j - i + 1) * 1.02); i = j + 1; }
    }
  }
  // hazards: the brightest thing on screen. Minimal: GD's own body hidden, the shape drawn flat (near-white + a vivid core)
  let nHaz = 0, nFlat = 0; const hide = o.hazards === false ? 0 : grp(), twk = crystal ? [grp(), grp()] : []; const spin = crystal ? grp() : 0;
  const toW = (h, lx, ly, half) => { lx *= half; ly *= half; if (h.flipX) lx = -lx; if (h.flipY) ly = -ly;
    const a = (h.rot || 0) * Math.PI / 180; return [h.x + lx * Math.cos(a) + ly * Math.sin(a), h.y - lx * Math.sin(a) + ly * Math.cos(a)]; };
  const S = hide ? require("./svg2gd.js") : null;
  const tri = (t, ch, zo, z = "T1") => S.triToRight(t.map(p => [p[0], -p[1]]), null, 1, 0.6).map(r =>
    K.obj(693, r.x, -r.y, { ch, z, zo, sx: +(r.w / 30).toFixed(3), sy: +(r.h / 30).toFixed(3), rot: ((r.rot % 360) + 360) % 360, flipX: !!r.fx }));
  for (const q of objs) {
    if (info(q).kind !== "hazard" || q.id === 1755) continue;
    q.props = q.props || {}; q.props[21] = String(CH.HAZ); nHaz++;
    if (!hide) continue;
    const kd = SD.kindOf(q.id), half = 15 * SD.sizeOf(q);
    if (kd === "spike") {
      // (crystal spikes a little narrower: Evgeni 2026-12-14 on v19, "the spike is a bit too wide")
      const NARROW = crystal ? 0.86 : 1, P = (lx, ly) => toW(q, lx * NARROW, ly, half);
      // the outer triangle a hair inside GD's own (base -1, apex +1), the core a smaller one sat on the same base
      if (crystal) {   // neon spikes, a DESIGN PER SECTION (Evgeni 2026-12-12: "a bit more veriaty in the spikes ... but different across
        // sections"): all start with a white-hot outline and a dark body; then nested (hue inline + dark heart), spine (a hue blade up
        // the middle), split (a two-tone gem, the left face lit), crown (a hue tip over a hue base band)
        const design = SPIKE_DESIGNS[secAt(q.x).i % SPIKE_DESIGNS.length];
        out.push(...tri([P(-0.92, -1), P(0.92, -1), P(0, 0.94)], CH.HAZ, 6), ...tri([P(-0.7, -0.88), P(0.7, -0.88), P(0, 0.6)], CH.CORE, 7));
        if (design === "nested") out.push(...tri([P(-0.56, -0.8), P(0.56, -0.8), P(0, 0.4)], CH.INL, 8), ...tri([P(-0.36, -0.7), P(0.36, -0.7), P(0, 0.1)], CH.CORE, 9));
        else if (design === "spine") out.push(...tri([P(-0.16, -0.84), P(0.16, -0.84), P(0, 0.5)], CH.INL, 8));
        else if (design === "split") out.push(...tri([P(-0.62, -0.84), P(-0.04, -0.84), P(-0.04, 0.48)], CH.INL, 8));
        else out.push(...tri([P(-0.22, 0.06), P(0.22, 0.06), P(0, 0.5)], CH.INL, 8), ...tri([P(-0.62, -0.84), P(0.62, -0.84), P(0, -0.24)], CH.INL, 8), ...tri([P(-0.38, -0.84), P(0.38, -0.84), P(0, -0.46)], CH.CORE, 9));
        // a spike made small to sit flush on a ledge end (tools/spikeedge.js) keeps a full-size glow, so it reads as strongly as the
        // others (Evgeni 2026-12-12, RainbowRoad v9 at 19%: he died on a small edge spike he read as plain)
        // GLOW IN THE SPIKE'S OWN SHAPE (Evgeni 2026-12-12 on v12: "not a fan of this yellow circle on top of the spikes ... some
        // proper radial glow ( like the structures )"): two bigger copies of the triangle about its centre on the blending glow
        // channel, stacked so the light falls off outward; no round disc. A spike made small on a ledge end (tools/spikeedge.js)
        // keeps a full-size glow so it reads as strongly as the others (v9 at 19%).
        // A THIN HALO ON THE REAL EDGES (Evgeni 2026-12-14 on v19: "the spikes on the edges are now fitting, but the glow deco shines
        // out it looks wierd, the spike is a bit too wide, doesnt look real glow just extended spike"): the two bigger triangle copies
        // read as a wider spike, and on a small edge spike (gk > 1) as a spike much bigger than its hitbox. Now: a soft gradient
        // (1293, bright at the edge, fading out over ~6 units) along each of the two slanted sides of the spike as drawn, the same
        // size as the spike; the base sits on its block and gets none. Check: tools/spikehalo.js (rules.js "spike halo")
        { const A = P(-0.92, -1), B = P(0.92, -1), Cp = P(0, 0.94), gx = (A[0] + B[0] + Cp[0]) / 3, gy = (A[1] + B[1] + Cp[1]) / 3, TH = (o.thin || 0) >= 2 ? 4 : 6;
          for (const [a1, b1] of [[A, Cp], [B, Cp]]) { const L = Math.hypot(b1[0] - a1[0], b1[1] - a1[1]), mx = (a1[0] + b1[0]) / 2, my = (a1[1] + b1[1]) / 2;
            let ox = (b1[1] - a1[1]) / L, oy = -(b1[0] - a1[0]) / L; if (ox * (mx - gx) + oy * (my - gy) < 0) { ox = -ox; oy = -oy; }
            const r = K.obj(1293, mx + ox * TH / 2, my + oy * TH / 2, { ch: CH.HGLOW, z: "B1", zo: 9, sx: +(L / 15).toFixed(3), sy: +(TH / 30).toFixed(3), rot: +(-Math.atan2(-ox, oy) * 180 / Math.PI).toFixed(2) });
            r.props[57] = String(twk[nHaz % 2]); out.push(r); } }
        // A TURNING HEART (Evgeni: "some rotating pattern inside"; "switch between yellow black"): a small diamond on the heart turning
        // about its own centre, on the flashing channel; it fits inside the triangle's inner circle at every angle
        const [hx, hy] = P(0, -0.42), sq = +(half * 0.5 / 30).toFixed(3);
        out.push(K.obj(211, hx, hy, { ch: HFL, z: "T1", zo: 10, s: sq, rot: 45, groups: [spin] }), K.obj(211, hx, hy, { ch: CH.CORE, z: "T1", zo: 11, s: +(sq * 0.45).toFixed(3), rot: 45, groups: [spin] }));
      } else if (mood === "playful") {   // white body, an INLINE of the hue (a band one step in), a white heart, a soft glow behind
        out.push(...tri([P(-0.92, -1), P(0.92, -1), P(0, 0.94)], CH.HAZ, 6), ...tri([P(-0.66, -0.84), P(0.66, -0.84), P(0, 0.52)], CH.INL, 7),
          ...tri([P(-0.36, -0.72), P(0.36, -0.72), P(0, 0.08)], CH.CORE, 8));
        const [gx, gy] = P(0, -0.25); out.push(K.obj(1764, gx, gy, { ch: CH.HGLOW, z: "B1", zo: 9, s: +(half * 1.7 / 4.05 / 3).toFixed(3) }));
      } else
      out.push(...tri([P(-0.92, -1), P(0.92, -1), P(0, 0.94)], CH.HAZ, 6), ...tri([P(-0.5, -0.86), P(0.5, -0.86), P(0, 0.2)], CH.CORE, 7));
    } else if (kd === "saw") {   // discs 497 (radius 25 at scale 1: crisp when big; 1764 blurs past ~3x), the hub 1764 (radius 4.05)
      const d = (k, ch, zo) => k < 0.3 ? K.obj(1764, q.x, q.y, { ch, z: "T1", zo, s: +(half * k / 4.05).toFixed(3) }) : K.obj(497, q.x, q.y, { ch, z: "T1", zo, s: +(half * k / 25).toFixed(3) });
      if (mood === "playful") {   // a SAW, not a ring: white teeth round a white disc (rings of discs read as orbs, GDLM 113 v2)
        out.push(K.obj(1764, q.x, q.y, { ch: CH.HGLOW, z: "B1", zo: 9, s: +(half * (crystal ? 2.1 : 1.5) / 4.05 / 3).toFixed(3), groups: crystal ? [twk[nHaz % 2]] : [] }));
        const n = crystal ? 8 : 10, R0 = half * 0.95, s0 = out.length, pt = (r, b) => [q.x + r * Math.cos(b), q.y + r * Math.sin(b)];
        for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, w = Math.PI / n * 0.85;
          out.push(...tri([pt(R0 * 0.62, a - w), pt(R0 * 0.62, a + w), pt(R0, a)], CH.HAZ, 6)); }
        if (crystal) {   // NEON SAWS (Evgeni 2026-12-12: "the saws are somewhat bland compared to spikes and structures"): white teeth,
          // a dark ring, a hue GEAR of six small teeth, a hue disc, a dark ring, a white hub -- and the whole saw turns about its hub
          out.push(d(0.66, CH.HAZ, 6), d(0.56, CH.CORE, 7));
          for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3, w = 0.32; out.push(...tri([pt(R0 * 0.3, a - w), pt(R0 * 0.3, a + w), pt(R0 * 0.52, a)], CH.INL, 8)); }
          out.push(d(0.34, CH.INL, 8), d(0.24, HFL, 9));   // the saw's heart flashes with the spikes'
          const hub = d(0.12, CH.HAZ, 10), gS = grp(), gC = grp(); out.push(hub);
          for (let k = s0; k < out.length; k++) out[k].props[57] = (out[k].props[57] ? out[k].props[57] + "." : "") + gS;
          hub.props[57] += "." + gC;
          const xa = Math.max(1, q.x - 700), dur = (q.x + 500 - xa) / 311.6; out.push(K.rotate(xa, gS, 360 * dur / 1.4, dur, { centre: gC })); }
        else out.push(d(0.66, CH.HAZ, 6), d(0.5, CH.INL, 7), d(0.3, CH.HAZ, 8));
      }
      else out.push(d(0.82, CH.HAZ, 6), d(0.5, CH.CORE, 7), d(0.18, CH.HAZ, 8));
    } else continue;
    q.props[57] = (q.props[57] ? q.props[57] + "." : "") + hide; nFlat++;
  }
  if (hide && nFlat) out.push(K.alpha(0, hide, 0, 0));
  if (crystal) {   // the hazards' glow twinkles, the two halves taking turns on the beats
    const P1 = o.period || 60 / 145;
    (o.beats || []).forEach((t, n) => { const gT = twk[n % 2];
      out.push(T.alpha(xOfT(t), gT, 1, 0.05), T.alpha(xOfT(t + 0.06), gT, 0.45, P1 * 1.6)); });
    // the hearts: the section's hue light on one beat, deep on the next, snapping in and easing out; the diamonds turn all level long
    (o.beats || []).forEach((t, n) => { const hh = secAt(xOfT(t)).hue; out.push(T.colour(xOfT(t), HFL, n % 2 ? hsv(hh, 0.9, 0.16) : hsv(hh + 15, 0.3, 1), P1 * 0.35)); });   // in the section's own hue (Evgeni 2026-12-12 on v14: "i dont like the yellow squares in the spikes, lets keep close to the color of the sections")
    if (nHaz) { const xe = Math.max(...objs.map(q => q.x)) + 600, dur = xe / 311.6; out.push(K.rotate(1, spin, 360 * dur / (P1 * 4), dur)); }
  }
  notes.push(`blocks: ${blocks.length} cells + ${slopes.length} slopes -> ${nFill} fills, ${nEdge} edges, ${nLine} outline pieces, ${nDot} pattern dots; ${nHaz} hazards lit, ${nFlat} redrawn flat`);

  // ---- playful: a sky COVER over GD's own background and hills (one big flat piece locked to the player, x and y, behind
  // everything), and glowing MOTES that bob through each section on the bars
  if (mood === "playful") {
    const gC = grp(); out.push(K.obj(211, 160, 150, { ch: CH.SKY, z: "B5", zo: -100, sx: 44, sy: 36, groups: [gC] }));
    out.push(T.lockPlayer(1, gC, T_END + 1, { y: true }));
    // (GD draws its ground over every object layer, so it cannot be covered: it takes the blocks' inner shade, 1001)
    let nMote = 0; const P0 = o.period || 60 / 145;
    for (const s of secs) {
      const gs = [grp(), grp(), grp()];
      for (let x = s.x0 + 60; x < s.x1; x += crystal ? 160 + R() * 160 : 70 + R() * 90) {
        const [y0, y1] = camAt(x), y = y0 + 20 + R() * (y1 - y0 - 40), k = Math.floor(R() * 3), sz = 0.5 + R() * 0.9;
        // crystal: a soft mote only, no white heart (Evgeni 2026-12-12 on v4: "this deco is a bit too strong and might seem like
        // hazard" -- a lit disc with a white dot read as an orb / saw hub): background stays weaker than anything you can touch
        out.push(K.obj(1764, x, y, { ch: CH.MOTE, z: "B2", zo: 8, s: +(sz * (crystal ? 1.4 : 2.2)).toFixed(2), groups: [gs[k]] }));
        if (!crystal) out.push(K.obj(1764, x, y, { ch: CH.HAZ, z: "B2", zo: 9, s: +(sz * 0.6).toFixed(2), groups: [gs[k]] })); nMote++;
      }
      const t0 = tOfX(s.x0), t1 = tOfX(s.x1), bar = P0 * 4;
      gs.forEach((gm, k) => { let n = 0; for (let t = t0 + k * P0; t < t1 - bar; t += bar, n++) out.push(T.move(xOfT(t), gm, (k - 1) * 6, (n % 2 ? -1 : 1) * (14 + k * 6), bar, 13)); });
    }
    notes.push(`playful: a sky cover over GD's background, ${nMote} glowing motes bobbing on the bars`);
    // the BACKGROUND STORY (tools/bgpatterns.js): whole-screen patterns moving with the song, a different one (or two) per section
    const BP = require("./bgpatterns.js"), used = {};
    // crystal: ONE family (discs in a field, the drops' equalizer) so the background is calm and of a piece with the rest
    const calm = (s, i) => s.drop ? [["eq", { mirror: true }]]
      : [[["field", { mode: "wave", shape: "disc" }]], [["field", { mode: "ripple", shape: "disc", spacing: 60 }]], [["field", { mode: "shimmer", shape: "disc", spacing: 52, size: 0.3 }]]][i % 3];
    // a RAINBOW level: a background kind per colour (Evgeni 2026-12-12 on v9: "we have only those circles in the background for
    // all sections"), each one pattern only, in the colour's own world: embers ripple, orange bars sway, yellow diamonds shimmer,
    // green circuit crosses, blue water waves, indigo small stars, violet satellites
    const BY_COLOUR = { red: [["field", { mode: "ripple", shape: "disc", spacing: 60 }]], orange: [["field", { mode: "wave", shape: "bar", spacing: 48, amp: 24 }]],
      yellow: [["field", { mode: "shimmer", shape: "diamond", spacing: 58, size: 0.4 }]], green: [["field", { mode: "wave", shape: "cross", spacing: 64, size: 0.4 }]],
      blue: [["field", { mode: "wave", shape: "disc", amp: 26 }]], indigo: [["field", { mode: "shimmer", shape: "disc", spacing: 40, size: 0.18 }]],
      violet: [["orbit", { n: 3, radius: 70 }]] };
    // (v20, Evgeni on v19: "more virant background ( moving faster, more color changing on the patterns )", "the + danciing is not
    // bad, but still probably too slow"): every field moves each beat, its colour steps through three tints of the section's hue,
    // and the green crosses spin a quarter each beat
    const fast = (s, list) => list.map(([nm, po]) => nm !== "field" ? [nm, po] : [nm, Object.assign({ every: 1,
      hues: [hsv(s.hue - 30, 0.75, 0.46), hsv(s.hue + 28, 0.7, 0.42), hsv(s.hue, 0.55, 0.34)] }, po, po.shape === "cross" ? { spin: 90 } : {})]);
    const calmC = (s, i) => s.drop ? [["eq", { mirror: true }]] : fast(s, BY_COLOUR[s.kind] || calm(s, i));
    const plan = o.patterns || (crystal ? calmC : null) || ((s, i) => s.drop ? [["eq", { mirror: true }]]
      : [[["field", { mode: "wave", shape: "disc" }]], [["eq", {}]], [["orbit", { n: 2 }], ["field", { mode: "shimmer", shape: "square", spacing: 70, size: 0.3 }]],
         [["field", { mode: "ripple", shape: "disc", spacing: 60 }]], [["eq", { mirror: true, n: 18 }]], [["field", { mode: "wave", shape: "bar", spacing: 48, amp: 24 }]],
         [["orbit", { n: 3, radius: 60 }]], [["field", { mode: "shimmer", shape: "disc", spacing: 44, size: 0.3 }], ["orbit", { n: 1, radius: 90 }]],
         [["eq", { mirror: true, n: 16, height: 0.36 }]], [["field", { mode: "ripple", shape: "square", spacing: 64, size: 0.3 }]]][i % 10]);
    for (const s of secs) {
      if (tOfX(s.x1) - tOfX(s.x0) < 2.5) continue;
      const ctx = { x0: Math.max(s.x0, 30), x1: s.x1, xOfT, tOfX, beats: o.beats || [], period: o.period || 60 / 145, camAt, grp, env: o.env || null, ch: { main: CH.BGP, accent: CH.BGA } };
      for (const [name, po] of plan(s, s.i)) { const objs2 = BP.PATTERNS[name](ctx, Object.assign({ seed: s.i * 31 + 5 }, po)); out.push(...objs2); used[name] = (used[name] || 0) + objs2.length; }
    }
    notes.push(`background story: ${Object.entries(used).map(([k, v]) => k + " " + v).join(", ")} objects`);
  }
  // ---- the parallax layers
  const P = o.period || 60 / 145;
  let nShapes = 0;
  LAYERS.forEach((L, li) => {
    const gL = grp(), span = (1 - L.mod) * endX + SCREEN * 2, step = SCREEN / L.per;
    for (let x0 = -SCREEN; x0 < span; x0 += step * (0.6 + R() * 0.8)) {
      const Pp = Math.max(0, (x0 - 135) / (1 - L.mod));   // the player's x when this shape crosses the middle of the view
      const [y0, y1] = camAt(Math.min(Pp, endX)), size = L.size[0] + R() * (L.size[1] - L.size[0]);
      const ny = 1 + Math.floor((y1 - y0) / (VIEW_H * 0.9) * (0.6 + R() * 0.8));
      for (let k = 0; k < ny; k++) {
        const y = y0 - size * 0.3 + R() * (y1 - y0 + size * 0.6);
        out.push(shape(kind, x0 + (R() - 0.5) * step * 0.4, y, size, R, { ch: L.ch, z: L.z, zo: li, groups: [gL] })); nShapes++;
      }
    }
    out.push(T.lockPlayer(1, gL, T_END, { modX: L.mod }));
    // sway on the bars (the near layers more), each layer out of phase with the next
    const bar = P * 4; let k = 0;
    for (let t = bar * (li % 2 ? 0.5 : 0); t < T_END - bar; t += bar * 2, k++) out.push(T.move(xOfT(t), gL, 0, (k % 2 ? -1 : 1) * L.sway, bar * 2, 13));
  });
  notes.push(`layers: ${nShapes} shapes in ${LAYERS.length} parallax layers (${kind})`);

  // ---- the colour breathing: on each bar's first beat the near layers lift and settle (drops: every 2 beats, the far ones too)
  const beats = o.beats || []; let nBreath = 0;
  for (const s of secs) {
    const Pal = palette(s.hue, s.lift), up = palette(s.hue, s.lift + 0.08), every = s.drop ? 2 : 4;
    // a breath ends before the next section's colours come in (else it fades back to the old hue: GDLM 110 at 55 s)
    const bs = beats.filter(t => xOfT(t) >= s.x0 && xOfT(t) < s.x1 - xOfT(P * (every + 1)) + xOfT(0));
    bs.forEach((t, k) => { if (k % every) return;
      for (const c of s.drop ? [CH.L1, CH.L2, CH.L3] : [CH.L1, CH.L2]) {
        out.push(K.colour(xOfT(t), c, up[c], 0.06, OP[c]), K.colour(xOfT(t + 0.08), c, Pal[c], P * (every - 0.5), OP[c])); nBreath++; } });
    // playful: the structures' glow outline flares on the beats (every beat in a drop, every 2nd elsewhere) and the lit tops with it
    if (mood === "playful") bs.forEach((t, k) => { if (k % (s.drop ? 1 : 2)) return;
      out.push(K.colour(xOfT(t), CH.GLINE, up[CH.GLINE], 0.05, 1), K.colour(xOfT(t + 0.06), CH.GLINE, Pal[CH.GLINE], P * 0.8, OP[CH.GLINE]),
        K.colour(xOfT(t), CH.LINE, [255, 255, 255], 0.05, 1), K.colour(xOfT(t + 0.06), CH.LINE, Pal[CH.LINE], P * 0.8, 1)); nBreath++; });
  }

  // ---- a symmetric pattern per section round the view's middle, turning slowly (locked to the camera, behind the play)
  let nPat = 0;
  for (const s of secs) {
    // playful: no rings (round rings of discs read as orbs -- the background must never look like gameplay)
    if (mood === "playful") continue;
    const x0 = Math.max(s.x0, 260), dur = tOfX(s.x1) - tOfX(x0); if (dur < 3) continue;
    const [vb, vt] = camAt(x0), cx = x0 + 135, cy = (vb + vt) / 2 + 10;
    const all = grp(), outer = grp(), innerG = grp(), centre = grp();
    const n = s.drop ? 8 : 6, R1 = 125, R2 = 62;
    out.push(K.obj(1764, cx, cy, { ch: CH.PAT, z: "B3", zo: 9, s: 0.5, groups: [all, centre] }));
    for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n;
      out.push(shape(kind === "mix" ? "tiles" : kind, cx + R1 * Math.cos(a), cy + R1 * Math.sin(a), 34, () => 0.3, { ch: CH.PAT, z: "B3", zo: 9, groups: [all, outer] }));
      const b = a + Math.PI / n;
      out.push(K.obj(497, cx + R2 * Math.cos(b), cy + R2 * Math.sin(b), { ch: CH.PAT, z: "B3", zo: 9, s: 0.32, groups: [all, innerG] })); nPat += 2; }
    out.push(K.alpha(0, all, 0, 0), T.lockCamera(x0, all, dur + 0.5), T.alpha(x0, all, 1, P * 2), T.alpha(s.x1 - xOfT(P * 2), all, 0, P * 2));
    const beatsIn = dur / P;
    out.push(K.rotate(x0, outer, (s.drop ? 22.5 : 11.25) * beatsIn / 4, dur, { centre }), K.rotate(x0, innerG, -(s.drop ? 30 : 15) * beatsIn / 4, dur, { centre }));
    if (s.drop) {   // mirrored bands at the view's top and bottom, breathing on every beat
      const band = grp();
      for (let dx = -330; dx <= 330; dx += 110) {
        out.push(K.obj(1293, cx + dx, vt - 25, { ch: CH.BAND, z: "B2", zo: 9, sx: 7.4, sy: 1.7, flipY: true, groups: [band] }));
        out.push(K.obj(1293, cx + dx, vb + 25, { ch: CH.BAND, z: "B2", zo: 9, sx: 7.4, sy: 1.7, groups: [band] })); nPat += 2; }
      out.push(K.alpha(0, band, 0, 0), T.lockCamera(x0, band, dur + 0.5), T.alpha(x0, band, 0.35, P));
      beats.filter(t => xOfT(t) >= x0 && xOfT(t) < s.x1 - xOfT(P)).forEach(t => out.push(T.alpha(xOfT(t), band, 0.8, 0.05), T.alpha(xOfT(t + 0.06), band, 0.3, P * 0.8)));
      out.push(T.alpha(s.x1 - xOfT(P), band, 0, P));
    }
  }
  // ---- crystal: the level builds itself ahead and falls away behind (Evgeni 2026-12-12: "sometimes we can make the level move
  // ( somehow appearing stuff, or dissapearing )"). In every other calm section the drawn structures and hazards come in chunk
  // by chunk (8 columns) from below or above as they enter the view's right edge, settled ~340 units (1.1 s at 1x) before the
  // player, and sink away once the player is past. Only the DRAWING moves: the hitboxes never move (GD's blocks are hidden).
  let nRev = 0, floorComp = null;
  if (crystal && o.reveal !== false) {
    const STRUCT = new Set([CH.BLOCK, CH.INNER, CH.EDGE, CH.LINE, CH.GLINE, CH.DOT, CH.SHINE, CH.HAZ, CH.INL, CH.CORE, CH.HGLOW, CH.IN2, CH.IN3, 905, ...Array.from({ length: NWAVE }, (_, k) => CH.WAVE0 + k), ...Array.from({ length: NPW }, (_, k) => PWAVE0 + k)]);   // (v12 left the inlines IN2 / IN3 and the colour-wave line behind while the body built in)
    const DRAW = new Set([211, 693, 1764, 497]), CHUNK = 240, AHEAD = 480, IN = 0.45, BEHIND = 330;   // GD shows ~250 behind the player at zoom 1; 0.82 zoomed out ~300
    const pick = secs.filter(s => s.i % 2 === 1 && !s.drop && tOfX(s.x1) - tOfX(s.x0) >= 4);
    for (const [n, s] of pick.entries()) {
      // a chunk is placed by each piece's real span, not its centre, and falls away only once its right end is out of the
      // view behind the player (RainbowRoad v11, Evgeni 2026-12-12: "a lot of the deco keeps turning off", "ground turns off":
      // a wide floor strip grouped by its centre sank 60 units past the chunk while its right half was still under the player)
      const dir = n % 2 ? 1 : -1, chunks = new Map(), span = new Map(), members = new Map(), hazK = new Set(), HAZART = new Set([CH.HAZ, CH.INL, CH.CORE, CH.HGLOW, HFL]);
      const half = q => 15 * Math.abs(+(q.props[128] || q.props[32] || 1));
      const rotG = new Set(out.filter(q => q.id === 1346 && q.props).map(q => +q.props[51])), unitK = new Map();
      // (with our floor, whatever stands on it is ONE structure with it -- one outline -- so it stays with the floor too; only
      // structures not joined to the floor build in and fall away)
      if (!floorComp) { floorComp = new Set(); if (FLOOR_UNION) { const st = [...at].filter(k => +k.split(",")[1] === 0);
        while (st.length) { const k = st.pop(); if (floorComp.has(k) || !at.has(k)) continue; floorComp.add(k); const [c, r] = k.split(",").map(Number);
          st.push((c + 1) + "," + r, (c - 1) + "," + r, c + "," + (r + 1), c + "," + (r - 1)); } } }
      const nearFloor = q => { const c = Math.floor(q.x / 30), r = Math.floor(q.y / 30); return [-1, 0, 1].some(dx => [-1, 0, 1].some(dy => floorComp.has((c + dx) + "," + (r + dy)))); };
      for (const q of out) { if (!DRAW.has(q.id) || !q.props || !STRUCT.has(+q.props[21]) || q.x < s.x0 || q.x >= s.x1) continue;
        if (half(q) > CHUNK) continue;                      // floor strips and long bars stay put
        if (q.y < 8 || nearFloor(q)) continue;   // THE FLOOR NEVER MOVES (Evgeni 2026-12-12 on v12 at 18%, in practice: "still deco dissapears"): our floor's
                                 // 8-block pieces were 241 wide, under the cut above, so they sank and rose with the chunks
        // one turning saw is ONE unit: all its pieces in the chunk of the first one met (Evgeni 2026-12-12 on v12: "still these
        // triangles flying around not where they are from" -- a saw across a chunk edge rose in two halves while it turned)
        const ug = String(q.props[57] || "").split(".").find(g => rotG.has(+g));
        const k = ug && unitK.has(ug) ? unitK.get(ug) : Math.floor((q.x - s.x0) / CHUNK); if (ug && !unitK.has(ug)) unitK.set(ug, k); if (!chunks.has(k)) { chunks.set(k, grp()); span.set(k, [Infinity, -Infinity]); }
        const sp = span.get(k); sp[0] = Math.min(sp[0], q.x - half(q)); sp[1] = Math.max(sp[1], q.x + half(q));
        (members.get(k) || members.set(k, []).get(k)).push(q); if (HAZART.has(+q.props[21])) hazK.add(k); }
      // HAZARDS NEVER MOVE (Evgeni 2026-12-14 on v19: "still some rotating saws or something on the screen during flying - bug";
      // v12: "triangles flying around not where they are from"): a saw's drawing rose in from below while it turned, away from its
      // hitbox, in full view of a flying camera. A chunk holding any hazard drawing stays where it is (the hazard and the
      // structure it sits on); only chunks of plain structure build in. Check: tools/hazart.js (rules.js "hazard art moves")
      for (const k of [...chunks.keys()]) if (hazK.has(k)) chunks.delete(k);
      for (const [k, gC] of chunks) for (const q of members.get(k) || []) q.props[57] = (q.props[57] ? q.props[57] + "." : "") + gC;
      for (const [k, gC] of chunks) { const [l, r] = span.get(k), dy = dir * (60 + (k % 3) * 20);
        out.push(T.move(0, gC, 0, dy, 0), K.alpha(0, gC, 0, 0),
          T.move(Math.max(1, l - AHEAD), gC, 0, -dy, IN, 3), T.alpha(Math.max(1, l - AHEAD), gC, 1, IN * 0.8),
          T.move(r + BEHIND, gC, 0, -dir * 150, 0.7, 2), T.alpha(r + BEHIND, gC, 0, 0.6)); nRev++; }
    }
    notes.push(`crystal: shine sweep in ${SHIM} bands, hazard glow twinkle; level build-in / fall-away: ${nRev} chunks in ${pick.length} sections`);
  }
  // ---- crystal: OUR floor instead of GD's ground (Evgeni 2026-12-12: "why do we have this ugly ground on the bottom, this
  // default thing is really meh"): GD's ground and middleground hidden (options 2899 161 / 195, confirmed in GD; the ground
  // still holds the player) and a floor drawn like the structures -- the inner shade, a lit top line with its glow, facets
  // that take part in the shine sweep. Pieces of 8 columns (GD draws an object by its centre's section).
  if (crystal && o.floor !== false) {
    out.push(T.hideGameUI(-2, { 532: "0" }));
    let nF = 0;
    for (let x = -600; x < endX + 600; x += 240) {
      // (no cull by the sim's camera: GD's own camera -- a practice respawn, a different path -- can show the floor where the sim's did not)
      out.push(K.obj(211, x + 120, -165, { ch: CH.INNER, z: "T1", zo: 2, sx: 8.04, sy: 11 }),
        ...(FLOOR_UNION ? [] : [K.obj(211, x + 120, -1.4, { ch: CH.EDGE, z: "T1", zo: 5, sx: 8.04, sy: 0.1 }), K.obj(211, x + 120, -6.2, { ch: CH.LINE, z: "T1", zo: 5, sx: 8.04, sy: 0.08 }),
        K.obj(211, x + 120, -10.6, { ch: CH.IN2, z: "T1", zo: 5, sx: 8.04, sy: 0.067 }),
        K.obj(1293, x + 120, 2.2, { ch: CH.GLINE, z: "B1", zo: 9, sx: 16.08, sy: 0.14 })]));   // (with the floor in the union its lines come from the loops)
      if (!FLOOR_UNION) for (let c = 0; c < 8; c++) for (const r of [-2, -3, -4]) worldCell(x / 30 + c, r);   // the floor shows the section's world too (in the union: centred with the rest)
      nF++;
    }
    notes.push(`floor: GD's ground hidden, ${nF} floor pieces of our own`);
    // ---- the rainbow made clear (tools/rainbowfx.js): the arch behind the play all level, the current colour lit (the top-right HUD dropped 2026-12-12)
    const RBX = require("./rainbowfx.js"), rctx = { secs, xOfT, tOfX, camAt, grp, beats: o.beats || [], period: o.period, endX, T, K };
    for (const f of [RBX.arch]) { const r = f(rctx); out.push(...r.objects); notes.push(...r.notes); }
  }
  notes.push(`patterns: ${nPat} shapes over ${secs.length} sections; ${nBreath} colour breaths; groups ${G0}-${g - 1}`);
  if (g > 4999) throw new Error("minimal: groups past 4999 (" + g + "): the style's range is 4001-4999");
  return { objects: out, header, notes };
}

// sections of a typebuild level from its spec (sectionsInfo: columns), else one
function sectionsOf(spec) {
  return (spec && spec.sectionsInfo || []).map(s => ({ x0: s.from * 30, x1: s.to * 30, kind: s.look || s.kind }));
}

// the song's loudness per band at LEVEL time (song notes in knowledge/song_notes; the level starts at spec.offset into the song)
function envFor(spec) {
  const id = spec && spec.song && (spec.song.custom || spec.song.id), f = id && path.join(ROOT, "knowledge", "song_notes", "custom_" + id + ".json");
  if (!f || !fs.existsSync(f)) return null;
  const e = require("./bgpatterns.js").envOf(JSON.parse(fs.readFileSync(f, "utf8"))), off = spec.offset || 0;
  return e && ((t, band) => e(t + off, band));
}

function runOf(GD, level, events) {
  const CAM = require("../lib/camera.js"), w = GD.makeWorld(level.objects, level.header);
  const run = GD.run(w, events || []), p = (run.path || run).slice();
  return { path: p, cam: CAM.track(p, { look: true, GD }) };
}

const palette = palette0;
module.exports = { style, palette, playfulPalette, hsv, sectionsOf, runOf, CH, LAYERS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const io = require("./io.js"), GD = io.GD, file = a[0];
  if (!file) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 4).join("\n")); process.exit(1); }
  const R = io.readGdlvl(file); let level = R.level;
  const spec = opt("--spec") ? JSON.parse(fs.readFileSync(opt("--spec"), "utf8")) : null;
  const route = opt("--route") ? JSON.parse(fs.readFileSync(opt("--route"), "utf8")) : null;
  let events = route && route.events;
  // (2026-12-14, RainbowRoad v20: the spec's raw seedPresses died at block ~140 where make.js had repaired them, so the dress
  // saw 10 s of beats: no colour wave, no pattern motion after that. The level's own saved route comes first)
  if (!events) try { const sv = require("./solutions.js").get(R.levelStr, true); if (sv && sv.events) events = sv.events; } catch (e) {}
  if (!events && a.includes("--seeds") && spec) { const SS = require("./seedsolve.js");
    events = SS.seedEvents(SS.timed(GD.makeWorld(level.objects, level.header), spec.seedPresses || [])); }
  const { path: p, cam } = runOf(GD, level, events);
  const TPS = GD.PHYS ? GD.PHYS.TPS : 240;
  const tOfX = x => { let lo = 0, hi = p.length - 1; if (p[hi].x < x) return hi / TPS + (x - p[hi].x) / 311.58; while (lo < hi) { const m = (lo + hi) >> 1; if (p[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; };
  const xOfT = t => { const k = Math.round(t * TPS); return k < p.length ? p[Math.max(0, k)].x : p[p.length - 1].x + (k - p.length) / TPS * 311.58; };
  const grid = spec && spec.grid, bpm = grid ? grid.bpm : 145, period = 60 / bpm;
  let first = grid ? (grid.t0 - (spec.offset || 0)) : 0; while (first < 0) first += period; while (first - period >= 0) first -= period; const beats = [];
  for (let t = first; t < p.length / TPS; t += period) if (t >= 0) beats.push(t);
  // THE OBJECT BUDGET (2026-12-14, RainbowRoad v18 dressed: 42,100 objects, over GD's ~40k mark -- tools/levelbudget.js): the dress
  // thins itself in steps until the level fits --budget (default 38,400: room for the ring's rainbow cycle after): 1 = the colour
  // wave every 4 beats (it is ~half of the colour triggers), 2 = + one glow ring per spike, not two, 3 = + the colour wave every
  // 8 beats (v20: step 2 left 39,023, and the ring's rainbow cycle after it took the level to 40,103)
  const BUDGET = +(opt("--budget") || 38400), base = level.objects.length; let r = null;
  const level0 = JSON.stringify(level);   // (style() changes the level it dresses: each try on a fresh copy)
  for (let thin = 0; thin <= 3; thin++) { if (thin) level = JSON.parse(level0); r = style(level, { GD, thin, path: p, cam, hue: +(opt("--hue") || 265), shapes: opt("--shapes") || "orbs", seed: +(opt("--seed") || 7),
    sections: sectionsOf(spec), beats, period, tOfX, xOfT, playful: a.includes("--playful"), crystal: !a.includes("--no-crystal"), reveal: !a.includes("--no-reveal"), env: envFor(spec),
    hueOf: opt("--looks") ? (s => { const m = Object.fromEntries(opt("--looks").split(",").map(kv => kv.split("="))); return m[s.kind] != null ? +m[s.kind] : null; }) : null,
    hazards: !a.includes("--no-hazards"), outline: !a.includes("--no-outline") });
    if (level.objects.length + r.objects.length <= BUDGET || thin === 3) { if (thin) r.notes.push(`object budget ${BUDGET}: thinned to step ${thin} (${level.objects.length + r.objects.length} objects)`); break; } }
  level.objects.push(...r.objects); level.header = r.header;
  const name = opt("--name") || (GD.getField(R.rec, "k2") || "GDLM level") + " minimal";
  GD.setField(R.rec, "k2", "s", name);
  const out = opt("--out") || path.join(ROOT, "levels", name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
  io.writeGdlvl(out, R.rec, level);
  for (const n of r.notes) console.log("   " + n);
  console.log(`${path.relative(ROOT, out)}: ${level.objects.length} objects (${r.objects.length} new)`);
}
