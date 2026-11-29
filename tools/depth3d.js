// tools/depth3d.js -- 3D-style gameplay on a table, the recipe as code (DEPTH3D.md). Evgeni 2026-11-29: "where the view is
// from a constant direction, but the path is clear and visible, and maybe marked" (his sketch: a table seen from above at an
// angle, a dashed path running diagonally along it, the cube jumping a pyramid on it); "its like 3ddash in a way... but on a
// table and more controls".
//
//   const D3 = require("./depth3d.js");
//   const st = D3.station({ t: [t0, t1], path: [[t, u, v], ...], table: {...}, pan, xOfT, tOfX, objects });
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
// The table is locked to the camera: pan 0 = the view stands still; pan p = it drifts left p x the run speed (a long table).
//
// THE RULES (check(); also Evgeni's notes on the cinema table v1-v4: "the path is not defined", "the angle is too steep, cant
// tell where i am", "cant tell what is top and what is bot"):
//   1  the path is drawn and marked: a light lane, a dashed centre line, an arrow at the start, a tick before each hazard;
//   2  forward is always to the right: every leg goes right on screen, at most 40 degrees off level;
//   3  the cube stays in view: its screen spot inside the camera's safe frame the whole station;
//   4  a jump reads as a jump over: the cube moves at least 45 units a second on screen at every hazard (slower = a hop in place);
//   5  turns away from hazards: no key within 0.45 s of a hazard, orb or pad;
//   6  the path stays on the table (u, v inside it, 12 units in);
//   7  every real object in the station has a stand-in (a kind with no drawing is a FAIL: an invisible hazard is unfair).
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), SV = require("./svg2gd.js");
const GD = require("../lib/gd.js"); require("../lib/objects.js");
const T = FX.T, O = (id, x, y, o) => K.obj(id, x, y, o);
const V1X = 311.58;                                                   // units a second at 1x
const d2r = Math.PI / 180, U = [Math.cos(25 * d2r), Math.sin(25 * d2r)], V = [Math.cos(35 * d2r), -Math.sin(35 * d2r)];
const RULES = { maxAngle: 40, frame: { x0: -190, x1: 340, y0: -20, y1: 205 }, minSpeed: 45, bendGap: 0.45, inset: 12 };
const LIFT = 0.6;

function kindOf(o) {
  if (o.id === 1612 || o.id === 1613) return null;
  const k = (GD.objInfo ? GD.objInfo(o.id) : require("../lib/objects.js").objInfo(o.id)).kind;
  return ["hazard", "solid", "orb", "pad"].includes(k) ? k : k === "decoration" || k === "trigger" ? null : k;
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
  const tL = t0 - 0.5;                                                // the locks start here (fade in)
  // the cube's place on the screen, relative to where the camera was at tL: its spot on the table minus the pan's drift
  const screen = t => { const [u, v] = at(t), p = S(u, v); return [p[0] - (o.pan || 0) * V1X * (t - tL), p[1]]; };
  return Object.assign({ pan: 0, lift: LIFT }, o, { path, at, tb, S, screen, real, tL });
}

function check(st) {
  const out = [], f = (level, what) => out.push({ level, what }), { path, tb } = st, [t0, t1] = st.t;
  for (let i = 1; i < path.length; i++) {
    const a = st.screen(path[i - 1][0]), b = st.screen(path[i][0]), dx = b[0] - a[0] + st.pan * V1X * 0, ang = Math.atan2(b[1] - a[1], b[0] - a[0] + st.pan * V1X * (path[i][0] - path[i - 1][0])) / d2r;
    const sx = (b[0] - a[0]) + st.pan * V1X * (path[i][0] - path[i - 1][0]);   // on the table (the pan only slides the view)
    void dx;
    if (sx <= 0) f("FAIL", `rule 2: leg ${path[i - 1][0]}-${path[i][0]} s goes left on screen`);
    else if (Math.abs(ang) > RULES.maxAngle) f("FAIL", `rule 2: leg ${path[i - 1][0]}-${path[i][0]} s is ${Math.abs(ang).toFixed(0)} degrees off level (> ${RULES.maxAngle})`);
  }
  for (let t = st.tL; t <= t1 + 0.3; t += 0.1) { const [x, y] = st.screen(t), F = RULES.frame;
    if (x < F.x0 || x > F.x1 || y < F.y0 || y > F.y1) { f("FAIL", `rule 3: at ${t.toFixed(1)} s the cube is at (${x.toFixed(0)}, ${y.toFixed(0)}) on screen, outside the frame`); break; } }
  for (const [t, u, v] of path) if (u < RULES.inset || u > tb.Lu - RULES.inset || v < RULES.inset || v > tb.Lv - RULES.inset) f("FAIL", `rule 6: the path at ${t} s (u ${u}, v ${v}) is off the table`);
  for (const r of st.real) {
    if (!["hazard", "solid", "orb", "pad"].includes(r.kind)) { f("FAIL", `rule 7: no stand-in for ${r.kind} ${r.o.id} at x ${r.o.x}`); continue; }
    if (r.kind === "solid") continue;
    const ts = st.tOfX(r.o.x), a = st.screen(ts - 0.05), b = st.screen(ts + 0.05), sp = Math.hypot(b[0] - a[0] + st.pan * V1X * 0.1, b[1] - a[1]) / 0.1;
    if (r.kind === "hazard" && sp < RULES.minSpeed) f("FAIL", `rule 4: at the spike ${ts.toFixed(2)} s the cube moves ${sp.toFixed(0)} u/s on the table (< ${RULES.minSpeed}): a hop in place`);
    for (const [tk] of path.slice(1, -1)) if (Math.abs(tk - ts) < RULES.bendGap) f("FAIL", `rule 5: a turn at ${tk} s is ${Math.abs(tk - ts).toFixed(2)} s from the ${r.kind} at ${ts.toFixed(2)} s`);
  }
  if (t0 < 0.5) f("WARN", "the station starts before 0.5 s: the fade-in comes before the level start");
  return out;
}

// a convex polygon (screen points, y up) -> GD right triangles (693)
function poly(pts, ch, z, zo, groups) {
  const r = [];
  for (let i = 1; i + 1 < pts.length; i++) for (const t of SV.triToRight([pts[0], pts[i], pts[i + 1]].map(([x, y]) => [x, -y]), null, 1, 0.6))
    r.push(O(693, t.x, -t.y, { ch, z, zo, sx: t.w / 30, sy: t.h / 30, rot: ((t.rot % 360) + 360) % 360, flipX: !!t.fx, groups }));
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

function build(st, ctx, o = {}) {
  const out = [], add = a => { for (const x of a) out.push(x); }, { xOfT, tOfX, tb } = st, [t0, t1] = st.t;
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  const pal = Object.assign({ room: [28, 22, 34], wall: [40, 32, 46], top: [176, 122, 70], grain: [156, 104, 58], edge: [214, 168, 112], front: [128, 84, 46], side: [96, 60, 32], leg: [82, 52, 28],
    lane: [204, 156, 100], dash: [252, 244, 220], mark: [255, 120, 70] }, o.pal || {});
  const ch = {}; for (const [k, v] of Object.entries(pal)) ch[k] = C(v);
  ch.dark = C([16, 12, 18]); ch.shade = C([0, 0, 0], 0.4);
  const cc = o.cube || {}; const cube = { top: C(cc.top || [160, 255, 60]), front: C(cc.front || [110, 210, 10]), side: C(cc.side || [62, 128, 0]) }, eye = C(cc.eye || [0, 240, 255]);
  const spk = { top: C([60, 60, 72]), front: C([236, 236, 246]), side: C([70, 70, 84]) }, box = { top: C([120, 110, 160]), front: C([80, 72, 118]), side: C([56, 50, 86]) };
  const orb = C([255, 220, 40]), orbIn = C([120, 80, 10]), pad = { top: C([255, 230, 60]), front: C([200, 160, 20]), side: C([160, 120, 10]) };
  const xL = xOfT(st.tL), xOut = xOfT(t1 + 0.1), place = (q) => [q[0] + xL, q[1]];
  const gT = ctx.hideAtStart(ctx.group()), gCv = ctx.hideAtStart(ctx.group()), gCube = ctx.hideAtStart(ctx.group()), gSh = ctx.hideAtStart(ctx.group());
  const Sx = (u, v, h = 0) => place(st.S(u, v, h));
  const W = st.S.bind(null), Sw = (u, v, h) => { const p = W(u, v, h); return [p[0] + xL, p[1]]; };
  const stw = Object.assign({}, st, { S: Sw });                       // the station drawn at world x (xL = the camera then)

  // the room (covers the flat level; locked to the camera with no pan) and a far wall
  add([O(211, xL + 100, 70, { ch: ch.room, z: "T2", zo: -30, sx: 36, sy: 18, groups: [gCv] }), O(211, xL + 100, 250, { ch: ch.wall, z: "T2", zo: -29, sx: 36, sy: 3, groups: [gCv] })]);
  // the table: legs, top, its edge faces, grain along it
  const Lu = tb.Lu, Lv = tb.Lv;
  for (const [u, v] of [[8, Lv - 8], [Lu - 8, Lv - 8], [Lu - 8, 8]]) { const a = Sw(u - 5, v, -tb.thick), b = Sw(u + 5, v, -tb.thick);
    add(poly([[a[0], a[1] - tb.legs], [b[0], b[1] - tb.legs], b, a], ch.leg, "T2", -22, [gT])); }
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
  for (const b of solids) { const last = runs[runs.length - 1], top = b.y + 15; if (last && b.x - last.x1 <= 31 && Math.abs(last.top - top) < 1) last.x1 = b.x; else runs.push({ x0: b.x, x1: b.x, top }); }
  for (const r of runs) {                                              // a box along the path, as high as the block x LIFT
    const ta = tOfX(r.x0 - 15), tb3 = tOfX(r.x1 + 15), a = st.at(ta), b = st.at(tb3), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nu = -(b[1] - a[1]) / L * 11, nv = (b[0] - a[0]) / L * 11;
    add(prism(stw, [[a[0] - nu, a[1] - nv], [b[0] - nu, b[1] - nv], [b[0] + nu, b[1] + nv], [a[0] + nu, a[1] + nv]], r.top * st.lift, 0, box, "T2", -6, [gT]));
  }
  let nMark = 0;
  for (const r of st.real) {
    const ts = tOfX(r.o.x), [u, v] = st.at(ts), h = Math.max(0, (r.o.y - 15) * st.lift);
    if (r.kind === "hazard") {
      // a pyramid: base square side 12, apex 13 up; on top of a box when the spike stands on one
      const ap = Sw(u, v, h + 13), base = hz(u, v, 6).map(([a, b]) => Sw(a, b, h));
      add(poly([base[0], base[1], base[2], base[3]], spk.side, "T2", 0, [gT]));
      add(poly([base[3], base[2], ap], spk.front, "T2", 2, [gT]), poly([base[1], base[2], ap], spk.side, "T2", 1, [gT]));
    } else if (r.kind === "orb") {
      const p = Sw(u, v, h + 6), q = Sw(u, v, 0);
      add([O(497, p[0], p[1], { ch: orb, z: "T2", zo: 4, s: 0.26, groups: [gT] }), O(497, p[0], p[1], { ch: orbIn, z: "T2", zo: 5, s: 0.13, groups: [gT] }),
           O(497, q[0], q[1], { ch: ch.shade, z: "T2", zo: -5, sx: 0.32, sy: 0.12, groups: [gT] })]);
    } else if (r.kind === "pad") add(prism(stw, hz(u, v, 7), 2, h, pad, "T2", 0, [gT]));
    if (r.kind === "hazard" || r.kind === "orb") {                   // the mark: a tick across the lane 0.35 s before
      const [mu, mv] = st.at(ts - 0.35), [nu2, nv2] = st.at(ts - 0.3), L = Math.hypot(nu2 - mu, nv2 - mv) || 1, du = (nu2 - mu) / L, dv = (nv2 - mv) / L, nu = -dv * lw / 2, nv = du * lw / 2;
      add(poly([Sw(mu + nu - du * 1.5, mv + nv - dv * 1.5), Sw(mu + nu + du * 1.5, mv + nv + dv * 1.5), Sw(mu - nu + du * 1.5, mv - nv + dv * 1.5), Sw(mu - nu - du * 1.5, mv - nv - dv * 1.5)], ch.mark, "T2", -12, [gT]));
      nMark++;
    }
  }

  // the drawn cube (side 18) at the path's start, and its shadow; moved leg by leg, lifted by the real player's y x LIFT
  const [cu, cv] = st.at(st.tL), e = 9;
  add(prism(stw, hz(cu, cv, e), 2 * e, 0, cube, "T3", 2, [gCube]));
  { const c = Sw(cu, cv + e, e), f = (k, chn, zo) => poly([[c[0] - e * k * V[0] - 0, c[1]], [c[0], c[1] - e * k * 0.6], [c[0] + e * k * V[0], c[1]], [c[0], c[1] + e * k * 0.6]], chn, "T3", zo, [gCube]);
    void f;
    const fc = Sw(cu + 0, cv + e, e), w = e * 0.5;   // the icon's eye on the face toward you: a small square on that face
    add(poly([[fc[0] - w * U[0], fc[1] - w * U[1] - w], [fc[0] + w * U[0], fc[1] + w * U[1] - w], [fc[0] + w * U[0], fc[1] + w * U[1] + w], [fc[0] - w * U[0], fc[1] - w * U[1] + w]], ch.dark, "T3", 6, [gCube]));
    const w2 = w * 0.55; add(poly([[fc[0] - w2 * U[0], fc[1] - w2 * U[1] - w2], [fc[0] + w2 * U[0], fc[1] + w2 * U[1] - w2], [fc[0] + w2 * U[0], fc[1] + w2 * U[1] + w2], [fc[0] - w2 * U[0], fc[1] - w2 * U[1] + w2]], eye, "T3", 7, [gCube])); }
  add(poly(hz(cu, cv, e + 2).map(([a, b]) => Sw(a, b, 0)), ch.shade, "T2", 10, [gSh]));
  const dur = t1 + 0.6 - st.tL, m = 1 - (st.pan || 0);
  for (const g of [gT, gCube, gSh]) add([T.lockCamera(xL, g, dur, { modX: m, y: false })]);
  add([T.lockCamera(xL, gCv, dur, { y: false }), T.lockPlayer(xL, gCube, dur, { x: false, y: true, modY: st.lift })]);
  for (let i = 0; i < P.length; i++) { const ta = i ? P[i - 1][0] : st.tL, tb4 = P[i][0]; if (tb4 <= ta) continue;
    const a = Sw(...st.at(ta)), b = Sw(...st.at(tb4)); for (const g of [gCube, gSh]) add([T.move(xOfT(ta), g, b[0] - a[0], b[1] - a[1], tb4 - ta)]); }
  for (const g of [gT, gCv, gCube, gSh]) add([T.alpha(xL, g, 1, 0.4), T.alpha(xOut, g, 0, 0.4)]);
  add([T.hidePlayer(xOfT(t0 - 0.15)), T.trailOff(xOfT(t0 - 0.15)), T.showPlayer(xOfT(t1 + 0.2))]);
  console.log(`   depth3d: table ${t0}-${t1} s, pan ${st.pan}, ${st.real.length} real objects drawn (${runs.length} boxes), ${nMark} marks`);
  return out;
}

module.exports = { RULES, LIFT, U, V, station, check, build, poly, prism };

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
