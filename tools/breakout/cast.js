// tools/breakout/cast.js -- the people of the prison break (GDLM 137): the friend who runs ahead and later behind, and the guards.
// Everybody runs on the player's own planned path, a moment earlier or later: x is tied to the player, y is the path taken apart into pieces of parabola,
// each laid down as two moves (an even one and one with ease-in, rate 2), so a jump is the jump the player makes. In a split each way has its own moves.
//   follow(T, {t0, t1, lead, draw, ...})   lead in seconds: + ahead of the player, - behind
"use strict";
const { SPLITS } = require("./level.js"), PL = require("./plan.js"), LEV = require("./level.js"), { mix } = require("../brush.js");
// y over path[i0..i1] as pieces y0 + (d - q) s + q s^2
function fit(p, i0, i1, tol) {
  const out = []; let a = i0; const good = (a, b) => { const n = b - a, y0 = p[a].y, d = p[b].y - y0, q = 4 * (y0 + d / 2 - p[a + (n >> 1)].y); let m = n >> 1; void m; for (let i = a; i <= b; i += Math.max(1, n >> 4)) { const s = (i - a) / n; if (Math.abs(y0 + (d - q) * s + q * s * s - p[i].y) > tol) return null; } return { a, b, d, q }; };
  while (a < i1) { let lo = Math.min(i1, a + 8), hi = i1, g = good(a, lo) || { a, b: lo, d: p[lo].y - p[a].y, q: 0 }; for (let st = 16; a + st <= i1 + 15; st = Math.round(st * 1.5)) { const b = Math.min(i1, a + st), z = good(a, b); if (z) { g = z; lo = b; } else { hi = b; break; } if (b === i1) break; } while (hi - lo > 3) { const m = (lo + hi) >> 1, z = good(a, m); if (z) { g = z; lo = m; } else hi = m; } out.push(g); a = g.b; }
  return out;
}
// the run cut at the splits: {i0, i1, way: null | [k, v], p: the path there}
function legsOf(T, i0, i1) {
  const paths = [0, 1, 2, 3].map(v => LEV.pathOf(T.plan, SPLITS.map(id => v % PL.waysOf(id)))), out = []; let at = i0; const tk = LEV.tickOf;
  for (const id of PL.ORDER) { if (PL.waysOf(id) < 2) continue; const a = tk(id === "V" ? PL.V.b0 : PL.J[id].b - 0.3), b = tk(id === "V" ? 143.7 : PL.J[id].m); if (b <= i0 || a >= i1) continue; if (a > at) out.push({ i0: at, i1: a, way: null, p: paths[0] }); for (let v = 0; v < PL.waysOf(id); v++) out.push({ i0: Math.max(at, a), i1: Math.min(i1, b), way: [SPLITS.indexOf(id), v], p: paths[v] }); at = Math.min(i1, b); }
  if (at < i1) out.push({ i0: at, i1, way: null, p: paths[0] }); return out;
}
function follow(T, q) {
  const { c, K, FX, on, move, turn, alpha, hub, TPS, P } = T, body = q.body || c.group(), lead = q.lead, I = t => Math.max(0, Math.round((t + lead) * TPS)), i0 = I(q.t0), i1 = Math.min(T.path.length - 1, I(q.t1)), s = q.at || T.path[i0], tol = q.tol || 1.6, D = q.fig || q.draw(T, s.x, s.y, body);
  // x: tied to him, plus what the way ahead gains or loses where the speed changes
  on(q.t0, x => FX.T.lockPlayer(x, body, q.t1 - q.t0)); { const gap = t => P(t + lead).x - P(t).x; let was = gap(q.t0); for (let t = q.t0; t < q.t1 - 0.05; t += 0.15) { const g = gap(t + 0.15); if (Math.abs(g - was) > 0.4) { move(t, body, g - was, 0, 0.15); was = g; } } }
  const legs = legsOf(T, i0, i1); if (legs[0].way) throw new Error("somebody starts to run inside a split, at " + q.t0.toFixed(2) + " s"); (T.runs = T.runs || []).push({ hub: D.hub, t0: q.t0, t1: q.t1, lead, in: q.in || 0, out: q.back || 0 });
  for (const L of legs) { const when = i => i / TPS - lead;
    for (const f of fit(L.p, L.i0, L.i1, tol)) { const d = (f.b - f.a) / TPS, t = when(f.a); if (Math.abs(f.d - f.q) > 0.05) move(t, body, 0, f.d - f.q, d, 0, L.way); if (Math.abs(f.q) > 0.05) move(t, body, 0, f.q, d, 2, L.way); }
    let m = L.i0 ? L.p[L.i0 - 1].mode : "cube", gr = L.i0 ? L.p[L.i0 - 1].grav : 1, air = -1; const roll = (a, b, g) => { const d = (b - a) / TPS, n = Math.max(1, Math.round(d * 415 / 90)); if (d > 0.1 && D.roll) turn(when(a), D.roll, D.hub, 90 * n * g, d, 0, L.way); };
    for (let i = L.i0; i <= L.i1; i++) { const z = L.p[i]; if (z.mode !== m) { if (air >= 0 && m === "cube") roll(air, i, gr); air = -1; if (D.mode) D.mode(when(i), z.mode, m, L.way); m = z.mode; } if (z.grav !== gr) { gr = z.grav; if (D.flip) D.flip(when(i), gr, m, L.way); } if (m === "cube" || (m === "ball" && 0)) { if (!z.grounded && air < 0) air = i; if ((z.grounded || i === L.i1) && air >= 0) { roll(air, i, z.grav); air = -1; } } }
    // a ball rolls all the time
    if (D.ball) { let a = -1, g = 1; for (let i = L.i0; i <= L.i1; i++) { const z = L.p[i], is = z.mode === "ball"; if (a >= 0 && (!is || z.grav !== g || i === L.i1)) { turn(when(a), D.ball, D.hub, 560 * g * (i - a) / TPS, (i - a) / TPS, 0, L.way); a = -1; } if (is && a < 0) { a = i; g = z.grav; } } } }
  return { body, fig: D, i0, i1 };
}

// ---- the friend: a prisoner's cube, orange with dark stripes, and what he turns into. 30 wide, drawn round (x, y)
const OR = "#ff8a2a", DK = "#2a1a2a", WH = "#fff4dc";
function friend(T, x, y, body) {
  const { c, Q, hub, alpha, turn, INK } = T, { rect, disk, bar, poly, tri } = Q, z = "T1", h = hub(x, y, [body]), parts = {}, G = n => parts[n] || (parts[n] = c.group());
  const face = (g, X, Y, s, zo) => { rect(X - 15 * s, Y - 15 * s, X + 15 * s, Y + 15 * s, INK, z, zo, g); rect(X - 12.4 * s, Y - 12.4 * s, X + 12.4 * s, Y + 12.4 * s, OR, z, zo + 1, g); for (const e of [-9.6, -2.6]) rect(X - 12.4 * s, Y + e * s, X + 12.4 * s, Y + (e + 3.4) * s, DK, z, zo + 2, g); for (const e of [-2.5, 6]) { rect(X + (e - 2.6) * s, Y + 3.2 * s, X + (e + 2.6) * s, Y + 10 * s, WH, z, zo + 3, g); rect(X + (e - 0.2) * s, Y + 4 * s, X + (e + 2.4) * s, Y + 8 * s, INK, z, zo + 4, g); } };
  { const g = [body, G("cube")]; face(g, x, y, 1, 110); }
  { const g = [body, G("ball")]; disk(x, y, 31, 31, INK, z, 110, g); disk(x, y, 26, 26, OR, z, 111, g); rect(x - 13, y - 2.4, x + 13, y + 2.4, DK, z, 112, g); rect(x - 2.4, y - 13, x + 2.4, y + 13, DK, z, 112, g); disk(x, y, 11, 11, WH, z, 113, g); }
  { const g = [body, G("robot")]; face(g, x, y + 4, 0.86, 114); for (const e of [-7, 7]) { bar(x + e, y - 7, x + e - 4, y - 11, 6, INK, z, 112, g); rect(x + e - 7, y - 15, x + e + 6, y - 10, INK, z, 113, g); } }
  { const g = [body, G("spider")]; face(g, x, y + 3, 0.8, 114); for (const [e, w] of [[-13, -19], [-6, -9], [6, 10], [13, 20]]) { bar(x + e * 0.8, y - 2, x + w, y + 3, 4.4, INK, z, 112, g); bar(x + w, y + 3, x + w * 1.05, y - 13, 4.4, INK, z, 112, g); } }
  { const g = [body, G("ship")]; face(g, x, y + 7, 0.56, 111); poly([[x - 21, y - 2], [x + 23, y - 2], [x + 12, y - 13], [x - 15, y - 13]], INK, z, 114, g); poly([[x - 17, y - 4.5], [x + 17, y - 4.5], [x + 10, y - 10.5], [x - 13, y - 10.5]], "#9fb4d8", z, 115, g); tri(x - 24, x - 12, y - 2, 13, INK, z, 113, g); poly([[x - 19, y - 5], [x - 34, y - 8], [x - 18, y - 11]], "#ffd45a", z, 112, g); }
  { const g = [body, G("ufo")]; face(g, x, y + 5, 0.6, 111); disk(x, y - 6, 42, 15, INK, z, 114, g); disk(x, y - 5.5, 36, 10, "#9fb4d8", z, 115, g); for (const e of [-11, 0, 11]) disk(x + e, y - 6.5, 5, 4, "#ffd45a", z, 116, g); disk(x, y - 13, 16, 6, INK, z, 113, g); }
  { const g = [body, G("swing")]; face(g, x, y, 0.62, 114); for (const s of [-1, 1]) { rect(x - 2, y + s * 9 - 3, x + 2, y + s * 9 + 3, INK, z, 113, g); rect(x - 17, y + s * 13 - 2, x + 17, y + s * 13 + 2, INK, z, 113, g); } poly([[x - 9, y - 4], [x - 9, y + 4], [x - 24, y]], INK, z, 113, g); }
  for (const n of Object.keys(parts)) if (n !== "cube") c.hideAtStart(parts[n]);
  return { hub: h, roll: parts.cube, ball: parts.ball, parts, body, mode: (t, to, from, w) => { alpha(t, G(to), 1, 0, w); alpha(t, G(from), 0, 0, w); }, flip: (t, gr, m, w) => { if (m === "ball" || m === "cube") return; for (const n of ["robot", "spider", "ship", "ufo", "swing"]) if (n === m) turn(t, G(n), h, 180, 0.1, 0, w); } };
}
// a guard: a dark blue cube with a cap; where the way is flown or rolled he rides a small police flyer
function guard(T, x, y, body, i = 0) {
  const { c, Q, hub, alpha, INK } = T, { rect, disk, bar, poly } = Q, z = "T1", zo = 90 + i * 6 - 6, h = hub(x, y, [body]), g = [body, c.group()], fl = [body, c.hideAtStart(c.group())], legs = [body, c.group()], b = "#2f55c8";
  rect(x - 15, y - 15, x + 15, y + 11, INK, z, zo, g); rect(x - 12.5, y - 12.5, x + 12.5, y + 9, b, z, zo + 1, g); rect(x - 12.5, y - 12.5, x + 12.5, y - 7, "#1d357f", z, zo + 2, g); rect(x - 4, y - 1, x + 12.5, y + 6, "#ffd9b0", z, zo + 2, g); for (const e of [1, 8]) rect(x + e, y, x + e + 3, y + 5, INK, z, zo + 3, g); poly([[x + 5, y - 8], [x + 9, y - 5], [x + 5, y - 2], [x + 1, y - 5]], "#ffd45a", z, zo + 3, g);
  rect(x - 16, y + 9, x + 20, y + 13, INK, z, zo + 3, g); rect(x - 13, y + 12, x + 13, y + 21, INK, z, zo + 2, g); rect(x - 10.5, y + 13, x + 10.5, y + 18.5, b, z, zo + 3, g); disk(x + 1, y + 16, 6, 6, "#ffd45a", z, zo + 4, g);
  disk(x, y - 16, 46, 14, INK, z, zo + 4, fl); disk(x, y - 15, 40, 9, "#e8eeff", z, zo + 5, fl); const r = c.group(), u = c.group(); disk(x - 12, y - 11, 8, 7, "#ff4a55", z, zo + 5, [...fl, r]); disk(x + 12, y - 11, 8, 7, "#5a9aff", z, zo + 5, [...fl, u]); void legs; void bar;
  const FL = m => !(m === "cube" || m === "robot"); return { hub: h, roll: null, mode: (t, to, from, w) => { if (FL(to) !== FL(from)) alpha(t, fl[1], FL(to) ? 1 : 0, 0.12, w); }, fly: fl[1] };
}
function cast(T) {
  const { tB, move, alpha, turn, hid, c, on, FX, P } = T, AHEAD = LEV.LEAD, BEHIND = -0.62, fall = tB(205.2);
  // ahead, until he trips; he lies there while the player runs on over him, gets up and comes after
  const body = c.group(), A = follow(T, { t0: 0.3, t1: fall, lead: AHEAD, draw: friend, body, tol: 1.3 }), F = A.fig; turn(fall + 0.02, F.roll, F.hub, 75, 0.22, 2); const up = fall + AHEAD - BEHIND; turn(up - 0.3, F.roll, F.hub, -75, 0.25, 1);
  follow(T, { t0: up, t1: T.tEnd - 0.02, lead: BEHIND, fig: F, body, at: P(fall + AHEAD), tol: 1.3 });
  // the guards: each chase comes in from the left edge, closes up, and falls back again
  let n = 0; const chase = (b0, b1, lags) => lags.forEach((lag, i) => { const g = hid(), t0 = tB(b0) + i * 0.25, t1 = tB(b1), back = 470, q = follow(T, { t0, t1, lead: -lag, draw: (T, x, y, b) => guard(T, x, y, b, i), body: g, tol: 2.6, in: 2.5, back: 1.8 }); n++;
    alpha(t0, g, 1, 0); move(t0 - 0.03, g, -back, 0, 0); move(t0 + 0.05, g, back, 0, 2.4, 3); move(t1 - 1.7, g, -back, 0, 1.6, 2); alpha(t1 - 0.05, g, 0, 0); const m0 = T.path[q.i0].mode; if (m0 !== "cube" && m0 !== "robot") alpha(t0, q.fig.fly, 1, 0); });
  chase(47.2, 92, [0.82, 1.04]); chase(148.4, 192, [0.8, 1.0, 1.18]); chase(224.9, 318, [0.92, 1.1]); void on; void FX; void hid;
  return { fall, n, runs: T.runs };
}
module.exports = { cast, follow, fit, friend, guard };
