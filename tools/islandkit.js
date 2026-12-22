// tools/islandkit.js -- floating islands, hazards and dream gates per world, drawn from GD's flat shapes (used by tools/rgbreal.js;
// Evgeni 2026-12-22 on the RGB dream: "much prettier than it is and maybe much more thematic").
// The play objects stay what they are (hidden, key 135); this kit only draws them, so what you see is where you die or land:
//   island(slab)   a one-block-thick platform: a crust with drips on the side you walk on, ragged rock where the spikes are
//   spike(q)       one hazard on a walking side: dark shard, bright rim, a glow (brighter than anything round it)
//   sea / roof     the deadly bottom and top of the world (lava / thorn bog / abyss, hanging rock)
//   gate(x, y)     a hole in a cloud bank that shows the next world, with a smaller gate inside it (the recursion)
// Worlds: volcano (0), forest (1), sea (2); each has 16 colour channels from CH0 + 16 w (channels() gives them for the header).
// Everything returns GD objects; random parts are seeded. Wide pieces stay <= 150 units (GD culls by centre).
const K = require("./scenekit.js");
const CH0 = 600, MAXW = 150, r1 = v => +(+v).toFixed(2);
const WORLDS = [
  { key: "volcano", body: [40, 12, 20], shade: [24, 6, 13], crust: [226, 78, 26], edge: [255, 196, 92], vein: [255, 112, 38], rim: [255, 214, 140], spike: [26, 4, 8], core: [255, 92, 30], glow: [255, 96, 32], cloud: [120, 40, 52], cloudHi: [196, 84, 72], cloudLo: [70, 20, 36], sky: [200, 52, 28], sky2: [92, 16, 26], far: [110, 24, 28] },
  { key: "forest", body: [40, 34, 30], shade: [22, 24, 22], crust: [66, 158, 62], edge: [186, 240, 118], vein: [92, 74, 50], rim: [226, 255, 170], spike: [10, 26, 16], core: [120, 230, 90], glow: [120, 240, 110], cloud: [150, 206, 170], cloudHi: [216, 246, 214], cloudLo: [84, 146, 122], sky: [150, 214, 160], sky2: [36, 104, 104], far: [44, 112, 84] },
  { key: "sea", body: [16, 34, 74], shade: [8, 18, 46], crust: [40, 160, 190], edge: [150, 244, 255], vein: [58, 120, 190], rim: [186, 250, 255], spike: [6, 12, 36], core: [70, 190, 255], glow: [70, 180, 255], cloud: [92, 140, 214], cloudHi: [176, 220, 255], cloudLo: [44, 78, 156], sky: [48, 150, 196], sky2: [12, 48, 112], far: [22, 80, 128] },
];
const NAMES = ["body", "shade", "crust", "edge", "vein", "rim", "spike", "core", "glow", "cloud", "cloudHi", "cloudLo", "sky", "sky2", "far"];
const ch = (w, n) => CH0 + 16 * w + NAMES.indexOf(n);
const channels = () => { const o = {}; WORLDS.forEach((W, w) => NAMES.forEach(n => { o[ch(w, n)] = { rgb: W[n], blend: n === "glow", opacity: n === "glow" ? 0.55 : 1 }; })); return o; };
const rng = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- shapes ----
const rect = (x0, y0, x1, y1, c, z, zo, groups, rot) => { const out = []; if (rot) return [K.obj(211, (x0 + x1) / 2, (y0 + y1) / 2, { ch: c, z, zo, sx: (x1 - x0) / 30, sy: (y1 - y0) / 30, groups, rot })];
  for (let a = x0; a < x1 - 0.01; a += MAXW) { const b = Math.min(x1, a + MAXW); out.push(K.obj(211, (a + b) / 2, (y0 + y1) / 2, { ch: c, z, zo, sx: (b - a + 0.6) / 30, sy: (y1 - y0) / 30, groups })); } return out; };
const disk = (x, y, r, c, z, zo, groups) => K.obj(1764, x, y, { ch: c, z, zo, s: r / 4, groups });   // 1764 is 8 units wide
// a round soft light: additive disks, each a little smaller (never 50 / 497, which GD scales with the music); a big one gets more
// steps, so no ring edge shows (round 1: three steps over 500 units read as a target)
const glow = (x, y, w, h, c, z, zo, groups, v0 = 0.8) => Array.from({ length: Math.max(3, Math.min(12, Math.round(Math.max(w, h) / 42))) }, (_, i, l) => i).map((i, _, l) => [1 - i / l.length, r1(v0 / l.length)]).map(([k, v]) => K.obj(1764, x, y, { ch: c, z, zo, sx: w * k / 8, sy: h * k / 8, groups, hsv: `0a1a${v}a0a0` }));
// a strip of light standing on y, fading away from it over h (h < 0: downwards), pieces <= 45 wide
const strip = (x0, x1, y, h, c, z, zo, groups, v = 0.5) => { const out = []; for (let a = x0; a < x1 - 0.01; a += 45) { const b = Math.min(x1, a + 45); out.push(K.obj(1293, (a + b) / 2, y + h / 2, { ch: c, z, zo, sx: (b - a) / 15, sy: Math.abs(h) / 30, flipY: h < 0, groups, hsv: `0a1a${v}a0a0` })); } return out; };
// a shard with its base on y and its tip at y + h (h < 0: hanging), the tip leaning by `lean`: two right triangles
// 693 unturned: right angle bottom-right; flipX -> bottom-left; flipY mirrors it to the top
const shard = (x, y, w, h, c, z, zo, groups, lean = 0) => { const L = w / 2 + lean, R = w / 2 - lean, xm = x + lean, up = h > 0, H = Math.abs(h), out = [];
  if (L > 1) out.push(K.obj(693, xm - L / 2 + 0.25, y + h / 2, { ch: c, z, zo, sx: (L + 0.5) / 30, sy: H / 30, flipY: !up, groups }));
  if (R > 1) out.push(K.obj(693, xm + R / 2 - 0.25, y + h / 2, { ch: c, z, zo, sx: (R + 0.5) / 30, sy: H / 30, flipX: true, flipY: !up, groups }));
  return out; };

// ---- a platform ---- s: {x0, x1, y (centre), walk: 1 up / -1 down (the side the player uses), open: [left, right] (a real end)}
function island(s, w, R) {
  const o = [], top = s.y + 15, bot = s.y - 15, u = s.walk, face = u > 0 ? top : bot, back = u > 0 ? bot : top, open = s.open || [true, true];
  o.push(...rect(s.x0, bot, s.x1, top, ch(w, "body"), "T1", -60));
  o.push(...rect(s.x0, u > 0 ? bot : top - 9, s.x1, u > 0 ? bot + 9 : top, ch(w, "shade"), "T1", -59));
  // the crust on the walking side: a band, uneven drips into the rock, a bright edge line you land on
  o.push(...rect(s.x0, u > 0 ? face - 8 : face, s.x1, u > 0 ? face : face + 8, ch(w, "crust"), "T1", -40));
  for (let x = s.x0 + 4; x < s.x1 - 6;) { const dw = 9 + R() * 13, dh = 4 + R() * (w === 1 ? 9 : 12); if (x + dw > s.x1) break;
    if (w === 0) o.push(...shard(x + dw / 2, face - u * 7.5, dw * 0.8, -u * dh, ch(w, "crust"), "T1", -41));
    else if (w === 1) o.push(...shard(x + dw / 2, face - u * 7.5, dw * 1.15, -u * dh, ch(w, "crust"), "T1", -41, (R() - 0.5) * dw * 0.6));
    else o.push(disk(x + dw / 2, face - u * 7, dw * 0.42, ch(w, "crust"), "T1", -41));
    x += dw * (w === 2 ? 1.0 : 1.05) + R() * 12; }
  o.push(...rect(s.x0, u > 0 ? face - 3 : face, s.x1, u > 0 ? face : face + 3, ch(w, "edge"), "T1", -30));
  // the inside: cracks of lava / roots / little shells
  for (let x = s.x0 + 25 + R() * 40; x < s.x1 - 25; x += 70 + R() * 90) { const y = s.y - u * 5;
    if (w === 0) { const a = (R() - 0.5) * 50; o.push(K.obj(211, x, y, { ch: ch(w, "vein"), z: "T1", zo: -45, sx: 0.75, sy: 0.07, rot: a }), K.obj(211, x + 15 * Math.cos(a * Math.PI / 180) - 2, y - 15 * Math.sin(a * Math.PI / 180) + 3, { ch: ch(w, "vein"), z: "T1", zo: -45, sx: 0.4, sy: 0.06, rot: a + 60 })); }
    else if (w === 1) o.push(K.obj(211, x, y, { ch: ch(w, "vein"), z: "T1", zo: -45, sx: 0.5, sy: 0.12, rot: (R() - 0.5) * 60 }), disk(x + 14, y - 2, 2.6, ch(w, "vein"), "T1", -45));
    else o.push(disk(x, y, 3.4, ch(w, "vein"), "T1", -45), disk(x + 9, y + 3, 1.9, ch(w, "vein"), "T1", -45)); }
  // the ends: broken rock, not a cut edge
  if (open[0]) o.push(...shard(s.x0 - 0.5, s.y - u * 1, 13, -u * 13, ch(w, "body"), "B1", 20));
  if (open[1]) o.push(...shard(s.x1 + 0.5, s.y - u * 1, 13, -u * 13, ch(w, "body"), "B1", 20));
  // a soft light over the walking side
  o.push(...strip(s.x0, s.x1, face, u * 34, ch(w, "glow"), "B1", -40));
  return o;
}
// the ragged side of a platform: its rock runs out into shards from the face y (d 1 up / -1 down). They kill, so each has the hazards' bright rim
function ragged(x0, x1, y, d, w, R) {
  const o = [];
  for (let x = x0; x < x1 - 1; x += 30) { const h = 26 + R() * 14, ln = (R() - 0.5) * 12, cx = x + 15;
    o.push(...shard(cx, y, 30, d * (h + 5), ch(w, "rim"), "B1", 10, null, ln), ...shard(cx, y, 23, d * h * 0.98, ch(w, "shade"), "B1", 12, null, ln * 0.8)); }
  return o.concat(rect(x0, d > 0 ? y - 2 : y - 3, x1, d > 0 ? y + 3 : y + 2, ch(w, "shade"), "B1", 14));
}
// a hazard on a walking side: q {x, y (its own centre), dir, s, near: [a spike on its left, right]}; small shards only at a group's ends
function spike(q, w, R) {
  const o = [], d = q.dir, b = q.y - d * 15, S = q.s || 1, ln = (R() - 0.5) * 5;
  o.push(...glow(q.x, q.y - d * 2, 74 * S, 62 * S, ch(w, "glow"), "B1", 0));
  const side = w === 1 ? [[-9, 13, 17, -5], [9, 13, 15, 5]] : w === 0 ? [[-10, 11, 16, -2], [9, 12, 20, 1]] : [[-10, 10, 20, -4], [10, 10, 20, 4]];
  for (const [dx, wd, h, l] of side) if (!(q.near || [])[dx > 0 ? 1 : 0]) o.push(...shard(q.x + dx, b, wd + 4, d * (h + 4), ch(w, "rim"), "B1", 30, null, l), ...shard(q.x + dx, b, wd - 1, d * (h - 1), ch(w, "spike"), "B1", 32, null, l));
  o.push(...shard(q.x, b, 28, d * 34, ch(w, "rim"), "B1", 34, null, ln), ...shard(q.x, b, 20, d * 26, ch(w, "spike"), "B1", 36, null, ln), ...shard(q.x, b, 8, d * 14, ch(w, "core"), "B1", 38, null, ln * 0.4));
  return o;
}
// the deadly bottom (top of it at y1) from x0 to x1; groups g: the crests drift
function sea(x0, x1, y1, w, R, g) {
  const o = [...rect(x0, -190, x1, y1 - 8, ch(w, "shade"), "B1", -20), ...rect(x0, y1 - 14, x1, y1 - 7, ch(w, w === 1 ? "far" : "crust"), "B1", -19)];
  for (let x = x0; x < x1;) { const wd = 44 + R() * 46, h = w === 1 ? 18 + R() * 20 : 8 + R() * 9;
    o.push(...shard(x + wd / 2, y1 - 9, wd + 6, h + 3, ch(w, "rim"), "B1", -26, g, (R() - 0.5) * wd * 0.4), ...shard(x + wd / 2, y1 - 9, wd - 5, h - 1, ch(w, w === 1 ? "shade" : "crust"), "B1", -24, g, (R() - 0.5) * wd * 0.3)); x += wd * 0.82; }
  // rock (roots) going down into the dark
  [[44, 1.3], [92, 0.95], [142, 0.65]].forEach(([dy, v], k) => { for (let x = x0 + 40 - (k % 2) * 30; x < x1 - 30; x += 74 + R() * 30) { const wd = 60 + R() * 30, h = 30 + R() * 16; o.push(...shard(x, y1 - dy + h / 2, wd, -h, ch(w, "body"), "B1", -18 + k, null, (R() - 0.5) * wd * 0.5).map((q, n) => (q.props[41] = "1", q.props[43] = hsv(r1(v * (n % 2 ? 1.5 : 1.15))), q))); } });
  o.push(...strip(x0, x1, y1 - 12, 110, ch(w, "glow"), "B1", -30, null, 0.7));
  for (let x = x0 + 40; x < x1; x += 90 + R() * 120) o.push(disk(x, y1 - 26 - R() * 22, 3 + R() * 6, ch(w, "vein"), "B1", -18));
  return o;
}
// the deadly top: rock from y0 up, hanging shards. steps: [[x0, x1, y0], ...]
// the ceiling: hanging rock with teeth, then layers of rock going up into the dark, each world's own: glowing cracks and lava falls /
// a leaf canopy with vines / sea rock with weed and holes of light
const hsv = v => `0a1a${v}a0a0`;
const leaf = (x, y, w, h, rot, c, z, zo, g, v = 1) => K.obj(1764, x, y, { ch: c, z, zo, sx: w / 8, sy: h / 8, rot, groups: g, hsv: v === 1 ? undefined : hsv(v) });   // an ellipse
function roof(steps, w, R) {
  const o = [];
  for (const [x0, x1, y0] of steps) { o.push(...rect(x0, y0 + 12, x1, 760, ch(w, "shade"), "B1", -20));
    for (let x = x0; x < x1 - 4;) { let wd = 34 + R() * 50; if (x + wd * 0.88 > x1 - 26) wd = (x1 - x) / 0.94; const h = 22 + R() * 30; const l = (R() - 0.5) * wd * 0.4;
      const rim = shard(x + wd / 2, y0 + 13, wd + 4, -(h + 5), ch(w, "rim"), "B1", -26, null, l); for (const q of rim) q.props[41] = "1", q.props[43] = hsv(0.72);
      o.push(...rim, ...shard(x + wd / 2, y0 + 13, wd - 5, -h, ch(w, "shade"), "B1", -24, null, l)); x += wd * 0.88; }
    // rows of rock (or leaves) above, lighter near the teeth
    [[44, 1.5], [92, 1.15], [146, 0.85], [206, 0.6]].forEach(([dy, v], k) => { for (let x = x0 + 20 - (k % 2) * 34; x < x1; x += 66 + R() * 26) { const cx = Math.max(x0 + 26, Math.min(x1 - 26, x)), yy = y0 + dy + R() * 14;
      if (w === 1) continue;
      const wd = 62 + R() * 30, h = 34 + R() * 16; o.push(...shard(cx, yy - h / 2, wd, h, ch(w, "body"), "B1", -18 + k, null, (R() - 0.5) * wd * 0.5).map((q, n) => (q.props[41] = "1", q.props[43] = hsv(r1(v * (n % 2 ? 1.5 : 1.15))), q))); }
      if (w === 1) for (let x = x0 + 12; x < x1; x += 27 + R() * 12) { const r = 19 + R() * 11, yy = y0 + dy + 6 + R() * 16, cx = Math.max(x0 + r, Math.min(x1 - r, x)); o.push(leaf(cx, yy, r * 2, r * 2, 0, ch(w, "far"), "B1", -10 - 2 * k, null, r1(v * 0.5)), leaf(cx - r * 0.12, yy - r * 0.3, r * 1.3, r * 1.1, 0, ch(w, "crust"), "B1", -9 - 2 * k, null, r1(v * 0.4))); } });
    if (w === 0) for (let x = x0 + 30; x < x1 - 30; x += 90 + R() * 70) { let a = x, b = y0 + 36 + R() * 90; for (let n = 0; n < 3; n++) { const c = a + 14 + R() * 16, d = b + (R() - 0.4) * 24, L = Math.hypot(c - a, d - b); o.push(K.obj(211, (a + c) / 2, (b + d) / 2, { ch: ch(w, "vein"), z: "B1", zo: -10, sx: (L + 3) / 30, sy: (3.6 - n) / 30, rot: r1(-Math.atan2(d - b, c - a) * 57.3) })); a = c; b = d; } }
    if (w === 2) for (let x = x0 + 24; x < x1 - 20; x += 70 + R() * 60) o.push(disk(x, y0 + 46 + R() * 110, 3 + R() * 5, ch(w, "vein"), "B1", -10)); }
  return o;
}
// ---- things that live in each world (all behind the play, round or leafy: nothing a player could take for a spike) ----
const limb = (x0, y0, x1, y1, t, c, z, zo, g, v) => K.obj(211, (x0 + x1) / 2, (y0 + y1) / 2, { ch: c, z, zo, sx: Math.hypot(x1 - x0, y1 - y0) / 30, sy: t / 30, rot: r1(-Math.atan2(y1 - y0, x1 - x0) * 57.3), groups: g, hsv: v ? hsv(v) : undefined });
function plant(x, y, d, w, R, g, s = 1) {   // y = the face it grows on, d 1 up / -1 hanging
  const o = [], z = "B2";
  if (w === 1 && R() < 0.5) { const h = (16 + R() * 14) * s, c = h * 0.95, Y = y + d * h; o.push(...glow(x, Y, c * 3, c * 2.4, ch(w, "glow"), z, 40, g, 0.5), limb(x, y, x + 2, Y, 5 * s, ch(w, "cloud"), z, 42, g, 0.8), leaf(x + 2, Y, c * 1.5, c * 0.8, 0, ch(w, "crust"), z, 43, g), leaf(x + 2, Y + d * c * 0.1, c * 1.1, c * 0.42, 0, ch(w, "edge"), z, 44, g, 0.85), leaf(x - c * 0.3, Y + d * 3, c * 0.2, c * 0.14, 0, ch(w, "cloudHi"), z, 45, g), leaf(x + c * 0.36, Y + d * 2, c * 0.16, c * 0.12, 0, ch(w, "cloudHi"), z, 45, g)); }
  else if (w === 1) for (const [a, l] of [[-58, 22], [-30, 30], [0, 34], [30, 28], [60, 20]]) { const q = a / 57.3, L = l * s; o.push(leaf(x + Math.sin(q) * L * 0.5, y + d * Math.cos(q) * L * 0.5, L * 0.3, L * 1.05, d * a, ch(w, "crust"), z, 41, g, Math.abs(a) < 20 ? 1.1 : 0.72)); }
  else if (w === 2 && R() < 0.55) { const c = R() < 0.5 ? "cloud" : "core"; const br = (a, b, q, L, t, n) => { const e = a + Math.sin(q) * L, f = b + d * Math.cos(q) * L; o.push(limb(a, b, e, f, t, ch(w, c), z, 42, g, 0.85), disk(e, f, t * 0.75, ch(w, n ? c : "cloudHi"), z, 43, g)); if (n) { br(e, f, q - 0.5 - R() * 0.3, L * 0.75, t * 0.8, n - 1); br(e, f, q + 0.45 + R() * 0.3, L * 0.7, t * 0.8, n - 1); } }; br(x, y, 0, 15 * s, 6 * s, 2); }
  else if (w === 2) for (const k of [-1, 0, 1]) { let a = x + k * 9 * s, b = y; for (let n = 0; n < 4; n++) { o.push(leaf(a + (n % 2 ? 3 : -3), b + d * 7 * s, 6 * s, 17 * s, (n % 2 ? 14 : -14) * d, ch(w, "crust"), z, 41, g, 0.75 + 0.1 * n)); b += d * 11 * s * (k ? 0.8 : 1.1); } }
  else { const r = (11 + R() * 7) * s; o.push(...glow(x, y + d * r, r * 4, r * 4, ch(w, "glow"), z, 40, g, 0.6), leaf(x, y, r * 3, r * 1.7, 0, ch(w, "body"), z, 42, g, 1.5), leaf(x - r * 0.8, y, r * 1.6, r * 1.1, 0, ch(w, "body"), z, 43, g, 2), leaf(x, y + d * r * 0.72, r * 1.1, r * 0.34, 0, ch(w, "crust"), z, 44, g), leaf(x, y + d * r * 0.76, r * 0.7, r * 0.18, 0, ch(w, "edge"), z, 45, g)); }
  return o;
}
function jelly(x, y, r, w, R, g) {
  const o = [...glow(x, y, r * 5, r * 5, ch(w, "glow"), "B3", 700, g, 0.55)];
  for (let k = -2; k <= 2; k++) { let a = x + k * r * 0.34, b = y - r * 0.2; for (let n = 0; n < 4; n++) { const e = a + (n % 2 ? 3 : -3), f = b - r * 0.42; o.push(limb(a, b, e, f, 2.4, ch(w, "cloudHi"), "B3", 702, g, 0.75)); a = e; b = f; } }
  return o.concat(leaf(x, y + r * 0.1, r * 2, r * 1.3, 0, ch(w, "cloud"), "B3", 704, g), leaf(x, y + r * 0.22, r * 1.6, r * 0.9, 0, ch(w, "cloudHi"), "B3", 705, g, 0.92), leaf(x, y - r * 0.38, r * 1.9, r * 0.36, 0, ch(w, "edge"), "B3", 706, g, 0.9), leaf(x - r * 0.4, y + r * 0.42, r * 0.5, r * 0.24, -20, ch(w, "edge"), "B3", 707, g));
}
// a burning mountain: a dark cone, a crater full of light, streams of lava down its side, smoke going up. gl = the group of its light
function volcano(x, y, s, w, R, g, gl) {
  const z = "B3", o = [], W = s * 0.62, H = s * 0.72, c = s * 0.11;
  o.push(...glow(x, y + H + 10, s * 0.95, s * 0.8, ch(w, "glow"), z, 600, gl, 0.9));
  for (let k = 0; k < 7; k++) o.push(...puff(x + k * s * 0.05 + (R() - 0.5) * s * 0.1, y + H + s * 0.08 + k * s * 0.085, s * (0.05 + k * 0.011), w, z, 602 + 3 * k, g));
  const cut = (n, t) => { const a = W * (1 - n), b = W * (1 - t); return [a + c * n, b + c * t]; };   // half widths at two heights
  const N = 5; for (let k = 0; k < N; k++) { const [a, b] = cut(k / N, (k + 1) / N), y0 = y + H * k / N, y1 = y + H * (k + 1) / N; o.push(...rect(x - b, y0, x + b, y1, ch(w, "sky2"), z, 630, g));
    for (const sd of [-1, 1]) o.push(K.obj(693, x + sd * (a + b) / 2, (y0 + y1) / 2, { ch: ch(w, "sky2"), z, zo: 630, sx: (a - b + 1) / 30, sy: (y1 - y0) / 30, flipX: sd > 0, groups: g })); }
  o.push(leaf(x, y + H, c * 2.2, c * 0.7, 0, ch(w, "crust"), z, 634, gl), leaf(x, y + H, c * 1.5, c * 0.4, 0, ch(w, "edge"), z, 635, gl));
  for (const [q, len, t] of [[-0.35, 0.62, 7], [0.1, 0.9, 9], [0.55, 0.45, 6]]) { let a = x + q * c * 1.3, b = y + H; const n = 5; for (let k = 0; k < n; k++) { const e = a + q * s * 0.07 + (R() - 0.5) * s * 0.05, f = b - H * len / n; o.push(limb(a, b, e, f, t * (1 - k * 0.12) * s / 260, ch(w, "crust"), z, 632, gl, 0.82), limb(a, b, e, f, t * 0.4 * s / 260, ch(w, "edge"), z, 633, gl, 0.85), disk(e, f, t * 0.5 * (1 - k * 0.12) * s / 260, ch(w, "crust"), z, 632, gl)); a = e; b = f; } }
  return o;
}
const puff = (x, y, r, w, z, zo, g) => [disk(x, y, r * 1.0, ch(w, "cloudLo"), z, zo, g), disk(x - r * 0.06, y + r * 0.1, r * 0.88, ch(w, "cloud"), z, zo + 1, g), disk(x - r * 0.2, y + r * 0.32, r * 0.5, ch(w, "cloudHi"), z, zo + 2, g)];
// a picture of world w in a disc: its sky, a light, far ridges, a little floating island -- all inside radius r
function picture(x, y, r, w, z, zo, g, R) {
  const o = [disk(x, y, r, ch(w, "sky2"), z, zo, g), disk(x, y - r * 0.12, r * 0.86, ch(w, "sky"), z, zo + 1, g), disk(x + r * 0.3, y + r * 0.34, r * 0.2, ch(w, "edge"), z, zo + 2, g)];
  const yb = y - r * 0.42;
  o.push(...shard(x - r * 0.3, yb, r * 0.8, r * 0.62, ch(w, "far"), z, zo + 3, g, r * 0.06), ...shard(x + r * 0.32, yb, r * 0.7, r * 0.42, ch(w, "far"), z, zo + 3, g, -r * 0.05));
  if (w === 0) o.push(...shard(x - r * 0.24, y + r * 0.2 - r * 0.16, r * 0.2, r * 0.17, ch(w, "crust"), z, zo + 4, g));
  if (w === 1) for (const dx of [-0.42, -0.1, 0.2, 0.46]) o.push(...shard(x + r * dx, yb, r * 0.24, r * 0.46, ch(w, "crust"), z, zo + 4, g), ...shard(x + r * dx, yb + r * 0.18, r * 0.18, r * 0.4, ch(w, "crust"), z, zo + 4, g));
  if (w === 2) for (const dx of [-0.4, 0, 0.36]) o.push(disk(x + r * dx, y + r * (0.1 + 0.2 * R()), r * 0.05, ch(w, "edge"), z, zo + 5, g), disk(x + r * (dx + 0.09), y + r * (0.3 + 0.1 * R()), r * 0.03, ch(w, "edge"), z, zo + 5, g));
  // the ground in the picture is a round hill in haze, never a flat ledge: a ledge in the middle of a gate reads as a place to land
  o.push(leaf(x, yb - r * 0.13, r * 1.5, r * 0.5, 0, ch(w, "far"), z, zo + 6, g, 0.8), leaf(x - r * 0.1, yb - r * 0.2, r * 1.2, r * 0.42, 0, ch(w, "body"), z, zo + 7, g, 1.1));
  return o;
}
// the ring of cloud round a disc: uneven billows
function ring(x, y, r, w, z, zo, g, R, k = 1) {
  const o = [], a0 = R() * 6.28; let i = 0;
  for (let a = 0; a < 6.28;) { const s = (0.16 + 0.13 * R() + 0.1 * Math.max(0, Math.sin(a * 2 + a0))) * r * k, rr = r * 1.0 + s * 0.25; o.push(...puff(x + rr * Math.cos(a), y + rr * Math.sin(a), s, w, z, zo + 3 * (i++ % 12), g)); a += s * 1.15 / rr; }
  return o;
}
// THE GATE from world a into world b: a cloud bank from the sea to the roof with a hole in it, the next world inside, and in
// that world the next gate, smaller (his recursion). g: {ring, pic, back}
function gate(x, y, r, a, b, c, R, g, o1 = {}) {
  const o = [], z = "B2";
  o.push(...glow(x, y, r * 4.6, r * 4.6, ch(b, "glow"), z, -80, g.back));
  for (const [y0, y1] of [[o1.y0 ?? -40, y - r * 0.8], [y + r * 0.8, o1.y1 ?? 560]]) for (let yy = y0; yy < y1; yy += 34) for (let k = 0; k < 3; k++) { const s = 34 + R() * 34; o.push(...puff(x + (k - 1) * 62 + (R() - 0.5) * 50, yy + (R() - 0.5) * 26, s, k === 2 ? b : k ? (R() < 0.5 ? a : b) : a, z, -70 + Math.floor(R() * 5) * 3, g.back)); }
  o.push(...picture(x, y, r, b, z, 0, g.pic, R));
  o.push(...picture(x + r * 0.4, y - r * 0.02, r * 0.27, c, z, 20, g.pic, R), ...ring(x + r * 0.4, y - r * 0.02, r * 0.27, b, z, 30, g.pic, R));
  o.push(...ring(x, y, r, b, z, 80, g.ring, R));
  // clouds in front of the seam where the two worlds' rock meets: the sea, the roof, the platform you run on
  for (const [y0, y1] of [[-170, o1.sea ?? 30], [(o1.roof ?? 445) + 16, (o1.roof ?? 445) + 260]]) for (let yy = y0; yy <= y1; yy += 30) for (const k of [-1, 0, 1]) o.push(...puff(x + k * 34 + (R() - 0.5) * 18, yy + (R() - 0.5) * 16, 26 + R() * 16, k < 0 ? a : b, "B1", 60 + 3 * Math.floor(R() * 4), g.back));
  if (o1.floor != null) for (const k of [-1.4, -0.5, 0.4, 1.3]) o.push(...puff(x + k * 15, o1.floor - 17 - R() * 6, 10 + R() * 5, k < 0 ? a : b, "T1", 10 + 3 * Math.floor(R() * 3), g.back));
  return o;
}
// a small dream floating in the background: one world inside a cloud ring
const bubble = (x, y, r, w, c, R, g, z = "B3") => [...glow(x, y, r * 4, r * 4, ch(w, "glow"), z, 890, g), ...picture(x, y, r, w, z, 900, g, R), ...picture(x + r * 0.35, y, r * 0.3, c, z, 920, g, R), ...ring(x + r * 0.35, y, r * 0.3, w, z, 930, g, R), ...ring(x, y, r, w, z, 970, g, R)];
// GD ends a level 35 units past its last object, so a picture that fills the last view also pushes the end away (the RGB dream:
// the player ran off the last platform before the level was over). What stands past `last` is stored `by` units back and moved
// into place at load, so it fills the view and does not count; triggers past `last` can never fire and are left out
function tuckEnd(objects, last, by, group) {
  const TRIG = new Set([899, 901, 1006, 1007, 1049, 1268, 1346, 1347, 1520, 1585, 1595, 1611, 1612, 1613, 1811, 1814, 1815, 1816, 1817, 1912, 1913, 1914, 1916, 2015, 2067]), out = [];
  let n = 0;
  for (const q of objects) {
    if (q.x <= last) { out.push(q); continue; }
    if (TRIG.has(q.id)) continue;
    n++; out.push({ ...q, x: q.x - by, props: { ...q.props, 57: q.props[57] ? `${q.props[57]}.${group}` : String(group) } });
  }
  if (n) out.push(K.move(-2, group, by - 1, 0, 0));   // a unit short: the two halves overlap, no hairline between them
  return out;
}
module.exports = { tuckEnd, plant, jelly, volcano, leaf, limb, WORLDS, NAMES, CH0, ch, channels, rng, island, ragged, spike, sea, roof, gate, bubble, puff, ring, picture, disk, glow, strip, rect, shard };
