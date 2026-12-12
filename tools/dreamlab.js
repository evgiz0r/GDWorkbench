// node tools/dreamlab.js [--s 0.58] [--zoom 0.75] [--fz 0.35] [--seed 1] [--py 0.33]
//   -> levels/lab/gdlm_dream_lab.gdlvl (+ its saved route): recursion lab v5, "dreams in and out" (Evgeni 2026-12-12, RECURSION.md)
//
// His v5 notes on lab v4: "not zoom all the way each time, so we keep the original screen frozen. we can zoom slightly but i want
// the original thing to remain"; "each next dream to appear one by one, not all together"; "after such few, we reach some climax
// (collect artifact or some event)"; "then the dreams move left and i start now jumping out of them. every time i jump out the
// gameplay continues and the dream closes. until i am back to the original screen. it unfreezes as i jump out in the reverse
// steps"; the monster "more simple like some ghost flying".
//
// How: the copies of v1-v3 (tools/recurselab.js): dream k is the level's own play again, scaled s^k and placed by the similarity
// map M (fixed point P), scrolling at s^k because its group is locked to the player's x with mod 1 - s^k; the avatar of dream k
// is a square locked to the player's x (mod 1) and y (mod s^k). The real player is hidden. One dream is LIVE at a time (depth d):
//   - dreams under d are FROZEN: a still picture of that dream as it was when we jumped out of it (its blocks in view mapped by
//     M^j, camera-locked), dimmed one step more for every dream deeper we are; its live copy is hidden (colour opacity 0);
//   - dream d plays; the next window opens one by one (border flash, then the dream fades in) a few seconds before the jump;
//   - the camera zooms only slightly toward P (F_k = s^(-fz k)), so the original stays round every window.
// Jump in: the avatar leaps from dream d's spot into dream d+1's, the ghost drifts after us and a ghost of the next dream comes in.
// Climax: a glowing gem in the deepest dream; touching it flashes the screen white, shakes, bursts and the ghost is gone.
// Then every window slides left (dream k moves by (PL - P)(1 - s^k): the same nest about a fixed point on the left, PL) and
// the camera's fixed point moves with it; each jump OUT unfreezes the outer dream (its live copy comes back at full colour),
// the avatar leaps down-left into it, and the inner window closes. Back in the original: day again, zoom back to full screen.
// Layout: an easy low cube run, calm round every transition (he may draw the real one).
"use strict";
const path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_dream_lab.gdlvl"), NAME = "GDLM dream lab";
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
const S = +arg("s", 0.58), Z = +arg("zoom", 0.75), FZ = +arg("fz", 0.35), SEED = +arg("seed", 1);
const D = 3;                                               // dreams deep
const V1 = 311.58, T = 2.0, SL = 2.5;                      // 1x speed; a jump, the slide (seconds)
// the timeline (seconds): the event, each window opening, each jump in, the gem, the slide, each jump out, the end zoom
const REVEAL = 5, OPEN = [8.5, 17, 25.5], IN = [11, 19.5, 28], CLIMAX = 34, SLIDE = 36, OUTS = [40, 46, 52], END = 55.5;
const W = 569 / Z, H = 320 / Z, BACK = 0.36 * W, CAMB0 = -90, GY = 0, CAMB = GY + CAMB0;
const PY = +arg("py", 0.33) * H / (1 - S);                // window 1's bottom at --py of the view
const PR = W - 0.025 * W / (1 - S), PL = 0.025 * W / (1 - S);   // the nest's fixed point: right (going in), left (coming out)
const X_LOCK = 330, COLS = Math.ceil((END + 5) * V1 / 30), LEN = COLS * 30;
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(+x.toFixed(2)), 3: String(+y.toFixed(2)) }, props) });
const r2 = v => String(+v.toFixed(4));
const PAL = [[[90, 175, 255], [20, 45, 100], [255, 255, 255]],          // day: sky, blocks, border
  [[190, 90, 120], [55, 20, 60], [255, 205, 150]],                       // dusk
  [[20, 30, 85], [130, 160, 255], [150, 170, 255]],                      // night
  [[70, 0, 12], [0, 0, 0], [255, 60, 60]]];                              // nightmare
const LIME = [125, 255, 0], WHITE = [255, 255, 255];
const CH = { obj: k => 801 + k, gnd: k => 811 + k, plate: k => 821 + k, border: k => 841 + k, av: k => 861 + k,
  ghost: 880, eyes: 881, gem: 882, glow: 883, burst: 884, deco: 890, snap: j => 950 + j, snapDeco: 970 };
const G = { real: 5, copy: k => 10 + k, av: k => 20 + k, frame: 30, ghost: k => 40 + k, gem: 50, burst: 51, layer: k => 80 + k, col: c => 100 + c };
const DIMF = 0.55, dimN = (c, n) => { for (let i = 0; i < n; i++) c = c.map(v => Math.round(v * DIMF + 10)); return c; };
const mapK = (k, u, v, P = PR) => { const s = Math.pow(S, k); return [P + (u - P) * s, PY + (v - PY) * s]; };
const FK = k => Math.pow(S, -FZ * k);                      // the camera's zoom toward the nest at depth k

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
const calm = () => [[REVEAL - 0.5, REVEAL + 1.5], [CLIMAX - 1.2, SLIDE + SL + 0.5], [END - 1, END + 9]]
  .concat(IN.map(t => [t - 0.8, t + T + 1]), OUTS.map(t => [t - 0.8, t + T + 1])).map(([p, q]) => [p * V1, q * V1]);
function gameplay() {                                     // an easy low cube run (nothing over 1 block), clear round every transition
  const R = rng(SEED), objs = [], C = calm(), busy = (c0, c1) => C.some(([p, q]) => c1 * 30 + 30 > p && c0 * 30 < q);
  let c = 22;
  while (c < COLS - 14) {
    const k = R(), put = [];
    if (k < 0.4) put.push([8, c]);
    else if (k < 0.6) put.push([8, c], [8, c + 1]);
    else if (k < 0.85) { const n = 3 + Math.floor(R() * 3); for (let i = 0; i < n; i++) put.push([1, c + i]); put.push([8, c + n + 1]); }
    else put.push([1, c], [8, c + 1], [1, c + 2]);
    const c1 = Math.max(...put.map(q => q[1]));
    if (!busy(c - 2, c1 + 2)) for (const [id, cc] of put) objs.push(o(id, cc * 30 + 15, GY + 15, { 21: String(CH.obj(0)), 57: String(G.real) }));
    c = c1 + 7 + Math.floor(R() * 4);
  }
  return objs;
}
function dayDeco() {                                      // day clouds on layer 0 (copies carry none)
  const R = rng(SEED + 7), out = [], yTop = H + CAMB0 - 40;
  for (let x = 300; x < LEN - 120; x += 380 + R() * 260) {
    const y = GY + 150 + R() * (yTop - 260), put = (id, dx, dy, sc, p = {}) => out.push(o(id, x + dx, y + dy, Object.assign({ 21: String(CH.deco), 32: r2(sc), 24: "-3", 25: "-20" }, p)));
    put(497, 0, 0, 2.2); put(497, 55, 18, 2.8); put(497, 115, 0, 2.0); put(211, 55, -18, 1, { 128: r2(4.6), 129: r2(1.3) });
  }
  return out;
}
function puffs(u0, v0, u1, v1, R) {                       // cloud puffs round a rectangle: a ragged border, a dream not a box
  const out = [], per = 2 * (u1 - u0 + v1 - v0), n = Math.round(per / 38);
  for (let i = 0; i < n; i++) {
    let d = (i + 0.3 * R()) / n * per, u, v;
    if (d < u1 - u0) { u = u0 + d; v = v0; } else if ((d -= u1 - u0) < v1 - v0) { u = u1; v = v0 + d; }
    else if ((d -= v1 - v0) < u1 - u0) { u = u1 - d; v = v1; } else { d -= u1 - u0; u = u0; v = v1 - d; }
    out.push([u, v, 0.75 + 0.6 * R()]);
  }
  return out;
}
// the ghost of dream k: a round head, a body, a wavy tail, two dark eyes; drawn at screen (u, v), size sc
function ghost(k, u, v, sc, wx, wy) {
  const g = [G.frame, G.ghost(k)].concat(k ? [G.layer(k)] : []).join("."), out = [], z = 200 + 4 * k;
  const p = (id, dx, dy, props) => out.push(o(id, wx(u + dx * sc), wy(v + dy * sc), Object.assign({ 57: g, 24: "3" }, props)));
  p(497, 0, 8, { 32: r2(1.25 * sc), 21: String(CH.ghost), 25: String(z) });
  p(211, 0, -12, { 128: r2(1.25 * sc), 129: r2(1.1 * sc), 21: String(CH.ghost), 25: String(z) });
  for (const [dx, dy] of [[-13, -30], [0, -34], [13, -30]]) p(497, dx, dy, { 32: r2(0.55 * sc), 21: String(CH.ghost), 25: String(z) });
  for (const dx of [-7, 7]) p(497, dx, 9, { 128: r2(0.22 * sc), 129: r2(0.4 * sc), 21: String(CH.eyes), 25: String(z + 1) });
  return out;
}
function build() {
  const play = gameplay(), deco = dayDeco(), objs = play.concat(deco), trig = [];
  const camL0 = X_LOCK - BACK, wx = u => camL0 + u, wy = v => CAMB + v;
  const lg = k => (k ? "." + G.layer(k) : "");
  const bar = (x0, y0, x1, y1, ch, groups, z, layer = "-3") => o(211, (x0 + x1) / 2, (y0 + y1) / 2, Object.assign({ 128: r2((x1 - x0) / 30), 129: r2((y1 - y0) / 30), 21: String(ch), 24: layer, 25: String(z) }, groups ? { 57: groups } : {}));
  objs.push(bar(-300, CAMB - 600, LEN + 900, GY, CH.gnd(0), "", 1));         // layer 0's ground, the whole level
  const RP = rng(SEED + 3), PF = puffs(0, 0, W, H, RP);
  for (let k = 1; k <= D; k++) {                           // window k: plate, ground, cloud border
    const s = Math.pow(S, k), [x0, y0] = mapK(k, 0, 0), [x1, y1] = mapK(k, W, H), [, gy1] = mapK(k, 0, GY - CAMB), gs = G.frame + lg(k);
    objs.push(bar(wx(x0), wy(y0), wx(x1), wy(y1), CH.plate(k), gs, 10 * k + 1));
    objs.push(bar(wx(x0), wy(y0), wx(x1), wy(gy1), CH.gnd(k), gs, 10 * k + 2));
    for (const [u, v, sc] of PF) { const [p, q] = mapK(k, u, v); objs.push(o(497, wx(p), wy(q), { 32: r2(sc * s), 21: String(CH.border(k)), 57: gs, 24: "-3", 25: String(10 * k + 6) })); }
  }
  const spot = k => mapK(k, BACK, 15 - CAMB);              // the avatar of dream k, screen coords (right nest)
  for (let k = 0; k <= D; k++) { const [u, v] = spot(k);
    objs.push(o(211, wx(u), wy(v), { 32: r2(Math.pow(S, k)), 21: String(CH.av(k)), 57: G.av(k) + lg(k), 24: "5", 25: String(10 * k + 8) })); }
  const cols = new Set();                                  // the live copies, each column in its clipping group
  for (let k = 1; k <= D; k++) { const s = Math.pow(S, k);
    for (const q of play) { const c = Math.floor(q.x / 30); cols.add(c); const [u, v] = mapK(k, q.x - camL0, q.y - CAMB);
      objs.push(o(q.id, wx(u), wy(v), { 32: r2(s), 21: String(CH.obj(k)), 121: "1", 57: G.copy(k) + "." + G.col(c) + lg(k) })); } }
  // the frozen pictures: dream j as it was when we jumped out of it (at IN[j])
  for (let j = 0; j < D; j++) {
    const camL = IN[j] * V1 - BACK, gs = G.frame + lg(j);
    for (const q of play.concat(j === 0 ? deco : [])) {
      const u = q.x - camL; if (u < -40 || u > W + 40) continue;
      const isDeco = q.props[24] === "-3", sc = (+q.props[32] || 1) * Math.pow(S, j), [p, r] = mapK(j, u, q.y - CAMB);
      const props = { 32: r2(sc), 21: String(isDeco ? CH.snapDeco : CH.snap(j)), 121: "1", 57: gs, 24: "-3", 25: String(isDeco ? 3 : 10 * j + 4) };
      if (q.props[128]) { props[128] = q.props[128]; props[129] = q.props[129]; }
      objs.push(o(q.id, wx(p), wy(r), props));
    }
  }
  // the ghosts, one per dream until the gem; each behind the avatar of its dream, a bit up
  const gspot = k => mapK(k, BACK - 120, 15 - CAMB + 60);
  for (let k = 0; k <= D; k++) { const [u, v] = gspot(k); objs.push(...ghost(k, u, v, 0.9 * Math.pow(S, k), wx, wy)); }
  // the gem in the deepest dream: a copy-layer object like the play, so it scrolls in with the dream
  const xg = (CLIMAX + 0.2) * V1, cg = Math.floor(xg / 30);
  { const s = Math.pow(S, D), gsg = [G.copy(D), G.col(cg), G.gem, G.layer(D)].join("."), [u, v] = mapK(D, xg - camL0, GY + 45 - CAMB);
    objs.push(o(497, wx(u), wy(v), { 32: r2(2.6 * s), 21: String(CH.glow), 57: gsg, 24: "3", 25: "300" }));
    objs.push(o(211, wx(u), wy(v), { 32: r2(1.0 * s), 6: "45", 21: String(CH.gem), 57: gsg, 24: "3", 25: "301" }));
    objs.push(o(211, wx(u), wy(v), { 32: r2(0.45 * s), 6: "45", 21: "1011", 57: gsg, 24: "3", 25: "302" })); }
  const [bu, bv] = mapK(D, BACK, GY + 45 - CAMB), BURST = 10;
  for (let i = 0; i < BURST; i++) objs.push(o(211, wx(bu), wy(bv), { 32: r2(0.3), 6: String(i * 36), 21: String(CH.burst), 57: [G.frame, G.burst, G.burst + 10 + i].join("."), 24: "3", 25: "310" }));

  // triggers
  trig.push(o(1913, 0, 600, { 371: "1", 10: "0" }), o(2899, 0, 630, { 161: "1", 195: "1" }));
  let ty = 0; const Y = () => 660 + 30 * (ty++ % 60);
  const colTo = (x, ch, c, secs, op = 1) => trig.push(o(899, x, Y(), { 23: String(ch), 7: String(c[0]), 8: String(c[1]), 9: String(c[2]), 10: r2(secs), 35: String(op) }));
  const move = (x, g, dx, dy, secs, ease = 0) => trig.push(o(901, x, Y(), { 51: String(g), 28: r2(dx), 29: r2(dy), 10: r2(secs), 30: String(ease) }));
  const alpha = (x, g, to, secs) => trig.push(o(1007, x, Y(), { 51: String(g), 35: String(to), 10: r2(secs) }));
  const cam = (x, c, F, secs, ease = 0) => { const oy = -c[1] / F; if (oy < -0.01) console.warn(`camera under the ground at x ${x | 0}: ${oy.toFixed(1)}`);
    trig.push(o(1913, x, 900, { 371: r2(Z * F), 10: r2(secs), 30: String(ease) }),
      o(1916, x, 930, { 28: r2(-c[0] / F - BACK * (1 - 1 / F)), 29: r2(oy), 10: r2(secs), 30: String(ease) })); };
  const camAt = (P, F) => [P * (1 - F), PY * (1 - F)];   // the camera that zooms F about the nest's fixed point
  // the colours of every dream at depth d with windows up to `open` showing (d .. open live, under d frozen and dimmer the deeper)
  const layers = (x, d, open, secs) => {
    for (let j = 0; j <= D; j++) {
      const L = PAL[j], n = d - j;
      if (j < d) {
        if (j === 0) { colTo(x, 1000, dimN(L[0], n), secs); colTo(x, CH.gnd(0), dimN(L[1], n), secs); colTo(x, CH.obj(0), L[1], secs, 0); colTo(x, CH.deco, WHITE, secs, 0); colTo(x, CH.snapDeco, dimN(WHITE, n), secs, 0.9); }
        else { colTo(x, CH.plate(j), dimN(L[0], n), secs); colTo(x, CH.gnd(j), dimN(L[1], n), secs); colTo(x, CH.obj(j), L[1], secs, 0); colTo(x, CH.border(j), dimN(L[2], n), secs); }
        colTo(x, CH.snap(j), dimN(L[1], n), secs);
      } else if (j <= open) {
        if (j === 0) { colTo(x, 1000, L[0], secs); colTo(x, CH.gnd(0), L[1], secs); colTo(x, CH.obj(0), L[1], secs); colTo(x, CH.deco, WHITE, secs, 0.9); colTo(x, CH.snapDeco, WHITE, secs, 0); }
        else { colTo(x, CH.plate(j), L[0], secs); colTo(x, CH.gnd(j), L[1], secs); colTo(x, CH.obj(j), L[1], secs); colTo(x, CH.border(j), L[2], secs); }
        if (j < D) colTo(x, CH.snap(j), L[1], secs, 0);
      } else for (const ch of [CH.plate(j), CH.gnd(j), CH.obj(j), CH.border(j)]) colTo(x, ch, WHITE, secs, 0);
    }
  };
  const avShow = (x, k, on) => colTo(x, CH.av(k), LIME, 0, on ? 1 : 0);
  layers(0, 0, 0, 0);
  for (let k = 0; k <= D; k++) avShow(0, k, k === 0);
  colTo(0, CH.ghost, [225, 235, 255], 0, 0.75); colTo(0, CH.eyes, [20, 15, 40], 0);
  colTo(0, CH.gem, [120, 255, 230], 0, 0); colTo(0, CH.glow, [80, 255, 210], 0, 0); colTo(0, CH.burst, [255, 255, 200], 0);
  for (let k = 0; k <= D; k++) alpha(0, G.ghost(k), 0, 0);
  alpha(0, G.burst, 0, 0);
  // the locks: the real player hides; avatars, windows, pictures and ghosts ride the camera; copies scroll at s^k
  trig.push(o(1612, X_LOCK, 600));
  const lock = (g, key, mod, y) => trig.push(o(901, X_LOCK, y, { 51: String(g), [key]: "1", [key === 58 ? 143 : 144]: r2(mod), 10: "999" }));
  lock(G.frame, 58, 1, 630);
  for (let k = 0; k <= D; k++) { lock(G.av(k), 58, 1, 660 + 60 * k); lock(G.av(k), 59, Math.pow(S, k), 690 + 60 * k); }
  for (let k = 1; k <= D; k++) lock(G.copy(k), 58, 1 - Math.pow(S, k), 1200 + 30 * k);
  for (const c of cols) {                                  // clipping: a copied column shows while the real column is in the view
    const g = String(G.col(c)), xin = Math.max(X_LOCK + 2, c * 30 + 15 - W + BACK), xout = c * 30 + 6 + BACK;
    trig.push(o(1007, 15, -300, { 51: g, 35: "0", 10: "0" }), o(1007, xin, -330, { 51: g, 35: "1", 10: "0.08" }), o(1007, xout, -360, { 51: g, 35: "0", 10: "0.08" }));
  }
  const bob = (k, x0, x1) => { const a = 8 * Math.pow(S, k); for (let x = x0; x < x1 - 0.5 * V1; x += 1.2 * V1) { move(x, G.ghost(k), 0, a, 0.6, 2); move(x + 0.6 * V1, G.ghost(k), 0, -a, 0.6, 2); } };
  // the event: a dark flash, a shake, the ghost drifts in from the left; the camera eases back to --zoom
  { const xr = REVEAL * V1;
    trig.push(o(1006, xr, Y(), { 51: "1000", 7: "40", 8: "0", 9: "60", 45: "0.05", 46: "0.15", 47: "0.8" }));
    trig.push(o(1520, xr, Y(), { 75: "2", 84: "0.05", 10: "0.6" }));
    move(0, G.ghost(0), -260, 0, 0); alpha(xr, G.ghost(0), 1, 0.4); move(xr, G.ghost(0), 260, 0, 1.4, 2);
    trig.push(o(1913, xr + 0.6 * V1, 600, { 371: r2(Z), 10: "2.5", 30: "1" }));
    bob(0, xr + 1.5 * V1, IN[0] * V1); }
  // the windows open one by one: the cloud border flashes white, then the dream fades in
  OPEN.forEach((t, i) => { const k = i + 1, x = t * V1;
    colTo(x, CH.border(k), WHITE, 0.15); colTo(x + 0.2 * V1, CH.plate(k), PAL[k][0], 0.8); colTo(x + 0.4 * V1, CH.gnd(k), PAL[k][1], 0.6);
    colTo(x + 0.6 * V1, CH.obj(k), PAL[k][1], 0.6); colTo(x + 0.9 * V1, CH.border(k), PAL[k][2], 0.6);
    if (k === D) { colTo(x + 0.6 * V1, CH.gem, [120, 255, 230], 0.6); colTo(x + 0.6 * V1, CH.glow, [80, 255, 210], 0.6, 0.45); } });
  // a leap of the avatar of dream k0 from its spot to dream k1's, while the camera goes from (c0, F0) to (c1, F1)
  const STEPS = 16, JUMP_H = 140, JUMP_FWD = 60;
  const leap = (x0, k0, k1, A0w, A1w, c0, F0, c1, F1) => {
    const scr0 = [0, 1].map(i => c0[i] + F0 * A0w[i]), scr1 = [0, 1].map(i => c1[i] + F1 * A1w[i]), up = k1 > k0;
    let pre = [0, 0];
    for (let i = 1; i <= STEPS; i++) {
      const u = i / STEPS, F = F0 + (F1 - F0) * u, c = [0, 1].map(j => c0[j] + (c1[j] - c0[j]) * u);
      const sx = scr0[0] + (scr1[0] - scr0[0]) * u + (up ? JUMP_FWD : 0) * Math.sin(Math.PI * u), sy = scr0[1] + (scr1[1] - scr0[1]) * u + JUMP_H * 4 * u * (1 - u);
      const off = [(sx - c[0]) / F - A0w[0], (sy - c[1]) / F - A0w[1]];
      move(x0 + (i - 1) * T / STEPS * V1, G.av(k0), off[0] - pre[0], off[1] - pre[1], T / STEPS); pre = off;
      cam(x0 + (i - 1) * T / STEPS * V1, c, F, T / STEPS);
    }
    trig.push(o(1346, x0, Y(), { 51: String(G.av(k0)), 71: String(G.av(k0)), 68: up ? "360" : "-360", 10: r2(T), 30: "1" }));
    const xl = x0 + T * V1;
    avShow(xl, k0, false); avShow(xl, k1, true); move(xl + 2, G.av(k0), -pre[0], -pre[1], 0);
    return xl;
  };
  // the jumps in: dream d freezes as we leave it, the ghost drifts after us, the next dream's ghost comes in
  IN.forEach((t, d) => {
    const x0 = t * V1, F0 = FK(d), F1 = FK(d + 1);
    layers(x0, d + 1, d + 1, 0.6);
    const xl = leap(x0, d, d + 1, spot(d), spot(d + 1), camAt(PR, F0), F0, camAt(PR, F1), F1);
    const [g0u, g0v] = gspot(d), [g1u, g1v] = gspot(d + 1);
    move(x0 + 0.3 * V1, G.ghost(d), g1u - g0u, g1v - g0v, T, 1); alpha(x0 + 0.8 * V1, G.ghost(d), 0, T * 0.8);
    move(0, G.ghost(d + 1), -90 * Math.pow(S, d + 1), 0, 0);
    alpha(xl + 0.3 * V1, G.ghost(d + 1), 1, 0.6); move(xl + 0.3 * V1, G.ghost(d + 1), 90 * Math.pow(S, d + 1), 0, 1.2, 2);
    bob(d + 1, xl + 1.5 * V1, (d + 1 < D ? IN[d + 1] : CLIMAX) * V1);
  });
  // the climax: the gem; a white flash, a shake, a burst, the ghost gone
  { const xc = (CLIMAX + 0.2) * V1;
    alpha(xc, G.gem, 0, 0.25);
    trig.push(o(1006, xc, Y(), { 51: "1000", 7: "255", 8: "255", 9: "255", 45: "0.05", 46: "0.25", 47: "1.2" }));
    trig.push(o(1520, xc, Y(), { 75: "1.5", 84: "0.05", 10: "0.5" }));
    alpha(xc, G.burst, 1, 0); const rr = 70 * Math.pow(S, D);
    for (let i = 0; i < BURST; i++) { const an = 2 * Math.PI * i / BURST; move(xc, G.burst + 10 + i, Math.cos(an) * rr, Math.sin(an) * rr, 0.7, 2); }
    alpha(xc + 0.5 * V1, G.burst, 0, 0.5);
    alpha(xc + 0.1 * V1, G.ghost(D), 0, 0.6); move(xc + 0.1 * V1, G.ghost(D), -40 * Math.pow(S, D), 30 * Math.pow(S, D), 0.6, 2);
    for (let k = 0; k <= D; k++) colTo(xc + 0.3 * V1, CH.border(k), WHITE, 0.1);
    layers(xc + 0.6 * V1, D, D, 0.8); }
  // the slide: every window moves left (dream k by (PL - PR)(1 - s^k)) and the camera's fixed point with it
  { const x0 = SLIDE * V1, F = FK(D), c0 = camAt(PR, F), c1 = camAt(PL, F);
    for (let k = 1; k <= D; k++) move(x0, G.layer(k), (PL - PR) * (1 - Math.pow(S, k)), 0, SL, 2);
    for (let i = 1; i <= 10; i++) { const u = 0.5 - 0.5 * Math.cos(Math.PI * i / 10); cam(x0 + (i - 1) * SL / 10 * V1, c0.map((v, j) => v + (c1[j] - v) * u), F, SL / 10); } }
  // the jumps out: the outer dream unfreezes as we leap down-left into it, the inner window closes behind us
  const spotL = k => { const [u, v] = spot(k); return [u + (PL - PR) * (1 - Math.pow(S, k)), v]; };
  OUTS.forEach((t, i) => {
    const d = D - i, x0 = t * V1, F0 = FK(d), F1 = FK(d - 1);
    layers(x0, d - 1, d, 0.4);
    colTo(x0, CH.border(d - 1), WHITE, 0.1);
    const xl = leap(x0, d, d - 1, spotL(d), spotL(d - 1), camAt(PL, F0), F0, camAt(PL, F1), F1);
    colTo(x0 + 0.6 * T * V1, CH.border(d), WHITE, 0.15);
    layers(x0 + 0.8 * T * V1, d - 1, d - 1, 0.6);
    if (d - 1 > 0) colTo(xl + 0.2 * V1, CH.border(d - 1), PAL[d - 1][2], 0.5);
  });
  // the end: the day, zoom back to full screen
  trig.push(o(1913, END * V1, 600, { 371: "1", 10: "3", 30: "1" }), o(1916, END * V1, 930, { 28: "0", 29: "0", 10: "3", 30: "1" }));
  objs.push(o(1, LEN + 600, -300));
  objs.push(...trig);
  const src = readGdlvl(path.join(ROOT, "levels/lab/gdlm_98_camera_lab.gdlvl"));
  const level = { header: src.level.header, objects: objs };
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", "0");
  writeGdlvl(OUT, src.rec, level);
  return { level, play, triggers: trig.length };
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
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${b.level.objects.length} objects (${b.play.length} play, ${b.triggers} triggers), ${(LEN / V1).toFixed(0)} s`);
  for (let k = 1; k <= D; k++) { const [x0, y0] = mapK(k, 0, 0), [x1] = mapK(k, W, H); console.log(`  window ${k}: ${((x1 - x0) / W * 100).toFixed(0)}% of the view, on screen ${((x1 - x0) / W * FK(k) * 100).toFixed(0)}% at depth ${k}`); }
  const s = solveAndSave(); console.log(s.ok ? `route saved: ${s.presses} presses` : `NOT solved: ${s.why}`);
}
module.exports = { build, mapK };
