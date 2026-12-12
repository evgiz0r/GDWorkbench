// node tools/recurselab.js [--layers 7] [--s 0.58] [--zoom 0.6] [--dives 7,14,21] [--seed 1] [--check]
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
// --check: renders nothing, prints the object budget, whether the route clears, and the frames' rects.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_recursion_lab.gdlvl"), NAME = "GDLM recursion lab";
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const K = +arg("layers", 7), S = +arg("s", 0.58), Z = +arg("zoom", 0.6), SEED = +arg("seed", 1);
const DIVES = String(arg("dives", "7,14,21")).split(",").map(Number).filter(v => v > 0);
const V1 = 311.58;                                         // 1x speed, units a second
const W = 569 / Z, H = 320 / Z, BACK = 0.36 * W, CAMB = -90;  // GD's view at zoom Z: left edge BACK behind the player, bottom fixed
const PX = W - 0.025 * W / (1 - S), PY = H - 0.03 * H / (1 - S);   // the fixed point: a 2.5% / 3% margin round every frame
const X_LOCK = 330;                                        // locks fire after ~1 s (a camera parked on the first attempt: EFFECTS.md)
const COLS = 300, LEN = COLS * 30;
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(+x.toFixed(2)), 3: String(+y.toFixed(2)) }, props) });
const r2 = v => String(+v.toFixed(4));
// palette: one hue per screen; [bg, objects, border, avatar]
const PAL = [[[14, 22, 48], [120, 200, 255], [150, 220, 240], [255, 60, 70]], [[40, 12, 40], [255, 140, 220], [255, 190, 240], [255, 230, 80]],
  [[10, 36, 24], [120, 255, 170], [190, 255, 210], [255, 120, 40]], [[44, 26, 8], [255, 200, 90], [255, 230, 160], [80, 200, 255]],
  [[26, 14, 52], [190, 150, 255], [220, 200, 255], [120, 255, 140]]];
const CH = { obj: k => 801 + k, plate: k => 821 + k, border: k => 841 + k, av: k => 861 + k };   // layer 0's plate is the bg (1000)
const G = { copy: k => 10 + k, av: k => 20 + k, frame: 30, col: c => 100 + c };

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
// layer 0: a low cube run (nothing over 1 block, so the frames never cover the play)
function gameplay() {
  const R = rng(SEED), objs = [];
  let c = 22;
  while (c < COLS - 14) {
    const k = R();
    if (k < 0.35) objs.push(o(8, c * 30 + 15, 15));
    else if (k < 0.55) objs.push(o(8, c * 30 + 15, 15), o(8, c * 30 + 45, 15));
    else if (k < 0.8) { const n = 3 + Math.floor(R() * 3); for (let i = 0; i < n; i++) objs.push(o(1, (c + i) * 30 + 15, 15)); objs.push(o(8, (c + n + 1) * 30 + 15, 15)); c += n; }
    else { objs.push(o(1, c * 30 + 15, 15), o(8, c * 30 + 45, 15), o(1, c * 30 + 75, 15)); c += 2; }
    c += 7 + Math.floor(R() * 4);
  }
  for (const q of objs) q.props[21] = String(CH.obj(0));
  return objs;
}
// screen point (u, v) of the view -> the same point in frame k (screen coords)
const mapK = (k, u, v) => { const s = Math.pow(S, k); return [PX + (u - PX) * s, PY + (v - PY) * s]; };
function build() {
  const play = gameplay(), objs = play.slice(), trig = [];
  const camL0 = X_LOCK - BACK;
  const bar = (x0, y0, x1, y1, ch, groups, z) => o(211, (x0 + x1) / 2, (y0 + y1) / 2, { 128: r2((x1 - x0) / 30), 129: r2((y1 - y0) / 30), 21: String(ch), 57: groups, 24: "-3", 25: String(z) });
  // frames (plate + border) and ground strips, fixed on screen: world = camL0 + u, then locked to the player's x
  const wx = u => camL0 + u, wy = v => CAMB + v;
  objs.push(bar(wx(0), wy(0), wx(W), wy(-CAMB), CH.obj(0), String(G.frame), 1));      // layer 0's ground strip (GD's ground is hidden)
  for (let k = 1; k <= K; k++) {
    const [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H), s = Math.pow(S, k), th = Math.max(1.2, 4 * s);
    objs.push(bar(wx(x0 - th), wy(y0 - th), wx(x1 + th), wy(y1 + th), CH.border(k), String(G.frame), 10 * k));
    objs.push(bar(wx(x0), wy(y0), wx(x1), wy(y1), CH.plate(k), String(G.frame), 10 * k + 1));
    const [gx0, gy0] = mapK(k, 0, 0), [gx1, gy1] = mapK(k, W, -CAMB);
    objs.push(bar(wx(gx0), wy(gy0), wx(gx1), wy(gy1), CH.obj(k), String(G.frame), 10 * k + 2));
  }
  // the avatars: layer 0 on the player, layer k at the player's spot in frame k
  for (let k = 0; k <= K; k++) {
    const s = Math.pow(S, k), [u, v] = mapK(k, BACK, 15 - CAMB);
    objs.push(o(211, wx(u), wy(v), { 32: r2(s), 21: String(CH.av(k)), 57: String(G.av(k)), 24: "5", 25: String(10 * k + 8) }));
  }
  // the copies: every layer-0 object in every frame, scaled, in its layer's group and its column's alpha group
  const cols = new Set();
  for (let k = 1; k <= K; k++) {
    const s = Math.pow(S, k);
    for (const q of play) {
      const c = Math.floor(q.x / 30); cols.add(c);
      const [u, v] = mapK(k, q.x - camL0, q.y - CAMB);
      objs.push(o(q.id, wx(u), wy(v), { 32: r2(s), 21: String(CH.obj(k)), 121: "1", 57: G.copy(k) + "." + G.col(c) }));
    }
  }
  // triggers. Start: zoom, hide GD's ground, colours
  trig.push(o(1913, 0, 600, { 371: String(Z), 10: "0" }), o(2899, 0, 630, { 161: "1", 195: "1" }));
  const colTo = (x, chans, c, secs) => trig.push(o(899, x, 660 + 30 * (trig.length % 40), { 23: String(chans), 7: String(c[0]), 8: String(c[1]), 9: String(c[2]), 10: String(secs) }));
  const palette = (x, n, secs, dim) => {
    for (let k = 0; k <= K + 1; k++) {
      const p = PAL[(k + n) % PAL.length], d = c => dim && k === 0 ? c.map(v => Math.round(v * 0.15)) : c;
      if (k === 0) colTo(x, 1000, d(p[0]), secs); else colTo(x, CH.plate(k), p[0], secs);
      colTo(x, CH.obj(k), d(p[1]), secs); colTo(x, CH.av(k), d(p[3]), secs); if (k) colTo(x, CH.border(k), p[2], secs);
    }
  };
  palette(0, 0, 0, false);
  // the locks, at X_LOCK: the real player hides, the avatars and frames ride
  trig.push(o(1612, X_LOCK, 600));
  const lock = (g, key, mod, y) => trig.push(o(901, X_LOCK, y, { 51: String(g), [key]: "1", [key === 58 ? 143 : 144]: r2(mod), 10: "999" }));
  lock(G.frame, 58, 1, 630);
  for (let k = 0; k <= K; k++) { lock(G.av(k), 58, 1, 660 + 60 * k); lock(G.av(k), 59, Math.pow(S, k), 690 + 60 * k); }
  for (let k = 1; k <= K; k++) lock(G.copy(k), 58, 1 - Math.pow(S, k), 1200 + 30 * k);
  // clipping: a copied column shows while the real column is in the view
  for (const c of cols) {
    const g = String(G.col(c)), xin = Math.max(X_LOCK + 2, c * 30 + 15 - W + BACK), xout = c * 30 + 6 + BACK;   // by the column's centre, a soft 0.08 s edge
    trig.push(o(1007, 15, -300, { 51: g, 35: "0", 10: "0" }), o(1007, xin, -330, { 51: g, 35: "1", 10: "0.08" }), o(1007, xout, -360, { 51: g, 35: "0", 10: "0.08" }));
  }
  // dives: zoom into frame 1 keeping P fixed, the outer screen dims, then snap back with the palette one step on
  const STEPS = 16, T = 2.0;
  DIVES.forEach((t0, n) => {
    const x0 = t0 * V1;
    palette(x0, n, T * 0.9, true);
    for (let i = 1; i <= STEPS; i++) {
      const lam = Math.pow(S, i / STEPS), x = x0 + (i - 1) * T / STEPS * V1;
      trig.push(o(1913, x, 900, { 371: r2(Z / lam), 10: r2(T / STEPS), 30: "0" }),
        o(1916, x, 930, { 28: r2((PX - BACK) * (1 - lam)), 29: r2(PY * (1 - lam)), 10: r2(T / STEPS), 30: "0" }));
    }
    const xs = x0 + T * V1 + 1;
    trig.push(o(1913, xs, 900, { 371: String(Z), 10: "0" }), o(1916, xs, 930, { 28: "0", 29: "0", 10: "0" }));
    palette(xs, n + 1, 0, false);
  });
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
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${b.level.objects.length} objects (${b.play.length} play, ${b.copies} copies over ${K} layers, ${b.triggers} triggers)`);
  for (let k = 1; k <= K; k++) { const [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H); console.log(`  frame ${k}: x ${(x0 / W * 100).toFixed(1)}-${(x1 / W * 100).toFixed(1)}%, y ${(y0 / H * 100).toFixed(1)}-${(y1 / H * 100).toFixed(1)}% of the view, ${((x1 - x0) * Z * 3.375).toFixed(0)} px wide at 1080p`); }
  const s = solveAndSave(); console.log(s.ok ? `route saved: ${s.presses} presses` : `NOT solved: ${s.why}`);
}
module.exports = { build, mapK };
