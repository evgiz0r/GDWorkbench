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
const L = { B5: -5, B4: -3, B3: -1, B2: 1, B1: 3 };
function rng(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const hsvOf = c => { const [r, g, bl] = c.map(q => q / 255), mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4;
  return [((h * 60) + 360) % 360, mx ? d / mx : 0, mx]; };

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

// DETAIL (Evgeni 2026-12-14: "we need the detail to match, cant have just 1 big circle for something, when other details are
// small"; "missing some 3d on the flat buildings"): a box's far side and top, drawn BEHIND its face (push first), light from the
// left: the side goes right and up by depth d (darker), the top is a lit sliver. xform mirrors it with the light.
const box3d = (x, y, w, h, d, o = {}) => [poly([[x + w / 2, y], [x + w / 2 + d, y + d * 0.55], [x + w / 2 + d, y + h + d * 0.55], [x + w / 2, y + h]], -0.16, o),
  poly([[x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2 + d, y + h + d * 0.55], [x - w / 2 + d, y + h + d * 0.55]], 0.1, o)];
// an ellipse that is never a plain circle: stretched and turned a little by R (blobs, puffs, pads)
const oval = (x, y, r, t, R, o = {}) => disk(x, y, r * (0.92 + R() * 0.22), t, Object.assign({ ry: r * (0.72 + R() * 0.24), rot: (R() - 0.5) * 50 }, o));

// ---------------------------------------------------------------- light and shape transforms (Evgeni 2026-12-14, fixes 1 + 2)
// LIGHT FIRST: every element is drawn lit from the LEFT (lit edge left, shade and cast shadow right). A scene whose light (sun,
// moon, glow) stands on the right mirrors each element about its own foot, so ONE light direction holds across the whole scene.
// BETTER SHAPES: an element may lean (degrees clockwise, about its foot) and every row picks variants so no two neighbours match.
let LIGHT = -1;                                  // -1 light from the left, +1 from the right (set by scene())
// DETAIL FOLLOWS DEPTH (Evgeni 2026-12-14, his reference picture's concepts: "a busy foreground against a quiet, soft background";
// "one detailed focal set piece in front of simple clumped shapes"): scene() sets DEPTH = the row's d before drawing it and FOCUS
// on the focal row. texture() puts DETAIL x detailAt() marks: full near, none past d 0.75 (far rows stay simple clumped shapes),
// x1.6 on the focal piece. tools/bgjudge.js BUSYFAR checks the result.
let DEPTH = 0, FOCUS = false;
const detailAt = () => FOCUS ? 1.6 : Math.max(0, Math.min(1, (0.75 - DEPTH) / 0.4));
function xform(pieces, ox, oy, t = {}) {
  const m = !!t.mirror, lean = t.lean || 0; if (!m && !lean) return pieces;
  const a = -lean * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const P = (x, y) => { let dx = x - ox; if (m) dx = -dx; const dy = y - oy; return [ox + dx * c - dy * s, oy + dx * s + dy * c]; };
  const FLIP = { bl: "br", br: "bl", tl: "tr", tr: "tl" };
  return pieces.map(p => { const q = Object.assign({}, p);
    if (p.k === "poly") q.pts = p.pts.map(([x, y]) => P(x, y));
    else { [q.x, q.y] = P(p.x, p.y); q.rot = (m ? -(p.rot || 0) : (p.rot || 0)) + lean; if (p.k === "rt" && m) q.corner = FLIP[p.corner]; }
    return q; });
}
// an element drawn in the scene's light, with a lean and a variant: el(kind, x, y, s, R, o)
// A FOOT SKIRT (Evgeni 2026-12-14: "some objects are in the air. their bottom is in a lake or just air"): a standing piece in a row
// with no ground of its own drifts over farther rows at another parallax rate, so its foot ends up over sky or water. The skirt is
// its own darker base from the foot straight down 200 units (behind the play floor and the under row), as wide as its foot, so
// whatever slides behind it, it stands on something. tools/bgjudge.js "FLOAT" checks every standing row.
function skirt(ps, y, o = {}) { let a = Infinity, b = -Infinity;
  for (const p of ps) { const pts = p.k === "poly" ? p.pts : [[p.x - p.w / 2, p.y - p.h / 2], [p.x + p.w / 2, p.y - p.h / 2]];
    for (const [px, py] of pts) if (py < y + 18) { a = Math.min(a, px); b = Math.max(b, px); } }
  if (!(b > a)) return [];
  const w = b - a, h = o.skirtHsv || {}; return [rect((a + b) / 2, y - 100, w * 0.92, 200, o.skirtT ?? -0.16, h), rect((a + b) / 2, y - 3, w * 0.98, 6, (o.skirtT ?? -0.16) + 0.08, h)]; }
const FLY = new Set(["island", "boat", "cloud", "orb", "bird", "fish"]);   // kinds that float by nature: no base under them (a grey slab hung under the sky islands)
const standing = (ps, y, o, k) => o.skirt === false || FLY.has(k || o.kind) ? ps : [...skirt(ps, y, o), ...ps];
// FEET: while a recorder is set (tools/bgjudge.js floats), every element placed records its foot, so a check can see what it stands on
let FEET = null;
function feet(arr) { FEET = arr; }
// FAR IS SIMPLE (Evgeni 2026-12-14, his reference's quiet background): on a row at d >= FAR_D an element keeps only its shapes;
// body pieces under (FAR_MIN x size)^2 -- bark lines, ticks, rivets, small leaf clumps -- are dropped (lost in the haze anyway).
// Light-channel pieces (lit windows, glints) stay: far lights are what a far skyline is.
const FAR_D = 0.75, FAR_MIN = 0.1;
const simple = (ps, s) => DEPTH < FAR_D || FOCUS ? ps : ps.filter(p => p.ch || areaOf(p) >= (FAR_MIN * s) ** 2);
function el(k, x, y, s, R, o = {}) { if (FEET) FEET.push({ k, x, y, s }); return xform(simple(texture(k, E[k](x, y, s, R, o), R), s), x, y, { mirror: LIGHT > 0, lean: o.lean }); }
// DETAIL MATCHES (Evgeni 2026-12-14: "cant have just 1 big circle for something, when other details are small"; "the big crude
// objects without details are meh"): a piece that is a big share of its element (BIG_SHARE of the element's drawn area) gets a
// texture of small marks inside it, DETAIL marks per 10k units^2, in the element's own kind of mark (TEXTURE): lit marks on the
// light (left) half, dark ones on the shade half. tools/bgjudge.js "BLOB" checks every element against the same numbers.
const BIG_SHARE = 0.3, DETAIL = 5;
const TEXTURE = { rock: "crack", volcano: "crack", ledge: "crack", stalagmite: "band", drip: "band", arch: "band", island: "crack", wreck: "plank",
  boat: "plank", pier: "plank", sign: "plank", cottage: "plank", tank: "rivet", factory: "rivet", cooltower: "band", building: "rivet", windmill: "plank",
  coral: "speck", cactus: "speck", bush: "leaf", round: "leaf", poplar: "leaf", cloud: "puff", lighthouse: "band", chain: "rivet" };
const areaOf = p => p.k === "poly" ? Math.abs(p.pts.reduce((a, q, i) => { const r = p.pts[(i + 1) % p.pts.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2
  : p.k === "disk" ? Math.PI * p.w * p.h / 4 : p.k === "rt" ? p.w * p.h / 2 : p.w * p.h;
function inside(p, X, Y) {
  if (p.k === "poly") { let c = false; for (let i = 0, j = p.pts.length - 1; i < p.pts.length; j = i++) { const [xi, yi] = p.pts[i], [xj, yj] = p.pts[j];
    if ((yi > Y) !== (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) c = !c; } return c; }
  const a = -(p.rot || 0) * Math.PI / 180, dx = X - p.x, dy = Y - p.y, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
  if (p.k === "disk") return (u / (p.w / 2)) ** 2 + (v / (p.h / 2)) ** 2 < 0.8;
  if (p.k === "rt") { const fx = (u + p.w / 2) / p.w, fy = (v + p.h / 2) / p.h, c = p.corner; return Math.abs(u) < p.w * 0.45 && Math.abs(v) < p.h * 0.45 &&
    (c === "br" ? fy < fx : c === "bl" ? fy < 1 - fx : c === "tr" ? fy > 1 - fx : fy > fx) && Math.abs(fy - (c === "br" || c === "tl" ? fx : 1 - fx)) > 0.12; }
  return Math.abs(u) < p.w * 0.44 && Math.abs(v) < p.h * 0.44;
}
function texture(k, ps, R) {
  const kind = TEXTURE[k]; if (!kind || !detailAt()) return ps;
  const body = ps.filter(p => !p.ch), tot = body.reduce((a, p) => a + areaOf(p), 0); if (!tot) return ps;
  const out = ps.slice();
  for (const p of body) { const A = areaOf(p); if (p.k === "rt" || A < BIG_SHARE * tot || A < 1500) continue;
    const xs = p.k === "poly" ? p.pts.map(q => q[0]) : [p.x - p.w / 2, p.x + p.w / 2], ys = p.k === "poly" ? p.pts.map(q => q[1]) : [p.y - p.h / 2, p.y + p.h / 2];
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, sz = Math.sqrt(A);
    const n = Math.round(A / 10000 * DETAIL * detailAt()), o = { hue: p.hue, sat: p.sat };
    for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) { const X = x0 + R() * (x1 - x0), Y = y0 + R() * (y1 - y0); if (!inside(p, X, Y)) continue; i++;
      const lit = X < cx, t = (p.t || 0) + (lit ? 0.07 : -0.07), m = sz * (0.035 + R() * 0.035);
      if (kind === "crack") out.push(rect(X, Y, m * 1.8, Math.max(2, m * 0.18), (p.t || 0) - 0.1, Object.assign({ rot: (R() - 0.5) * 70 }, o)), rect(X + m * 0.7, Y - m * 0.3, m * 0.9, Math.max(2, m * 0.15), (p.t || 0) - 0.1, Object.assign({ rot: 40 + R() * 40 }, o)));
      else if (kind === "band") out.push(rect(X, Y, m * 3, Math.max(2, m * 0.2), t, Object.assign({ rot: (R() - 0.5) * 8 }, o)));
      else if (kind === "plank") out.push(rect(X, Y, m * 2.6, Math.max(1.5, m * 0.12), (p.t || 0) - 0.08, Object.assign({ rot: p.rot || 0 }, o)));
      else if (kind === "rivet") out.push(disk(X, Y, Math.max(2, m * 0.25), t, o));
      else if (kind === "leaf") out.push(disk(X, Y, m * 0.9, t, Object.assign({ ry: m * 0.45, rot: (R() - 0.5) * 90 }, o)));
      else if (kind === "puff") out.push(disk(X, Y, m * 1.3, (p.t || 0) + (lit ? 0.05 : -0.04), Object.assign({ ry: m * 0.7 }, o)));
      else out.push(disk(X, Y, m * 0.45, t, Object.assign({ ry: m * 0.3, rot: (R() - 0.5) * 60 }, o))); } }
  return out;
}
// variants: a picker per row that never gives the same variant twice running
function vpick(R, n) { let last = -1; return () => { let v = Math.floor(R() * n); if (n > 1 && v === last) v = (v + 1 + Math.floor(R() * (n - 1))) % n; return (last = v); }; }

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
    // variants (o.v): 0 ball, 1 oak (wide, flat crown, higher), 2 tall oval, 3 two crowns
    const v = o.v ?? 0, kx = [1, 1.55, 0.72, 1.25][v % 4], ky = [1, 0.62, 1.35, 0.85][v % 4];
    const cy = y + s * [0.66, 0.74, 0.7, 0.64][v % 4], n = 6 + Math.floor(R() * 4), blobs = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R() * 0.5, d = s * (0.14 + R() * 0.08), side = v % 4 === 3 ? (i % 2 ? 1 : -1) * s * 0.16 : 0;
      blobs.push([x + Math.cos(a) * d * 1.2 * kx + side, cy + Math.sin(a) * d * 0.9 * ky + (side > 0 ? -s * 0.06 : 0), s * (0.17 + R() * 0.08) * (v % 4 === 1 ? 1.1 : 1)]); }
    // the sun's rim (upper left): a lighter disk of its own colour behind the canopy, peeking out at the lit edge (a glow on the
    // light channel read as snow caps)
    if (s >= 90) out.push(disk(x - s * 0.06, cy + s * 0.05, s * 0.32, 0.22));
    for (const [bx, by, br] of blobs) out.push(oval(bx + br * 0.15, by - br * 0.2, br, -0.12, R));
    out.push(oval(x, cy, s * 0.22, 0, R, { ry: s * 0.2 * ky }));
    for (const [bx, by, br] of blobs) out.push(oval(bx, by, br * 0.92, 0, R));
    for (const [bx, by, br] of blobs.filter(b => b[0] <= x + s * 0.05 && b[1] >= cy - s * 0.02)) out.push(disk(bx - br * 0.18, by + br * 0.2, br * 0.55, 0.08));
    // leaf texture: a few small dark clumps low right and light ones up left, so the canopy is not one flat blob
    for (let k = 0, m = 6 + Math.floor(R() * 5); k < m; k++) { const a = R() * Math.PI * 2, d = s * 0.2 * Math.sqrt(R()), lx = x + Math.cos(a) * d * 1.2, ly = cy + Math.sin(a) * d;
      out.push(oval(lx, ly, s * (0.03 + R() * 0.03), lx > x || ly < cy ? -0.09 : 0.1, R)); }
    // fruit (Evgeni 2026-12-13: "i want some more details. fruit, birds, some signs"): a few small red / orange dots with a lit
    // spot, on some trees only, by hue shift on the layer's own channel
    if (o.fruit && R() < o.fruit) for (let k = 0, m = 3 + Math.floor(R() * 4); k < m; k++) { const a = R() * Math.PI * 2, d = s * 0.22 * Math.sqrt(R()),
      fx = x + Math.cos(a) * d * 1.2, fy = cy + Math.sin(a) * d * 0.9, r = Math.max(4, s * 0.04);
      out.push(disk(fx, fy, r, 0.12, { hue: o.fruitHue ?? -125 }), disk(fx - r * 0.3, fy + r * 0.3, r * 0.35, 0.3, { hue: o.fruitHue ?? -125 })); }
    return out;
  },
  // a FACETED tree (Evgeni 2026-12-14, his reference's "simple clumped shapes"): the crown is 3-4 low-poly clumps, each an
  // irregular pentagon cut into facets from a peak set toward the light; each facet's tone from its facing (lit up-left, shade
  // down-right), back clumps a step darker. Reads as a 3D lump in few pieces; no texture needed (the facets are the detail).
  facet(x, y, s, R, o = {}) {
    const out = [...trunk(x, y, s * 0.1, s * 0.46, -0.12, R)], v = (o.v ?? 0) % 4;
    const kx = [1, 1.3, 0.78, 1.12][v], ky = [1, 0.8, 1.25, 0.95][v], cy = y + s * 0.6 * (v === 2 ? 1.08 : 1);
    // back clumps first (left, right, top), the big middle one last in front; each sits on the trunk's top, overlapping
    const cl = [[x - s * 0.2 * kx, cy - s * 0.03, s * (0.18 + R() * 0.04), 4, -0.04], [x + s * 0.2 * kx, cy - s * 0.05, s * (0.17 + R() * 0.04), 4, -0.06],
      [x - s * 0.04, cy + s * 0.17 * ky, s * (0.19 + R() * 0.04), 5, -0.02], [x + s * 0.02, cy + s * 0.01, s * 0.25, 6, 0]];
    for (const [cx, cy2, r, m, back] of cl) { const ph = R() * 1.2, pts = [];
      for (let k = 0; k < m; k++) { const a = ph + k * 2 * Math.PI / m, rr = r * (0.88 + R() * 0.24); pts.push([cx + Math.cos(a) * rr * kx, cy2 + Math.sin(a) * rr * 0.86 * ky]); }
      const pk = [cx - r * 0.25, cy2 + r * 0.22];                                             // the clump's peak leans to the light
      out.push(rect(cx, cy2, r * 1.2 * kx, r * 1.1 * ky, back - 0.03));                    // a square under the facets: their soft edges show it, not the sky (tools/triseams.js)
      for (let k = 0; k < m; k++) { const P = pts[k], Q = pts[(k + 1) % m], mid = Math.atan2((P[1] + Q[1]) / 2 - cy2, (P[0] + Q[0]) / 2 - cx);
        out.push(poly([pk, P, Q], back + 0.12 * Math.cos(mid - Math.PI * 0.75) + (R() - 0.5) * 0.03, { noSeam: true })); } }   // small facets: no seam bar (tools/triseams.js is about big faces)
    return out;
  },
  // a pine: trunk, 3-4 tiers of triangles getting narrower up; the left half of each tier lit
  pine(x, y, s, R, o = {}) {
    // variants (o.v): 0 spruce, 1 slim (more, narrower tiers), 2 wide fir, 3 ragged (uneven tiers, a bare tip)
    const v = (o.v ?? 0) % 4, wf = [1, 0.72, 1.3, 0.95][v], out = [...trunk(x, y, s * 0.08, s * 0.17, -0.15, R, { min: 15 })];
    const tiers = [3 + (R() < 0.5 ? 1 : 0), 5, 3, 4][v];
    if (v === 3) out.push(rect(x, y + s * 0.95, Math.max(3, s * 0.02), s * 0.18, -0.1));
    for (let i = 0; i < tiers; i++) {
      const f = i / tiers, w = s * (0.52 - f * 0.3) * (v === 3 ? 0.75 + R() * 0.5 : 0.9 + R() * 0.2) * wf, b = y + s * (0.12 + f * 0.62), top = b + s * (0.42 - f * 0.08) * (v === 1 ? 0.8 : 1);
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
    const out = [...trunk(x, y, s * 0.06, s * 0.14, -0.15, R, { roots: false }), disk(x + s * 0.02, y + s * 0.5, s * 0.13, -0.1, { ry: s * 0.38 })];
    for (let k = 0; k < 7; k++) { const f = k / 6, yy = y + s * (0.2 + f * 0.62), r = s * (0.11 - Math.abs(f - 0.4) * 0.07);
      out.push(oval(x + (k % 2 ? 1 : -1) * s * 0.03, yy, r, k % 2 ? -0.04 : 0.03, R, { ry: r * 0.8 }), oval(x - s * 0.03, yy + r * 0.3, r * 0.4, 0.1, R)); }
    return out;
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
  // variants (o.v): 0 cumulus, 1 long stratus (wide, flat, many small puffs), 2 a tall tower, 3 a small puff
  cloud(x, y, s, R, o = {}) {
    const v = (o.v ?? 0) % 4, out = [], n = [4 + Math.floor(R() * 4), 8 + Math.floor(R() * 3), 5, 3][v], puffs = [], wx = [1.3, 2.4, 0.9, 0.7][v], hy = [1, 0.55, 1.5, 0.8][v];
    for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : i / (n - 1) - 0.5, r = s * (0.32 - Math.abs(u) * 0.3) * (0.8 + R() * 0.4) * hy;
      puffs.push([x + u * s * wx, y + r * 0.55 + (v === 2 ? (0.5 - Math.abs(u)) * s * 0.3 : 0), r]); }
    if (v === 1) { out.push(disk(x, y + s * 0.02, s * 1.2, -0.1, { ry: s * 0.07 })); }
    else out.push(disk(x, y, s * 0.68 * wx / 1.3, -0.12, { ry: s * 0.13 }));                          // the flat grey base
    for (const [px, py, r] of puffs) out.push(disk(px + r * 0.12, py - r * 0.12, r, -0.08));
    for (const [px, py, r] of puffs) out.push(disk(px, py + r * 0.05, r * 0.9, 0));
    for (const [px, py, r] of puffs.slice(0, Math.ceil(n / 2))) out.push(disk(px - r * 0.2, py + r * 0.28, r * 0.5, 0.08));
    return out;
  },
  // a building: body with a shaded right side, a roof by kind, a few lit windows (scene channel "lit")
  building(x, y, s, R, o = {}) {
    const w = s * (0.35 + R() * 0.35), h = s * (0.6 + R() * 1.1), top = y + h, out = [...box3d(x, y, w, h, w * 0.22), rect(x, y + h / 2, w, h, 0), rect(x + w * 0.38, y + h / 2, w * 0.24, h, -0.08)];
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
      { const wx = x - w / 2 + (i + 0.5) * w / cols, wy = y + (j + 0.6) * h / rows, ww = Math.min(w / cols * 0.5, s * 0.05), wh = Math.min(h / rows * 0.45, s * 0.07);
        out.push(rect(wx, wy, ww, wh, R() < 0.3 ? -0.2 : 0, { ch: "lit" }), rect(wx, wy - wh * 0.62, ww * 1.3, Math.max(2, wh * 0.14), 0.08));
        if (ww > 7) out.push(rect(wx, wy, Math.max(1.5, ww * 0.1), wh, -0.1)); }
    }
    return out;
  },
  // a grass tuft: 2-3 thin blades (right triangles) leaning out
  tuft(x, y, s, R) { const out = [], n = 2 + (R() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const w = s * (0.12 + R() * 0.08), h = s * (0.55 + R() * 0.45), bx = x + (i - (n - 1) / 2) * s * 0.18;
      out.push(rt(bx - (i % 2 ? 0 : w), y - 2, w, h, i % 2 ? "bl" : "br", i % 2 ? -0.05 : 0.05)); }
    return out; },
  // a rock: a flat disk, a darker foot right, a lit cap up-left
  rock(x, y, s, R, o = {}) { const r = s * (0.5 + R() * 0.3);
    if ((o.v ?? 0) % 3 === 1) return [poly([[x - r, y], [x + r * 0.9, y], [x + r * 0.5, y + r * 0.7], [x - r * 0.3, y + r * 0.85]], 0),   // a boulder with a flat lit face
      poly([[x + r * 0.15, y + r * 0.8], [x + r * 0.5, y + r * 0.7], [x + r * 0.9, y], [x + r * 0.3, y]], -0.1), rt(x - r * 0.3, y + r * 0.5, r * 0.45, r * 0.35, "br", 0.08)];
    if ((o.v ?? 0) % 3 === 2) return [disk(x + r * 0.35, y + r * 0.2, r * 0.5, -0.1, { ry: r * 0.35 }), disk(x - r * 0.2, y + r * 0.3, r * 0.65, 0, { ry: r * 0.45 }), disk(x - r * 0.4, y + r * 0.5, r * 0.25, 0.08, { ry: r * 0.12 })];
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
  // ---- NEW SCENE PIECES (Evgeni 2026-12-14: "all scenes": beach, canyon, underwater, cave, skyislands, factory)
  // a palm: a curved ringed trunk leaning off its foot, 6-8 fronds as drooping leaf pairs, coconuts
  palm(x, y, s, R) {
    const out = [disk(x + s * 0.16, y + 1, s * 0.22, -0.14, { ry: 4 })], n = 7, curve = (12 + R() * 16) * Math.PI / 180;
    let px = x, py = y, a = Math.PI / 2;
    for (let i = 0; i < n; i++) { const L = s * 0.13, w = s * (0.075 - i * 0.004), ex = px + Math.cos(a) * L, ey = py + Math.sin(a) * L;
      out.push(rect((px + ex) / 2, (py + ey) / 2, w, L + 3, i % 2 ? -0.02 : 0, { rot: -a * 180 / Math.PI + 90 }));
      out.push(rect((px + ex) / 2 - w * 0.25, (py + ey) / 2, w * 0.22, L * 0.9, 0.06, { rot: -a * 180 / Math.PI + 90 }));
      px = ex; py = ey; a -= curve / n; }
    // a frond: a bending rib, leaflets along both sides getting shorter to the tip (not two big ovals)
    const leaf = (ang, L, t) => { const o2 = [], bend = (ang > 90 ? 1 : -1) * 0.5, n2 = 9; let qx = px, qy = py, a2 = ang * Math.PI / 180;
      for (let i = 0; i < n2; i++) { const seg = L / n2, ex = qx + Math.cos(a2) * seg, ey = qy + Math.sin(a2) * seg, deg = a2 * 180 / Math.PI;
        o2.push(rect((qx + ex) / 2, (qy + ey) / 2, seg + 1, Math.max(2, s * 0.014), t - 0.06, { rot: -deg }));
        const ll = L * 0.3 * (1 - i / n2 * 0.65);
        for (const sd of [-1, 1]) { const la = a2 + sd * 0.9 - bend * 0.35, lx = (qx + ex) / 2 + Math.cos(la) * ll * 0.45, ly = (qy + ey) / 2 + Math.sin(la) * ll * 0.45;
          o2.push(disk(lx, ly - ll * 0.08, ll * 0.52, t + (sd < 0 ? 0.04 : -0.03), { ry: Math.max(2, ll * 0.13), rot: -la * 180 / Math.PI })); }
        qx = ex; qy = ey; a2 += bend * 0.12 * (ang > 90 ? 1 : -1) * -1 - 0.06 * Math.sign(Math.cos(a2)) * -1; }
      return o2; };
    for (const [ang, t] of [[205, -0.1], [-25, -0.1], [160, 0.02], [20, -0.06], [130, 0.06], [55, -0.02], [92, 0.04]]) out.push(...leaf(ang + (R() - 0.5) * 14, s * (0.55 + R() * 0.2), t));
    for (let k = 0; k < 3; k++) out.push(disk(px + (k - 1) * s * 0.035, py - s * 0.03, s * 0.03, -0.2, { hue: -40 }));
    return out; },
  // a sailing boat far out: hull, mast, a lit sail
  boat(x, y, s, R) { return [poly([[x - s * 0.5, y + s * 0.12], [x + s * 0.5, y + s * 0.12], [x + s * 0.36, y], [x - s * 0.36, y]], -0.08),
    rect(x, y + s * 0.5, Math.max(2, s * 0.03), s * 0.76, -0.05), rt(x - s * 0.36, y + s * 0.18, s * 0.34, s * 0.62, "br", 0.2, { ch: "lit" }), rt(x + s * 0.02, y + s * 0.18, s * 0.24, s * 0.48, "bl", 0.05, { ch: "lit" })]; },
  // a wooden pier into the water: a deck on posts, a rail, a lamp at its end
  pier(x, y, s, R) { const w = s * 2.2, h = { hue: -95 }, out = [rect(x + w / 2, y + s * 0.22, w, s * 0.06, 0.04, h), rect(x + w / 2, y + s * 0.185, w, s * 0.02, -0.12, h)];
    for (let px = x + 8; px < x + w; px += s * 0.32) out.push(rect(px, y + s * 0.08, Math.max(4, s * 0.04), s * 0.26, -0.1, h), rect(px, y + s * 0.33, Math.max(3, s * 0.025), s * 0.2, -0.04, h));
    out.push(rect(x + w / 2, y + s * 0.4, w, Math.max(2, s * 0.02), 0, h), ...E.lamp(x + w - 10, y + s * 0.25, s * 0.6, R));
    return out; },
  // a lighthouse: a tapered striped tower, a gallery, the lit lamp room with its glow and two long soft beams
  lighthouse(x, y, s, R) { const b = s * 0.17, t = s * 0.1, H = s * 1.1, out = [];
    for (let k = 0; k < 5; k++) { const y0 = y + H * k / 5, y1 = y + H * (k + 1) / 5, w0 = b + (t - b) * k / 5, w1 = b + (t - b) * (k + 1) / 5;
      out.push(poly([[x - w0, y0], [x + w0, y0], [x + w1, y1], [x - w1, y1]], k % 2 ? 0.02 : 0, k % 2 ? {} : { hue: -150 }));
      out.push(poly([[x + w0 * 0.3, y0], [x + w0, y0], [x + w1, y1], [x + w1 * 0.3, y1]], -0.12, k % 2 ? {} : { hue: -150 })); }
    out.push(rect(x, y + H + 4, t * 2.6, 8, -0.1), rect(x, y + H + s * 0.1, t * 1.5, s * 0.14, 0, { ch: "lit" }), ...peak(x, y + H + s * 0.17, t * 2.2, s * 0.13, 0.02, -0.1, { hue: -150 }),
      disk(x, y + H + s * 0.1, s * 0.28, -0.45, { ch: "glow" }));
    for (const d of [-1, 1]) for (let k = 0; k < 3; k++) out.push(rect(x + d * (s * 0.2 + k * 130 + 65), y + H + s * 0.1 + k * 6, 130, s * 0.07 + k * 12, 0, { ch: "ray", rot: d * -3 }));
    return out; },
  // a cactus: v0 saguaro with arms, 1 barrel, 2 prickly pear, 3 a young saguaro
  cactus(x, y, s, R, o = {}) { const v = (o.v ?? 0) % 4, out = [], w = s * 0.13;
    // spines: tiny light ticks in pairs down each rib; flowers: a few small petals and a centre, by hue shift
    const spines = (cx, y0, h, ww) => { for (let yy = y0 + h * 0.08; yy < y0 + h * 0.95; yy += Math.max(7, h * 0.09)) for (const dx of [-0.32, 0, 0.32]) if (R() < 0.7) out.push(rect(cx + dx * ww, yy + (R() - 0.5) * 3, Math.max(2, ww * 0.1), 2, 0.22)); };
    const flower = (fx, fy, r) => { for (let k = 0; k < 5; k++) { const a = k * 72 * Math.PI / 180; out.push(disk(fx + Math.cos(a) * r * 0.55, fy + Math.sin(a) * r * 0.55, r * 0.5, 0.12, { ry: r * 0.3, rot: -k * 72, hue: 160 })); }
      out.push(disk(fx, fy, r * 0.35, 0.3, { hue: -150 })); };
    const stem = (cx, y0, h, ww) => { out.push(rect(cx, y0 + h / 2, ww, h, 0), disk(cx, y0 + h, ww / 2, 0, { ry: ww * 0.42 }));
      for (const [dx, t] of [[-0.36, 0.1], [-0.12, 0.03], [0.12, -0.05], [0.36, -0.12]]) out.push(rect(cx + dx * ww, y0 + h * 0.5, ww * 0.16, h * 0.96, t));   // ribs, lit to shade
      out.push(disk(cx - ww * 0.15, y0 + h - ww * 0.05, ww * 0.18, 0.12, { ry: ww * 0.12 })); spines(cx, y0, h, ww); };
    if (v === 1) { const r = s * 0.2; out.push(disk(x, y + r * 0.8, r, -0.04, { ry: r * 0.85 }));                           // barrel: stretched ribs side by side
      for (let k = -3; k <= 3; k++) out.push(disk(x + k * r * 0.27, y + r * 0.8, r * 0.17 * (1 - Math.abs(k) * 0.08), 0.1 - (k + 3) * 0.035, { ry: r * 0.8 * (1 - Math.abs(k) * 0.1) }));
      for (let k = -3; k <= 3; k++) for (let j = 0; j < 4; j++) if (R() < 0.6) out.push(rect(x + k * r * 0.27, y + r * (0.3 + j * 0.3), 2, 2, 0.25));
      flower(x - r * 0.15, y + r * 1.6, r * 0.22); if (R() < 0.6) flower(x + r * 0.3, y + r * 1.5, r * 0.16); return out; }
    if (v === 2) { for (const [dx, dy, r] of [[0, 0.17, 0.2], [-0.13, 0.4, 0.15], [0.12, 0.42, 0.14], [0.01, 0.58, 0.12], [-0.21, 0.56, 0.09]]   /* pads overlap: each grows out of the one below (separate blobs read as floating: laptop run 3) */) {   // prickly pear pads: stretched, a rim, dotted
        const px = x + dx * s, py = y + dy * s, rr = r * s, rot = dx * 120 + (R() - 0.5) * 20;
        out.push(disk(px + rr * 0.08, py - rr * 0.06, rr, -0.1, { ry: rr * 0.72, rot }), disk(px, py, rr * 0.9, dx < 0 ? 0.05 : -0.03, { ry: rr * 0.64, rot }), disk(px - rr * 0.25, py + rr * 0.2, rr * 0.35, 0.12, { ry: rr * 0.18, rot }));
        for (let k = 0; k < 6; k++) { const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.6; out.push(rect(px + Math.cos(a) * rr * d, py + Math.sin(a) * rr * d * 0.6, 2.5, 2.5, 0.24)); }
        if (R() < 0.35) flower(px + rr * 0.5, py + rr * 0.55, rr * 0.22); }
      return out; }
    const H = s * (v === 3 ? 0.5 : 0.85); stem(x, y, H, w);
    if (v === 0) for (const d of [-1, 1]) if (R() < 0.85) { const ay = y + H * (0.35 + R() * 0.25), ah = H * (0.25 + R() * 0.2), ax = x + d * w * 1.25;
      out.push(rect(x + d * w * 0.7, ay, w * 1.1, w * 0.7, 0), disk(x + d * w * 1.25, ay, w * 0.4, 0, { ry: w * 0.35 })); stem(ax, ay - w * 0.3, ah, w * 0.8); }
    if (R() < 0.5) flower(x, y + H + w * 0.35, w * 0.3);
    return out; },
  // tall kelp: a swaying stalk of short segments, leaves alternating sides, a holdfast
  kelp(x, y, s, R) { const out = [disk(x, y + 3, s * 0.06, -0.1, { ry: s * 0.03 })]; let px = x, py = y, a = 90 + (R() - 0.5) * 10;
    for (let i = 0; i < 9; i++) { const L = s * 0.11, r = a * Math.PI / 180, ex = px + Math.cos(r) * L, ey = py + Math.sin(r) * L;
      out.push(rect((px + ex) / 2, (py + ey) / 2, L + 1, Math.max(3, s * 0.022), -0.04, { rot: -a + 90 }));
      const side = i % 2 ? 1 : -1, la = a + side * 50, lr = la * Math.PI / 180;
      out.push(disk(ex + Math.cos(lr) * s * 0.06, ey + Math.sin(lr) * s * 0.06, s * 0.075, side < 0 ? 0.06 : -0.05, { ry: s * 0.025, rot: -la }));
      px = ex; py = ey; a += (i % 2 ? 1 : -1) * (8 + R() * 8); }
    return out; },
  // coral: v0 branching (thick forks with round tips), 1 sea fan, 2 brain, 3 tubes
  coral(x, y, s, R, o = {}) { const v = (o.v ?? 0) % 4, out = [];
    if (v === 1) { out.push(rect(x, y + s * 0.08, s * 0.05, s * 0.16, -0.1), disk(x, y + s * 0.42, s * 0.34, 0, { ry: s * 0.3 }), disk(x - s * 0.06, y + s * 0.48, s * 0.2, 0.06, { ry: s * 0.18 }));
      for (let k = -2; k <= 2; k++) out.push(rect(x + k * s * 0.1, y + s * 0.4, 2.5, s * 0.46 * (1 - Math.abs(k) * 0.15), -0.12, { rot: k * 12 }));
      return out; }
    if (v === 2) { const r = s * 0.26; out.push(disk(x, y + r * 0.6, r, 0, { ry: r * 0.65 }), disk(x - r * 0.3, y + r * 0.85, r * 0.45, 0.07, { ry: r * 0.3 }));
      for (let k = 0; k < 4; k++) out.push(rect(x + (k - 1.5) * r * 0.4, y + r * 0.62, r * 0.32, 2.5, -0.12, { rot: k % 2 ? 30 : -30 }));
      return out; }
    if (v === 3) { for (let k = 0; k < 4; k++) { const tx = x + (k - 1.5) * s * 0.11, h = s * (0.25 + R() * 0.35);
      out.push(rect(tx, y + h / 2, s * 0.08, h, k < 2 ? 0.03 : -0.06), disk(tx, y + h, s * 0.045, -0.18, { ry: s * 0.018 })); } return out; }
    const br = (bx, by, len, ang, w, d) => { const r = ang * Math.PI / 180, ex = bx + Math.cos(r) * len, ey = by + Math.sin(r) * len;
      out.push(rect((bx + ex) / 2, (by + ey) / 2, len, w, ang > 90 ? 0.04 : -0.05, { rot: -ang })); if (d === 0) { out.push(disk(ex, ey, w * 0.7, 0.06)); return; }
      for (const da of [-28 - R() * 14, 24 + R() * 14]) br(ex, ey, len * 0.72, ang + da, w * 0.78, d - 1); };
    br(x, y, s * 0.28, 90 + (R() - 0.5) * 12, Math.max(5, s * 0.07), 2); return out; },
  // a fish: a slim body, a tail, a lit eye (schools: ROWS.birds with o.kind "fish")
  fish(x, y, s, R) { return [disk(x, y, s * 0.42, 0, { ry: s * 0.17 }), disk(x - s * 0.06, y + s * 0.06, s * 0.24, 0.08, { ry: s * 0.06 }),
    rt(x + s * 0.36, y, s * 0.22, s * 0.16, "tl", -0.05), rt(x + s * 0.36, y - s * 0.16, s * 0.22, s * 0.16, "bl", -0.08), disk(x - s * 0.26, y + s * 0.03, Math.max(2, s * 0.04), 0, { ch: "lit" })]; },
  // a sunken ship: a tilted broken hull, a snapped mast, ribs showing (underwater's focal piece)
  wreck(x, y, s, R) { const h = { hue: -165, sat: -0.35 }, out = [poly([[x - s * 0.7, y + s * 0.05], [x + s * 0.55, y], [x + s * 0.75, y + s * 0.32], [x - s * 0.5, y + s * 0.42]], 0, h),
    poly([[x + s * 0.05, y + s * 0.02], [x + s * 0.55, y], [x + s * 0.75, y + s * 0.32], [x + s * 0.15, y + s * 0.37]], -0.12, h)];
    for (let k = 0; k < 4; k++) out.push(rect(x - s * 0.55 + k * s * 0.13, y + s * 0.5, Math.max(3, s * 0.025), s * 0.18, -0.06, Object.assign({ rot: 12 }, h)));
    out.push(rect(x - s * 0.1, y + s * 0.7, Math.max(4, s * 0.04), s * 0.65, -0.02, Object.assign({ rot: 18 }, h)), rect(x + s * 0.02, y + s * 0.82, s * 0.3, Math.max(3, s * 0.025), -0.04, Object.assign({ rot: 18 }, h)));
    for (let k = 0; k < 3; k++) out.push(disk(x - s * 0.4 + k * s * 0.28, y + s * 0.22, s * 0.045, -0.2));
    return out; },
  // a crystal cluster seated on a rock mound (Evgeni 12-14: the old big cluster stood on nothing and read wrong): a low lumpy
  // rock base, 3-4 short leaning prisms growing out of it, a lit facet each, a small glow behind on the glow channel
  crystal(x, y, s, R) { const out = [disk(x, y + s * 0.32, s * 0.24, -0.85, { ch: "glow", ry: s * 0.2 })], n = 3 + Math.floor(R() * 2), rb = s * 0.14;
    for (let i = 0; i < n; i++) { const w = s * (0.09 + R() * 0.05) * (i === 0 ? 1.3 : 1), h = s * (0.25 + R() * 0.25) * (i === 0 ? 1.3 : 1), lean = (i - (n - 1) / 2) * 16 + (R() - 0.5) * 8, cx = x + (i - (n - 1) / 2) * s * 0.09;
      const p = [rect(cx, y + rb * 0.6 + h / 2, w, h, 0), rect(cx + w * 0.25, y + rb * 0.6 + h / 2, w / 2, h, -0.14), rt(cx - w / 2, y + rb * 0.6 + h, w / 2, w * 0.9, "br", 0.18), rt(cx, y + rb * 0.6 + h, w / 2, w * 0.9, "bl", -0.1),
        rect(cx - w * 0.25, y + rb * 0.6 + h * 0.55, Math.max(2, w * 0.1), h * 0.6, 0, { ch: "lit" })];
      out.push(...xform(p, cx, y + rb * 0.6, { lean })); }
    // the rock the prisms grow from: drawn last so it hides their feet; rock grey-violet, not the crystal hue
    out.push(disk(x, y + rb * 0.35, s * 0.34, 0, { ry: rb, hue: 60, sat: -0.75 }), disk(x - s * 0.16, y + rb * 0.25, s * 0.18, -0.08, { ry: rb * 0.8, hue: 60, sat: -0.75 }),
      disk(x + s * 0.18, y + rb * 0.2, s * 0.16, -0.14, { ry: rb * 0.7, hue: 60, sat: -0.75 }), rect(x - s * 0.08, y + rb * 1.05, s * 0.3, 3, 0.1, { hue: 60, sat: -0.75 }));
    // small shards round the mound and a few pebbles, so the cluster is not alone on the floor (Evgeni 12-14: "still a bit empty")
    for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) { const sx = x + sd * s * (0.38 + k * 0.16 + R() * 0.06), sh = s * (0.1 + R() * 0.1), sw = s * 0.045;
      out.push(...xform([rect(sx, y + sh / 2, sw, sh, 0), rect(sx + sw * 0.25, y + sh / 2, sw / 2, sh, -0.14), rt(sx - sw / 2, y + sh, sw / 2, sw * 0.8, "br", 0.18), rt(sx, y + sh, sw / 2, sw * 0.8, "bl", -0.1)], sx, y, { lean: sd * (10 + R() * 20) })); }
    for (let k = 0; k < 5; k++) { const r = s * (0.02 + R() * 0.025); out.push(oval(x + (R() - 0.5) * s * 1.1, y + r * 0.4, r, -0.05, R, { hue: 60, sat: -0.75 })); }
    return out; },
  // a stalagmite rising (stalactites hang from ROWS.ceiling)
  stalagmite(x, y, s, R) { const w = s * (0.22 + R() * 0.12); return [...peak(x, y, w, s * (0.6 + R() * 0.4), 0.06, -0.1), disk(x, y + 4, w * 0.7, -0.05, { ry: 6 })]; },
  // a floating island: a grass slab on a rock cone with a jagged foot, hanging roots, a tree, sometimes a waterfall off its edge
  island(x, y, s, R, o = {}) { const w = s * (0.9 + R() * 0.5), d = s * (0.55 + R() * 0.35), out = [], g = { hue: o.grassHue ?? 0 };
    const foot = [[x + w * 0.5, y], [x + w * 0.28, y - d * 0.45], [x + w * 0.12, y - d * 0.62], [x - w * 0.02, y - d], [x - w * 0.16, y - d * 0.6], [x - w * 0.34, y - d * 0.4], [x - w * 0.5, y]];
    out.push(poly(foot, 0), poly([[x + w * 0.5, y], [x + w * 0.28, y - d * 0.45], [x + w * 0.12, y - d * 0.62], [x - w * 0.02, y - d], [x + w * 0.05, y - d * 0.2], [x + w * 0.18, y]], -0.13));
    for (let k = 1; k < 3; k++) out.push(rect(x - w * 0.05, y - d * k * 0.22, w * (0.8 - k * 0.22), Math.max(3, d * 0.03), -0.06));
    for (let k = 0; k < 4; k++) { const rx = x + (R() - 0.5) * w * 0.6, L = d * (0.2 + R() * 0.3); out.push(rect(rx, y - d * 0.35 - L / 2, 2.5, L, -0.1)); }
    out.push(rect(x, y + s * 0.03, w * 1.04, s * 0.07, 0.06, g), rect(x - w * 0.06, y + s * 0.07, w * 0.85, 3, 0.14, g));
    for (let k = 0; k < 5; k++) out.push(disk(x + (k / 4 - 0.5) * w, y - s * 0.01, s * 0.045, 0.02, Object.assign({ ry: s * 0.03 }, g)));
    if (o.trees !== false && w > 110) out.push(...el(R() < 0.6 ? "round" : "pine", x + (R() - 0.5) * w * 0.4, y + s * 0.05, s * (0.35 + R() * 0.2), R, { v: Math.floor(R() * 4) }));
    // a waterfall is water, not a white post (2026-12-14: hard white bars standing on the clouds): two thin strands that widen and
    // fade as they fall, a few broken streaks, and it ends in a spray cloud, never a flat end
    if (o.falls !== false && R() < (o.falls ?? 0.5)) { const fx = x + (R() < 0.5 ? -1 : 1) * w * 0.45, L = s * 0.9, wd = Math.max(4, s * 0.045);
      for (const [dx, f] of [[-wd * 0.4, 1], [wd * 0.6, 0.6]]) for (let k = 0; k * 40 < L * f; k++)
        out.push(rect(fx + dx, y - k * 40 - 20, wd * f * (1 + k * 0.12), 40, -0.2 - k * 0.09, { ch: "lit" }));
      for (let k = 0; k < 3; k++) out.push(rect(fx + (R() - 0.5) * wd * 2, y - L * (0.3 + R() * 0.5), 1.5, 14 + R() * 20, -0.3, { ch: "lit" }));
      for (let k = 0; k < 3; k++) out.push(disk(fx + (k - 1) * s * 0.07, y - L - R() * 6, s * (0.07 + R() * 0.04), -0.25 - k * 0.05, { ch: "glow", ry: s * 0.045 })); }
    return out; },
  // a cooling tower (factory focal; the gear on a post read as nothing, Evgeni 12-14): a waisted concrete shell, its shade side,
  // a rim at the top, a few band lines, steam puffs drifting off the light side, a lit door at the foot
  cooltower(x, y, s, R) { const h = s * 0.95, b = s * 0.36, m = s * 0.24, t = s * 0.27, out = [];
    const side = (k) => [[x - b, y], [x - m * 1.02, y + h * 0.55], [x - t, y + h], [x + t, y + h], [x + m * 1.02, y + h * 0.55], [x + b, y]];
    out.push(poly(side(), 0), poly([[x + b * 0.25, y], [x + m * 0.25, y + h * 0.55], [x + t * 0.3, y + h], [x + t, y + h], [x + m * 1.02, y + h * 0.55], [x + b, y]], -0.12));
    out.push(rect(x, y + h, t * 2.06, Math.max(4, s * 0.025), 0.08));
    for (let k = 1; k < 4; k++) { const yy = y + h * k * 0.22, ww = (k * 0.22 < 0.55 ? b - (b - m) * (k * 0.22 / 0.55) : m) * 2 * 0.98; out.push(rect(x, yy, ww, 2.5, -0.06)); }
    for (let k = 0; k < 6; k++) out.push(disk(x - t * 0.3 + k * s * 0.08, y + h + s * 0.06 + k * s * 0.045, s * (0.08 + k * 0.022), 0.22 - k * 0.025));
    out.push(rect(x - b * 0.4, y + s * 0.05, s * 0.05, s * 0.1, 0, { ch: "lit" }));
    return out; },
  // a factory hall: a sawtooth roof, warm windows, a smokestack with bands and still smoke puffs drifting off the light
  factory(x, y, s, R) { const w = s * (0.8 + R() * 0.5), h = s * (0.35 + R() * 0.3), out = [...box3d(x, y, w, h, s * 0.12), rect(x, y + h / 2, w, h, 0), rect(x + w * 0.4, y + h / 2, w * 0.2, h, -0.1), rect(x - w * 0.48, y + h / 2, 3, h, 0.06)];
    for (let k = 0, n = Math.max(2, Math.round(w / (s * 0.22))); k < n; k++) out.push(rt(x - w / 2 + k * w / n, y + h, w / n, s * 0.14, "br", k % 2 ? -0.02 : 0.04), rect(x - w / 2 + (k + 0.95) * w / n, y + h + s * 0.06, 3, s * 0.12, 0, { ch: "lit" }));
    for (let k = 1; k < 8; k++) out.push(rect(x - w / 2 + k * w / 8, y + h / 2, 1.5, h * 0.96, -0.05));                       // wall panels
    out.push(rect(x, y + h * 0.18, w, 2.5, 0.05), rect(x, y + h * 0.88, w, 2.5, -0.06));
    for (let i = 0; i < 6; i++) if (R() < 0.7) { const wx = x - w * 0.42 + i * w * 0.16, ww = w * 0.1, wh = h * 0.28;
      out.push(rect(wx, y + h * 0.55, ww, wh, R() < 0.25 ? -0.25 : 0, { ch: "lit" }));
      for (let m = 1; m < 3; m++) out.push(rect(wx - ww / 2 + m * ww / 3, y + h * 0.55, 1.5, wh, -0.12)); out.push(rect(wx, y + h * 0.55, ww, 1.5, -0.12)); }
    if (R() < 0.6) { const dx = x + (R() - 0.5) * w * 0.5; out.push(rect(dx, y + h * 0.17, w * 0.12, h * 0.34, -0.12)); for (let m = 1; m < 5; m++) out.push(rect(dx, y + m * h * 0.068, w * 0.12, 1.5, 0.04)); }   // a roll-up door
    if (R() < 0.75) { const sx = x + (R() - 0.5) * w * 0.6, sh = s * (0.7 + R() * 0.6);
      out.push(poly([[sx - s * 0.06, y + h], [sx + s * 0.06, y + h], [sx + s * 0.045, y + h + sh], [sx - s * 0.045, y + h + sh]], 0), rect(sx + s * 0.02, y + h + sh / 2, s * 0.03, sh, -0.1));
      for (let k = 1; k < 3; k++) out.push(rect(sx, y + h + sh * k / 3, s * 0.11, 4, -0.15, { hue: -150 }));
      out.push(rect(sx, y + h + sh, s * 0.11, 6, 0.04));
      for (let k = 0; k < 5; k++) out.push(disk(sx + k * s * 0.09, y + h + sh + s * 0.08 + k * s * 0.05, s * (0.06 + k * 0.025), 0.18 - k * 0.02)); }
    return out; },
  // a gas tank: a cylinder with a domed top, a lit strip, a ladder
  tank(x, y, s, R) { const w = s * 0.5, h = s * 0.45; return [rect(x, y + h / 2, w, h, 0), disk(x, y + h, w / 2, 0.02, { ry: w * 0.16 }), rect(x - w * 0.32, y + h / 2, w * 0.12, h, 0.08),
    rect(x + w * 0.32, y + h / 2, w * 0.18, h, -0.1), rect(x + w * 0.12, y + h * 0.5, 2, h, -0.15), rect(x + w * 0.2, y + h * 0.5, 2, h, -0.15), rect(x, y + h * 0.3, w, 3, -0.06)]; },
  // a windmill on a hill (meadow focal): a tapered tower, a cap, four sails standing still
  windmill(x, y, s, R) { const h = { hue: -95 }, out = [poly([[x - s * 0.16, y], [x + s * 0.16, y], [x + s * 0.09, y + s * 0.75], [x - s * 0.09, y + s * 0.75]], 0.04),
    poly([[x + s * 0.04, y], [x + s * 0.16, y], [x + s * 0.09, y + s * 0.75], [x + s * 0.03, y + s * 0.75]], -0.1), ...peak(x, y + s * 0.74, s * 0.26, s * 0.14, 0.04, -0.08, { hue: -130 }),
    rect(x - s * 0.04, y + s * 0.12, s * 0.07, s * 0.13, -0.18, h), rect(x, y + s * 0.45, s * 0.06, s * 0.08, 0, { ch: "lit" })];
    const a0 = R() * 90; for (let k = 0; k < 4; k++) { const a = a0 + k * 90, r = a * Math.PI / 180, L = s * 0.5;
      out.push(rect(x + Math.cos(r) * L / 2, y + s * 0.78 + Math.sin(r) * L / 2, L, Math.max(3, s * 0.02), -0.05, Object.assign({ rot: -a }, h)),
        rect(x + Math.cos(r) * L * 0.6 + Math.cos(r + 1.57) * s * 0.05, y + s * 0.78 + Math.sin(r) * L * 0.6 + Math.sin(r + 1.57) * s * 0.05, L * 0.7, s * 0.1, 0.08, { rot: -a })); }
    out.push(disk(x, y + s * 0.78, s * 0.03, -0.1)); return out; },
  // a volcano (hell focal): a cone with a crater, lava streaks down its light side, a glow over the crater
  volcano(x, y, s, R) { const w = s * 1.3, h = s * 0.7, out = [poly([[x - w / 2, y], [x + w / 2, y], [x + w * 0.1, y + h], [x - w * 0.1, y + h]], 0),
    poly([[x + w * 0.02, y + h], [x + w * 0.1, y + h], [x + w / 2, y], [x + w * 0.15, y]], -0.12), disk(x, y + h + 4, w * 0.12, -0.3, { ch: "glow", ry: 10 }), disk(x, y + h + s * 0.1, s * 0.35, -0.5, { ch: "glow", ry: s * 0.25 })];
    for (let k = 0; k < 3; k++) { const sx = x - w * 0.06 + k * w * 0.05, L = h * (0.4 + R() * 0.4), ang = 100 + k * 12; out.push(rect(sx - Math.cos(ang * Math.PI / 180) * L / 2, y + h - L / 2, L, 4, -0.2, { ch: "glow", rot: ang - 180 })); }
    return out; },
  // an arch of rock (canyon focal): two banded pillars and a slab over the sky between them
  arch(x, y, s, R) { const w = s * 1.2, ph = s * 0.65, pw = s * 0.22, out = [];
    for (const d of [-1, 1]) { const cx = x + d * (w / 2 - pw / 2); out.push(rect(cx, y + ph / 2, pw, ph, 0), rect(cx + pw * 0.3, y + ph / 2, pw * 0.4, ph, -0.12));
      for (let k = 1; k < 4; k++) out.push(rect(cx, y + ph * k / 4, pw, 3, k % 2 ? -0.06 : 0.05)); }
    out.push(poly([[x - w / 2, y + ph], [x + w / 2, y + ph], [x + w * 0.42, y + ph + s * 0.22], [x - w * 0.45, y + ph + s * 0.24]], 0),
      poly([[x - w / 2 + pw, y + ph], [x + w / 2 - pw, y + ph], [x + w * 0.2, y + ph + s * 0.08], [x - w * 0.2, y + ph + s * 0.08]], -0.12), rect(x - w * 0.02, y + ph + s * 0.23, w * 0.86, 4, 0.1));
    return out; },
  // FRONT SILHOUETTES that frame the view from its top edge (fix 3), hung from y: a leafy bough, pine needles, a dead branch,
  // palm fronds, a rock ledge, a big stalactite, a chain with a hook
  bough(x, y, s, R) { const out = [rect(x, y - s * 0.05, s * 1.4, s * 0.06, 0, { rot: -8 })];
    for (let k = 0; k < 7; k++) { const bx = x - s * 0.6 + k * s * 0.2, r = s * (0.13 + R() * 0.08); out.push(disk(bx, y - s * 0.12 - R() * s * 0.12, r, k % 2 ? -0.05 : 0.03)); }
    return out; },
  needles(x, y, s, R, o = {}) { const out = [rect(x, y - s * 0.04, s * 1.3, s * 0.04, 0, { rot: -6 })];
    for (let k = 0; k < 6; k++) { const bx = x - s * 0.55 + k * s * 0.22; out.push(...peak(bx, y - s * (0.32 + R() * 0.1), s * 0.26, s * 0.3, 0.03, -0.05).map(p => p.k === "rt" ? Object.assign(p, { corner: { br: "tr", bl: "tl" }[p.corner], y: p.y }) : p));
      if (o.snow) out.push(rect(bx, y - s * 0.07, s * 0.2, s * 0.03, 0, { ch: "lit" })); }
    return out; },
  branch(x, y, s, R) { const out = []; const br = (bx, by, len, ang, w, d) => { const r = ang * Math.PI / 180, ex = bx + Math.cos(r) * len, ey = by + Math.sin(r) * len;
      out.push(rect((bx + ex) / 2, (by + ey) / 2, len, Math.max(4, w), 0, { rot: -ang })); if (d > 0) for (const da of [-30 - R() * 20, 25 + R() * 20]) br(ex, ey, len * 0.65, ang + da, w * 0.65, d - 1); };
    br(x - s * 0.7, y - s * 0.05, s * 0.6, -15, s * 0.06, 2); return out; },
  fronds(x, y, s, R) { const out = []; for (const ang of [-150, -120, -60, -30, -95]) { const r = ang * Math.PI / 180, L = s * (0.6 + R() * 0.3);
      out.push(disk(x + Math.cos(r) * L * 0.35, y + Math.sin(r) * L * 0.35, L * 0.38, ang < -90 ? 0.03 : -0.05, { ry: L * 0.07, rot: -ang })); }
    return out; },
  ledge(x, y, s, R) { return [poly([[x - s * 0.9, y], [x + s * 0.9, y], [x + s * 0.5, y - s * 0.22], [x - s * 0.1, y - s * 0.3], [x - s * 0.6, y - s * 0.18]], 0),
    rect(x - s * 0.1, y - s * 0.12, s * 1.2, 3, -0.08), ...[0, 1, 2].map(k => rt(x - s * 0.4 + k * s * 0.3, y - s * 0.38 - R() * s * 0.06, s * 0.07, s * 0.12, "tr", -0.04))]; },
  drip(x, y, s, R) { const w = s * (0.35 + R() * 0.2), h = s * (0.8 + R() * 0.5);
    return [rect(x, y - s * 0.04, s * 1.1, s * 0.1, 0), rt(x - w / 2, y - h, w / 2, h, "tr", 0.04), rt(x, y - h, w / 2, h, "tl", -0.08), disk(x, y - h - 4, 3, 0, { ch: "lit" })]; },
  chain(x, y, s, R) { const out = [rect(x, y - s * 0.05, s * 1.6, s * 0.08, 0), rect(x, y - s * 0.09, s * 1.6, 3, -0.1)], L = s * (0.4 + R() * 0.4);
    for (let k = 0; k * s * 0.06 < L; k++) out.push(disk(x + s * 0.3, y - s * 0.1 - k * s * 0.06, s * 0.03, k % 2 ? -0.04 : 0.04, { ry: s * 0.022 }));
    out.push(rect(x + s * 0.3, y - s * 0.12 - L, s * 0.03, s * 0.1, 0), rect(x + s * 0.34, y - s * 0.2 - L, s * 0.08, s * 0.03, 0)); return out; },
  // a sun or moon: the disk plus a soft glow of 3 see-through disks on the blending glow channel
  orb(x, y, s, R, o = {}) {
    const out = [disk(x, y, s * 1.6, -0.55, { ch: "glow" }), disk(x, y, s * 1.15, -0.35, { ch: "glow" }), disk(x, y, s * 0.8, -0.1, { ch: "glow" }), disk(x, y, s * 0.5, 0, { ch: "lit" })];
    // LIGHT SHAFTS (Evgeni 2026-12-13 picked the light pass): a few long soft beams down-right from the sun, on a faint blending
    // channel, in segments of <= 140 (GD culls by centre); they ride with the sun (its layer barely scrolls)
    // a wide soft glow along the horizon under the light (fix 1: the light source lights the sky around it, not only itself)
    // in five faint steps (one blending disk has a hard edge: in the hell sky it read as an orange hill)
    if (o.horizon != null) for (let k = 0; k < 5; k++) out.push(disk(x, o.horizon, s * (6 - k * 1.05), -0.86 + k * 0.035, { ch: "glow", ry: s * (1.5 - k * 0.22) }));
    if (o.rays) for (let k = 0, n = o.rays; k < n; k++) { const a0 = -52 - k * 9 - R() * 5, ang = (LIGHT > 0 ? -180 - a0 : a0) * Math.PI / 180, wb = s * (0.35 + R() * 0.45), L = 620 + R() * 260;
      for (let d = s * 0.9; d < L; d += 140) { const len = Math.min(140, L - d), c = d + len / 2;
        out.push(rect(x + Math.cos(ang) * c, y + Math.sin(ang) * c, len, wb * (1 + d / L), 0, { ch: "ray", rot: -ang * 180 / Math.PI })); } }
    // the light's road on the water (beach): dashes on the lit channel from the horizon down, wider and fewer as they come near
    if (o.reflect) for (let k = 0, yy = y - o.reflect; yy > y - o.reflect - (o.reflectH ?? 60); k++, yy -= 5 + k * 1.2) out.push(rect(x + (R() - 0.5) * s * 0.3, yy, s * (0.5 + k * 0.09) * (0.6 + R() * 0.6), 2 + k * 0.25, -0.05 - k * 0.012, { ch: "lit" }));
    if (o.moon) out.push(disk(x + s * 0.12, y + s * 0.1, s * 0.12, -0.12, { ch: "lit" }), disk(x - s * 0.15, y - s * 0.12, s * 0.08, -0.12, { ch: "lit" }));
    return out;
  },
};

// ---------------------------------------------------------------- rows: one layer's content over [x0, x1]
// OPEN PATCHES (Evgeni 2026-12-13: "maybe empty a bit more in some than others"): a slow wave along x, seeded per layer; where it
// falls under o.open (share 0..1) the row places nothing, so a layer has clusters and gaps instead of an even fill
function openAt(R) { const f = [0.0021 + R() * 0.001, 0.0047 + R() * 0.002], ph = [R() * 7, R() * 7];
  return (x, share) => share > 0 && (Math.sin(x * f[0] + ph[0]) * 0.6 + Math.sin(x * f[1] + ph[1]) * 0.4 + 1) / 2 < share; }
const LEAN = { round: 7, facet: 7, poplar: 5, pine: 5, dead: 14, palm: 22, kelp: 10, cactus: 4, coral: 8 };   // max lean (deg) per kind
const ROWS = {
  // rolling hills: big disks sunk below the base, each with a lit crescent (a lighter disk up-left, the body over it)
  hills(x0, x1, base, o, R) {
    const out = [], hgt = o.h ?? 90, vp = vpick(R, 4); let hOpen = null;
    out.push(rect((x0 + x1) / 2, base - 200, x1 - x0, 400 + hgt * 0.4, 0));
    for (let x = x0 - 100; x < x1 + 100; x += hgt * (1.6 + R() * 1.4)) {
      const r = hgt * (1.4 + R() * 1.1), cy = base + hgt * (0.4 + R() * 0.6) - r;
      out.push(disk(x + LIGHT * r * 0.06, cy + r * 0.05, r, 0.06), disk(x - LIGHT * r * 0.03, cy - r * 0.02, r, 0));
      if (o.trees && !(hOpen = hOpen || openAt(R))(x, o.open ?? 0.3)) for (let k = 0, n = Math.floor(R() * 3); k < n; k++) {
        const tx = x + (R() - 0.5) * r * 0.9, ty = cy + Math.sqrt(Math.max(0, r * r - (tx - x) ** 2)) - 6;
        out.push(...el(o.trees, tx, ty, (o.treeSize ?? hgt * 0.55) * (0.8 + R() * 0.4), R, Object.assign({}, o, { v: vp(), lean: (R() - 0.5) * 6 })));
      }
    }
    return out;
  },
  // jagged mountains: a ridge of peaks, the right face shaded, snow on the tall ones
  // variants (o.v or mixed): 0 a sharp peak, 1 twin peaks, 2 a worn round top, 3 a mesa (flat top, o.mesa: always); the face away
  // from the light shaded, a lit rim down the ridge on the light side, snow on the tall ones
  mountains(x0, x1, base, o, R) {
    const out = [], hgt = o.h ?? 220, vp = vpick(R, o.kinds ? o.kinds.length : 3);
    out.push(rect((x0 + x1) / 2, base - 150, x1 - x0, 300, 0));
    for (let x = x0 - 150; x < x1 + 150; x += hgt * (0.9 + R() * 0.8)) {
      const v = o.kinds ? o.kinds[vp()] : vp(), h = hgt * (0.55 + R() * 0.5) * (v === 3 ? 0.7 : 1), w = h * (1.3 + R() * 0.6) * (v === 3 ? 1.5 : 1), px = x + (R() - 0.5) * w * 0.2, top = base + h, m = [];
      const sh = [px + w * (0.05 + R() * 0.1), base + h * (0.35 + R() * 0.2)];
      if (v === 3) { const tw = w * (0.3 + R() * 0.15);
        m.push(poly([[x - w / 2, base], [x + w / 2, base], [px + tw / 2, top], [px - tw / 2, top]], 0));
        m.push(poly([[px + tw / 2, top], [x + w / 2, base], [px + tw / 2 + w * 0.08, base]], -0.12));
        for (let k = 1; k < 4; k++) { const yy = base + h * k / 4, f = 1 - k / 4; m.push(rect(px - w * 0.04, yy, (w * f + tw * (1 - f)) * 0.86, Math.max(3, h * 0.03), k % 2 ? -0.05 : 0.04)); }
        m.push(rect(px, top - 2, tw, 4, 0.1));
      } else {
        const apex = v === 1 ? [[px - w * 0.14, top], [px - w * 0.02, top - h * 0.2], [px + w * 0.12, top - h * 0.1]]
          : v === 2 ? [[px - w * 0.13, top - h * 0.1], [px - w * 0.05, top - h * 0.01], [px + w * 0.04, top], [px + w * 0.12, top - h * 0.08]] : [[px, top]];
        m.push(poly([[x - w / 2, base], [x + w / 2, base], ...apex.slice().reverse()], 0));
        const ap = apex[apex.length - 1];
        m.push(poly([ap, [x + w / 2, base], [sh[0], base], sh], -0.1));                    // shaded face
        // the lit rim down the light-side ridge (fix 1): a thin bar from the apex 45% of the way down
        const a0 = apex[0], dx = (x - w / 2) - a0[0], dyy = base - a0[1], len = Math.hypot(dx, dyy) * 0.45, ang = Math.atan2(dyy, dx);
        m.push(rect(a0[0] + Math.cos(ang) * len / 2 + 2, a0[1] + Math.sin(ang) * len / 2, len, Math.max(3, h * 0.025), 0.1, { rot: -ang * 180 / Math.PI }));
        if (o.snow !== false && h > hgt * 0.75 && v !== 2) { const c = 0.25; m.push(poly([[a0[0] - w * c * 0.5, top - h * c], [a0[0] + w * c * 0.45, top - h * c * 1.1], [a0[0], top]], 0, { ch: "lit" })); }
      }
      if (R() < 0.45) { const fh = h * (0.3 + R() * 0.2), fx = x + (R() < 0.5 ? -1 : 1) * w * 0.3;   // a foothill in front: depth inside the ridge
        m.push(poly([[fx - fh * 1.1, base], [fx + fh * 1.1, base], [fx, base + fh]], 0.04), poly([[fx, base + fh], [fx + fh * 1.1, base], [fx + fh * 0.2, base]], -0.06)); }
      out.push(...xform(m, x, base, { mirror: LIGHT > 0 }));
    }
    return out;
  },
  // a row of trees of one kind (or a mix), varied sizes, on a ground strip
  trees(x0, x1, base, o, R) {
    const out = [], s0 = o.size ?? 90, kinds = [].concat(o.kind || "round"), open = openAt(R), vp = vpick(R, 4);
    // the ground strip reaches up to the farthest tree's foot (base + spread), so trees set back never float over the sky
    // (Evgeni 2026-12-13: "some trees were flying on the air")
    // a row with no ground of its own stands on another row's ground line, so it gets no depth spread (laptop GD run 3: the canyon's
    // prickly pears, set back 26 units, hung over the mesas)
    const spread = o.spread ?? (o.ground === false ? 0 : Math.min(30, s0 * 0.2)), gt = base + spread;
    if (o.ground !== false) { const gh = o.groundHsv || {}, g0 = o.groundT ?? -0.05;   // o.groundHsv / groundT: a ground in another tone than the row (cave crystals on dark rock)
      out.push(rect((x0 + x1) / 2, Math.round((gt + base - 200) / 2), x1 - x0, Math.round(gt - base + 200), g0, gh), rect((x0 + x1) / 2, gt - 3, x1 - x0, 6, g0 + 0.09, gh)); }
    // DEPTH INSIDE ONE ROW (Evgeni 2026-12-13: "the green trees seem to be sitting too much on the same line as a 2d effect"):
    // each tree stands at its own depth `dy` in 0..o.spread -- farther ones sit higher on the ground and a little smaller,
    // drawn first so the nearer ones overlap them; the ground in front gets soft scattered items (o.fill), never a bare plane
    // ("half of screen is plain color of the ground").
    const items = [];
    for (let x = x0 - 60; x < x1 + 60; x += s0 * (o.gap ?? 0.45) * (0.6 + R() * 0.9)) {
      if (open(x, o.open ?? 0.25)) { if (o.bushes && R() < 0.3) items.push([R() * spread, () => E.bush(x, base - 4, s0 * 0.4, R)]); continue; }
      const dy = Math.pow(R(), 1.4) * spread, k = 1 - 0.3 * dy / Math.max(1, spread);
      const s = s0 * (0.75 + R() * 0.5) * k, kind = kinds[Math.floor(R() * kinds.length)], yb = base - 4 + dy;
      const v = vp(), lean = (R() - 0.5) * (LEAN[kind] ?? 0);
      items.push([dy, () => o.skirt ? standing(el(kind, x, yb, s, R, Object.assign({}, o, { v, lean })), yb, o) : el(kind, x, yb, s, R, Object.assign({}, o, { v, lean }))]);
      if (o.bushes && R() < 0.35) items.push([dy - 1, () => el("bush", x + s * 0.3, yb, s * 0.5, R)]);
      if (o.rocks && R() < 0.25) items.push([dy - 1, () => el("rock", x - s * 0.25, yb - 2, s * 0.16, R, { v: Math.floor(R() * 3) })]);
    }
    items.sort((p, q) => q[0] - p[0]); for (const [, f] of items) out.push(...f());
    if (o.fill !== false && o.ground !== false) { const fg = o.fillGap ?? 34, depth = o.fillDepth ?? (base > 30 ? Math.min(170, base - 10) : 170);   // the floor line is y 0: the field's dressing stays over it (under it is the scene's "under" row)
      for (let x = x0; x < x1; x += fg * (0.5 + R() * 1.0)) { const y = base - 14 - R() * depth, f = 0.6 + 0.4 * (1 - (base - y) / depth), r = R();
        if (r < 0.35) out.push(rect(Math.round(x), Math.round(y), Math.round(40 + R() * 90), Math.round(4 + R() * 6), R() < 0.5 ? 0.03 : -0.08));   // a lighter / darker ground streak
        else if (r < 0.6 && o.bushes !== false) out.push(...el(o.fillBush || "bush", x, y, s0 * 0.22 * f, R));
        else if (r < 0.8) out.push(...el("tuft", x, y, (12 + R() * 8) * f, R));
        else out.push(...el("rock", x, y, s0 * 0.1 * f, R, { v: Math.floor(R() * 3) })); } }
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
      out.push(...el("building", x, base, s, R, o));
      const b = out.slice(before).find(p => p.k === "rect"); x += b.w * (1.02 + R() * 0.3) + s * (R() < 0.35 ? 0.12 + R() * 0.25 : 0.05);   // gaps between some
    }
    return out;
  },
  // small structures here and there along a ground: cottages, signs, fences, spaced far apart (o.kinds, o.gap)
  props(x0, x1, base, o, R) { const out = [], kinds = o.kinds || ["cottage", "sign", "fence"];
    for (let x = x0 + R() * (o.gap ?? 700); x < x1; x += (o.gap ?? 700) * (0.6 + R() * 0.9)) { const k = kinds[Math.floor(R() * kinds.length)];
      out.push(...standing(el(k, x, base, (o.size ?? 110) * (k === "cottage" ? 1.3 : 1) * (0.85 + R() * 0.3), R, o), base, o, k)); }
    return out; },
  // a street of lamps along a skyline's foot
  lamps(x0, x1, base, o, R) { const out = []; for (let x = x0; x < x1; x += (o.gap ?? 150) * (0.85 + R() * 0.3)) out.push(...el("lamp", x, base, o.size ?? 70, R)); return out; },
  // birds in small flocks in a height band
  birds(x0, x1, base, o, R) { const out = [];
    for (let x = x0; x < x1; x += (o.gap ?? 900) * (0.6 + R() * 0.8)) { const n = 2 + Math.floor(R() * 4);
      for (let i = 0; i < n; i++) out.push(...el(o.kind || "bird", x + i * (o.kind === "fish" ? 34 : 22) + R() * 14, base + (R() - 0.5) * 40 - Math.abs(i - n / 2) * 6, (o.size ?? 22) * (0.7 + R() * 0.5), R)); }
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
      if (o.roots !== false) for (let x = x0; x < x1; x += 70 + R() * 120) { let px = x, py = top - 6, a = -90 + (R() - 0.5) * 50;          // roots: 2-3 bent segments down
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
    } else if (st === "surf") {
      const foam = ragged(5, 20, 0.16); out.push(...foam.pieces);                                                   // foam where the sand meets the sea
      for (const [x, y] of foam.feet) if (R() < 0.5) out.push(rect(x + 5, y - 4, 16 + R() * 30, 2, 0.22));
      for (let x = x0; x < x1; x += 26 + R() * 40) { const y = top - dpt(); if (y < top - 30) out.push(rect(x, y, 30 + R() * 80, 2.5, (R() < 0.5 ? 0.1 : -0.08) - (base - y) / 1500)); }
      for (let x = x0; x < x1; x += 40 + R() * 70) out.push(rect(x, top - dpt(), 14 + R() * 30, 2, 0, { ch: "lit" }));
    } else if (st === "sand") {
      out.push(...ragged(5, 18, 0.06).pieces);                                                                     // the seabed's soft sand lumps
      for (let x = x0; x < x1; x += 40 + R() * 70) { const y = top - dpt(); out.push(rect(x, y, 26 + R() * 50, 2.5, 0.07, { rot: (R() - 0.5) * 6 })); }   // ripples
      for (let x = x0; x < x1; x += 110 + R() * 200) { const y = top - 20 - R() * 120, r = 4 + R() * 5; out.push(disk(x, y, r, 0.1, { ry: r * 0.7, hue: R() < 0.5 ? -150 : 30 }), rect(x, y, r * 1.4, 1.5, -0.1, { rot: 60 })); }   // shells
    } else if (st === "pool") {
      out.push(...ragged(6, 22, -0.06).pieces);                                                                    // the rock lip over a dark still pool
      for (let x = x0; x < x1; x += 30 + R() * 60) { const y = top - dpt(); if (y < top - 34) out.push(rect(x, y, 20 + R() * 60, 2, 0.08 - (base - y) / 1500)); }
      for (let x = x0; x < x1; x += 120 + R() * 220) { const w = 16 + R() * 26, h = 30 + R() * 40; out.push(rt(x - w / 2, top - 40 - h, w / 2, h, "tr", 0.1), rt(x, top - 40 - h, w / 2, h, "tl", -0.02), disk(x, top - 50, w, -0.65, { ch: "glow", ry: 8 })); }   // crystals reflected upside down
      for (let x = x0; x < x1; x += 80 + R() * 160) out.push(disk(x, top - dpt(), 2.2, 0, { ch: "lit" }));
    } else if (st === "cloudsea") {
      for (let x = x0 - 20; x < x1 + 20;) { const r = 18 + R() * 34; out.push(disk(x, top - r * 0.5 - R() * 14, r, 0.12, { ry: r * 0.62 }), disk(x - r * 0.25, top - r * 0.3 - R() * 10, r * 0.6, 0.2, { ry: r * 0.35 })); x += r * (0.9 + R() * 0.7); }
      for (let x = x0; x < x1; x += 60 + R() * 110) { const y = top - 70 - R() * 200, r = 20 + R() * 40; out.push(disk(x, y, r, 0.06 - (base - y) / 2500, { ry: r * 0.4 })); }
    } else if (st === "grate") {
      out.push(...ragged(6, 12, -0.08).pieces);
      for (const hy of [60, 130]) { const y = top - hy, t = 16; out.push(rect((x0 + x1) / 2, y, x1 - x0, t, 0.02), rect((x0 + x1) / 2, y + t * 0.3, x1 - x0, 3, 0.1));
        for (let x = x0; x < x1; x += 110 + R() * 90) out.push(rect(x, y, 8, t * 1.5, 0.06)); }
      for (let x = x0; x < x1; x += 180 + R() * 260) { const y = top - 30 - R() * 140; out.push(rect(x, y, 34, 14, -0.3, { ch: "lit" }));
        for (let k = 0; k < 4; k++) out.push(rect(x - 12 + k * 8, y, 2, 14, -0.2)); }
    } else if (st === "ice") {
      out.push(...ragged(5, 22, 0.08).pieces);                                                                     // snow drifts over the ice (no white line: his note on the snow edge)
      for (let x = x0; x < x1; x += 60 + R() * 110) { let px = x, py = top - 30 - R() * 60, a = -60 - R() * 60;         // cracks
        for (let i = 0; i < 3; i++) { const L = 24 + R() * 40, rad = a * Math.PI / 180, ex = px + Math.cos(rad) * L, ey = py + Math.sin(rad) * L;
          out.push(rect((px + ex) / 2, (py + ey) / 2, L, 2, 0.14, { rot: -a })); px = ex; py = ey; a += (R() - 0.5) * 80; } }
      for (let x = x0; x < x1; x += 34 + R() * 60) out.push(rect(x, top - dpt(), 20 + R() * 60, 3, 0.08));               // the sky's glints in the ice
    }
    return out; },
  // the sea to the horizon: one water band under base, a lit horizon line, wave strokes growing and thinning out toward the viewer
  sea(x0, x1, base, o, R) { const out = [], H = o.h ?? 160;
    // DEPTH, NOT A BAND (2026-12-14, the beach's sea read as one flat strip): light at the horizon, darker toward the shore in rows
    // of 12, wave lines that grow and spread out as they come near, glints on the lit channel, a foam lip at the shore
    const rh = 12; for (let y = base; y > base - H; y -= rh) { const h = Math.min(rh, y - (base - H)); out.push(rect((x0 + x1) / 2, y - h / 2, x1 - x0, h, 0.06 - (base - y) / H * 0.26)); }
    out.push(rect((x0 + x1) / 2, base - 1, x1 - x0, 2, 0.06));
    for (let x = x0; x < x1; x += 14 + R() * 26) { const f = Math.pow(R(), 1.3), y = base - 5 - f * (H - 12), w = 8 + f * 70;
      out.push(rect(x, y, w, 1.2 + f * 2.6, R() < 0.55 ? 0.1 + f * 0.06 : -0.12, { rot: (R() - 0.5) * 2 }));
      if (R() < 0.18) out.push(rect(x + w * 0.3, y + 1.5, w * 0.35, 1.2, 0, { ch: "lit" })); }
    for (let x = x0; x < x1; x += 40 + R() * 70) out.push(rect(x, base - H + 2, 20 + R() * 60, 3, 0.2));
    return out; },
  // light shafts from above (underwater): long soft beams on the faint ray channel, segments <= 140 (culled by centre)
  shafts(x0, x1, base, o, R) { const out = [];
    for (let x = x0; x < x1; x += (o.gap ?? 260) * (0.6 + R() * 0.9)) { const ang = (-100 + (R() - 0.5) * 16) * Math.PI / 180, wb = 20 + R() * 40, L = 380 + R() * 140;
      for (let d = 0; d < L; d += 140) { const len = Math.min(140, L - d), c = d + len / 2; out.push(rect(x + Math.cos(ang) * c, base + Math.sin(ang) * c, len, wb * (1 + d / L * 0.8), 0, { ch: "ray", rot: -ang * 180 / Math.PI })); } }
    return out; },
  // a cave ceiling: rock from base up, in rows of 50 (culled by centre vertically too), a ragged underside, stalactites
  ceiling(x0, x1, base, o, R) { const out = [];
    for (let y = base; y < base + (o.h ?? 400); y += 50) out.push(rect((x0 + x1) / 2, y + 25, x1 - x0, 50, 0.02 - (y - base) / 4000));
    for (let x = x0 - 10; x < x1 + 10;) { const r = 14 + R() * 30; out.push(disk(x, base - r * 0.2 * R(), r, -0.04, { ry: r * 0.55 })); x += r * (1 + R()); }
    for (let x = x0; x < x1; x += (o.gap ?? 90) * (0.5 + R() * 1.1)) { const s = (o.size ?? 60) * (0.5 + Math.pow(R(), 2) * 1.3), w = s * (0.25 + R() * 0.15), h = s * (0.7 + R() * 0.6), b = base - 6;
      out.push(rt(x - w / 2, b - h, w / 2, h, "tr", LIGHT < 0 ? 0.05 : -0.09), rt(x, b - h, w / 2, h, "tl", LIGHT < 0 ? -0.09 : 0.05));
      if (R() < 0.3) out.push(disk(x, b - h - 5, 2.5, 0, { ch: "lit" })); }
    return out; },
  // floating islands scattered over a height band
  islands(x0, x1, base, o, R) { const out = [];
    for (let x = x0 + R() * 200; x < x1; x += (o.gap ?? 600) * (0.6 + R() * 0.8)) out.push(...el("island", x, base + (R() - 0.5) * (o.band ?? 120), (o.size ?? 150) * (0.6 + R() * 0.6), R, o));
    return out; },
  // pipe runs on stands with flanges, elbows and valve wheels (factory)
  pipes(x0, x1, base, o, R) { const out = [], s = o.size ?? 60;
    for (const [k, hy] of [[0, 0.5], [1, 1.1]]) { const y = base + s * hy, t = s * 0.14, open = openAt(R);
      for (let x = x0; x < x1; x += 150) if (!open(x, 0.2 + k * 0.25)) { out.push(rect(x + 75, y, 150, t, 0), rect(x + 75, y + t * 0.3, 150, t * 0.25, 0.08), rect(x + 75, y - t * 0.35, 150, t * 0.2, -0.1)); }
      for (let x = x0; x < x1; x += 140 + R() * 160) { if (open(x, 0.2 + k * 0.25)) continue;
        out.push(rect(x, y, t * 0.6, t * 1.5, 0.04), rect(x + 2, base + (y - base) / 2, 4, y - base, -0.12));
        if (R() < 0.25) out.push(disk(x + 40, y + t * 1.3, t * 0.8, -0.02), disk(x + 40, y + t * 1.3, t * 0.5, -0.12), rect(x + 40, y + t * 0.7, 3, t, 0));
        if (R() < 0.2) { const h = s * (0.6 + R()); out.push(rect(x + 70, y + h / 2, t, h, 0), disk(x + 70, y, t * 0.75, 0.02), rect(x + 70 - t * 0.3, y + h / 2, t * 0.25, h, 0.08)); } } }
    for (let x = x0 + R() * 300; x < x1; x += 500 + R() * 600) out.push(...el("tank", x, base, s * 2.2, R));
    return out; },
  // COMPOSITION (fix 3): one big set piece every ~screen (o.gap, in this layer's content units), the rest of the row stays calm
  focal(x0, x1, base, o, R) { const out = [], kinds = [].concat(o.kind || "round"), vp = vpick(R, 4);
    for (let x = x0 + (o.first ?? 0.4) * (o.gap ?? 1000); x < x1; x += (o.gap ?? 1000) * (0.85 + R() * 0.4)) {
      const k = kinds[Math.floor(R() * kinds.length)]; out.push(...standing(el(k, x, base, (o.size ?? 300) * (0.9 + R() * 0.2), R, Object.assign({}, o, { v: o.v ?? vp() })), base, o, k)); }
    return out; },
  // FRAMING SILHOUETTES (fix 3): ONLY under a real overhead (the cave's ceiling). GD run 4 (2026-12-14): a piece hung at a fixed
  // world height is mid-sky whenever GD's camera sits higher (it follows the player), so boughs, fronds, ledges, branches and
  // chains read as things hanging from nothing even with stems; the open-sky scenes frame with near ground rows instead.
  // Dark pieces hung from the view's top edge (o.kind: bough, needles, branch, fronds, ledge, drip,
  // chain) now and then, out of the play lane, a dark colour, never hazard black (layerColour keeps NEAR_LUMA)
  // a frame piece hangs FROM something above the view: a stem / post rises from its bar out of the top in rows of 50 (GD culls by
  // centre); GD's view reaches higher than our render, so a bar alone read as a banner or lamp hanging from nothing (laptop run 3)
  frame(x0, x1, base, o, R) { const out = [], kinds = [].concat(o.kind || "bough");
    for (let x = x0 + R() * 400; x < x1; x += (o.gap ?? 1300) * (0.6 + R() * 0.9)) if (R() < (o.share ?? 0.75)) {
      const k = kinds[Math.floor(R() * kinds.length)], s = (o.size ?? 200) * (0.8 + R() * 0.4), mx = x - s * 0.55 * (k === "fronds" ? 0 : 1), mw = Math.max(8, s * (k === "ledge" ? 0.5 : 0.09));
      for (let y = base - s * 0.08; y < base + (o.mount ?? 520); y += 50) out.push(rect(mx, y + 25, mw * (1 + (y - base) / 900), 50, -0.04));
      out.push(...el(k, x, base, s, R, o)); }
    return out; },
  specks(x0, x1, base, o, R) { const out = [];
    for (let x = x0; x < x1; x += (o.gap ?? 60) * (0.4 + R() * 1.2)) out.push(...E.speck(x, base + R() * (o.band ?? 300), (o.size ?? 6) * (0.6 + R() * 0.8), R));
    return out; },
  // clouds scattered in a height band
  clouds(x0, x1, base, o, R) {
    const out = [], s0 = o.size ?? 110;
    const vp = vpick(R, o.kinds ? o.kinds.length : 4);
    for (let x = x0; x < x1; x += s0 * (o.gap ?? 2.2) * (0.6 + R() * 0.9))
      out.push(...el("cloud", x, base + (R() - 0.5) * (o.band ?? 80), s0 * (0.6 + R() * 0.7), R, { v: o.kinds ? o.kinds[vp()] : vp() }));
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
      { row: "orb", d: 1, base: 300, tint: [255, 250, 210], o: { at: 200, size: 46, rays: 4, horizon: 120 }, mod: 0.98 },
      { row: "clouds", d: 0.9, base: 330, tint: [250, 252, 255], fog: 0.15, o: { size: 120 }, mod: 0.92 },
      { row: "mountains", d: 0.85, base: 40, tint: [80, 110, 170], o: { h: 200 }, mod: 0.92 },
      { row: "hills", d: 0.6, base: 50, tint: [70, 150, 80], o: { h: 80, trees: "round", treeSize: 44 }, mod: 0.72 },
      { row: "birds", d: 0.8, base: 280, tint: [40, 60, 90], o: { gap: 500 }, mod: 0.85 },
      { row: "focal", d: 0.5, base: 40, tint: [60, 125, 70], o: { kind: "windmill", size: 260, gap: 1150 }, mod: 0.6 },
      { row: "props", d: 0.4, base: 22, tint: [40, 110, 50], o: { gap: 650 }, mod: 0.45 },
      { row: "trees", d: 0.35, base: 20, tint: [30, 95, 45], o: { kind: ["facet", "round", "poplar"], size: 125, bushes: true, rocks: true, grass: 56, open: 0.3, fruit: 0.5 }, mod: 0.4 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [60, 120, 140], o: { style: "pond" }, mod: 0.1 },
    ] },
  forest: { note: "dusk: a low sun, layered pine ridges fading into orange fog",
    pal: { top: [40, 30, 80], hor: [255, 165, 95], glow: [255, 200, 130], lit: [255, 230, 170] },
    layers: [
      { row: "orb", d: 1, base: 120, tint: [255, 200, 140], o: { at: 590, size: 70, rays: 5, horizon: 110 }, mod: 0.98 },
      { row: "clouds", d: 0.95, base: 340, tint: [230, 130, 140], o: { size: 140, gap: 3 }, mod: 0.94 },
      { row: "hills", d: 0.85, base: 60, tint: [110, 60, 110], o: { h: 120, trees: "pine", treeSize: 50 }, mod: 0.92 },
      { row: "trees", d: 0.65, base: 40, tint: [60, 40, 80], o: { kind: "pine", size: 120, gap: 0.3, open: 0.3, fill: false }, mod: 0.76 },
      { row: "trees", d: 0.3, base: 20, tint: [30, 25, 50], o: { kind: "pine", size: 170, gap: 0.32, open: 0.25, fill: false }, mod: 0.55 },
      { row: "birds", d: 0.7, base: 250, tint: [40, 25, 50], o: { gap: 700 }, mod: 0.82 },
      { row: "props", d: 0.3, base: 15, tint: [50, 35, 55], o: { kinds: ["cottage", "sign", "fence"], gap: 1100 }, mod: 0.4 },
      { row: "trees", d: 0.15, base: 0, tint: [12, 10, 22], o: { kind: "pine", size: 250, gap: 0.5, grass: 60, rocks: true, open: 0.4 }, mod: 0.32 },
      { row: "under", z: "B2", d: 0.15, base: -45, tint: [40, 28, 34], o: { style: "soil", glowworms: true }, mod: 0.1 },
    ] },
  city: { note: "night: a moon, three skyline depths with lit windows, haze between",
    pal: { top: [16, 22, 58], hor: [80, 92, 165], glow: [170, 190, 255], lit: [255, 225, 150] },
    layers: [
      { row: "orb", d: 1, base: 300, tint: [230, 235, 255], o: { at: 230, size: 50, moon: true }, mod: 0.98 },
      { row: "city", d: 0.9, base: 40, tint: [70, 80, 140], o: { size: 200, winShare: 0.12, open: 0.05 }, mod: 0.93 },
      { row: "focal", d: 0.7, base: 35, tint: [50, 58, 110], o: { kind: "building", roof: "spire", size: 330, gap: 1100 }, mod: 0.8 },
      { row: "city", d: 0.6, base: 30, tint: [36, 42, 90], o: { size: 170, winShare: 0.25 }, mod: 0.72 },
      { row: "city", d: 0.3, base: 10, tint: [14, 16, 40], o: { size: 165, winShare: 0.35, open: 0.25 }, mod: 0.42 },
      { row: "lamps", z: "B2", d: 0.2, base: 0, tint: [20, 22, 45], o: { gap: 170, size: 80 }, mod: 0.38 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [22, 24, 50], o: { style: "street" }, mod: 0.1 },
    ] },
  hell: { note: "hell: a blood sun, burnt city, black dead trees in red haze",
    pal: { top: [62, 10, 14], hor: [200, 50, 20], glow: [255, 110, 40], lit: [255, 140, 50] },
    layers: [
      { row: "orb", d: 1, base: 200, tint: [255, 120, 60], o: { at: 220, size: 80, rays: 4, horizon: 110 }, mod: 0.98 },
      { row: "mountains", d: 0.9, base: 40, tint: [120, 30, 30], o: { h: 240, snow: false }, mod: 0.93 },
      { row: "focal", d: 0.75, base: 40, tint: [90, 20, 20], o: { kind: "volcano", size: 300, gap: 1200 }, mod: 0.85 },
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
      { row: "orb", d: 1, base: 230, tint: [255, 228, 190], o: { at: 610, size: 40, horizon: 120, rays: 3 }, mod: 0.98 },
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
  // ---- the six new scenes (Evgeni 2026-12-14: "All scenes")
  beach: { note: "sunset sea: a low sun and its road on the water, a headland, boats, palms on the sand, a lighthouse",
    pal: { top: [70, 48, 120], hor: [255, 168, 118], glow: [255, 190, 120], lit: [255, 232, 185] },
    layers: [
      { row: "orb", d: 1, base: 150, tint: [255, 214, 150], o: { at: 600, size: 62, horizon: 105, reflect: 78, reflectH: 55 }, mod: 0.98 },
      { row: "clouds", d: 0.9, base: 300, tint: [255, 160, 180], o: { size: 140, kinds: [1, 1, 3, 0], gap: 2.6 }, mod: 0.94 },
      { row: "mountains", d: 0.92, base: 72, tint: [120, 70, 130], o: { h: 60, kinds: [2, 0], snow: false }, mod: 0.95 },
      { row: "sea", d: 0.7, base: 72, tint: [64, 84, 168], o: { h: 60 }, mod: 0.95 },
      { row: "props", d: 0.75, base: 30, tint: [70, 50, 90], o: { kinds: ["boat"], gap: 900, size: 45 }, mod: 0.9 },
      { row: "focal", d: 0.6, base: 26, tint: [235, 215, 190], o: { kind: "lighthouse", size: 220, gap: 1300, first: 300 }, mod: 0.82 },
      { row: "birds", d: 0.7, base: 260, tint: [70, 40, 70], o: { gap: 700 }, mod: 0.85 },
      { row: "props", d: 0.45, base: 22, tint: [120, 80, 60], o: { kinds: ["pier"], gap: 1500, size: 70 }, mod: 0.5 },
      { row: "trees", d: 0.36, base: 18, tint: [215, 160, 105], o: { kind: "rock", size: 40, gap: 4, open: 0.2, fill: false }, mod: 0.42 },
      { row: "trees", d: 0.35, base: 18, tint: [40, 70, 50], o: { kind: "palm", size: 190, gap: 1.0, open: 0.5, fill: false, ground: false, spread: 6 }, mod: 0.42 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [48, 112, 150], o: { style: "surf" }, mod: 0.1 },
    ] },
  canyon: { note: "desert noon: banded mesas in two depths, a rock arch, cacti, vultures, a pale hazy sky",
    pal: { top: [80, 140, 210], hor: [250, 218, 175], glow: [255, 240, 205], lit: [255, 246, 222] },
    layers: [
      { row: "orb", d: 1, base: 330, tint: [255, 250, 230], o: { at: 150, size: 36, horizon: 70 }, mod: 0.98 },
      { row: "clouds", d: 0.95, base: 340, tint: [255, 250, 245], o: { size: 120, kinds: [1, 3], gap: 3 }, mod: 0.95 },
      { row: "mountains", d: 0.9, base: 40, tint: [210, 130, 100], o: { h: 150, kinds: [3, 3, 0], snow: false }, mod: 0.93 },
      { row: "mountains", d: 0.65, base: 32, tint: [195, 95, 60], o: { h: 220, kinds: [3], snow: false }, mod: 0.74 },
      { row: "focal", d: 0.55, base: 30, tint: [175, 85, 52], o: { kind: "arch", size: 260, gap: 1200 }, mod: 0.66 },
      { row: "birds", d: 0.72, base: 280, tint: [80, 50, 40], o: { gap: 900, size: 30 }, mod: 0.85 },
      { row: "trees", d: 0.36, base: 15, tint: [200, 150, 100], o: { kind: "rock", size: 50, gap: 2.5, open: 0.3, fillBush: "rock" }, mod: 0.42 },
      { row: "trees", d: 0.35, base: 15, tint: [90, 130, 70], o: { kind: "cactus", size: 130, gap: 1.0, open: 0.4, fill: false, ground: false }, mod: 0.42 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [160, 80, 50], o: { style: "soil", roots: false }, mod: 0.1 },
    ] },
  underwater: { note: "under the sea: light shafts from the surface, reef rocks, kelp forest, a wreck, coral, fish, bubbles",
    rays: 0.1, light: "left",
    pal: { top: [8, 40, 92], hor: [40, 140, 172], glow: [140, 230, 255], lit: [210, 250, 255] },
    layers: [
      { row: "shafts", d: 1, base: 430, tint: [140, 230, 255], o: { gap: 240 }, mod: 0.95 },
      { row: "mountains", d: 0.9, base: 40, tint: [30, 90, 125], o: { h: 150, kinds: [2, 1], snow: false }, mod: 0.92 },
      { row: "trees", d: 0.65, base: 30, tint: [40, 115, 95], o: { kind: "kelp", size: 230, gap: 0.35, open: 0.35, fill: false }, mod: 0.74 },
      { row: "birds", d: 0.62, base: 220, tint: [60, 120, 160], o: { kind: "fish", gap: 600, size: 30 }, mod: 0.72 },
      { row: "focal", d: 0.5, base: 26, tint: [30, 52, 66], o: { kind: "wreck", size: 280, gap: 1300 }, mod: 0.62 },
      { row: "trees", d: 0.35, base: 12, tint: [200, 90, 120], o: { kind: "coral", size: 120, gap: 0.6, open: 0.3, rocks: true }, mod: 0.42 },
      { row: "specks", z: "B2", d: 0.3, base: 20, tint: [180, 240, 255], o: { gap: 70, band: 360, size: 4 }, mod: 0.36 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [190, 165, 120], o: { style: "sand" }, mod: 0.1 },
    ] },
  cave: { note: "crystal cave: a dark vault, hanging stalactites, stalagmites, glowing crystal clusters on rock mounds, a still pool",
    light: "left",
    pal: { top: [14, 10, 32], hor: [48, 32, 84], glow: [110, 220, 255], lit: [200, 246, 255] },
    layers: [
      { row: "ceiling", d: 0.85, base: 320, tint: [50, 36, 84], o: { size: 50, gap: 70 }, mod: 0.9 },
      { row: "mountains", d: 0.85, base: 40, tint: [52, 40, 90], o: { h: 140, kinds: [2, 1], snow: false }, mod: 0.9 },
      { row: "trees", d: 0.6, base: 30, tint: [66, 50, 110], o: { kind: "stalagmite", size: 120, gap: 0.8, open: 0.4, fill: false }, mod: 0.72 },
      { row: "focal", d: 0.5, base: 30, tint: [70, 190, 225], o: { kind: "crystal", size: 150, gap: 1100, skirtHsv: { hue: 45, sat: -0.45 }, skirtT: -0.5 }, mod: 0.62 },
      { row: "ceiling", d: 0.45, base: 355, tint: [32, 24, 56], o: { size: 110, gap: 130 }, mod: 0.55 },
      { row: "trees", d: 0.35, base: 12, tint: [95, 175, 225], o: { kind: "crystal", size: 90, gap: 1.1, open: 0.45, ground: true, fill: false, groundHsv: { hue: 45, sat: -0.45 }, groundT: -0.55 }, mod: 0.42 },
      { row: "specks", z: "B2", d: 0.3, base: 30, tint: [120, 220, 255], o: { gap: 120, band: 260, size: 4 }, mod: 0.36 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [36, 40, 86], o: { style: "pool" }, mod: 0.1 },
      { row: "frame", z: "B1", d: 0.05, base: 380, tint: [22, 16, 36], o: { kind: "drip", size: 160, gap: 1100 }, mod: 0.05 },
    ] },
  skyislands: { note: "sky islands: floating rocks with trees and waterfalls, clouds below and between, a bright sun",
    pal: { top: [30, 80, 196], hor: [104, 158, 232], glow: [255, 246, 214], lit: [255, 255, 250] },
    layers: [
      { row: "orb", d: 1, base: 320, tint: [255, 250, 225], o: { at: 170, size: 50, rays: 4 }, mod: 0.98 },
      { row: "clouds", d: 0.95, base: 330, tint: [250, 252, 255], o: { size: 130, kinds: [0, 1, 3] }, mod: 0.94 },
      { row: "islands", d: 0.88, base: 170, tint: [150, 160, 210], o: { size: 80, band: 160, gap: 420, trees: false, falls: 0 }, mod: 0.92 },
      { row: "clouds", d: 0.8, base: 30, tint: [245, 248, 255], o: { size: 170, kinds: [1, 0], gap: 1.1, band: 40 }, mod: 0.86 },
      { row: "focal", d: 0.55, base: 150, tint: [120, 88, 70], fog: 0.2, tk: 0.85, o: { kind: "island", size: 300, gap: 1250, falls: 1 }, mod: 0.68 },
      { row: "islands", d: 0.5, base: 120, tint: [112, 84, 68], fog: 0.22, tk: 0.85, o: { size: 150, band: 140, gap: 650, falls: 0 }, mod: 0.6 },
      { row: "birds", d: 0.7, base: 300, tint: [70, 90, 130], o: { gap: 700 }, mod: 0.82 },
      { row: "clouds", d: 0.35, base: 10, tint: [196, 214, 246], o: { size: 150, kinds: [0, 1], gap: 0.9, band: 30 }, mod: 0.42 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [150, 170, 222], o: { style: "cloudsea", fade: 0.02 }, mod: 0.1 },
    ] },
  factory: { note: "factory dusk: a smoggy sun, halls with sawtooth roofs and smokestacks, pipe runs, tanks, a cooling tower",
    pal: { top: [46, 36, 62], hor: [215, 122, 82], glow: [255, 170, 90], lit: [255, 192, 105] },
    layers: [
      { row: "orb", d: 1, base: 210, tint: [255, 180, 110], o: { at: 620, size: 58, horizon: 90 }, mod: 0.98 },
      { row: "clouds", d: 0.92, base: 320, tint: [150, 110, 120], o: { size: 150, kinds: [1, 1, 0], gap: 2.4 }, mod: 0.94 },
      { row: "focal", d: 0.9, base: 40, tint: [115, 72, 82], o: { kind: "factory", size: 230, gap: 360, first: 0 }, mod: 0.93 },
      { row: "pipes", d: 0.62, base: 30, tint: [100, 64, 64], o: { size: 60 }, mod: 0.72 },
      { row: "focal", d: 0.52, base: 30, tint: [95, 66, 58], o: { kind: "cooltower", size: 260, gap: 1200 }, mod: 0.62 },
      { row: "focal", d: 0.35, base: 10, tint: [52, 36, 42], o: { kind: "factory", size: 190, gap: 330, first: 0 }, mod: 0.42 },
      { row: "lamps", z: "B2", d: 0.25, base: 0, tint: [40, 30, 36], o: { gap: 260, size: 80 }, mod: 0.38 },
      { row: "under", z: "B2", d: 0.2, base: -45, tint: [56, 40, 46], o: { style: "grate" }, mod: 0.1 },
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
const HAZE_SKY = 0.3, TEMP_T = 0.12, WARM = 12, COOL = 14;   // haze toward the sky top; hue swing of a tone of TEMP_T toward the light / sky (degrees, at most)
const NEAR_LUMA = 55, lumaOf = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
function layerColour(pal, Lr) {
  // ATMOSPHERE (Evgeni 2026-12-14, his reference): each row further back is lighter, bluer and lower in contrast. The haze a row
  // fades into is the horizon pulled toward the sky's top colour by the row's depth (HAZE_SKY), so far ridges turn sky-coloured,
  // not just pale; contrast falls with depth through tk (scene()).
  const haze = mix(pal.hor, pal.top, HAZE_SKY * Math.min(1, Lr.d));
  const c = mix(Lr.tint, haze, Lr.fog ?? Math.min(0.92, Math.max(0.1, Math.pow(Lr.d, 1.3) * 1.0)));   // stronger haze far, a touch near
  for (let k = 0; k < 200; k += 2) { const t = c.map(q => Math.min(255, q + k)); if (lumaOf(t.map(q => Math.max(0, q - 38))) >= NEAR_LUMA) return t; }
  return c;
}

// THE VALUE LADDER (Evgeni 2026-12-14, his reference: "each row further back is lighter"): the ground rows, near to far, each at
// least LADDER luma per unit of depth lighter than the nearer one. Without it the dark scenes (city, hell, factory, cave) had
// every row at the NEAR_LUMA floor (luma ~94 from front to back): no depth from value at all. A row too dark is lifted by an
// even add (which also lowers its saturation: far = paler). Not under a dark haze (cave). tools/bgjudge.js HAZE checks it.
const LADDER = 60, GROUND_ROWS = new Set(["hills", "mountains", "trees", "city", "focal", "islands", "ceiling", "pipes", "sea"]);
function ladder(pal, layers) {
  const cols = layers.map(L => layerColour(pal, L));
  if (lumaOf(pal.hor) < 70) return cols;   // a dark haze (the cave): far recedes into the dark, the floor (NEAR_LUMA) leaves no ladder
  const idx = layers.map((L, i) => i).filter(i => GROUND_ROWS.has(layers[i].row)).sort((a, b) => layers[a].d - layers[b].d);
  for (let k = 1; k < idx.length; k++) { const n = idx[k - 1], f = idx[k], need = lumaOf(cols[n]) + LADDER * (layers[f].d - layers[n].d);
    for (let add = 0; add < 200 && lumaOf(cols[f]) < need - 0.5; add += 2) cols[f] = cols[f].map(q => Math.min(255, q + 2)); }
  return cols;
}

// pieces -> GD objects on one channel (tones as additive HSV value), polygons as right-triangle pairs with a bar under
// each seam (tools/triseams.js), disks 497, squares 211
function toObjects(pieces, o) {
  // WARM LIGHT, COOL SHADE (Evgeni 2026-12-14, his reference's concepts): a tone is not only lighter / darker but warmer / cooler.
  // A lit piece (t > 0) turns its hue toward the light (o.warm degrees at t = TEMP_T), a shaded one (t < 0) toward the sky
  // (o.cool) and a little richer. Pieces with their own hue (fruit, roofs, wood) keep it; light-channel pieces are the light.
  const tk = o.tk ?? 1, temp = p => { if (p.ch || p.hue != null || !p.t) return [0, 0]; const f = Math.min(1, Math.abs(p.t) / TEMP_T);
    return p.t > 0 ? [(o.warm || 0) * f, 0] : [(o.cool || 0) * f, 0.08 * f]; };
  const hsv = p => { const [dh, ds] = temp(p), h = Math.round((p.hue || 0) + dh), sa = (p.sat || 0) + ds;
    return (p.t || h || sa) ? { 41: "1", 43: `${h}a${r3(1 + sa)}a${r3((p.t || 0) * (p.ch ? 1 : tk))}a0a1` } : {}; }, out = [];
  let zo = o.zo0 ?? 0;
  const put = (id, x, y, sx, sy, rot, fx, p, chOverride) => {
    const props = Object.assign({ 21: String(chOverride || o.ch), 24: String(o.z), 25: String(zo), 128: r3(sx), 129: r3(sy) }, hsv(p));
    if (o.groups && o.groups.length) props[57] = o.groups.join(".");
    out.push({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: +(((rot % 360) + 360) % 360).toFixed(2), flipX: !!fx, flipY: false, props });
  };
  for (const p of pieces) {
    const ch = p.ch === "lit" ? o.lit : p.ch === "glow" ? o.glow : p.ch === "ray" ? o.ray : null;
    if (p.k === "disk") put(497, p.x, p.y, p.w / 50, p.h / 50, p.rot || 0, false, p, ch);
    else if (p.k === "rect") {   // wide flat rects in pieces of <= MAXW: GD culls an object by its centre, so a strip wider
      // than the view vanished whole once its centre left the screen (Evgeni on the lab in GD: "something is flashing")
      if (Math.abs(p.rot || 0) >= 1 || p.w <= MAXW) put(211, p.x, p.y, p.w / 30, p.h / 30, p.rot || 0, false, p, ch);
      else for (const [u, v] of tiles(p.x - p.w / 2, p.x + p.w / 2)) put(211, (u + v) / 2, p.y, (v - u) / 30, p.h / 30, 0, false, p, ch);
    }
    else if (p.k === "rt") {   // 693 unturned: right angle bottom-right; flipX -> bottom-left; turned 180 -> top-left
      const c = p.corner, fx = c === "bl" || c === "tr", rot = c === "tl" || c === "tr" ? 180 : 0;
      put(693, p.x, p.y, p.w / 30, p.h / 30, rot + (p.rot || 0), fx, p, ch);
    }
    else if (p.k === "poly") {
      const pts = p.pts.map(([x, y]) => [x, -y]);
      for (const t of SV.triangulate(pts)) {
        const halves = SV.triToRight(t, [0, 0, 0], 1, 0.8);
        if (halves.length === 2 && o.seams !== false && !p.noSeam) {       // a bar along the shared leg: altitude foot H -> apex C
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
const FADE_A = 0.4;   // s: one phase of a scene switch (sky / scenery)
function scene(name, x0, x1, o = {}) {
  const S0 = typeof name === "string" ? SCENES[name] : name; if (!S0) throw new Error("bgart: no scene " + name);
  // o.skip: rows left out (["under"] where a level's own floor rows cover the scene's foot; tools/structdeco.js bgart)
  const S = o.skip && o.skip.length ? Object.assign({}, S0, { layers: S0.layers.filter(l => !o.skip.includes(l.row)) }) : S0;
  const R = rng(o.seed ?? 7), ch0 = o.ch0 ?? 520, g0 = o.g0 ?? 6100, W = o.screen ?? 820, dy = o.y ?? LIFT;
  // ONE light per scene: S.light ("left" / "right"), else the side of the screen its sun / moon stands on
  const orbL = S.layers.find(l => l.row === "orb"), lightAt = orbL && orbL.o && orbL.o.at != null ? orbL.o.at : 200;
  LIGHT = S.light ? (S.light === "right" ? 1 : -1) : (lightAt > W / 2 ? 1 : -1);
  const CH = { lit: ch0, glow: ch0 + 1, fog: ch0 + 2, ray: ch0 + 16 }, channels = {
    [CH.ray]: { rgb: S.pal.glow, blend: true, opacity: S.rays ?? 0.06 },
    [CH.lit]: { rgb: S.pal.lit }, [CH.glow]: { rgb: S.pal.glow, blend: true, opacity: 0.6 }, [CH.fog]: { rgb: S.pal.hor, opacity: 0.55 } };
  const objects = [], groups = [], FX = require("./effects.js"), T = FX.T, K = require("./scenekit.js");
  // a lock that would start in the first ~250 units starts as a load trigger instead (x -2): GD drew the layers a step off for one
  // frame where the lock engaged (laptop run 3: the trees jumped at 0.9 s, x 275), in view right after the start
  const xLock0 = o.xLock ?? x0 - 2 * W, xLock = xLock0 < 250 ? -2 : xLock0, Z = ["B5", "B5", "B4", "B4", "B3", "B3", "B3"];
  // the sky, locked like the farthest layer
  const gSky = g0; groups.push(gSky); const base = [gSky], ord = o.order ?? 0; channels[ch0 + 15] = { rgb: S.pal.hor };
  // o.mods === false: nothing is locked (a held, static camera), so the sky spans the stretch itself
  { const sm = o.mods === false ? 0 : 0.98, a = x0 - sm * (x0 - xLock) - 0.75 * W, b = x1 - sm * (x1 - xLock) + 0.75 * W;   // it barely scrolls: 3/4 of a view each side is room enough
    // THE SKY IS OPAQUE BANDS, NOT A GRADIENT OBJECT (laptop run 4, 2026-12-13: the 1293 gradient tiles were missing along the
    // view's left, right and top edges, a frame of slightly different sky; GD culls 1293 differently from 211). Rows (SKY_STEP)
    // units on ONE channel (the horizon colour), each row shifted to its own colour by exact additive HSV (h, s, v), even steps
    // (rows of 18 showed as stripes in the dusk sky's wide purple -> orange range); below: the horizon colour, above: the top colour. Tiles of MAXW (culled by centre).
    // FULLY OUR OWN (Evgeni 2026-12-13: "we should do full our own"): it covers the whole view height, GD's background never shows.
    const h0 = hsvOf(S.pal.hor), shift = c => { const q = hsvOf(c); let dh = q[0] - h0[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
      return `${Math.round(dh)}a${r3(q[1] - h0[1])}a${r3(q[2] - h0[2])}a1a1`; };
    // rows ABUT on whole units, never overlap: during a scene crossfade (alpha) an overlap doubled and every row edge showed as a
    // line, like blinds (laptop run 5)
    const band = (y0, y1, hsv) => { for (const [u, v] of tiles(a, b)) objects.push(K.obj(211, (u + v) / 2, (y0 + y1) / 2,
      { ch: ch0 + 15, z: "B5", zo: -4000 + ord, sx: (v - u) / 30, sy: (y1 - y0) / 30, groups: [gSky], hsv: hsv || undefined })); };
    // the cover's rows are short too (COVER_ROW): GD (and our renderer) cull by the CENTRE vertically as well, so a 150-tall row
    // whose centre sat over the view's top was dropped and left a strip of other sky along the top (laptop run 4)
    if (o.cover !== false) for (let y = dy - 160; y < dy - 10; y += COVER_ROW) band(y, Math.min(dy - 10, y + COVER_ROW), null);
    const top = dy + SKY_H, D = Math.max(...S.pal.hor.map((q, i) => Math.abs(q - S.pal.top[i])));
    // as few rows as keep each step <= SKY_STEP RGB (run 5: steps of 2-4 RGB were invisible; every row costs ~10 objects of lag)
    const n = Math.max(4, Math.ceil(D / SKY_STEP)), rowH = Math.ceil((SKY_H + 10) / n);
    for (let k = 0; k < n && dy - 10 + k * rowH < top; k++) { const t = (k + 0.5) / n; band(dy - 10 + k * rowH, Math.min(top, dy - 10 + (k + 1) * rowH), shift(mix(S.pal.hor, S.pal.top, t))); }
    if (o.cover !== false) for (let y = top; y < dy + 900; y += COVER_ROW) band(y, y + COVER_ROW, shift(S.pal.top));
    if (o.mods !== false) objects.push(T.lockPlayer(xLock, gSky, Math.max(1, (x1 - xLock) / 150 + 2), { modX: 0.98 })); }
  const cols = ladder(S.pal, S.layers);
  S.layers.forEach((Lr, i) => {
    const ch = ch0 + 3 + i, g = g0 + 1 + i, mod = o.mods === false ? 0 : Lr.mod, z = Lr.z || (Lr.row === "orb" ? "B4" : Z[Math.min(Z.length - 1, Math.round((1 - Lr.d) * 6))]);   // the orb's glow blends: GD draws blending under every plain object of its layer, so on B5 the sky cover hid its halo
    channels[ch] = { rgb: cols[i] }; groups.push(g); if (Lr.row === "under") base.push(g);
    // the stretch this layer's content needs: where it sits when the player is at x0 .. x1
    const a = x0 - mod * (x0 - xLock) - W, b = x1 - mod * (x1 - xLock) + W;
    DEPTH = Lr.d; FOCUS = Lr.row === "focal" && Lr.d < FAR_D;   // a far "focal" row is a skyline (factory), not the set piece
    const pieces = Lr.row === "orb" ? ROWS.orb(x0 - mod * (x0 - xLock), 0, Lr.base + dy, Lr.o || {}, R) : ROWS[Lr.row](a, b, Lr.base + dy, Lr.o || {}, R);
    // DEPTH (Evgeni 2026-12-13: "increase the 3d effect even more"; "softer at some places to make sure doesnt look like the
    // gameplay"): far layers keep a third of their shading (flat, hazy), the nearest keep most of it but never all
    // contrast falls with depth (far rows keep a quarter of their shading); the focal set piece keeps the most
    const tk = Lr.tk ?? (Lr.row === "focal" ? Math.max(0.8, 0.95 - Lr.d * 0.3) : Math.max(0.25, 0.95 - Lr.d * 0.8));
    // warm / cool: the turn from this layer's hue toward the light's and the sky's, at most WARM / COOL degrees, less far away
    const lc = channels[ch].rgb, hl = hsvOf(lc), turn = (to, mx) => { const q = hsvOf(to); if (q[1] < 0.12 || hl[1] < 0.08) return 0;
      let d = q[0] - hl[0]; if (d > 180) d -= 360; if (d < -180) d += 360; return Math.max(-mx, Math.min(mx, d)) * (1 - 0.6 * Lr.d); };
    const warm = turn(S.pal.glow, WARM), cool = turn(S.pal.top, COOL);
    objects.push(...toObjects(pieces, { ch, lit: CH.lit, glow: CH.glow, ray: CH.ray, z: L[z], zo0: i * 400 - 3000 + (Lr.row === "under" ? ord * 400 : 0), groups: [g], tk, warm, cool }));
    if (Lr.d >= 0.5 && ["hills", "mountains", "trees", "city"].includes(Lr.row)) {      // the fog band in front of a ground layer's foot (never birds / specks: a fog band at their height was a pale strip across the top of the sky)
      const fh = 40 + Lr.d * 80;
      for (const [u, v] of tiles(a, b, GMAXW)) objects.push(K.obj(1293, (u + v) / 2, Lr.base + dy + fh / 2 - 10, { ch: CH.fog, z, zo: i * 400 - 3000 + 390, sx: (v - u) / 15, sy: fh / 30, groups: [g] }));
    }
    DEPTH = 0; FOCUS = false;
    if (mod > 0) objects.push(T.lockPlayer(xLock, g, Math.max(1, (x1 - xLock) / 150 + 2), { modX: mod }));
  });
  // a scene already in view at the level's start is never hidden: hide-at-start fired a frame late and then faded it in again,
  // a flash right after the start (Evgeni, laptop run 2026-12-13: "small flash ... a bit after i enter the oak trees")
  // THE SWITCH BETWEEN TWO SCENES NEVER MIXES THEIR SCENERY (2026-12-14, the underwater -> hell crossfade: every layer of both at
  // half alpha for ~1.5 s, a wreck inside a burning city). fade = [xIn, xOut], both SWITCH points: the sequence starts 0.6 view
  // before each. Out: the scenery fades out nearest first over FADE_A s; the sky and the under rows stay until the next scene's are
  // in. In: the sky and under rows fade in on top (o.order lifts this scene's in their zo), then the scenery grows in farthest first.
  // So a frame shows old scenery on its sky, a sky crossfade, or new scenery: never both worlds.
  if (o.fade) { const v = o.speed ?? 311.6, A = FADE_A * v, xin = o.fade[0] - W * 0.6, xout = o.fade[1] - W * 0.6;
    const scen = groups.filter(g => !base.includes(g)), nS = Math.max(1, scen.length - 1);   // scen: far -> near (layer order)
    if (xin > W / 2) {
      for (const g of groups) objects.push(K.alpha(o.fade[2] ?? -2, g, 0, 0));
      // (GD run 4: ~400 units of bare gradient over the old floor at every switch) the new sky is in by +0.5 A, when the old
      // scenery is out, and the new scenery starts right then, farthest first, all in by ~+1.2 A
      for (const g of base) objects.push(K.alpha(xin, g, 1, FADE_A * 0.5));
      scen.forEach((g, k) => objects.push(K.alpha(xin + A * 0.5 + (k / nS) * A * 0.25, g, 1, FADE_A * 0.6))); }
    scen.forEach((g, k) => objects.push(K.alpha(xout - A * 0.5 + ((nS - k) / nS) * A * 0.4, g, 0, FADE_A * 0.6)));
    for (const g of base) objects.push(K.alpha(xout + A * 1.05, g, 0, 0)); }
  const count = objects.filter(q => ![901, 1007].includes(q.id)).length;
  return { objects, channels, sky: S.pal.top, horizon: S.pal.hor, groups, count, note: S.note };
}

module.exports = { ladder, GROUND_ROWS, LADDER, hsvOf, feet, texture, BIG_SHARE, DETAIL, areaOf, inside, E, ROWS, SCENES, scene, toObjects, layerColour, rng, el, xform, light: () => LIGHT };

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
