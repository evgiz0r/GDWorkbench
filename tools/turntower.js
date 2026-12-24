// tools/turntower.js -- GDLM 123 turning tower (TOWERS.md A): a tower that stays in the middle of the screen and TURNS while he climbs round
// its outside, from a lighthouse in the morning up to a moon tower among the stars. 160 s of Time Shaper, fourteen sections, eight modes; only two buildings turn, one each way round.
//   node tools/turntower.js [--bare] [--vet] [--only 128-200] [--out levels/x.gdlvl]      --only: draws just those beats (a quick look)
// The play is an ordinary run to the right (tools/turnplay.js). The turn is a drawing (tools/drum.js). What each floor is made of is data
// (tools/turnskins.js). Here: the way he runs on (ledges that swing in ahead of him, thorn rails, spikes that come up), the gates
// (tools/flatgate.js), the marks where he jumps, the wall, the sky behind it and the camera.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), BP = require("../lib/beatplan.js"), K = require("./scenekit.js"), FX = require("./effects.js"), KIT = require("./fxkit.js"), SG = require("./signature.js"), EDGE = require("./gdedge.js"), GLYPH = require("./glyphs.js");
const { tuckEnd } = require("./islandkit.js"), { brush, mix, hex, rng, thorn } = require("./brush.js"), { Drum } = require("./drum.js"), { flatGate } = require("./flatgate.js"), PLACES = require("./turnplaces.js"), TIME = require("./turntime.js"), PLAY = require("./turnplay.js"), { SKINS, SKY, rnd, mod } = require("./turnskins.js");
const { SONG, PERIOD, T0, Y0, B, ENDB } = PLAY, ROOT = path.resolve(__dirname, ".."), TPS = 240;
const NAME = "GDLM 123 turning tower", BASE = "gdlm_123_turning_tower";
const W = 30, SLICES = 64, TURN = W * SLICES, R = TURN / (2 * Math.PI), RAIL = 13, STEP = 14, STOP = 60;   // one turn = 1920 units = 7.7 s at 1x
// how near the view is, beat by beat: further out where the way is wide, close in the quiet
const ZOOMS = [[0, 0.88], [16, 0.82], [32, 0.8], [64, 0.76], [80, 0.82], [96, 0.86], [112, 0.8], [128, 0.8], [160, 0.8], [184, 0.86], [200, 0.8], [216, 0.84], [232, 0.8], [262, 0.95], [271.6, 0.8], [288, 0.8], [304, 0.8], [320, 0.84], [336, 0.76], [352, 0.82], [368, 0.8], [384, 0.84], [396.5, 0.74]];
// the light behind him: goes down before a change and comes back with it, and dips inside the long parts too
const DIM = [[14, 0.16, 0.7], [16, 0, 0.3], [30, 0.24, 0.7], [32, 0, 0.12], [62, 0.2, 0.7], [64, 0, 0.12], [94, 0.2, 0.7], [96, 0, 0.15], [110, 0.18, 0.7], [112, 0, 0.3], [126, 0.26, 0.7], [128, 0, 0.2], [142, 0.16, 0.8], [144, 0, 0.4], [158, 0.22, 0.7], [160, 0, 0.2], [176, 0.26, 2], [184, 0.05, 0.3], [197, 0.34, 1], [200, 0, 0.2], [214, 0.2, 0.8], [216, 0, 0.3], [230, 0.3, 0.7], [232, 0.05, 0.2], [248, 0.2, 0.8], [252, 0.05, 0.4], [262, 0.4, 0.8], [271.8, 0, 0.08], [290, 0.24, 0.7], [292, 0, 0.1], [302, 0.3, 0.7], [304, 0.04, 0.12], [322, 0.24, 0.7], [324, 0, 0.12], [334, 0.3, 0.7], [336, 0, 0.12], [350, 0.24, 0.7], [352, 0, 0.12], [366, 0.24, 0.7], [368, 0, 0.12], [382, 0.24, 0.7], [384, 0, 0.3]];
const FLASH = [[32, 0.22], [128, 0.2], [200, 0.22], [272, 0.6], [292, 0.2], [304, 0.25], [324, 0.2], [336, 0.25], [368, 0.22], [396.5, 0.35]];
const RED = "#e8232f", RIM = "#fff1dc", HOT = "#ff7a6e";

function build() {
  const P = PLAY.layout(), end = P.path[P.path.length - 1], E = BP.edges(P, PLAY.ROOM), { objects: all, guards, thorns } = BP.solids(GD, P, E, PLAY.SOLID), roofless = P.path[Math.min(P.path.length - 1, P.tickOf(395.6))].x, objects = all.filter(q => !(q.id === BP.SAW && q.x > roofless && q.y > end.y + 60));   // the roof ends before the moon: no saws where none is drawn
  return { P, end, E, guards, thorns, objects: tuckEnd(objects.concat([].concat(P.FAR || []).map(q => ({ ...q, x: end.x + 1100 }))), end.x, 1200, 9980), header: P.header, events: P.events };
}

function dress(L, opt = {}) {
  const { P, E, end } = L, c = FX.context({ path: P.path, grid: { t0: T0, period: PERIOD }, ch0: 60, group0: 20, share: true }), out = [], trg = [], Q = brush({ c, out }), { rect, disk, bar, tri, poly } = Q;
  const xEnd = end.x - STOP, xB = b => c.xAt(P.beatT(b)), [oa, ob] = opt.only || [-9, 999], xa = oa < 0 ? -1e9 : xB(oa) - 700, xb = ob > ENDB ? 1e9 : xB(ob) + 700, on = X => X > xa && X < xb;
  // the stretches that turn, and the building in the middle of each
  const TURNS = SKINS.map((S, i) => S.tex && { a: xB(S.b), b: xB(SKINS[i + 1].b), R, S }).filter(Boolean);
  const D = new Drum({ trg, out, group: () => c.group(), tAt: x => c.tAt(x), W, xEnd, turns: TURNS }), at = P.path, deck = P.pads[P.pads.length - 1], TOP = deck.y;
  const al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), mv = (x, g, dx, dy, d, e, r) => trg.push(K.move(x, g, dx, dy, d, e, r)), yAt = x => at[Math.max(0, Math.min(at.length - 1, Math.round(c.tAt(Math.max(0, Math.min(end.x, x))) * TPS)))].y;
  const kSec = (list, b) => { let i = 0; while (i + 1 < list.length && b >= list[i + 1].b) i++; return i; }, seams = SKINS.map(s => s.b ? xB(s.b) : -1e9), skinAt = X => { let i = 0; while (i + 1 < SKINS.length && X >= seams[i + 1]) i++; return i; };
  // ---- the camera climbs with him along a smooth line, a little ahead of him
  const camY = x => { let s = 0, w = 0; for (let i = -9; i <= 9; i++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * i / 10); s += u * yAt(x + 45 + i * 34); w += u; } return s / w + 12; };
  const zoomAt = x => { const b = P.beatAt ? P.beatAt(x) : (c.tAt(x) - T0) / PERIOD; let z = ZOOMS[0][1]; for (const q of ZOOMS) if (b >= q[0]) z = q[1]; return z; };
  const camK = new Map(), camC = x => { const k = Math.round(Math.max(0, Math.min(xEnd, x)) / 20); let v = camK.get(k); if (v == null) camK.set(k, v = camY(k * 20)); return v; };
  // how high the wall must reach in slice X: all the camera sees while that slice is in front, also before the turn starts and after it ends
  const range = X => { let a = 1e9, b = -1e9; const w = D.of(X, 1), see = x => { const y = camC(x), h = 160 / 0.76 + 14; a = Math.min(a, y - h); b = Math.max(b, y + h); }; for (let u = -1.4; u <= 1.41; u += 0.35) see(Math.max(w.a, Math.min(w.b, X + u * R))); if (X < w.a + 1.5 * R) for (let q = 0; q <= 700; q += 100) see(w.a - q); if (X > w.b - 1.5 * R) for (let q = 0; q <= 700; q += 100) see(w.b + q); return [a, b]; };
  const rk = new Map(), rangeK = k => { let v = rk.get(k); if (!v) rk.set(k, v = range((k + 0.5) * W)); return v; };

  // ---- THE BUILDINGS THAT TURN: a lighthouse, a great tree, a clock tower, a rocket. One flat body that comes in like any building, stays in the
  // middle while he goes round it and goes by again; what is on it rides on the drum
  TURNS.forEach((w, i) => { const S = w.S, wr = R * S.r, d = wr - R, xe = Math.min(xEnd, w.b); if (w.b < xa || w.a > xb) return;
    let ya = 1e9, yb = -1e9; for (let x = Math.max(0, w.a - 700); x <= Math.min(xEnd, w.b + 700); x += 100) { const y = camC(x); ya = Math.min(ya, y - 240); yb = Math.max(yb, y + 240); }
    const body = c.group(); trg.push(K.lockX(w.a, body, +(c.tAt(xe) - c.tAt(w.a)).toFixed(3), 1)); rect(w.a - wr, ya, w.a + wr, yb, S.body, "B4", 10, body);
    // round: dark towards both sides, darker on the right
    for (let j = 0; j < 8; j++) { const v = wr / 8; for (const s of [-1, 1]) { const u = (j + 0.5) / 8, o = s < 0 ? 0.03 + 0.34 * Math.pow(u, 3) : 0.06 * u + 0.5 * Math.pow(u, 2.3); if (o < 0.03) continue; const a = w.a + (s < 0 ? -(j + 1) * v : j * v); rect(a, ya, a + v + 0.4, yb, "#1d1740", "B3", 30, body, { opacity: +o.toFixed(2) }); } }
    const ks = Math.floor((w.a - 1.5 * R) / W), ke = Math.ceil((w.b + 1.5 * R) / W), W0 = { W, N: SLICES }, inW = X => X >= w.a && X <= w.b;
    for (let k = ks; k <= ke; k++) { const X = (k + 0.5) * W; if (!on(X) || !D.of(X, 1)) continue; const [a, b] = rangeK(k), s = mod(k, SLICES), x = k * W;
      D.on(k, d, g => {
        Object.assign(W0, { r: (p, y0, q, y1, col, zo) => { y0 = Math.max(y0, a); y1 = Math.min(y1, b); if (y1 > y0) rect(x + p, y0, x + q, y1, col, "B4", zo, g); }, slab: (u, v, h, col, zo) => { if (Math.max(u, v) + h > a && Math.min(u, v) < b - h * 0.5) bar(x - 0.5, u + h / 2, x + W + 0.5, v + h / 2, h, col, "B4", zo, g); }, line: (p, y0, q, y1, w, col, zo) => { if (Math.max(y0, y1) > a && Math.min(y0, y1) < b) bar(x + p, y0, x + q, y1, w, col, "B4", zo, g); } });
        S.tex(W0, k, s, a, b); }, 1); }
    // the big things on it. Cut over the slices they lie on
    const cut = (X0, X1, fn, st = W) => { for (let x = X0; x < X1 - 0.01;) { const k = Math.floor(x / W + 1e-6), e = Math.min(X1, k * W + Math.ceil((x - k * W + 1e-6) / st) * st); if (k >= ks && k <= ke) D.on(k, d, g => fn(x, e, g), 1); x = e; } };
    const G = (g, q) => q ? [g, q] : g, lit = new Map(), M = {};
    M.rect = (X0, y0, X1, y1, col, zo, q) => cut(X0, X1, (a, b, g) => rect(a - 0.2, y0, b + 0.2, y1, col, "B4", zo, G(g, q)));
    M.cols = (X0, X1, lo, hi, col, zo, q) => cut(X0, X1, (a, b, g) => { const l0 = lo(a), l1 = lo(b), h0 = hi(a), h1 = hi(b), g2 = G(g, q), m0 = Math.max(l0, l1), m1 = Math.min(h0, h1); if (m1 > m0) rect(a - 0.2, m0, b + 0.2, m1, col, "B4", zo, g2); if (Math.abs(h1 - h0) > 0.6) tri(a, b, m1 - 0.3, Math.abs(h1 - h0), col, "B4", zo, g2, h1 > h0 ? 1 : 0); if (Math.abs(l1 - l0) > 0.6) tri(a, b, m0 + 0.3, -Math.abs(l1 - l0), col, "B4", zo, g2, l1 < l0 ? 1 : 0); }, W / 3);
    const arc = (X, r) => x => Math.sqrt(Math.max(0, r * r - (x - X) * (x - X)));
    M.disk = (X, y, r, col, zo, q) => { const h = arc(X, r); M.cols(X - r, X + r, x => y - h(x), x => y + h(x), col, zo, q); };
    M.arch = (X, y, w, h, col, zo, q) => { const r = w / 2, f = arc(X, r); M.cols(X - r, X + r, () => y, x => y + h - r + f(x), col, zo, q); };
    M.whole = (X, fn, dd = 0) => { const k = Math.floor(X / W); if (k >= ks && k <= ke) D.on(k, d + dd, g => fn((k + 0.5) * W, g), 1); };
    // the light in a window goes on as he climbs past it and stays on, also when it comes round again
    M.light = (X, y, q, fn) => { const near = Math.abs(yAt(X) - y) < 170, was = lit.get(q); if (was) return fn(null); if (!near) return; lit.set(q, 1); if (X < w.a + 100) return fn(null); const g = c.hideAtStart(c.group()); fn(g); al(X - 40, g, 1, 0.22); };
    M.lattice = (step, pitch, rise, fn, off = 0) => { for (let k = ks; k <= ke; k++) { const s = mod(k, SLICES), X = (k + 0.5) * W; if (!on(X) || mod(s - off, step)) continue; const [a, b] = rangeK(k), m = (s - off) / step, y0 = rise === pitch ? rise * s / SLICES : mod(m, 2) * rise; for (let j = Math.floor((a - y0 - pitch) / pitch); j * pitch + y0 < b; j++) fn(X, j * pitch + y0, s + "|" + j, mod(m, 97) + j * 7); } };
    M.window = (X, y, q, o) => { const w = o.w || 34; M.arch(X, y - 6, w + 12, 66, o.frame, 30); M.arch(X, y, w, 54, o.glass, 31); M.light(X, y, q, g => M.arch(X, y, w, 54, o.lit, 32, g)); M.rect(X - 1.5, y, X + 1.5, y + 52, o.frame, 34); M.rect(X - w / 2, y + 25, X + w / 2, y + 28, o.frame, 34); };
    M.port = (X, y, r, q, o) => { M.disk(X, y, r, o.frame, 30); M.disk(X, y, r * 0.74, o.glass, 31); M.light(X, y, q, g => M.disk(X, y, r * 0.74, o.lit, 32, g)); M.rect(X - r * 0.4, y + r * 0.12, X, y + r * 0.42, mix(o.glass, "#ffffff", 0.35), 33); };
    M.dial = (X, y, r, i, o) => { M.disk(X, y, r, S.ink, 28); M.disk(X, y, r - 4, o.rim, 29); M.disk(X, y, r - 11, o.face, 30); for (let j = 0; j < 12; j++) { const a = j * Math.PI / 6, u = r - 18; M.whole(X + u * Math.sin(a), (x, g) => rect(X + u * Math.sin(a) - 2, y + u * Math.cos(a) - 3, X + u * Math.sin(a) + 2, y + u * Math.cos(a) + 3, o.hand, "B4", 31, g)); }
      const hub = c.group(), h1 = c.group(), h2 = c.group(); M.whole(X, (x, g) => { Q.put(211, X, y, { groups: [g, hub], props: { 135: "1" } }); bar(X, y - 6, X, y + r * 0.66, 5, o.hand, "B4", 32, [g, h1]); bar(X - 4, y - 3, X + r * 0.36, y + r * 0.22, 6, o.hand, "B4", 32, [g, h2]); disk(X, y, 11, 11, o.rim, "B4", 33, g); });
      if (Math.abs(yAt(X) - y) < 260) { const b = Math.round((c.tAt(Math.max(0, X)) - T0) / PERIOD); for (let j = -2; j < 5; j++) { const x = xB(b + j); if (x < xEnd - 40) trg.push(K.rotate(x, h1, 30, 0.12, { centre: hub, ease: 3 })); } trg.push(K.rotate(xB(b - 2), h2, 40, 2.6, { centre: hub, ease: 0 })); } };
    M.boughs = cols => { for (let k = ks; k <= ke; k += 2) { const X = (k + 0.5) * W; if (!on(X) || !inW(X)) continue; for (const s of [-1, 1]) { if (rnd(k, s + 5) < 0.25) continue; const y = (s < 0 ? E.lo : E.hi)(X) + s * (44 + rnd(k, s) * 22), r = 50 + rnd(k, s, 2) * 30; D.on(k, RAIL + 4, g => { const col = cols[Math.floor(rnd(k, s, 4) * cols.length)]; for (let j = 0; j < 9; j++) { const a = rnd(k, j, 6) * 180, u = (rnd(k, j, 7) - 0.5) * r * 1.5, v = (rnd(k, j, 8) - 0.5) * r * 0.9, l = 15 + rnd(k, j, 9) * 9, e = Math.cos(a), f = Math.sin(a), h = l * 0.42; poly([[X + u - l * e, y + v - l * f], [X + u + h * f, y + v - h * e], [X + u + l * e, y + v + l * f], [X + u - h * f, y + v + h * e]], j % 3 ? col : mix(col, "#ffffff", 0.22), "B2", 8 + j % 3, g); } }); } } };
    S.marks(M);
  });

  // ---- THE RAILS over and under the way: thorns on a dark band; in the flown parts the band is a solid wall in the colour of the floor. They end a fall
  const flying = m => ["ship", "wave", "ufo", "swing"].includes(m), hiEnd = xB(395.6);
  // a wall grows out of the rail behind its gate and runs out again before the next one, so no thick end ever stands beside a thin rail
  const ramps = []; for (let x = 0, was = false; x <= end.x + 5; x += 5) { const f = flying(E.modeAt(x)); if (f && !was) ramps.push([x, end.x + 900]); if (!f && was) ramps[ramps.length - 1][1] = x; was = f; }
  const wallAt = x => { let v = 0; for (const [a, b] of ramps) { const u = Math.max(0, Math.min(1, Math.min(x - a - 8, b - 8 - x) / 130)); v = Math.max(v, u * u * (3 - 2 * u)); } return 38 * v; };
  const DECKS = P.pads.filter(p => p.slide || p.land);
  // what a thick wall is built of, and what a thin rail is: planks and rope, iron, brick, a circuit board, hull plates (y0(u) = its inner edge along the slice, h0 / h1 = how deep it is)
  const wallTex = (S, x0, x1, y0, d, h0, h1, k, g) => { if (Math.min(h0, h1) < 8) return; const t = S.ledge.trim, Y = (u, m) => y0(u) + d * ((h0 + (h1 - h0) * u) * m + 4), ln = (u, m, v, n, w = 2.6) => bar(x0 + u * W, Y(u, m), x0 + v * W, Y(v, n), w, t, "B2", 15, g), sq = (u, m, r) => rect(x0 + u * W - r, Y(u, m) - r, x0 + u * W + r, Y(u, m) + r, t, "B2", 16, g);
    if (S.wall === "plank") { ln(0, 0.12, 0, 0.98, 2.4); if (k % 2) sq(0.5, 0.75, 1.8); else sq(0.5, 0.3, 1.8); }
    else if (S.wall === "brick") { ln(0, 0.5, 1, 0.5, 2.2); ln(k % 2 ? 0.25 : 0.75, 0.12, k % 2 ? 0.25 : 0.75, 0.5, 2.2); ln(k % 2 ? 0.75 : 0.25, 0.5, k % 2 ? 0.75 : 0.25, 0.98, 2.2); }
    else if (S.wall === "chip") { const q = mod(k, 8); if (q < 3) ln(0, 0.35, 1, 0.35); else if (q === 3) ln(0, 0.35, 1, 0.8); else if (q < 7) ln(0, 0.8, 1, 0.8); else ln(0, 0.8, 1, 0.35); if (q === 1) { ln(0.5, 0.75, 1, 0.75); sq(0.5, 0.75, 4); } if (q === 5) { ln(0, 0.35, 0.5, 0.35); sq(0.5, 0.35, 4); } }
    else { ln(0, 0.66, 1, 0.66, 4.5); if (k % 4 === 0) { ln(0, 0.12, 0, 0.98, 2.4); sq(0.5, 0.36, 3); } } };
  const railTex = (S, x0, X, x1, a, b, k, g) => { const m = (a + b) / 2, t = S.ledge.trim, col = mix(S.rail, t, 0.55); if (S.tie === "rope") bar(X - 5, m - 3 + (a - b) * 0.16, X + 4, m + 3 + (b - a) * 0.13, 2.4, col, "B2", 25, g); else if (S.tie === "iron") rect(X - 2, m - 2, X + 2, m + 2, col, "B2", 25, g); else if (S.tie === "chip") { if (k % 2) rect(X - 6, m - 2.4 - Math.abs(b - a) * 0.1, X + 6, m + 2.4 + Math.abs(b - a) * 0.1, col, "B2", 25, g); } else if (S.tie === "neon") bar(x0 - 1, a, x1 + 1, b, 2.6, mix(t, "#ffffff", 0.35), "B2", 25, g); };
  for (let k = Math.floor(-420 / W); k <= Math.floor((end.x + 560) / W); k++) { const x0 = k * W, x1 = x0 + W, X = x0 + W / 2; if (!on(X)) continue; const S = SKINS[skinAt(X)], h0 = wallAt(x0), h1 = wallAt(x1), thick = (h0 + h1) / 2;
    for (const [f, d] of [[E.lo, -1], [E.hi, 1]]) { if (d > 0 && X > hiEnd) continue; const wob = thick > 20 ? 0 : 4, w = x => f(Math.min(x, end.x)) + d * (6 + wob * Math.sin(x / 41)), a = w(x0), b = w(x1);
      D.on(k, RAIL, g => { if (thick > 1) { // upright pieces with sloping ends: one piece fits the next however steep the way is
          const n = Math.max(1, Math.ceil(Math.abs(b - a) / Math.max(9, 0.7 * thick))), strip = (p, q, col, zo) => { for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n, at2 = (t, m) => a + (b - a) * t + d * m(h0 + (h1 - h0) * t), xa = x0 + W * u - 0.3, xb = x0 + W * v + 0.3, l0 = at2(u, p), l1 = at2(v, p), t0 = at2(u, q), t1 = at2(v, q), up = d > 0, A0 = up ? l0 : t0, A1 = up ? l1 : t1, B0 = up ? t0 : l0, B1 = up ? t1 : l1, m0 = Math.max(A0, A1), m1 = Math.min(B0, B1);
            if (m1 > m0) rect(xa, m0 - 0.2, xb, m1 + 0.2, col, "B2", zo, g); if (Math.abs(B1 - B0) > 0.5) tri(xa, xb, m1, Math.abs(B1 - B0), col, "B2", zo, g, B1 > B0 ? 1 : 0); if (Math.abs(A1 - A0) > 0.5) tri(xa, xb, m0, -Math.abs(A1 - A0), col, "B2", zo, g, A1 < A0 ? 1 : 0); } };
          strip(() => 0, h => h + 8, S.ink, 12); strip(() => 0, h => h + 5, S.ledge.body, 14); wallTex(S, x0, x1, u => a + (b - a) * u, d, h0, h1, k, g); }
        bar(x0 - 2, a, x1 + 2, b, 13, S.ink, "B2", thick > 3 ? 21 : 23, g); bar(x0 - 2, a, x1 + 2, b, 8.5, S.rail, "B2", 24, g); if (thick <= 20) railTex(S, x0, X, x1, a, b, k, g);
        // where he slides or has to land the wall itself is the floor: its edge is lit like every edge he may stand on, a lid's a little less
        for (const p of DECKS) if (p.dir === -d && x1 > p.x0 && x0 < p.x1) { const u = Math.max(x0 - 0.4, p.x0), v = Math.min(x1 + 0.4, p.x1), y = q => p.y - p.dir * q; rect(u, Math.min(y(0), y(10.5)), v, Math.max(y(0), y(10.5)), S.ledge.body, "B2", 25, g); rect(u, Math.min(y(0), y(5)), v, Math.max(y(0), y(5)), p.lid ? S.ledge.trim : S.ledge.top, "B2", 26, g); }
        // each thorn stands on its bit of the band: its foot along it, its point square to it (upright ones hung in the air where the way is steep)
        const v = thick > 20 ? 0.72 : 1, lean = thick > 20 ? 0 : 0.2 * Math.sin(k * 1.7) - 0.1;
        // (none where a ledge lies over them: their points came up through the floor he slides on)
        if (P.pads.some(p => p.dir === -d && X > p.x0 - 12 && X < p.x1 + 12 && d * (p.y - (a + b) / 2) > -52 && d * (p.y - (a + b) / 2) < 6)) return;
        for (const u of thick > 20 ? [-7.5, 7.5] : [0]) for (const [w2, h2, col, zo] of [[11, 24, S.ink, 16], [8.5, 20.5, RIM, 17], [5.4, 15, RED, 18]]) poly(thorn([x0, a], [x1, b], -d, { at: 0.5 + u / W, half: w2 * v, h: h2 * v, lift: 5, lean }), col, "B2", zo, g); }); } }

  // ---- THE LEDGES: dark, one lit edge to stand on. Ahead of him they swing up into place while they come into the view and stand still a second before
  // he needs them (tools/awkward.js "lost"), behind him some let go; a landing dips them and
  // lights their edge
  const press = P.events.filter(e => e.type === "press").map(e => at[e.tick]).filter(q => q && q.grounded);
  P.pads.forEach((p, i) => { if (p.slide || p.land || !on((p.x0 + p.x1) / 2)) return; const d = p.dir, last = p === deck, flat = p.up = D.of(p.x0) || D.of(p.x1) || p.x0 < 470 || last ? null : c.group(), n = Math.max(1, Math.round((p.x1 - p.x0) / W)), w = (p.x1 - p.x0) / n, dip = c.group(), lt = c.hideAtStart(c.group()), T = (y0, y1) => [Math.min(p.y - d * y0, p.y - d * y1), Math.max(p.y - d * y0, p.y - d * y1)];
    const bx = (a, y0, b, y1, col, zo, g, o) => { const q = T(y0, y1); rect(a, q[0], b, q[1], col, "B2", zo, g, o); };
    for (let j = 0; j < n; j++) { const a = p.x0 + j * w - 0.4, b = p.x0 + (j + 1) * w + 0.4, X = (a + b) / 2, S = SKINS[skinAt(X)].ledge, ink = SKINS[skinAt(X)].ink, e0 = j ? 0 : 2.5, e1 = j === n - 1 ? 2.5 : 0, k = D.slice(X), trn = D.of(X), own = trn ? (X - 1.6 * R > Math.max(30, trn.a) && X < xEnd ? c.group() : null) : flat; if (own && trn) (p.own = p.own || new Map()).set(k, own);
      D.on(k, STEP, g0 => { const g = own ? [g0, dip, own] : [g0, dip], t = last ? 34 : 21;
        bx(a - e0, -2.5, b + e1, t + 2.5, ink, 60, g); bx(a, 0, b, t, S.body, 61, g); bx(a, 0, b, 4.5, S.top, 64, g);
        if (S.style === "iron") { bx(a, t - 6, b, t - 3, S.trim, 62, g); disk(X, p.y - d * 10, 5, 5, S.trim, "B2", 62, g); } else if (S.style === "plank") { bx(a + (j ? 0 : 1), 5, a + 2.5, t, ink, 62, g); bx(a + 5, 10, b - 6, 12, S.trim, 62, g); } else if (S.style === "bark") { const u = rnd(k, i) * 10; bx(a + 2 + u, 8, a + 16 + u, 10.5, S.trim, 62, g); bx(a + 10 - u / 2, 14, a + 24 - u / 2, 16, S.trim, 62, g); }
        else if (S.style === "stone") { bx(a, 11, b, 12.5, S.trim, 62, g); bx(j % 2 ? a : X - 1, 5, j % 2 ? a + 2 : X + 1, 12, S.trim, 62, g); bx(j % 2 ? X - 1 : a, 12, j % 2 ? X + 1 : a + 2, t, S.trim, 62, g); } 
        else if (S.style === "girder") { const q = (u, v, m, r) => bar(u, p.y - d * v, m, p.y - d * r, 2.6, S.trim, "B2", 62, g); q(a, 6, b, t - 3); q(a, t - 3, b, 6); bx(a, t - 4, b, t, S.trim, 63, g); }
        else if (S.style === "brick") { bx(a, 12, b, 13.6, S.trim, 62, g); bx(j % 2 ? a + 8 : a + 22, 5, j % 2 ? a + 9.6 : a + 23.6, 12, S.trim, 62, g); bx(j % 2 ? a + 22 : a + 8, 13, j % 2 ? a + 23.6 : a + 9.6, t, S.trim, 62, g); }
        else if (S.style === "chip") { bx(a, 11, b, 13, S.trim, 62, g); bx(X - 4, 8.5, X + 4, 15.5, S.trim, 62, g); bx(X - 1.8, 10, X + 1.8, 14, S.body, 63, g); if (!last) bx(X - 3.5, t + 1, X + 3.5, t + 8, S.trim, 58, g); }
        else if (S.style === "robot") { bx(a, t - 7, b, t, "#e0903c", 62, g); for (const u of [3, 18]) bar(a + u, p.y - d * (t - 7.4), a + u + 7, p.y - d * (t - 0.4), 5, ink, "B2", 63, g); if (j) bx(a - 1, 4, a + 1, t - 7, ink, 63, g); bx(X - 2, 8, X + 2, 12, S.trim, 62, g); }
        else if (S.style === "glass") { bx(a, 6, b, 8, S.trim, 62, g); bar(a + 6, p.y - d * 18, a + 14, p.y - d * 9, 2.2, S.trim, "B2", 62, g); bar(a + 11, p.y - d * 18, a + 19, p.y - d * 9, 2.2, S.trim, "B2", 62, g); }
        else { bx(a, t - 6, b, t - 3.5, S.trim, 62, g); if (j % 2 === 0) { const y = p.y - d * 11; bar(X - 6, y - 4, X, y + 4, 3.5, S.trim, "B2", 62, g); bar(X + 1, y - 4, X + 7, y + 4, 3.5, S.trim, "B2", 62, g); } }
        bx(a - (j ? 0 : 1), -1, b + (j === n - 1 ? 1 : 0), 6.5, "#ffffff", 66, [].concat(g, lt));
        if (n < 3 ? j === 0 : j % 4 === 1) { const m = n < 3 ? (p.x0 + p.x1) / 2 : X; bx(m - 7, t, m + 7, t + 13, ink, 57, g); bx(m - 4.5, t, m + 4.5, t + 10.5, S.trim, 58, g); bx(m - 11, t + 10, m + 11, t + 16, ink, 57, g); } });
      if (own && trn) { const x = X - 1.55 * R, len = 0.3 * R, dy = d * 26; al(-16, own, 0, 0); mv(-14, own, 0, -dy, 0, 0); mv(x, own, 0, dy, +(c.tAt(x + len) - c.tAt(x)).toFixed(3), 3, 2); al(x, own, 1, 0.12); if (!last && i % 3 === 1 && X + 1.3 * R < xEnd) { mv(X + 0.62 * R, own, 0, -d * 60, 0.4, 2, 2); al(X + 0.62 * R, own, 0, 0.3); } } }
    // where nothing turns the whole ledge comes up as one, and some let go when he has left them
    if (flat) { const x = Math.max(8, p.x0 - 500 - (i % 3) * 24), dy = d * (46 + 22 * (i % 2)); al(-16, flat, 0, 0); mv(-14, flat, 0, -dy, 0, 0); mv(x, flat, 0, dy, 0.55, 10, 2); al(x, flat, 1, 0.16); if (i % 3 === 1 && p.x1 + 240 < xEnd) mv(p.x1 + 190, flat, 0, -d * 200, 0.6, 2, 2); }
    // landing on it
    const land = at.findIndex((q, t) => t && q.grounded && !at[t - 1].grounded && q.x > p.x0 - 30 && q.x < p.x1 + 15 && Math.abs(q.y - d * 15 - p.y) < 6);
    if (land > 0 && !last) trg.push(...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, group: dip, dy: -d * 7, out: 0.07, back: 0.26 }), ...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, flash: { group: lt, from: 0, secs: 0.3 } })); });
  // where he jumps: a small arrow in the ledge under him, lit as he comes near
  for (const q of press) { if (!on(q.x)) continue; const d = q.grav || 1, S = SKINS[skinAt(q.x)].ledge, l = c.hideAtStart(c.group()), y = q.y - d * (15 + 11.5); D.on(D.slice(q.x), STEP, g => { for (const [col, zo, G] of [[S.top, 68, [g]], ["#ffffff", 69, [g, l]]]) { const w = zo === 69 ? 5 : 3, up = P.pads.find(p => p.up && q.x > p.x0 - 20 && q.x < p.x1 + 20 && Math.abs(p.y - (q.y - d * 15)) < 8); if (up) G.push(up.up); const by = P.pads.find(p => p.own && p.own.has(D.slice(q.x)) && q.x > p.x0 - 20 && q.x < p.x1 + 20 && Math.abs(p.y - (q.y - d * 15)) < 8); if (by) G.push(by.own.get(D.slice(q.x))); bar(q.x - 7, y - d * 4, q.x, y + d * 3.5, w, col, "B2", zo, G); bar(q.x, y + d * 3.5, q.x + 7, y - d * 4, w, col, "B2", zo, G); } }); al(q.x - 105, l, 1, 0.12); al(q.x + 4, l, 0, 0.2); }

  // ---- SPIKES come up ahead of him; guards (saws) sit where a held button would slip past; pads, orbs
  const whole = (X, d, fn) => { if (on(X)) D.on(D.slice(X), d, fn); }, SI = X => SKINS[skinAt(X)].ink;
  for (const s of P.spikes) whole(s.x, RAIL, g0 => { const d = s.dir, h = s.small ? 15 : 31, w = 32, up = s.x > 470 ? c.group() : null, g = up ? [g0, up] : g0, ink = SI(s.x); tri(s.x - w / 2 - 3, s.x + w / 2 + 3, s.y - d, d * (h + 6), ink, "B2", 50, g); tri(s.x - w / 2, s.x + w / 2, s.y, d * (h + 1), RIM, "B2", 51, g); tri(s.x - w / 2 + 4, s.x + w / 2 - 4, s.y, d * (h - 6), RED, "B2", 52, g); tri(s.x - 5, s.x + 5, s.y + d * 3, d * (h * 0.42), HOT, "B2", 53, g);
    if (up) { const x = Math.max(6, s.x - 1.45 * R); al(-16, up, 0, 0); mv(-14, up, 0, -d * 30, 0, 0); al(x, up, 1, 0.03); mv(x, up, 0, d * 30, 0.22, 10, 2); } });
  // (each on a rod from the wall that is not on his side of it: no saw floats loose in the air)
  for (const q of L.guards) whole(q.x, RAIL, g0 => { const up = q.y > yAt(q.x), far = up ? E.hi(q.x) + 6 : E.lo(q.x) - 6; for (const [w, col, zo] of [[4.5, SI(q.x), 40], [2.5, SKINS[skinAt(q.x)].ledge.trim, 41]]) rect(q.x - w, Math.min(q.y, far), q.x + w, Math.max(q.y, far), col, "B3", zo, g0); const S = q.r + 7, sp = c.group(), hub = c.group(), g = [g0, sp]; Q.put(211, q.x, q.y, { groups: [g0, hub], props: { 135: "1" } }); for (const [w, col, zo] of [[S * 1.5 + 5, SI(q.x), 690], [S * 1.5, RIM, 691], [S * 1.5 - 7, RED, 692]]) for (let i = 0; i < 4; i++) Q.put(211, q.x, q.y, { ch: Q.C(col), z: "B1", zo, s: w / 30, rot: i * 22.5, groups: g }); disk(q.x, q.y, q.r, q.r, "#8d1020", "B1", 693, g0); disk(q.x, q.y, q.r * 0.4, q.r * 0.4, RIM, "B1", 694, g0); const x = Math.max(8, q.x - 1.4 * R), e = Math.min(xEnd, q.x + 1.4 * R); if (e > x) trg.push(K.rotate(x, sp, -540, +(c.tAt(e) - c.tAt(x)).toFixed(2), { centre: hub, ease: 0 })); });
  for (const k of P.kicks) whole(k.x, STEP, g => { const d = k.dir || 1, r = (w, a, b, col, zo) => rect(k.x - w, Math.min(k.y + d * a, k.y + d * b), k.x + w, Math.max(k.y + d * a, k.y + d * b), col, "B1", zo, g); r(24, 0, 10, SI(k.x), 710); r(20, 0, 6.5, "#c98a12", 711); r(16, 0, 10, "#ffd21f", 712); r(8, 0, 14, "#fff3b0", 713); const l = c.hideAtStart(c.group()); for (const s of [-1, 0, 1]) bar(k.x + s * 11, k.y + d * 18, k.x + s * 16, k.y + d * (s ? 40 : 52), 4, "#ffe87a", "B1", 714, [g, l]); al(k.x - 14, l, 1, 0.03); al(k.x + 10, l, 0, 0.3); });
  // POSTS hang from the walls of the open parts, and an island splits the way: everything on them that kills is a red thorn, like on the rails
  for (const q of L.thorns) whole(q.x, RAIL, g => { const S = SKINS[skinAt(q.x)], d = q.dir, far = q.wall + d * 10, y0 = q.y, T = (pts, zo) => { for (const [k, col, z] of [[1.28, S.ink, zo], [1.08, RIM, zo + 1], [0.74, RED, zo + 2]]) { const m = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]; poly(pts.map(v => [m[0] + (v[0] - m[0]) * k, m[1] + (v[1] - m[1]) * k]), col, "B2", z, g); } };
    rect(q.x - 8.5, Math.min(y0, far), q.x + 8.5, Math.max(y0, far), S.ink, "B2", 34, g); rect(q.x - 6, Math.min(y0, far), q.x + 6, Math.max(y0, far), S.ledge.body, "B2", 35, g); rect(q.x - 6, Math.min(y0, far), q.x - 3, Math.max(y0, far), S.ledge.trim, "B2", 36, g);
    for (let v = 21, i = 0; v < Math.abs(q.wall - y0) - 6; v += 19, i++) { const y = y0 + d * v; for (const s of [-1, 1]) T([[q.x + s * 6, y - 6.5], [q.x + s * 6, y + 6.5], [q.x + s * 17, y]], 30); }
    for (let i = 0; i < 5; i++) { const t = (i - 2) * 48 / 57.3, e = Math.sin(t), f = -d * Math.cos(t), nx = f * 6, ny = -e * 6; T([[q.x + e * 5 + nx, y0 + f * 5 + ny], [q.x + e * 5 - nx, y0 + f * 5 - ny], [q.x + e * 21, y0 + f * 21]], 30); }
    rect(q.x - 9, y0 - 7, q.x + 9, y0 + 7, S.ink, "B2", 37, g); rect(q.x - 6, y0 - 4.5, q.x + 6, y0 + 4.5, S.ledge.trim, "B2", 38, g); });
  for (const q of E.isles) { const S = SKINS[skinAt((q.x0 + q.x1) / 2)], n = Math.round((q.x1 - q.x0) / 28), w = (q.x1 - q.x0) / n; for (let i = 0; i < n; i++) { const x0 = q.x0 + i * w, x1 = x0 + w; if (!on(x0)) continue; D.on(D.slice(x0 + w / 2), RAIL, g => { const t0 = q.top(x0) - 5, t1 = q.top(x1) - 5, b0 = q.bot(x0) + 5, b1 = q.bot(x1) + 5, m0 = (t0 + b0) / 2, m1 = (t1 + b1) / 2;
      poly([[x0 - 0.3, b0], [x1 + 0.3, b1], [x1 + 0.3, t1], [x0 - 0.3, t0]], S.ledge.body, "B2", 20, g); for (const [u, v] of [[t0, t1], [b0, b1]]) { bar(x0 - 2, u, x1 + 2, v, 13, S.ink, "B2", 21, g); bar(x0 - 2, u, x1 + 2, v, 8.5, S.rail, "B2", 24, g); }
      if (Math.min(t0 - b0, t1 - b1) > 26) { bar(x0, m0, x1, m1, 3, S.ledge.trim, "B2", 22, g); if (i % 2 && Math.min(t0 - b0, t1 - b1) > 34) rect((x0 + x1) / 2 - 5, (m0 + m1) / 2 - 5, (x0 + x1) / 2 + 5, (m0 + m1) / 2 + 5, S.ledge.top, "B2", 23, g); }
      for (const [u, v, s] of [[t0, t1, 1], [b0, b1, -1]]) for (const at2 of [0.25, 0.75]) for (const [w2, h2, col, zo] of [[11, 24, S.ink, 16], [8.5, 20.5, RIM, 17], [5.4, 15, RED, 18]]) poly(thorn([x0, u], [x1, v], s, { at: at2, half: w2 * 0.76, h: h2 * 0.8, lift: 4 }), col, "B2", zo, g);
      for (const [e, X, s] of [[i === 0, x0, -1], [i === n - 1, x1, 1]]) if (e) { const y = s < 0 ? m0 : m1, h = (s < 0 ? t0 - b0 : t1 - b1) / 2 + 6; rect(X - 6, y - h, X + 6, y + h, S.ink, "B2", 21, g); rect(X - 3.5, y - h + 2.5, X + 3.5, y + h - 2.5, S.rail, "B2", 24, g); for (const [w2, h2, col, zo] of [[14, 27, S.ink, 16], [11, 23, RIM, 17], [7, 17, RED, 18]]) poly([[X, y - w2 * 0.8], [X, y + w2 * 0.8], [X + s * h2, y]], col, "B2", zo, g); } }); } }
  // both ways are open: three arrows into each
  for (const f of P.forks) { const main = P.path.slice(f.start, f.tick), alt = new Map(f.path.map(p => [Math.round(p.x / 4), p.y])), apart = main.find(p => Math.abs((alt.get(Math.round(p.x / 4)) ?? p.y) - p.y) > 26); if (apart) for (const way of [main, f.path]) for (const u of [0, 42, 84]) { const i = way.findIndex(p => p.x > apart.x + u); if (i < 4 || !on(f.x0)) continue; const p = way[i], q = way[i - 4], n = Math.hypot(p.x - q.x, p.y - q.y) || 1, e = (p.x - q.x) / n, h = (p.y - q.y) / n, S = SKINS[skinAt(p.x)]; whole(p.x, STEP, g => { for (const s of [-1, 1]) bar(p.x - 6 * e - s * 7 * h, p.y - 6 * h + s * 7 * e, p.x + 5 * e, p.y + 5 * h, 4, S.ledge.top, "B2", 28, g, { opacity: 0.8 }); }); } }
  const OC = { yellow: "#ffd21f", pink: "#ff7ae0", blue: "#35b6ff", dash: "#4dea6d", red: "#ff5a3c", green: "#4dea6d" };
  for (const o of P.orbs) { const col = OC[o.kind] || "#ffffff", t = c.xAt(P.beatT(o.b)); whole(o.x, RAIL, g => { const ink = SI(o.x); disk(o.x, o.y, 47, 47, ink, "B1", 720, g); disk(o.x, o.y, 41, 41, "#fff6e0", "B1", 721, g); disk(o.x, o.y, 34, 34, ink, "B1", 722, g); disk(o.x, o.y, 28, 28, col, "B1", 723, g); disk(o.x - 5, o.y + 5, 9, 9, "#ffffff", "B1", 724, g); if (o.kind === "dash") bar(o.x - 9, o.y - 2, o.x + 9, o.y - 2, 5, ink, "B1", 725, g);
      // it draws together as he comes: a ring closes on it, and one opens as he takes it
      const r = c.hideAtStart(c.group()); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, b = (i + 1.1) / 12 * 2 * Math.PI; bar(o.x + 25 * Math.cos(a), o.y + 25 * Math.sin(a), o.x + 25 * Math.cos(b), o.y + 25 * Math.sin(b), 4, mix(col, "#ffffff", 0.5), "B1", 730, [r]); } al(t, r, 1, 0.02); trg.push(FX.T.scale(t, r, 2.1, 2.1, 0.3, { ease: 3 })); al(t + 25, r, 0, 0.2); });
    // a dash shows where it leads: arrows along its line
    if (o.kind === "dash") { const x1 = c.xAt(P.beatT(o.b) + (o.hold || 1) * PERIOD); for (let x = o.x + 60; x < x1 - 10; x += 60) whole(x, RAIL, g => { bar(x - 6, o.y + 8, x + 3, o.y, 4.5, col, "B1", 700, g); bar(x + 3, o.y, x - 6, o.y - 8, 4.5, col, "B1", 700, g); }); } }

  // ---- THE GATES: flat, whole, as high as the way is there
  // two of them turn him round as well: a mirror portal, hidden in the gate and as high as it, so he runs back the other way until the next one. Both stand before a long flat step
  // with nothing to do on it, and arrows along it say which way it goes on (Evgeni 2026-12-23: "I cannot sight read it")
  const FACE = [184, 264];
  for (const a of P.gates) if (FACE.includes(a.b) && on(a.x)) for (const k of [-1, 0, 1]) out.push({ id: a.b === FACE[0] ? 45 : 46, x: a.x, y: Math.round(a.y + k * 80), props: { 135: "1" } });
  for (const a of P.gates) { if (a.kind === "big") continue; const both = a.kind === "spider" && P.gates.find(q => q.kind === "big" && Math.abs(q.b - a.b) < 1); const lo = E.lo(a.x), hi = E.hi(a.x), fl = a.speed ? false : flying(a.kind) || flying(a.mode), y0 = fl ? Math.max(lo + 4, a.y - (a.tall || 5) * 42) : Math.max(lo + 6, a.y - 16), y1 = fl ? Math.min(hi - 4, a.y + (a.tall || 5) * 42) : Math.min(hi - 6, a.y + 96);
    whole(a.x, RAIL, g => { const G = flatGate(Q, { c, x: a.x, y0, y1, kind: a.kind, g: [g], also: FACE.includes(a.b) ? "back" : null }); if (a.x < xEnd - 60) trg.push(...G.pass(xB(a.b))); }); void both; }

  // after a turn: arrows along the long step under him, up to where he jumps
  for (const b of FACE) { const x0 = xB(b), nx = press.find(q => q.x > x0 + 60), S = SKINS[skinAt(x0 + 90)].ledge; if (nx && on(x0)) for (let x = x0 + 90, i = 0; x < nx.x - 45; x += 45, i++) { const p = P.pads.find(q => q.dir > 0 && x > q.x0 + 8 && x < q.x1 - 8 && Math.abs(q.y + 15 - nx.y) < 8); if (!p) continue; const l = c.hideAtStart(c.group()), y = p.y - 12.5;
    whole(x, STEP, g => { for (const [col, zo, w, G] of [[S.top, 68, 4, [g]], ["#ffffff", 69, 6, [g, l]]]) for (const k of [-1, 1]) bar(x - 4, y + k * 6, x + 4, y, w, col, "B2", zo, p.up ? G.concat(p.up) : G); }); al(x0 + 20 + i * 28, l, 1, 0.06); al(x0 + 80 + i * 28, l, 0, 0.3); } }

  // ---- THE END: the last floor is an open deck under the moon
  { const S = SKINS[SKINS.length - 1]; for (let k = D.slice(deck.x0 + 40); k * W < deck.x1; k += 2) { const X = (k + 0.5) * W; if (X > deck.x1 || !on(X)) continue; D.on(k, STEP + 2, g => { rect(X - 3, TOP - 1, X + 3, TOP + 24, S.ink, "B3", 70, g); disk(X, TOP + 27, 9, 9, S.ledge.top, "B3", 72, g); bar(X - W, TOP + 21, X + W, TOP + 21, 4, S.ledge.trim, "B3", 71, g); }); } }


  // ---- THE WORLD BEHIND. The sky stays put and changes colour; clouds, islands, stars and worlds slide the other way as he goes round
  const cam0 = camC(c.xAt(0.75)), sky = { g: c.group(), my: 1 }, LAY = [], HX = 455, HY = 262, ST = 20, own = [], SIDE = 5;   // SIDE: more sky left and right, seen only while a mirror portal squeezes the picture
  const skyAt = (q, v) => { const u = v * 5, i = Math.min(4, Math.floor(u)); return mix(q.c[i], q.c[i + 1], u - i); };
  for (let i = 0; i < ST; i++) { const ch = c.channel(hex(skyAt(SKY[0], (i + 0.5) / ST)), { own: true }), y0 = cam0 - HY + i * 2 * HY / ST; own.push(ch); for (let j = -SIDE; j < 7 + SIDE; j++) Q.put(211, -HX + (j + 0.5) * 130, y0 + HY / ST, { ch, z: "B5", zo: 1, sx: 131 / 30, sy: (2 * HY / ST + 1) / 30, groups: [sky.g] }); }
  SKY.forEach((q, i) => { if (i) own.forEach((ch, j) => trg.push(K.colour(xB(q.b) + 0.1 * j, ch, hex(skyAt(q, (j + 0.5) / ST)), q.secs))); });
  // GD's own background lies behind that sky and shows at both sides while a mirror portal turns the picture round: it takes the sky's middle colour
  SKY.forEach((q, i) => { if (i) trg.push(K.colour(xB(q.b), 1000, hex(mix(skyAt(q, 0.5), "#3a1c50", 0.2)), q.secs)); });
  // A DEPTH behind him (tools/turnplaces.js has the words): it goes with him at mx of his speed between beat b0 and b1, stands still in the view where a
  // building turns before or after that, and fades in and out there. mx over 1 = it slides the other way, as the far side does while he goes round
  const turning = b => TURNS.some(w => xB(b) >= w.a && xB(b) < w.b), layer = (mx, my, b0, b1, late) => { const g = c.group(), x0 = b0 <= 0 ? 0 : xB(b0), x1 = b1 >= ENDB ? xEnd : xB(b1), sIn = b0 > 0 && mx < 1 && turning(b0 - 1), sOut = b1 < ENDB && mx < 1 && turning(b1 + 1), xs = b0 <= 0 ? 0 : xB(b0 - (sIn ? 10 : 3)), xe = b1 >= ENDB ? xEnd : xB(b1 + (sOut ? 8 : 4));
    const sX = px => px <= xs ? 0 : sIn && px <= x0 ? px - xs : (() => { const a = sIn ? x0 : xs, base = sIn ? x0 - xs : 0, e = sOut ? x1 : xe, q = Math.min(px, e); return base + mx * (q - a) + (px > e ? px - e : 0); })();
    const Y0 = camC(xs), U = b => xB(b) - sX(xB(b)), yOf = px => my * (camC(px) - Y0), L = { g, mx, my, xs, xe, sX, U };
    L.at = (b, sx, sy) => { const px = Math.min(xEnd, xB(b)); return [px + sx - sX(px), camC(px) + sy - yOf(px)]; };
    const u0 = xs, u1 = xe - sX(xe), pxOf = u => { let a = xs, b = xe; if (u <= u0) return sIn ? x0 : xs; if (u >= u1) return sOut ? x1 : xe; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (m - sX(m) < u) a = m; else b = m; } return b; };
    L.Y = (u, sy) => { const px = pxOf(u); return camC(px) + sy - yOf(px); }; L.span = [u0 - 470, u1 + 470];
    const lock = (a, e, m) => { if (e - a > 4 && m) trg.push(K.lockX(a, g, +(c.tAt(e) - c.tAt(a)).toFixed(3), m)); }; if (mx > 1 || !sIn) lock(Math.max(xs, -6), sOut ? x1 : xe, mx); else { lock(xs, x0, 1); lock(x0, sOut ? x1 : xe, mx); } if (sOut) lock(x1, xe, 1);
    if (b0 > 0) { al(-16, g, 0, 0); al(late && sIn ? xB(b0 - 2.5) : xs + 2, g, 1, late || !sIn ? 1.1 : 1.6); } if (b1 < ENDB) al(sOut ? x1 + 60 : x1 - 40, g, 0, 1.1); LAY.push(L); return L; };
  // a PLACE grows up out of the depth as its time begins, and the one before it sinks away
  const age = (mx, my, b0, b1, dy = 190) => { const L = layer(mx, my, b0, b1, true), g = L.g; if (b0 > 0) { mv(-14, g, 0, -dy, 0, 0); mv(xB(b0 - 1.25), g, 0, dy, 1.1, 10, 2); } if (b1 < ENDB) mv(xB(b1 - 1), g, 0, -dy, 1, 2, 2); return L; };
  const place = (Ly, b, sx, sy) => Ly === sky ? [sx, cam0 + sy] : Ly.at(b, sx, sy);
  const show = (b0, b1, fn, secs = 1.2) => { const g = c.group(); fn(g); if (b0 > 0) { al(-16, g, 0, 0); al(xB(b0), g, 1, secs); } if (b1 < ENDB) al(xB(b1), g, 0, secs); return g; };
  const vis = (b0, b1) => !(b1 < oa || b0 > ob);
  // the sun: high in the morning, down behind the sea of clouds in the evening
  if (vis(0, 200)) show(0, 198, g => { const [x, y] = place(sky, 0, -262, 92), s = c.group(), G = [sky.g, g, s]; disk(x, y, 190, 190, "#fff3c0", "B5", 3, G, 0, { opacity: 0.3 }); disk(x, y, 128, 128, "#ffe58a", "B5", 4, G); disk(x, y, 104, 104, "#fff6cf", "B5", 5, G); for (const [b, dy, n] of [[96, -70, 32], [128, -150, 56]]) mv(xB(b), s, 0, dy, +(n * PERIOD).toFixed(2), 0); });
  // the places between the buildings
  const kit = { ...Q, Q, c, trg, out, K, P, E, xB, camC, vis, layer: age, PERIOD, xEndOf: b => xB(b) };
  kit.group = Ly => { const g = c.group(); return g; };
  // spins (degrees a second), sways and bobs of things on a layer, each about a hub that rides with it
  kit.spin = (Ly, x, y, dps, b0, b1) => { const g = c.group(), hub = c.group(), a = Math.max(6, xB(b0)), e = Math.min(xEnd - 4, xB(b1)), t = c.tAt(e) - c.tAt(a); Q.put(211, x, y, { groups: [Ly.g, hub], props: { 135: "1" } }); trg.push(K.rotate(a, g, Math.round(dps * t), +t.toFixed(2), { centre: hub, ease: 0 })); return [[Ly.g, g], hub]; };
  kit.sway = (Ly, x, y, deg, secs, b0, b1) => { const g = c.group(), hub = c.group(); Q.put(211, x, y, { groups: [Ly.g, hub], props: { 135: "1" } }); let t = c.tAt(Math.max(8, xB(b0))), d = 1, n = 0; const e = c.tAt(Math.min(xEnd - 4, xB(b1))); for (; t + secs < e; t += secs, d = -d, n++) trg.push(K.rotate(c.xAt(t), g, d * deg * (n ? 2 : 1), +(secs - 0.03).toFixed(2), { centre: hub, ease: 1 })); return [Ly.g, g]; };
  kit.bob = (Ly, dy, secs, b0, b1) => { const g = c.group(); let t = c.tAt(Math.max(8, xB(b0))), d = 1; const e = c.tAt(Math.min(xEnd - 4, xB(b1))); for (; t + secs < e; t += secs, d = -d) mv(c.xAt(t), g, 0, d * dy, +(secs - 0.03).toFixed(2), 1); return [Ly.g, g]; };
  PLACES.paint(kit);
  // clouds: long flat banks with a lit top, two depths
  const bank = (Ly, b, sx, sy, s, a, l, z) => { const [x, y] = Ly.at(b, sx, sy), G = Ly.g; for (const [dx, dy, w, h] of [[0, 0, 200, 26], [-46, 17, 96, 34], [22, 26, 116, 50], [72, 11, 84, 28]]) { disk(x + dx * s, y + dy * s, w * s, h * s, a, "B5", z, G); disk(x + dx * s - 3, y + dy * s + 5 * s, w * s * 0.92, h * s * 0.78, l, "B5", z + 1, G); } };
  const CL = [[0, 32, "#f6d9c4", "#dde7ee"], [32, 64, "#cfe9f4", "#dde7ee"], [64, 96, "#c4e6f2", "#dde7ee"], [96, 128, "#f2cdb0", "#f3dcbe"], [128, 160, "#e8926e", "#ffd49a"], [160, 200, "#a8507a", "#f08a72"], [200, 232, "#4f3f80", "#8a64a4"]];
  CL.forEach(([b0, b1, a, l], i) => { if (!vis(b0, b1)) return; const m = (b0 + b1) / 2, r = rng(40 + i), t = turning(m), F = layer(t ? 1.06 : 0.9, 0.86, b0, b1); for (let j = 0; j < 8; j++) bank(F, m, -480 + j * 140 + r() * 60, (j % 2 ? 1 : -1) * (40 + r() * 120), 0.5 + r() * 0.3, mix(a, l, 0.35), l, 7);
    if (t) { const N = layer(1.12, 0.78, b0, b1); for (let j = 0; j < 6; j++) bank(N, m, -640 + j * 260 + r() * 80, (j % 2 ? -1 : 1) * (60 + r() * 100), 0.9 + r() * 0.35, a, l, 24); } });
  // stars come out at dusk, in three sets that glimmer in turn
  if (vis(190, 400)) { const r = rng(77); [0, 1, 2].forEach(n => { const g = show(196 + n * 10, 999, g => { for (let i = 0; i < 26; i++) { const [x, y] = place(sky, 200, (r() - 0.5) * 860, (r() - 0.45) * 460), s = 3 + r() * 4; Q.put(1764, x, y, { ch: Q.C(r() < 0.3 ? "#ffd9a0" : "#eef2ff"), z: "B5", zo: 6, s: s / 8, groups: [sky.g, g] }); } }, 3); for (let b = 236 + n * 4; b < 392; b += 12) { al(xB(b), g, 0.25, 1.2); al(xB(b + 5), g, 1, 1.4); } }); }
  // out there: a moon, a ringed world and its little ones, long bright clouds of dust, the moon he climbs to
  const dust = (b0, b1, cols, seed) => { if (vis(b0, b1)) { const F = layer(0.93, 0.93, b0, b1); show(b0, b1, g => { const r = rng(seed); for (let i = 0; i < 16; i++) { const u = i / 15, [x, y] = place(F, (b0 + b1) / 2, -480 + u * 960, Math.sin(u * 5 + seed) * 90 + (r() - 0.5) * 60), w = 200 + r() * 150; const a = (-25 + r() * 50) / 57.3; Q.poly(Array.from({ length: 18 }, (_, k) => { const p = w / 2 * Math.cos(k * Math.PI / 9), q = w * 0.225 * Math.sin(k * Math.PI / 9); return [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)]; }), cols[i % cols.length], "B5", 3, [F.g, g], { opacity: 0.2 }); } }, 3); } };
  dust(304, 336, ["#2f9f98", "#2f6f98", "#56c0a8"], 3); dust(336, 368, ["#b050b0", "#6048b0", "#e070a0"], 5); dust(366, 400, ["#6a5ac0", "#a070c0", "#4a5ab0"], 9);
  const world = (b0, b1, m, sx, sy, r, a, l, dk, ring) => { if (vis(b0, b1)) { const F = layer(0.94, 0.9, b0, b1); show(b0, b1, g => { const [x, y] = place(F, m, sx, sy), G = [F.g, g], d = 2 * r; const ell = (t, k) => { const p = r * (1.45 + 0.5 * k) * Math.cos(t), q = r * (0.26 + 0.15 * k) * Math.sin(t); return [x + p * 0.951 - q * 0.309, y + p * 0.309 + q * 0.951]; }, N = 26;
      if (ring) for (let i = 0; i < N; i++) { const t0 = i / N * 2 * Math.PI, t1 = (i + 1.12) / N * 2 * Math.PI; poly([ell(t0, 0), ell(t0, 1), ell(t1, 1), ell(t1, 0)], ring, "B5", i < N / 2 ? 8 : 12, G); }
      disk(x, y, d, d, dk, "B5", 9, G); disk(x - r * 0.1, y + r * 0.08, d * 0.88, d * 0.88, a, "B5", 10, G); disk(x - r * 0.24, y + r * 0.22, d * 0.56, d * 0.56, l, "B5", 11, G); }, 2); } };
  world(276, 306, 290, 285, 95, 62, "#e6d9c0", "#fff6e0", "#b9a890"); world(306, 340, 322, -300, 80, 54, "#3fa09a", "#8fe0cc", "#256a70"); world(338, 366, 353, 270, 70, 74, "#d58a5a", "#ffc78a", "#8f4f56", "#f0d0a0"); world(338, 366, 353, -330, -90, 24, "#8f8fd0", "#d0d0ff", "#5a5aa0"); world(370, 392, 381, -290, 110, 40, "#6f8fd8", "#b8d0ff", "#40589a");
  if (vis(384, 401)) { const [x, y] = place(sky, 400, 0, 70), g = c.group(), G = [sky.g, g]; for (const [r, col, zo, o] of [[190, "#ffe9c0", 7, 0.14], [158, "#ffe9c0", 7, 0.16]]) disk(x, y, r * 2, r * 2, col, "B5", zo, G, 0, { opacity: o }); disk(x, y, 262, 262, "#fbeed0", "B4", 8, G);
    // its rim again, turned by part of a piece and in three lengths: GD leaves out the pieces built round one spot in it (x 49, y 491; why is not known), so every bit of the rim has pieces whose middles lie well apart (TOWERS.md)
    { const R = 130.5, n = 48, st = 2 * Math.PI / n; for (let i = 0; i < n; i++) { const a = (i + 0.37) * st, w = 2 * R * Math.tan(st / 2); for (const m of [0.24, -0.1, 0.8]) bar(x + m * R * Math.cos(a), y + m * R * Math.sin(a), x + R * Math.cos(a), y + R * Math.sin(a), w, "#fbeed0", "B4", 8, G); } }
    for (const [u, v, r] of [[-60, 30, 44], [30, 68, 30], [62, -20, 54], [-20, -62, 36], [-84, -34, 22], [8, 14, 20]]) { disk(x + u, y + v, r, r, "#e2cfae", "B4", 9, G); disk(x + u + 2, y + v - 2, r * 0.8, r * 0.8, "#eedfbe", "B4", 9 + 1, G); }
    // his name on it: it comes in with the moon and rides on it
    const sg = c.hideAtStart(c.group()), put = (t, dy, h, col) => { for (const o of GLYPH.text(x, y + dy, t, { h, style: "block", ch: Q.C(col), layer: -1, z: 90, g: sky.g })) { o.props["57"] += "." + g + "." + sg; out.push(o); } }; put("MADE BY", 44, 15, "#6b5a86"); put("EVGIZ0R", 14, 30, "#2a2450"); put("GDWORKBENCH", -20, 14, "#6b5a86"); al(xB(394.8), sg, 1, 0.5);
    al(-16, g, 0, 0); mv(-14, g, 330, -120, 0, 0); al(xB(383), g, 1, 1.5); mv(xB(384), g, -330, 120, +((xEnd - xB(384)) / P.speedNow).toFixed(2), 2, 2); }
  // small things in the air, all behind the tower: gulls, leaves, sparks, the rush of the start, snow of stars. Each goes its way over and over
  const drift = (b0, b1, n, len, dx, dy, draw, seed) => { if (!vis(b0, b1)) return; const r = rng(seed), x1 = xB(b1), T = len; for (let i = 0; i < n; i++) { const g = c.group(), sx = (r() - 0.5) * 800 - dx / 2, sy = (dy ? 0 : (r() - 0.4) * 300) - dy / 2, [x, y] = [sx, cam0 + sy]; draw(x, y, [sky.g, g], i, r); al(-16, g, 0, 0); let t = c.tAt(xB(b0)) + T * i / n; for (;;) { const a = c.xAt(t); if (a >= x1 - 5 || a >= xEnd - 5) break; al(a, g, 1, 0.15); const e = c.xAt(t + T); mv(a, g, dx, dy, +(T - 0.05).toFixed(2), 0); if (e >= xEnd) break; al(c.xAt(t + T - 0.2), g, 0, 0.14); mv(e, g, -dx, -dy, 0, 0); t += T + 0.03; } } };
  const gull = (x, y, g, i) => { const s = 0.8 + (i % 3) * 0.25; for (const q of [-1, 1]) { bar(x, y, x + q * 11 * s, y + 7 * s, 3.2, "#ffffff", "B5", 28, g); bar(x + q * 11 * s, y + 7 * s, x + q * 20 * s, y + 3 * s, 2.6, "#ffffff", "B5", 28, g); } };
  drift(2, 60, 5, 7, 900, 60, gull, 1); drift(64, 126, 6, 6, 900, 90, gull, 2);
  // sparks from the rivets of the iron tower, petals over the roofs, bits that race along the board
  drift(128, 160, 12, 2.2, 120, -420, (x, y, g, i) => Q.put(1764, x, y, { ch: Q.C(i % 2 ? "#fff0c0" : "#ffd36a"), z: "B5", zo: 28, s: (3 + i % 3 * 2) / 8, groups: g }), 3);
  drift(162, 200, 5, 6, -900, 70, gull, 9);
  drift(234, 264, 14, 1.3, -900, 0, (x, y, g, i) => { rect(x - 12, y - 2, x + 12, y + 2, i % 3 ? "#58d6b0" : "#c8ffe6", "B5", 28, g); rect(x - 17, y - 3, x - 11, y + 3, "#c8ffe6", "B5", 29, g); }, 4);
  drift(272, 304, 14, 0.55, 0, -640, (x, y, g, i) => rect(x - 1.6, y - 50, x + 1.6, y + 50, i % 3 ? "#ffcf8a" : "#ffffff", "B5", 28, g), 5); drift(304, 336, 10, 1.1, 0, -600, (x, y, g, i) => rect(x - 1.4, y - 26, x + 1.4, y + 26, i % 2 ? "#8fe0cc" : "#ffffff", "B5", 28, g), 6);
  drift(336, 384, 8, 2.6, -700, -300, (x, y, g, i) => { bar(x, y, x + 46, y + 20, 2.4, "#cfe0ff", "B5", 28, g); Q.put(1764, x, y, { ch: Q.C("#ffffff"), z: "B5", zo: 29, s: 0.8, groups: g }); }, 7); drift(384, 400, 12, 4, -80, -480, (x, y, g, i) => Q.put(1764, x, y, { ch: Q.C(i % 2 ? "#ffe3a1" : "#ffffff"), z: "B5", zo: 28, s: (3 + i % 3 * 2) / 8, groups: g }), 8);
  // ---- THE YEAR: on the screen all the way, and what happens when one time gives way to the next (tools/turntime.js)
  TIME.clock({ Q, c, K, FX, trg, out, xB, vis, on, cam0, sky: sky.g, ZOOMS, SKINS, FACE, xEnd, END: ENDB });
  // the light goes down before a change and comes back with it; a soft flash on the big ones
  { const sheet = (rgb, z, zo) => { const ch = c.channel(rgb, { own: true, opacity: 0 }); for (let i = -SIDE; i < 7 + SIDE; i++) for (let j = 0; j < 4; j++) Q.put(211, -HX + (i + 0.5) * 130, cam0 - HY + (j + 0.5) * 131, { ch, z, zo, sx: 130 / 30, sy: 131 / 30, groups: [sky.g] }); return ch; };
    const dk = [13, 11, 36], dim = sheet(dk, "B3", 60), fl = sheet([255, 244, 220], "B3", 61); for (const [b, o, s] of DIM) trg.push(K.colour(xB(b), dim, dk, s, o)); for (const [b, o] of FLASH) { trg.push(K.colour(xB(b), fl, [255, 244, 220], 0, o)); trg.push(K.colour(xB(b) + 6, fl, [255, 244, 220], 0.5, 0)); } }
  // what stays in the middle rides with his x; the layers behind also follow part of the climb
  trg.push(K.lockX(-6, sky.g, +c.tAt(xEnd).toFixed(2), 1));

  // ---- the camera: he stays in the middle. A new aim every 0.4 s, one of them exactly where his speed changes
  const CAM0 = 0.75, tEnd = c.tAt(xEnd), tv = P.gates.filter(g => g.speed).map(g => { let t = P.beatT(g.b) - 0.2; const v = (a) => (c.xAt(a + 0.02) - c.xAt(a)) / 0.02, v0 = v(t); while (Math.abs(v(t) - v0) < 5 && t < P.beatT(g.b) + 0.6) t += 1 / TPS; return t + 0.018; }), ts = []; for (let t = CAM0; t < tEnd - 0.03;) { ts.push(t); const n = t + 0.4, s = tv.find(q => q > t + 0.02 && q < n + 0.1); t = s || n; } ts.push(tEnd);
  const MACH = c.group(); al(-16, MACH, 0, 0); let py = cam0; for (let i = 0; i + 1 < ts.length; i++) { const t = ts[i], u = ts[i + 1], x = c.xAt(u), y = camC(x), ag = c.group(), d = +(u - t).toFixed(3); out.push(K.obj(211, x, y, { groups: [MACH, ag], props: { 135: "1" } })); trg.push(K.trig(1914, c.xAt(t), { 71: String(ag), 10: String(d), 30: "0", 85: "2" })); if (Math.abs(y - py) > 0.3) { mv(c.xAt(t), sky.g, 0, +(y - py).toFixed(2), d, 0); for (const q of LAY) if (x > q.xs && c.xAt(t) < q.xe) mv(c.xAt(t), q.g, 0, +((y - py) * q.my).toFixed(2), d, 0); } py = Math.abs(y - py) > 0.3 ? y : py; }
  trg.push(FX.T.zoom(-12, ZOOMS[0][1], 0), FX.T.zoom(c.xAt(CAM0), ZOOMS[0][1], 0), FX.T.hideGameUI(-2), K.trig(1819, -11, {})); ZOOMS.slice(1).forEach(([b, z]) => trg.push(FX.T.zoomE(xB(b), z, b === 271.6 ? 0.25 : 1.1, b === 271.6 ? 3 : 1)));

  const n = D.turn(), cov = require("./startfade.js").cover(out, P.path, { group: c.group(), until: 0.9, fade: 0.25 });
  for (const o of L.objects) if (o.id !== 211) o.props["135"] = "1";
  // GD ends the level behind its last object: what stands past the end is stored before it and moved out at the start
  const all = [...out.filter(o => !o.dead), ...cov, ...trg, ...c.prelude()], late = c.group(), BACK = 1200, xStop = end.x - 6, DECO = new Set([211, 693, 1764, 1293]), kept = all.filter(q => { if (q.x <= xStop) return true; if (!DECO.has(q.id)) return false; q.x = +(q.x - BACK).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; return true; }); kept.push(K.move(-13, late, BACK, 0, 0, 0));
  const ink = { rgb: hex("#0f1430") }, header = SG.header(c.header(K.channels(L.header, { 1000: { rgb: hex(mix(SKY[0].c[2], "#3a1c50", 0.3)) }, 1001: ink, 1009: ink, 1002: ink })), {});
  console.log(`turning tower: ${kept.length} objects, ${D.g.size} slices, ${n} moves that turn them, ${trg.length} triggers, last group ${c.group()}`); return { objects: EDGE.still(L.objects.concat(kept)), header };
}
module.exports = { build, dress, Drum, NAME, BASE, SONG, R, TURN, W };
if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, L = build(), { P, end } = L; console.log("ends at beat", P.beatNow().toFixed(2), "x", Math.round(end.x), "presses", P.events.filter(e => e.type === "press").length, "guards", L.guards.length);
  const only = arg("--only"), D = process.argv.includes("--bare") ? L : dress(L, only ? { only: only.split("-").map(Number) } : {}), out = path.resolve(ROOT, arg("--out") || (only ? "local/tmp/turn_look.gdlvl" : "levels/" + BASE + ".gdlvl")), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG);
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, { header: D.header, objects: D.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out));
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: P.t0, period: PERIOD }); console.log("clears", v.clears, v.why || "", "skips", v.skips.join(" "), "\nunder 130 ms:", v.wins.filter(q => q.ms < 130).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }
}
