// node tools/hellsky.js <level.gdlvl> [--out x.gdlvl]   (or require: draw(spans, {ch0, end}) -> {objects, defs})
//   THE HELL LADDER AS A LEVEL'S BACKGROUND. Evgeni (2026-11-29, on the full Hellgate): "we need to make the background a
//   bit more darkish and lava-ish. Today it's the basic or something very not that exciting. It has to feel dark and fiery
//   as a background." The backdrop lab's round 3 (tools/backdroplab.js HELL, DECOART.md "Round 3: the hell ladder", his
//   verdict "all look ok ... depending on the vibe (very dark, very lively hell)") drawn over a whole level:
//     one depth background (a horizon glow rising from the ground, three dark ranges far -> near, low fog, a moon per
//     section) on ONE set of 10 channels; each section sets its rung's colours with a 1 s colour fade at its start
//     (calm smoulder 0 .. inferno, fast 4), so the heat rises and falls with the song and never jumps;
//     per section its rung's extras: lava glow on the ground (2+), flame tongues behind the far range (3+), embers that
//     drift (1+, faster higher up: bob triggers), ember streaks (4). Nothing flashes.
//   Channels 1150-1159 (were 860-869, which tools/themeprops.js also uses: until the first colour fade the ranges took the
//   props' colours, peach mountains on Hellgate's first section; tests/hellsky.js checks the two never overlap).
//   The background colour 1000 is the rung's sky top (near black red), the ground 1001 its near range.
//   o.continuous: ONE background over all the spans (one horizon, fog and three ranges running through, at most one moon:
//   o.moon false = none), only the colours change per section -- Evgeni on the deco chunk (2026-11-30): "if its mountains it
//   has to be coherent" (a new range and moon per section read as five different places)
//   spans: [{x0, x1, rung}] in world units. Used by tools/structdeco.js for a theme with `ladder: "hell"` (hellgate),
//   the rung per section from typebuild (section kind: break 0, entry 1, groove 2, build / drop 3, the main drop 4).
"use strict";
const K = require("./scenekit.js");
const { HELL } = require("./backdroplab.js");
const RUNGS = Object.values(HELL).sort((a, b) => a.lvl - b.lvl);
const KEYS = ["hor", "far", "mid", "near", "light", "fog", "lit", "moon", "line", "pulse"];   // pulse: o.pulse, a blending copy of the ranges a scene pulses on the beat
const grad = (x0, y0, x1, y1, ch, z, zo) => K.obj(1293, (x0 + x1) / 2, (y0 + y1) / 2, { ch, z, zo, sx: (x1 - x0) / 15, sy: (y1 - y0) / 30 });
const sq = (x0, y0, x1, y1, ch, z, zo) => K.obj(211, (x0 + x1) / 2, (y0 + y1) / 2, { ch, z, zo, sx: (x1 - x0) / 30, sy: (y1 - y0) / 30 });
// a jagged range: squares with a slope on each side, filled down to the ground (backdroplab range(), wider pieces)
function range(x0, x1, yb, amp, ch, z, zo, R, step) {
  const out = []; let x = x0;
  while (x < x1) { const w = step * (0.6 + R()), h = yb + amp * R();
    out.push(sq(x, 0, x + w, h, ch, z, zo));
    out.push(K.obj(693, x + w + h * 0.25 - 0.5, h / 2, { ch, z, zo, sx: h / 2 / 30, sy: h / 30, flipX: true }));
    out.push(K.obj(693, x - h * 0.25 + 0.5, h / 2, { ch, z, zo, sx: h / 2 / 30, sy: h / 30 }));
    x += w + h * 0.3; }
  return out;
}
// smooth ridges (continuous; Evgeni 2026-11-30 on round 3: "there are sometimes orthogonal cuts on the background ... if it
// was smooth it would be nice"): peaks of two slopes each, overlapping, no flat square tops and no vertical sides
function peaks(x0, x1, yb, amp, ch, z, zo, R, step, tail = 0) {
  const out = []; let x = x0;
  while (x < x1) { const h = yb + amp * R(), hw = h * (0.9 + 0.5 * R());
    out.push(K.obj(693, x - hw / 2, h / 2, { ch, z, zo, sx: hw / 30, sy: h / 30 }));
    out.push(K.obj(693, x + hw / 2, h / 2, { ch, z, zo, sx: hw / 30, sy: h / 30, flipX: true }));
    x += Math.max(step * 0.4, hw * (0.75 + 0.35 * R())); }
  // the tail (round 6, "in some places the background is just squares ... what happens in the end"): one long low ridge whose
  // right slope ends half a tail past x1 - 300 while its centre stays 300 inside x1 (the peaks before it reach x1 + ~50), so the range runs on under the level's run-out and end
  // screen without lengthening the level (GD ends it 90 after its last object's centre)
  if (tail) { const h = yb + amp * 0.5, c = x1 - 300; out.push(K.obj(693, c - tail, h / 2, { ch, z, zo, sx: tail / 30, sy: h / 30 }), K.obj(693, c, h / 2, { ch, z, zo, sx: tail / 30, sy: h / 30, flipX: true })); }
  return out;
}
// a rung's colours turned to a level palette's hue (tools/palettecheck.js levelPalette, the orchestrator's colour; the deco
// thread 2026-11-29): HELL is drawn around hue HUE0, each colour keeps its saturation and value
const HUE0 = 8;
function toHsv([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; }
function fromHsv([h, s, v]) { const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c, k = Math.floor(h / 60) % 6;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k]; return [r, g, b].map(t => Math.round((t + m) * 255)); }
function rungColours(L, hue) { const C = RUNGS[L]; if (hue == null) return C;
  const out = {}; for (const [k, v] of Object.entries(C)) out[k] = Array.isArray(v) ? (() => { const h = toHsv(v); return fromHsv([(h[0] + hue - HUE0 + 360) % 360, h[1], h[2]]); })() : v; return out; }
function draw(spans, o = {}) {
  const ch0 = o.ch0 || 1150, CH = {}; KEYS.forEach((k, i) => CH[k] = ch0 + i);
  const g0 = o.group || 7900, R = K.rng(o.seed || 44), out = [];
  // continuous (the deco chunk round 2): the sky top lifted halfway to the far range and the ground to the mid range, so a
  // camera high up (ball / ufo stretches) or the floor band never reads as a black hole ("in the middle there is a black bulb")
  const mix = (a, b, k) => a.map((v, j) => Math.round(v + (b[j] - v) * k));
  const skyOf = C => o.continuous ? mix(C.top, C.far, 0.5) : C.top, gndOf = C => o.continuous ? mix(C.near, C.mid, 0.8) : C.near;
  const r0 = rungColours(Math.max(0, Math.min(4, spans[0].rung | 0)), spans[0].hue);
  const defs = {}; for (const k of KEYS) defs[CH[k]] = Object.assign({ rgb: r0[k] }, k === "light" ? { blend: true, opacity: 0.5 } : k === "fog" ? { blend: true, opacity: 0.35 } : k === "pulse" ? { rgb: o.pulse && o.pulse.rgb || r0.lit, blend: true, opacity: 0.05 } : {});
  defs[1000] = { rgb: skyOf(r0) }; defs[1001] = { rgb: gndOf(r0) }; defs[1009] = { rgb: r0.near }; defs[1013] = { rgb: r0.mid }; defs[1014] = { rgb: r0.near };
  spans.forEach((s, i) => {
    const L = Math.max(0, Math.min(4, s.rung | 0)), C = rungColours(L, s.hue), x0 = s.x0, x1 = s.x1, xt = Math.max(0, x0 - 30);
    // the rung's colours, faded in over 1 s
    if (i) { for (const k of KEYS) if (C[k]) out.push(K.colour(xt, CH[k], C[k], 1)); out.push(K.colour(xt, 1000, skyOf(C), 1), K.colour(xt, 1001, gndOf(C), 1), K.colour(xt, 1009, C.near, 1), K.colour(xt, 1013, C.mid, 1), K.colour(xt, 1014, C.near, 1)); }
    // the depth background (seams hidden: each piece runs a little past its span); continuous: drawn once, over all spans
    const bx0 = o.continuous ? spans[0].x0 - 300 : x0, bx1 = o.continuous ? spans[spans.length - 1].x1 + 300 : x1;   // a screen past the last gameplay (the run carries on to the end wall); not more: GD's end follows its last object
    if (!o.continuous || i === 0) {
      // continuous: one tall soft horizon over the whole view (a 330-high strip ended mid-screen when the camera rose: "a cut
      // in the middle"), the fog spread wider and softer
      const hh = o.continuous ? 560 : 330, fy0 = o.continuous ? 20 : 60, fy1 = o.continuous ? 260 : 150;
      const xe = o.continuous ? bx1 - 750 : bx1 + 30;   // continuous: the strips stop where their tail piece starts (see-through 1293 overlaps draw bright seams)
      out.push(...K.splitLong([grad(bx0, o.continuous ? -60 : 0, xe, hh, CH.hor, "B5", -19), grad(bx0, fy0, xe, fy1, CH.fog, "B4", -9)]));
      const TL = o.continuous ? 1600 : 0, RG = o.continuous ? peaks : range, far = RG(bx0, bx1, 120, 90, CH.far, "B5", -10, R, 140, TL), mid = RG(bx0, bx1, 70, 60, CH.mid, "B4", -8, R, 110, TL);
      out.push(...far, ...mid, ...RG(bx0, bx1, 25, 40, CH.near, "B3", -6, R, 80, TL));
      // o.pulse: the far and mid ranges again on one blending channel just in front of each, so a scene can make the
      // mountains glow on the beat (colour triggers on channels.pulse) without touching the section colours
      if (o.pulse) for (const [set, zo] of [[far, -9], [mid, -7]]) for (const q of set) { const c = Object.assign({}, q, { props: Object.assign({}, q.props) }); c.props[21] = String(CH.pulse); c.props[25] = String(zo); out.push(c); }
      // past the end: one wide piece of the horizon whose centre stays inside the level (it covers the run to the end wall)
      if (o.continuous) out.push(grad(bx1 - 750, -60, bx1 + 600, hh, CH.hor, "B5", -19), grad(bx1 - 750, fy0, bx1 + 600, fy1, CH.fog, "B4", -9));   // tails: wide pieces centred inside the level
      if (o.moon !== false) { const mx = bx0 + (bx1 - bx0) * (o.continuous ? 0.15 : 0.3 + 0.4 * R()), my = 330 + 80 * R();
        out.push(K.obj(1764, mx, my, { ch: CH.light, z: "B5", zo: -15, s: 18 }), K.obj(1764, mx, my, { ch: CH.moon, z: "B5", zo: -14, s: 6 })); } }
    // the rung's extras (backdroplab hellExtras)
    if (L >= 3 && !o.continuous) for (let x = x0 + 20; x < x1; x += 70 + R() * 90) out.push(grad(x, 60, x + 30 + R() * 40, 160 + R() * 60 * (L - 2), CH.line, "B5", -11));
    // the lava glow on the ground; continuous: one strip over all the spans (a strip per section ended in a vertical edge)
    if (L >= 2 && (!o.continuous || i === 0)) out.push(...K.splitLong([grad(bx0, 0, o.continuous ? bx1 - 750 : bx1 + 30, 40 + 25 * L, CH.light, "B3", -5)]));
    if (L >= 2 && o.continuous && i === 0) out.push(grad(bx1 - 750, 0, bx1 + 600, 40 + 25 * L, CH.light, "B3", -5));
    const dens = [0, 1, 2.2, 3.5, 5.5][L], g = g0 + i;
    if (dens) out.push(...K.motes(x0, x1, { ch: CH.lit, z: "B3", y0: 30, y1: 430, density: dens, seed: 40 + i, sMin: 0.12, sMax: 0.35, group: g }));
    if (L >= 4) for (let x = x0 + 40; x < x1; x += 60 + R() * 70) out.push(K.obj(1753, x, 80 + R() * 300, { ch: CH.lit, z: "B3", zo: 1, sx: 0.4 + R() * 0.5, rot: -70, groups: [g] }));
    if (dens) { const secs = [0, 3, 2.2, 1.6, 1.1][L]; out.push(...K.bob(x0 - 300, x1, g, 12 + 4 * L, secs * 311, secs)); }
  });
  return { objects: out, defs, channels: CH };
}
// the rung of a section from its kind (typebuild) -- the song's energy inside the theme, never out of it
const rungOf = (kind, drop, silence) => silence ? 0 : kind === "drop" ? (drop === "main" ? 4 : 3) : ({ break: 0, entry: 1, groove: 2, build: 3 }[kind] ?? 2);
module.exports = { draw, rungOf, rungColours, RUNGS };

if (require.main === module) {
  const path = require("path"), { readGdlvl, writeGdlvl } = require("./io.js");
  const a = process.argv.slice(2), f = path.resolve(a[0]), R0 = readGdlvl(f), end = Math.max(...R0.level.objects.map(q => q.x)) + 300;
  const r = draw([{ x0: 0, x1: end, rung: 2 }]);
  const header = K.channels(R0.level.header, r.defs), i = a.indexOf("--out"), out = i >= 0 ? path.resolve(a[i + 1]) : f.replace(/\.gdlvl$/, "_hell.gdlvl");
  writeGdlvl(out, R0.rec, { header, objects: R0.level.objects.concat(r.objects) });
  console.log(`${r.objects.length} background objects -> ${out}`);
}
