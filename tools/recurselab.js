// node tools/recurselab.js [--layers 7] [--s 0.58] [--zoom 0.6] [--reveal 5] [--dives 15,25,35,45] [--free 55] [--seed 1]
//   -> levels/lab/gdlm_recursion_lab.gdlvl (+ its saved route): "we see ourselves recursively" (Evgeni 2026-12-12, RECURSION.md)
//
// The screen holds a smaller copy of itself in its top-right corner, which holds a smaller copy, ... (--layers deep, each
// --s of the one before). Every copy is real GD: the level's own objects again, scaled (key 32) and placed by one similarity
// map M (scale s about a fixed point P near the top-right corner), so frame k = M^k(the view). A copy scrolls at s^k of the
// level's speed because its layer group is locked to the player's x with mod 1 - s^k (901 keys 58 + 143); the mini players are
// a deco square locked to the player's x (mod 1) and y (mod s^k). GD has no clipping, so each copied column fades in when the
// real column enters the view's right edge and out when it leaves the left edge -- the same moment for every layer, so ONE
// alpha group per column serves all layers (3 triggers a column, whatever the depth).
// The real player is hidden; layer 0's avatar is the same square, so every layer looks alike.
// Dives (--dives, seconds): the camera zooms into frame 1 (zoom 1913 + offset 1916 in steps that keep P fixed), the outer
// screen "shuts down" (its colours dim), and at the end everything snaps back: zoom and offset reset while every layer's
// colours move one palette step on -- frame 1 is now the screen, seamless, and the next screen has a new colour.
// v3 (Evgeni 2026-12-12, the story: a dream within a dream, RECURSION.md "The story"): a happy day; at --reveal s something
// starts chasing us, the dream "activates" (zoom back, the screens boot up); each zone we run from the chaser and near its end
// we JUMP into the next screen (the avatar arcs into frame 1 while the camera dives); each dream darker (day -> pastel -> dusk
// -> night -> nightmare), the chaser bigger; at --free s we break free: the screens shut, the camera zooms slowly back to full
// screen and the day comes back. The layout is an easy cube run (he may draw the real one); copied portals / orbs would be deco.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_recursion_lab.gdlvl"), NAME = "GDLM recursion lab";
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const K = +arg("layers", 7), S = +arg("s", 0.58), Z = +arg("zoom", 0.6), SEED = +arg("seed", 1);
const REVEAL = +arg("reveal", 5), FREE = +arg("free", 55);
const DIVES = String(arg("dives", "15,25,35,45")).split(",").map(Number).filter(v => v > 0);
const V1 = 311.58;                                         // 1x speed, units a second
const W = 569 / Z, H = 320 / Z, BACK = 0.36 * W, CAMB = -90;  // GD's view at zoom Z: left edge BACK behind the player, bottom fixed
const PX = W - 0.025 * W / (1 - S), PY = H - 0.03 * H / (1 - S);   // the fixed point: a 2.5% / 3% margin round every frame
const X_LOCK = 330;                                        // locks fire after ~1 s (a camera parked on the first attempt: EFFECTS.md)
const T = 2.0;                                             // a dive (the jump into the next screen), seconds
const COLS = Math.ceil((FREE + 8) * V1 / 30), LEN = COLS * 30;
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(+x.toFixed(2)), 3: String(+y.toFixed(2)) }, props) });
const r2 = v => String(+v.toFixed(4));
// the dreams, one per zone (a screen k levels in shows dream n + k): [bg, blocks + spikes, border, avatar]
const DREAM = ["day", "daydream", "dusk", "night", "nightmare", "abyss", "void"];
const LIME = [125, 255, 0];
const PAL = [[[90, 175, 255], [20, 45, 100], [255, 255, 255], LIME],
  [[255, 175, 215], [120, 60, 150], [255, 245, 255], LIME],
  [[190, 90, 120], [55, 20, 60], [255, 205, 150], LIME],
  [[20, 30, 85], [130, 160, 255], [150, 170, 255], LIME],
  [[70, 0, 12], [0, 0, 0], [255, 40, 40], LIME],
  [[12, 0, 0], [200, 20, 20], [120, 0, 0], LIME],
  [[0, 0, 0], [90, 0, 0], [60, 0, 0], LIME]];
const CH = { obj: k => 801 + k, plate: k => 821 + k, border: k => 841 + k, av: k => 861 + k, body: 880, eyes: 881, deco: n => 890 + n };
const G = { copy: k => 10 + k, av: k => 20 + k, frame: 30, chase: n => 40 + n, blink: 60, col: c => 100 + c };
// atmosphere per dream, layer 0 only (copies never carry deco): colour, opacity
const DECO = [[[255, 255, 255], 0.9], [[255, 240, 250], 0.55], [[255, 230, 170], 1], [[230, 235, 255], 1], [[255, 50, 40], 1]];

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
// the zones: [x0, x1) of each dream along the level, and the calm spans round the event, every jump and the break-free
const zones = () => { const z = [], b = [0].concat(DIVES.map(t => (t + T) * V1)), e = DIVES.map(t => t * V1).concat([FREE * V1]);
  for (let n = 0; n < b.length; n++) z.push([b[n], e[n]]); return z; };
const calm = () => [[REVEAL - 0.5, REVEAL + 1.2]].concat(DIVES.map(t => [t - 0.8, t + T + 1.0]), [[FREE - 0.8, FREE + 8]]).map(([p, q]) => [p * V1, q * V1]);
// layer 0: an easy low cube run (nothing over 1 block, so the frames never cover the play), clear round every transition
function gameplay() {
  const R = rng(SEED), objs = [], C = calm(), busy = (c0, c1) => C.some(([p, q]) => c1 * 30 + 30 > p && c0 * 30 < q);
  let c = 22;
  while (c < COLS - 14) {
    const k = R(), put = [];
    if (k < 0.4) put.push([8, c]);
    else if (k < 0.6) put.push([8, c], [8, c + 1]);
    else if (k < 0.85) { const n = 3 + Math.floor(R() * 3); for (let i = 0; i < n; i++) put.push([1, c + i]); put.push([8, c + n + 1]); }
    else put.push([1, c], [8, c + 1], [1, c + 2]);
    const c1 = Math.max(...put.map(q => q[1]));
    if (!busy(c - 2, c1 + 2)) for (const [id, cc] of put) objs.push(o(id, cc * 30 + 15, 15, { 21: String(CH.obj(0)) }));
    c = c1 + 7 + Math.floor(R() * 4);
  }
  return objs;
}
// screen point (u, v) of the view -> the same point in frame k (screen coords)
const mapK = (k, u, v) => { const s = Math.pow(S, k); return [PX + (u - PX) * s, PY + (v - PY) * s]; };
// the chaser of dream n: a shadow with glowing eyes and a ragged top, sitting on the ground at screen u (its centre)
function chaser(n, x, sc) {
  const g = String(G.chase(n)), r = 25 * sc, y = r - 4, out = [], z = 900 + n;
  const p = (id, dx, dy, props) => out.push(o(id, x + dx, y + dy, Object.assign({ 57: g, 24: "3", 25: String(z) }, props)));
  p(497, 0, 0, { 32: r2(sc), 21: String(CH.body) });
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + 0.7 * i / 6), s = 0.28 * sc * (0.8 + 0.4 * ((i * 7) % 3) / 2);
    out.push(o(211, x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92, { 57: g, 24: "3", 25: String(z - 1), 32: r2(s), 6: String(Math.round(45 + i * 13)), 21: String(CH.body) })); }
  for (const ex of [0.18, 0.5]) { p(497, r * ex, r * 0.22, { 32: r2(0.16 * sc), 21: String(CH.eyes), 25: String(z + 1) }); p(497, r * ex + r * 0.04, r * 0.22, { 32: r2(0.06 * sc), 21: String(CH.body), 25: String(z + 2) }); }
  p(211, r * 0.35, -r * 0.28, { 128: r2(r * 0.9 / 30), 129: r2(0.12 * sc), 21: String(CH.eyes), 25: String(z + 1) });
  return out;
}
// the atmosphere of dream n over world x0..x1 (layer 0, behind the frames)
function atmos(n, x0, x1, R) {
  const out = [], ch = String(CH.deco(Math.min(n, DECO.length - 1))), put = (id, x, y, sc, props = {}) => out.push(o(id, x, y, Object.assign({ 21: ch, 32: r2(sc), 24: "-3", 25: "-20" }, props)));
  const yTop = H + CAMB - 40;
  if (n === 0 || n === 1) for (let x = x0 + 120; x < x1 - 120; x += 380 + R() * 260) {   // clouds / dream bubbles
    const y = 150 + R() * (yTop - 260);
    if (n === 0) { put(497, x, y, 2.2); put(497, x + 55, y + 18, 2.8); put(497, x + 115, y, 2.0); put(211, x + 55, y - 18, 1, { 128: r2(4.6), 129: r2(1.3) }); }
    else for (let i = 0; i < 4; i++) put(497, x + R() * 160, y + R() * 120, 0.6 + R() * 1.8);
  }
  if (n === 2 || n === 3) for (let x = x0 + 60; x < x1 - 60; x += 70 + R() * 120) put(1764, x, 200 + R() * (yTop - 220), n === 3 ? 1.2 + R() : 0.8);
  if (n === 2) for (let x = x0 + 300; x < x1 - 300; x += 900) put(497, x, 120, 3.2);              // a low dusk sun, setting
  if (n === 3) for (let x = x0 + 500; x < x1 - 500; x += 1600) { put(497, x, yTop - 120, 2.6); put(497, x + 22, yTop - 110, 2.4, { 21: String(CH.plate(0)) }); } // crescent moon
  if (n >= 4) for (let x = x0 + 200; x < x1 - 200; x += 260 + R() * 200) {                     // eyes in the dark, blinking
    const y = 140 + R() * (yTop - 200), sc = 0.25 + R() * 0.3, gs = String(G.blink);
    for (const dx of [0, 50 * sc + 6]) { put(497, x + dx, y, sc, { 57: gs }); put(497, x + dx + 3, y, sc * 0.4, { 57: gs, 21: "1010", 25: "-19" }); }
  }
  return out;
}
function build() {
  const play = gameplay(), objs = play.slice(), trig = [];
  const camL0 = X_LOCK - BACK;
  const bar = (x0, y0, x1, y1, ch, groups, z) => o(211, (x0 + x1) / 2, (y0 + y1) / 2, { 128: r2((x1 - x0) / 30), 129: r2((y1 - y0) / 30), 21: String(ch), 57: groups, 24: "-3", 25: String(z) });
  const wx = u => camL0 + u, wy = v => CAMB + v;
  objs.push(bar(-300, CAMB, LEN + 900, 0, CH.obj(0), "", 1));                      // layer 0's ground (GD's ground is hidden), the whole level
  for (let k = 1; k <= K; k++) {
    const [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H), s = Math.pow(S, k), th = Math.max(1.2, 4 * s);
    objs.push(bar(wx(x0 - th), wy(y0 - th), wx(x1 + th), wy(y1 + th), CH.border(k), String(G.frame), 10 * k));
    objs.push(bar(wx(x0), wy(y0), wx(x1), wy(y1), CH.plate(k), String(G.frame), 10 * k + 1));
    const [gx0, gy0] = mapK(k, 0, 0), [gx1, gy1] = mapK(k, W, -CAMB);
    objs.push(bar(wx(gx0), wy(gy0), wx(gx1), wy(gy1), CH.obj(k), String(G.frame), 10 * k + 2));
  }
  for (let k = 0; k <= K; k++) {                             // the avatars: layer 0 on the player, layer k at the player's spot in frame k
    const s = Math.pow(S, k), [u, v] = mapK(k, BACK, 15 - CAMB);
    objs.push(o(211, wx(u), wy(v), { 32: r2(s), 21: String(CH.av(k)), 57: String(G.av(k)), 24: "5", 25: String(10 * k + 8) }));
  }
  const cols = new Set();                                    // the copies: every play object in every frame, in its column's alpha group
  for (let k = 1; k <= K; k++) {
    const s = Math.pow(S, k);
    for (const q of play) {
      const c = Math.floor(q.x / 30); cols.add(c);
      const [u, v] = mapK(k, q.x - camL0, q.y - CAMB);
      objs.push(o(q.id, wx(u), wy(v), { 32: r2(s * (+q.props[32] || 1)), 21: String(CH.obj(k)), 121: "1", 57: G.copy(k) + "." + G.col(c) }));
    }
  }
  const Z_ = zones(), R = rng(SEED + 7);                     // atmosphere per dream, and the day again after the break-free
  Z_.forEach(([x0, x1], n) => objs.push(...atmos(n, x0, x1, R)));
  objs.push(...atmos(0, FREE * V1 + 2 * V1, LEN + 600, R));
  // the chasers, one per dream, growing; each locked to the player's x from X_LOCK, starting off the left edge
  const U0 = -260, chs = Z_.map((z, n) => 1.7 + 0.55 * n);
  Z_.forEach((z, n) => objs.push(...chaser(n, wx(U0), chs[n])));

  // triggers
  trig.push(o(1913, 0, 600, { 371: String(REVEAL > 0 ? 1 : Z), 10: "0" }), o(2899, 0, 630, { 161: "1", 195: "1" }));
  let ty = 0; const Y = () => 660 + 30 * (ty++ % 60);
  const colTo = (x, chans, c, secs, op = 1) => trig.push(o(899, x, Y(), { 23: String(chans), 7: String(c[0]), 8: String(c[1]), 9: String(c[2]), 10: String(secs), 35: String(op) }));
  const move = (x, g, dx, dy, secs, ease = 0) => trig.push(o(901, x, Y(), { 51: String(g), 28: r2(dx), 29: r2(dy), 10: r2(secs), 30: String(ease) }));
  const alpha = (x, g, to, secs) => trig.push(o(1007, x, Y(), { 51: String(g), 35: String(to), 10: r2(secs) }));
  const palette = (x, n, secs, dim, hideFrom = Infinity) => {
    for (let k = 0; k <= K + 1; k++) {
      const p = PAL[Math.min(k + n, PAL.length - 1)], d = c => dim && k === 0 ? c.map(v => Math.round(v * 0.15)) : c;
      if (k >= hideFrom) { colTo(x, CH.plate(k), p[0], secs, 0); colTo(x, CH.obj(k), p[1], secs, 0); colTo(x, CH.av(k), p[3], secs, 0); colTo(x, CH.border(k), p[2], secs, 0); continue; }
      if (k === 0) colTo(x, 1000, d(p[0]), secs); else colTo(x, CH.plate(k), p[0], secs);
      colTo(x, CH.obj(k), d(p[1]), secs); colTo(x, CH.av(k), p[3], secs); if (k) colTo(x, CH.border(k), p[2], secs);
    }
  };
  palette(0, 0, 0, false, REVEAL > 0 ? 1 : Infinity);
  DECO.forEach(([c, op], n) => colTo(0, CH.deco(n), c, 0, op));
  colTo(0, CH.body, [10, 8, 20], 0); colTo(0, CH.eyes, [255, 240, 120], 0);
  for (let n = 0; n < Z_.length; n++) alpha(0, G.chase(n), 0, 0);
  // the event: a dark flash and a shake as the chaser bursts in, then the camera eases back and the screens boot up one by one
  if (REVEAL > 0) {
    const xr = REVEAL * V1, TZ = 2.5;
    trig.push(o(1006, xr, Y(), { 51: "1000", 7: "40", 8: "0", 9: "30", 45: "0.05", 46: "0.15", 47: "0.8" }));
    trig.push(o(1520, xr, Y(), { 75: "2", 84: "0.05", 10: "0.6" }));
    trig.push(o(1913, xr + 0.6 * V1, 600, { 371: String(Z), 10: String(TZ), 30: "1" }));
    for (let k = 1; k <= K; k++) {
      const xb = xr + 0.6 * V1 + (TZ + 0.3 + 0.45 * (k - 1)) * V1, p = PAL[Math.min(k, PAL.length - 1)];
      colTo(xb, CH.border(k), [255, 255, 255], 0.08);
      colTo(xb + 0.15 * V1, CH.border(k), p[2], 0.5);
      colTo(xb + 0.1 * V1, CH.plate(k), p[0], 0.6); colTo(xb + 0.25 * V1, CH.obj(k), p[1], 0.6); colTo(xb + 0.3 * V1, CH.av(k), p[3], 0.4);
    }
  }
  // the locks, at X_LOCK: the real player hides, the avatars, frames and chasers ride
  trig.push(o(1612, X_LOCK, 600));
  const lock = (g, key, mod, y) => trig.push(o(901, X_LOCK, y, { 51: String(g), [key]: "1", [key === 58 ? 143 : 144]: r2(mod), 10: "999" }));
  lock(G.frame, 58, 1, 630);
  for (let k = 0; k <= K; k++) { lock(G.av(k), 58, 1, 660 + 60 * k); lock(G.av(k), 59, Math.pow(S, k), 690 + 60 * k); }
  for (let k = 1; k <= K; k++) lock(G.copy(k), 58, 1 - Math.pow(S, k), 1200 + 30 * k);
  for (let n = 0; n < Z_.length; n++) lock(G.chase(n), 58, 1, 1500 + 30 * n);
  for (const c of cols) {                                    // clipping: a copied column shows while the real column is in the view
    const g = String(G.col(c)), xin = Math.max(X_LOCK + 2, c * 30 + 15 - W + BACK), xout = c * 30 + 6 + BACK;
    trig.push(o(1007, 15, -300, { 51: g, 35: "0", 10: "0" }), o(1007, xin, -330, { 51: g, 35: "1", 10: "0.08" }), o(1007, xout, -360, { 51: g, 35: "0", 10: "0.08" }));
  }
  // the chaser of each dream: comes in from the left, hops, creeps up on the player until the jump (or the break-free)
  Z_.forEach(([x0, x1], n) => {
    const xs = n === 0 ? REVEAL * V1 : x0 + 1, sc = chs[n], r = 25 * sc, near = BACK - r - 55;
    alpha(xs, G.chase(n), 1, 0.2);
    move(xs, G.chase(n), 60 - U0, 0, 1.0, 3);
    const xc = xs + 1.0 * V1; move(xc, G.chase(n), near - 60, 0, (x1 - xc) / V1 - 0.2, 2);
    for (let x = xs + 0.3 * V1; x < x1 - 0.3 * V1; x += 0.5 * V1) { move(x, G.chase(n), 0, 22 + 4 * n, 0.22, 3); move(x + 0.22 * V1, G.chase(n), 0, -22 - 4 * n, 0.22, 2); }
    colTo(xs, CH.body, PAL[Math.min(n + 4, PAL.length - 1)][0].map(v => Math.round(v * 0.25)), 0.5);
    colTo(xs, CH.eyes, n < 2 ? [255, 240, 120] : n < 4 ? [255, 140, 40] : [255, 30, 30], 0.5);
    if (n < DIVES.length) alpha(x1 + T * V1 + 1, G.chase(n), 0, 0);
  });
  alpha(0, G.blink, 1, 0);                                   // the nightmare's eyes blink
  for (let x = (DIVES[3] || FREE) * V1; x < FREE * V1; x += 1.3 * V1) { alpha(x, G.blink, 0, 0.06); alpha(x + 0.12 * V1, G.blink, 1, 0.06); }
  // the jumps: the avatar arcs up into frame 1's avatar while the camera zooms into frame 1 keeping P fixed and the outer screen
  // dims; at the end everything snaps back with the palette one dream on, frame 1 is now the screen
  const STEPS = 16, [ua, va] = mapK(1, BACK, 15 - CAMB), JX = ua - BACK, JY = va - (15 - CAMB), JUMP_H = 150, JUMP_FWD = 90;
  DIVES.forEach((t0, n) => {
    const x0 = t0 * V1;
    palette(x0, n, T * 0.9, true);
    // the jump, drawn in SCREEN space: up in an arc and down onto the same spot while frame 1 grows round it, so the avatar
    // lands exactly on frame 1's avatar (world offset = the screen path pulled back through the dive: w = P + (A - P) lam)
    let pre = [0, 0];
    for (let i = 1; i <= STEPS; i++) {
      const u = i / STEPS, lam = Math.pow(S, u), ax = BACK + JUMP_FWD * Math.sin(Math.PI * u), ay = (15 - CAMB) + JUMP_H * 4 * u * (1 - u);
      const off = [PX + (ax - PX) * lam - BACK, PY + (ay - PY) * lam - (15 - CAMB)];
      move(x0 + (i - 1) * T / STEPS * V1, G.av(0), off[0] - pre[0], off[1] - pre[1], T / STEPS); pre = off;
    }
    trig.push(o(1346, x0, Y(), { 51: String(G.av(0)), 71: String(G.av(0)), 68: "360", 10: r2(T), 30: "1" }));
    for (let i = 1; i <= STEPS; i++) {
      const lam = Math.pow(S, i / STEPS), x = x0 + (i - 1) * T / STEPS * V1;
      trig.push(o(1913, x, 900, { 371: r2(Z / lam), 10: r2(T / STEPS), 30: "0" }),
        o(1916, x, 930, { 28: r2((PX - BACK) * (1 - lam)), 29: r2(PY * (1 - lam)), 10: r2(T / STEPS), 30: "0" }));
    }
    const xs = x0 + T * V1 + 1;
    trig.push(o(1913, xs, 900, { 371: String(Z), 10: "0" }), o(1916, xs, 930, { 28: "0", 29: "0", 10: "0" }));
    move(xs, G.av(0), -JX, -JY, 0);
    palette(xs, n + 1, 0, false);
  });
  // the break-free: a white flash, the screens shut down from the inside out, the chaser falls away, the camera zooms slowly back
  // to full screen and the day comes back
  {
    const xf = FREE * V1, nl = Z_.length - 1;
    trig.push(o(1006, xf, Y(), { 51: "1000", 7: "255", 8: "255", 9: "255", 45: "0.05", 46: "0.2", 47: "1.2" }));
    trig.push(o(1520, xf, Y(), { 75: "1", 84: "0.05", 10: "0.4" }));
    for (let k = K; k >= 1; k--) { const x = xf + 0.12 * (K - k) * V1, p = PAL[Math.min(k + nl, PAL.length - 1)];
      colTo(x, CH.border(k), [255, 255, 255], 0.05); for (const ch of [CH.border(k), CH.plate(k), CH.obj(k), CH.av(k)]) colTo(x + 0.1 * V1, ch, ch === CH.border(k) ? [255, 255, 255] : (ch === CH.plate(k) ? p[0] : ch === CH.obj(k) ? p[1] : p[3]), 0.8, 0); }
    move(xf, G.chase(nl), -120, -40, 1.2, 2); alpha(xf, G.chase(nl), 0, 1.0);
    trig.push(o(1913, xf + 1.0 * V1, 600, { 371: "1", 10: "4", 30: "1" }));
    colTo(xf + 0.4 * V1, 1000, PAL[0][0], 3); colTo(xf + 0.4 * V1, CH.obj(0), PAL[0][1], 3);
  }
  objs.push(o(1, LEN + 600, -300));
  objs.push(...trig);
  const src = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  const header = src.level.header;
  const level = { header, objects: objs };
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", "0");
  writeGdlvl(OUT, src.rec, level);
  return { level, play, copies: K * play.length, triggers: trig.length };
}
function solveAndSave() {
  const S_ = require("./solutions.js"), L = readGdlvl(OUT), w = GD.makeWorld(L.level.objects, L.level.header), r = GD.solve(w);
  if (!r || !r.ok) return { ok: false, why: r && r.why };
  S_.put(L.levelStr, Object.assign({}, r, { plan: S_.planCommit() }), L.level, w);
  return { ok: true, presses: r.events.filter(e => e.type === "press").length };
}
if (require.main === module) {
  require("./heavy.js").claim();
  const b = build();
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${b.level.objects.length} objects (${b.play.length} play, ${b.copies} copies over ${K} layers, ${b.triggers} triggers), ${(LEN / V1).toFixed(0)} s`);
  for (let k = 1; k <= K; k++) { const [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H); console.log(`  frame ${k}: x ${(x0 / W * 100).toFixed(1)}-${(x1 / W * 100).toFixed(1)}%, y ${(y0 / H * 100).toFixed(1)}-${(y1 / H * 100).toFixed(1)}% of the view, ${((x1 - x0) * Z * 3.375).toFixed(0)} px wide at 1080p`); }
  const s = solveAndSave(); console.log(s.ok ? `route saved: ${s.presses} presses` : `NOT solved: ${s.why}`);
}
module.exports = { build, mapK };
