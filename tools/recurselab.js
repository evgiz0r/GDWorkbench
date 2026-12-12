// node tools/recurselab.js [--layers 7] [--s 0.58] [--zoom 0.6] [--ring 0.72] [--reveal 5] [--dives 15,25,35,45] [--free 55] [--seed 1]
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
// v4 (Evgeni 2026-12-12: "after i jump in, the original screen freezes on where i was, and i continue from the screen within.
// The monster is waiting, and it jumps in into the screen with me"; "surrounded with clouds", not a perfect rectangle): the dive
// stops when frame 1 fills --ring of the screen; then the play window (the level at full scale, zoom --zoom / --ring) is shown
// at that size and the dream we left stays around it as a FROZEN RING -- a still picture of the outer screen at that moment
// (its blocks, ground and sky mapped by M^-1, a bit dimmed), covering the margin. The monster of the next dream waits on the
// frozen ground and jumps into the window after us. Every screen (the window and each frame) has a border of cloud puffs.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_recursion_lab.gdlvl"), NAME = "GDLM recursion lab";
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const K = +arg("layers", 7), S = +arg("s", 0.58), Z = +arg("zoom", 0.6), RING = +arg("ring", 0.72), SEED = +arg("seed", 1);
const ZW = Z / RING;                                       // the play window's own zoom: shown at RING of the screen it plays at Z
const REVEAL = +arg("reveal", 5), FREE = +arg("free", 55);
const DIVES = String(arg("dives", "15,25,35,45")).split(",").map(Number).filter(v => v > 0);
const V1 = 311.58;                                         // 1x speed, units a second
const W = 569 / ZW, H = 320 / ZW, BACK = 0.36 * W, CAMB0 = -90;  // GD's view at zoom Z: left edge BACK behind the player, bottom fixed
const PX = W - 0.025 * W / (1 - S), PY = +arg("py", 0.33) * H / (1 - S);   // frame 1's bottom at --py of the view: over the tallest obstacle   // the fixed point: a 2.5% / 3% margin round every frame
const GY = 0, CAMB = GY + CAMB0;                          // GD never takes the camera under its ground (knowledge/camera_gd.md), so the
// window always stands on the screen's bottom edge: it is shown at RING about Q, the screen's bottom-right corner, and the frozen
// dream we left fills the screen's left and top round it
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
const CH = { obj: k => 801 + k, plate: k => 821 + k, border: k => 841 + k, av: k => 861 + k, body: 880, eyes: 881, deco: n => 890 + n,
  ringBg: n => 950 + n, ringObj: n => 960 + n, ringDeco: n => 970 + n };
const G = { copy: k => 10 + k, av: k => 20 + k, frame: 30, chase: n => 40 + n, blink: 60, wcloud: 65, ring: n => 70 + n, col: c => 100 + c };
const CLOUD = [[255, 255, 255], [255, 255, 255], [255, 228, 205], [205, 215, 255], [70, 25, 35], [40, 10, 10], [25, 5, 5]];   // the window's clouds per dream: white, then smoke
const DIMF = 0.55;                                         // the screen we leave dims to this as it freezes
const dim = c => c.map(v => Math.round(v * DIMF + 18));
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
    if (!busy(c - 2, c1 + 2)) for (const [id, cc] of put) objs.push(o(id, cc * 30 + 15, GY + 15, { 21: String(CH.obj(0)) }));
    c = c1 + 7 + Math.floor(R() * 4);
  }
  return objs;
}
// screen point (u, v) of the view -> the same point in frame k (screen coords)
const mapK = (k, u, v) => { const s = Math.pow(S, k); return [PX + (u - PX) * s, PY + (v - PY) * s]; };
// the chaser of dream n: a shadow with glowing eyes and a ragged top, sitting on the ground at screen u (its centre)
function chaser(n, x, sc, yb = GY) {
  const g = String(G.chase(n)), r = 25 * sc, y = yb + r - 4, out = [], z = 900 + n;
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
  const yTop = H + CAMB0 - 40;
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
  for (const q of out) { q.y += GY; q.props[3] = String(+q.y.toFixed(2)); }
  return out;
}
// cloud puffs along a rectangle (screen coords u0..u1, v0..v1): a ragged border so a screen reads as a dream, not a box
function puffs(u0, v0, u1, v1, R) {
  const out = [], per = 2 * (u1 - u0 + v1 - v0), n = Math.round(per / 38);
  for (let i = 0; i < n; i++) {
    let d = (i + 0.3 * R()) / n * per, u, v;
    if (d < u1 - u0) { u = u0 + d; v = v0; } else if ((d -= u1 - u0) < v1 - v0) { u = u1; v = v0 + d; }
    else if ((d -= v1 - v0) < u1 - u0) { u = u1 - d; v = v1; } else { d -= u1 - u0; u = u0; v = v1 - d; }
    out.push([u, v, 0.75 + 0.6 * R()]);
  }
  return out;
}
function build() {
  const play = gameplay(), objs = play.slice(), trig = [];
  const camL0 = X_LOCK - BACK;
  const bar = (x0, y0, x1, y1, ch, groups, z, layer = "-3") => o(211, (x0 + x1) / 2, (y0 + y1) / 2, { 128: r2((x1 - x0) / 30), 129: r2((y1 - y0) / 30), 21: String(ch), 57: groups, 24: layer, 25: String(z) });
  const wx = u => camL0 + u, wy = v => CAMB + v;
  const inv = (u, v) => [PX + (u - PX) / S, PY + (v - PY) / S];                 // the outer screen's point -> window coords (M^-1)
  // what the screen shows round the window when it plays at RING: window coords
  const QX = W, CR = [QX * (1 - RING), 0];                                       // the ring state: screen = CR + RING x (window coords)
  const VR = [-CR[0] / RING - 30, -30, (W - CR[0]) / RING + 30, H / RING + 30];
  objs.push(bar(-300, CAMB - 600, LEN + 900, GY, CH.obj(0), "", 1));                 // layer 0's ground (GD's ground is hidden), the whole level
  const RP = rng(SEED + 3), PF = puffs(0, 0, W, H, RP);
  for (let k = 1; k <= K; k++) {
    const [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H), s = Math.pow(S, k);
    objs.push(bar(wx(x0), wy(y0), wx(x1), wy(y1), CH.plate(k), String(G.frame), 10 * k + 1));
    const [gx0, gy0] = mapK(k, 0, 0), [gx1, gy1] = mapK(k, W, GY - CAMB);
    objs.push(bar(wx(gx0), wy(gy0), wx(gx1), wy(gy1), CH.obj(k), String(G.frame), 10 * k + 2));
    for (const [u, v, sc] of PF) { const [a, b] = mapK(k, u, v); objs.push(o(497, wx(a), wy(b), { 32: r2(sc * s), 21: String(CH.border(k)), 57: String(G.frame), 24: "-3", 25: String(10 * k + 6) })); }
  }
  // the window's own cloud border, shown once we are inside a dream (camera-locked with the frames)
  for (const [u, v, sc] of PF) objs.push(o(497, wx(u), wy(v), { 32: r2(sc * 1.3), 21: String(CH.border(0)), 57: G.frame + "." + G.wcloud, 24: "3", 25: "300" }));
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
  const Z_ = zones(), R = rng(SEED + 7), deco = [];          // atmosphere per dream, and the day again after the break-free
  Z_.forEach(([x0, x1], n) => { const d = atmos(n, x0, x1, R); d.forEach(q => q.dream = n); deco.push(...d); });
  objs.push(...deco, ...atmos(0, FREE * V1 + 2 * V1, LEN + 600, R));
  // the frozen rings: the dream we leave at jump n, as it looked at that moment, round the window (camera-locked)
  const SWAP = DIVES.map(t => (t + T) * V1 + 1);
  SWAP.forEach((xs, n) => {
    const g = G.frame + "." + G.ring(n), camL = xs - BACK, out = [];
    const keep = (a, b, hw, hh) => !(a + hw > 0 && a - hw < W && b + hh > 0 && b - hh < H) && a + hw > VR[0] && a - hw < VR[2] && b + hh > VR[1] && b - hh < VR[3];
    const rb = (u0, v0, u1, v1, ch, z) => out.push(bar(wx(u0), wy(v0), wx(u1), wy(v1), ch, g, z, "3"));
    const E = 900;
    rb(VR[0] - E, VR[1] - E, 0, VR[3] + E, CH.ringBg(n), 100); rb(W, VR[1] - E, VR[2] + E, VR[3] + E, CH.ringBg(n), 100);
    rb(0, VR[1] - E, W, 0, CH.ringBg(n), 100); rb(0, H, W, VR[3] + E, CH.ringBg(n), 100);
    const [, gy1] = inv(0, GY - CAMB);                                                 // the frozen ground, under the window
    rb(VR[0] - E, VR[1] - E, 0, gy1, CH.ringObj(n), 102); rb(0, VR[1] - E, W, Math.min(gy1, 0), CH.ringObj(n), 102);
    for (const q of play.concat(deco.filter(d => d.dream === n))) {
      const u = q.x - camL, v = q.y - CAMB; if (u < -200 || u > W + 200) continue;
      const sc = (+q.props[32] || 1) / S, [a, b] = inv(u, v), hw = 15 * sc * (q.id === 497 ? 1.7 : 1), hh = hw;
      if (!keep(a, b, hw, hh)) continue;
      const deep = q.props[24] === "-3";
      out.push(o(q.id, wx(a), wy(b), Object.assign({}, q.props, { 1: String(q.id), 2: String(+wx(a).toFixed(2)), 3: String(+wy(b).toFixed(2)),
        32: r2(sc), 128: q.props[128], 129: q.props[129], 21: String(deep ? CH.ringDeco(n) : CH.ringObj(n)), 121: "1", 57: g, 24: "3", 25: deep ? "104" : "106" })));
      for (const kk of [128, 129]) if (out[out.length - 1].props[kk] === undefined) delete out[out.length - 1].props[kk];
    }
    objs.push(...out);
  });
  // the chasers, one per dream, growing; each locked to the player's x from X_LOCK. Dream 0's comes in from the left; every
  // later one waits on the frozen ground of the ring, where the one before stood, and jumps into the window after us
  const U0 = -260, chs = Z_.map((z, n) => 1.6 + 0.35 * n), near = n => BACK - 25 * chs[n] - 55;
  const wait = n => { const [a, b] = inv(near(n - 1), GY - CAMB + 25 * chs[n - 1] - 4); return [Math.max(a, VR[0] + 25 * chs[n] + 60), Math.max(b, 25 * chs[n] + 20) - 25 * chs[n] + 4]; };
  Z_.forEach((z, n) => { if (n === 0) objs.push(...chaser(n, wx(U0), chs[n])); else { const [a, b] = wait(n); objs.push(...chaser(n, wx(a), chs[n], wy(b)));
    for (const [dx, sc] of [[-40, 1.2], [0, 1.6], [42, 1.3], [-15, 1.0]]) objs.push(o(497, wx(a + dx * chs[n] / 2), wy(b - 6), { 32: r2(sc * chs[n] / 2), 21: String(CH.border(0)), 57: G.frame + "." + G.ring(n - 1), 24: "3", 25: "150" })); } });

  // triggers
  trig.push(o(1913, 0, 600, { 371: String(REVEAL > 0 ? 1 : ZW), 10: "0" }), o(2899, 0, 630, { 161: "1", 195: "1" }));
  let ty = 0; const Y = () => 660 + 30 * (ty++ % 60);
  const colTo = (x, chans, c, secs, op = 1) => trig.push(o(899, x, Y(), { 23: String(chans), 7: String(c[0]), 8: String(c[1]), 9: String(c[2]), 10: String(secs), 35: String(op) }));
  const move = (x, g, dx, dy, secs, ease = 0) => trig.push(o(901, x, Y(), { 51: String(g), 28: r2(dx), 29: r2(dy), 10: r2(secs), 30: String(ease) }));
  const alpha = (x, g, to, secs) => trig.push(o(1007, x, Y(), { 51: String(g), 35: String(to), 10: r2(secs) }));
  // the camera: the window scaled by F about P (F 1 = the window fills the screen)
  // the camera as screen = c + F x (x in window coords, screen in the base view's units): zoom ZW F about the view's bottom at the
  // player, and an offset (GD's zoom keeps the view's bottom; the offset is in level units)
  const cam = (x, c, F, secs, ease = 0) => { const oy = -c[1] / F; if (oy < -0.01) console.warn(`camera under the ground at x ${x | 0}: ${oy.toFixed(1)}`);
    trig.push(o(1913, x, 900, { 371: r2(ZW * F), 10: r2(secs), 30: String(ease) }),
      o(1916, x, 930, { 28: r2(-c[0] / F - BACK * (1 - 1 / F)), 29: r2(oy), 10: r2(secs), 30: String(ease) })); };
  // from camera state (c0, F0) to (c1, F1) as one similarity about its fixed point: the state at u in 0..1
  const camPath = (c0, F0, c1, F1) => { const r = F1 / F0, Y = [0, 1].map(i => (c1[i] - r * c0[i]) / (1 - r));
    return u => { const k = Math.pow(r, u); return [[0, 1].map(i => Y[i] + k * (c0[i] - Y[i])), F0 * k]; }; };
  const palette = (x, n, secs, dimOuter, hideFrom = Infinity) => {
    for (let k = 0; k <= K + 1; k++) {
      const p = PAL[Math.min(k + n, PAL.length - 1)], d = c => dimOuter && k === 0 ? dim(c) : c;
      if (k >= hideFrom) { colTo(x, CH.plate(k), p[0], secs, 0); colTo(x, CH.obj(k), p[1], secs, 0); colTo(x, CH.av(k), p[3], secs, 0); colTo(x, CH.border(k), p[2], secs, 0); continue; }
      if (k === 0) colTo(x, 1000, d(p[0]), secs); else colTo(x, CH.plate(k), p[0], secs);
      colTo(x, CH.obj(k), d(p[1]), secs); colTo(x, CH.av(k), p[3], secs); if (k) colTo(x, CH.border(k), p[2], secs);
    }
  };
  palette(0, 0, 0, false, REVEAL > 0 ? 1 : Infinity);
  DECO.forEach(([c, op], n) => colTo(0, CH.deco(n), c, 0, op));
  SWAP.forEach((xs, n) => { const p = PAL[Math.min(n, PAL.length - 1)];
    colTo(0, CH.ringBg(n), dim(p[0]), 0); colTo(0, CH.ringObj(n), dim(p[1]), 0); colTo(0, CH.ringDeco(n), dim(DECO[Math.min(n, DECO.length - 1)][0]), 0, DECO[Math.min(n, DECO.length - 1)][1]);
    alpha(0, G.ring(n), 0, 0); });
  colTo(0, CH.border(0), [255, 255, 255], 0, 0.85); alpha(0, G.wcloud, 0, 0);
  colTo(0, CH.body, [10, 8, 20], 0); colTo(0, CH.eyes, [255, 240, 120], 0);
  for (let n = 0; n < Z_.length; n++) alpha(0, G.chase(n), 0, 0);
  // the event: a dark flash and a shake as the chaser bursts in, then the camera eases back and the screens boot up one by one
  if (REVEAL > 0) {
    const xr = REVEAL * V1, TZ = 2.5;
    trig.push(o(1006, xr, Y(), { 51: "1000", 7: "40", 8: "0", 9: "30", 45: "0.05", 46: "0.15", 47: "0.8" }));
    trig.push(o(1520, xr, Y(), { 75: "2", 84: "0.05", 10: "0.6" }));
    trig.push(o(1913, xr + 0.6 * V1, 600, { 371: String(ZW), 10: String(TZ), 30: "1" }));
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
  // the chaser of each dream: dream 0's comes in from the left; each later one waits on the frozen ground, then jumps into the
  // window after us; then it hops and creeps up on the player until the next jump (or the break-free)
  const JIN = 0.9;
  Z_.forEach(([x0, x1], n) => {
    const sc = chs[n], r = 25 * sc, ne = near(n);
    let xc;
    if (n === 0) { const xs = REVEAL * V1; alpha(xs, G.chase(n), 1, 0.2); move(xs, G.chase(n), 60 - U0, 0, 1.0, 3); xc = xs + 1.0 * V1; }
    else {
      const xs = x0 + 1, [a, b] = wait(n), xj = xs + 0.5 * V1, up = 90 + 0.5 * r, dy = GY - CAMB - b;    // land with its feet on the window's ground
      alpha(xs, G.chase(n), 1, 0);
      move(xj, G.chase(n), 60 - a, 0, JIN, 0); move(xj, G.chase(n), 0, dy + up, JIN / 2, 3); move(xj + JIN / 2 * V1, G.chase(n), 0, -up, JIN / 2, 2);
      trig.push(o(1346, xj, Y(), { 51: String(G.chase(n)), 71: String(G.chase(n)), 68: "-360", 10: r2(JIN), 30: "1" }));
      xc = xj + JIN * V1;
    }
    move(xc, G.chase(n), ne - 60, 0, (x1 - xc) / V1 - 0.2, 2);
    for (let x = xc + 0.3 * V1; x < x1 - 0.3 * V1; x += 0.5 * V1) { move(x, G.chase(n), 0, 22 + 4 * n, 0.22, 3); move(x + 0.22 * V1, G.chase(n), 0, -22 - 4 * n, 0.22, 2); }
    colTo(n ? x0 : REVEAL * V1, CH.body, PAL[Math.min(n + 4, PAL.length - 1)][0].map(v => Math.round(v * 0.25)), 0.5);
    colTo(n ? x0 : REVEAL * V1, CH.eyes, n < 2 ? [255, 240, 120] : n < 4 ? [255, 140, 40] : [255, 30, 30], 0.5);
    if (n < DIVES.length) alpha(SWAP[n], G.chase(n), 0, 0);
  });
  alpha(0, G.blink, 1, 0);                                   // the nightmare's eyes blink
  for (let x = (DIVES[3] || FREE) * V1; x < FREE * V1; x += 1.3 * V1) { alpha(x, G.blink, 0, 0.06); alpha(x + 0.12 * V1, G.blink, 1, 0.06); }
  // the jumps: the avatar leaps up and lands on frame 1's avatar while the camera dives toward frame 1 (P fixed) until frame 1
  // fills RING of the screen; then the window plays there at full scale and the dream we left stays round it, frozen
  const STEPS = 16, spot = [BACK, 15 - CAMB], [ua, va] = mapK(1, spot[0], spot[1]), JX = ua - spot[0], JY = va - spot[1], JUMP_H = 150, JUMP_FWD = 90;
  DIVES.forEach((t0, n) => {
    const x0 = t0 * V1, c0 = n === 0 ? [0, 0] : CR, F0 = n === 0 ? 1 : RING;
    // the dive: frame 1 comes to where the window will sit (screen = Q + RING (x - Q) for x in frame 1's own coords)
    const F1 = RING / S, c1 = [0, 1].map(i => [QX, 0][i] * (1 - RING) + RING * [PX, PY][i] * (1 - 1 / S)), at = camPath(c0, F0, c1, F1);
    palette(x0, n, T * 0.9, true);
    const A0 = spot.map((v, i) => c0[i] + F0 * v), A1 = spot.map((v, i) => CR[i] + RING * v);
    let pre = [0, 0];
    for (let i = 1; i <= STEPS; i++) {
      const u = i / STEPS, [c, F] = at(u);
      const ax = A0[0] + (A1[0] - A0[0]) * u + JUMP_FWD * Math.sin(Math.PI * u), ay = A0[1] + (A1[1] - A0[1]) * u + JUMP_H * 4 * u * (1 - u);
      const off = [(ax - c[0]) / F - spot[0], (ay - c[1]) / F - spot[1]];
      move(x0 + (i - 1) * T / STEPS * V1, G.av(0), off[0] - pre[0], off[1] - pre[1], T / STEPS); pre = off;
      cam(x0 + (i - 1) * T / STEPS * V1, c, F, T / STEPS);
    }
    trig.push(o(1346, x0, Y(), { 51: String(G.av(0)), 71: String(G.av(0)), 68: "360", 10: r2(T), 30: "1" }));
    const xs = SWAP[n];
    cam(xs, CR, RING, 0);
    move(xs, G.av(0), -JX, -JY, 0);
    palette(xs, n + 1, 0, false);
    alpha(xs, G.ring(n), 1, 0); if (n) alpha(xs, G.ring(n - 1), 0, 0); else alpha(xs, G.wcloud, 1, 0.3);
    colTo(xs, CH.border(0), CLOUD[Math.min(n + 1, CLOUD.length - 1)], 0.4, 0.85);
  });
  // the break-free: a white flash, the screens shut down from the inside out, the chaser falls away, the frozen dream and the
  // clouds melt, the camera zooms slowly back to full screen and the day comes back
  {
    const xf = FREE * V1, nl = Z_.length - 1;
    trig.push(o(1006, xf, Y(), { 51: "1000", 7: "255", 8: "255", 9: "255", 45: "0.05", 46: "0.2", 47: "1.2" }));
    trig.push(o(1520, xf, Y(), { 75: "1", 84: "0.05", 10: "0.4" }));
    for (let k = K; k >= 1; k--) { const x = xf + 0.12 * (K - k) * V1, p = PAL[Math.min(k + nl, PAL.length - 1)];
      colTo(x, CH.border(k), [255, 255, 255], 0.05); for (const ch of [CH.border(k), CH.plate(k), CH.obj(k), CH.av(k)]) colTo(x + 0.1 * V1, ch, ch === CH.border(k) ? [255, 255, 255] : (ch === CH.plate(k) ? p[0] : ch === CH.obj(k) ? p[1] : p[3]), 0.8, 0); }
    move(xf, G.chase(nl), -120, -40, 1.2, 2); alpha(xf, G.chase(nl), 0, 1.0);
    if (SWAP.length) alpha(xf + 0.6 * V1, G.ring(SWAP.length - 1), 0, 1.5);
    alpha(xf + 0.6 * V1, G.wcloud, 0, 2.0);
    { const at = camPath(CR, RING, [0, 0], 1); for (let i = 1; i <= 8; i++) cam(xf + (1.0 + (i - 1) * 0.5) * V1, ...at(0.5 - 0.5 * Math.cos(Math.PI * i / 8)), 0.5); }
    trig.push(o(1913, xf + 5.2 * V1, 600, { 371: "1", 10: "2.5", 30: "1" }));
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
