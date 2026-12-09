// node tools/spikedesign.js list                                  -- every design with what it is made of and its source
// node tools/spikedesign.js gallery [--out levels/gdlm_spike_designs.gdlvl] [--song Electrodynamix]
//   -> the SPIKE GALLERY: a short auto level (no click, 0.5x speed) that walks past every design, each shown three
//      ways -- a spike standing on a shelf, the same spike hanging under it, and a saw -- with its name above. The run with
//      the designs is checked to be the run without them (deco only), then the beat ending and the Claude signature.
// node tools/spikedesign.js check <level.gdlvl>                   -- the readability rules on every dressed hazard of a level
//
// One hazard, dressed (Evgeni, 2026-11-26: "do we have designs of singular spikes? like a spike inside a smaller spike?
// there are basically infinite way to create interesting spike with something inside (more smaller stuff, glow, layers)").
// A design is a function (hazard, opts) -> decoration objects in the hazard's own frame: they turn and flip with it, so the
// same design works standing, hanging and side-turned. The hazard itself is never touched (its id, position, scale and
// hitbox stay), and every part is decoration (no hitbox). Recipes come from tools/spikestudy.js (knowledge/spike_designs.json:
// what rated levels put inside one spike or saw); the measured share is in each design's `src`.
//
// Readability rules (check()): parts in FRONT of the hazard stay inside its silhouette (scale <= 0.8, centred) and use a
// channel other than the hazard's (so the spike's own colour edge stays all round it); parts BEHIND may reach 1.4x its size
// (glows, rims) but no further, so the hazard's outline is still where its hitbox is. HAZARDS.md "Dressing one hazard".
//
// Library: const SD = require("./spikedesign.js"); SD.DESIGNS (by name), SD.dress(hazard, name, ch), SD.dressAll(objects,
// {designs: [...] | "mix", seed, ch}), SD.check(objects), SD.CH (the ice palette's channels), SD.palette(name, ch0) -> {C, defs} (blockdesigns' PAL).
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./scenekit.js");
const ROOT = path.join(__dirname, "..");

// colour ROLES, shared with the block designs (tools/blockdesigns.js, the deco-art thread) so spikes and blocks match:
// line (the hazard's own colour: its bright edge), inner (the swapped inner colour), glow (blending), core (a bright
// blending centre), shadow (dark rim), deep (a darker body), detail (small bright bits). A design gets C = {role: channel}.
const ROLES = ["line", "inner", "glow", "core", "shadow", "deep", "detail"];
const BD = require("./blockdesigns.js");
// channels 933-939 (ice) and 940-946 (fire): free between the blocks' 912-932 and the signature's 973-989
function palette(name, ch0) { const pal = BD.PAL[name] || BD.PAL.ice, C = {}, defs = {};
  ROLES.forEach((r, i) => { C[r] = ch0 + i; defs[ch0 + i] = Object.assign({ rgb: pal[r] }, r === "glow" ? { opacity: 0.6, blend: true } : r === "core" ? { opacity: 0.8, blend: true } : r === "detail" ? { blend: true } : {}); });
  return { C, defs }; }
const ICE = palette("ice", 933), FIRE = palette("fire", 940), CH = ICE.C;

// hazard kinds and their drawn size (blocks, catalogue.tsv): parts are scaled to it
const SPIKE = { 8: 1, 39: 0.45, 103: 0.65, 392: 0.35 }, SAW = { 88: 2.75, 89: 2, 98: 1.32, 183: 2, 184: 2, 185: 1.3, 186: 2.4, 187: 1.7, 188: 1.2,
  740: 2.6, 741: 1.9, 742: 1.3, 678: 2.6, 679: 1.9, 680: 1.3, 1705: 2.5, 1706: 1.8, 1707: 1.2, 1734: 2.5, 1735: 1.8, 1736: 1.2 };
const kindOf = id => SPIKE[id] != null ? "spike" : SAW[id] != null ? "saw" : null;
const sizeOf = h => { const p = h.props || {}, s = +(p[32] || 1); return (SPIKE[h.id] || SAW[h.id] || 1) * s; };

// a part in the hazard's frame -> a world object. l: {id, lx, ly (units of the hazard's half size: -1 = its base for a spike),
// s (scale against the hazard's drawn size, then x the part's own), rot, front (true = in front), z, ch, flipY}
function place(h, l, size) {
  const half = 15 * size; let lx = l.lx * half, ly = l.ly * half, flipY = !!l.flipY, flipX = !!l.flipX;
  if (h.flipX) { lx = -lx; flipX = !flipX; } if (h.flipY) { ly = -ly; flipY = !flipY; }
  const a = (h.rot || 0) * Math.PI / 180;   // GD turns clockwise
  // wd: a WORLD offset in units, up-right whatever the hazard's turn or flip (the depth of a 3D hazard goes the way the
  // structures' depth goes, tools/structdesign.js depth(): pushed back up-right)
  const x = h.x + lx * Math.cos(a) + ly * Math.sin(a) + (l.wd || 0), y = h.y - lx * Math.sin(a) + ly * Math.cos(a) + (l.wd || 0);
  const hz = +((h.props || {})[24] || 5);  // the hazard's layer (T1 by default)
  // front: on the hazard's layer, above it (T1 at least, unless the hazard sits behind a structure on B1: then B1 too, so
  // the structure's body still covers what is inside it); behind: B2
  const z = l.zHaz ? hz : l.z != null ? l.z : l.front ? (hz === 3 ? 3 : Math.max(hz, 5)) : 1;
  // GD draws a spike / saw at z order 2 on T1 (lib/objects_art.js): front parts go above it, behind parts below
  const hzo = +((h.props || {})[25] || 2);
  // dim: a part standing OUTSIDE the hazard (pebbles, side thorns, flame tongues) is drawn at half value -- weaker than the
  // hazard it belongs to, so it never reads as one more hazard (Evgeni 2026-12-03; tools/hazdecoy.js)
  const o = K.obj(l.id, x, y, { ch: l.ch, z, zo: l.front ? hzo + 1 + (l.zo || 0) : -2 + (l.zo || 0), s: l.sx || l.sy ? undefined : +(l.s * size).toFixed(3), sx: l.sx ? +(l.sx * size).toFixed(3) : undefined, sy: l.sy ? +(l.sy * size).toFixed(3) : undefined, rot: ((h.rot || 0) + (!!h.flipX !== !!h.flipY ? -1 : 1) * (l.rot || 0) + 360) % 360, flipX, flipY, hsv: l.dim ? "0a1a0.5a0a0" : l.hsv });
  delete o.props[155];
  o._part = { front: !!l.front, rel: l.sx || l.sy ? Math.max(l.sx || 0, l.sy || 0) : l.s * (l.own || 1), of: h, l };
  return o;
}

// ---- the designs. Each: {kind, src (what rated levels do, from spikestudy), parts(ch, R) -> [part]} ----
// fake spike 1889 / 191 (a spike-shaped decoration, no hitbox) is what makes "a spike inside a spike"
const D = {
  glow: { kind: "spike", src: "a soft gradient behind the spike on a glow channel: 1011 / 503 on 59 / 52 of 127 levels, the most used dressing (503 here: 1011 drew a square box behind it)",
    parts: c => [{ id: 503, lx: 0, ly: -0.35, s: 1.0, ch: c.glow }] },
  halo: { kind: "spike", src: "a bigger spike shape behind on a blending channel: a lit rim all round (26 levels put the lit triangle 693 on spikes; 693 is a right triangle, so the spike-shaped 1889 here)",
    parts: c => [{ id: 1889, lx: 0, ly: -1 + 1.0 + 0.3, s: 1.0, ch: c.glow }] },
  inner: { kind: "spike", src: "a smaller copy of the hazard inside it on its own channel (2.2 levels: Free the Boys, Mission S; 39% of 2.2 hazards have a part under 0.85x)",
    parts: c => [{ id: 1889, lx: 0, ly: -1 + 0.55, s: 0.55, front: true, ch: c.inner }] },
  nested: { kind: "spike", src: "two copies inside, alternating colours (Mission S nests its saws 0.9 / 0.7 / 0.5)",
    parts: c => [{ id: 1889, lx: 0, ly: -1 + 0.72, s: 0.72, front: true, ch: c.inner }, { id: 1889, lx: 0, ly: -1 + 0.4, s: 0.4, front: true, zo: 1, ch: c.line }] },
  core: { kind: "spike", src: "a small glow ball 1764 in the spike: 28 levels (mostly behind; in front it reads as a lit core)",
    parts: c => [{ id: 1764, lx: 0, ly: -0.45, s: 0.95, own: 0.27, front: true, ch: c.inner }, { id: 1764, lx: 0, ly: -0.45, s: 2.2, own: 0.27, ch: c.glow }] },
  ring: { kind: "spike", src: "a lit ring in the spike: a ball in the inner colour with a smaller dark one in it (Free the Boys rings its pit spikes with fade rings 1838; 1838 is a quarter piece)",
    parts: c => [{ id: 1764, lx: 0, ly: -0.42, s: 1.5, own: 0.27, front: true, ch: c.inner }, { id: 1764, lx: 0, ly: -0.42, s: 0.85, own: 0.27, front: true, zo: 1, ch: c.deep }] },
  layers: { kind: "spike", src: "glow + an inner spike + a core: the 2.2 'layered' spike (67% of 2.2 hazards carry 2+ parts)",
    parts: c => [{ id: 503, lx: 0, ly: -0.35, s: 1.0, ch: c.glow }, { id: 1889, lx: 0, ly: -1 + 0.6, s: 0.6, front: true, ch: c.inner }, { id: 1764, lx: 0, ly: -0.55, s: 0.8, own: 0.27, front: true, zo: 1, ch: c.line }] },
  // Evgeni 2026-11-27 on hellgate's spikes: "maybe a bit prettier spike, with more effects": the layered spike plus a
  // fanned burst behind and a hot glow at its foot -- four parts, the hitbox still the one spike
  ember: { kind: "spike", src: "layers + crown: glow 503, a fanned pair of spikes behind, an inner spike and a lit core in front, a soft glow at the foot",
    // capped to the block (Evgeni 2026-11-27: "the glow is too wide, it goes out of the block"): the burst and glows stay
    // inside the spike's cell width (check() "capped to the block")
    parts: c => [{ id: 1889, lx: -0.3, ly: -1 + 0.55, s: 0.5, rot: -20, ch: c.glow }, { id: 1889, lx: 0.3, ly: -1 + 0.55, s: 0.5, rot: 20, ch: c.glow },
      { id: 503, lx: 0, ly: -0.35, s: 1.0, ch: c.glow }, { id: 504, lx: 0, ly: -0.85, s: 1.0, ch: c.glow },
      { id: 1889, lx: 0, ly: -1 + 0.6, s: 0.6, front: true, ch: c.inner }, { id: 1764, lx: 0, ly: -0.55, s: 0.8, own: 0.27, front: true, zo: 1, ch: c.line }] },
  // FIRE (Evgeni 2026-11-27: "i want some firey objects too on the grownd sometims as hazards where spikes are"): the spike
  // burns -- GD's looped fire 923 (animated in the game) rises behind it from its foot on a blending glow channel, a hot
  // glow 504 at the foot, a dark ember spike and a lit core in front. The hitbox is still the one spike, and the flame stays
  // in the spike's block width (0.7x of a 0.97-block flame). Themes put it on some standing spikes (structdeco "fire": N)
  fire: { kind: "spike", src: "the looped fire 920-924 / fire_b 1936-1939 effects of 2.2 (catalogue.tsv 'effects'), behind the spike like the 1011 / 503 glows",
    parts: c => [{ id: 923, lx: 0, ly: -1 + 1.28, s: 0.7, ch: c.glow }, { id: 504, lx: 0, ly: -0.85, s: 1.0, ch: c.core },
      { id: 1889, lx: 0, ly: -1 + 0.6, s: 0.6, front: true, ch: c.deep }, { id: 1764, lx: 0, ly: -0.5, s: 0.7, own: 0.27, front: true, zo: 1, ch: c.core }] },
  crown: { kind: "spike", src: "spikes fanned out behind it (35 levels put copies of a spike turned 90 / 270 on it: a burst); here decoration in the glow colour, so the hitbox is the one spike",
    parts: c => [{ id: 1889, lx: -0.25, ly: -1 + 0.6, s: 0.6, rot: -18, ch: c.deep, dim: true }, { id: 1889, lx: 0.25, ly: -1 + 0.6, s: 0.6, rot: 18, ch: c.deep, dim: true }] },
  double: { kind: "spike", src: "a second outline: a bigger copy behind in the inner colour ('same hazard on another channel' in 16 levels)",
    parts: c => [{ id: 1889, lx: 0, ly: -1 + 1.0 + 0.22, s: 1.0, ch: c.inner }] },
  crystals: { kind: "spike", src: "low deco spikes 20 / 21 at its foot: 39 / 25 levels (pit rows)",
    parts: c => [{ id: 21, lx: -0.45, ly: -0.84, s: 0.4, own: 1.4, ch: c.deep, dim: true }, { id: 21, lx: 0.45, ly: -0.84, s: 0.4, own: 1.4, flipX: true, ch: c.deep, dim: true }] },
  // saws
  cog: { kind: "saw", src: "a cogwheel 85-87 behind the saw, teeth out past its rim (24-30 levels each), lit in the glow colour", parts: c => [{ id: 86, lx: 0, ly: 0, s: 1.3 / 1.8, own: 1.8, ch: c.glow }] },
  sawcore: { kind: "saw", src: "a glow ball at the hub in front (1764 on 22 levels' saws; 211 at half size behind on 55, hidden by the saw's black body)",
    parts: c => [{ id: 1764, lx: 0, ly: 0, s: 0.35 / 0.27, own: 0.27, front: true, ch: c.inner }] },
  sawnest: { kind: "saw", src: "a smaller wheel inside the saw on its own channel (Mission S: rings at 0.5-0.9; Avarinth: circles 3637 inside)",
    parts: c => [{ id: 87, lx: 0, ly: 0, s: 0.55 / 1.25, own: 1.25, front: true, ch: c.inner }, { id: 1764, lx: 0, ly: 0, s: 0.2 / 0.27, own: 0.27, front: true, zo: 1, ch: c.line }] },
  // Evgeni 2026-11-27 on hellgate's saws: "ugly black circles, bad hazards" -- one dressing was not enough: glow, teeth
  // and a lit wheel inside, so the saw reads as a machine part of the theme, not a hole
  sawforge: { kind: "saw", src: "glow 50 behind + a cogwheel 86 past the rim + a smaller wheel 87 and a core in front (the layered 2.2 saw: sawglow + cog + sawnest)",
    parts: c => [{ id: 50, lx: 0, ly: 0, s: 1.25, ch: c.glow }, { id: 86, lx: 0, ly: 0, s: 1.3 / 1.8, own: 1.8, ch: c.glow },
      { id: 87, lx: 0, ly: 0, s: 0.6 / 1.25, own: 1.25, front: true, ch: c.inner }, { id: 1764, lx: 0, ly: 0, s: 0.22 / 0.27, own: 0.27, front: true, zo: 1, ch: c.line }] },
  // 3D HAZARDS ON 3D STRUCTURES (Evgeni 2026-12-03, deco workbook: "non 3d spikes and saws dont fit the 3d vibe"; "if we
  // have 2d structure, then nice 2d spikes are good ... if 3d structures we need to make sure spike and hazards also bit of
  // 3d. the deco / background and so can be flat"): the hazard swept back up-right by the structures' own depth (7 units,
  // 14 for "long depth") -- copies of its shape at a third, two thirds and the full depth behind it, the far one lit in the
  // inner colour so its top-right edge reads as the lit rim, the sweep in the dark side colour -- like structdesign's depth.
  // A spike's front keeps an inner spike (lit face), a saw's a lit wheel. structdeco.js puts them on every section whose
  // blocks carry depth; tools/hazard3d.js flags a flat hazard on a 3D section
  prism: { kind: "spike", src: "the spike as a prism: its shape swept back up-right by the block depth (7), lit far rim, dark side", parts: c => prismParts(c), faces: (h, c, size) => prismFaces(h, c, size, 7) },
  prismlong: { kind: "spike", src: "the prism with the long depth (14) of 'long depth' blocks", parts: c => prismParts(c), faces: (h, c, size) => prismFaces(h, c, size, 14) },
  // the same pyramids with only what shows (structdeco's detail level 3+, an object budget): faces and edge lines that lie
  // wholly behind the front face (or the back face behind the sides) are left out -- ~6 objects a spike instead of 11
  prismlite: { kind: "spike", src: "the prism, only its parts that show outside the front face (an object budget)", parts: c => prismParts(c), faces: (h, c, size) => prismFaces(h, c, size, 7, true) },
  prismlonglite: { kind: "spike", src: "prismlong, only its parts that show (an object budget)", parts: c => prismParts(c), faces: (h, c, size) => prismFaces(h, c, size, 14, true) },
  prismmin: { kind: "spike", src: "the prism's side faces that show, no lit edges (the tightest object budget that keeps 3D)", parts: c => prismParts(c), faces: (h, c, size) => prismFaces(h, c, size, 7, 2) },
  prismlongmin: { kind: "spike", src: "prismlong's side faces that show, no lit edges", parts: c => prismParts(c), faces: (h, c, size) => prismFaces(h, c, size, 14, 2) },
  disc: { kind: "saw", src: "the saw as a thick disc: wheels swept back up-right by the block depth (7), lit far rim, dark side", parts: c => discParts(c), faces: (h, c, size) => discFaces(h, c, size, 7) },
  disclong: { kind: "saw", src: "the disc with the long depth (14)", parts: c => discParts(c), faces: (h, c, size) => discFaces(h, c, size, 14) },
  // MORE VARIANCE AND TEXTURE (Evgeni 2026-12-03: "we need more variance in the spikes. more small small spikes on the side,
  // bit more texture"): flank = little spikes standing on the same base beside the hazard, a different set on each hazard
  // (its place picks one of FLANKS; a side with nothing under it is left out: h._flank = "L" | "R" | "" from structdeco);
  // grain = the body banded, nested spikes alternating light and dark down to a small core
  flank: { kind: "spike", src: "dark round pebbles half sunk on the hazard's base beside it, a different set per hazard (was little spikes: they read as fake hazards, Evgeni 2026-12-03)",
    parts: () => [], faces: (h, c, size) => flankParts(h, c, size) },
  grain: { kind: "spike", src: "the body banded: four spikes nested round its centroid (even bands), alternating light and dark (Mission S nests three)",
    parts: c => [0.66, 0.5, 0.34, 0.2].map((k, i) => ({ id: 1889, lx: 0, ly: -(1 - k) / 3, s: k, front: true, zo: i, ch: i % 2 ? c.core : c.inner, hsv: i % 2 ? null : "0a1a" + Math.min(1, 0.85 + 0.05 * i).toFixed(2) + "a0a0" })) },
  // SKETCHED SPIKES AND LAVA SAWS (Evgeni 2026-12-03, a sketch: "A bit more spike designs. Its very crude. And some saw
  // designs. I imagine spinning or static lava thingies"): spikes with nested inner lines (chevrons: copies sharing the base)
  // and thin side spikes / thorns / flame tongues round them; saws as a lava donut, crossed slashes and an S swirl, static or
  // spinning about the hub (a rotate trigger per saw, spin(): the swirl turns like a lava wheel)
  thorns: { kind: "spike", src: "Evgeni's sketch 1: nested inner lines + small thorns leaning out of both edges",
    parts: c => chevrons(c, [0.78, 0.6, 0.42]).concat(thornParts(c, [0.3, 0.62], 0.2, 0.42, 42)) },
  flame: { kind: "spike", src: "Evgeni's sketch 2: slanted flame tongues round the spike (thin spikes leaning in a fan), lit inside",
    parts: c => chevrons(c, [0.72, 0.46]).concat([[-1.05, 0.55, 26], [-0.6, 0.85, 14], [0, 1.22, 0], [0.6, 0.9, -12], [1.05, 0.6, -24]]
      .map(([lx, sy, r], i) => ({ id: 1889, lx, ly: -1 + sy, sx: 0.26, sy, rot: -r, zHaz: true, zo: -1 - (i === 2 ? 1 : 0), out: true, ch: c.deep, dim: true }))) },
  spires: { kind: "spike", src: "Evgeni's sketch 3: nested inner lines + tall thin spikes standing beside it",
    parts: c => chevrons(c, [0.7, 0.45]).concat([[-1, 0.3, 0.9, 6], [1, 0.3, 0.9, -6], [-1.45, 0.2, 0.5, 10], [1.45, 0.2, 0.5, -10]]
      .map(([lx, sx, sy, r], i) => ({ id: 1889, lx, ly: -1 + sy, sx, sy, rot: -r, zHaz: true, zo: -1, out: true, ch: c.deep, dim: true }))) },
  donut: { kind: "saw", src: "Evgeni's sketch: a ring with a ring inside (lava rings on the dark wheel)",
    parts: c => [[0.78, c.core], [0.64, c.shadow], [0.44, c.core], [0.3, c.shadow]].map(([k, ch], i) => ({ id: 1764, lx: 0, ly: 0, s: k / 0.27, own: 0.27, front: true, zo: i, ch })) },
  slash: { kind: "saw", src: "Evgeni's sketch: two pairs of crossed slash lines over the wheel (lava cracks)", parts: c => slashParts(c) },
  swirl: { kind: "saw", src: "Evgeni's sketch: an S-shaped double lava swirl through the wheel", parts: c => swirlParts(c) },
  slashspin: { kind: "saw", spin: 2.4, src: "the slash, spinning about the hub (a rotate trigger, 2.4 s a turn)", parts: c => slashParts(c, true) },
  swirlspin: { kind: "saw", spin: 2, src: "the S swirl, spinning about the hub (a rotate trigger, 2 s a turn): a lava wheel", parts: c => swirlParts(c, true) },
  // NEW SPIKE SHAPES (Evgeni 2026-12-03, a second sketch: "maybe some more ideas of the general shape of the 'spike' itself"):
  // the spike's own triangle is faded out (an alpha trigger on its group, hideBodies(); its hitbox, 6 x 12 in the middle, is
  // untouched and every shape covers it) and a new silhouette drawn in its place: a snake winding up to a forked tongue, a vase
  // with a round head split into a fork, a stepped base with a stem and a swirl ball. Each is a dark body with a lit rim
  snake: { kind: "spike", hideBody: true, src: "Evgeni's sketch: an S-curved snake-like spike tapering to a point, a forked tongue", parts: c => snakeParts(c) },
  vase: { kind: "spike", hideBody: true, src: "Evgeni's sketch: a vase / bulb, wide base, narrow neck, a round head splitting into a forked tip", parts: c => vaseParts(c) },
  totem: { kind: "spike", hideBody: true, src: "Evgeni's sketch: a stepped base, a thin stem, a round swirl ball on top", parts: c => totemParts(c) },
  sawglow: { kind: "saw", src: "a round glow 50 behind the saw (29 levels) on a blending channel, a little past its teeth", parts: c => [{ id: 50, lx: 0, ly: 0, s: 1.12, ch: c.glow }] },
};
// the flank sets: [side, size] pairs, inner first. -1 = left, 1 = right
// NO FAKE SPIKES (Evgeni 2026-12-03: "there is still that fake spike lines which are confusing, better to find something
// doesnt resemble that much to a hazard, those non hazards should have weaker features than the hazards themelves"): the
// flank is rubble now -- round pebbles half sunk into the base, in the dark deep colour, no point, no glow. tools/hazdecoy.js
// flags any pointed or bright deco standing beside a hazard
const FLANKS = [[[1, 0.5]], [[-1, 0.4], [1, 0.56]], [[-1, 0.55], [-1, 0.32]], [[-1, 0.45], [1, 0.45], [1, 0.26]], [[1, 0.56], [1, 0.36], [1, 0.22]], [[-1, 0.36], [-1, 0.24], [1, 0.5]]];
function flankParts(h, c, size) {
  const pick = FLANKS[Math.abs(Math.round(h.x / 30) * 7 + Math.round(h.y / 30) * 3) % FLANKS.length], sides = h._flank == null ? "LR" : h._flank;
  // on the hazard's own layer, just under it: on B2 the edge light along the block top covered them
  const used = { "-1": 1, "1": 1 }, out = [], hz = +((h.props || {})[24] || 5);
  for (const [sd, k] of pick) {
    if (!sides.includes(sd < 0 ? "L" : "R")) continue;
    const r = k * 0.42, lx = sd * (used[sd] + r); used[sd] += 2 * r + 0.08;
    // a pebble: a circle 1764 (own 0.27) squashed, its centre on the base line so the block hides its lower half
    out.push(place(h, { id: 1764, lx, ly: -1 + r * 0.15, sx: r / 0.27, sy: r * 0.7 / 0.27, front: false, z: hz, zo: -1, out: true, ch: c.deep, dim: true }, size));
  }
  return out;
}
// THE 3D HAZARDS AS SOLID SHAPES (Evgeni 2026-12-03 on the old prism: "no sides not a closed shape just two 2d spikes": three
// see-through copies stacked up-right read as ghost spikes). Now the spike is extruded: every edge of its triangle whose outer
// side faces the depth gets a solid side face (the edge swept up-right by the depth, as two 693 right triangles per triangle),
// darker on the edge that faces right, the far ridge lit; the saw is a dark back disc joined to the front by a solid band. The
// faces go in WORLD coordinates (the depth is always up-right, tools/structdesign.js depth()), the front inner part by place().
function prismParts(c) { return [{ id: 1889, lx: 0, ly: -1 + 0.6, s: 0.6, front: true, ch: c.inner }]; }
function discParts(c) { return [{ id: 87, lx: 0, ly: 0, s: 0.6 / 1.25, own: 1.25, front: true, ch: c.inner }, { id: 1764, lx: 0, ly: 0, s: 0.22 / 0.27, own: 0.27, front: true, zo: 1, ch: c.line }]; }
// a hazard-frame point (units of the half size) -> world, the way place() turns it
function toWorld(h, lx, ly, size) {
  const half = 15 * size; lx *= half; ly *= half; if (h.flipX) lx = -lx; if (h.flipY) ly = -ly;
  const a = (h.rot || 0) * Math.PI / 180; return [h.x + lx * Math.cos(a) + ly * Math.sin(a), h.y - lx * Math.sin(a) + ly * Math.cos(a)];
}
// a world triangle -> 693 right triangles (svg2gd.triToRight works y down: flip in and out)
function triObjs(t, o) {
  const S = require("./svg2gd.js");
  return S.triToRight(t.map(p => [p[0], -p[1]]), null, 1, 0.6).map(r => K.obj(693, r.x, -r.y, { ch: o.ch, z: o.z, zo: o.zo, sx: r.w / 30, sy: r.h / 30, rot: ((r.rot % 360) + 360) % 360, flipX: !!r.fx, hsv: o.hsv }));
}
const SIDE_HSV = ["0a1a0.55a0a0", "0a1a0.8a0a0"];   // the face away from the light, the one towards it
// A PYRAMID, NOT A STRETCHED PRISM (Evgeni 2026-12-03: "i dont want a strentched two 2d phases. i want an actual 3d ( or close
// ), ... the sides are not marked so it looks like the background"): the spike is a square-based pyramid seen from the front
// and a little right / up (the way the structures' depth goes): its base corners run back up-right by the depth (x1.6, so the
// side reads), every face meets at the one apex. The side faces are shaded by how they face the light (top-left), drawn
// behind the front face; every edge that shows outside the front face gets a lit line in the hazard's own colour, so the
// solid has a marked silhouette against any background. World coordinates, so flips and turns come out right.
function barObj(A, B, w, o) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  return K.obj(211, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, { ch: o.ch, z: o.z, zo: o.zo, sx: +((L + w) / 30).toFixed(3), sy: +(w / 30).toFixed(3), rot: +((-Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI + 360) % 360).toFixed(2), hsv: o.hsv }); }
// is a point inside triangle t (with a margin m inward)
function inTri(P, t, m = 0) { const [a, b, c] = t, s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o = Math.sign(s(a, b, c)) || 1, d1 = s(a, b, P) * o, d2 = s(b, c, P) * o, d3 = s(c, a, P) * o;
  const L = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return d1 / L(a, b) >= m && d2 / L(b, c) >= m && d3 / L(c, a) >= m; }
const triSamples = t => { const out = []; for (let i = 0; i <= 6; i++) for (let j = 0; i + j <= 6; j++) { const k = 6 - i - j; out.push([(t[0][0] * i + t[1][0] * j + t[2][0] * k) / 6, (t[0][1] * i + t[1][1] * j + t[2][1] * k) / 6]); } return out; };
function prismFaces(h, c, size, d, lite) {
  const dd = d * 1.6 * Math.max(0.6, size), z = (h.props || {})[24] === "3" ? 3 : 1;
  const [A, B, T] = [[-1, -1], [1, -1], [0, 1]].map(q => toWorld(h, q[0], q[1], size)), A2 = [A[0] + dd, A[1] + dd], B2 = [B[0] + dd, B[1] + dd];
  const out = [], cx = (A[0] + B[0] + T[0]) / 3, cy = (A[1] + B[1] + T[1]) / 3;
  // faces back to front: the back face, then the two sides; a face's shade from its base edge's outward normal against the light
  const faces = [[A2, B2, T], [A, A2, T], [B, B2, T]];
  const front = [A, B, T], shows = (pts, cover) => pts.some(P => !cover.some(t => inTri(P, t, -0.5)));
  // h._held = the square its base stands on ([x0, y0, x1, y1]: a block drawn over the hazard's layer, or GD's ground): what
  // lies inside it never shows either (tools/structdeco.js sets it; a hanging spike's faces go up into its ceiling block)
  const Hd = lite && h._held, held = Hd ? [[[Hd[0], Hd[1]], [Hd[2], Hd[1]], [Hd[2], Hd[3]]], [[Hd[0], Hd[1]], [Hd[2], Hd[3]], [Hd[0], Hd[3]]]] : [];
  const keep = faces.map((f, i) => !lite || shows(triSamples(f), (i === 0 ? [front, faces[1], faces[2]] : [front]).concat(held)));
  faces.forEach((f, i) => { if (!keep[i]) return; const mx = (f[0][0] + f[1][0]) / 2 - cx, my = (f[0][1] + f[1][1]) / 2 - cy, n = Math.hypot(mx, my) || 1;
    const lit = (-mx + my) / n / Math.SQRT2;   // light from the top left
    const v = i === 0 ? 0.35 : Math.max(0.4, Math.min(0.85, 0.62 + 0.25 * lit));
    out.push(...triObjs(f, { ch: c.inner, z, zo: -4 + i, hsv: "0a1a" + v.toFixed(2) + "a0a0" })); });
  // every edge as a lit line in the hazard's own colour, behind the front face (which hides the part inside it)
  const w = 1.6 * Math.max(0.7, size);
  for (const [P, Q] of lite === 2 ? [] : [[T, A2], [T, B2], [A, A2], [B, B2], [A2, B2]]) {
    if (lite && ![0.15, 0.35, 0.5, 0.65, 0.85].some(f => { const X = [P[0] + (Q[0] - P[0]) * f, P[1] + (Q[1] - P[1]) * f]; return ![front].concat(held).some(t => inTri(X, t, -0.5)); })) continue;
    out.push(barObj(P, Q, w, { ch: c.line, z, zo: -1 })); }
  for (const o of out) { delete o.props[155]; o._part = { front: false, rel: 1, of: h, l: { face: true } }; }
  return out;
}
function discFaces(h, c, size, d) {
  const r = 15 * size * 0.92, L = Math.SQRT2 * d, out = [];
  // the band from the front disc to the back one, as wide as the disc, along the depth (up-right = GD rotation -45)
  out.push(K.obj(211, h.x + d / 2, h.y + d / 2, { ch: c.inner, z: 1, zo: -2, sx: L / 30, sy: (2 * r) / 30, rot: 315, hsv: SIDE_HSV[0] }));
  out.push(K.obj(87, h.x + d, h.y + d, { ch: c.inner, z: 1, zo: -3, s: (r * 2) / (30 * 1.25) / 1, hsv: "0a1a0.8a0a0" }));
  for (const o of out) { delete o.props[155]; o._part = { front: false, rel: 1, of: h, l: { face: true } }; }
  return out;
}
// nested copies sharing the base: their edges read as inner lines (chevrons) inside the spike, alternating light and dark
// LIT, NOT DARK (Evgeni 2026-12-03: "the spikes are still much weaker than the structures"): the bands alternate the bright
// inner colour and the blending core, never the dark deep colour, so a spike reads as bright as the lit blocks round it
function chevrons(c, ks) { return ks.map((k, i) => ({ id: 1889, lx: 0, ly: -1 + k, s: k, front: true, zo: i, ch: i % 2 ? c.core : c.inner, hsv: i % 2 ? null : "0a1a" + Math.min(1, 0.9 + 0.05 * i).toFixed(2) + "a0a0" })); }
// thin spikes leaning out of both edges at points t (0 = base corner, 1 = tip), behind the spike on its own layer
function thornParts(c, ts, sx, sy, lean) { const out = [];
  for (const sd of [-1, 1]) for (const t of ts) { const ex = sd * (1 - t), ey = -1 + 2 * t, nx = sd * 2 / Math.sqrt(5), ny = 1 / Math.sqrt(5);
    out.push({ id: 1889, lx: ex + nx * sy * 0.8, ly: ey + ny * sy * 0.8, sx, sy, rot: sd * lean, zHaz: true, zo: -1, out: true, ch: c.deep, dim: true }); }
  return out; }
// a line of bars 211 along points [[x, y], ...] in half-size units, w = thickness in half units
function lineParts(pts, w, ch, zo, hsv) { const out = [];
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0);
    out.push({ id: 211, lx: (x0 + x1) / 2, ly: (y0 + y1) / 2, sx: (L * 1.08) / 2, sy: w / 2, rot: -Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI, front: true, zo, ch, hsv }); }
  return out; }
// the hub a spinning saw's parts turn about (rotate trigger centre group, spin())
const hub = c => ({ id: 1764, lx: 0, ly: 0, s: 0.18 / 0.27, own: 0.27, front: true, zo: 6, ch: c.core, hub: true });
function slashParts(c, spin) { const out = [];
  for (const a of [45, -45]) { const r = a * Math.PI / 180, px = -Math.sin(r), py = Math.cos(r);
    for (const [o, ch, w] of [[-0.11, c.core, 0.09], [0.11, c.inner, 0.06]]) out.push(...lineParts([[-0.66 * Math.cos(r) + o * px, -0.66 * Math.sin(r) + o * py], [0.66 * Math.cos(r) + o * px, 0.66 * Math.sin(r) + o * py]], w, ch, 1)); }
  return spin ? out.concat([hub(c)]) : out; }
function swirlParts(c, spin) { const S = (o) => Array.from({ length: 9 }, (_, i) => { const t = -1 + i / 4; return [0.68 * t, 0.34 * Math.sin(Math.PI * t) + o * Math.cos(Math.PI * t * 0.5)]; });
  const out = lineParts(S(0.06), 0.11, c.core, 1).concat(lineParts(S(-0.13), 0.06, c.inner, 2, "0a1a0.8a0a0"));
  return spin ? out.concat([hub(c)]) : out; }
// SPINNING PARTS: the parts of each hazard whose design spins get a group, its hub a centre group, and one rotate trigger
// before it turns them for good (360 x turns). objects = the level's (groups in use); dressed = dress() output (with _part)
function spin(objects, dressed, o = {}) {
  const by = new Map(); for (const p of dressed) if (p._part && p._part.spin) { const h = p._part.of; if (!by.has(h)) by.set(h, []); by.get(h).push(p); }
  if (!by.size) return [];
  const used = new Set(); for (const q of objects.concat(dressed)) { const p = q.props || {}; for (const g of String(p[57] || "").split(".")) if (g) used.add(+g); for (const k of [51, 71]) if (p[k]) used.add(+p[k]); }
  const free = []; for (let g = o.from || 7400; g < 9990 && free.length < by.size * 2; g++) if (!used.has(g)) free.push(g);
  const out = []; let i = 0;
  for (const [h, parts] of by) { if (i + 1 >= free.length) break; const G = free[i++], C = free[i++], per = parts[0]._part.spin;
    for (const p of parts) { const gs = (p.props[57] ? p.props[57] + "." : "") + (p._part.l.hub ? C : G); p.props[57] = gs; }
    const turns = Math.ceil((o.secs || 600) / per), dir = (Math.round(h.x / 30) % 2) ? 1 : -1;
    out.push(K.rotate(Math.max(0, h.x - (o.lead || 900)), G, dir * 360 * turns, per * turns, { centre: C })); }
  return out; }

// a stroke of bars 211 along pts with a width per point (half units): rim in the line colour, body in the deep one over it
function strokeParts(c, pts, ws, zo = 0) { const out = [];
  // lit body (Evgeni 2026-12-03: the shapes read weaker than the blocks): a rim, a bright body, a hot seam down the middle
  for (const [ch, k, z] of [[c.line, 1, zo], [c.inner, 0.66, zo + 1], [c.core, 0.26, zo + 2]]) for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0), w = (ws[i - 1] + ws[i]) / 2 * k;
    out.push({ id: 211, lx: (x0 + x1) / 2, ly: (y0 + y1) / 2, sx: (L + w * 0.6) / 2, sy: w / 2, rot: -Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI, front: true, shape: true, zo: z, ch }); }
  return out; }
// a disc with a rim: r in half units
const discPart = (c, lx, ly, r, zo, chs) => (chs || [c.line, c.inner]).map((ch, i) => ({ id: 1764, lx, ly, s: (2 * r * (i ? 0.72 : 1)) / 2 / 0.27, own: 0.27, front: true, shape: true, zo: zo + i, ch }));
// a thin spike tip (fork prong) in the rim colour
const prong = (c, lx, ly, sy, rot, zo) => ({ id: 1889, lx, ly: ly + sy, sx: 0.2, sy, rot, front: true, shape: true, zo, ch: c.line });
function snakeParts(c) {
  const N = 14, pts = [], ws = [];
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push([0.5 * Math.sin(Math.PI * 2.2 * t) * (1 - 0.7 * t), -0.88 + 1.75 * t]); ws.push(0.86 * (1 - t) + 0.22); }
  const [tx, ty] = pts[N];
  return [{ id: 211, lx: 0, ly: -0.9, sx: 0.95, sy: 0.1, front: true, shape: true, zo: 0, ch: c.line }].concat(strokeParts(c, pts, ws, 1),
    [prong(c, tx - 0.06, ty, 0.14, -25, 4), prong(c, tx + 0.06, ty, 0.14, 25, 4), { id: 1764, lx: tx - 0.08, ly: ty - 0.12, s: 0.07 / 0.27, own: 0.27, front: true, shape: true, zo: 5, ch: c.core }]); }
function vaseParts(c) {
  // base: a low wide spike shape (shoulders), neck, round head, a fork on top
  return [{ id: 1889, lx: 0, ly: -1 + 0.42, sx: 1, sy: 0.42, front: true, shape: true, zo: 0, ch: c.line }, { id: 1889, lx: 0, ly: -1 + 0.3, sx: 0.72, sy: 0.3, front: true, shape: true, zo: 1, ch: c.deep }]
    .concat(strokeParts(c, [[0, -0.5], [0, 0.08]], [0.5, 0.42], 2), discPart(c, 0, 0.42, 0.5, 4),
      [prong(c, -0.16, 0.78, 0.26, -16, 6), prong(c, 0.16, 0.78, 0.26, 16, 6), { id: 1764, lx: 0, ly: 0.42, s: 0.12 / 0.27, own: 0.27, front: true, shape: true, zo: 7, ch: c.core }]); }
function totemParts(c) {
  // two steps, a stem, a ball with a swirl in it
  const bar = (ly, w, h, zo) => [[c.line, 1], [c.deep, 0.7]].map(([ch, k], i) => ({ id: 211, lx: 0, ly, sx: (w - (1 - k) * h) / 2, sy: h * k / 2, front: true, shape: true, zo: zo + i, ch }));
  const sw = Array.from({ length: 10 }, (_, i) => { const a = i * 0.9, r = 0.05 + 0.03 * i; return [r * Math.cos(a), 0.58 + r * Math.sin(a)]; });
  return bar(-0.86, 1.8, 0.28, 0).concat(bar(-0.6, 1.15, 0.26, 2), strokeParts(c, [[0, -0.48], [0, 0.2]], [0.38, 0.34], 4), discPart(c, 0, 0.56, 0.48, 6),
    lineParts(sw, 0.08, c.core, 8).map(l => Object.assign(l, { shape: true }))); }
// the spikes a shape design redraws: their own triangle faded out by one alpha trigger at the start (group on the hazard)
function hideBodies(objects, dressed, o = {}) {
  const hs = [...new Set(dressed.filter(p => p._part && p._part.hideBody).map(p => p._part.of))]; if (!hs.length) return [];
  const used = new Set(); for (const q of objects.concat(dressed)) { const p = q.props || {}; for (const g of String(p[57] || "").split(".")) if (g) used.add(+g); for (const k of [51, 71]) if (p[k]) used.add(+p[k]); }
  let G = o.from || 7390; while (used.has(G)) G++;
  for (const h of hs) { h.props = h.props || {}; h.props[57] = (h.props[57] ? h.props[57] + "." : "") + G; }
  return [K.alpha(0, G, 0, 0)]; }

const DESIGNS = D;

// "a+b" = both designs on the hazard (Evgeni 2026-11-30 on the tower: "some of the tower floors dont have deco ( some spikes
// ive seen )": the toxic / temple / void floors' spikes wore one or two small parts, a glow ball or one rim, and read bare)
// EVERY DRESSED HAZARD HAS A FRONT PART (2026-12-01, Evgeni on ThroughHell v5.17: "still many naked spikes"): GD draws a spike's
// body black (and a saw's body opaque), so a design whose pieces all sit behind it -- glow, halo -- shows only the plain rim.
// dress() adds the inner spike (the saw's lit wheel) in front whenever the chosen design(s) put nothing there.
// tools/spiketop.js checks built levels
// MORE VARIETY (Evgeni 2026-12-03: "we just need more veriaty"): a section names one design per kind; mix() turns it into a
// small set -- that design and two others of its kind, picked by the section's seed -- and pickFor() gives each hazard one of
// them by its place, the same one along a row of touching spikes (a 3-block cell), so a triple spike stays one design
const MIX = { spike: ["thorns", "flame", "spires", "vase", "totem", "snake", "grain"], saw: ["donut", "swirlspin", "slashspin", "swirl", "slash", "sawforge"] };
// how many objects a design puts on one hazard (a plain upright spike / saw), cached: structdeco's budget keeps costly ones out
const COST = {};
function cost(name, kind = "spike") { const k = kind + ":" + name; if (COST[k] == null) { const C = {}; ROLES.forEach((r, i) => { C[r] = 900 + i; });
  try { COST[k] = strip(dress({ id: kind === "saw" ? 1705 : 8, x: 100, y: 45, rot: 0, flipX: false, flipY: false, props: {} }, name, C)).length; } catch (e) { COST[k] = 99; } }
  return COST[k]; }
// mix(base, kind, seed, maxCost): the base and two others by the seed; maxCost leaves designs costlier than that out of the pool
function mix(base, kind, seed, maxCost) {
  if (Array.isArray(base)) return base; if (!base) return [];
  const pool = MIX[kind].filter(n => n !== base && (!maxCost || cost(n, kind) <= maxCost)), out = [base];
  let r = Math.abs(seed * 7919 + 13) % 997;
  while (out.length < 3 && pool.length) { r = (r * 31 + 17) % 997; out.push(pool.splice(r % pool.length, 1)[0]); }
  return out;
}
function pickFor(set, h) { if (!set.length) return null; const cell = Math.floor(h.x / 90) * 3 + Math.floor(h.y / 90) * 5; return set[Math.abs(cell) % set.length]; }
function dress(h, name, ch = CH) {
  const out = dress1(h, name, ch), k = kindOf(h.id);
  if (out.length && !out.some(o => o._part && o._part.front)) {
    const fb = k === "spike" ? D.inner : D.sawnest || null;
    if (fb) out.push(...fb.parts(ch).filter(l => l.front).map(l => place(h, l, sizeOf(h)))); }
  return out;
}
function dress1(h, name, ch) {
  if (typeof name === "string" && name.includes("+")) return name.split("+").flatMap(n => dress1(h, n, ch));
  const d = D[name], k = kindOf(h.id); if (!d || !k || d.kind !== k) return [];
  const objs = d.parts(ch).map(l => place(h, l, sizeOf(h)));
  if (d.spin) for (const q of objs) q._part.spin = d.spin;
  if (d.hideBody) for (const q of objs) q._part.hideBody = true;
  if (d.faces) { const f = d.faces(h, ch, sizeOf(h)); for (const o of f) delete o.props[155]; objs.unshift(...f); }
  return objs;
}
// every hazard of a level: designs = [names] (taken in turn, seeded) or "mix" (each kind's designs); returns the new objects
function dressAll(objects, o = {}) {
  const R = K.rng(o.seed || 1), out = [], ch = o.ch || CH;
  // Evgeni's votes weight the pick (tools/designs.js: 3 liked, 1 unvoted, 0.25 disliked; never a ban)
  let W = () => 1; try { const w = require("./designs.js").weight; W = (k, n) => { try { return w(k, n); } catch (e) { return 1; } }; } catch (e) {}
  if (typeof o.weight === "function") W = o.weight;
  const pick = k => { const names = Array.isArray(o.designs) ? o.designs.filter(n => D[n] && D[n].kind === k) : Object.keys(D).filter(n => D[n].kind === k);
    const ws = names.map(n => W(k, n)), tot = ws.reduce((a, b) => a + b, 0); let r = R() * tot;
    for (let i = 0; i < names.length; i++) { r -= ws[i]; if (r < 0) return names[i]; } return names[names.length - 1]; };
  for (const h of objects) { const k = kindOf(h.id); if (!k) continue; const n = pick(k); if (n) out.push(...dress(h, n, ch)); }
  return out;
}

// a saved level's hazard parts: decoration CENTRED on a hazard (within 0.6x its half size: the designs' parts sit at most 0.45x
// off) on a layer near it (B2 and up: the B3-B5 scenery is never a part) -- BoringAuto's tetris / pong cells at B3 and a
// stretched line under a plain spike had counted as its parts (2026-12-01). Each part gets _part {front, rel, of}
function partsOf(objs, GD) {
  const A = require("../lib/objects_art.js").ART || {}, layer = o => +((o.props || {})[24] || 0) || ((A[o.id] || [])[0]) || 5;
  const haz = objs.filter(o => kindOf(o.id)), out = [], grid = new Map(), key = (x, y) => Math.floor(x / 60) + "," + Math.floor(y / 60);
  // a stretched piece (scale x != scale y: a structure's line or panel) is never a design part -- the designs scale evenly
  const stretched = d => { const p = d.props || {}; return (+(p[128] || 1)) !== (+(p[129] || 1)); };
  for (const d of objs) { if (kindOf(d.id) || (GD.objInfo(d.id) || {}).kind !== "decoration" || layer(d) < 1 || stretched(d)) continue; const k = key(d.x, d.y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(d); }
  for (const h of haz) { const lim = 0.6 * 15 * sizeOf(h), hz = layer(h), hzo = +((h.props || {})[25] || 2);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of grid.get((Math.floor(h.x / 60) + i) + "," + (Math.floor(h.y / 60) + j)) || []) {
      if (Math.hypot(d.x - h.x, d.y - h.y) > lim) continue;
      const z = layer(d), zo = +((d.props || {})[25] || 0), front = z > hz || (z === hz && zo > hzo);
      out.push(Object.assign({}, d, { _part: { front, rel: +((d.props || {})[32] || 1) / ((h.props || {})[32] || 1) * (catSize(d.id) / (SPIKE[h.id] || SAW[h.id] || 1)), of: h } })); } }
  return out;
}
// the readability rules: returns [{x, y, why}] -- a front part bigger than 0.8x or off the hazard's centre, a front part on
// the hazard's own channel, a behind part over 1.4x, any part with a hitbox
// glows and gradients: see-through (they light the hazard, they do not cover it), so the size rule leaves them be in front
// a part's drawn width and height at scale 1 (lib/look.js FLAT; 1764's own size is in its `own`)
const PART_W = { 923: [29, 55], 503: [30, 20], 504: [20, 20], 1889: [30, 30], 21: [30, 14], 1764: [30, 30], 211: [30, 30] };
const SEE_THROUGH = new Set([211, 1753, 503, 504, 1011, 1012, 1292, 1293, 693, 694, 695, 696]);
function check(objects, o = {}) {
  const { GD } = require("./io.js"), bad = [];
  for (const p of objects) {
    const m = p._part; if (!m) continue; const h = m.of, hc = +((h.props || {})[21] || 0), pc = +((p.props || {})[21] || 0);
    const inf = GD.objInfo(p.id); if (inf.kind !== "decoration") bad.push({ x: p.x, y: p.y, why: `part ${p.id} is ${inf.kind}, not decoration` });
    const d = Math.hypot(p.x - h.x, p.y - h.y) / (15 * sizeOf(h));
    const shape = m.l && m.l.shape;   // a shape design's silhouette: it replaces the faded-out triangle on purpose
    if (!shape && m.front && m.rel > 0.8 && !SEE_THROUGH.has(p.id)) bad.push({ x: p.x, y: p.y, why: `front part ${p.id} at ${m.rel.toFixed(2)}x covers the hazard's edge` });
    if (!shape && m.front && d > 0.7 && !SEE_THROUGH.has(p.id)) bad.push({ x: p.x, y: p.y, why: `front part ${p.id} off the hazard's centre (${d.toFixed(2)})` });
    if (!shape && m.front && hc && pc === hc && m.rel > 0.5) bad.push({ x: p.x, y: p.y, why: `front part ${p.id} on the hazard's own channel ${hc}: no edge` });
    if (!m.front && m.rel > 1.4) bad.push({ x: p.x, y: p.y, why: `behind part ${p.id} at ${m.rel.toFixed(2)}x: the outline leaves the hitbox` });
    // CAPPED TO THE BLOCK (Evgeni 2026-11-27, hellgate: "the glow is too wide, it goes out of the block, should be capped
    // to the block for now"): a spike's parts stay inside its cell's width (its own frame, turned parts by their box)
    // (flank spikes stand on the next cells on purpose: l.out, Evgeni 2026-12-03 "more small small spikes on the side")
    if (kindOf(h.id) === "spike" && m.l && !m.l.out && o.cap !== false) { const W = PART_W[p.id] || [30, 30], a = Math.abs((m.l.rot || 0) * Math.PI / 180);
      const hw = (Math.cos(a) * W[0] + Math.sin(a) * W[1]) / 2 * m.rel, ext = Math.abs(m.l.lx) * 15 + hw;
      if (ext > 15.5) bad.push({ x: p.x, y: p.y, why: `part ${p.id} reaches ${ext.toFixed(1)} units from the spike's middle: past its block (15)` }); }
  }
  return bad;
}
const strip = objs => objs.map(o => { if (!o._part) return o; const c = Object.assign({}, o); delete c._part; return c; });

// ---------------------------------------------------------------- the gallery level
function gallery(o = {}) {
  const { GD } = require("./io.js"), AB = require("./autobeat.js");
  const g = AB.loadGrid(o.song || "Electrodynamix");
  const SPD = 251.16 / 240;   // 0.5x: units a tick (lib/physics.js SPEEDS)
  const names = Object.keys(D), spikes = names.filter(n => D[n].kind === "spike"), saws = names.filter(n => D[n].kind === "saw");
  const play = [], deco = [], X0 = 420, STEP = 210;
  // one stop per spike design: an ICE spike standing on a shelf, a FIRE spike hanging under it, a saw above (the saw designs
  // in turn, ice and fire alternating); the plain ones first, to compare. Shelves in the fire palette's deep colour.
  const blk = (x, y) => K.obj(1, x, y, { ch: FIRE.C.deep });
  const stops = ["plain"].concat(spikes);
  stops.forEach((n, i) => {
    const x = X0 + i * STEP, sawPal = i % 2 ? FIRE : ICE;
    for (const dx of [-30, 0, 30]) play.push(blk(x + dx, 105));
    const up = { id: 8, x, y: 135, rot: 0, flipX: false, flipY: false, props: { 21: String(ICE.C.line) } };
    const down = { id: 8, x, y: 75, rot: 0, flipX: false, flipY: true, props: { 21: String(FIRE.C.line) } };
    const sawName = i === 0 ? "plain" : saws[(i - 1) % saws.length];
    const saw = { id: 89, x, y: 225, rot: 0, flipX: false, flipY: false, props: { 21: String(sawPal.C.line) } };
    play.push(up, down, saw);
    if (n !== "plain") deco.push(...dress(up, n, ICE.C), ...dress(down, n, FIRE.C));
    if (sawName !== "plain") deco.push(...dress(saw, sawName, sawPal.C));
    deco.push(K.text(x, 300, (i ? i + " " : "") + n, 0.5, { ch: ICE.C.detail, z: 5 }));
    if (sawName !== "plain") deco.push(K.text(x, 280, "saw: " + sawName, 0.32, { ch: ICE.C.inner, z: 5 }));
  });
  deco.push(K.zoom(5, 0.7, 0));   // zoomed out: shelf, hanging spike, saw and label all on screen
  let header = GD.DEFAULT_HEADER.replace(/(^|,)kA4,[^,;]*/, "$1kA4,1"); if (!/(^|,)kA4,/.test(header)) header += ",kA4,1";
  header = K.channels(header, Object.assign({}, ICE.defs, FIRE.defs, { 1000: { rgb: [12, 16, 30] }, 1001: { rgb: [20, 26, 44] }, 1009: { rgb: [30, 38, 60] } }));
  const objStr = q => { let s = `1,${q.id},2,${(+q.x).toFixed(2)},3,${(+q.y).toFixed(2)}`; if (q.flipX) s += ",4,1"; if (q.flipY) s += ",5,1"; if (q.rot) s += ",6," + q.rot;
    for (const [k, v] of Object.entries(q.props || {})) if (!["1", "2", "3", "4", "5", "6"].includes(k)) s += `,${k},${v}`; return s; };
  const lstr = objs => header + ";" + objs.map(objStr).join(";") + ";";
  const run = objs => { const lv = GD.parseLevel(lstr(objs)); const r = GD.run(GD.makeWorld(lv.objects, lv.header), []); return r; };
  const endX = X0 + stops.length * STEP + 150;
  const far = { id: 1764, x: endX + 900, y: 1500, props: {} };
  const base = run(play.concat(far)), withD = run(play.concat(strip(deco), far));
  const same = base.path.length === withD.path.length && base.path.every((s, i) => Math.abs(s.x - withD.path[i].x) < 1e-6 && Math.abs(s.y - withD.path[i].y) < 1e-6);
  // the beat ending + the signature (every level gets them)
  const be = require("./beatend.js").beatEnd(lstr(play), { period: g.period, t0: g.t0, fromX: endX });
  const all = play.concat(be.objects), fin = run(all.concat(strip(deco)).concat([{ id: 1764, x: be.endX, y: 1500, props: {} }]));
  const sg = require("./signature.js"), p = fin.path;
  const xAt = t => { const i = Math.round(t * 240); return i < p.length ? p[i].x : p[p.length - 1].x + (i - p.length + 1) * SPD; };
  const tOfX = x => { let i = p.findIndex(s => s.x >= x); if (i < 0) i = p.length - 1; return i / 240; };
  header = sg.header(header, { col: be.signCol, floorY: be.floorY || 0 });
  const sign = sg.signature({ col: be.signCol, floorY: be.floorY || 0, period: g.period, beats: be.beats, xOfT: xAt, tOfX });
  const lvl = GD.parseLevel(lstr(all.concat(strip(deco))));
  lvl.objects = sg.clipEnd(lvl.objects.concat(sign), be.signCol);
  const bad = check(deco);
  return { g, level: lvl, layoutStr: lstr(all), measures: { secs: +(p.length / 240).toFixed(1), designs: names.length, parts: deco.length,
    decoChangesRun: !same, clears: !fin.dead && !withD.dead, why: fin.why || withD.why || "", readability: bad.length }, bad };
}

function main() {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  if (a[0] === "list" || !a[0]) {
    for (const [n, d] of Object.entries(D)) console.log(`${n.padEnd(9)} ${d.kind.padEnd(5)} ${d.parts(CH).map(p => p.id + "@" + p.s + (p.front ? " front" : "")).join(", ").padEnd(42)} ${d.src}`);
    return;
  }
  if (a[0] === "check") {
    const { GD, readGdlvl } = require("./io.js"), r = readGdlvl(a[1]);
    // a saved level has no _part marks: rebuild them by matching decoration centred on each hazard (partsOf)
    const objs = r.level.objects, haz = objs.filter(o => kindOf(o.id)), out = partsOf(objs, GD);
    const bad = check(out); console.log(`${haz.length} hazards, ${out.length} parts on them, ${bad.length} readability notes`);
    // PLAIN: a hazard dressed with fewer than 3 parts reads bare next to the dressed ones (the tower's floors 1, 2, 4 on v7)
    const per = new Map(haz.map(h => [h, 0])); for (const q of out) per.set(q._part.of, per.get(q._part.of) + 1);
    const plain = haz.filter(h => per.get(h) < 3), bins = {}; for (const h of plain) { const b = Math.floor(h.x / 1200) * 40; bins[b] = (bins[b] || 0) + 1; }
    // NO FRONT: dressed, but nothing drawn over the hazard's body -- GD shows a black spike with a plain rim (ThroughHell v5.17)
    const fr = new Map(haz.map(h => [h, 0])); for (const q of out) if (q._part.front) fr.set(q._part.of, fr.get(q._part.of) + 1);
    const naked = haz.filter(h => per.get(h) > 0 && !fr.get(h));
    console.log(`no front part (a black body in GD): ${naked.length} of ${haz.length}${naked.length ? " -- blocks " + [...new Set(naked.map(h => Math.round(h.x / 30)))].slice(0, 15).join(", ") : ""}`);
    console.log(`plain (under 3 parts): ${plain.length} of ${haz.length}${plain.length ? " -- by 40-block stretch from block " + Object.entries(bins).map(([b, n]) => b + ": " + n).join(", ") : ""}`); for (const b of bad.slice(0, 30)) console.log(`  x ${Math.round(b.x)} y ${Math.round(b.y)}: ${b.why}`);
    return;
  }
  if (a[0] === "gallery") {
    const { GD, writeGdlvl } = require("./io.js"), t0 = Date.now();
    const b = gallery({ song: opt("--song") });
    const out = path.resolve(opt("--out", path.join(ROOT, "levels", "gdlm_spike_designs.gdlvl"))), name = opt("--name", "GDLM spike designs");
    const sg = require("./signature.js");
    const rec = GD.newRecord(name, sg.describe("spike gallery: one design per stop, standing, hanging and as a saw (auto, no click; HAZARDS.md)"));
    if (b.g.k45) GD.setField(rec, "k45", "i", b.g.k45); else GD.setField(rec, "k8", "i", String(b.g.k8));
    fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, b.level);
    try { const st = require("./stages.js"), base = path.basename(out, ".gdlvl"), session = opt("--session", "hazards");
      st.put({ session, base, name, stage: "layout", levelStr: b.layoutStr, note: "shelves with plain spikes and saws" });
      st.put({ session, base, name, stage: "final", levelStr: GD.serializeLevel ? GD.serializeLevel(b.level) : undefined, note: b.measures.designs + " designs" }); } catch (e) { console.log("  stages: " + e.message); }
    for (const x of b.bad) console.log(`  readability: x ${Math.round(x.x)}: ${x.why}`);
    console.log(JSON.stringify(b.measures));
    console.log(`${b.measures.clears ? "CLEARS with no press" : "DIES: " + b.measures.why}${b.measures.decoChangesRun ? "  !! the designs change the run" : ""} -> ${path.relative(ROOT, out)} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
}
// a decoration's drawn size in blocks (catalogue.tsv), for check() on saved levels
let CAT = null;
function catSize(id) {
  if (!CAT) { CAT = {}; try { for (const l of fs.readFileSync(path.join(ROOT, "knowledge", "objects", "catalogue.tsv"), "utf8").split("\n").slice(1)) { const c = l.split("\t"); if (c[0]) CAT[c[0]] = Math.max(+c[5] || 1, +c[6] || 1); } } catch (e) {} }
  return CAT[id] || 1;
}
if (require.main === module) main();
module.exports = { cost, MIX, mix, pickFor, sizeOf, spin, hideBodies, partsOf, DESIGNS, CH, ROLES, palette, ICE, FIRE, dress, dressAll, check, strip, kindOf, gallery };
