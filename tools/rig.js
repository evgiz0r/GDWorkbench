// tools/rig.js -- flat drawings that MOVE as one actor: a body with parts that turn about their joints, walk on, act and leave (Evgeni 2026-12-24 on
// the turning tower: "I want ... more thematic things happening along the whole timeline ... have the deco along the level really doing something").
//   const r = rig(A, L, x, y, { s, flip, z, zo })    A = { Q: brush(), c: effects context, trg, K, xB: beat -> x, xEnd }, L = { g: the group it rides on }
//   r.part("jaw", u, v)     a part that turns about (u, v); r.on("jaw") draws on it, r.on() on the body, r.on("jaw", 5) five orders higher
//   on(..).poly / rect / disk / bar / limb / blob / box      drawn in its own units round (x, y): limb([[u, v, width], ...]) = a neck, a tail, an arm
//   r.turn(part, b, deg, beats, ease)   r.swing(part, deg, beats, b0, b1)   r.move(b, dx, dy, beats, ease, rate)   r.show(b, secs)   r.hide(b, secs)
//   r.swap([a, b], beats, b0, b1)       two or more parts that take turns (wings up / wings down, a flame)
// tools/actors.js has the drawn ones. Every actor is opaque and flat, so its bars and discs may lie over each other.
"use strict";
function rig(A, L, x, y, o = {}) {
  if (L.origin) { x += L.origin[0]; y += L.origin[1]; }   // a stage: (0, 0) is the middle of the view
  const { Q, c, trg, K, xB, xEnd } = A, s = o.s || 1, f = o.flip ? -1 : 1, z = o.z || "B5", zo = o.zo || 30, tint = o.tint || (q => q), body = c.group(), base = [].concat(L.g, body), P = {}, X = u => x + u * s * f, Y = v => y + v * s, at = b => Math.max(3, Math.min(xEnd - 3, xB(b))), secs = (b, n) => +Math.max(0.02, c.tAt(at(b + n)) - c.tAt(at(b))).toFixed(3);
  const R = { body, s, P };
  R.part = (n, u, v) => { const g = c.group(), hub = c.group(); Q.put(211, X(u), Y(v), { groups: [...base, hub], props: { 135: "1" } }); P[n] = { g, hub }; return R; };
  R.on = (n, up = 0) => { const g = n ? [...base, P[n].g] : base, D = {}, k = d => zo + up + (d || 0);
    D.poly = (pts, col, d, op) => { let q = pts.map(p => [X(p[0]), Y(p[1])]); if (f < 0) q = q.reverse(); // GD draws every triangle with soft edges, so the cuts between them show as thin lines: a second copy, cut another way, closes them
      if (q.length > 4 && !(op && op.opacity) && Math.max(...q.map(v => v[1])) - Math.min(...q.map(v => v[1])) > 20) { const m = q.length >> 1; Q.poly(q.slice(m).concat(q.slice(0, m)), tint(col), z, k(d), g); } Q.poly(q, tint(col), z, k(d), g, op); return D; };
    D.rect = (a, b, c2, d2, col, d, op) => { const p = X(a), q = X(c2); Q.rect(Math.min(p, q), Y(b), Math.max(p, q), Y(d2), tint(col), z, k(d), g, op); return D; };
    D.disk = (u, v, w, h, col, d, op) => { Q.disk(X(u), Y(v), w * s, (h || w) * s, tint(col), z, k(d), g, 0, op); return D; };
    D.bar = (a, b, c2, d2, w, col, d, op) => { Q.bar(X(a), Y(b), X(c2), Y(d2), w * s, tint(col), z, k(d), g, op); return D; };
    // a smooth line through the points, thick as it says at each
    D.limb = (pts, col, d, n = 3) => { const C = curve(pts, n, false); for (let i = 0; i < C.length; i++) { const p = C[i], q = C[i + 1]; if (p[2] * s > 3) D.disk(p[0], p[1], p[2], p[2], col, d); if (!q) continue; if (Math.max(p[2], q[2]) * s < 16) { D.bar(p[0], p[1], q[0], q[1], (p[2] + q[2]) / 2, col, d); continue; } const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l / 2, ny = (q[0] - p[0]) / l / 2; D.poly([[p[0] + nx * p[2], p[1] + ny * p[2]], [q[0] + nx * q[2], q[1] + ny * q[2]], [q[0] - nx * q[2], q[1] - ny * q[2]], [p[0] - nx * p[2], p[1] - ny * p[2]]], col, d); } return D; };
    // a round shape through the points
    D.blob = (pts, col, d, n = 3) => D.poly(curve(pts, n, true), col, d);
    D.box = (a, b, c2, d2, r, col, d) => { D.rect(a + r, b, c2 - r, d2, col, d); D.rect(a, b + r, c2, d2 - r, col, d); for (const [u, v] of [[a + r, b + r], [c2 - r, b + r], [a + r, d2 - r], [c2 - r, d2 - r]]) D.disk(u, v, 2 * r, 2 * r, col, d); return D; };
    return D; };
  R.group = n => n ? P[n].g : body;
  R.turn = (n, b, deg, n2, ease = 1) => { trg.push(K.rotate(at(b), P[n].g, deg * f, secs(b, n2), { centre: P[n].hub, ease })); return R; };
  R.swing = (n, deg, n2, b0, b1, ease = 1) => { let d = 1, i = 0; for (let b = b0; b + n2 <= b1 + 1e-6; b += n2, d = -d, i++) R.turn(n, b + 0.02, d * deg * (i ? 2 : 1), n2 - 0.06, ease); return R; };
  R.move = (b, dx, dy, n2, ease = 0, rate = 2) => { trg.push(K.move(at(b), body, dx * f, dy, secs(b, n2), ease, rate)); return R; };
  R.bob = (dy, n2, b0, b1) => { let d = 1; for (let b = b0; b + n2 <= b1 + 1e-6; b += n2, d = -d) R.move(b + 0.03, 0, d * dy, n2 - 0.08, 1); return R; };
  // one part goes its own way; the whole actor rolls over about (0, 0)
  R.shift = (n, b, dx, dy, n2, ease = 0, rate = 2) => { trg.push(K.move(b <= 0 ? -14 : at(b), P[n].g, dx * f, dy, b <= 0 ? 0 : secs(b, n2), ease, rate)); return R; };
  R.roll = (b, deg, n2, ease = 0) => { if (!R.hub) { R.hub = c.group(); Q.put(211, x, y, { groups: [...base, R.hub], props: { 135: "1" } }); } trg.push(K.rotate(at(b), body, deg * f, secs(b, n2), { centre: R.hub, ease })); return R; };
  R.show = (b, sec = 0.4, n) => { trg.push(K.alpha(-16, R.group(n), 0, 0), K.alpha(at(b), R.group(n), 1, sec)); return R; };
  R.hide = (b, sec = 0.4, n) => { trg.push(K.alpha(at(b), R.group(n), 0, sec)); return R; };
  R.fade = (b, v, sec = 0.1, n) => { trg.push(K.alpha(at(b), R.group(n), v, sec)); return R; };
  R.start = (dx, dy) => { trg.push(K.move(-14, body, dx * f, dy, 0, 0)); return R; };
  R.swap = (ns, n2, b0, b1) => { ns.forEach((n, i) => trg.push(K.alpha(-16, P[n].g, i ? 0 : 1, 0))); let i = 0; for (let b = b0; b < b1; b += n2, i++) { const on = ns[(i + 1) % ns.length], off = ns[i % ns.length]; trg.push(K.alpha(at(b), P[on].g, 1, 0), K.alpha(at(b), P[off].g, 0, 0)); } return R; };
  return R;
}
// Catmull-Rom through the points (each [u, v] or [u, v, width]), n steps between two
function curve(pts, n, closed) {
  const m = pts.length, get = i => closed ? pts[(i + m) % m] : pts[Math.max(0, Math.min(m - 1, i))], out = [];
  for (let i = 0; i < (closed ? m : m - 1); i++) { const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((q, j) => 0.5 * (2 * q + (c[j] - a[j]) * t + (2 * a[j] - 5 * q + 4 * c[j] - d[j]) * t * t + (3 * q - a[j] - 3 * c[j] + d[j]) * t * t * t))); } }
  if (!closed) out.push(pts[m - 1].slice()); return out;
}
// small things that go one way over and over (smoke, snow, bubbles): n of them, each T beats long from b0 to b1; draw(D, i) draws one at (0, 0) of its rig
function stream(A, L, q, draw) {
  const { trg, K, xB, xEnd, c } = A; for (let i = 0; i < q.n; i++) { const r = rig(A, L, q.x + (q.wx || 0) * (hash(i, q.seed || 1) - 0.5), q.y + (q.wy || 0) * (hash(i, (q.seed || 1) + 7) - 0.5), q); draw(r.on(), i, hash(i, (q.seed || 1) + 13)); trg.push(K.alpha(-16, r.body, 0, 0));
    for (let b = q.b0 + q.T * i / q.n; b < q.b1; b += q.T) { const x = xB(b), e = xB(b + q.T); if (e > xEnd - 4) break; trg.push(K.alpha(Math.max(3, x), r.body, q.op || 1, 0.12), K.move(Math.max(3, x), r.body, q.dx, q.dy, +(c.tAt(e) - c.tAt(Math.max(3, x)) - 0.06).toFixed(3), 0), K.alpha(xB(b + q.T * 0.8), r.body, 0, +((c.tAt(e) - c.tAt(x)) * 0.17).toFixed(3)), K.move(e - 3, r.body, -q.dx, -q.dy, 0, 0)); } } }
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
// burst(A, L, x, y, r, colour, beat): rays that open in two steps and go out
const burst = (A, L, x, y, r, col, b, zo = 48, n = 12, z = "B5") => { for (let k = n < 12 ? 1 : 0; k < 3; k++) { const g = A.c.group(), r0 = r * [0.12, 0.42, 0.78][k], r1 = r * [0.36, 0.7, 1][k]; for (let i = 0; i < n; i++) { if (!k && i % 2) continue; const a = (i + (k % 2) * 0.5) / n * (2 * Math.PI); A.bar(x + r0 * Math.cos(a), y + r0 * Math.sin(a), x + r1 * Math.cos(a), y + r1 * Math.sin(a), 5 - k, k ? A.mix(col, "#ffffff", 0.3 - 0.15 * k) : "#ffffff", z, zo, [].concat(L.g, g)); } A.trg.push(A.K.alpha(-16, g, 0, 0), A.K.alpha(A.xB(b + k * 0.22), g, 1, 0.04), A.K.alpha(A.xB(b + 0.3 + k * 0.3), g, 0, 0.35)); } };
// AN ACTOR THAT GOES ROUND A TURNING BUILDING (tools/drum.js): it stands on the round wall like everything drawn there, comes round one edge, passes in front and
// goes round the other edge behind the building (Evgeni 2026-12-27: "I would like the animals to go on the tower, not just running from screen side to side").
//   ride(A, D, q, make)   q = { b, v, y, d, b0, b1, back }: b = the beat it is right in front of him, v = its own speed along the wall as a share of his (0 = it hangs
//   there, 1 = beside him, under 0 = it comes towards him), y(X, beat) = its height at column X, d = how far out of the wall (13 = the ledges, 90 = flies round it),
//   b0..b1 = when it may be there. What stands on the wall (d under 30) is seen only while ALL of it is on the wall: its own width is measured, it comes out of the
//   shade and goes back into it, and one wider than WIDE has no copy behind the wall (a T. rex hung half off the tower in real GD, 2026-12-27); make(x, y, back, from, to) draws it with rig(A, { g: [] }, x, y ...) at the (x, y) it is given and returns the rig: once before the wall, once behind it
const WIDE = 70;
// how far an actor drawn at x = 0 reaches to the left and to the right: drawn once, measured, taken away again
function reach(A, make, b0, b1) {
  if (!A.out) return [0, 0]; const n = A.out.length, m = A.trg.length; make(0, 0, 0, b0, b1); let l = 0, r = 0;
  for (const o of A.out.slice(n)) { if (o.props && o.props["135"]) continue; const a = (o.rot || 0) / 57.29578, u = +(o.props && o.props["128"]) || o.sx || 1, v = +(o.props && o.props["129"]) || o.sy || 1, S = o.id === 1764 ? 8 : 30, h = o.id === 1764 ? S * u / 2 : (Math.abs(Math.cos(a)) * u + Math.abs(Math.sin(a)) * v) * S / 2; l = Math.max(l, h - o.x); r = Math.max(r, o.x + h); }
  A.out.length = n; A.trg.length = m; return [l, r];
}
function ride(A, D, q, make) {
  const { trg, K, xB, xEnd, c } = A, d = q.d == null ? 14 : q.d, w = D.of(xB(q.b)), v = q.v || 0, f = xB(q.b), at = b => { const px = xB(b), ax = D.axis(w, px), X = f + v * (px - f), a = (X - ax) / w.R; return { a, ax, x: ax + (w.R + d) * Math.sin(a), y: q.y(X, b) + w.R * D.TILT * (1 - Math.cos(a)) }; };
  const EDGE = Math.asin(Math.min(1, (w.R + 8) / (w.R + Math.max(8, d)))) - 0.18, out = [], step = 0.5, lo = q.b0 == null ? q.b - 14 : q.b0, hi = q.b1 == null ? q.b + 14 : q.b1;
  const [left, right] = d < 30 ? reach(A, make, lo, hi) : [0, 0], wide = left + right > 2 * WIDE, fits = p => p.x - left >= p.ax - w.R - 6 && p.x + right <= p.ax + w.R + 6, dim = d < 30 ? 0.3 : 0.04;
  for (const back of q.back === false || wide ? [0] : [0, 1]) for (const run of back ? [-1, 1] : [0]) {
    // the beats it is on this side of the wall
    const ok = b => { const n = at(b), a = n.a; return !back ? Math.abs(a) <= EDGE && (d >= 30 || fits(n) && fits(at(b + step))) : Math.abs(a) >= EDGE && Math.abs(a) < 2.3 && Math.sign(b - q.b) === run; }, B = []; for (let b = Math.ceil(lo / step) * step; b <= hi; b += step) if (xB(b) > 4 && xB(b) < xEnd - 8 && ok(b)) B.push(b);
    if (B.length < 2) continue; let p = at(B[0]); const b9 = B[B.length - 1] + step, r = make(p.x, p.y, back, B[0], b9); trg.push(K.alpha(-16, r.body, 0, 0), K.alpha(xB(B[0]), r.body, 1, B[0] === Math.ceil(lo / step) * step ? 0.3 : back ? 0.04 : dim), K.alpha(back ? xB(b9) : c.xAt(c.tAt(xB(b9)) - dim + 0.04), r.body, 0, back ? 0.04 : dim)); r.b0 = B[0]; r.b1 = b9; r.back = back;
    for (const b of B) { const n = at(b + step); trg.push(K.move(Math.max(3, xB(b)), r.body, +(n.x - p.x).toFixed(3), +(n.y - p.y).toFixed(3), +(c.tAt(xB(b + step)) - c.tAt(xB(b))).toFixed(3), 0)); p = n; }
    out.push(r); }
  return out;
}
module.exports = { ride, rig, curve, stream, hash, burst };
