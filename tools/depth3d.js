// tools/depth3d.js -- 3D-style gameplay on a table, the recipe as code (DEPTH3D.md). Evgeni 2026-11-29: "where the view is
// from a constant direction, but the path is clear and visible, and maybe marked" (his sketch: a table seen from above at an
// angle, a dashed path running diagonally along it, the cube jumping a pyramid on it); "its like 3ddash in a way... but on a
// table and more controls".
//
//   const D3 = require("./depth3d.js");
//   const st = D3.station({ t: [t0, t1], path: [[t, u, v], ...], table: {...}, follow, xOfT, tOfX, objects });
//   D3.check(st)        -> [{level: "FAIL" | "WARN", what}]    the readability rules, before anything is built
//   D3.build(st, ctx)   -> objects                              the drawing + triggers (ctx = tools/effects.js context)
//   node tools/depth3d.js check <level.gdlvl | spec.json>       the rules on a level's depth stations (after make)
//
// THE MODEL. The real run stays a plain 2D GD run, hidden under a cover: the player's x and y and the real objects decide
// everything. The 3D is a drawing of that run in a fixed ISOMETRIC view (no perspective: the size never changes, top is
// always top). A table lies in the view; a point on it is (u along the table, v across it, h up), drawn at
//   S(u, v, h) = corner + u U + v V + (0, h),   U = (cos 25, sin 25) up-right along the table, V = (cos 35, -sin 35) toward you.
// The path is a list of keys [t, u, v] (level seconds -> a place on the table), straight between keys. The drawn cube walks it
// (move triggers, one per leg) and is lifted by the real player's height times LIFT (lock to player y). Every real object of
// the station gets a stand-in where the path is when the player reaches it: spike -> pyramid, block -> a box as high as the
// block x LIFT, orb -> a ring floating at its height x LIFT, pad -> a glowing plate. So jumping the pyramid IS jumping the spike.
// The table is locked to the camera. follow f (0..0.9): the view follows the cube along the table -- each leg moves the table
// back by f of the cube's move and the cube on by 1 - f, so the cube walks fast on the table (100+ u/s) while it stays on the
// screen; the view's direction never changes (3Dash-like). f 0 = the view stands still (only ~6 s of slow path fit).
//
// THE RULES (check(); also Evgeni's notes on the cinema table v1-v4: "the path is not defined", "the angle is too steep, cant
// tell where i am", "cant tell what is top and what is bot"):
//   1  the path is drawn and marked: a light lane, a dashed centre line, an arrow at the start, a tick before each hazard;
//   2  forward is always to the right: every leg goes right on screen, at most 40 degrees off level;
//   3  the cube stays in view: its screen spot inside the camera's safe frame the whole station (y 80+: GD's ground draws
//      over everything under ~y 0 and would cut the table under the cube), at one height (drift <= 45 units);
//   4  a jump reads as a jump over: the cube moves at least 100 units a second along the table at every hazard (Evgeni on the
//      first lab at ~46: "too slow, i cant time the jumps ... the visuals still stacked too close together per block");
//   5  turns away from hazards: no key within 0.45 s of a hazard, orb or pad;
//   6  the path stays on the table (u, v inside it, 12 units in);
//   7  every real object in the station has a stand-in (a kind with no drawing is a FAIL: an invisible hazard is unfair);
//   8  nothing of the 2D level shows (the scene: coverGaps over the stations and the start cover);
//   9  a settle: no hazard, orb or pad in the first second after a scene starts (a joined one also arrives early, gated).
//  10  a thing that falls onto the path is down FALL_LEAD s before the cube gets there, and lands in view;
//  11  nothing nearer the camera hides the path (Evgeni 2026-11-30, his sofa sketch: "we play infront of it and not behind ...
//      items in or outside dont block the intended path view (too much)"): every prop box nearer than the path (larger v) is
//      projected; where its screen shape covers the cube, its jump arc or the path's next AHEAD_VIEW s, that is a FAIL over a
//      thing to jump or take (or 0.3 s+ in a row), else a WARN. Boxes come from the station's props (closet, shelf, tv) and
//      `occluders: [{name, u0, u1, v0, v1, h0, h1}]` for any other drawing.
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), SV = require("./svg2gd.js");
const GD = require("../lib/gd.js"); require("../lib/objects.js");
const T = FX.T, O = (id, x, y, o) => K.obj(id, x, y, o);
const V1X = 311.58;                                                   // units a second at 1x
const d2r = Math.PI / 180, U = [Math.cos(25 * d2r), Math.sin(25 * d2r)], V = [Math.cos(35 * d2r), -Math.sin(35 * d2r)];
const RULES = { maxAngle: 40, frame: { x0: -190, x1: 340, y0: 0, y1: 205 }, minSpeed: 100, bendGap: 0.45, inset: 12, settle: 1.0, drift: 45 };
// v6 (Evgeni on v5: "the landing on the spike is still a bit wierd ... the jump curve is not big enough to tell exactly where you
// land"): 0.6 -> 0.9, and the shadow shrinks while the cube is up (build), so height and landing spot read apart
// v7d (Evgeni on v7c: "can we jump even more, like 1.5 distance of now"): 0.9 -> 1.35
const LIFT = 1.35;
const LOCK_CALM = 0.35;   // s of ground ahead of a lock to player y: a press that early still finds it on the ground (round 26)

function kindOf(o) {
  if (o.id === 1612 || o.id === 1613) return null;
  const inf = GD.objInfo ? GD.objInfo(o.id) : require("../lib/objects.js").objInfo(o.id), k = inf.kind;
  if (inf.coin || o.id === 142 || o.id === 1329) return "coin";   // a coin: drawn as a shiny 3D coin (tools/coinkit.js)
  return ["hazard", "solid", "orb", "pad"].includes(k) ? k : ["decoration", "trigger", "mode", "speed", "gravity", "mirror"].includes(k) ? null : k;   // portals: machinery, under the cover
}

function station(o) {
  const path = o.path.slice().sort((a, b) => a[0] - b[0]);
  const at = t => { if (t <= path[0][0]) return [path[0][1], path[0][2]];
    for (let i = 1; i < path.length; i++) if (t <= path[i][0]) { const [ta, ua, va] = path[i - 1], [tb, ub, vb] = path[i], f = (t - ta) / (tb - ta); return [ua + (ub - ua) * f, va + (vb - va) * f]; }
    const l = path[path.length - 1]; return [l[1], l[2]]; };
  const tb = Object.assign({ Lu: 460, Lv: 150, x: -170, y: 70, legs: 70, thick: 10 }, o.table || {});
  const S = (u, v, h = 0) => [tb.x + u * U[0] + v * V[0], tb.y + u * U[1] + v * V[1] + h];
  const [t0, t1] = o.t, xa = o.xOfT(t0), xb = o.xOfT(t1);
  const real = (o.objects || []).filter(q => q.x >= xa - 5 && q.x <= xb + 5).map(q => ({ o: q, kind: kindOf(q) })).filter(r => r.kind);
  const tL = o.tL != null ? o.tL : t0 - 0.5;                          // the locks start here (fade in; a joined station: the hand-over)
  // the cube's place on the screen, relative to where the camera was at tL: the view takes f of its moves along the table
  // followY (default 1): the view also takes this share of the path's climb on the screen, so the cube keeps its height
  // (Evgeni on v3: "the gameplay slowly goes up and away off screen" -- with x-only follow the iso path rose ~90 units)
  const f = o.follow || 0, fy = o.followY != null ? o.followY : 1, p0 = S(...at(tL));
  const screen = t => { const p = S(...at(t)); return [p0[0] + (1 - f) * (p[0] - p0[0]), p0[1] + (1 - fy) * (p[1] - p0[1])]; };
  const onTable = t => S(...at(t));
  return Object.assign({ follow: 0, lift: LIFT }, o, { path, at, tb, S, screen, onTable, real, tL });
}

// the hazards that fall onto the path (station option fall: { t, secs, from: [dv, dh], window: [a, b] }): [{ r, ts, td, lands }]
const FALL_SECS = 0.42, FALL_LEAD = 1.0;
function fallersOf(st) {
  const fl = st.fall, out = []; if (!fl) return out;
  const win = fl.window || [1.4, 4.2]; let k = 0;
  for (const r of st.real) { if (r.kind !== "hazard") continue; const ts = st.tOfX(r.o.x); if (ts < fl.t + win[0] || ts > fl.t + win[1]) continue;
    const td = fl.t + 0.12 * k++; out.push({ r, ts, td, lands: td + (fl.secs || FALL_SECS) }); }
  return out;
}


// rule 11: prop boxes [{name, u0, u1, v0, v1, h0, h1}] of a station (its props + o.occluders), in table coordinates
const AHEAD_VIEW = 2.0, ARC = 75;                                       // s of path ahead that must show; the jump arc's height (units on the table)
function occludersOf(st) {
  const out = (st.occluders || []).slice(), p = st.props || {}, floorH = -((st.tb.thick || 10) + (st.tb.legs || 70));
  if (p.closet) { const c = p.closet; out.push({ name: "closet", u0: c.u0, u1: c.u1, v0: c.v0 != null ? c.v0 : -46, v1: c.v1 != null ? c.v1 : -18, h0: floorH, h1: floorH + (c.h || 250) }); }
  if (p.shelf) { const c = p.shelf, v0 = c.v != null ? c.v - 8 : -86; out.push({ name: "shelf", u0: c.u0, u1: c.u1, v0, v1: v0 + 16, h0: (c.h || 120) - 22, h1: c.h || 120 }); }
  if (p.tv) { const c = p.tv; out.push({ name: "tv", u0: c.u, u1: c.u + (c.d || 16), v0: c.v0, v1: c.v1, h0: 0, h1: c.h1 || 130 }); }
  return out;
}
function hull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = []; for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function inHull(h, [x, y], pad = 0) {                                   // inside, pad units in from every edge
  for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1;
    if ((ex * (y - a[1]) - ey * (x - a[0])) / L < pad) return false; }
  return true;
}
// -> [{name, from, to, over}] the stretches where a nearer box covers what the player must see
function hidden(st) {
  const res = [], [t0, t1] = st.t, things = st.real.filter(r => r.kind !== "solid").map(r => ({ t: st.tOfX(r.o.x), kind: r.kind }));
  for (const b of occludersOf(st)) {
    const sh = hull([b.u0, b.u1].flatMap(u => [b.v0, b.v1].flatMap(v => [b.h0, b.h1].map(h => st.S(u, v, h)))));
    let run = null; const close = t => { if (run) { res.push(Object.assign(run, { to: +t.toFixed(2) })); run = null; } };
    for (let t = Math.max(st.tL, t0); t <= t1; t += 0.05) {
      let hit = null;
      for (let ta = t; ta <= Math.min(t1, t + AHEAD_VIEW) && !hit; ta += 0.1) { const [u, v] = st.at(ta);
        if (b.v0 <= v) continue;                                          // the box is behind (or level with) the path here: drawn behind
        for (const h of [0, ARC * 0.5, ARC]) if (inHull(sh, st.S(u, v, h), 6)) { hit = ta; break; } }
      if (hit == null) { close(t); continue; }
      const over = things.find(q => Math.abs(q.t - hit) < 0.25);
      if (!run) run = { name: b.name, from: +t.toFixed(2), over: null };
      if (over && !run.over) run.over = `${over.kind} at ${over.t.toFixed(2)} s`;
    }
    close(t1);
  }
  return res;
}

function check(st) {
  const out = [], f = (level, what) => out.push({ level, what }), { path, tb } = st, [t0, t1] = st.t;
  for (let i = 1; i < path.length; i++) {
    const a = st.onTable(path[i - 1][0]), b = st.onTable(path[i][0]), sx = b[0] - a[0], ang = Math.atan2(b[1] - a[1], sx) / d2r;
    if (sx <= 0) f("FAIL", `rule 2: leg ${path[i - 1][0]}-${path[i][0]} s goes left on screen`);
    else if (Math.abs(ang) > RULES.maxAngle) f("FAIL", `rule 2: leg ${path[i - 1][0]}-${path[i][0]} s is ${Math.abs(ang).toFixed(0)} degrees off level (> ${RULES.maxAngle})`);
  }
  for (let t = st.tL; t <= t1 + 0.3; t += 0.1) { const [x, y] = st.screen(t), F = RULES.frame;
    if (x < F.x0 || x > F.x1 || y < F.y0 || y > F.y1) { f("FAIL", `rule 3: at ${t.toFixed(1)} s the cube is at (${x.toFixed(0)}, ${y.toFixed(0)}) on screen, outside the frame`); break; } }
  { let lo = 1e9, hi = -1e9; for (let t = st.tL; t <= t1; t += 0.1) { const y = st.screen(t)[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (hi - lo > RULES.drift) f("FAIL", `rule 3: the cube drifts ${(hi - lo).toFixed(0)} units up or down the screen over the station (> ${RULES.drift}): the view must follow the climb (followY)`); }
  for (const [t, u, v] of path) if (u < RULES.inset || u > tb.Lu - RULES.inset || v < RULES.inset || v > tb.Lv - RULES.inset) f("FAIL", `rule 6: the path at ${t} s (u ${u}, v ${v}) is off the table`);
  for (const r of st.real) {
    if (!["hazard", "solid", "orb", "pad", "coin"].includes(r.kind)) { f("FAIL", `rule 7: no stand-in for ${r.kind} ${r.o.id} at x ${r.o.x}`); continue; }
    if (r.kind === "solid" || r.kind === "coin") continue;
    const ts = st.tOfX(r.o.x), a = st.onTable(ts - 0.05), b = st.onTable(ts + 0.05), sp = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1;
    if (r.kind === "hazard" && sp < RULES.minSpeed) f("FAIL", `rule 4: at the spike ${ts.toFixed(2)} s the cube moves ${sp.toFixed(0)} u/s on the table (< ${RULES.minSpeed}): a hop in place`);
    for (const [tk] of path.slice(1, -1)) if (Math.abs(tk - ts) < RULES.bendGap) f("FAIL", `rule 5: a turn at ${tk} s is ${Math.abs(tk - ts).toFixed(2)} s from the ${r.kind} at ${ts.toFixed(2)} s`);
  }
  // rule 9 (Evgeni: "that small delay gives the adjusting for the new gameplay"): nothing to do in the first second on the table
  const first = st.real.filter(r => r.kind !== "solid").map(r => st.tOfX(r.o.x)).sort((a, b) => a - b)[0];
  if (first != null && first - st.tL < RULES.settle) f("FAIL", `rule 9: the first ${st.real.find(r => st.tOfX(r.o.x) === first).kind} comes ${(first - st.tL).toFixed(2)} s after the scene starts (< ${RULES.settle} s to settle)`);
  // rule 10 (Evgeni's priorities 2026-11-29: "no hiding of gameplay that i need"): a thing that falls onto the path is down
  // FALL_LEAD s before the cube gets there, and it lands where it can be seen (inside the frame when it lands)
  for (const F of fallersOf(st)) {
    if (F.ts - F.lands < FALL_LEAD) f("FAIL", `rule 10: the hazard falling at ${F.td.toFixed(2)} s is down only ${(F.ts - F.lands).toFixed(2)} s before the cube reaches it (< ${FALL_LEAD})`);
    const c = st.screen(F.lands), a = st.onTable(F.lands), b = st.onTable(F.ts), x = c[0] + b[0] - a[0], y = c[1] + b[1] - a[1], Fr = RULES.frame;
    if (x > Fr.x1 + 120 || y > Fr.y1 + 60) f("FAIL", `rule 10: the hazard falling at ${F.td.toFixed(2)} s lands out of view (${x.toFixed(0)}, ${y.toFixed(0)})`);
  }
  // GD holds the camera at x 15 for ~0.65 s on the FIRST attempt after entering a level (later attempts start it at -178;
  // all agree from 0.75 s: probe logs of Evgeni's 8 attempts on the first lab, which locked its scene at 0.1 s -- "the first
  // attempt is offscreen and dies"). A lock to the camera before then keeps that ~193-unit offset for the whole station.
  for (const H of hidden(st)) f(H.over || H.to - H.from >= 0.3 ? "FAIL" : "WARN", `rule 11: the ${H.name} is in front of the path ${H.from}-${H.to} s${H.over ? ", over the " + H.over : ""}: play goes in front of big things, never behind`);
  if (st.tL < 1.2) f("FAIL", `rule 3: the scene locks to the camera at ${st.tL.toFixed(2)} s, in the level's first 1.2 s: GD's first-attempt camera puts it off screen (start the station at 1.7 s or later)`);
  return out;
}

// a convex polygon (screen points, y up) -> GD right triangles (693)
// GD stops drawing an object once its CENTRE leaves the screen (plus a margin), whatever its size: a 1000-unit triangle of the
// table top vanished while half of it was still in view, and the rest of the table showed as a big bare triangle (Evgeni on
// v2: "the table is wrapped in some cases"). So every triangle is cut until no edge is longer than MAX_EDGE.
const MAX_EDGE = 90;
function splitTri(tri, out) {
  const L = [0, 1, 2].map(i => Math.hypot(tri[(i + 1) % 3][0] - tri[i][0], tri[(i + 1) % 3][1] - tri[i][1]));
  const i = L.indexOf(Math.max(...L));
  if (L[i] <= MAX_EDGE) { out.push(tri); return out; }
  const a = tri[i], b = tri[(i + 1) % 3], c = tri[(i + 2) % 3], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  splitTri([a, m, c], out); splitTri([m, b, c], out); return out;
}
function poly(pts, ch, z, zo, groups) {
  const r = [];
  for (let i = 1; i + 1 < pts.length; i++) for (const tri of splitTri([pts[0], pts[i], pts[i + 1]], []))
    for (const t of SV.triToRight(tri.map(([x, y]) => [x, -y]), null, 1, 0.6))
      r.push(O(693, t.x, -t.y, { ch, z, zo, sx: t.w / 30, sy: t.h / 30, rot: ((t.rot % 360) + 360) % 360, flipX: !!t.fx, groups }));
  return r;
}
// a solid backing under a polygon's triangles (Evgeni 2026-12-02, HouseAdventure's sofa in GD: "wierd artifacts on the sofa and
// i see the ball behind the sofa"): GD draws each 693 with soft edges, so the seams between the right triangles of one face
// let what is behind show through as thin streaks -- the ball rolling behind the sofa's back, the darker faces under it. The
// viewer fills a polygon exactly and shows none of it. under() lays horizontal strips of 211 in the same colour INSIDE the
// polygon (inscribed: each strip spans what the face covers at both its top and its bottom, inset 1 unit), overlapping each
// other by a unit, so every seam has the face's own colour behind it. Strips are SH units high, pieces at most MAX_EDGE wide.
// pts: screen points (y up), convex. Returns [] for a face too thin to need it.
const SH = 12;
function under(pts, ch, z, zo, groups) {
  const ys = pts.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), r = [];
  if (y1 - y0 < 6) return r;
  const span = y => { let l = Infinity, h = -Infinity;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] - y) * (b[1] - y) > 0) continue; if (a[1] === b[1]) { l = Math.min(l, a[0], b[0]); h = Math.max(h, a[0], b[0]); continue; }
      const x = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); l = Math.min(l, x); h = Math.max(h, x); }
    return [l, h]; };
  const n = Math.max(1, Math.ceil((y1 - y0 - 2) / SH)), sh = (y1 - y0 - 2) / n;
  for (let j = 0; j < n; j++) { const ya = y0 + 1 + j * sh, yb = ya + sh, A = span(ya), B = span(yb), l = Math.max(A[0], B[0]) + 1, h = Math.min(A[1], B[1]) - 1;
    if (!(h - l > 4)) continue;
    const m = Math.max(1, Math.ceil((h - l) / MAX_EDGE)), w = (h - l) / m;
    for (let i = 0; i < m; i++) r.push(O(211, l + w * (i + 0.5), (ya + yb) / 2, { ch, z, zo, sx: (w + 1) / 30, sy: (sh + 1) / 30, groups })); }
  return r;
}
// tiles of 211 (no piece bigger than MAX_EDGE, for the same reason) over [x0, x1] x [y0, y1]
// (exact: the pieces fit [x0, x1] x [y0, y1]; until 2026-11-30 the last row and column overshot by up to 84 units, which
// put GDLM 90's TV bezel 50 units into the screen hole and hid the ship on the floor -- Evgeni: "the screen not showing
// properly the whole gameplay")
function tiles(x0, x1, y0, y1, ch, z, zo, groups, lap = 0.3) {   // lap: overlap; 0 for tiles that fade (overlaps show as a dark grid at partial alpha)
  const r = [], s = 84, nx = Math.max(1, Math.ceil((x1 - x0) / s - 1e-9)), ny = Math.max(1, Math.ceil((y1 - y0) / s - 1e-9)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) r.push(O(211, x0 + w * (i + 0.5), y0 + h * (j + 0.5), { ch, z, zo, sx: (w + lap) / 30, sy: (h + lap) / 30, groups }));
  return r;
}

// a box on the table: base = 4 table points [u, v] (convex, in order), height h; faces toward you drawn over the far ones
function prism(st, base, h, h0, cols, z, zo, groups, dx = 0) {
  const P = (u, v, hh) => { const p = st.S(u, v, hh); return [p[0] + dx, p[1]]; }, out = [];
  const front = [], back = [];
  for (let i = 0; i < base.length; i++) { const a = base[i], b = base[(i + 1) % base.length];
    const face = [P(a[0], a[1], h0), P(b[0], b[1], h0), P(b[0], b[1], h0 + h), P(a[0], a[1], h0 + h)];
    // outward normal on the table, then on the screen: pointing down = a face toward you
    const cx = base.reduce((s, q) => s + q[0], 0) / base.length, cv = base.reduce((s, q) => s + q[1], 0) / base.length;
    let nu = (b[1] - a[1]), nv = -(b[0] - a[0]); const mu = (a[0] + b[0]) / 2 - cx, mv = (a[1] + b[1]) / 2 - cv; if (nu * mu + nv * mv < 0) { nu = -nu; nv = -nv; }
    const sy = nu * U[1] + nv * V[1], sxn = nu * U[0] + nv * V[0];
    (sy < 0 ? front : back).push({ face, lit: sxn < 0 });
  }
  for (const b of back) out.push(...poly(b.face, cols.side, z, zo, groups));
  for (const fr of front) out.push(...poly(fr.face, fr.lit ? cols.front : cols.side, z, zo + 1, groups));
  if (h > 0.5 || cols.top) out.push(...poly(base.map(([u, v]) => P(u, v, h0 + h)), cols.top, z, zo + 2, groups));
  return out;
}

const ROLL_FRAMES = 6, ROLL_DPS = 430;
// the path's direction (unit, table coords) at time t
function dirAt(st, t) { const a = st.at(t - 0.05), b = st.at(t + 0.05), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
const YAW_STEPS = 2, YAW_SECS = 0.12;
// every heading the cube shows (one per leg, YAW_STEPS between legs that turn) and its pose over time: [t, heading, frame]
// sampled every third of a roll step, from the station's lock to its end; in the air the frame runs at ROLL_DPS from take-off
// and the cube lands square (frame 0)
function cubePoses(st) {
  const P = st.path, hd = [], legOf = [], ang = d => Math.atan2(d[1], d[0]);
  for (let i = 1; i < P.length; i++) { const du = P[i][1] - P[i - 1][1], dv = P[i][2] - P[i - 1][2], L = Math.hypot(du, dv) || 1; legOf.push(hd.length); hd.push([du / L, dv / L]); }
  const bends = [];                                                   // [t, from set, to set, [in-between sets]]
  for (let i = 1; i < legOf.length; i++) { const a = hd[legOf[i - 1]], b = hd[legOf[i]], da = ang(b) - ang(a); if (Math.abs(da) < 1e-3) continue;
    const mid = []; for (let k = 1; k <= YAW_STEPS; k++) { const th = ang(a) + da * k / (YAW_STEPS + 1); mid.push(hd.length); hd.push([Math.cos(th), Math.sin(th)]); }
    bends.push([P[i][0], legOf[i - 1], legOf[i], mid]); }
  const leg = t => { for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return legOf[i - 1]; return legOf[legOf.length - 1]; };
  const setAt = t => { for (const [tb, , , mid] of bends) if (Math.abs(t - tb) < YAW_SECS / 2) { const k = Math.min(mid.length - 1, Math.floor((t - tb + YAW_SECS / 2) / YAW_SECS * mid.length)); return mid[k]; } return leg(t); };
  const step = 90 / ROLL_FRAMES / ROLL_DPS, [t0, t1] = st.t, air = (st.air || []).filter(([a, b]) => b > st.tL && a < t1 + 0.5);
  const sched = []; let rolls = 0;
  for (let t = st.tL; t <= t1 + 0.3; t += step / 3) {
    const sp = air.find(([a, b]) => t >= a && t < b), si = setAt(t), inMid = !legOf.includes(si);
    const k = sp && !inMid ? Math.floor((t - sp[0]) / step) % ROLL_FRAMES : 0;
    sched.push([t, si, k]);
  }
  rolls = air.length;
  return { headings: hd, schedule: sched, rolls };
}
// the flipbook: ROLL_FRAMES views of a cube (half side e, centre (u, v, e)) rolled forward along d by k x 90 / ROLL_FRAMES
// degrees; faces lit by their normal (top light, the face toward you mid, the rest dark) and the icon's eye on the face that
// looks at you (it turns with the roll, as the icon's face does in GD)
function rollFrames(stw, u, v, e, d, c) {
  const n = [-d[1], d[0]];                                            // the roll axis, across the path
  const up = [0, 0, 1], D3v = [d[0], d[1], 0], N3 = [n[0], n[1], 0];
  // toward the viewer in (u, v, h): the direction the projection flattens, signed so the top shows
  const w = [V[0], -U[0], -(V[0] * U[1] - U[0] * V[1])]; if (w[2] < 0) { w[0] = -w[0]; w[1] = -w[1]; w[2] = -w[2]; }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const out = [];
  for (let k = 0; k < ROLL_FRAMES; k++) {
    const th = k * (Math.PI / 2) / ROLL_FRAMES, co = Math.cos(th), si = Math.sin(th);
    // a point (a along d, b along n, z up) of the unrolled cube -> rolled -> (u, v, h)
    const R = (a, b, z) => { const a2 = a * co + z * si, z2 = -a * si + z * co; return [u + a2 * d[0] + b * n[0], v + a2 * d[1] + b * n[1], e + z2]; };
    const Rn = (a, b, z) => { const a2 = a * co + z * si, z2 = -a * si + z * co; return [a2 * d[0] + b * n[0], a2 * d[1] + b * n[1], z2]; };
    const P = q => stw.S(q[0], q[1], q[2]), objs = [];
    // faces as (normal in a,b,z) + 4 corners
    const F = [[[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]],
      [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]]],
      [[0, 1, 0], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]];
    const hull = [];
    for (const [nm, cs] of F) {
      const N = Rn(...nm); if (dot(N, w) <= 1e-6) continue;
      const pts = cs.map(([a, b, z]) => P(R(a * e, b * e, z * e))); hull.push(...pts);
      const chn = N[2] > 0.6 ? c.cube.top : Math.abs(dot(N, N3)) > 0.6 ? c.cube.front : c.cube.side;
      objs.push(...poly(pts, chn, "T3", 2, []));
      if (Math.abs(nm[1]) === 1 && dot(N, w) > 0) {                   // the eye on the face toward you
        for (const [k2, ch2, zo] of [[0.55, c.dark, 4], [0.3, c.eye, 5]]) objs.push(...poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, z]) => P(R(a * e * k2, nm[1] * e, z * e * k2))), ch2, "T3", zo, []));
      }
    }
    // an outline: the convex hull of the visible corners, a little larger, dark, behind the faces
    const hc = convexHull(hull), mx = hc.reduce((s2, p) => s2 + p[0], 0) / hc.length, my = hc.reduce((s2, p) => s2 + p[1], 0) / hc.length;
    objs.push(...poly(hc.map(([x, y]) => [mx + (x - mx) * 1.1, my + (y - my) * 1.1]), c.dark, "T3", 0, []));
    for (const o of objs) o.props = o.props || {};
    out.push(objs);
  }
  return out;
}
function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}

// the table's screen velocity (units a second) at time t: what the follow takes off the cube's own motion
const GLIDE_OUT = 3, SHADOW_MIN = 0.15;
function tableVel(st, t) {
  const a = st.S(...st.at(t - 0.05)), b = st.S(...st.at(t)), fo = st.follow || 0, fy = st.followY != null ? st.followY : 1;
  return [-fo * (b[0] - a[0]) / 0.05, -fy * (b[1] - a[1]) / 0.05];
}
function build(st, ctx, o = {}) {
  const out = [], add = a => { for (const x of a) out.push(x); }, { xOfT, tOfX, tb } = st, [t0, t1] = st.t;
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  const pal = Object.assign({ room: [28, 22, 34], wall: [40, 32, 46], top: [176, 122, 70], grain: [156, 104, 58], edge: [214, 168, 112], front: [128, 84, 46], side: [96, 60, 32], leg: [82, 52, 28], legSide: [56, 34, 18],
    lane: [204, 156, 100], dash: [252, 244, 220], mark: [255, 120, 70] }, (require("./depththeme.js").get(o.theme) || {}).pal || {}, o.pal || {});
  const ch = {}; for (const [k, v] of Object.entries(pal)) ch[k] = C(v);
  ch.dark = C([16, 12, 18]); ch.kill = C([235, 40, 40]); ch.core = C([0, 0, 0], 0.7); ch.shade = C([0, 0, 0], 0.4);
  const cc = o.cube || {}; const cube = { top: C(cc.top || [160, 255, 60]), front: C(cc.front || [110, 210, 10]), side: C(cc.side || [62, 128, 0]) }, eye = C(cc.eye || [0, 240, 255]);
  const spk = { top: C([60, 60, 72]), front: C([236, 236, 246]), side: C([70, 70, 84]) }, box = { top: C([120, 110, 160]), front: C([80, 72, 118]), side: C([56, 50, 86]) };
  const orb = C([255, 220, 40]), orbIn = C([120, 80, 10]), pad = { top: C([255, 230, 60]), front: C([200, 160, 20]), side: C([160, 120, 10]) };
  // a joined station arrives EARLY (Evgeni: "when there is a new place where we come out and its not clear, we should give some
  // indication. usually its moving the camera early to that location, and marking where the gameplay will begin"): its table
  // slides in over `preview` s before the hand-over, a start gate on it blinking where the cube will step on
  // v5 (Evgeni on v4: "the transition between the tables was pretty weak, they like merged for a second"; "if the table would
  // approach its location slowly during the previous part"; "so the transitions are not jumpy 'poof next phase'"): the new
  // table rides along with the old one's scroll for `preview` (3) s while gliding in from below-right, easing out onto its
  // dock end to end with the old table; the old one keeps scrolling away after the hand-over (GLIDE_OUT s) and fades
  const pre = o.joinIn ? (o.preview != null ? o.preview : 3) : 0;
  const xL = xOfT(st.tL - pre), xH = xOfT(st.tL), xOut = xOfT(t1 + 0.1), place = (q) => [q[0] + xL, q[1]];
  const gT = ctx.hideAtStart(ctx.group()), gCv = ctx.hideAtStart(ctx.group()), gCube = ctx.hideAtStart(ctx.group()), gSh = ctx.hideAtStart(ctx.group());
  // the real orbs and pads stay in the run but are never drawn (Evgeni 2026-12-03, HouseAdventure: "some yellow pad not hidden
  // just flashing in the screen" -- make.js's play-on-top lift had put the real pads over the cover): a group at alpha 0 from the
  // first tick; their stand-ins are what the player sees (tools/playtop.js skips never-drawn objects, throughCover checks)
  const gReal = ctx.hideAtStart(ctx.group());
  for (const r of st.real) if (r.kind === "orb" || r.kind === "pad") { const q = r.o; q.props = q.props || {};
    const gs = String(q.props[57] || "").split(".").filter(Boolean); if (!gs.includes(String(gReal))) gs.push(String(gReal)); q.props[57] = gs.join("."); }
  const Sx = (u, v, h = 0) => place(st.S(u, v, h));
  const W = st.S.bind(null), Sw = (u, v, h) => { const p = W(u, v, h); return [p[0] + xL, p[1]]; };
  const stw = Object.assign({}, st, { S: Sw });                       // the station drawn at world x (xL = the camera then)

  // the room (covers the flat level; locked to the camera with no pan) and a far wall
  add([O(211, xL + 100, 70, { ch: ch.room, z: "T2", zo: -30, sx: 36, sy: 18, groups: [gCv] }), O(211, xL + 100, 250, { ch: ch.wall, z: "T2", zo: -29, sx: 36, sy: 3, groups: [gCv] })]);
  // the table: legs, top, its edge faces, grain along it
  const Lu = tb.Lu, Lv = tb.Lv;
  // four legs as square posts (Evgeni 2026-12-04 on HouseAdventure: "the table is missing a leg"; the far-left one was never
  // drawn and the rest were flat strips): far legs first, each a prism lit like the table, its top hidden under the table
  for (const [u, v] of [[8, 8], [Lu - 8, 8], [8, Lv - 8], [Lu - 8, Lv - 8]])
    add(prism(stw, [[u - 4, v - 4], [u + 4, v - 4], [u + 4, v + 4], [u - 4, v + 4]], tb.legs, -tb.thick - tb.legs, { front: ch.leg, side: ch.legSide || ch.leg }, "T2", v < Lv / 2 ? -24 : -22, [gT]));
  // an apron under the top between the legs (Evgeni 2026-12-04: "a bit more details" in the 3D): a rail set 6 in from the edges
  add(prism(stw, [[6, 6], [Lu - 6, 6], [Lu - 6, Lv - 6], [6, Lv - 6]], 9, -tb.thick - 9, { front: ch.leg, side: ch.legSide || ch.leg }, "T2", -21, [gT]));
  add(prism(stw, [[0, 0], [Lu, 0], [Lu, Lv], [0, Lv]], tb.thick, -tb.thick, { top: ch.top, front: ch.front, side: ch.side }, "T2", -20, [gT]));
  for (const v of [Lv * 0.2, Lv * 0.8]) add(poly([Sw(4, v - 0.6), Sw(Lu - 4, v - 0.6), Sw(Lu - 4, v + 0.6), Sw(4, v + 0.6)], ch.grain, "T2", -16, [gT]));
  add(poly([Sw(0, 0), Sw(Lu, 0), Sw(Lu, 1.6), Sw(0, 1.6)], ch.edge, "T2", -16, [gT]));
  // rule 1: the path -- a light lane, a dashed centre line, an arrow at the start, a tick before each hazard
  const P = st.path, lw = o.lane || 16;
  for (let i = 1; i < P.length; i++) {
    const [ta, ua, va] = P[i - 1], [tb2, ub, vb] = P[i], L = Math.hypot(ub - ua, vb - va), du = (ub - ua) / L, dv = (vb - va) / L, nu = -dv, nv = du;
    const e0 = i === 1 ? 0 : lw / 2, e1 = i === P.length - 1 ? 0 : lw / 2;     // overlap at the turns
    add(poly([Sw(ua - du * e0 + nu * lw / 2, va - dv * e0 + nv * lw / 2), Sw(ub + du * e1 + nu * lw / 2, vb + dv * e1 + nv * lw / 2), Sw(ub + du * e1 - nu * lw / 2, vb + dv * e1 - nv * lw / 2), Sw(ua - du * e0 - nu * lw / 2, va - dv * e0 - nv * lw / 2)], ch.lane, "T2", -14, [gT]));
    for (let s = 3; s + 7 < L; s += 14) { const a = [ua + du * s, va + dv * s], b = [ua + du * (s + 7), va + dv * (s + 7)];
      add(poly([Sw(a[0] + nu * 1.3, a[1] + nv * 1.3), Sw(b[0] + nu * 1.3, b[1] + nv * 1.3), Sw(b[0] - nu * 1.3, b[1] - nv * 1.3), Sw(a[0] - nu * 1.3, a[1] - nv * 1.3)], ch.dash, "T2", -13, [gT])); }
    void ta; void tb2;
  }
  { const [, u0, v0] = P[0], [, u1, v1] = P[1], L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L, nu = -dv, nv = du;
    add(poly([Sw(u0 - du * 12 + nu * 7, v0 - dv * 12 + nv * 7), Sw(u0 - du * 12 - nu * 7, v0 - dv * 12 - nv * 7), Sw(u0 - du * 1, v0 - dv * 1)], ch.dash, "T2", -13, [gT])); }

  // rule 7: the stand-ins, each where the path is when the real player gets there
  const hz = (u, v, s) => [[u - s, v - s], [u + s, v - s], [u + s, v + s], [u - s, v + s]];
  const solids = st.real.filter(r => r.kind === "solid").map(r => r.o).sort((a, b) => a.x - b.x), runs = [];
  // a column of blocks (a loaf two high, round 22) is ONE box as high as its top block: boxes per row stacked on one base drew
  // two loaves inside each other (Evgeni 2026-12-04: "the 3d is wrong. i see through things i shouldnt")
  const colTop = new Map(); for (const b of solids) colTop.set(b.x, Math.max(colTop.get(b.x) || -1e9, b.y + 15));
  for (const b of solids.filter(b => colTop.get(b.x) === b.y + 15 && !runs.some(r => b.x >= r.x0 && b.x <= r.x1 && Math.abs(r.top - b.y - 15) < 1))) { const last = runs[runs.length - 1], top = b.y + 15; if (last && b.x - last.x1 <= 31 && Math.abs(last.top - top) < 1) last.x1 = b.x; else runs.push({ x0: b.x, x1: b.x, top }); }
  // themed stand-ins (tools/depththeme.js; Evgeni: "all objects are part of the 'theme', no simple blocks or spikes")
  const TH = require("./depththeme.js").get(o.theme), tenv = { stw, Sw, C, poly, prism };
  // things that FALL onto the path (o.fall = { t, secs, from: [dv, dh], window: [a, b] }; Evgeni: "after the cat jumped the
  // tables shake a bit and some fall on the path"): every hazard the cube reaches between t + window[0] and t + window[1] s
  // starts on the shelf (dv across, dh up from its spot), drops at t (staggered), bounces and stays; its kill zone and tick
  // show only once it is down. Fair by rule: it lands at least FALL_LEAD s before the cube reaches it (check()).
  const fl = o.fall, fallers = new Map();
  for (const F of fallersOf(st)) fallers.set(F.r, Object.assign(F, { g: ctx.group(), gm: ctx.hideAtStart(ctx.group()) }));
  // round 24 (Evgeni 2026-12-04, a step -- a low box, then a taller one right behind it: "i shouldnt be able and see the behind
  // ... the outline should be hidden"): a box further along the lane is FARTHER from the view and must be
  // drawn under a box before it that it touches (the view looks from the lane's start side: a box's near end face shows); both
  // drew on one layer and the tall box's end face covered the low box's body. A box touching the one before goes 3 layers under it
  const zOff = runs.map(() => 0); for (let i = 1; i < runs.length; i++) if (runs[i].x0 - runs[i - 1].x1 <= 31) zOff[i] = zOff[i - 1] - 3;
  for (const [ri, r] of runs.entries()) {                             // a box along the path, as high as the block x LIFT
    const ta = tOfX(r.x0 - 15), tb3 = tOfX(r.x1 + 15), a = st.at(ta), b = st.at(tb3), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nu = -(b[1] - a[1]) / L * 11, nv = (b[0] - a[0]) / L * 11;
    const base = [[a[0] - nu, a[1] - nv], [b[0] - nu, b[1] - nv], [b[0] + nu, b[1] + nv], [a[0] + nu, a[1] + nv]];
    add(TH ? TH.box(tenv, base, r.top * st.lift, [gT], zOff[ri]) : prism(stw, base, r.top * st.lift, 0, box, "T2", -6 + zOff[ri], [gT]));
  }
  let nMark = 0, hi = 0;
  for (const r of st.real) {
    const ts = tOfX(r.o.x), [u, v] = st.at(ts), h = Math.max(0, (r.o.y - 15) * st.lift), F = fallers.get(r);
    const gs = F ? [gT, F.g] : [gT], gsm = F ? [gT, F.gm] : [gT];
    if (r.kind === "hazard") {
      if (TH) add(TH.hazard(tenv, u, v, h, hi++, gs));
      else { // a pyramid: base square side 12, apex 13 up; on top of a box when the spike stands on one
        const ap = Sw(u, v, h + 13), base = hz(u, v, 6).map(([a, b]) => Sw(a, b, h));
        add(poly([base[0], base[1], base[2], base[3]], spk.side, "T2", 0, gs));
        add(poly([base[3], base[2], ap], spk.front, "T2", 2, gs), poly([base[1], base[2], ap], spk.side, "T2", 1, gs)); }
    } else if (r.kind === "orb") {
      if (TH) add(TH.orb(tenv, u, v, h, gs));
      else { const p = Sw(u, v, h + 6), q = Sw(u, v, 0);
        add([O(497, p[0], p[1], { ch: orb, z: "T2", zo: 4, s: 0.26, groups: gs }), O(497, p[0], p[1], { ch: orbIn, z: "T2", zo: 5, s: 0.13, groups: gs }),
             O(497, q[0], q[1], { ch: ch.shade, z: "T2", zo: -5, sx: 0.32, sy: 0.12, groups: gs })]); }
    } else if (r.kind === "pad") add(TH ? TH.pad(tenv, u, v, h, gs) : prism(stw, hz(u, v, 7), 2, h, pad, "T2", 0, gs));
    else if (r.kind === "coin") {                                       // a big shiny coin standing on the lane (Evgeni 2026-11-30: "the
      // coins look like big 3d coins there"), bobbing and sparkling from the scene's start to its end; caught -> it rises and fades
      const CK = require("./coinkit.js"), R = 16, p = Sw(u, v, h + R + 4), gA = ctx.group();
      const A = CK.art({ ctx, x: p[0], y: p[1], r: R, C: (rgb, op) => ctx.channel(rgb, op || {}), groups: [...gs, gA], z: "T2", zo: 30, xOfT, t0: t0, t1: Math.min(t1, ts + 0.6) }); add(A.objects);
      add(CK.collect({ ctx, x: r.o.x, y: r.o.y, id: 70 + (st.coinN = (st.coinN || 0) + 1), at: xOfT(t0) - 30, gArt: gA, fx: A.fx }).objects);
    }
    if (r.kind === "hazard" && !(r.o.y > 20)) {                        // v6: the kill zone on the lane, red -- where the cube's
      // centre may not be on the ground (half the player 15 + half the spike's box 3 either side of the spike), along the path
      const [ka, kv] = st.at(tOfX(r.o.x - 18)), [kb, kw] = st.at(tOfX(r.o.x + 18)), L = Math.hypot(kb - ka, kw - kv) || 1;
      const nu = -(kw - kv) / L * (lw / 2 - 1), nv = (kb - ka) / L * (lw / 2 - 1);
      add(poly([Sw(ka + nu, kv + nv), Sw(kb + nu, kw + nv), Sw(kb - nu, kw - nv), Sw(ka - nu, kv - nv)], ch.kill, "T2", -11, gsm));
    }
    if (r.kind === "hazard" || r.kind === "orb") {                   // the mark: a tick across the lane 0.35 s before
      const [mu, mv] = st.at(ts - 0.35), [nu2, nv2] = st.at(ts - 0.3), L = Math.hypot(nu2 - mu, nv2 - mv) || 1, du = (nu2 - mu) / L, dv = (nv2 - mv) / L, nu = -dv * lw / 2, nv = du * lw / 2;
      add(poly([Sw(mu + nu - du * 1.5, mv + nv - dv * 1.5), Sw(mu + nu + du * 1.5, mv + nv + dv * 1.5), Sw(mu - nu + du * 1.5, mv - nv + dv * 1.5), Sw(mu - nu - du * 1.5, mv - nv - dv * 1.5)], ch.mark, "T2", -12, gsm));
      nMark++;
    }
  }
  // the fall: each faller drawn at its spot, moved up onto the shelf at load, dropped at its time (ease in), a small bounce;
  // its marks fade in as it lands
  st.fallers = [];
  if (fl) { const secs = fl.secs || FALL_SECS;
    for (const [r, F] of fallers) {
      // from the shelf (fall.shelf = { v, h }: each one starts right above its spot's u, on the shelf) or a fixed offset
      const vv = st.at(F.ts)[1], [fdv, fdh] = fl.shelf ? [fl.shelf.v - vv, fl.shelf.h] : (fl.from || [-70, 120]), sx = fdv * V[0], sy = fdv * V[1] + fdh;
      for (const q of out) if ((q.props[57] || "").split(".").includes(String(F.g))) { q.x += sx; q.y += sy; }
      // fall.hop: shaken off a spot on the table rather than dropped -- a slide across with a little hop over it
      if (fl.hop) add([T.move(xOfT(F.td), F.g, -sx, -sy, secs, 0), T.move(xOfT(F.td), F.g, 0, fl.hop, secs / 2, 3), T.move(xOfT(F.td + secs / 2), F.g, 0, -fl.hop, secs / 2, 2)]);
      else add([T.move(xOfT(F.td), F.g, -sx, -sy, secs, 2)]);
      add([T.move(xOfT(F.td + secs), F.g, 0, 4, 0.08, 3), T.move(xOfT(F.td + secs + 0.08), F.g, 0, -4, 0.1, 2),
        T.alpha(xOfT(F.td + secs), F.gm, 1, 0.15)]);
      st.fallers.push({ x: r.o.x, t: tOfX(r.o.x), lands: F.td + secs, from: [fdv, fdh] });
    } }
  // a shake of the table (o.shake = { t, secs, amp }): small side to side moves of the whole table, the props with it
  if (o.shake) { const { t: ts0, secs = 0.6, amp = 4 } = o.shake, n = 6;
    for (let k = 0; k < n; k++) { const d = (k % 2 ? -2 : 1) * amp * (1 - k / n) * (k === 0 ? 1 : 1), dt = secs / n;
      add([T.move(xOfT(ts0 + k * dt), gT, k === 0 ? amp : (k % 2 ? -2 : 2) * amp * (1 - k / n), k % 2 ? 1.5 : -1.5, dt, 0)]); void d; }
    add([T.move(xOfT(ts0 + secs), gT, (n % 2 ? 1 : -1) * amp * (1 / n), 0, 0.05, 0)]); }
  // props on the table (tools/depthprops.js: the closet behind it, the cat and the cup), deco only, scrolling with the table
  let propNotes = [];
  if (o.props) { const PR = require("./depthprops.js"), floorH = -(tb.thick + tb.legs);
    const r = PR.build({ st, stw, Sw, ctx, gT, C, poly, prism, U, V, xOfT, T, floorH, Lv }, o.props);
    add(r.objects); propNotes = PR.propCheck(st, o.props, r.scene);
    for (const n of propNotes) console.log(`   depth3d ${t0}-${t1} s: ${n.level} ${n.what}`); }
  st.propNotes = propNotes;
  // the drawn cube (side 18) at the path's start, and its shadow; moved leg by leg, lifted by the real player's y x LIFT
  const [cu, cv] = st.at(st.tL), e = 9;
  // the roll (Evgeni: "can we make the cube turn and rotate similarly to the game itself? just in 3d"): GD can't turn a shape
  // in 3D, so the cube is a flipbook -- ROLL_FRAMES views rolled 0..90 degrees forward about the axis across the path, each
  // its own group, swapped while the cube is in the air (a plain cube looks the same after a quarter turn). And it TURNS with
  // the path (Evgeni on v2: "when the cube moves to the sides in diagonal, it doesnt turn, it stays the same plane"): one set
  // of roll views per leg's heading, and YAW_STEPS in-between headings shown across each bend.
  const poses = cubePoses(st), sets = poses.headings.map(d => rollFrames(stw, cu, cv, e, d, { cube, eye, dark: ch.dark }));
  const gF = sets.map(fr => fr.map(() => ctx.group()));
  sets.forEach((fr, si) => fr.forEach((objs, k) => { for (const q of objs) { q.props[57] = [gCube, gF[si][k]].join("."); out.push(q); } if (si || k) ctx.hideAtStart(gF[si][k]); }));
  // a death you can see (Evgeni 2026-11-30: "i want some animation of whative i dead. sometimes i cant understand what kills me
  // and waht not because of the camera"): red and white shards and a red ring round the drawn cube, riding with it, toggled
  // off at the level's start and on by GD's on-death trigger (1812) -- the real player's death burst is hidden under the 3D
  if (o.deathBurst !== false) { const gDie = ctx.group(), c0 = Sw(cu, cv, e), red = C([255, 60, 50]), wht = C([255, 240, 230]), ring = C([255, 40, 40], 0.55);
    out.push(O(497, c0[0], c0[1], { ch: ring, z: "T2", zo: 60, s: 1.5, groups: [gCube, gDie] }));
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + 0.3, r = 16 + (k % 3) * 7;
      out.push(O(211, c0[0] + Math.cos(a) * r, c0[1] + Math.sin(a) * r, { ch: k % 2 ? red : wht, z: "T2", zo: 61, s: 0.22 + (k % 3) * 0.06, rot: (k * 37) % 90, groups: [gCube, gDie] })); }
    add([T.toggle(5, gDie, false), T.onDeath(xOfT(st.tL), gDie)]); }
  add(poly(hz(cu, cv, e + 2).map(([a, b]) => Sw(a, b, 0)), ch.shade, "T2", 10, [gSh]));
  // v6: the shadow stays on the table under the cube; while the cube is up its wide part fades and only a small dark core
  // stays (the landing spot), back to full on landing -- alpha only, which GD and the viewer both draw
  const gShO = ctx.group();
  for (const q of out) if ((q.props[57] || "") === String(gSh)) q.props[57] = [gSh, gShO].join(".");
  add(poly(hz(cu, cv, 4).map(([a, b]) => Sw(a, b, 0)), ch.core, "T2", 11, [gSh]));
  for (const [a, b] of (st.air || []).filter(([a, b]) => a >= st.tL && b <= t1 + 0.3)) { const m = (a + b) / 2;
    add([T.alpha(xOfT(a), gShO, SHADOW_MIN, m - a), T.alpha(xOfT(m), gShO, 1, b - m)]); }
  const tEnd = o.coverUntil != null ? o.coverUntil : t1 + 0.6;
  const dur = Math.max(tEnd, o.joinOut ? t1 + GLIDE_OUT : 0) + 0.6 - st.tL + pre, fo = st.follow || 0;
  for (const g of [gT, gCube, gSh]) add([T.lockCamera(xL, g, dur, { y: false })]);
  // the height lock moves gCube by the player's y CHANGES from the moment it fires, so it must fire where the player's height is
  // certain: a player still in the air then leaves the drawn cube that far (x lift) under the table for the whole station
  // (Evgeni 2026-11-30 on HouseAdventure: "if i hold before the level starts im somewhere else" -- GD takes a button held while
  // the level loads as a first-tick jump). When the plan stays on the ground from the level's start to the station (no air span
  // before xL), the lock fires at the level's start (tick 0: always on the ground) and runs on to the station's end; checked by
  // tools/holdstart.js
  // Round 26 (Evgeni 2026-12-05: "sometimes ... if i hold at the start the cube glitches"): the second table's lock fired at the
  // station's start, 0.08 s before a planned jump, so a jump pressed a little early (or a held button's bounce) had the player up
  // when it fired: the drawn cube 89 units under the lane for the whole station. Now the lock fires at the latest moment before
  // the station where the plan is on the ground with LOCK_CALM s of no jump ahead (an early press up to that much still lands).
  // With the plan's heights known (st.yOf, from the scene's replay), the lock fires at the level's start whenever the player is
  // back at the start's height when the station takes over: jumps before it come and go (the lock follows CHANGES), so a held
  // button, an early press or a bounce can never catch the lock in the air (tick 0 is always on the ground).
  const tLk = st.tL - pre;   // the lock goes on with the camera lock, a preview before the station's own start
  const sameH = st.yOf && st.yOf(tLk) != null && Math.abs(st.yOf(tLk) - st.yOf(0)) < 1;   // on the start's ground then, in the replayed route
  const grounded0 = o.lockFromStart !== false && (sameH || !(st.air || []).some(([a]) => xOfT(a) < xL));
  let tP = tLk;
  for (let guard = 0; guard < 50 && !grounded0; guard++) {
    const hit = (st.air || []).find(([a, b]) => a < tP + LOCK_CALM && b > tP - 0.05); if (!hit) break;
    tP = hit[0] - LOCK_CALM - 0.01; }
  const xP = grounded0 || tP <= 0.05 ? -15 : Math.min(xL, xOfT(tP));
  add([T.lockCamera(xL, gCv, dur, { y: false }), T.lockPlayer(xP, gCube, dur + (xL - xP) / V1X, { x: false, y: true, modY: st.lift })]);
  for (let i = 0; i < P.length; i++) { const ta = i ? P[i - 1][0] : st.tL, tb4 = P[i][0]; if (tb4 <= ta) continue;
    const a = Sw(...st.at(ta)), b = Sw(...st.at(tb4)), dx = b[0] - a[0], dy = b[1] - a[1], x = xOfT(ta), secs = tb4 - ta;
    const fy = st.followY != null ? st.followY : 1;
    for (const g of [gCube, gSh]) add([T.move(x, g, (1 - fo) * dx, (1 - fy) * dy, secs)]);
    if (fo || fy) add([T.move(x, gT, -fo * dx, -fy * dy, secs)]); }
  // the pose over time: which heading set and which roll frame, a trigger pair only where it changes
  let cur = [0, 0], nRoll = 0;
  for (const [t, si, k] of poses.schedule) { if (si === cur[0] && k === cur[1]) continue;
    add([T.alpha(xOfT(t), gF[cur[0]][cur[1]], 0, 0), T.alpha(xOfT(t), gF[si][k], 1, 0)]); cur = [si, k]; }
  nRoll = poses.rolls;
  // in and out. A station alone fades in and out over its cover. A JOINED pair (Evgeni on v2: "in the transitions it gets
  // back to the original gameplay view. i dont want to see anything from the original gameplay in such mode") hands over
  // with no gap: the old cube hides on the very tick the new one shows on the same spot, the old table slides out to the left
  // while the new one slides in from the right, and the old cover stays until the new one is up.
  const xT1 = xOfT(t1), G = o.glide || [U[0] * 450, U[1] * 450 + 40], vin = o.inVel || [0, 0], vout = tableVel(st, t1);
  if (o.joinIn) {
    const off = [G[0] - vin[0] * pre, G[1] - vin[1] * pre];
    for (const q of out) if ((q.props[57] || "").split(".").includes(String(gT))) { q.x += off[0]; q.y += off[1]; }
    add([T.move(xL, gT, vin[0] * pre, vin[1] * pre, pre), T.move(xL, gT, -G[0], -G[1], pre, 3), T.alpha(xL, gT, 1, pre * 0.5),
      T.alpha(xL, gCv, 1, 0), T.alpha(xH, gCube, 1, 0), T.alpha(xH, gSh, 1, 0)]);
    // the start gate: two posts and a bar across the lane where the cube steps on, blinking until it does, then gone
    // (o.gate false: none -- Evgeni 2026-12-02 on HouseAdventure: "remove that gate when going to the second table"; the table
    // gliding in under the camera already shows where the play goes on)
    if (o.gate !== false) {
    const [, u0, v0] = P[0], [, u1, v1] = P[1], L0 = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L0, dv = (v1 - v0) / L0, nu = -dv * (lw / 2 + 3), nv = du * (lw / 2 + 3), gG = ctx.group();
    const gate = [];
    for (const sg of [1, -1]) { const b = Sw(u0 + 6 * du + sg * nu, v0 + 6 * dv + sg * nv, 0), a = [b[0] - 1.6, b[1]], c = [b[0] + 1.6, b[1]];
      gate.push(...poly([a, c, [c[0], c[1] + 22], [a[0], a[1] + 22]], ch.mark, "T2", 6, [gT, gG])); }
    { const l = Sw(u0 + 6 * du + nu, v0 + 6 * dv + nv, 22), r = Sw(u0 + 6 * du - nu, v0 + 6 * dv - nv, 22);
      gate.push(...poly([[l[0], l[1] - 2], [r[0], r[1] - 2], [r[0], r[1] + 2], [l[0], l[1] + 2]], ch.mark, "T2", 6, [gT, gG])); }
    for (const q of gate) { q.props[57] = [gT, gG].join("."); q.x += off[0]; q.y += off[1]; out.push(q); }
    for (let k = 1; k <= 3; k++) { const tk = st.tL - pre + k * pre / 3.5; add([T.alpha(xOfT(tk), gG, 0.3, 0.1), T.alpha(xOfT(tk + 0.13), gG, 1, 0.1)]); }
    add([T.alpha(xOfT(st.tL + 0.3), gG, 0, 0.3)]); }
  } else for (const g of [gT, gCv, gCube, gSh]) add([T.alpha(xL, g, 1, 0.4)]);
  if (o.joinOut) {
    add([T.move(xT1, gT, vout[0] * GLIDE_OUT, vout[1] * GLIDE_OUT, GLIDE_OUT), T.alpha(xOfT(t1 + GLIDE_OUT - 1), gT, 0, 1),
      T.alpha(xT1 + 1, gCube, 0, 0), T.alpha(xT1 + 1, gSh, 0, 0), T.alpha(xOfT(t1 + 0.3), gCv, 0, 0)]);
  } else if (o.handOff != null) {
    // handed to the next part (o.handOff, level seconds; e.g. a flash into the TV, tools/tvscene.js): everything goes at once,
    // under the next part's own cover; the real player stays hidden (the next part shows it)
    // round 6 (Evgeni 2026-11-30: "the insta jumps into the next scenes ... make everything disspear besides the tv and then
    // slowly zoom in"): o.handFade = {t, secs, zoom, off: [dx, dy]} -- from t the scene clears but for the things marked keep
    // (the TV) and the cube, while the camera eases in toward them; the next part takes over at handOff
    if (o.handFade) { const hf = o.handFade, gNT = ctx.group(), xf = xOfT(hf.t), d = o.handOff - hf.t;
      for (const q of out) { const g = String((q.props || {})[57] || "").split("."); if (q.props && !q.keep && g.includes(String(gT))) q.props[57] = g.concat(String(gNT)).join("."); }
      add([T.alpha(xf, gNT, 0, hf.secs || 0.5), T.alpha(xf, gSh, 0, 0.3)]);
      if (hf.zoom) add([T.zoomE(xf, hf.zoom, d, 2)]);
      if (hf.off) add([T.camOffset(xf, hf.off[0], hf.off[1], d, 2)]); }
    for (const g of [gT, gCv, gCube, gSh]) add([T.alpha(xOfT(o.handOff), g, 0, 0)]);
  } else if (o.coverUntil == null) {
    for (const g of [gT, gCv, gCube, gSh]) add([T.alpha(xOfT(t1 + 0.1), g, 0, 0.4)]);
    add([T.showPlayer(xOfT(t1 + 0.2))]);
  }
  if (!o.joinIn) add([T.hidePlayer(xOfT(Math.min(t0 - 0.15, st.tL))), T.trailOff(xOfT(Math.min(t0 - 0.15, st.tL)))]);
  console.log(`   depth3d: table ${t0}-${t1} s, follow ${st.follow}, ${st.real.length} real objects drawn (${runs.length} boxes), ${nMark} marks, ${nRoll} rolls`);
  return out;
}

// the spans the cube is in the air, [[t0, t1], ...] in level seconds, from a GD.run path (240 ticks a second at 1x)
function airOf(path) {
  const out = []; let a = null;
  for (let i = 1; i < path.length; i++) { const g = path[i].grounded || path[i].onSlope;
    if (!g && a == null) a = i / 240; else if (g && a != null) { if (i / 240 - a > 0.05) out.push([a, i / 240]); a = null; } }
  return out;
}

// rule 8 (Evgeni on v2: "i dont want to see anything from the original gameplay in such mode"): over [from, to], the spans
// [[a, b], ...] that hide the 2D level must leave no gap -> the gaps, [[a, b], ...]
function coverGaps(spans, from, to) {
  const s = spans.slice().sort((p, q) => p[0] - q[0]), gaps = []; let at = from;
  for (const [a, b] of s) { if (a > at + 1e-6) gaps.push([at, Math.min(a, to)]); at = Math.max(at, b); if (at >= to) break; }
  if (at < to) gaps.push([at, to]);
  return gaps.filter(([a, b]) => b - a > 1 / 240);
}

module.exports = { under, hidden, occludersOf, AHEAD_VIEW, fallersOf, RULES, LIFT, U, V, MAX_EDGE, station, check, build, poly, prism, tiles, rollFrames, cubePoses, airOf, coverGaps, tableVel };

if (require.main === module) {
  // node tools/depth3d.js check <spec.json> [level.gdlvl]: the rules on the spec's stations, against the built level's objects
  const [cmd, specFile, lvlFile] = process.argv.slice(2);
  if (cmd !== "check" || !specFile) { console.log("usage: node tools/depth3d.js check <spec.json> [level.gdlvl]"); process.exit(1); }
  const fs = require("fs"), spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
  const objects = lvlFile ? require("./io.js").readGdlvl(lvlFile).level.objects : [];
  const xOfT = t => t * V1X, tOfX = x => x / V1X;   // 1x, no speed portals
  let bad = 0;
  for (const s of spec.depth.stations) { const st = station(Object.assign({ xOfT, tOfX, objects }, s)), r = check(st);
    console.log(`station ${s.t.join("-")} s: ${r.length ? "" : "ok"}`); for (const n of r) { console.log(`   ${n.level} ${n.what}`); if (n.level === "FAIL") bad++; } }
  process.exit(bad ? 1 : 0);
}
