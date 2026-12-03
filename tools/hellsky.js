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
// BACKGROUND SCENES (o.scene, continuous only; Evgeni 2026-11-30: five looks that are "completely different ... not just
// color, not just texture" all had the same mountains): the same depth layers (far B5, mid B4, near B3) and the same rung
// colours, drawn as another place. Each returns {far, mid, rest} (far + mid get the beat pulse copy). "mountains" = the default.
const tri = (x, yc, w, h, ch, z, zo, fx, fy) => K.obj(693, x, yc, { ch, z, zo, sx: w / 30, sy: h / 30, flipX: fx, flipY: fy });
const spire = (x, y0, w, h, ch, z, zo, down) => [tri(x - w / 2, y0 + (down ? -h / 2 : h / 2), w, h, ch, z, zo, false, !!down), tri(x + w / 2, y0 + (down ? -h / 2 : h / 2), w, h, ch, z, zo, true, !!down)];
const SCENES = {
  // a cave: a ceiling of stalactites high over the play, stalagmites on the floor, lava light pooling on the ground
  cave(x0, x1, CH, R) { const far = [], mid = [], rest = []; const C1 = 330, C2 = 370;   // the view at the floor is ~320 high: the ceiling shows
    for (let x = x0; x < x1; x += 260) { far.push(sq(x, C1, x + 260, C1 + 700, CH.far, "B5", -10)); mid.push(sq(x, C2, x + 260, C2 + 700, CH.mid, "B4", -8)); }
    for (let x = x0; x < x1; x += 50 + R() * 70) far.push(...spire(x, C1, 18 + R() * 30, 50 + R() * 130, CH.far, "B5", -10, true));
    for (let x = x0 + 30; x < x1; x += 80 + R() * 110) mid.push(...spire(x, C2, 16 + R() * 26, 50 + R() * 110, CH.mid, "B4", -8, true));
    for (let x = x0; x < x1; x += 110 + R() * 160) rest.push(...spire(x, 0, 40 + R() * 40, 18 + R() * 30, CH.far, "B5", -9));   // low wide stalagmites, far: never a spike shape by the play
    return { far, mid, rest }; },
  // ruins: rows of broken pillars and arches in front of low hills, rubble on the ground
  ruins(x0, x1, CH, R) { const far = peaks(x0, x1, 40, 40, CH.far, "B5", -10, R, 160), mid = [], rest = [];
    for (let x = x0 + 40; x < x1; x += 150 + R() * 170) { const w = 26 + R() * 18, h = 120 + R() * 230, broken = R() < 0.35;
      mid.push(sq(x - w / 2, 0, x + w / 2, broken ? h * 0.6 : h, CH.mid, "B4", -8));
      if (broken) mid.push(K.obj(211, x + w, h * 0.6 + 12, { ch: CH.mid, z: "B4", zo: -8, sx: w / 30, sy: 0.8, rot: 25 }));
      else { mid.push(sq(x - w / 2 - 8, h, x + w / 2 + 8, h + 14, CH.mid, "B4", -8));
        if (R() < 0.45) { const x2 = x + 120 + R() * 40; mid.push(sq(x2 - w / 2, 0, x2 + w / 2, h, CH.mid, "B4", -8), sq(x - w / 2 - 8, h + 10, x2 + w / 2 + 8, h + 34, CH.mid, "B4", -8)); x = x2; } } }
    rest.push(...peaks(x0, x1, 8, 22, CH.near, "B3", -6, R, 70));
    return { far, mid, rest }; },
  // a lava sea: a bright molten surface to the horizon, lava ripples, black rock spires and far islands standing in it
  lavasea(x0, x1, CH, R) { const far = [], mid = [], rest = [];
    for (let x = x0; x < x1; x += 260 + R() * 420) far.push(...spire(x, 30, 50 + R() * 90, 25 + R() * 50, CH.far, "B5", -10));
    rest.push(...K.splitLong([grad(x0, -40, x1, 120, CH.light, "B4", -7), grad(x0, -40, x1, 60, CH.light, "B4", -7)]));
    for (let x = x0; x < x1; x += 40 + R() * 80) rest.push(K.obj(211, x, 10 + R() * 75, { ch: CH.lit, z: "B4", zo: -6, sx: (40 + R() * 110) / 30, sy: 0.1 }));   // ripples
    for (let x = x0 + 60; x < x1; x += 200 + R() * 260) { const w = 30 + R() * 30, h = 50 + R() * 90; mid.push(...spire(x, 0, w, h, CH.mid, "B4", -8)); }   // wide rocks, not spike shapes
    for (let x = x0; x < x1; x += 160 + R() * 220) rest.push(...spire(x, 0, 30 + R() * 30, 20 + R() * 40, CH.near, "B3", -6));
    return { far, mid, rest }; },
  // a city of towers: tall dark blocks with antennas far back, lower ones in front with lit windows
  city(x0, x1, CH, R) { const far = [], mid = [], rest = [];
    for (let x = x0; x < x1;) { const w = 50 + R() * 70, h = 150 + R() * 260; far.push(sq(x, 0, x + w, h, CH.far, "B5", -10));
      if (R() < 0.4) far.push(sq(x + w / 2 - 2, h, x + w / 2 + 2, h + 40 + R() * 50, CH.far, "B5", -10)); x += w + R() * 30; }
    for (let x = x0 + 20; x < x1;) { const w = 40 + R() * 60, h = 70 + R() * 170; mid.push(sq(x, 0, x + w, h, CH.mid, "B4", -8));
      for (let wy = 20; wy < h - 15; wy += 22) for (let wx = x + 8; wx < x + w - 10; wx += 16) if (R() < 0.28) rest.push(K.obj(211, wx + 4, wy, { ch: CH.lit, z: "B4", zo: -7, sx: 0.2, sy: 0.27 }));
      x += w + 20 + R() * 60; }
    rest.push(...peaks(x0, x1, 6, 16, CH.near, "B3", -6, R, 60));
    return { far, mid, rest }; },
  // a rift: a starry sky torn by glowing cracks, rocks floating in front, a low ridge below
  rift(x0, x1, CH, R) { const far = peaks(x0, x1, 30, 35, CH.far, "B5", -10, R, 150), mid = [], rest = [];
    for (let x = x0; x < x1; x += 14 + R() * 30) rest.push(K.obj(1764, x, 90 + R() * 360, { ch: CH.lit, z: "B5", zo: -12, s: 0.08 + R() * 0.14 }));
    for (let x = x0 + 300; x < x1; x += 900 + R() * 700) { let y = 400, cx = x;
      while (y > 130) { const len = 40 + R() * 40, ang = (R() - 0.5) * 50; rest.push(K.obj(1293, cx, y - len / 2, { ch: CH.light, z: "B5", zo: -11, sx: 0.9, sy: len / 30, rot: ang }));
        cx += Math.sin(ang * Math.PI / 180) * len; y -= len * 0.9; } }
    // floating rocks: on the far colour, small, a lit rim on top (Evgeni 2026-11-30: a big one on the mid colour "feels like a
    // black bulb in the middle"; the one that blended was the far-coloured kind)
    for (let x = x0 + 80; x < x1; x += 220 + R() * 260) { const w = 18 + R() * 26, y = 200 + R() * 220, h = 22 + R() * 34, t = 8 + R() * 8;
      far.push(sq(x - w, y, x + w, y + t, CH.far, "B5", -9), ...spire(x, y, w, h, CH.far, "B5", -9, true));
      rest.push(K.obj(211, x, y + t, { ch: CH.lit, z: "B5", zo: -8, sx: (2 * w) / 30, sy: 0.08 })); }
    return { far, mid, rest }; },
  // BRIGHTER, DELIBERATE BACKGROUNDS (Evgeni 2026-12-03, with reference images: "the background is still bit too empty ...
  // our deco and background are very dim compared some levels"; symmetric shapes, slices, patterns not put at random, a big
  // glowing focal body, a framed centrepiece, crystal clusters, lightning, demonic clouds). Every piece is placed on a fixed
  // period and mirrored about its own centre, so the eye reads a pattern; the light parts are on the blending light / lit
  // channels, so they glow over the dark ranges.
  // a sanctum: every ~1150 units a framed centrepiece -- a glowing body inside a hexagon frame with rays -- flanked by two
  // mirrored pillars with crystal caps; a row of diamonds high up between them, lit and dark in turn
  sanctum(x0, x1, CH, R) { const far = peaks(x0, x1, 30, 30, CH.far, "B5", -10, R, 170), mid = [], rest = []; const P = 900;
    for (let c = x0 + 600; c < x1 - 200; c += P) { const y = 240, r = 135;
      rest.push(...hexFrame(c, y, r, CH.light, "B5", -13, 0.34), ...hexFrame(c, y, r * 0.72, CH.mid, "B5", -12, 0.2), ...hexFrame(c, y, r * 1.18, CH.light, "B5", -13, 0.1));
      rest.push(K.obj(1764, c, y, { ch: CH.light, z: "B5", zo: -16, s: 13 }), K.obj(1764, c, y, { ch: CH.light, z: "B5", zo: -15, s: 7 }), K.obj(1764, c, y, { ch: CH.lit, z: "B5", zo: -11, s: 2.6 }), K.obj(1764, c, y, { ch: CH.light, z: "B5", zo: -10, s: 1.4 }));
      for (let k = 0; k < 12; k++) { const a = k * 30 * Math.PI / 180, len = k % 2 ? 90 : 170, d = r * 1.25 + len / 2;
        rest.push(K.obj(211, c + Math.cos(a) * d, y + Math.sin(a) * d, { ch: CH.light, z: "B5", zo: -14, sx: len / 30, sy: k % 2 ? 0.1 : 0.18, rot: -k * 30 })); }
      for (const sd of [-1, 1]) { const px = c + sd * 300, ph = 230;
        mid.push(sq(px - 16, 0, px + 16, ph, CH.mid, "B4", -8), sq(px - 24, ph, px + 24, ph + 12, CH.mid, "B4", -8));
        rest.push(...crystal(px, ph + 12, 60, CH, "B4", -7));
        rest.push(K.obj(211, px, ph / 2, { ch: CH.lit, z: "B4", zo: -7, sx: 0.08, sy: (ph - 30) / 30 })); }   // a lit seam down each pillar
      for (let k = -3; k <= 3; k++) if (k) { const dx = c + k * 110, s = 0.8 - Math.abs(k) * 0.1;
        rest.push(K.obj(211, dx, 400, { ch: Math.abs(k) % 2 ? CH.light : CH.far, z: "B5", zo: -12, s, rot: 45 })); } }
    return { far, mid, rest }; },
  // a storm: rows of demonic clouds over the play (dark masses with lit rims, each mirrored about its middle) and lightning
  // hanging from them down to the ridges, on a fixed period
  storm(x0, x1, CH, R) { const far = peaks(x0, x1, 40, 50, CH.far, "B5", -10, R, 140), mid = [], rest = [];
    for (let c = x0 + 150; c < x1; c += 440) { const y = 340 + R() * 20, w = 440, n = 3;   // mounds edge to edge: one cloud bank
      for (let k = -n; k <= n; k++) { const dx = k * w / (2 * n), s = 11 * (1 - Math.abs(k) / (n + 1.5)) + 3, yy = y + 20 - Math.abs(k) * 22;
        mid.push(K.obj(1764, c + dx, yy, { ch: CH.mid, z: "B4", zo: -8, s }));
        rest.push(K.obj(1764, c + dx, yy - s * 1.6, { ch: CH.light, z: "B4", zo: -9, s: s * 1.06 })); }   // the rim: a lit disc a bit lower, behind
    }
    for (let c = x0 + 390; c < x1; c += 960) { let x = c, y = 330; const segs = [];
      while (y > 120) { const len = 34 + R() * 26, ang = (segs.length % 2 ? 1 : -1) * (20 + R() * 20); segs.push([x, y, len, ang]);
        x += Math.sin(ang * Math.PI / 180) * len; y -= Math.cos(ang * Math.PI / 180) * len; }
      for (const [sx, sy, len, ang] of segs) { const mx = sx + Math.sin(ang * Math.PI / 180) * len / 2, my = sy - Math.cos(ang * Math.PI / 180) * len / 2;
        rest.push(K.obj(211, mx, my, { ch: CH.light, z: "B5", zo: -7, sx: 0.07, sy: len / 30, rot: ang }), K.obj(211, mx, my, { ch: CH.light, z: "B5", zo: -8, sx: 0.3, sy: len / 30, rot: ang })); }   // on the blending light: a glow, never a hazard red line
      rest.push(K.obj(1764, x, y, { ch: CH.light, z: "B5", zo: -8, s: 2.2 })); }   // where it lands, a glow
    return { far, mid, rest }; },
  // crystals: clusters of crystals on the ground, each a fan of 5 mirrored about its tallest, lit cores, small shards
  // floating over them; a low ridge behind
  crystals(x0, x1, CH, R) { const far = peaks(x0, x1, 50, 50, CH.far, "B5", -10, R, 160), mid = [], rest = [];
    for (let c = x0 + 200; c < x1; c += 520) { const big = 260 + R() * 80;
      for (const [dx, k] of [[0, 1], [-70, 0.72], [70, 0.72], [-130, 0.48], [130, 0.48]]) rest.push(...crystal(c + dx, 0, big * k, CH, "B5", -9, dx * 0.12));
      for (let k = -1; k <= 1; k++) rest.push(K.obj(211, c + k * 90, 290 + (k ? 0 : 40), { ch: CH.light, z: "B4", zo: -6, s: k ? 0.5 : 0.7, rot: 45 })); }
    for (let c = x0 + 460; c < x1; c += 520) mid.push(...crystal(c, 0, 140, CH, "B5", -11));
    return { far, mid, rest }; },
  // slices: the sky cut into tall vertical slices, lit and dark in turn, on a fixed beat-like period, with a chevron row
  // along the middle and a low ridge in front -- a pattern, not scattered things
  slices(x0, x1, CH, R) { const far = [], mid = [], rest = []; const W = 60;
    for (let x = x0, k = 0; x < x1; x += W, k++) { const h = 460 - (k % 4) * 30;
      far.push(sq(x + 4, 40, x + W - 4, h, k % 2 ? CH.far : CH.mid, "B5", -10));
      if (k % 2 === 0) rest.push(K.obj(211, x + W / 2, h - 6, { ch: CH.light, z: "B5", zo: -9, sx: (W - 8) / 30, sy: 0.12 })); }
    for (let x = x0 + 30; x < x1; x += 120) rest.push(K.obj(211, x - 10, 250, { ch: CH.light, z: "B5", zo: -8, sx: 0.9, sy: 0.12, rot: -40 }), K.obj(211, x + 10, 250, { ch: CH.light, z: "B5", zo: -8, sx: 0.9, sy: 0.12, rot: 40 }));
    mid.push(...peaks(x0, x1, 20, 30, CH.near, "B4", -8, R, 90));
    return { far, mid, rest }; },
};
// a hexagon outline of six bars (radius r = side), on channel ch, bar thickness t blocks
function hexFrame(cx, cy, r, ch, z, zo, t) { const out = [];
  for (let k = 0; k < 6; k++) { const a = (30 + 60 * k) * Math.PI / 180, d = r * Math.cos(Math.PI / 6);
    out.push(K.obj(211, cx + Math.cos(a) * d, cy + Math.sin(a) * d, { ch, z, zo, sx: r / 30, sy: t, rot: -(120 + 60 * k) })); }
  return out; }
// one crystal standing at (x, y0): a body with a pointed top, a lit core, leaning by lean degrees (0 = upright)
function crystal(x, y0, h, CH, z, zo, lean = 0) { const w = h * 0.26, L = lean * Math.PI / 180, ux = Math.sin(L), uy = Math.cos(L), bh = h * 0.72, th = h - bh;
  const bx = x + ux * bh / 2, by = y0 + uy * bh / 2, tx = x + ux * (bh + th / 2), ty = y0 + uy * (bh + th / 2);
  // the spire: two right triangles back to back (693 is a right triangle), turned with the body
  const half = fx => { const ox = (fx ? 1 : -1) * w / 4; return K.obj(693, tx + ox * uy, ty - ox * ux, { ch: CH.mid, z, zo, sx: w / 2 / 30, sy: th / 30, flipX: fx, rot: lean }); };
  return [K.obj(211, bx, by, { ch: CH.mid, z, zo, sx: w / 30, sy: bh / 30, rot: lean }), half(false), half(true),
    K.obj(211, bx - w * 0.18 * uy, by + w * 0.18 * ux, { ch: CH.light, z, zo: zo + 1, sx: w * 0.16 / 30, sy: bh * 0.85 / 30, rot: lean })]; }
// the sky over a scene (Evgeni 2026-11-30: "the background is very empty, what did we want to fill these with?"): a big
// glowing body far back every ~1500 units -- a sun ring, an eye, a moon -- and a band of the scene's own floating things in
// the open middle of the view, all on the far colour or a blending light, so nothing reads as gameplay
function skyFill(scene, x0, x1, CH, R) { const out = [];
  if (scene === "sanctum" || scene === "slices") return out;   // they carry their own focal pieces and pattern
  for (let x = x0 + 500 + R() * 400; x < x1; x += 1300 + R() * 600) { const y = 300 + R() * 120, s = 4 + R() * 2;
    out.push(K.obj(1764, x, y, { ch: CH.light, z: "B5", zo: -15, s: s * 1.6 }), K.obj(1764, x, y, { ch: CH.far, z: "B5", zo: -14, s }));
    if (scene === "rift" || scene === "cave") out.push(K.obj(1764, x, y, { ch: CH.lit, z: "B5", zo: -13, s: s * 0.28 }));   // the eye's pupil
    else out.push(K.obj(1764, x, y, { ch: CH.light, z: "B5", zo: -13, s: s * 0.8 })); }   // a sun ring
  const bits = { cave: "drip", ruins: "slab", lavasea: "ember", city: "window", rift: "shard", crystals: "shard", storm: "drip" }[scene] || "ember";
  for (let x = x0; x < x1; x += 40 + R() * 70) { const y = 140 + R() * 300;
    if (bits === "ember") out.push(K.obj(1764, x, y, { ch: CH.lit, z: "B5", zo: -11, s: 0.05 + R() * 0.08 }));
    else if (bits === "slab" || bits === "shard") out.push(K.obj(211, x, y, { ch: CH.far, z: "B5", zo: -11, sx: 0.2 + R() * 0.5, sy: 0.12 + R() * 0.25, rot: (R() - 0.5) * 70 }));
    else if (bits === "drip") out.push(K.obj(211, x, y + 120, { ch: CH.far, z: "B5", zo: -11, sx: 0.06, sy: 0.6 + R() * 1.6 }));
    else out.push(K.obj(211, x, y, { ch: CH.lit, z: "B5", zo: -11, sx: 0.15, sy: 0.2 })); }
  return out; }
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
  // the near ridge stands on the floor: never near-black against it, lifted halfway to the mid range (tools/floorpit.js)
  // o.bright (0..1; Evgeni 2026-12-03: "our deco and background are very dim compared some levels"): every colour of the
  // rung lifted toward its own hue at full value, so the place is lit, not near black; the blocks keep their contrast
  // through backdrops.fit / tools/roles.js as before
  const full = c => { const m = Math.max(1, ...c); return c.map(v => Math.round(v * 255 / m)); };
  const brighten = C => { if (!o.bright) return C; const out = {}; for (const [k, v] of Object.entries(C)) out[k] = Array.isArray(v) ? mix(v, full(v), o.bright * (k === "top" ? 0.6 : 1)) : v; return out; };
  const lift = C0 => { const C = brighten(C0); return Object.assign({}, C, { near: mix(C.near, C.mid, 0.5) }); };
  const skyOf = C => o.continuous ? mix(C.top, C.far, 0.5) : C.top, gndOf = C => o.continuous ? mix(C.near, C.mid, 0.8) : C.near;
  const r0 = lift(rungColours(Math.max(0, Math.min(4, spans[0].rung | 0)), spans[0].hue));
  const defs = {}; for (const k of KEYS) defs[CH[k]] = Object.assign({ rgb: r0[k] }, k === "light" ? { blend: true, opacity: 0.5 } : k === "fog" ? { blend: true, opacity: 0.35 } : k === "pulse" ? { rgb: o.pulse && o.pulse.rgb || r0.lit, blend: true, opacity: 0.05 } : {});
  defs[1000] = { rgb: skyOf(r0) }; defs[1001] = { rgb: gndOf(r0) }; defs[1009] = { rgb: r0.near }; defs[1013] = { rgb: r0.mid }; defs[1014] = { rgb: r0.near };
  spans.forEach((s, i) => {
    const L = Math.max(0, Math.min(4, s.rung | 0)), C = lift(rungColours(L, s.hue)), x0 = s.x0, x1 = s.x1, xt = Math.max(0, x0 - 30);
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
      const TL = o.continuous ? 1600 : 0, RG = o.continuous ? peaks : range;
      let far, mid;
      if (o.continuous && o.scene && SCENES[o.scene]) { const S = SCENES[o.scene](bx0, bx1 - 300, CH, R); far = S.far; mid = S.mid; out.push(...far, ...mid, ...S.rest, ...skyFill(o.scene, bx0, bx1 - 300, CH, R)); }
      else { far = RG(bx0, bx1, 120, 90, CH.far, "B5", -10, R, 140, TL); mid = RG(bx0, bx1, 70, 60, CH.mid, "B4", -8, R, 110, TL);
        out.push(...far, ...mid, ...RG(bx0, bx1, 25, 40, CH.near, "B3", -6, R, 80, TL)); }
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
    // every rung (Evgeni 2026-11-30, ThumperJumper's calm UFO corridor: "like hole in the ground"): with no glow a calm rung's
    // near-black ridge sat right over the floor's lit line and read as a pit; calm rungs get a low one (tools/floorpit.js)
    const gh = 40 + 25 * Math.max(1, L);
    if (!o.continuous || i === 0) out.push(...K.splitLong([grad(bx0, 0, o.continuous ? bx1 - 750 : bx1 + 30, gh, CH.light, "B3", -5)]));
    if (o.continuous && i === 0) out.push(grad(bx1 - 750, 0, bx1 + 600, gh, CH.light, "B3", -5));
    const dens = [0, 1, 2.2, 3.5, 5.5][L], g = g0 + i;
    if (dens) out.push(...K.motes(x0, x1, { ch: CH.lit, z: "B3", y0: 30, y1: 430, density: dens, seed: 40 + i, sMin: 0.12, sMax: 0.35, group: g }));
    if (L >= 4) for (let x = x0 + 40; x < x1; x += 60 + R() * 70) out.push(K.obj(1753, x, 80 + R() * 300, { ch: CH.lit, z: "B3", zo: 1, sx: 0.4 + R() * 0.5, rot: -70, groups: [g] }));
    if (dens) { const secs = [0, 3, 2.2, 1.6, 1.1][L]; out.push(...K.bob(x0 - 300, x1, g, 12 + 4 * L, secs * 311, secs)); }
  });
  return { objects: out, defs, channels: CH };
}
// the rung of a section from its kind (typebuild) -- the song's energy inside the theme, never out of it
const rungOf = (kind, drop, silence) => silence ? 0 : kind === "drop" ? (drop === "main" ? 4 : 3) : ({ break: 0, entry: 1, groove: 2, build: 3 }[kind] ?? 2);
module.exports = { draw, rungOf, rungColours, RUNGS, SCENES };

if (require.main === module) {
  const path = require("path"), { readGdlvl, writeGdlvl } = require("./io.js");
  const a = process.argv.slice(2), f = path.resolve(a[0]), R0 = readGdlvl(f), end = Math.max(...R0.level.objects.map(q => q.x)) + 300;
  const r = draw([{ x0: 0, x1: end, rung: 2 }]);
  const header = K.channels(R0.level.header, r.defs), i = a.indexOf("--out"), out = i >= 0 ? path.resolve(a[i + 1]) : f.replace(/\.gdlvl$/, "_hell.gdlvl");
  writeGdlvl(out, R0.rec, { header, objects: R0.level.objects.concat(r.objects) });
  console.log(`${r.objects.length} background objects -> ${out}`);
}
