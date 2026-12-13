#!/usr/bin/env node
// node tools/bgart.js list                         the kit's elements and scene recipes, with objects per piece
//   const BA = require("./bgart.js");
//   const { objects, channels } = BA.scene("forest", x0, x1, { ch0: 520, g0: 6100, seed: 3 });
//
// THE BACKGROUND ART KIT (Evgeni 2026-12-13: "how do people do real art in the background, like good looking trees,
// clouds, cities, layers"). GD creators draw background art by hand as mosaics of GD's flat pieces: circles, right
// triangles, squares and gradients, each scaled, turned and tinted, layered by depth and moved at different speeds. This
// kit draws the same kind of art from code, so the deco pipeline can put a place behind any section:
//   elements  tree (round, pine, poplar, dead), bush, cloud, building (flat / gable / dome / spire / stepped / antenna roofs,
//             lit windows), hills (rolling disks with a lit crescent), mountains (jagged, shaded face, snow cap), sun / moon
//             with a soft glow. Each is a few dozen pieces at most, drawn in 3 tones of ONE colour: shade, base, light (the
//             light from the top left), so a whole layer is one colour channel and the tones are HSV value shifts on it.
//   layers    a scene is 4-7 layers far -> near. Each layer has its own channel, coloured by aerial perspective: the far
//             layers mixed toward the horizon colour (pale, low contrast), the near ones dark and saturated. A fog band
//             (gradient 1293 in the horizon colour) stands at the foot of each far layer, so the next one reads apart.
//   parallax  each layer is one group locked to the player's x at its own rate (move 901, key 58 + 143 = mod): far 0.9
//             (it barely scrolls), near 0.35. The content is laid out over the shorter span the layer really scrolls.
//   reuse     every element has a seed: size, tint step, flip and shape vary per copy, so a row of trees is never twins.
// Rules it keeps (DECOART.md "Background art kit"): all of it behind the play (B5-B3), weaker than the hazards (the near
// layer's value stays under the play's; black hazards + board stay readable, tools/hazcontrast.js), GD-doable pieces only
// (497 disk, 693 right triangle, 211 square, 1293 gradient, 1764 circle), no flashes, an object budget per scene
// (tools/levelbudget.js; ~600-1500 for a whole scene across a section), seams under every triangle pair (tools/triseams.js).
"use strict";
const SV = require("./svg2gd.js");

const r3 = v => String(Math.round(v * 1000) / 1000);
const L = { B5: -5, B4: -3, B3: -1, B2: 1 };
function rng(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// ---------------------------------------------------------------- pieces (world units, y up)
// tone t: added to the value (HSV, additive) on the layer's channel; ch: "lit" / "glow" = the scene's light channels
const disk = (x, y, r, t = 0, o = {}) => Object.assign({ k: "disk", x, y, w: 2 * r, h: 2 * (o.ry ?? r), t }, o);
const rect = (x, y, w, h, t = 0, o = {}) => Object.assign({ k: "rect", x, y, w, h, t }, o);
const poly = (pts, t = 0, o = {}) => Object.assign({ k: "poly", pts, t }, o);
// one right triangle, ONE object (693): its box [x0, y0 .. x0 + w, y0 + h], the right angle at corner "bl" / "br" / "tl" / "tr"
const rt = (x0, y0, w, h, corner, t = 0, o = {}) => Object.assign({ k: "rt", x: x0 + w / 2, y: y0 + h / 2, w, h, corner, t }, o);
// an upright isosceles triangle (base y0 from x - w/2 to x + w/2, apex h above) as two right triangles: left half lit by tl,
// right half by tr (tone offsets), and a thin bar under the middle seam
const peak = (x, y0, w, h, tl = 0.06, tr = -0.06, o = {}) => [rect(x, y0 + h * 0.42, Math.min(4, w * 0.06), h * 0.8, (tl + tr) / 2, o),
  rt(x - w / 2, y0, w / 2, h, "br", tl, o), rt(x, y0, w / 2, h, "bl", tr, o)];

// ---------------------------------------------------------------- elements: (x, base y, size, R, o) -> pieces
// a trunk that stands on the ground (Evgeni 2026-12-13: "add some kind of roots to the trees, they look too simple on the bottom
// as those rectangles"; "make the quality bit better with shadows"): a soft flat shadow on the ground, the trunk with a lit left
// strip and a dark right one, a flare at the foot (two right triangles) and two or three roots running out into the ground
function trunk(x, y, w, h, t, R, o = {}) {
  if (w < (o.min ?? 8)) return [rect(x, y + h / 2, w, h, t)];          // far / small trees: the plain trunk (the object budget)
  const out = [disk(x + w * 1.4, y + 1, w * 3, t - 0.12, { ry: Math.max(3, w * 0.32) })];        // the cast shadow, away from the sun (upper left)
  out.push(rect(x, y + h / 2, w, h, t));
  if (w >= 12) out.push(rect(x - w * 0.3, y + h * 0.55, w * 0.25, h * 0.8, t + 0.06),                  // a lit left strip on the big ones
    rect(x + w * 0.12, y + h * (0.35 + R() * 0.2), Math.max(4, w * 0.1), h * 0.35, t - 0.1));               // a bark line
  const fh = Math.min(h * 0.35, w * 1.3), fw = w * 0.75;
  out.push(rt(x - w / 2 - fw, y, fw, fh, "br", t + 0.03), rt(x + w / 2, y, fw, fh, "bl", t - 0.04));
  if (o.roots !== false && w >= 10) for (const side of [R() < 0.5 ? -1 : 1]) { const len = w * (1.1 + R() * 0.6), ang = 10 + R() * 12;
    out.push(rect(x + side * (w / 2 + fw * 0.6 + len * 0.4), y + 1.5, len, Math.max(4, w * 0.22), t - 0.02, { rot: side * ang })); }
  if (o.grass !== false) out.push(...E.tuft(x + (R() - 0.5) * w * 1.6, y + 1, w * 1.6, R));      // grass over the foot
  return out;
}

const E = {
  // a round leafy tree: trunk, canopy of 6-9 disks; shade disks below-right first, light ones up-left last
  round(x, y, s, R, o = {}) {
    const out = [...trunk(x, y, s * 0.11, s * 0.45, -0.12, R), rect(x - s * 0.1, y + s * 0.32, s * 0.03, s * 0.2, -0.12, { rot: -35 })];
    const cy = y + s * 0.66, n = 6 + Math.floor(R() * 4), blobs = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R() * 0.5, d = s * (0.14 + R() * 0.08);
      blobs.push([x + Math.cos(a) * d * 1.2, cy + Math.sin(a) * d * 0.9, s * (0.17 + R() * 0.08)]); }
    // the sun's rim (upper left): a lighter disk of its own colour behind the canopy, peeking out at the lit edge (a glow on the
    // light channel read as snow caps)
    if (s >= 90) out.push(disk(x - s * 0.06, cy + s * 0.05, s * 0.32, 0.22));
    for (const [bx, by, br] of blobs) out.push(disk(bx + br * 0.15, by - br * 0.2, br, -0.12));
    out.push(disk(x, cy, s * 0.24, 0));
    for (const [bx, by, br] of blobs) out.push(disk(bx, by, br * 0.92, 0));
    for (const [bx, by, br] of blobs.filter(b => b[0] <= x + s * 0.05 && b[1] >= cy - s * 0.02)) out.push(disk(bx - br * 0.18, by + br * 0.2, br * 0.55, 0.08));
    // leaf texture: a few small dark clumps low right and light ones up left, so the canopy is not one flat blob
    for (let k = 0, m = 3 + Math.floor(R() * 3); k < m; k++) { const a = R() * Math.PI * 2, d = s * 0.18 * Math.sqrt(R()), lx = x + Math.cos(a) * d * 1.2, ly = cy + Math.sin(a) * d;
      out.push(disk(lx, ly, s * (0.035 + R() * 0.03), lx > x || ly < cy ? -0.09 : 0.1)); }
    // fruit (Evgeni 2026-12-13: "i want some more details. fruit, birds, some signs"): a few small red / orange dots with a lit
    // spot, on some trees only, by hue shift on the layer's own channel
    if (o.fruit && R() < o.fruit) for (let k = 0, m = 3 + Math.floor(R() * 4); k < m; k++) { const a = R() * Math.PI * 2, d = s * 0.22 * Math.sqrt(R()),
      fx = x + Math.cos(a) * d * 1.2, fy = cy + Math.sin(a) * d * 0.9, r = Math.max(4, s * 0.04);
      out.push(disk(fx, fy, r, 0.12, { hue: o.fruitHue ?? -125 }), disk(fx - r * 0.3, fy + r * 0.3, r * 0.35, 0.3, { hue: o.fruitHue ?? -125 })); }
    return out;
  },
  // a pine: trunk, 3-4 tiers of triangles getting narrower up; the left half of each tier lit
  pine(x, y, s, R, o = {}) {
    const out = [...trunk(x, y, s * 0.08, s * 0.17, -0.15, R, { min: 15 })], tiers = 3 + (R() < 0.5 ? 1 : 0);
    for (let i = 0; i < tiers; i++) {
      const f = i / tiers, w = s * (0.52 - f * 0.3) * (0.9 + R() * 0.2), b = y + s * (0.12 + f * 0.62), top = b + s * (0.42 - f * 0.08);
      out.push(...peak(x, b, w, top - b, 0.07, -0.06));
      // a notch of shade under each tier's tips: the tiers read as boughs, not a stack of flat triangles
      if (s > 100) out.push(rt(x + w * 0.16, b - 2, w * 0.32, (top - b) * 0.16, "bl", -0.1));
      // needles: two small teeth hanging off each tier's tips on the big ones, lit left, dark right
      if (s >= 150) out.push(rt(x - w / 2, b - (top - b) * 0.1, w * 0.12, (top - b) * 0.1, "tr", 0.05), rt(x + w * 0.38, b - (top - b) * 0.1, w * 0.12, (top - b) * 0.1, "tl", -0.08));
      if (o.snow) out.push(...peak(x, top - (top - b) * 0.34, w * 0.34, (top - b) * 0.34, 0, -0.08, { ch: "lit" }));
    }
    return out;
  },
  // a tall poplar / cypress: an upright ellipse
  poplar(x, y, s, R) {
    return [...trunk(x, y, s * 0.06, s * 0.14, -0.15, R, { roots: false }), disk(x + s * 0.02, y + s * 0.5, s * 0.14, -0.08, { ry: s * 0.4 }),
      disk(x, y + s * 0.52, s * 0.12, 0, { ry: s * 0.38 }), disk(x - s * 0.04, y + s * 0.6, s * 0.05, 0.08, { ry: s * 0.22 })];
  },
  // a dead tree (hell, winter): trunk and forked branches of thin turned bars
  dead(x, y, s, R) {
    const out = [...trunk(x, y, s * 0.07, s * 0.6, 0, R)];
    const branch = (bx, by, len, ang, w, d) => {
      const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
      out.push(rect((bx + ex) / 2, (by + ey) / 2, len, Math.max(4, w), 0, { rot: -ang * 180 / Math.PI }));   // >= 4 wide: thinner bars flickered while scrolling (run 5)
      if (d > 0) for (const da of [-0.45 - R() * 0.3, 0.35 + R() * 0.3]) branch(ex, ey, len * (0.6 + R() * 0.15), ang + da, w * 0.7, d - 1);
    };
    branch(x, y + s * 0.55, s * 0.28, Math.PI / 2 + 0.5 + R() * 0.2, s * 0.04, 2);
    branch(x, y + s * 0.5, s * 0.3, Math.PI / 2 - 0.55 - R() * 0.2, s * 0.04, 2);
    return out;
  },
  bush(x, y, s, R) {
    const out = [], n = 3 + Math.floor(R() * 2);
    for (let i = 0; i < n; i++) { const bx = x + (i - (n - 1) / 2) * s * 0.22, r = s * (0.16 + R() * 0.08); out.push(disk(bx + r * 0.1, y + r * 0.6, r, -0.08)); }
    out.push(disk(x - s * 0.08, y + s * 0.2, s * 0.13, 0.07));
    return out;
  },
  // a cumulus cloud: a flat-bottomed row of puffs, bigger in the middle; grey underside, lit top-left
  cloud(x, y, s, R) {
    const out = [], n = 4 + Math.floor(R() * 4), puffs = [];
    for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : i / (n - 1) - 0.5, r = s * (0.32 - Math.abs(u) * 0.3) * (0.8 + R() * 0.4);
      puffs.push([x + u * s * 1.3, y + r * 0.55, r]); }
    out.push(disk(x, y, s * 0.68, -0.12, { ry: s * 0.13 }));                                        // the flat grey base
    for (const [px, py, r] of puffs) out.push(disk(px + r * 0.12, py - r * 0.12, r, -0.08));
    for (const [px, py, r] of puffs) out.push(disk(px, py + r * 0.05, r * 0.9, 0));
    for (const [px, py, r] of puffs.slice(0, Math.ceil(n / 2))) out.push(disk(px - r * 0.2, py + r * 0.28, r * 0.5, 0.08));
    return out;
  },
  // a building: body with a shaded right side, a roof by kind, a few lit windows (scene channel "lit")
  building(x, y, s, R, o = {}) {
    const w = s * (0.35 + R() * 0.35), h = s * (0.6 + R() * 1.1), top = y + h, out = [rect(x, y + h / 2, w, h, 0), rect(x + w * 0.38, y + h / 2, w * 0.24, h, -0.08)];
    // each building stands apart from the ground and its neighbours (Evgeni 2026-12-13: "the connection with the ground is the
    // same color so it looks like 1 thing instead of buildings"): a lit edge up its left side, a dark plinth at its foot,
    // a ledge or two across the face, a door
    out.push(rect(x - w * 0.47, y + h / 2, Math.max(2, w * 0.06), h, 0.06), rect(x, y + s * 0.035, w * 1.04, s * 0.07, -0.14));
    for (let k = 1, n = h > s ? 2 : 1; k <= n; k++) if (R() < 0.7) out.push(rect(x, y + h * k / (n + 1), w * 1.02, Math.max(2, s * 0.018), 0.04));
    if (R() < 0.6) out.push(rect(x + (R() - 0.5) * w * 0.4, y + s * 0.1, Math.min(w * 0.18, s * 0.06), s * 0.13, -0.16));
    const kind = o.roof || ["flat", "gable", "dome", "spire", "stepped", "antenna"][Math.floor(R() * 6)];
    if (kind === "gable") out.push(...peak(x, top, w * 1.12, w * 0.45, 0.05, -0.06));
    else if (kind === "dome") out.push(disk(x, top, w * 0.4, 0.03), rect(x, top + w * 0.47, w * 0.04, w * 0.18, 0));
    else if (kind === "spire") out.push(rect(x, top + s * 0.05, w * 0.5, s * 0.1, 0), ...peak(x, top + s * 0.1, w * 0.44, s * 0.45, 0.04, -0.06));
    else if (kind === "stepped") { out.push(rect(x, top + s * 0.08, w * 0.7, s * 0.16, 0)); out.push(rect(x, top + s * 0.22, w * 0.4, s * 0.12, 0)); }
    else if (kind === "antenna") out.push(rect(x, top + s * 0.18, s * 0.025, s * 0.36, 0), disk(x, top + s * 0.37, s * 0.03, 0, { ch: "lit" }));
    else { out.push(rect(x, top + s * 0.02, w * 1.08, s * 0.04, 0.05));
      if (R() < 0.5) { const tx = x + (R() - 0.5) * w * 0.5;                              // a water tank on legs
        out.push(rect(tx, top + s * 0.09, s * 0.07, s * 0.09, 0), rect(tx - s * 0.025, top + s * 0.04, 2, s * 0.05, -0.05), rect(tx + s * 0.025, top + s * 0.04, 2, s * 0.05, -0.05), disk(tx, top + s * 0.135, s * 0.04, 0.03, { ry: s * 0.015 })); } }
    if (o.windows !== false) {
      const cols = Math.max(1, Math.floor(w / (s * 0.12))), rows = Math.max(1, Math.floor(h / (s * 0.16))), share = o.winShare ?? 0.3;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (R() < share)
        out.push(rect(x - w / 2 + (i + 0.5) * w / cols, y + (j + 0.6) * h / rows, Math.min(w / cols * 0.5, s * 0.05), Math.min(h / rows * 0.45, s * 0.07), R() < 0.3 ? -0.2 : 0, { ch: "lit" }));
    }
    return out;
  },
  // a grass tuft: 2-3 thin blades (right triangles) leaning out
  tuft(x, y, s, R) { const out = [], n = 2 + (R() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const w = s * (0.12 + R() * 0.08), h = s * (0.55 + R() * 0.45), bx = x + (i - (n - 1) / 2) * s * 0.18;
      out.push(rt(bx - (i % 2 ? 0 : w), y - 2, w, h, i % 2 ? "bl" : "br", i % 2 ? -0.05 : 0.05)); }
    return out; },
  // a rock: a flat disk, a darker foot right, a lit cap up-left
  rock(x, y, s, R) { const r = s * (0.5 + R() * 0.3);
    return [disk(x + r * 0.1, y + r * 0.25, r, -0.1, { ry: r * 0.55 }), disk(x, y + r * 0.3, r * 0.9, 0, { ry: r * 0.5 }), disk(x - r * 0.25, y + r * 0.45, r * 0.4, 0.08, { ry: r * 0.2 })]; },
  // a bird far off: two thin turned bars in a V
  bird(x, y, s, R) { const a = 18 + R() * 16;
    return [rect(x - s * 0.24, y + s * 0.07, s * 0.5, Math.max(2.5, s * 0.07), 0, { rot: a }), rect(x + s * 0.24, y + s * 0.07, s * 0.5, Math.max(2.5, s * 0.07), 0, { rot: -a })]; },
  // a street lamp: a pole, an arm, a lit head with a soft glow
  lamp(x, y, s, R) { return [rect(x, y + s * 0.5, Math.max(3, s * 0.035), s, 0), rect(x + s * 0.08, y + s * 0.98, s * 0.18, Math.max(2.5, s * 0.03), 0),
    disk(x + s * 0.16, y + s * 0.94, s * 0.16, -0.4, { ch: "glow" }), disk(x + s * 0.16, y + s * 0.94, s * 0.05, 0, { ch: "lit" })]; },
  // SMALL STRUCTURES "here and there" (Evgeni 2026-12-13: "some signs, some more detailed structures"), hue-shifted on the layer's
  // channel so wood reads brown and roofs red against green / white scenery
  // a signpost: post, a board with two carved lines, an arrow tip
  sign(x, y, s, R) { const h = { hue: -95 }, b = y + s * 0.62, w = s * 0.42, dir = R() < 0.5 ? 1 : -1;
    return [rect(x, y + s * 0.38, Math.max(4, s * 0.07), s * 0.76, -0.1, h), rect(x + dir * w * 0.08, b, w, s * 0.2, 0.02, h),
      rt(x + dir * (w * 0.58) - (dir > 0 ? 0 : s * 0.12), b, s * 0.12, s * 0.1, dir > 0 ? "bl" : "br", 0.02, h), rt(x + dir * (w * 0.58) - (dir > 0 ? 0 : s * 0.12), b - s * 0.1, s * 0.12, s * 0.1, dir > 0 ? "tl" : "tr", 0.02, h),
      rect(x + dir * w * 0.05, b + s * 0.04, w * 0.7, Math.max(2, s * 0.025), -0.16, h), rect(x + dir * w * 0.02, b - s * 0.04, w * 0.55, Math.max(2, s * 0.025), -0.16, h)]; },
  // a fence run: posts with two rails
  fence(x, y, s, R) { const h = { hue: -95 }, n = 3 + Math.floor(R() * 4), gap = s * 0.32, out = [];
    for (let i = 0; i < n; i++) out.push(rect(x + i * gap, y + s * 0.2, Math.max(4, s * 0.05), s * 0.4, 0, h));
    const w = (n - 1) * gap, cx = x + w / 2;
    out.push(rect(cx, y + s * 0.3, w + s * 0.06, Math.max(3, s * 0.04), 0.03, h), rect(cx, y + s * 0.15, w + s * 0.06, Math.max(3, s * 0.04), -0.04, h));
    return out; },
  // a cottage: walls with a lit left edge, a gabled red roof, a door, a lit window, a chimney (o.snow: snow on the roof)
  cottage(x, y, s, R, o = {}) { const w = s * (0.7 + R() * 0.3), hgt = s * 0.45, top = y + hgt, roof = { hue: -130 }, wood = { hue: -95 };
    const out = [rect(x, y + hgt / 2, w, hgt, 0.02, wood), rect(x + w * 0.38, y + hgt / 2, w * 0.24, hgt, -0.08, wood), rect(x - w * 0.47, y + hgt / 2, Math.max(3, w * 0.05), hgt, 0.08, wood),
      // chimney (behind the roof): its foot goes down into the roof (Evgeni 2026-12-13: "the chimney is not connected"), a cap on top
      rect(x - w * 0.36, top + s * 0.24, s * 0.08, s * 0.32, -0.06, roof), rect(x - w * 0.36, top + s * 0.405, s * 0.11, s * 0.03, 0.02, roof)];
    // SLIGHT 3D (Evgeni 2026-12-13: "maybe some slight 3d on the object"): the wall's right side face and the roof's depth band,
    // set back up-right and darker, drawn behind the front
    const d = w * 0.16, rx = x + w * 0.59, ph = s * 0.38;
    out.unshift(rect(x + w / 2 + d / 2, y + hgt / 2 + d * 0.2, d, hgt - d * 0.1, -0.16, wood),
      poly([[rx, top - 2], [rx + d, top - 2 + d * 0.4], [x + d, top - 2 + ph + d * 0.4], [x, top - 2 + ph]], -0.15, roof));
    out.push(...peak(x, top - 2, w * 1.18, ph, 0.06, -0.08, roof));
    if (o.snow) out.push(...peak(x, top + s * 0.2, w * 0.55, s * 0.18, 0, -0.06, { ch: "lit" }));
    out.push(rect(x + w * 0.15, y + hgt * 0.32, w * 0.16, hgt * 0.62, -0.18, wood), rect(x - w * 0.2, y + hgt * 0.6, w * 0.16, hgt * 0.26, 0, { ch: "lit" }),
      rect(x - w * 0.2, y + hgt * 0.6, Math.max(2, w * 0.02), hgt * 0.26, -0.15, wood), rect(x, y + 2, w * 1.04, 4, -0.16, wood));
    return out; },
  // a speck: a snowflake / ember / firefly, a lit dot with a faint glow
  speck(x, y, s, R) { return [disk(x, y, s, -0.45, { ch: "glow" }), disk(x, y, s * 0.4, 0, { ch: "lit" })]; },
  // a sun or moon: the disk plus a soft glow of 3 see-through disks on the blending glow channel
  orb(x, y, s, R, o = {}) {
    const out = [disk(x, y, s * 1.6, -0.55, { ch: "glow" }), disk(x, y, s * 1.15, -0.35, { ch: "glow" }), disk(x, y, s * 0.8, -0.1, { ch: "glow" }), disk(x, y, s * 0.5, 0, { ch: "lit" })];
    // LIGHT SHAFTS (Evgeni 2026-12-13 picked the light pass): a few long soft beams down-right from the sun, on a faint blending
    // channel, in segments of <= 140 (GD culls by centre); they ride with the sun (its layer barely scrolls)
    if (o.rays) for (let k = 0, n = o.rays; k < n; k++) { const ang = (-52 - k * 9 - R() * 5) * Math.PI / 180, wb = s * (0.35 + R() * 0.45), L = 620 + R() * 260;
      for (let d = s * 0.9; d < L; d += 140) { const len = Math.min(140, L - d), c = d + len / 2;
        out.push(rect(x + Math.cos(ang) * c, y + Math.sin(ang) * c, len, wb * (1 + d / L), 0, { ch: "ray", rot: -ang * 180 / Math.PI })); } }
    if (o.moon) out.push(disk(x + s * 0.12, y + s * 0.1, s * 0.12, -0.12, { ch: "lit" }), disk(x - s * 0.15, y - s * 0.12, s * 0.08, -0.12, { ch: "lit" }));
    return out;
  },
};

// ---------------------------------------------------------------- rows: one layer's content over [x0, x1]
// OPEN PATCHES (Evgeni 2026-12-13: "maybe empty a bit more in some than others"): a slow wave along x, seeded per layer; where it
// falls under o.open (share 0..1) the row places nothing, so a layer has clusters and gaps instead of an even fill
function openAt(R) { const f = [0.0021 + R() * 0.001, 0.0047 + R() * 0.002], ph = [R() * 7, R() * 7];
  return (x, share) => share > 0 && (Math.sin(x * f[0] + ph[0]) * 0.6 + Math.sin(x * f[1] + ph[1]) * 0.4 + 1) / 2 < share; }
const ROWS = {
  // rolling hills: big disks sunk below the base, each with a lit crescent (a lighter disk up-left, the body over it)
  hills(x0, x1, base, o, R) {
    const out = [], hgt = o.h ?? 90; let hOpen = null;
    out.push(rect((x0 + x1) / 2, base - 200, x1 - x0, 400 + hgt * 0.4, 0));
    for (let x = x0 - 100; x < x1 + 100; x += hgt * (1.6 + R() * 1.4)) {
      const r = hgt * (1.4 + R() * 1.1), cy = base + hgt * (0.4 + R() * 0.6) - r;
      out.push(disk(x - r * 0.06, cy + r * 0.05, r, 0.06), disk(x + r * 0.03, cy - r * 0.02, r, 0));
      if (o.trees && !(hOpen = hOpen || openAt(R))(x, o.open ?? 0.3)) for (let k = 0, n = Math.floor(R() * 3); k < n; k++) {
        const tx = x + (R() - 0.5) * r * 0.9, ty = cy + Math.sqrt(Math.max(0, r * r - (tx - x) ** 2)) - 6;
        out.push(...E[o.trees](tx, ty, o.treeSize ?? hgt * 0.55, R, o));
      }
    }
    return out;
  },
  // jagged mountains: a ridge of peaks, the right face shaded, snow on the tall ones
  mountains(x0, x1, base, o, R) {
    const out = [], hgt = o.h ?? 220;
    out.push(rect((x0 + x1) / 2, base - 150, x1 - x0, 300, 0));
    for (let x = x0 - 150; x < x1 + 150; x += hgt * (0.9 + R() * 0.8)) {
      const h = hgt * (0.55 + R() * 0.5), w = h * (1.3 + R() * 0.6), px = x + (R() - 0.5) * w * 0.2, top = base + h;
      const sh = [px + w * (0.05 + R() * 0.1), base + h * (0.35 + R() * 0.2)];
      out.push(poly([[x - w / 2, base], [x + w / 2, base], [px, top]], 0));
      out.push(poly([[px, top], [x + w / 2, base], [sh[0], base], sh], -0.1));                 // shaded right face
      if (R() < 0.45) { const fh = h * (0.3 + R() * 0.2), fx = x + (R() < 0.5 ? -1 : 1) * w * 0.3;   // a foothill in front: depth inside the ridge
        out.push(poly([[fx - fh * 1.1, base], [fx + fh * 1.1, base], [fx, base + fh]], 0.04), poly([[fx, base + fh], [fx + fh * 1.1, base], [fx + fh * 0.2, base]], -0.06)); }
      if (o.snow !== false && h > hgt * 0.75) { const c = 0.25; out.push(poly([[px - w * c * 0.5, top - h * c], [px + w * c * 0.45, top - h * c * 1.1], [px, top]], 0, { ch: "lit" })); }
    }
    return out;
  },
  // a row of trees of one kind (or a mix), varied sizes, on a ground strip
  trees(x0, x1, base, o, R) {
    const out = [], s0 = o.size ?? 90, kinds = [].concat(o.kind || "round"), open = openAt(R);
    // the ground strip reaches up to the farthest tree's foot (base + spread), so trees set back never float over the sky
    // (Evgeni 2026-12-13: "some trees were flying on the air")
    const spread = o.spread ?? Math.min(30, s0 * 0.2), gt = base + spread;
    if (o.ground !== false) out.push(rect((x0 + x1) / 2, Math.round((gt + base - 200) / 2), x1 - x0, Math.round(gt - base + 200), -0.05), rect((x0 + x1) / 2, gt - 3, x1 - x0, 6, 0.04));
    // DEPTH INSIDE ONE ROW (Evgeni 2026-12-13: "the green trees seem to be sitting too much on the same line as a 2d effect"):
    // each tree stands at its own depth `dy` in 0..o.spread -- farther ones sit higher on the ground and a little smaller,
    // drawn first so the nearer ones overlap them; the ground in front gets soft scattered items (o.fill), never a bare plane
    // ("half of screen is plain color of the ground").
    const items = [];
    for (let x = x0 - 60; x < x1 + 60; x += s0 * (o.gap ?? 0.45) * (0.6 + R() * 0.9)) {
      if (open(x, o.open ?? 0.25)) { if (o.bushes && R() < 0.3) items.push([R() * spread, () => E.bush(x, base - 4, s0 * 0.4, R)]); continue; }
      const dy = Math.pow(R(), 1.4) * spread, k = 1 - 0.3 * dy / Math.max(1, spread);
      const s = s0 * (0.75 + R() * 0.5) * k, kind = kinds[Math.floor(R() * kinds.length)], yb = base - 4 + dy;
      items.push([dy, () => E[kind](x, yb, s, R, o)]);
      if (o.bushes && R() < 0.35) items.push([dy - 1, () => E.bush(x + s * 0.3, yb, s * 0.5, R)]);
      if (o.rocks && R() < 0.25) items.push([dy - 1, () => E.rock(x - s * 0.25, yb - 2, s * 0.16, R)]);
    }
    items.sort((p, q) => q[0] - p[0]); for (const [, f] of items) out.push(...f());
    if (o.fill !== false && o.ground !== false) { const fg = o.fillGap ?? 34, depth = o.fillDepth ?? (base > 30 ? Math.min(170, base - 10) : 170);   // the floor line is y 0: the field's dressing stays over it (under it is the scene's "under" row)
      for (let x = x0; x < x1; x += fg * (0.5 + R() * 1.0)) { const y = base - 14 - R() * depth, f = 0.6 + 0.4 * (1 - (base - y) / depth), r = R();
        if (r < 0.35) out.push(rect(Math.round(x), Math.round(y), Math.round(40 + R() * 90), Math.round(4 + R() * 6), R() < 0.5 ? 0.03 : -0.08));   // a lighter / darker ground streak
        else if (r < 0.6 && o.bushes !== false) out.push(...E.bush(x, y, s0 * 0.22 * f, R));
        else if (r < 0.8) out.push(...E.tuft(x, y, (12 + R() * 8) * f, R));
        else out.push(...E.rock(x, y, s0 * 0.1 * f, R)); } }
    if (o.grass) for (let x = x0; x < x1; x += o.grass * (0.6 + R() * 0.9)) out.push(...E.tuft(x, base, 16 + R() * 10, R));
    return out;
  },
  // a city skyline: buildings side by side, heights varied, roofs mixed
  city(x0, x1, base, o, R) {
    const out = [], s0 = o.size ?? 160, open = openAt(R);
    // the street is its own darker tone with a lit kerb line, so buildings stand ON it instead of growing out of it
    out.push(rect((x0 + x1) / 2, base - 100, x1 - x0, 200, -0.17), rect((x0 + x1) / 2, base - 2, x1 - x0, 4, 0.05));
    for (let x = x0 - 60; x < x1 + 60;) {
      const s = s0 * (0.7 + R() * 0.6);
      if (open(x, o.open ?? 0.15)) { x += s * 0.5; continue; }
      const before = out.length;
      out.push(...E.building(x, base, s, R, o));
      const b = out[before]; x += b.w * (1.02 + R() * 0.3) + s * (R() < 0.35 ? 0.12 + R() * 0.25 : 0.05);   // gaps between some
    }
    return out;
  },
  // small structures here and there along a ground: cottages, signs, fences, spaced far apart (o.kinds, o.gap)
  props(x0, x1, base, o, R) { const out = [], kinds = o.kinds || ["cottage", "sign", "fence"];
    for (let x = x0 + R() * (o.gap ?? 700); x < x1; x += (o.gap ?? 700) * (0.6 + R() * 0.9)) { const k = kinds[Math.floor(R() * kinds.length)];
      out.push(...E[k](x, base, (o.size ?? 110) * (k === "cottage" ? 1.3 : 1) * (0.85 + R() * 0.3), R, o)); }
    return out; },
  // a street of lamps along a skyline's foot
  lamps(x0, x1, base, o, R) { const out = []; for (let x = x0; x < x1; x += (o.gap ?? 150) * (0.85 + R() * 0.3)) out.push(...E.lamp(x, base, o.size ?? 70, R)); return out; },
  // birds in small flocks in a height band
  birds(x0, x1, base, o, R) { const out = [];
    for (let x = x0; x < x1; x += (o.gap ?? 900) * (0.6 + R() * 0.8)) { const n = 2 + Math.floor(R() * 4);
      for (let i = 0; i < n; i++) out.push(...E.bird(x + i * 22 + R() * 14, base + (R() - 0.5) * 40 - Math.abs(i - n / 2) * 6, (o.size ?? 22) * (0.7 + R() * 0.5), R)); }
    return out; },
  // specks scattered over a height band (snow, embers, fireflies)
  // THE WORLD UNDER THE FLOOR (Evgeni 2026-12-13 on the SM test: "i dont like that half of the screen is that ugly stuff ...
  // make the floor a single line of blocks and let the deco be visible below as well. in modern levels there is no such half ass
  // screen with the nothings"): the scene goes on under the play floor's line -- a pond, a soil cut, the street's lower floors, a
  // lava sea, a frozen lake (o.style) -- in rows of ROW_H (GD culls by the centre vertically too), each a step darker, so it fades
  // into the dark at the bottom of the view. Everything stays under `base` (the floor line): nothing pointed pokes up beside the
  // hazards. Its top edge is NEVER one straight line (Evgeni 2026-12-13: "the viewline is just way too straight. its just a full
  // line, which is very unnatural"): the play's floor is a row of blocks over base .. base - o.cut (30), and under it each style
  // starts with a ragged edge -- bank lumps over the water, soil clods, rubble, a lava crust, snow drifts -- whose foot wanders
  // 10-35 units, so the surface under it (water, lava ...) begins at a different height all along.
  under(x0, x1, base, o, R) { const out = [], st = o.style || "soil", rowH = 50, rows = o.rows ?? 8, fade = o.fade ?? 0.045;
    for (let k = 0; k < rows; k++) out.push(rect((x0 + x1) / 2, base - k * rowH - rowH / 2, x1 - x0, rowH, -(o.dim ?? 0.05) - k * fade));
    const top = base - (o.cut ?? 30);
    // a band from top down to a wandering foot: lumps of r 9-26 whose lowest points vary by `vary`, over a solid strip `solid` tall
    const ragged = (solid, vary, t, po = {}) => { const r = [rect((x0 + x1) / 2, top - solid / 2, x1 - x0, solid, t, po)], feet = [];
      for (let x = x0 - 10; x < x1 + 10;) { const rr = 9 + R() * 17, dip = R() * vary; feet.push([x, top - solid - dip]);
        r.push(disk(x, top - solid - dip + rr * 0.5, rr, t + (R() - 0.5) * 0.04, Object.assign({ ry: rr * 0.6 }, po))); x += rr * (0.9 + R() * 0.7); }
      return { pieces: r, feet }; };
    const dpt = () => 14 + Math.pow(R(), 1.6) * (rows * rowH - 60);          // more near the top, where the eye is
    if (st === "pond") {
      const bank = ragged(8, 26, -0.02, { hue: -150 }); out.push(...bank.pieces);                                 // the earth bank, its foot wandering into the water
      for (const [x, y] of bank.feet) if (R() < 0.6) out.push(rect(x + 6, y - 3, 14 + R() * 26, 2, 0.2));          // light where the water meets each lump
      for (let x = x0; x < x1; x += 50 + R() * 90) { const y = top - 4 - R() * 10;                                    // grass tufts hanging over the bank
        for (let i = 0; i < 3; i++) out.push(rect(x + i * 5, y - 6, 2.5, 12 + R() * 8, 0.12, { hue: -60, rot: (R() - 0.5) * 30 })); }
      for (let x = x0; x < x1; x += 26 + R() * 40) { const y = top - dpt(), w = 30 + R() * 80;
        if (y < top - 40) out.push(rect(x, y, w, R() < 0.5 ? 3 : 2, 0.12 - (base - y) / 1200)); }               // ripples, fewer and fainter down
      for (let x = x0; x < x1; x += 120 + R() * 200) { const w = 40 + R() * 70;                                // the trees' reflection: soft dark shapes upside down
        out.push(disk(x, top - 50 - R() * 18, w * 0.36, -0.06, { ry: w * 0.22 }), rect(x, top - 36, w * 0.08, 20, -0.06)); }
      for (let x = x0; x < x1; x += 70 + R() * 160) { const r = 6 + R() * 9; const y = top - 14 - R() * 18; out.push(disk(x, y, r, -0.04, { ry: r * 0.55, hue: -150 }), disk(x - r * 0.3, y + r * 0.3, r * 0.4, 0.1, { ry: r * 0.2, hue: -150 })); }   // bank stones
      for (let x = x0; x < x1; x += 90 + R() * 220) for (let i = 0; i < 3; i++) out.push(rect(x + i * 6, top - 50 - R() * 10, 2.5, 26 + R() * 14, -0.14, { hue: -60, rot: (R() - 0.5) * 14 }));   // reeds' reflections
    } else if (st === "soil") {
      out.push(...ragged(4, 20, 0.06, { hue: o.lipHue ?? 0 }).pieces);                                               // clods of the top soil
      for (let k = 1; k < rows; k += 2) for (let x = x0; x < x1; x += 120 + R() * 180) out.push(rect(x, base - k * rowH + (R() - 0.5) * 20, 40 + R() * 90, 3, -0.08));   // strata
      for (let x = x0; x < x1; x += 70 + R() * 120) { let px = x, py = top - 6, a = -90 + (R() - 0.5) * 50;          // roots: 2-3 bent segments down
        for (let i = 0, L = 34 + R() * 30, w = 5; i < 3 && R() < 0.85; i++, L *= 0.7, w *= 0.7) { const rad = a * Math.PI / 180, ex = px + Math.cos(rad) * L, ey = py + Math.sin(rad) * L;
          out.push(rect((px + ex) / 2, (py + ey) / 2, L, Math.max(2, w), -0.1, { rot: -a })); px = ex; py = ey; a += (R() - 0.5) * 60; } }
      for (let x = x0; x < x1; x += 70 + R() * 100) { const y = top - dpt(), r = 4 + R() * 10; out.push(disk(x, y, r, -0.02, { ry: r * 0.7 }), disk(x - r * 0.3, y + r * 0.25, r * 0.35, 0.09, { ry: r * 0.2 })); }   // stones
      if (o.glowworms) for (let x = x0; x < x1; x += 160 + R() * 260) { const y = top - 30 - R() * 110; out.push(disk(x, y, 7, -0.5, { ch: "glow" }), disk(x, y, 2.5, 0, { ch: "lit" })); }
    } else if (st === "street") {
      out.push(...ragged(6, 14, -0.08).pieces);                                                                   // broken kerb and rubble
      for (let x = x0; x < x1; x += 90 + R() * 160) out.push(rect(x, top - 4 - R() * 8, 18 + R() * 40, 3, 0.12));      // lit kerb stones, a few
      for (let x = x0; x < x1;) { const w = 90 + R() * 110, d = 40 + R() * 40;                                        // the lower floors of buildings, windows going down into the dark
        out.push(rect(x + w / 2, top - 22 - R() * 16 - (rows * rowH) / 2, w - 6, rows * rowH - 30, 0.03));
        for (let fy = top - d; fy > base - rows * rowH + 40; fy -= 46) for (let wx = x + 14; wx < x + w - 14; wx += 24)
          if (R() < 0.2 * (1 - (base - fy) / (rows * rowH))) out.push(rect(wx, fy, 9, 13, -0.15 * (base - fy) / (rows * rowH), { ch: "lit" }));
        x += w; }
    } else if (st === "lava") {
      const crust = ragged(6, 24, -0.14); out.push(...crust.pieces);                                              // a dark crust, its foot dipping into the lava
      for (const [x, y] of crust.feet) out.push(disk(x + 8, y - 4, 10 + R() * 12, -0.15, { ch: "glow", ry: 4 + R() * 3 }));   // the glow along each dip
      for (let x = x0; x < x1; x += 30 + R() * 50) { const y = top - dpt(); out.push(rect(x, y, 30 + R() * 70, 3, -0.3 - (base - y) / 800, { ch: "glow" })); }   // slow lava streaks
      for (let x = x0; x < x1; x += 60 + R() * 90) { const r = 8 + R() * 18, y = top - dpt(); out.push(disk(x, y, r, -0.12, { ry: r * 0.5 })); }   // dark crust floating
    } else if (st === "ice") {
      out.push(...ragged(5, 22, 0.08).pieces);                                                                     // snow drifts over the ice (no white line: his note on the snow edge)
      for (let x = x0; x < x1; x += 60 + R() * 110) { let px = x, py = top - 30 - R() * 60, a = -60 - R() * 60;         // cracks
        for (let i = 0; i < 3; i++) { const L = 24 + R() * 40, rad = a * Math.PI / 180, ex = px + Math.cos(rad) * L, ey = py + Math.sin(rad) * L;
          out.push(rect((px + ex) / 2, (py + ey) / 2, L, 2, 0.14, { rot: -a })); px = ex; py = ey; a += (R() - 0.5) * 80; } }
      for (let x = x0; x < x1; x += 34 + R() * 60) out.push(rect(x, top - dpt(), 20 + R() * 60, 3, 0.08));               // the sky's glints in the ice
    }
    return out; },
  specks(x0, x1, base, o, R) { const out = [];
    for (let x = x0; x < x1; x += (o.gap ?? 60) * (0.4 + R() * 1.2)) out.push(...E.speck(x, base + R() * (o.band ?? 300), (o.size ?? 6) * (0.6 + R() * 0.8), R));
    return out; },
  // clouds scattered in a height band
  clouds(x0, x1, base, o, R) {
    const out = [], s0 = o.size ?? 110;
    for (let x = x0; x < x1; x += s0 * (o.gap ?? 2.2) * (0.6 + R() * 0.9))
      out.push(...E.cloud(x, base + (R() - 0.5) * (o.band ?? 80), s0 * (0.6 + R() * 0.7), R));
    return out;
  },
  // one sun / moon, at a fixed spot on the screen (o.lockScreen: the layer runs at mod ~1)
  orb(x0, x1, base, o, R) { return E.orb(o.at != null ? x0 + o.at : (x0 + x1) / 2, base, o.size ?? 60, R, o); },
};

// ---------------------------------------------------------------- scenes: palettes + layers, far -> near
// pal: sky top (channel 1000's colour), horizon, glow, lit (windows, snow, moon); each layer: row, d (depth 0 near .. 1 far),
// base (y of its foot), tint (its own colour before fog), z, mod (parallax rate), o (row options)
const SCENES = {
  meadow: { note: "day: clouds, far blue mountains, green hills with trees, a near row of round trees",
    pal: { top: [70, 140, 230], hor: [190, 225, 250], glow: [255, 250, 220], lit: [255, 255, 250] },
    layers: [
      { row: "orb", d: 1, base: 300, tint: [255, 250, 210], o: { at: 200, size: 46, rays: 4 }, mod: 0.98 },
      { row: "clouds", d: 0.9, base: 330, tint: [250, 252, 255], fog: 0.15, o: { size: 120 }, mod: 0.92 },
      { row: "mountains", d: 0.85, base: 40, tint: [80, 110, 170], o: { h: 200 }, mod: 0.92 },
      { row: "hills", d: 0.6, base: 50, tint: [70, 150, 80], o: { h: 80, trees: "round", treeSize: 44 }, mod: 0.72 },
      { row: "birds", d: 0.8, base: 280, tint: [40, 60, 90], o: { gap: 500 }, mod: 0.85 },
      { row: "props", d: 0.4, base: 22, tint: [40, 110, 50], o: { gap: 650 }, mod: 0.45 },
      { row: "trees", d: 0.35, base: 20, tint: [30, 95, 45], o: { kind: ["round", "round", "poplar"], size: 125, bushes: true, rocks: true, grass: 42, open: 0.3, fruit: 0.5 }, mod: 0.4 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [60, 120, 140], o: { style: "pond" }, mod: 0.1 },
    ] },
  forest: { note: "dusk: a low sun, layered pine ridges fading into orange fog",
    pal: { top: [40, 30, 80], hor: [250, 150, 90], glow: [255, 180, 110], lit: [255, 220, 160] },
    layers: [
      { row: "orb", d: 1, base: 120, tint: [255, 200, 140], o: { at: 230, size: 70, rays: 5 }, mod: 0.98 },
      { row: "clouds", d: 0.95, base: 340, tint: [230, 130, 140], o: { size: 140, gap: 3 }, mod: 0.94 },
      { row: "hills", d: 0.85, base: 60, tint: [110, 60, 110], o: { h: 120, trees: "pine", treeSize: 50 }, mod: 0.92 },
      { row: "trees", d: 0.65, base: 40, tint: [60, 40, 80], o: { kind: "pine", size: 120, gap: 0.3, open: 0.3, fill: false }, mod: 0.76 },
      { row: "trees", d: 0.4, base: 20, tint: [30, 25, 50], o: { kind: "pine", size: 170, gap: 0.32, open: 0.25, fill: false }, mod: 0.55 },
      { row: "birds", d: 0.7, base: 250, tint: [40, 25, 50], o: { gap: 700 }, mod: 0.82 },
      { row: "props", d: 0.3, base: 15, tint: [50, 35, 55], o: { kinds: ["cottage", "sign", "fence"], gap: 1100 }, mod: 0.4 },
      { row: "trees", d: 0.15, base: 0, tint: [12, 10, 22], o: { kind: "pine", size: 250, gap: 0.5, grass: 60, rocks: true, open: 0.4 }, mod: 0.32 },
      { row: "under", z: "B2", d: 0.15, base: -45, tint: [40, 28, 34], o: { style: "soil", glowworms: true }, mod: 0.1 },
    ] },
  city: { note: "night: a moon, three skyline depths with lit windows, haze between",
    pal: { top: [22, 30, 70], hor: [60, 70, 130], glow: [170, 190, 255], lit: [255, 220, 140] },
    layers: [
      { row: "orb", d: 1, base: 300, tint: [230, 235, 255], o: { at: 230, size: 50, moon: true }, mod: 0.98 },
      { row: "city", d: 0.9, base: 40, tint: [70, 80, 140], o: { size: 200, winShare: 0.12, open: 0.05 }, mod: 0.93 },
      { row: "city", d: 0.6, base: 30, tint: [36, 42, 90], o: { size: 170, winShare: 0.25 }, mod: 0.72 },
      { row: "city", d: 0.3, base: 10, tint: [14, 16, 40], o: { size: 165, winShare: 0.35, open: 0.25 }, mod: 0.42 },
      { row: "lamps", z: "B2", d: 0.2, base: 0, tint: [20, 22, 45], o: { gap: 170, size: 80 }, mod: 0.38 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [22, 24, 50], o: { style: "street" }, mod: 0.1 },
    ] },
  hell: { note: "hell: a blood sun, burnt city, black dead trees in red haze",
    pal: { top: [62, 10, 14], hor: [200, 50, 20], glow: [255, 110, 40], lit: [255, 140, 50] },
    layers: [
      { row: "orb", d: 1, base: 200, tint: [255, 120, 60], o: { at: 220, size: 80, rays: 4 }, mod: 0.98 },
      { row: "mountains", d: 0.9, base: 40, tint: [120, 30, 30], o: { h: 240, snow: false }, mod: 0.93 },
      { row: "city", d: 0.65, base: 30, tint: [70, 16, 16], o: { size: 170, winShare: 0.08, open: 0.3 }, mod: 0.7 },
      // a mid row of smaller dead trees (Evgeni 2026-12-13 on the SM test: "the part with the red is also slightly empty")
      { row: "trees", d: 0.52, base: 24, tint: [62, 14, 14], o: { kind: "dead", size: 115, gap: 0.65, open: 0.35, fill: false }, mod: 0.6 },
      { row: "trees", d: 0.35, base: 10, tint: [30, 6, 8], o: { kind: "dead", size: 165, gap: 0.7, rocks: true, open: 0.3 }, mod: 0.42 },
      { row: "specks", z: "B2", d: 0.25, base: 20, tint: [120, 30, 10], o: { gap: 50, band: 320, size: 7 }, mod: 0.35 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [70, 14, 8], o: { style: "lava" }, mod: 0.1 },
    ] },
  snow: { note: "winter: pale sky, snowy mountains, snow-capped pines",
    pal: { top: [110, 140, 190], hor: [225, 235, 250], glow: [255, 255, 255], lit: [250, 252, 255] },
    layers: [
      { row: "clouds", d: 0.95, base: 340, tint: [245, 248, 255], o: { size: 130 }, mod: 0.94 },
      { row: "mountains", d: 0.85, base: 40, tint: [120, 140, 180], o: { h: 230 }, mod: 0.92 },
      { row: "hills", d: 0.6, base: 40, tint: [200, 215, 235], o: { h: 70, trees: "pine", treeSize: 50, snow: true }, mod: 0.7 },
      { row: "trees", d: 0.5, base: 25, tint: [60, 100, 110], o: { kind: "pine", size: 110, gap: 0.75, snow: true, open: 0.5, fill: false }, mod: 0.6 },
      { row: "birds", d: 0.75, base: 270, tint: [70, 80, 100], o: { gap: 900 }, mod: 0.84 },
      { row: "props", d: 0.32, base: 12, tint: [60, 90, 100], o: { kinds: ["cottage", "fence", "sign"], gap: 800, snow: true }, mod: 0.4 },
      { row: "trees", d: 0.3, base: 10, tint: [30, 70, 70], o: { kind: "pine", size: 165, gap: 0.45, snow: true, rocks: true, open: 0.3 }, mod: 0.38 },
      { row: "specks", z: "B2", d: 0.2, base: 10, tint: [200, 210, 230], o: { gap: 55, band: 380, size: 5 }, mod: 0.32 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [130, 170, 200], o: { style: "ice" }, mod: 0.1 },
    ] },
};

// aerial perspective: the layer's colour pulled toward the horizon by its depth (far = pale and low contrast)
// A layer never goes near the hazards' black (tools/hazcontrast.js: LOOKALIKE within 60 of it, BLEND under 50 of luma apart
// behind a spike): its darkest tone (base - 0.15) keeps a luma of at least NEAR_LUMA, so the nearest silhouettes stay a dark
// colour, never hazard black.
// THE SCENERY STARTS ABOVE THE PLAY FLOOR (Evgeni 2026-12-13: "i dont like when my cube is above the trees, we need the deco line to
// start slightly up"): every base is lifted LIFT units over the level's floor (o.y overrides), so the cube runs in front of the
// scenery's foot, not over it
const LIFT = 45;
const NEAR_LUMA = 55, lumaOf = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
function layerColour(pal, Lr) {
  const c = mix(Lr.tint, pal.hor, Lr.fog ?? Math.min(0.9, Math.max(0.08, Math.pow(Lr.d, 1.6) * 0.95)));   // stronger haze far, a touch near
  for (let k = 0; k < 200; k += 2) { const t = c.map(q => Math.min(255, q + k)); if (lumaOf(t.map(q => Math.max(0, q - 38))) >= NEAR_LUMA) return t; }
  return c;
}

// pieces -> GD objects on one channel (tones as additive HSV value), polygons as right-triangle pairs with a bar under
// each seam (tools/triseams.js), disks 497, squares 211
function toObjects(pieces, o) {
  const tk = o.tk ?? 1, hsv = p => (p.t || p.hue) ? { 41: "1", 43: `${p.hue || 0}a1a${r3((p.t || 0) * (p.ch ? 1 : tk))}a0a1` } : {}, out = [];
  let zo = o.zo0 ?? 0;
  const put = (id, x, y, sx, sy, rot, fx, p, chOverride) => {
    const props = Object.assign({ 21: String(chOverride || o.ch), 24: String(o.z), 25: String(zo), 128: r3(sx), 129: r3(sy) }, hsv(p));
    if (o.groups && o.groups.length) props[57] = o.groups.join(".");
    out.push({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: +(((rot % 360) + 360) % 360).toFixed(2), flipX: !!fx, flipY: false, props });
  };
  for (const p of pieces) {
    const ch = p.ch === "lit" ? o.lit : p.ch === "glow" ? o.glow : p.ch === "ray" ? o.ray : null;
    if (p.k === "disk") put(497, p.x, p.y, p.w / 50, p.h / 50, 0, false, p, ch);
    else if (p.k === "rect") {   // wide flat rects in pieces of <= MAXW: GD culls an object by its centre, so a strip wider
      // than the view vanished whole once its centre left the screen (Evgeni on the lab in GD: "something is flashing")
      if (Math.abs(p.rot || 0) >= 1 || p.w <= MAXW) put(211, p.x, p.y, p.w / 30, p.h / 30, p.rot || 0, false, p, ch);
      else for (const [u, v] of tiles(p.x - p.w / 2, p.x + p.w / 2)) put(211, (u + v) / 2, p.y, (v - u) / 30, p.h / 30, 0, false, p, ch);
    }
    else if (p.k === "rt") {   // 693 unturned: right angle bottom-right; flipX -> bottom-left; turned 180 -> top-left
      const c = p.corner, fx = c === "bl" || c === "tr", rot = c === "tl" || c === "tr" ? 180 : 0;
      put(693, p.x, p.y, p.w / 30, p.h / 30, rot, fx, p, ch);
    }
    else if (p.k === "poly") {
      const pts = p.pts.map(([x, y]) => [x, -y]);
      for (const t of SV.triangulate(pts)) {
        const halves = SV.triToRight(t, [0, 0, 0], 1, 0.8);
        if (halves.length === 2 && o.seams !== false) {       // a bar along the shared leg: altitude foot H -> apex C
          const D = (P, Q) => Math.hypot(Q[0] - P[0], Q[1] - P[1]);
          let [A, B, C] = t; const ab = D(A, B), bc = D(B, C), ca = D(C, A);
          if (bc >= ab && bc >= ca) [A, B, C] = [B, C, A]; else if (ca >= ab && ca >= bc) [A, B, C] = [C, A, B];
          const ux = B[0] - A[0], uy = B[1] - A[1], k = ((C[0] - A[0]) * ux + (C[1] - A[1]) * uy) / (ux * ux + uy * uy);
          const H = [A[0] + k * ux, A[1] + k * uy], len = D(H, C), ang = Math.atan2(C[0] - H[0], -(C[1] - H[1])) * 180 / Math.PI;
          put(211, (H[0] + C[0]) / 2, -(H[1] + C[1]) / 2, Math.min(4, len * 0.3) / 30, len * 0.85 / 30, -ang, false, p, ch);
        }
        for (const s of halves) put(693, s.x, -s.y, s.w / 30, s.h / 30, s.rot, s.fx, p, ch);
      }
    }
    zo++;
  }
  return out;
}

// wide see-through gradients tile edge to edge, never overlapping (an overlap doubles the alpha: a light strip)
const MAXW = 150;   // widest piece we draw (tools/objopt.js merges squares up to the same 150: GD culls by centre)
// gradients (1293) narrower still: GD's laptop run 3 showed the sky gradient's last tile culled ~42 units before the view's right
// edge (the plain top colour showed there) while the opaque 150-wide cover tiles beside it were drawn
const GMAXW = 45;
const SKY_H = 380, SKY_STEP = 5, COVER_ROW = 50;   // the sky blends from the horizon up in rows, each step <= 5 RGB
// pieces on whole units, every one exactly max wide but the last: abutting pieces on fractional edges left hairline seams that
// ran as lines along the bottom while the layers scroll (GD run 2026-12-13, last station)
function tiles(a, b, max = MAXW) { a = Math.floor(a); b = Math.ceil(b); const out = []; for (let u = a; u < b; u += max) out.push([u, Math.min(b, u + max)]); return out; }

// A whole scene over the level stretch [x0, x1]: every layer laid out over the span it really scrolls (mod), one group per
// layer locked to the player's x from xLock (default x0 - 2 screens; never before ~250: tools/earlylock.js), a fog band at the
// foot of each layer with d >= 0.5, the sky (channel 1000) and channels. o: ch0 (first channel), g0 (first group), seed,
// screen (view width at the level's zoom, default 820 = zoom 0.7), fade: [xIn, xOut] the layers fade in / out there
// (alpha 1007; hidden from x fade[2], default -2 (a load trigger), until then; never hidden when it fades in within half a screen of the start) so scenes can follow each other, y (shift every base: a section higher up), mods: false = no parallax.
// Returns { objects, channels: {ch: {rgb, blend?, opacity?}}, sky: rgb, groups, count }.
function scene(name, x0, x1, o = {}) {
  const S = typeof name === "string" ? SCENES[name] : name; if (!S) throw new Error("bgart: no scene " + name);
  const R = rng(o.seed ?? 7), ch0 = o.ch0 ?? 520, g0 = o.g0 ?? 6100, W = o.screen ?? 820, dy = o.y ?? LIFT;
  const CH = { lit: ch0, glow: ch0 + 1, fog: ch0 + 2, ray: ch0 + 16 }, channels = {
    [CH.ray]: { rgb: S.pal.glow, blend: true, opacity: S.rays ?? 0.06 },
    [CH.lit]: { rgb: S.pal.lit }, [CH.glow]: { rgb: S.pal.glow, blend: true, opacity: 0.6 }, [CH.fog]: { rgb: S.pal.hor, opacity: 0.55 } };
  const objects = [], groups = [], FX = require("./effects.js"), T = FX.T, K = require("./scenekit.js");
  // a lock that would start in the first ~250 units starts as a load trigger instead (x -2): GD drew the layers a step off for one
  // frame where the lock engaged (laptop run 3: the trees jumped at 0.9 s, x 275), in view right after the start
  const xLock0 = o.xLock ?? x0 - 2 * W, xLock = xLock0 < 250 ? -2 : xLock0, Z = ["B5", "B5", "B4", "B4", "B3", "B3", "B3"];
  // the sky, locked like the farthest layer
  const gSky = g0; groups.push(gSky); channels[ch0 + 15] = { rgb: S.pal.hor };
  { const a = x0 - 0.98 * (x0 - xLock) - 0.75 * W, b = x1 - 0.98 * (x1 - xLock) + 0.75 * W;   // it barely scrolls: 3/4 of a view each side is room enough
    // THE SKY IS OPAQUE BANDS, NOT A GRADIENT OBJECT (laptop run 4, 2026-12-13: the 1293 gradient tiles were missing along the
    // view's left, right and top edges, a frame of slightly different sky; GD culls 1293 differently from 211). Rows (SKY_STEP)
    // units on ONE channel (the horizon colour), each row shifted to its own colour by exact additive HSV (h, s, v), even steps
    // (rows of 18 showed as stripes in the dusk sky's wide purple -> orange range); below: the horizon colour, above: the top colour. Tiles of MAXW (culled by centre).
    // FULLY OUR OWN (Evgeni 2026-12-13: "we should do full our own"): it covers the whole view height, GD's background never shows.
    const hsvOf = c => { const [r, g, bl] = c.map(q => q / 255), mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn;
      let h = 0; if (d) h = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4;
      return [h * 60, mx ? d / mx : 0, mx]; };
    const h0 = hsvOf(S.pal.hor), shift = c => { const q = hsvOf(c); let dh = q[0] - h0[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
      return `${Math.round(dh)}a${r3(q[1] - h0[1])}a${r3(q[2] - h0[2])}a1a1`; };
    // rows ABUT on whole units, never overlap: during a scene crossfade (alpha) an overlap doubled and every row edge showed as a
    // line, like blinds (laptop run 5)
    const band = (y0, y1, hsv) => { for (const [u, v] of tiles(a, b)) objects.push(K.obj(211, (u + v) / 2, (y0 + y1) / 2,
      { ch: ch0 + 15, z: "B5", zo: -4000, sx: (v - u) / 30, sy: (y1 - y0) / 30, groups: [gSky], hsv: hsv || undefined })); };
    // the cover's rows are short too (COVER_ROW): GD (and our renderer) cull by the CENTRE vertically as well, so a 150-tall row
    // whose centre sat over the view's top was dropped and left a strip of other sky along the top (laptop run 4)
    if (o.cover !== false) for (let y = dy - 160; y < dy - 10; y += COVER_ROW) band(y, Math.min(dy - 10, y + COVER_ROW), null);
    const top = dy + SKY_H, D = Math.max(...S.pal.hor.map((q, i) => Math.abs(q - S.pal.top[i])));
    // as few rows as keep each step <= SKY_STEP RGB (run 5: steps of 2-4 RGB were invisible; every row costs ~10 objects of lag)
    const n = Math.max(4, Math.ceil(D / SKY_STEP)), rowH = Math.ceil((SKY_H + 10) / n);
    for (let k = 0; k < n && dy - 10 + k * rowH < top; k++) { const t = (k + 0.5) / n; band(dy - 10 + k * rowH, Math.min(top, dy - 10 + (k + 1) * rowH), shift(mix(S.pal.hor, S.pal.top, t))); }
    if (o.cover !== false) for (let y = top; y < dy + 900; y += COVER_ROW) band(y, y + COVER_ROW, shift(S.pal.top));
    if (o.mods !== false) objects.push(T.lockPlayer(xLock, gSky, Math.max(1, (x1 - xLock) / 150 + 2), { modX: 0.98 })); }
  S.layers.forEach((Lr, i) => {
    const ch = ch0 + 3 + i, g = g0 + 1 + i, mod = o.mods === false ? 0 : Lr.mod, z = Lr.z || (Lr.row === "orb" ? "B4" : Z[Math.min(Z.length - 1, Math.round((1 - Lr.d) * 6))]);   // the orb's glow blends: GD draws blending under every plain object of its layer, so on B5 the sky cover hid its halo
    channels[ch] = { rgb: layerColour(S.pal, Lr) }; groups.push(g);
    // the stretch this layer's content needs: where it sits when the player is at x0 .. x1
    const a = x0 - mod * (x0 - xLock) - W, b = x1 - mod * (x1 - xLock) + W;
    const pieces = Lr.row === "orb" ? ROWS.orb(x0 - mod * (x0 - xLock), 0, Lr.base + dy, Lr.o || {}, R) : ROWS[Lr.row](a, b, Lr.base + dy, Lr.o || {}, R);
    // DEPTH (Evgeni 2026-12-13: "increase the 3d effect even more"; "softer at some places to make sure doesnt look like the
    // gameplay"): far layers keep a third of their shading (flat, hazy), the nearest keep most of it but never all
    const tk = Lr.tk ?? Math.max(0.35, 0.9 - Lr.d * 0.65);
    objects.push(...toObjects(pieces, { ch, lit: CH.lit, glow: CH.glow, ray: CH.ray, z: L[z], zo0: i * 400 - 3000, groups: [g], tk }));
    if (Lr.d >= 0.5 && ["hills", "mountains", "trees", "city"].includes(Lr.row)) {      // the fog band in front of a ground layer's foot (never birds / specks: a fog band at their height was a pale strip across the top of the sky)
      const fh = 40 + Lr.d * 80;
      for (const [u, v] of tiles(a, b, GMAXW)) objects.push(K.obj(1293, (u + v) / 2, Lr.base + dy + fh / 2 - 10, { ch: CH.fog, z, zo: i * 400 - 3000 + 390, sx: (v - u) / 15, sy: fh / 30, groups: [g] }));
    }
    if (mod > 0) objects.push(T.lockPlayer(xLock, g, Math.max(1, (x1 - xLock) / 150 + 2), { modX: mod }));
  });
  // a scene already in view at the level's start is never hidden: hide-at-start fired a frame late and then faded it in again,
  // a flash right after the start (Evgeni, laptop run 2026-12-13: "small flash ... a bit after i enter the oak trees")
  if (o.fade) for (const g of groups) { const xin = o.fade[0] - W * 0.6;
    if (xin > W / 2) objects.push(K.alpha(o.fade[2] ?? -2, g, 0, 0), K.alpha(xin, g, 1, 0.6));
    objects.push(K.alpha(o.fade[1], g, 0, 0.6)); }
  const count = objects.filter(q => ![901, 1007].includes(q.id)).length;
  return { objects, channels, sky: S.pal.top, horizon: S.pal.hor, groups, count, note: S.note };
}

module.exports = { E, ROWS, SCENES, scene, toObjects, layerColour, rng };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "list" || !a.length) {
    const R = rng(3);
    console.log("elements (pieces -> objects):");
    for (const k of Object.keys(E)) { const p = E[k](0, 0, 100, R, {}); console.log(`  ${k.padEnd(9)} ${toObjects(p, { ch: 1, z: -5 }).length} objects`); }
    console.log("scenes (objects over a 60-block section, parallax on):");
    for (const [k, S] of Object.entries(SCENES)) console.log(`  ${k.padEnd(8)} ${String(scene(k, 1000, 2800).count).padStart(5)}  ${S.note}`);
  }
}
