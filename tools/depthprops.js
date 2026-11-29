// tools/depthprops.js -- props that live on a depth3d table (DEPTH3D.md "Props"): deco only, drawn in the table's iso view,
// scrolling with it, timed to the route. Used by tools/depth3d.js build when a station has `props`; check with
// node tests/depthprops.js.
//
// The cat scene (Evgeni 2026-11-29: "a closed closet just behind the table / on table as we play there is a cat pushing a cup
// slowly of the table, while we play. until it falls and breaks. / then the cat notices us and starts chasing a bit, when we
// are about to finish it jumps on us. and thats the transition where we escape from the cat"):
//   props: { closet: { u0, u1 }, cat: { u, v, push: [t0, t1], fall, notice, chase, pounce: [t0, t1] } }
// The rules every prop keeps (checked by propCheck): it never covers a stand-in the cube still has to reach in the next
// AHEAD s, never touches the lane ahead of the cube, and every move is a GD move trigger (no pulse, no scale) so the viewer
// and the game draw it the same.
"use strict";

const AHEAD = 1.2;

// one box part of a figure in a local frame: a along the facing d, b across it -> a base quad in (u, v)
function quad(cu, cv, d, a0, a1, b0, b1) {
  const n = [-d[1], d[0]], P = (a, b) => [cu + a * d[0] + b * n[0], cv + a * d[1] + b * n[1]];
  return [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)];
}

// the cat (Evgeni's "cat") as boxes: legs, body, head, ears, tail; side `face` a heading [du, dv]; `paw` an extra front paw
function catParts(cu, cv, d, o = {}) {
  const parts = [];
  const box = (a0, a1, b0, b1, h0, h, k = "fur", tag) => parts.push({ base: quad(cu, cv, d, a0, a1, b0, b1), h0, h, k, tag });
  for (const a of [[-9, -6], [6, 9]]) for (const b of [[-5, -2], [2, 5]]) box(a[0], a[1], b[0], b[1], 0, 7, "dark");
  box(-11, 11, -5, 5, 6, 10);
  box(10, 19, -5, 5, 10, 10);
  box(12, 15, -5, -2, 20, 4, "dark"); box(12, 15, 2, 5, 20, 4, "dark");
  box(-15, -11, -1.5, 1.5, 13, 3); box(-17, -14, -1.5, 1.5, 13, 11);
  if (o.paw) box(11, 17, 1, 4, 0, 3, "dark", "paw");
  return parts;
}

// screen depth of a point (u, v): bigger = farther (up the screen); draw far first
function depthOf(U, V, q) { return q[0] * U[1] + q[1] * V[1]; }

// the cat scene's objects and triggers. env: { st, stw, Sw, ctx, gT, C, poly, prism, U, V, xOfT, T, floorH, Lv }
function catScene(env, p) {
  const { stw, Sw, ctx, gT, C, poly, prism, U, V, xOfT, T, floorH } = env, out = [], add = a => { for (const x of a) out.push(x); };
  const M = (t, g, du, dv, dh, secs, ease = 0) => T.move(xOfT(t), g, du * U[0] + dv * V[0], du * U[1] + dv * V[1] + dh, secs, ease);
  const timeline = [];                                       // the cat's moves, for the check: [t0, t1, du, dv, dh]
  const fur = { top: C([82, 82, 94]), front: C([58, 58, 68]), side: C([40, 40, 48]) }, dark = { top: C([46, 46, 54]), front: C([30, 30, 36]), side: C([22, 22, 26]) };
  const eye = C([200, 255, 80]), pupil = C([10, 10, 12]), mark = C([255, 120, 70]);
  const gCat = ctx.group(), poses = {};
  const cat = p.cat, [cu, cv] = [cat.u, cat.v];
  // three poses, one group each, swapped by alpha: A faces the table's front edge (+v, pushing the cup), C looks back at the
  // cube coming (-u), B runs after it (+u)
  const drawPose = (name, d, paw) => {
    const g = ctx.group(); poses[name] = g; if (name !== "A") ctx.hideAtStart(g);
    const parts = catParts(cu, cv, d, { paw }).map(q => Object.assign(q, { dep: depthOf(U, V, q.base.reduce((s, b) => [s[0] + b[0] / 4, s[1] + b[1] / 4], [0, 0])) }));
    parts.sort((a, b) => b.dep - a.dep);
    let zo = 12, gPaw = null;
    for (const q of parts) {
      const groups = [gT, gCat, g];
      if (q.tag === "paw") { gPaw = ctx.group(); groups.push(gPaw); }
      add(prism(stw, q.base, q.h, q.h0, q.k === "dark" ? dark : fur, "T2", zo, groups)); zo += 3;
    }
    // the eyes, on the head's front face when it faces you (+v, -u)
    const vis = d[0] * U[1] + d[1] * V[1] < 0;
    if (vis) for (const b of [-2.6, 2.6]) {
      const n = [-d[1], d[0]], c = [cu + 19 * d[0] + b * n[0], cv + 19 * d[1] + b * n[1]];
      const sq = (r, hh) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => Sw(c[0] + x * n[0], c[1] + x * n[1], hh + y));
      add(poly(sq(1.5, 16), eye, "T2", zo, [gT, gCat, g])); add(poly(sq(0.6, 16), pupil, "T2", zo + 1, [gT, gCat, g]));
    }
    return { g, gPaw };
  };
  const A = drawPose("A", [0, 1], true), Cp = drawPose("C", [-1, 0]), B = drawPose("B", [1, 0]);
  const swap = (t, from, to) => add([T.alpha(xOfT(t), from, 0, 0), T.alpha(xOfT(t), to, 1, 0)]);

  // the cup: an eight-sided mug with coffee in it and a handle, on the front strip in front of the cat's paw
  const cup = p.cup || {}, cpu = cup.u != null ? cup.u : cu + 2, cpv = cup.v != null ? cup.v : cv + 22, gCup = ctx.group();
  const mug = { top: C([92, 54, 30]), front: C([244, 242, 236]), side: C([186, 184, 196]) };
  const oct = Array.from({ length: 8 }, (_, k) => [cpu + 4.5 * Math.cos(k * Math.PI / 4 + Math.PI / 8), cpv + 4.5 * Math.sin(k * Math.PI / 4 + Math.PI / 8)]);
  add(prism(stw, [[cpu + 4, cpv - 1], [cpu + 7, cpv - 1], [cpu + 7, cpv + 1], [cpu + 4, cpv + 1]], 6, 1.5, mug, "T2", 40, [gT, gCup]));
  add(prism(stw, oct, 9, 0, mug, "T2", 43, [gT, gCup]));
  // the push: the paw taps out and back, the cat creeps on, the cup slides a bit each tap, slowly to the edge
  const [p0, p1] = cat.push, taps = cat.taps || 5, edge = env.Lv, slide = edge + 2 - cpv, step = (p1 - p0) / taps;
  for (let k = 0; k < taps; k++) {
    const t = p0 + k * step;
    add([M(t, A.gPaw, 0, 2, 0, 0.12, 3), M(t + 0.12, A.gPaw, 0, -2, 0, 0.3, 2)]);
    add([M(t + 0.1, gCup, 0, slide / taps, 0, 0.35, 3), M(t + 0.1, gCat, 0, slide / taps, 0, 0.35, 0)]);
    timeline.push([t + 0.1, t + 0.45, 0, slide / taps, 0]);
  }
  // the fall: over the edge, down past the table's front face to the floor, then it breaks -- shards and a coffee puddle
  const tf = p1 + 0.05, fall = cat.fall || 0.4, drop = -floorH;
  add([M(tf, gCup, 0, 6, 0, fall, 0), M(tf, gCup, 0, 0, -drop, fall, 2), T.alpha(xOfT(tf + fall), gCup, 0, 0)]);
  const fu = cpu, fv = edge + 2 + 6, gBits = [];
  const puddle = Array.from({ length: 10 }, (_, k) => [fu + 9 * Math.cos(k * Math.PI / 5), fv + 5 * Math.sin(k * Math.PI / 5)]);
  { const gP = ctx.hideAtStart(ctx.group()); add(poly(puddle.map(([a, b]) => Sw(a, b, floorH)), mug.top, "T2", 38, [gT, gP])); add([T.alpha(xOfT(tf + fall), gP, 1, 0.2)]); }
  for (let k = 0; k < 6; k++) {
    const g = ctx.hideAtStart(ctx.group()), an = k * 1.05 + 0.4, r = 10 + (k % 3) * 5, s = 2 + (k % 2);
    const tri = [[0, s], [s * 0.9, -s * 0.6], [-s * 0.9, -s * 0.5]].map(([a, b]) => Sw(fu + a, fv + b, floorH + 1));
    add(poly(tri, k % 2 ? mug.front : mug.side, "T2", 39, [gT, g]));
    const tb = tf + fall;
    add([T.alpha(xOfT(tb), g, 1, 0), M(tb, g, r * Math.cos(an), r * 0.5 * Math.sin(an), 0, 0.3, 3), M(tb, g, 0, 0, 5, 0.12, 3), M(tb + 0.12, g, 0, 0, -5, 0.15, 2)]);
    gBits.push(g);
  }
  // it notices: looks back at the cube, a "!" over its head; then it turns and runs after the cube, hopping, and pounces
  const tn = cat.notice, tc = cat.chase, [k0, k1] = cat.pounce;
  swap(tn, A.g, Cp.g);
  { const gB = ctx.hideAtStart(ctx.group()), top = Sw(cu, cv + slide, 34);
    add(poly([[top[0] - 1.3, top[1]], [top[0] + 2, top[1]], [top[0] + 2.8, top[1] + 16], [top[0] - 2.8, top[1] + 16]], mark, "T2", 60, [gT, gCat, gB]));
    add(poly([[top[0] - 2.2, top[1] - 7], [top[0] + 2.2, top[1] - 7], [top[0] + 2.2, top[1] - 2.6], [top[0] - 2.2, top[1] - 2.6]], mark, "T2", 60, [gT, gCat, gB]));
    add([T.alpha(xOfT(tn), gB, 1, 0), M(tn, gB, 0, 0, 4, 0.12, 3), M(tn + 0.12, gB, 0, 0, -4, 0.12, 2), T.alpha(xOfT(tc - 0.05), gB, 0, 0.1)]); }
  swap(tc, Cp.g, B.g);
  // the run: from its spot to `to` (just behind the cube at the pounce), with little hops every HOP s
  const runTo = cat.runTo, du = runTo[0] - cu, dv = runTo[1] - (cv + slide), HOP = 0.3;
  // first a quick side step out to the front strip (off the lane the cube just ran), then the run itself
  add([M(tc, gCat, 0, dv, 0, 0.25, 3), M(tc, gCat, du, 0, 0, k0 - tc, 0)]); timeline.push([tc, tc + 0.25, 0, dv, 0], [tc, k0, du, 0, 0]);
  for (let t = tc; t + HOP <= k0 + 1e-6; t += HOP) add([M(t, gCat, 0, 0, 4, HOP / 2, 3), M(t + HOP / 2, gCat, 0, 0, -4, HOP / 2, 2)]);
  // the pounce: an arc onto the cube's spot at the hand-over -- the cube is already on the next table (the escape)
  const land = cat.land, pu = land[0] - runTo[0], pv = land[1] - runTo[1], hk = (k1 - k0) / 2, hi = cat.leap || 36;
  add([M(k0, gCat, pu, pv, 0, k1 - k0, 0), M(k0, gCat, 0, 0, hi, hk, 3), M(k0 + hk, gCat, 0, 0, -hi, hk, 2)]);
  timeline.push([k0, k1, pu, pv, 0]);
  // its shadow on the table under it, riding with it (no hop)
  void gBits;
  return { objects: out, timeline, catAt: t => catAt(cat, slide, timeline, t) };
}

// where the cat's centre is at time t (table coords), from its moves
function catAt(cat, slide, timeline, t) {
  let u = cat.u, v = cat.v;
  for (const [a, b, du, dv] of timeline) { const f = t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a); u += du * f; v += dv * f; }
  void slide; return [u, v];
}

// the closet: a tall closed wardrobe standing on the floor just behind the table's back edge, two doors, two knobs
function closet(env, c) {
  const { stw, Sw, gT, C, poly, prism, floorH } = env, out = [], add = a => { for (const x of a) out.push(x); };
  const wood = { top: C([132, 96, 72]), front: C([112, 78, 58]), side: C([78, 54, 40]) }, line = C([40, 26, 20]), knob = C([210, 176, 110]);
  const u0 = c.u0, u1 = c.u1, v0 = c.v0 != null ? c.v0 : -46, v1 = c.v1 != null ? c.v1 : -18, H = c.h || 250, h0 = floorH;
  add(prism(stw, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], H, h0, wood, "T2", -27, [gT]));
  // the doors' seams on the front face (v = v1): one down the middle, one round each door, a plinth line
  const um = (u0 + u1) / 2, seam = (a, b, ha, hb, w = 1.2) => poly([Sw(a, v1, ha), Sw(b, v1, hb), Sw(b, v1, hb + w), Sw(a, v1, ha + w)], line, "T2", -24, [gT]);
  const vseam = (u, ha, hb) => poly([Sw(u - 0.8, v1, ha), Sw(u + 0.8, v1, ha), Sw(u + 0.8, v1, hb), Sw(u - 0.8, v1, hb)], line, "T2", -24, [gT]);
  add(vseam(um, h0 + 14, h0 + H - 10)); add(seam(u0 + 6, u1 - 6, h0 + 14, h0 + 14)); add(seam(u0 + 6, u1 - 6, h0 + H - 10, h0 + H - 10));
  add(vseam(u0 + 6, h0 + 14, h0 + H - 10)); add(vseam(u1 - 6, h0 + 14, h0 + H - 10));
  for (const ku of [um - 6, um + 6]) { const k = Sw(ku, v1, h0 + H * 0.5); add(poly([[k[0] - 2, k[1] - 2], [k[0] + 2, k[1] - 2], [k[0] + 2, k[1] + 2], [k[0] - 2, k[1] + 2]], knob, "T2", -23, [gT])); }
  return out;
}

// a wall shelf behind the table (the fallers' start: tools/depth3d.js `fall`): a plank on two brackets at height h over the
// table top, v just behind the back edge, a few cups that stay up on it
function shelf(env, c) {
  const { stw, Sw, gT, C, poly, prism } = env, out = [], add = a => { for (const x of a) out.push(x); };
  const wood = { top: C([150, 108, 76]), front: C([120, 84, 58]), side: C([88, 60, 42]) }, wall = C([58, 48, 60]);
  const u0 = c.u0, u1 = c.u1, v0 = c.v != null ? c.v - 8 : -86, v1 = v0 + 16, h = c.h || 120;
  // a strip of wall behind it, so it reads as on a wall, not floating
  add(poly([Sw(u0 - 20, v0, h - 60), Sw(u1 + 20, v0, h - 60), Sw(u1 + 20, v0, h + 70), Sw(u0 - 20, v0, h + 70)], wall, "T2", -34, [gT]));
  add(prism(stw, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 4, h - 4, wood, "T2", -26, [gT]));
  for (const bu of [u0 + 14, u1 - 14]) add(prism(stw, [[bu - 2, v0], [bu + 2, v0], [bu + 2, v0 + 3], [bu - 2, v0 + 3]], 18, h - 22, wood, "T2", -27, [gT]));
  const TH = require("./depththeme.js").get(c.theme || "kitchen"), tenv = { stw, Sw, C, poly, prism };
  let i = 1; for (const cu of c.cups || []) add(TH.hazard(tenv, cu, v0 + 8, h, i++, [gT]).map(q => Object.assign(q, { props: Object.assign(q.props, {}) })));
  return out;
}

// a TV standing on the table's far end, its screen facing back along the table (-u), toward the cube coming: the way into
// part 2 (tools/tvscene.js). c = { u, v0, v1, h0 (legs), h1 (top) }
function tv(env, c) {
  const { stw, Sw, gT, C, poly, prism } = env, out = [], add = a => { for (const x of a) out.push(x); };
  const body = { top: C([40, 40, 48]), front: C([30, 30, 36]), side: C([22, 22, 26]) }, leg = { top: C([60, 60, 66]), front: C([46, 46, 52]), side: C([34, 34, 40]) };
  const glass = C([90, 170, 240]), glow = C([170, 220, 255]), line = C([60, 130, 210]);
  const u = c.u, d = c.d || 16, v0 = c.v0, v1 = c.v1, h0 = c.h0 || 16, h1 = c.h1 || 130;
  for (const lv of [v0 + 12, v1 - 12]) add(prism(stw, [[u + 4, lv - 3], [u + 10, lv - 3], [u + 10, lv + 3], [u + 4, lv + 3]], h0, 0, leg, "T2", 30, [gT]));
  add(prism(stw, [[u, v0], [u + d, v0], [u + d, v1], [u, v1]], h1 - h0, h0, body, "T2", 32, [gT]));
  // the screen on the face toward the cube (u = u): glass, a lighter band, scan lines
  const m = 7, scr = [Sw(u - 0.3, v0 + m, h0 + m), Sw(u - 0.3, v1 - m, h0 + m), Sw(u - 0.3, v1 - m, h1 - m), Sw(u - 0.3, v0 + m, h1 - m)];
  add(poly(scr, glass, "T2", 40, [gT]));
  add(poly([Sw(u - 0.4, v0 + m, h1 - m - 18), Sw(u - 0.4, v1 - m, h1 - m - 18), Sw(u - 0.4, v1 - m, h1 - m - 8), Sw(u - 0.4, v0 + m, h1 - m - 8)], glow, "T2", 41, [gT]));
  for (let hh = h0 + m + 8; hh < h1 - m - 20; hh += 12) add(poly([Sw(u - 0.4, v0 + m, hh), Sw(u - 0.4, v1 - m, hh), Sw(u - 0.4, v1 - m, hh + 1.5), Sw(u - 0.4, v0 + m, hh + 1.5)], line, "T2", 41, [gT]));
  return out;
}

// every prop of a station
function build(env, props) {
  const out = []; let scene = null;
  if (props.closet) out.push(...closet(env, props.closet));
  if (props.shelf) out.push(...shelf(env, props.shelf));
  if (props.tv) out.push(...tv(env, props.tv));
  if (props.cat) { scene = catScene(env, props); out.push(...scene.objects); }
  return { objects: out, scene };
}

// the check: the cat never on a stand-in the cube reaches within AHEAD s, never on the lane ahead of the cube
// st = the station (at, tOfX, real), scene = build()'s scene -> [{level, what}]
function propCheck(st, props, scene) {
  const notes = []; if (!scene) return notes;
  const [t0, t1] = st.t, near = 14;
  for (let t = Math.max(st.tL, t0); t <= t1; t += 0.05) {
    const [cu, cv] = scene.catAt(t), [pu, pv] = st.at(t);
    for (const r of st.real) {
      const tr = st.tOfX(r.o.x); if (tr <= t || tr > t + AHEAD) continue;
      const [ru, rv] = st.at(tr);
      if (Math.hypot(ru - cu, rv - cv) < near + 12) { notes.push({ level: "FAIL", what: `props: the cat at ${t.toFixed(2)} s is on the ${r.kind} the cube reaches at ${tr.toFixed(2)} s` }); break; }
    }
    // the lane ahead of the cube: the cat's centre within the lane's half width + its own half width of a path point ahead
    for (let ta = t + 0.1; ta <= Math.min(t + AHEAD, t1); ta += 0.1) {
      const [au, av] = st.at(ta);
      if (Math.hypot(au - cu, av - cv) < 8 + 11 && au > pu) { notes.push({ level: "WARN", what: `props: the cat at ${t.toFixed(2)} s is on the lane the cube runs at ${ta.toFixed(2)} s` }); break; }
    }
  }
  // one note per kind is enough
  const seen = new Set(); return notes.filter(n => { const k = n.level + n.what.split(" at ")[0]; if (seen.has(k)) return false; seen.add(k); return true; });
}

module.exports = { build, propCheck, catParts, AHEAD };
