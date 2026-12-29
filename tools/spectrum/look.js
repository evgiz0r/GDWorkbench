// tools/spectrum/look.js -- the look of the new Rainbow Road (GDLM 138): require("./look.js").dress(L) -> { objects, header }.
// THE IDEA: a colouring book. The world begins as an empty page with pale outlines; a beam of white light goes through a glass prism on the drop, and he runs
// through the seven colours one by one. Each has its own SHAPE, its own MOVEMENT and its own way to play (places.js draws them).
// The rules everything here keeps:
//   - BLACK KILLS, PALE HOLDS. What kills is ink black with a thin light rim, in every colour; what he may touch is near white. Everything else has a colour of
//     its place, never black and never pale, so it is the picture behind.
//   - what he runs on carries the colours he has collected as stripes: one in the red, two in the orange, all seven on the road at the end.
//   - every real object is hidden by key 135 (never by a trigger: the old level showed its plain blocks in the very first frame, Evgeni 2026-12-29).
"use strict";
const { GD } = require("../io.js"), K = require("../scenekit.js"), FX = require("../effects.js"), KIT = require("../fxkit.js"), SG = require("../signature.js"), EDGE = require("../gdedge.js");
const { brush, mix, hex, rng, thorn } = require("../brush.js"), { WHOLE } = require("../widesplit.js"), { tuckEnd } = require("../islandkit.js"), { sign, COL } = require("../flatgate.js");
const PLAY = require("./play.js"), { PERIOD, T0, B, ENDB, PARTS } = PLAY, TPS = 240, W = 30;
const RB = ["#ff3b3f", "#ff8a1f", "#ffd21a", "#2fc25b", "#2b8cff", "#4a45d6", "#b44bf0"];   // the seven
// sky: five stops from the bottom up; ink = what kills; tint = the light colour of its rims and of the ledges' bodies; tone(k) = the picture's own shades
const PAL = {
  grey: { sky: ["#c9c6be", "#d3d0c9", "#dcdad4", "#e4e2dd", "#ebe9e5"], ink: "#17161b", tint: "#ffffff", dk: "#b3b0a8", lt: "#f6f5f2", hot: "#8d8a83" },
  red: { sky: ["#b5152f", "#cf2238", "#e63a40", "#f4574c", "#ff7a5e"], ink: "#22060f", tint: "#ffd9cd", dk: "#a80f2c", lt: "#ff8f72", hot: "#ffb08a" },
  orange: { sky: ["#e85f12", "#f27a1a", "#fb9430", "#ffab4c", "#ffc370"], ink: "#270e05", tint: "#ffe9cc", dk: "#d4520c", lt: "#ffc67a", hot: "#ffe0a0" },
  yellow: { sky: ["#eda50e", "#f6b81c", "#ffca2e", "#ffd94e", "#ffe676"], ink: "#271803", tint: "#fff7d4", dk: "#dd9208", lt: "#ffea8c", hot: "#fff3b8" },
  green: { sky: ["#0f8a4e", "#1ba35a", "#33bb67", "#57cf78", "#84e08e"], ink: "#04200f", tint: "#e2ffe0", dk: "#0c7a45", lt: "#8fe597", hot: "#c4f5b4" },
  blue: { sky: ["#1259c4", "#1c74e0", "#3292f2", "#58b0fb", "#8ccdff"], ink: "#04123a", tint: "#dff3ff", dk: "#0f4fb4", lt: "#8fd0ff", hot: "#c4e8ff" },
  indigo: { sky: ["#4a3cc4", "#4236b4", "#3a30a4", "#332b94", "#2d2684"], ink: "#080520", tint: "#e4e2ff", dk: "#2a2280", lt: "#7f78f0", hot: "#c0bcff" },
  violet: { sky: ["#6f22b4", "#8a34cc", "#a34be0", "#bb68ee", "#d28cfa"], ink: "#1b0630", tint: "#f7e4ff", dk: "#651ca8", lt: "#dba0ff", hot: "#f2ccff" },
  road: { sky: ["#8fd3ff", "#a8deff", "#bfe8ff", "#d4f0ff", "#e6f7ff"], ink: "#101736", tint: "#ffffff", dk: "#7cc4f4", lt: "#f0faff", hot: "#ffffff" },
};
// how near the view is, by beat (a split way and the wheels need more of it)
const ZOOMS = [[0, 0.94], [18.5, 0.84], [36.5, 0.8], [50.5, 0.74], [84, 0.84], [99.5, 0.94], [113.5, 0.82], [124.3, 0.68], [133.2, 0.78], [148, 0.76], [170, 0.82], [180, 0.8], [196, 0.78], [212, 0.74], [228, 0.84], [244, 0.78], [252.3, 0.64]];
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); }, mod = (a, n) => ((a % n) + n) % n;
// one thorn of each place, in its own shape: outline points (u -1..1 along the foot, v 0..1 to the tip); the part right of `cut` is its lit face
const THORN = {
  grey: [[-1, 0], [0, 1], [1, 0]], red: [[-1, 0], [-0.45, 1], [1, 0]], orange: [[-0.55, 0], [-0.3, 0.5], [-0.85, 0.62], [0, 1], [0.85, 0.62], [0.3, 0.5], [0.55, 0]], yellow: [[-0.9, 0], [-0.7, 0.42], [-0.16, 0.56], [0, 1], [0.16, 0.56], [0.7, 0.42], [0.9, 0]],
  green: [[-0.9, 0], [-0.95, 0.4], [-0.35, 0.8], [0.7, 1], [0.3, 0.55], [0.6, 0]], blue: [[-1, 0], [-0.8, 0.45], [-0.2, 0.86], [0.85, 0.9], [0.25, 0.62], [0.2, 0.3], [1, 0]], indigo: [[-0.42, 0], [-0.22, 0.34], [-1, 0.42], [-0.2, 0.55], [0, 1.08], [0.2, 0.55], [1, 0.42], [0.22, 0.34], [0.42, 0]],
  violet: [[-0.95, 0], [-1, 0.55], [-0.62, 0.68], [-0.4, 0.3], [-0.28, 0.86], [0.02, 1.05], [0.35, 0.72], [0.5, 0]], road: [[-1, 0], [0, 1], [1, 0]] };

function dress(L, opt = {}) {
  const { P, E, end } = L, c = FX.context({ path: P.path, grid: { t0: T0, period: PERIOD }, ch0: 30, group0: 20, share: true }), out = [], trg = [], Q = brush({ c, out, near: 4 }), { rect, bar, poly, disk } = Q;
  const xB = b => c.xAt(P.beatT(b)), bAt = x => (c.tAt(x) - T0) / PERIOD, xEnd = end.x - 50, [oa, ob] = opt.only || [-9, 999], xa = oa < 0 ? -1e9 : xB(oa) - 700, xb = ob > ENDB ? 1e9 : xB(ob) + 700, on = X => X > xa && X < xb, vis = (b0, b1) => !(b1 < oa || b0 > ob);
  const at = P.path, yAt = x => at[Math.max(0, Math.min(at.length - 1, Math.round(c.tAt(Math.max(0, Math.min(end.x, x))) * TPS)))].y;
  const al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), mv = (x, g, dx, dy, d, e, r) => trg.push(K.move(x, g, +dx.toFixed(2), +dy.toFixed(2), d, e, r)), sec = (x, s) => c.xAt(Math.max(0.02, c.tAt(x) + s));
  const seams = PARTS.map(q => q[1] ? xB(q[1]) : -1e9), partAt = X => { let i = 0; while (i + 1 < PARTS.length && X >= seams[i + 1]) i++; return i; }, palAt = X => PAL[PARTS[partAt(X)][0]], nameAt = X => PARTS[partAt(X)][0];
  const flying = m => ["ship", "wave", "ufo", "swing"].includes(m), smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

  // ---- the camera: a smooth line a little ahead of him; in the middle between both ways where the way splits
  const FORK = P.forks.map(f => { const alt = new Map(f.path.map(p => [Math.round(p.x / 4), p.y])); return { a: f.x0, b: f.x1, mid: x => (yAt(x) + (alt.get(Math.round(x / 4)) ?? alt.get(Math.round(x / 4) + 1) ?? yAt(x))) / 2 }; });
  const avg = (f, x) => { let s = 0, w = 0; for (let i = -9; i <= 9; i++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * i / 10); s += u * f(x + 55 + i * 34); w += u; } return s / w; };
  // on the wheels the ground stays where it is, so the view does too
  const [r0, r1, r2] = [xB(52), xB(68), xB(84)], floorO = P.pads.find(p => p.dir > 0 && p.x1 > r0 && p.x0 < r0 + 60).y, inner = x => x > r1 ? floorO + 95 : floorO - 38;
  const camF = x => { let v = avg(yAt, x) + 8; for (const f of FORK) { const u = smooth((x - f.a + 260) / 260) * smooth((f.b + 120 - x) / 260); if (u > 0) v += u * (avg(q => f.mid(Math.max(f.a, Math.min(f.b, q))), x) - v); } const o = smooth((x - r0 + 330) / 330) * smooth((r2 + 40 - x) / 330); if (o > 0) v += o * (avg(inner, x) - v); return v; };
  const camK = new Map(), camC = x => { const k = Math.round(Math.max(0, Math.min(xEnd, x)) / 20); let v = camK.get(k); if (v == null) camK.set(k, v = camF(k * 20)); return v; };
  const zoomAt = x => { const b = bAt(x); let z = ZOOMS[0][1]; for (const q of ZOOMS) if (b >= q[0]) z = q[1]; return z; };

  // ---- THE WHEELS (orange). What he runs on there is drawn on a round thing that rolls: a point (X, y) of the straight run goes to the angle (X - x0) / R of a wheel
  // that is locked to him and turns as fast as he runs, so what is under him is where the run has it. First he is on top of it, then inside
  const WH = [{ x0: r0, x1: r1, R: 500, side: 1 }, { x0: r1, x1: r2, R: 470, side: -1 }].map(w => { const g = c.group(), hub = c.group(), bg = c.group(), st = c.group(), cy = w.side > 0 ? floorO - 100 - w.R : floorO - 100 + w.R; return { ...w, g, hub, bg, st, cy, bins: new Map() }; });
  // GD pays for every object it turns, seen or not (first GD play 2026-12-29: 4462 turned at once = 31-45 fps). So a wheel is made of small bins, each drawn
  // where the wheel has it when it comes into view, and locked to him and turned only until it leaves it. What looks the same at every angle (rings) only rides along
  const LAG = 2 / TPS, turning = (w, g, X0, back, ahead) => { const a = Math.max(X0 - back, w.x0), e = Math.min(X0 + ahead, w.x1 + (w.side > 0 ? 40 : 0)); if (e < a + 8) return null; const d = +(c.tAt(e) - c.tAt(a)).toFixed(3); trg.push(K.lockX(a, g, d, 1), K.rotate(sec(a, -LAG), g, -w.side * (d * 311.58 / w.R) * 57.29578, d, { centre: w.hub, ease: 0 })); return { a, e, ph: (a - w.x0) / w.R }; };
  const binOf = (w, X) => { const k = Math.floor((X - w.x0) / 180), X0 = w.x0 + (k + 0.5) * 180; let q = w.bins.get(k); if (q === undefined) { const g = c.group(), late = w.side < 0 && X0 > w.x1 - 210, t = turning(w, g, X0, late ? 260 : w.side < 0 ? 660 : 570, w.side < 0 ? 640 : 560); w.bins.set(k, q = t && { g, ...t }); if (!q) return q; if (q.a > w.x0) { al(-16, g, 0, 0); al(q.a, g, 1, 0.3); } if (q.e < w.x1 - 30) al(q.e - 95, g, 0, 0.3); else if (w.side < 0) mv(w.x1 + 2, g, -900, -160, 0.45, 2, 2); } return q; };
  const onW = (w, q, x, y) => { const f = (x - w.x0) / w.R - q.ph, r = w.side > 0 ? y - w.cy : w.cy - y; return [q.a + r * Math.sin(f), w.cy + w.side * r * Math.cos(f)]; }, tag = (n, ...gs) => { for (let i = n; i < out.length; i++) { const o = out[i].props; o["57"] = (o["57"] ? o["57"] + "." : "") + gs.join("."); } };
  const roll = (w, n, X) => { const q = binOf(w, X); if (!q) { out.length = n; return; } for (let i = n; i < out.length; i++) { const o = out[i], f = (o.x - w.x0) / w.R - q.ph; [o.x, o.y] = onW(w, q, o.x, o.y).map(v => +v.toFixed(2)); o.rot = +((o.rot || 0) + w.side * f * 57.29578).toFixed(2); } tag(n, w.g, q.g); };
  // draws fn at X: straight, or on the wheel(s) that carry X. The ledges that lead on and off the wheels, and all on them, stay straight
  const lead = JSON.parse(JSON.stringify(P.pads)).filter(p => p.dir > 0), f0 = lead.find(p => p.x0 < r0 && p.x1 > r0).x1 + 8, f2 = lead.find(p => p.x0 < r2 && p.x1 > r2).x0 - 8;
  const wheels = (X, fn) => WH.forEach((w, i) => { if (X < (i ? w.x0 - 400 : -1e9) || X >= (i ? w.x1 : w.x1 + 420)) return; fn(w, i); });
  const put = (X, fn) => { if (!on(X)) return; if (X < f0 || X >= f2) return fn(null); wheels(X, w => { const n = out.length; fn(w); roll(w, n, X); }); };

  // ---- shapes shared by all that kills
  const shape = (pts, name, o) => { if (name === "orange") { const [l, r, t] = pts, M = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], h = Math.hypot(t[0] - M[0], t[1] - M[1]) || 1, e = [(t[0] - M[0]) / h, (t[1] - M[1]) / h], hw = Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, S = PAL[name], c0 = h * 0.42; // a clove: an arrow head on a stem, few pieces, there are a hundred of them
      for (const [m, col, zo] of [[o.rim === 0 ? 0 : o.rim || 2.2, S.tint, o.zo], [0, S.ink, o.zo + 1]]) { if (m || zo > o.zo) { bar(M[0], M[1], M[0] + e[0] * (c0 + 2), M[1] + e[1] * (c0 + 2), hw * 0.72 + 2 * m, col, "B2", zo, o.g); const B = c0 - m, H = h + 2.2 * m, k = hw * 0.92 + 1.9 * m, at = (u, v) => [M[0] + e[1] * u + e[0] * v, M[1] - e[0] * u + e[1] * v]; poly([at(-k, B), at(k, B), at(0, H)], col, "B2", zo, o.g); } }
      return; }
    const { ink, tint } = PAL[name], hue = PAL[name].dk, [l, r, t] = pts, M = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], hw = Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, h = Math.hypot(t[0] - M[0], t[1] - M[1]), T = THORN[name];
    const A = (u, v) => [M[0] + u * (r[0] - l[0]) / 2 + v * (t[0] - M[0]), M[1] + u * (r[1] - l[1]) / 2 + v * (t[1] - M[1])], grow = e => T.map(([u, v]) => A(u * (1 + e / hw), v < 0.01 ? 0 : v * (1 + 1.6 * e / h)));
    if (o.rim !== 0) poly(grow(o.rim || 2.2), tint, "B2", o.zo, o.g); poly(grow(0), ink, "B2", o.zo + 1, o.g);
    if (o.face !== false) { const top = T.reduce((m, p) => p[1] > m[1] ? p : m); poly([A(top[0] * 0.2 + 0.04, 0.1), A(0.52, 0.1), A(top[0] * 0.8 + 0.03, 0.72)], mix(ink, hue, 0.62), "B2", o.zo + 2, o.g); } };

  // ---- THE EDGES over and under the way: ink, with the thorns of the place. On foot a band, in the flown parts the whole ground
  const ramps = []; for (let x = 0, was = false; x <= end.x + 5; x += 5) { const f = flying(E.modeAt(x)); if (f && !was) ramps.push([x, end.x + 900]); if (!f && was) ramps[ramps.length - 1][1] = x; was = f; }
  const thick = x => { let v = 0; for (const [a, b] of ramps) v = Math.max(v, smooth(Math.min(x - a + 200, b + 120 - x) / 200)); return v; };
  // how far out the dark of a flown part must reach: past the edge of all the view shows while that spot is in it
  const deep = (x, d, y) => { let m = -d * 1e9; for (let q = -480; q <= 480; q += 60) { const u = Math.max(0, Math.min(xEnd, x + q)), v = camC(u) + d * (160 / Math.min(zoomAt(u), zoomAt(u + 200)) + 24); m = d > 0 ? Math.max(m, v) : Math.min(m, v); } return y + d * (24 + (Math.max(30, d * (m - y)) - 24) * thick(x)); };
  const last0 = P.pads[P.pads.length - 1], hiEnd = xB(251.6), DECKS = P.pads.filter(p => p.slide || p.land), JOINS = P.pads.filter(p => !p.slide && !p.land).map(p => ({ ...p }));
  // a roof over a gate and the ledge that goes on from it at the same height are one ledge
  for (const p of JOINS.filter(q => q.roof)) for (;;) { const i = JOINS.findIndex(q => q !== p && q.dir === p.dir && Math.abs(q.y - p.y) < 1 && q.x0 >= p.x0 && q.x0 < p.x1 + 2); if (i < 0) break; p.x1 = Math.max(p.x1, JOINS[i].x1); JOINS.splice(i, 1); }
  // the wheel goes on behind the spot where he comes onto it
  { const w = WH[0], y = E.lo(r0), n = out.length, p = (f, r) => [w.x0 + r * Math.sin(f), w.cy + r * Math.cos(f)], R = y - w.cy, N = 15, s = 30 / R; if (on(r0)) { const g = c.group(); turning(w, g, w.x0, 1, 520); for (let i = 0; i < N; i++) { const a = -i * s, b = a - s, bow = (r, wd, col, z, zo, e) => bar(...p(a + e, r), ...p(b - e, r), wd, col, z, zo); poly([p(b, w.R - 30), p(a, w.R - 30), p(a, R - 6), p(b, R - 6)], "#ffe6c0", "B4", 11); bow(R - 13, 14, PAL.orange.dk, "B4", 13, 0.006); bow(R - 4, 9, PAL.orange.ink, "B2", 20, 0.006); if (i > 1) shape(thorn(p(b, R), p(a, R), 1, { at: 0.5, half: 9, h: 22, lift: -2 }), "orange", { zo: 14 }); } tag(n, w.g, w.bg, g); } }
  for (let k = Math.floor(-420 / W); k <= Math.floor((end.x + 620) / W); k++) { const x0 = k * W, x1 = x0 + W, X = x0 + W / 2; if (!on(X)) continue;
    for (const [f, d] of [[E.lo, -1], [E.hi, 1]]) { if (X > hiEnd || d > 0 && X > r0 && X < r2) continue; const name = nameAt(X), S = PAL[name];
      if (X >= r0 && X < r2) { wheels(X, w => { const q = binOf(w, X); if (!q) return; const n = out.length, a = f(x0), b = f(x1), y = w.side > 0 ? w.cy + w.R - 30 : w.cy - w.R - 18, p = (x, v) => onW(w, q, x, v), A = p(x0, a), Z = p(x1, b), l = Math.hypot(Z[0] - A[0], Z[1] - A[1]) || 1, e = [(Z[0] - A[0]) / l, (Z[1] - A[1]) / l], o = v => [A, Z].map((s, i) => [s[0] - e[1] * v + (i ? 3 : -3) * e[0], s[1] + e[0] * v + (i ? 3 : -3) * e[1]]);
          // the wheel's own rind fills up to the edge
          if (Math.min(a, b) - 6 > y + 2) poly([p(x0 - 1.6, y), p(x1 + 1.6, y), p(x1 + 1.6, b - 6), p(x0 - 1.6, a - 6)], "#ffe6c0", "B4", 11); { const [u, v] = o(-13); bar(...u, ...v, 14, S.dk, "B4", 13); } tag(n, w.bg); { const [u, v] = o(-4); bar(...u, ...v, 9, S.ink, "B2", 20); } shape(thorn(A, Z, 1, { at: 0.5, half: 9, h: 20 + 5 * hash(k, d, 7), lift: -2 }), name, { zo: 14 }); tag(n, w.g, q.g); }); continue; }
      put(X < r0 ? -1e8 : 1e8, () => { const w = null, a = f(Math.min(x0, end.x)), b = f(Math.min(x1, end.x)), fa = deep(x0, d, a), fb = deep(x1, d, b), h = Math.min(Math.abs(fa - a), Math.abs(fb - b)), G = null, nearW = Math.min(1, Math.abs(X - (X < r0 ? r0 : r2)) / 190), tp = d > 0 ? 0.12 + 0.88 * nearW : 0.32 + 0.68 * nearW;
        if (thick(X) < 0.01) { const wob = 4 * tp, h = 24 * tp; if (tp < 1) { const m = u => { const n = Math.min(1, Math.abs(u - (X < r0 ? r0 : r2)) / 190); return 28 * (d > 0 ? 0.12 + 0.88 * n : 0.32 + 0.68 * n); }; poly([[x0 - 0.4, a], [x1 + 0.4, b], [x1 + 0.4, b + d * m(x1)], [x0 - 0.4, a + d * m(x0)]], S.ink, "B2", 20, G); } else bar(x0 - 2, a + d * (h + wob) / 2, x1 + 2, b + d * (h + wob) / 2, h + wob, S.ink, "B2", 20, G); if (k % 2 && tp > 0.7 && !["yellow", "indigo"].includes(name)) shape([[x0 + 2, a + d * (h + wob - 3)], [x1 - 2, b + d * (h + wob - 3)], [X, (a + b) / 2 + d * (h + wob + 12 + 14 * hash(k, d, 2))]], name, { zo: 18, g: G, rim: 0, face: false }); }
        else { const q0 = d > 0 ? Math.max(a, b) : Math.min(a, b), q1 = d > 0 ? Math.min(fa, fb) : Math.max(fa, fb), half = (y, u, v, o) => { if (Math.abs(u - v) > 0.6) Q.tri(x0 - 0.3, x1 + 0.3, y - o * 0.4, o * (Math.abs(u - v) + 0.4), S.ink, "B2", 20, G, (v - u) * o > 0 ? 1 : 0); }; rect(x0 - 0.3, Math.min(q0, q1), x1 + 0.3, Math.max(q0, q1), S.ink, "B2", 20, G); half(q0, a, b, -d); half(q1, fa, fb, d);
          if (h > 150) PLACES.wall({ Q, name, S, k, d, x0, x1, X, a, b, h, y: (u, v) => a + (b - a) * u + d * v }); }
        // where he slides or has to land the wall itself is the floor: its edge is pale, and no thorns there
        const deck = DECKS.find(p => p.dir === -d && x1 > p.x0 - 2 && x0 < p.x1 + 2); if (deck) return;
        if (JOINS.some(p => p.dir === -d && X > p.x0 - 14 && X < p.x1 + 14 && d * (p.y - (a + b) / 2) > -44 && d * (p.y - (a + b) / 2) < 6)) return;
        const fl = h > 60; shape(thorn([x0, a], [x1, b], -d, { at: 0.5, half: 11.5, h: (fl ? 17 : 20) + 5 * hash(k, d, 7), lift: -2 }), name, { zo: 14, g: G }); }); } }
  let roadG = null;
  // under the last dash spikes stand on the road for as long as the edge there is above it
  for (let x = xB(252.5) + 45; x < end.x; x += 31) if (on(x) && E.lo(x) > last0.y - 16) { roadG = roadG || c.group(); shape([[x - 15, last0.y + 2], [x + 15, last0.y + 2], [x, last0.y + 30]], "road", { zo: 72, g: roadG }); }
  // the pale lip of the decks, laid along the wall, running into it at both ends
  for (const p of DECKS) { const f = p.dir > 0 ? E.lo : E.hi, S = palAt((p.x0 + p.x1) / 2), n = Math.ceil((p.x1 - p.x0 + 80) / 20), w = (p.x1 - p.x0 + 80) / n, line = x => x > p.x0 && x < p.x1 ? p.y : f(Math.min(x, end.x)), gr = x => smooth(Math.min(x - p.x0 + 40, p.x1 + 40 - x) / 55); if (!on(p.x0)) continue;
    for (let i = 0; i < n; i++) { const a = p.x0 - 40 + i * w, b = a + w, ga = gr(a), gb = gr(b); if (Math.max(ga, gb) < 0.05) continue; const lay = (m, col, zo) => poly([[a - 0.3, line(a)], [b + 0.3, line(b)], [b + 0.3, line(b) - p.dir * m * gb], [a - 0.3, line(a) - p.dir * m * ga]], col, "B2", zo); lay(13, S.tint, 30); lay(5, "#ffffff", 31); stripes(a, b, p, 5, 8, partAt(a), 32, null, 0.9 * Math.min(ga, gb)); } }

  // ---- WHAT HE RUNS ON: pale, with the colours he has got so far as stripes
  function stripes(a, b, p, from, room, n, zo, g, k = 1) { n = Math.min(7, n); if (!n) return; const h = Math.min(3.2, room / n) * k; for (let i = 0; i < n; i++) { const y0 = p.y - p.dir * (from + i * h), y1 = p.y - p.dir * (from + (i + 1) * h); rect(a, Math.min(y0, y1), b, Math.max(y0, y1), RB[i], "B2", zo, g); } }
  const press = P.events.filter(e => e.type === "press").map(e => at[e.tick]).filter(q => q && q.grounded), last = P.pads[P.pads.length - 1];
  JOINS.forEach((p, i) => { const xm = (p.x0 + p.x1) / 2; if (!on(xm) || p.x0 === last.x0) return; const d = p.dir, n = Math.max(1, Math.round((p.x1 - p.x0) / W)), w = (p.x1 - p.x0) / n, dip = c.group(), lt = c.hideAtStart(c.group()), wheel = xm > r0 && xm < r2, name = nameAt(p.x0 + 12), S = PAL[name];
    const got = Math.min(7, partAt(p.x0 + 12)), t = 14 + Math.min(13, got * 3), own = new Map();
    for (let j = 0; j < n; j++) { const a = p.x0 + j * w, b = a + w, X = (a + b) / 2;
      const g1 = wheel || p.x0 < 420 ? null : PLACES.enter(name, { c, trg, K, al, mv, sec, p, i, j, n, X, xm, own, t });
      put(X, wh => { const f = wh && wh.side > 0 ? w * ((p.y - wh.cy) / wh.R - 1) / 2 : 0, g = [dip, g1], y = v => p.y - d * v, bx = (x0, v0, x2, v1, col, zo, q) => rect(x0, Math.min(y(v0), y(v1)), x2, Math.max(y(v0), y(v1)), col, "B2", zo, q || g), e0 = j ? f : 2.6, e1 = j === n - 1 ? 2.6 : f, a0 = j ? a - f - 0.3 : a - 0.3, b0 = j === n - 1 ? b + 0.3 : b + f + 0.3;
        bx(a - e0 - 0.3, -2.6, b + e1 + 0.3, t + 2.6, S.ink, 60, g); bx(a0, 0, b0, t, S.tint, 61, g); stripes(a0, b0, p, 4.5, t - 5, got, 63, g); bx(a0, 0, b0, 4.5, "#ffffff", 64, g);
        PLACES.ledge({ Q, name, S, p, i, j, n, a, b, X, t, y, d, g, bx }); bx(a - 0.3, -1.5, b + 0.3, 7, name === "grey" ? "#ffffff" : S.hot, 66, [...g, lt]); }); }
    const land = at.findIndex((q, k) => k && q.grounded && !at[k - 1].grounded && q.x > p.x0 - 30 && q.x < p.x1 + 15 && Math.abs(q.y - d * 15 - p.y) < 6);
    if (land > 0) trg.push(...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, group: dip, dy: -d * 3, out: 0.1, back: 0.32 }), ...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, flash: { group: lt, from: 0, secs: 0.35 } })); });

  // ---- WHAT KILLS on the way: spikes that come up ahead of him, a saw on a rod where a held button would slip past, posts and islands in the flown parts
  for (const s of P.spikes) put(s.x, w => { const d = s.dir, h = s.small ? 15 : 31, up = w || s.x < 470 ? null : c.group(), g = [up]; shape([[s.x - 15.5, s.y], [s.x + 15.5, s.y], [s.x, s.y + d * h]], nameAt(s.x), { zo: 50, g, rim: 2.8 }); if (up) { const x = Math.max(6, s.x - 430); al(-16, up, 0, 0); mv(-14, up, 0, -d * 30, 0, 0); al(x, up, 1, 0.03); mv(x, up, 0, d * 30, 0.28, 2, 2); } });
  const star = (x, y, r, S, z, zo, g) => { for (let i = 0; i < 4; i++) Q.put(211, x, y, { ch: Q.C(S), z, zo, s: r * 1.42 / 30, rot: i * 22.5, groups: g }); };
  for (const q of L.guards) put(q.x, w => { const S = palAt(q.x), up = q.y > yAt(q.x), far = up ? E.hi(q.x) + 8 : E.lo(q.x) - 8, sp = c.group(), hub = c.group(), r = q.r + 5; if (!(w && up && w.side > 0)) rect(q.x - 2.2, Math.min(q.y, far), q.x + 2.2, Math.max(q.y, far), S.ink, "B3", 60);
    Q.put(211, q.x, q.y, { groups: [hub], props: { 135: "1" } }); star(q.x, q.y, r + 2.6, S.tint, "B2", 70, [sp]); star(q.x, q.y, r, S.ink, "B2", 71, [sp]); poly([[q.x, q.y + 9], [q.x + 9, q.y], [q.x, q.y - 9], [q.x - 9, q.y]], S.dk, "B2", 72, [sp]); poly([[q.x, q.y + 4], [q.x + 4, q.y], [q.x, q.y - 4], [q.x - 4, q.y]], S.tint, "B2", 73, [sp]);
    const x = Math.max(8, q.x - 640), e = Math.min(xEnd, q.x + 420); if (e > x) trg.push(K.rotate(x, sp, -540, +(c.tAt(e) - c.tAt(x)).toFixed(2), { centre: hub, ease: 0 })); });
  for (const q of L.thorns) put(q.x, () => { const name = nameAt(q.x), S = PAL[name], d = q.dir, far = q.wall + d * 12, y0 = q.y; rect(q.x - 7, Math.min(y0, far), q.x + 7, Math.max(y0, far), S.ink, "B2", 34); for (let v = 16, i = 0; v < Math.abs(q.wall - y0) - 4; v += 21, i++) for (const s of [-1, 1]) shape([[q.x + s * 6, y0 + d * v - 8], [q.x + s * 6, y0 + d * v + 8], [q.x + s * 20, y0 + d * (v - 4)]], name, { zo: 30, face: false });
    shape([[q.x - 11, y0 + d * 4], [q.x + 11, y0 + d * 4], [q.x, y0 - d * 20]], name, { zo: 35 }); });
  for (const q of E.isles) { if (!on(q.x0)) continue; const name = nameAt(q.x0), S = PAL[name], n = Math.round((q.x1 - q.x0) / 28), w = (q.x1 - q.x0) / n; for (let i = 0; i < n; i++) { const x0 = q.x0 + i * w, x1 = x0 + w, t0 = q.top(x0) - 3, t1 = q.top(x1) - 3, b0 = q.bot(x0) + 3, b1 = q.bot(x1) + 3; poly([[x0 - 0.4, b0], [x1 + 0.4, b1], [x1 + 0.4, t1], [x0 - 0.4, t0]], S.ink, "B2", 20);
      const m0 = (t0 + b0) / 2, m1 = (t1 + b1) / 2, q0 = (t0 - b0) * 0.24, q1 = (t1 - b1) * 0.24; if (Math.min(q0, q1) > 5) poly([[x0 + 3, m0 - q0], [x1 - 3, m1 - q1], [x1 - 3, m1 + q1], [x0 + 3, m0 + q0]], mix(S.ink, S.dk, i % 2 ? 0.55 : 0.4), "B2", 21);
      for (const [u, v, s] of [[t0, t1, 1], [b0, b1, -1]]) shape(thorn([x0, u], [x1, v], s, { at: 0.5, half: 11, h: 18, lift: -2 }), name, { zo: 14 }); if (!i) shape([[x0, m0 - 13], [x0, m0 + 13], [x0 - 24, m0]], name, { zo: 14 }); if (i === n - 1) shape([[x1, m1 - 13], [x1, m1 + 13], [x1 + 24, m1]], name, { zo: 14 }); } }
  for (const q of P.piers || []) { if (!on(q.x)) continue; const name = nameAt(q.x + 60), S = PAL[name], lo = E.lo(q.x) - 4, y1 = Math.max(lo + 26, q.pad.y - 14), n = Math.max(1, Math.round((y1 - lo) / 26)); rect(q.x + 2, lo, q.x + 34, y1, S.ink, "B2", 40); for (let i = 0; i < n; i++) { const y = lo + (i + 0.5) * (y1 - lo) / n; shape([[q.x + 3, y - 10], [q.x + 3, y + 10], [q.x - 19, y]], name, { zo: 36 }); } }

  // ---- ORBS, PADS: the things to click are the brightest there is
  const OC = { yellow: "#ffd21f", blue: "#28b4ff", dash: "#35e060" };
  for (const o of P.orbs) { const ink = palAt(o.x).ink, t = c.xAt(P.beatT(o.b)); put(o.x, () => { if (o.kind === "dash") { const G = "#2fe05a"; for (const [r, col, zo] of [[57, ink, 720], [50, G, 721], [40, ink, 722], [34, "#0f8a3c", 723]]) disk(o.x, o.y, r, r, col, "B1", zo); const ar = (k, col, zo) => poly([[-13, 5], [0, 5], [0, 12], [15, 0], [0, -12], [0, -5], [-13, -5]].map(p => [o.x + 1 + p[0] * k, o.y + p[1] * k]), col, "B1", zo); ar(1.28, ink, 726); ar(1, "#ffffff", 727); for (const [v, l] of [[13, 15], [0, 22], [-13, 15]]) { bar(o.x - 34 - l, o.y + v, o.x - 31, o.y + v, 7, ink, "B1", 718); bar(o.x - 33 - l, o.y + v, o.x - 32, o.y + v, 4, G, "B1", 719); } }
    else { const col = OC[o.kind]; for (const [r, k, zo] of [[48, ink, 720], [42, "#ffffff", 721], [34, ink, 722], [28, col, 723]]) disk(o.x, o.y, r, r, k, "B1", zo); poly([[o.x - 8, o.y + 1], [o.x - 1, o.y + 9], [o.x + 1, o.y + 6], [o.x - 5, o.y - 1]], "#ffffff", "B1", 724); } });
    const r = c.hideAtStart(c.group()), n0 = out.length; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, b = (i + 1.1) / 12 * 2 * Math.PI, R = o.kind === "dash" ? 30 : 26; bar(o.x + R * Math.cos(a), o.y + R * Math.sin(a), o.x + R * Math.cos(b), o.y + R * Math.sin(b), 4, "#ffffff", "B1", 730, [r]); } void n0; al(t, r, 1, 0.02); trg.push(FX.T.scale(t, r, 2.1, 2.1, 0.3, { ease: 3 })); al(t + 25, r, 0, 0.2); }
  for (const k of P.kicks) put(k.x, () => { const d = k.dir || 1, ink = palAt(k.x).ink, p = (pts, col, zo) => { const q = pts.map(v => [k.x + v[0], k.y + d * v[1]]); poly(d < 0 ? q.reverse() : q, col, "B1", zo); }; p([[-29, 0], [29, 0], [20, 17], [-20, 17]], ink, 710); p([[-24, 2.5], [24, 2.5], [17.5, 14], [-17.5, 14]], "#ffd21f", 711); p([[0, 2.5], [24, 2.5], [17.5, 14], [0, 14]], "#f0a80c", 712); p([[-11, 3.5], [0, 10.6], [11, 3.5], [5.4, 3.5], [0, 6.6], [-5.4, 3.5]], "#ffffff", 714);
    const l = c.hideAtStart(c.group()); for (const s of [-1, 0, 1]) bar(k.x + s * 11, k.y + d * 18, k.x + s * 16, k.y + d * (s ? 40 : 52), 4, "#fff3b0", "B1", 714, [l]); al(k.x - 14, l, 1, 0.03); al(k.x + 10, l, 0, 0.3); });

  // ---- THE GATES: a pane of coloured glass from floor to roof, with the sign of what he becomes, that lights up as he goes through
  for (const a of P.gates) { if (!on(a.x) || a.kind === "big" && P.gates.some(q => q !== a && Math.abs(q.b - a.b) < 1)) continue; const fl = !a.speed && (flying(a.kind) || flying(a.mode)), under = d => P.pads.filter(p => p.dir === d && a.x > p.x0 - 20 && a.x < p.x1 + 8 && d * (a.y - p.y) > 8 && d * (a.y - p.y) < (d > 0 ? 150 : 215)).sort((p, q) => d * (q.y - p.y))[0], f0 = under(1), c0 = under(-1), lo = E.lo(a.x), hi = E.hi(a.x);
    const y0 = f0 ? f0.y + 1 : fl ? lo : Math.max(lo + 6, c0 ? c0.y - 118 : a.y - 16), y1 = c0 ? c0.y - 1 : fl ? hi : Math.min(hi - 6, a.y + 100), i = partAt(a.x + 60), col = a.kind === "cube" && i > 7 ? "#ffffff" : i ? RB[Math.min(6, i - 1)] : "#ffffff", S = palAt(a.x + 60), tint = mix(col, "#ffffff", 0.45), lit = c.hideAtStart(c.group());
    put(a.x, () => { const w = a.speed || a.kind === "up" || a.kind === "down" ? 17 : 23; rect(a.x - w - 2.5, y0, a.x + w + 2.5, y1, S.ink, "B1", 740); rect(a.x - w, y0, a.x + w, y1, mix(col, S.ink, 0.42), "B1", 741); for (const s of [-1, 1]) rect(a.x + s * w - (s > 0 ? 5 : 0), y0, a.x + s * w + (s > 0 ? 0 : 5), y1, tint, "B1", 742); const ym = Math.max(y0 + 22, Math.min(y1 - 22, a.y)); sign(Q, a.kind, a.x, ym, "#ffffff", undefined, 746); for (let v = 42; v < 420; v += 30) for (const s of [-1, 1]) { const y = ym + s * v; if (y < y0 + 14 || y > y1 - 14) continue; bar(a.x - 6, y + 7, a.x + 5, y, 4, tint, "B1", 744); bar(a.x + 5, y, a.x - 6, y - 7, 4, tint, "B1", 744); }
      Q.put(211, a.x, (y0 + y1) / 2, { ch: Q.C("#ffffff"), z: "B1", zo: 750, sx: 2 * w / 30, sy: (y1 - y0) / 30, groups: [lit], props: { ...WHOLE } }); }); al(a.x - 20, lit, 0.85, 0); al(a.x - 6, lit, 0, 0.4); }
  // both ways of the split are open: three arrows into each
  for (const f of P.forks) { if (!on(f.x0)) continue; const main = P.path.slice(f.start, f.tick), alt = new Map(f.path.map(p => [Math.round(p.x / 4), p.y])), apart = main.find(p => Math.abs((alt.get(Math.round(p.x / 4)) ?? p.y) - p.y) > 26); if (apart) for (const way of [main, f.path]) for (const u of [0, 42, 84]) { const i = way.findIndex(p => p.x > apart.x + u); if (i < 4) continue; const p = way[i], q = way[i - 4], n = Math.hypot(p.x - q.x, p.y - q.y) || 1, e = (p.x - q.x) / n, h = (p.y - q.y) / n; for (const s of [-1, 1]) bar(p.x - 6 * e - s * 7 * h, p.y - 6 * h + s * 7 * e, p.x + 5 * e, p.y + 5 * h, 4, "#ffffff", "B2", 28); } }

  // ---- THE SKY and the layers behind him
  const cam0 = camC(c.xAt(0.75)), HX = 600, HY = 285, ST = 18, sky = { g: c.group() }, own = [], LAY = [], skyAt = (S, v) => { const u = v * 4, i = Math.min(3, Math.floor(u)); return mix(S.sky[i], S.sky[i + 1], u - i); };
  for (let i = 0; i < ST; i++) { const ch = c.channel(hex(skyAt(PAL.grey, (i + 0.5) / ST)), { own: true }), y = cam0 - HY + (i + 0.5) * 2 * HY / ST; own.push(ch); Q.put(211, 0, y, { ch, z: "B5", zo: 1, sx: 1600, sy: (2 * HY / ST + 1) / 30, groups: [sky.g], props: { ...WHOLE } }); for (let j = 0; j < 9; j++) Q.put(211, -HX + (j + 0.5) * 2 * HX / 9, y, { ch, z: "B5", zo: 1, sx: (2 * HX / 9 + 1) / 30, sy: (2 * HY / ST + 1) / 30, groups: [sky.g] }); }
  const tint = (b, pal, secs) => own.forEach((ch, j) => trg.push(K.colour(xB(b) + 0.1 * j, ch, hex(skyAt(pal, (j + 0.5) / ST)), secs)));
  const HOLD = xB(ENDB - 4), ride = (a, e, g, m) => { if (e <= HOLD) return trg.push(K.lockX(a, g, +(c.tAt(e) - c.tAt(a)).toFixed(3), m)); if (a < HOLD - 4) trg.push(K.lockX(a, g, +(c.tAt(HOLD) - c.tAt(a)).toFixed(3), m)); const x = Math.max(a, HOLD); trg.push(FX.T.lockCamera(x, g, +(c.tAt(e) - c.tAt(x) + (e >= xEnd - 1 ? 25 : 0)).toFixed(3), { modX: m, y: false })); };
  // a layer: goes with him at mx of his speed and my of the view's climb between two beats, there from the moment the colours change until they change again
  const layer = (mx, my, b0, b1, o = {}) => { const g = c.group(), xs = b0 <= 0 ? 0 : xB(b0 - 1), xe = b1 >= ENDB ? xEnd : xB(b1 + 1), Y0 = camC(xs), sX = px => mx * (Math.max(xs, Math.min(xe, px)) - xs), L = { g, mx, my, xs, xe, b0, b1 }; L.at = (b, sx, sy) => { const px = Math.min(xEnd, xB(b)); return [px + sx - sX(px), camC(px) + sy - my * (camC(px) - Y0)]; };
    // the u (own x) of everything the view will ever see of it: from .. to
    L.from = L.at(Math.max(0, b0), -HX, 0)[0]; L.to = L.at(b1, HX, 0)[0]; L.yOf = (u, sy) => { let a = xs, b = xe; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (m - sX(m) < u) a = m; else b = m; } return camC(a) + sy - my * (camC(a) - Y0); };
    if (mx) ride(b0 <= 0 ? -6 : xs, xe, g, mx); if (b0 > 0 && !o.quiet) { al(-16, g, 0, 0); al(xB(b0 + (o.in || 0)), g, 1, o.secs || 0); } if (b1 < ENDB) al(xB(b1 + (o.out || 0)), g, 0, o.off || 0); LAY.push(L); return L; };
  const stage = (b0, b1, o) => { const L = layer(1, 1, b0, b1, o); L.origin = L.at(b0, 0, 0); return L; };
  const A = { Q, c, trg, K, FX, out, P, E, xB, bAt, xEnd, camC, yAt, layer, stage, vis, on, al, mv, sec, PAL, RB, WH, floorO, press, turning, HX, HY, zoomAt, PERIOD, ENDB, mix, hash, rng, presses: P.events.filter(e => e.type === "press").map(e => (e.tick / TPS - T0) / PERIOD), last, r0, r1, r2, roadG };
  PLACES.paint(A);

  // ---- A COLOUR POURS IN: at each change a sheet of the new colour, cut in the shape of the place, sweeps through behind him; under it the picture changes
  PARTS.forEach(([name, b], i) => { if (!i || !vis(b - 2, b + 2)) return; const S = PAL[name], g = c.group(), cy = camC(xB(b)), x0 = xB(b), LX = 620, BZ = name === "orange" || name === "yellow" ? "B4" : "B5"; const HY = 340, cols = i > 7 ? RB.slice() : [mix(RB[i - 1], "#ffffff", 0.35), RB[i - 1], mix(skyAt(S, 0.5), RB[i - 1], 0.3)], edge = v => PLACES.wipe(name, v);
    // stored where the view will be at the change, far to the right of it
    cols.forEach((col, k) => { const dx = k * 46, N = 20; for (let j = 0; j < N; j++) { const v0 = -HY + j * 2 * HY / N, v1 = v0 + 2 * HY / N, e0 = edge(v0) + dx, e1 = edge(v1) + dx, m = Math.max(e0, e1); poly([[x0 - LX + e0, cy + v0], [x0 - LX + m + 1, cy + v0], [x0 - LX + m + 1, cy + v1], [x0 - LX + e1, cy + v1]], col, BZ, 80 + k, g); rect(x0 - LX + m, cy + v0, x0 - LX + dx + 230, cy + v1 + 0.5, col, BZ, 80 + k, g); } });
    { const dx = (cols.length - 1) * 46, col = cols[cols.length - 1]; rect(x0 - LX + dx + 175, cy - HY, x0 + LX + 200, cy + HY, col, BZ, 80 + cols.length - 1, g); }
    // its end is cut the same way, in the same colours
    cols.forEach((col, k) => { const dx = LX + 200 + (cols.length - 1 - k) * 46, N = 20; rect(x0 + LX - 100, cy - HY, x0 + dx, cy + HY, col, BZ, 80 + k, g); for (let j = 0; j < N; j++) { const v0 = -HY + j * 2 * HY / N, v1 = v0 + 2 * HY / N, e0 = edge(v0) + 2, e1 = edge(v1) + 2; poly([[x0 + dx - 1, cy + v0], [x0 + dx + e0, cy + v0], [x0 + dx + e1, cy + v1], [x0 + dx - 1, cy + v1]], col, BZ, 80 + k, g); } });
    const lead = 0.42, tail = 0.42, xs = sec(x0, -lead - 0.02), tr = 2 * LX + 260; al(-16, g, 0, 0); mv(-14, g, tr, 0, 0, 0); al(xs - 6, g, 1, 0); trg.push(K.lockX(xs, g, +(c.tAt(x0) - c.tAt(xs) + tail + 0.1).toFixed(3), 1)); const drift = x0 - xs; mv(-13, g, -drift, camC(xs) - cy, 0, 0); mv(xs, g, -tr, 0, lead, 0); mv(x0 + 4, g, -(2 * LX + 480), 0, tail, 0); al(sec(x0, tail + 0.05), g, 0, 0); tint(b, S, 0); trg.push(K.colour(xB(b), 1000, hex(skyAt(S, 0.5)), 0)); LAY.push({ g, my: 1, xs, xe: sec(x0, tail) }); });
  ride(-6, xEnd, sky.g, 1); LAY.push({ g: sky.g, my: 1, xs: -99, xe: 1e9 });

  // ---- the camera: a new aim every 0.4 s, one of them exactly where his speed changes
  const CAM0 = 0.75, tEnd = c.tAt(xEnd), tv = P.gates.filter(g => g.speed).map(g => { let t = P.beatT(g.b) - 0.2; const v = a => (c.xAt(a + 0.02) - c.xAt(a)) / 0.02, v0 = v(t); while (Math.abs(v(t) - v0) < 5 && t < P.beatT(g.b) + 0.6) t += 1 / TPS; return t + 0.018; }), ts = []; for (let t = CAM0; t < tEnd - 0.03;) { ts.push(t); const n = t + 0.4, s = tv.find(q => q > t + 0.02 && q < n + 0.1); t = s || n; } ts.push(tEnd);
  const MACH = c.group(); al(-16, MACH, 0, 0); let py = cam0; for (let i = 0; i + 1 < ts.length; i++) { const t = ts[i], u = ts[i + 1], x = c.xAt(u), y = camC(x), ag = c.group(), d = +(u - t).toFixed(3); out.push(K.obj(211, x, y, { groups: [MACH, ag], props: { 135: "1" } })); trg.push(K.trig(1914, c.xAt(t), { 71: String(ag), 10: String(d), 30: "0", 85: "2" })); if (Math.abs(y - py) > 0.3) { for (const q of LAY) if (x > q.xs && c.xAt(t) < q.xe) mv(c.xAt(t), q.g, 0, (y - py) * q.my, d, 0); py = y; } }
  trg.push(FX.T.zoom(-12, ZOOMS[0][1], 0), FX.T.zoom(c.xAt(CAM0), ZOOMS[0][1], 0), FX.T.hideGameUI(-2), K.trig(1819, -11, {})); ZOOMS.slice(1).forEach(([b, z]) => trg.push(FX.T.zoomE(xB(b), z, 1.1, 1)));
  // the wheels' middles and rings ride along (their bins turn by themselves: turning())
  WH.forEach((w, i) => { if (!vis(50, 85)) return; Q.put(211, w.x0, w.cy, { groups: [w.hub], props: { 135: "1" } }); const T = +(c.tAt(w.x1) - c.tAt(w.x0) + (i ? 0.05 : 0.3)).toFixed(3); for (const g of [w.hub, w.st]) trg.push(K.lockX(w.x0, g, T, 1)); al(-16, w.bg, 0, 0); al(w.x0 - 1, w.bg, 1, 0); al(w.x1 + 1, w.bg, 0, 0);
    if (i) { al(-16, w.g, 0, 0); al(w.x0 - 1, w.g, 1, 0); al(w.x1 + 1, w.g, 0, 0.16); } else al(w.x1 + 1, w.g, 0, 0); });

  const cov = opt.only ? [] : require("../startfade.js").cover(out, P.path, { group: c.group(), until: 0.9, fade: 0.25, rgb: hex(PAL.grey.sky[2]) });
  for (const o of L.objects) if (o.id !== 211) o.props["135"] = "1";
  const all = [...out.filter(o => !o.dead), ...cov, ...trg, ...c.prelude()], late = c.group(), BACK = 1200, xStop = end.x - 6, DECO = new Set([211, 693, 1764, 1293]), kept = all.filter(q => { if (q.x <= xStop) return true; if (!DECO.has(q.id)) return false; q.x = +(q.x - BACK).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; return true; }); kept.push(K.move(-13, late, BACK, 0, 0, 0));
  const ink = { rgb: hex("#17161b") }, header = SG.header(c.header(K.channels(L.header, { 1000: { rgb: hex(PAL.grey.sky[2]) }, 1001: ink, 1009: ink, 1002: ink })), {});
  console.log(`spectrum: ${kept.length} objects, ${trg.length} triggers, last group ${c.group()}`); return { objects: EDGE.still(L.objects.concat(kept)), header };
}
const PLACES = require("./places.js");
module.exports = { dress, PAL, RB, ZOOMS, THORN };
