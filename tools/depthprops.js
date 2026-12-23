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
  // (Evgeni 2026-12-04 on HouseAdventure: "the cat is ugly"): a tabby with a light muzzle, chest and socks, a dark-tipped tail
  // that curls up, ears that narrow to a tip; kinds fur / dark / light (every drawer maps light, CAT_COL.light)
  for (const a of [[-9, -6], [6, 9]]) for (const b of [[-5, -2], [2, 5]]) { box(a[0], a[1], b[0], b[1], 2, 5, "fur"); box(a[0] - 0.3, a[1] + (a[0] > 0 ? 0.8 : 0.3), b[0], b[1], 0, 2, "light"); }
  box(-11, 11, -5, 5, 6, 10);
  box(-4, -2, -5.2, 5.2, 15.2, 0.9, "dark"); box(2, 4, -5.2, 5.2, 15.2, 0.9, "dark");   // two tabby stripes over the back
  box(9.5, 11.6, -3.5, 3.5, 7, 7, "light");                                            // the chest
  box(10, 19, -5, 5, 10, 10);
  box(18.9, 20.6, -2.6, 2.6, 10.5, 3.6, "light");                                      // the muzzle under the eyes
  box(12, 15, -5, -2, 20, 2.5, "dark"); box(12.6, 14.4, -4.4, -2.6, 22.5, 1.6, "dark");
  box(12, 15, 2, 5, 20, 2.5, "dark"); box(12.6, 14.4, 2.6, 4.4, 22.5, 1.6, "dark");
  box(-15, -11, -1.5, 1.5, 13, 3); box(-17, -14, -1.5, 1.5, 13, 8); box(-17.4, -13.6, -1.6, 1.6, 21, 3, "dark");
  if (o.paw) { box(11, 17, 1, 4, 0, 3, "dark", "paw"); box(16, 17.6, 1, 4, 0, 3, "light", "paw"); }
  return parts;
}

// THE cat, drawn anywhere (Evgeni 2026-11-30: "the cat is ugly in the second, can we reuse the exact same one as in the first
// table? ... its all the same cat"): catParts in the tables' projection (D3.U, D3.V) scaled by k, with an origin; the same
// fur, dark and eye colours as the table's cat. o = { x, y (screen spot of the cat's (0, 0, 0)), k, cu, cv, d, paw, C, z, zo,
// groups, pawGroups }. Returns the objects; the paw part goes in pawGroups when given.
// the cat's face up close (Evgeni 2026-11-30 on the TV cat: "the phase some more features while on tv"): o.face in drawCat --
// big eyes with slit pupils and a shine, a pink nose, a mouth, whiskers past the head, pink inside the ears. Drawn on the head's
// front plane (u 19 along d), in (b across, h up) cat units.
const FACE_COL = { eye: [200, 255, 80], pupil: [10, 10, 12], shine: [255, 255, 255], nose: [235, 135, 160], mouth: [18, 18, 22], whisker: [225, 225, 235], ear: [196, 112, 136] };
function catFace(D3, S, cu, cv, d, o, zo) {
  const out = [], z = o.z || "T2", n = [-d[1], d[0]], C = c => o.C(c);
  const at = (u, b, h) => S(cu + u * d[0] + b * n[0], cv + u * d[1] + b * n[1], h), F = (b, h) => at(19.05, b, h);
  const quad = (pts, c, dz) => out.push(...D3.poly(pts, C(c), z, zo + dz, o.groups));
  const line = (a, b, w, c, dz) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, px = -dy / L * w / 2, py = dx / L * w / 2;
    quad([[a[0] + px, a[1] + py], [b[0] + px, b[1] + py], [b[0] - px, b[1] - py], [a[0] - px, a[1] - py]], c, dz); };
  const k = o.k || 1;
  for (const s of [-1, 1]) {
    const b = 2.6 * s;
    quad([F(b - 1.7, 14.4), F(b + 1.7, 14.4), F(b + 1.7, 17.6), F(b - 1.7, 17.6)], FACE_COL.eye, 0);         // the eye
    quad([F(b - 0.35, 14.6), F(b + 0.35, 14.6), F(b + 0.35, 17.4), F(b - 0.35, 17.4)], FACE_COL.pupil, 1);  // a slit pupil
    quad([F(b - 1.2, 16.6), F(b - 0.6, 16.6), F(b - 0.6, 17.2), F(b - 1.2, 17.2)], FACE_COL.shine, 2);      // the shine
    for (const [h0, h1] of [[13.6, 14.4], [13.1, 13.1], [12.6, 11.8]]) line(F(1.6 * s, h0), F(8.5 * s, h1), Math.max(1.2, k * 0.25), FACE_COL.whisker, 2);
    line(F(0, 13.0), F(1.3 * s, 12.2), Math.max(1.4, k * 0.3), FACE_COL.mouth, 1);                          // the mouth
    const eu = 15.05, e0 = 2.6 * s, e1 = 4.4 * s;                                                              // inside the ear
    quad([at(eu, e0, 20.3), at(eu, e1, 20.3), at(eu, (e0 + e1) / 2, 23.4), at(eu, (e0 + e1) / 2, 23.4)], FACE_COL.ear, -1);
  }
  quad([F(-0.9, 14.0), F(0.9, 14.0), F(0, 13.0), F(0, 13.0)], FACE_COL.nose, 3);                            // the nose
  return out;
}
// toes and claws under a paw (Evgeni 2026-11-30: "the cat paws on the tv have fingers and nails"): along the paw's front bottom
// edge a..b (screen points), four toes split by dark lines, a pink bean on each, a cream claw curling down out of each
function catToes(D3, a, b, o) {
  const out = [], z = o.z || "T2", C = c => o.C(c), zo = o.zo || 0, g = o.groups, k = o.k || 1;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, dx = 0, dy = -1;   // down on the screen
  const P = (f, down) => [a[0] + (b[0] - a[0]) * f + dx * down, a[1] + (b[1] - a[1]) * f + dy * down];
  const quad = (pts, c, dz) => out.push(...D3.poly(pts, C(c), z, zo + dz, g));
  for (let i = 0; i < 4; i++) {
    const f0 = i / 4, f1 = (i + 1) / 4, fm = (f0 + f1) / 2, r = k * 1.5;
    quad([P(f0 + 0.02, -0.2 * k), P(f1 - 0.02, -0.2 * k), P(f1 - 0.06, r), P(f0 + 0.06, r)], o.toe || [64, 64, 76], 0);   // the toe, a bump under the edge
    quad([P(fm - 0.07, 0.1 * k), P(fm + 0.07, 0.2 * k), P(fm + 0.07, 1.1 * k), P(fm - 0.07, 1.1 * k)], FACE_COL.nose, 1);  // its bean
    quad([P(fm - 0.06, r - 0.1 * k), P(fm + 0.06, r - 0.1 * k), P(fm + 0.01, r + 2.8 * k), P(fm + 0.01, r + 2.8 * k)], [240, 234, 212], 2);   // the claw
    if (i) { const p = P(f0, -1.6 * k), q = P(f0, 0.5 * k); out.push(...D3.poly([[p[0] - ux * 0.8, p[1] - uy * 0.8], [p[0] + ux * 0.8, p[1] + uy * 0.8], [q[0] + ux * 0.8, q[1] + uy * 0.8], [q[0] - ux * 0.8, q[1] - uy * 0.8]], C([14, 14, 18]), z, zo + 1, g)); }
  }
  return out;
}

const CAT_COL = { fur: { top: [82, 82, 94], front: [58, 58, 68], side: [40, 40, 48] }, dark: { top: [46, 46, 54], front: [30, 30, 36], side: [22, 22, 26] }, light: { top: [232, 228, 222], front: [196, 190, 184], side: [160, 154, 150] }, eye: [200, 255, 80], pupil: [10, 10, 12] };
function drawCat(o) {
  const D3 = require("./depth3d.js"), k = o.k || 1, cu = o.cu || 0, cv = o.cv || 0, d = o.d || [-1, 0], out = [];
  const S = (u, v, h) => [o.x + k * (u * D3.U[0] + v * D3.V[0]), o.y + k * (u * D3.U[1] + v * D3.V[1] + h)], st = { S };
  const C3 = c => ({ top: o.C(c.top), front: o.C(c.front), side: o.C(c.side) }), fur = C3(CAT_COL.fur), dark = C3(CAT_COL.dark), light = C3(CAT_COL.light);
  const parts = catParts(cu, cv, d, { paw: o.paw }).map(q => Object.assign(q, { dep: depthOf(D3.U, D3.V, q.base.reduce((s2, b) => [s2[0] + b[0] / 4, s2[1] + b[1] / 4], [0, 0])) }));
  parts.sort((a, b) => b.dep - a.dep);
  let zo = o.zo || 0;
  for (const q of parts) { out.push(...D3.prism(st, q.base, q.h, q.h0, q.k === "dark" ? dark : q.k === "light" ? light : fur, o.z || "T2", zo, q.tag === "paw" && o.pawGroups ? o.pawGroups : o.groups)); zo += 3; }
  if (d[0] * D3.U[1] + d[1] * D3.V[1] < 0) for (const b of [-2.6, 2.6]) {
    const n = [-d[1], d[0]], c = [cu + 19 * d[0] + b * n[0], cv + 19 * d[1] + b * n[1]];
    const sq = (r, hh) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([x, y]) => S(c[0] + x * n[0], c[1] + x * n[1], hh + y));
    if (!o.face) { out.push(...D3.poly(sq(1.5, 16), o.C(CAT_COL.eye), o.z || "T2", zo, o.groups)); out.push(...D3.poly(sq(0.6, 16), o.C(CAT_COL.pupil), o.z || "T2", zo + 1, o.groups)); } }
  if (o.face && d[0] * D3.U[1] + d[1] * D3.V[1] < 0) { out.push(...catFace(D3, S, cu, cv, d, o, zo)); zo += 4; }
  return { objects: out, S, zoNext: zo + 2, fur, dark };
}

// screen depth of a point (u, v): bigger = farther (up the screen); draw far first
function depthOf(U, V, q) { return q[0] * U[1] + q[1] * V[1]; }

// the cat scene's objects and triggers. env: { st, stw, Sw, ctx, gT, C, poly, prism, U, V, xOfT, T, floorH, Lv }
function catScene(env, p) {
  const { stw, Sw, ctx, gT, C, poly, prism, U, V, xOfT, T, floorH } = env, out = [], add = a => { for (const x of a) out.push(x); };
  const M = (t, g, du, dv, dh, secs, ease = 0) => T.move(xOfT(t), g, du * U[0] + dv * V[0], du * U[1] + dv * V[1] + dh, secs, ease);
  const timeline = [];                                       // the cat's moves, for the check: [t0, t1, du, dv, dh]
  const fur = { top: C([82, 82, 94]), front: C([58, 58, 68]), side: C([40, 40, 48]) }, dark = { top: C([46, 46, 54]), front: C([30, 30, 36]), side: C([22, 22, 26]) };
  const light = { top: C(CAT_COL.light.top), front: C(CAT_COL.light.front), side: C(CAT_COL.light.side) };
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
      add(prism(stw, q.base, q.h, q.h0, q.k === "dark" ? dark : q.k === "light" ? light : fur, "T2", zo, groups)); zo += 3;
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
  for (const q of out) q.keep = true;          // what stays when the rest of the scene clears (depth3d handFade)
  return out;
}


// dressing (Evgeni 2026-11-30: "lets put some food on the table, some items beneath the table (similar to ones we gonna play
// later). and in any place where we have too much empty space ... small 3d/2d deco ... soft stuff"): deco only, never on the
// lane. props.dress = { seed, every: 46, lane: 26, under: true, wall: true }
//   table: plates with food (bread, an apple, cheese, a sandwich), forks, knives and spoons lying flat, glasses, a salt
//          shaker, napkins -- scattered off the lane (lane units from any path point), low on the near side (<= 8 high) so
//          they never cover the path (rule 11);
//   under: on the floor in front of the table: sneakers, socks, a slipper, a ball of yarn (the room part's things, a hint);
//   wall:  behind the table: a framed picture, a clock, a hanging plant, a window with curtains, each on its own wall patch.
const dressCache = new WeakMap();
function dressCols(C) {   // made once per build context: 2 stations share them (channels are few)
  let c = dressCache.get(C); if (c) return c;
  c = {
    plate: { top: C([250, 248, 242]), front: C([220, 218, 226]), side: C([180, 178, 190]) }, rim: C([228, 226, 232]), napkin: { top: C([236, 90, 80]), front: C([206, 70, 64]), side: C([170, 52, 50]) }, napkinD: C([196, 64, 60]), shine: C([255, 255, 255]),
    ice: { top: C([236, 248, 255]), front: C([210, 232, 246]), side: C([180, 210, 230]) }, grill: C([70, 36, 22]),
    bread: { top: C([232, 180, 104]), front: C([196, 134, 64]), side: C([150, 96, 44]) },
    apple: { top: C([226, 62, 56]), front: C([200, 44, 44]), side: C([150, 30, 32]) }, leaf: C([80, 170, 70]),
    cheese: { top: C([255, 214, 90]), front: C([240, 190, 60]), side: C([200, 150, 40]) },
    lettuce: C([120, 200, 90]), tomato: C([230, 70, 60]),
    steel: C([206, 210, 220]), steelD: C([150, 154, 168]),
    glass: { top: C([210, 236, 250], 0.5), front: C([190, 224, 246], 0.45), side: C([150, 190, 220], 0.45) }, juice: C([255, 170, 40], 0.75),
    salt: { top: C([240, 240, 244]), front: C([226, 226, 232]), side: C([180, 180, 192]) }, cap: C([170, 176, 190]),
    napkins: [C([236, 110, 100]), C([120, 180, 230]), C([250, 220, 120])],
    shoe: { top: C([60, 110, 200]), front: C([44, 88, 170]), side: C([30, 60, 120]) }, sole: { top: C([245, 245, 245]), front: C([226, 226, 230]), side: C([190, 190, 196]) },
    sock: [C([240, 120, 160]), C([120, 200, 230]), C([250, 210, 90])], slipper: { top: C([150, 110, 200]), front: C([126, 88, 176]), side: C([90, 60, 130]) },
    yarn: C([230, 80, 90]), yarnL: C([255, 140, 150]),
    wall: C([70, 58, 80]), frame: { top: C([170, 120, 70]), front: C([150, 100, 56]), side: C([110, 72, 40]) },
    sky: C([150, 200, 240]), hill: C([110, 180, 110]), clockF: C([244, 240, 230]), hand: C([40, 40, 48]),
    pot: { top: C([200, 110, 70]), front: C([176, 90, 56]), side: C([130, 64, 40]) }, plant: C([70, 160, 80]), plantD: C([50, 120, 60]),
    curtain: C([200, 80, 90]), win: C([170, 210, 240]),
    // round 21 (the family meal, the medals, the flower shelf)
    mat: [C([196, 70, 64]), C([70, 120, 170])], matE: C([240, 226, 200]),
    bottle: { top: C([60, 140, 80], 0.85), front: C([40, 120, 64], 0.85), side: C([26, 84, 44], 0.85) }, label: C([244, 236, 210]), cork: C([150, 104, 60]),
    wine: { top: C([150, 30, 60], 0.9), front: C([120, 20, 48], 0.9), side: C([84, 14, 34], 0.9) },
    jug: { top: C([250, 250, 255], 0.55), front: C([220, 236, 250], 0.5), side: C([170, 196, 220], 0.5) }, water: C([140, 200, 240], 0.6),
    dish: { top: C([246, 244, 236]), front: C([214, 210, 204]), side: C([176, 172, 168]) },
    roast: { top: C([196, 110, 52]), front: C([164, 84, 36]), side: C([120, 58, 24]) }, herb: C([96, 170, 70]),
    basket: { top: C([200, 150, 80]), front: C([176, 124, 60]), side: C([130, 88, 40]) }, bun: { top: C([236, 186, 110]), front: C([206, 150, 80]), side: C([160, 110, 56]) },
    salad: C([110, 190, 80]), saladD: C([70, 150, 60]),
    plaque: { top: C([130, 86, 48]), front: C([112, 72, 40]), side: C([80, 50, 28]) },
    ribbon: [C([220, 50, 60]), C([50, 100, 210]), C([240, 190, 50])], gold: C([255, 206, 60]), goldL: C([255, 240, 150]), silver: C([206, 210, 222]), bronze: C([206, 128, 64]),
    shelf: { top: C([176, 124, 74]), front: C([150, 102, 58]), side: C([112, 74, 40]) },
    vase: [{ top: C([90, 170, 210]), front: C([70, 146, 190]), side: C([48, 106, 146]) }, { top: C([230, 120, 90]), front: C([206, 96, 70]), side: C([160, 70, 50]) }],
    stem: C([70, 140, 60]), petal: [C([250, 110, 150]), C([255, 220, 80]), C([250, 250, 250]), C([180, 120, 240])], pistil: C([255, 190, 40]),
    room: { fl: C([74, 56, 50]), fl2: C([68, 51, 46]), rug: C([96, 70, 84]), rugE: C([120, 90, 104]), wallC: C([60, 50, 70]), wall2: C([66, 55, 76]), skirt: C([86, 72, 92]) },
  };
  dressCache.set(C, c); return c;
}
function dressing(env, d) {
  const { st, stw, Sw, gT, C, poly, prism, floorH, Lv } = env, out = [], add = a => { for (const x of a) out.push(x); };
  const Lu = st.tb.Lu, lane = d.lane || 26, every = d.every || 46; let seed = d.seed || 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffff) / 0x10000; };
  const pts = []; for (let t = st.path[0][0]; t <= st.path[st.path.length - 1][0]; t += 0.05) pts.push(st.at(t));
  const clear = (u, v, r) => pts.every(([a, b]) => Math.hypot(a - u, b - v) > lane + r);
  const pathV = u => { let best = null; for (const [a, b] of pts) if (!best || Math.abs(a - u) < Math.abs(best[0] - u)) best = [a, b]; return best ? best[1] : Lv / 2; };
  const P = (cols) => cols, oct = (u, v, r, n = 8, ru = r) => Array.from({ length: n }, (_, k) => [u + ru * Math.cos((k + 0.5) * 2 * Math.PI / n), v + r * Math.sin((k + 0.5) * 2 * Math.PI / n)]);
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  let g = [gT]; const z = "T2";
  const col = dressCols(C);
  const flat = (base, ch, h, zo) => poly(base.map(([a, b]) => Sw(a, b, h)), ch, z, zo, g);
  // one thing on the table, (u, v) its centre; near = in front of the lane (kept low)
  const thing = (k, u, v, near) => {
    const zo = near ? -9 : -12;
    if (k === 0) { add(prism(stw, oct(u, v, 9), 1.5, 0, col.plate, z, zo, g)); add(flat(oct(u, v, 6.5), col.rim, 1.6, zo + 1));
      add(prism(stw, rect(u - 5, u + 4, v - 3, v + 3), near ? 3 : 4, 1.6, col.bread, z, zo + 1, g)); }                       // toast on a plate
    else if (k === 1) { add(prism(stw, oct(u, v, 4, 8), near ? 6 : 7, 0, col.apple, z, zo, g)); const t = Sw(u, v, near ? 6 : 7);
      add(poly([[t[0], t[1]], [t[0] + 3, t[1] + 2.5], [t[0] + 1, t[1] + 3.5]], col.leaf, z, zo + 1, g)); }                    // an apple
    else if (k === 2) { add(prism(stw, oct(u, v, 9), 1.5, 0, col.plate, z, zo, g));
      add(prism(stw, [[u - 5, v - 4], [u + 5, v - 4], [u - 5, v + 4]], 4, 1.6, col.cheese, z, zo + 1, g)); }                   // a cheese wedge on a plate
    else if (k === 3) { const L = near ? 0 : 1; add(flat(rect(u - 9, u + 7, v - 0.8, v + 0.8), col.steel, 0.3, zo));             // fork, knife, spoon side by side
      add(flat(rect(u + 7, u + 11, v - 1.6, v + 1.6), col.steelD, 0.3, zo));
      add(flat(rect(u - 9, u + 11, v + 3.2, v + 4.4), col.steel, 0.3, zo));
      add(flat(rect(u - 9, u + 5, v - 4.4, v - 3.6), col.steel, 0.3, zo)); add(flat(oct(u + 8, v - 4, 2.4, 8, 3.2), col.steelD, 0.3, zo)); void L; }
    else if (k === 4) { const H = near ? 8 : 13; add(prism(stw, oct(u, v, 3.6), H, 0, col.glass, z, zo, g)); add(flat(oct(u, v, 2.9), col.juice, H * 0.6, zo + 1)); }  // a glass of juice
    else if (k === 5) { add(flat(rect(u - 8, u + 8, v - 7, v + 7), col.napkins[(u | 0) % 3], 0.2, zo - 1));                  // a napkin, a salt shaker on it
      if (!near) { add(prism(stw, oct(u + 2, v, 2.2), 7, 0.2, col.salt, z, zo, g)); add(prism(stw, oct(u + 2, v, 2.2), 1.5, 7.2, { top: col.cap, front: col.cap, side: col.cap }, z, zo + 1, g)); } }
    else { add(prism(stw, oct(u, v, 9), 1.5, 0, col.plate, z, zo, g));                                                           // a sandwich
      add(prism(stw, rect(u - 6, u + 6, v - 4, v + 4), 1.5, 1.6, col.bread, z, zo + 1, g)); add(flat(rect(u - 6.5, u + 6.5, v - 4.5, v + 4.5), col.lettuce, 3.2, zo + 2));
      add(flat(rect(u - 5, u + 5, v - 3, v + 3), col.tomato, 3.4, zo + 2)); add(prism(stw, rect(u - 6, u + 6, v - 4, v + 4), 1.5, 3.6, col.bread, z, zo + 3, g)); }
  };
  // the room around the table (the void was "too much empty space"): a floor of boards with a rug under the table, and the
  // back wall with a skirting board, all low contrast, just over the station's camera-locked cover (zo -30 / -29) and under the table (-22)
  if (d.room !== false) {
    const { fl, fl2, rug, rugE, wallC, wall2, skirt } = col.room;
    const vw = -60, A = -200, B = Lu + 300;
    for (let u = A, k = 0; u < B; u += 60, k++) add(poly([Sw(u, vw, floorH), Sw(u + 60, vw, floorH), Sw(u + 60, Lv + 160, floorH), Sw(u, Lv + 160, floorH)], k % 2 ? fl : fl2, z, -28, g));
    for (let u = A; u < B; u += 200) add(poly([Sw(u + 8, -20, floorH + 0.1), Sw(u + 192, -20, floorH + 0.1), Sw(u + 192, Lv + 70, floorH + 0.1), Sw(u + 8, Lv + 70, floorH + 0.1)], rug, z, -27, g)),
      add(poly([Sw(u + 8, Lv + 62, floorH + 0.2), Sw(u + 192, Lv + 62, floorH + 0.2), Sw(u + 192, Lv + 70, floorH + 0.2), Sw(u + 8, Lv + 70, floorH + 0.2)], rugE, z, -27, g));
    for (let u = A, k = 0; u < B; u += 50, k++) add(poly([Sw(u, vw, floorH), Sw(u + 50, vw, floorH), Sw(u + 50, vw, floorH + 420), Sw(u, vw, floorH + 420)], k % 3 ? wallC : wall2, z, -28, g));
    add(poly([Sw(A, vw + 0.5, floorH), Sw(B, vw + 0.5, floorH), Sw(B, vw + 0.5, floorH + 14), Sw(A, vw + 0.5, floorH + 14)], skirt, z, -27, g));
  }
  let placed = 0;
  // round 21 (Evgeni 2026-12-04: "on the table, make things more \"organized\" as if people actually are supposed to have means
  // and its not too random. add bottles, bigger dishes. thinking like a table for a \"real\" family meal"): d.meal lays the table
  // as for dinner -- a place setting every d.meal.every units on both sides of the lane (a mat, a plate with a meal, the fork
  // left, the knife right, a glass above the knife), and on the far side between them the shared things in a fixed round:
  // a roast on a big dish, a bottle, a bread basket, a salad bowl, a water jug. Near-side settings stay low (rule 11).
  const meal = d.meal && ((u, pv) => {
    const M = d.meal === true ? {} : d.meal, sp = M.every || 64, k = Math.round(u / sp);
    // round 23 (Evgeni 2026-12-04: "as the cat moves on the plates, they all fall on where it goes"): a setting on the cat's run
    // (d.cat: its chase along runTo) gets a group of its own; when the cat gets there it is swept off the near edge, falls to the
    // floor and breaks (as the cup does)
    const knockT = (uu, v) => { const c = d.cat; if (!c || !c.runTo) return null; const [ru, rv] = c.runTo;
      if (uu < c.u + 20 || uu > ru + 4 || Math.abs(v - rv) > 16) return null; return c.chase + 0.25 + (uu - c.u) / (ru - c.u) * (c.pounce[0] - c.chase - 0.25); };
    const setting = (uu, v, near) => { const tk = knockT(uu + 5, v), g0 = g, gS = tk != null ? env.ctx.group() : null; if (gS) g = [gT, gS];
      setting0(uu, v, near); g = g0; if (gS) knocked.push({ t: tk, g: gS, u: uu, v }); };
    const setting0 = (uu, v, near) => { const zo = near ? -10 : -13, mat = col.mat[k % 2];
      add(flat(rect(uu - 11, uu + 21, v - 8, v + 8), mat, 0.15, zo - 1)); add(flat(rect(uu - 11, uu + 21, near ? v + 6.5 : v - 8, near ? v + 8 : v - 6.5), col.matE, 0.2, zo - 1));
      add(prism(stw, oct(uu, v, 7.5), 1.4, 0.2, col.plate, z, zo, g)); add(flat(oct(uu, v, 5.2), col.rim, 1.7, zo + 1));
      const food = k % 3; if (food === 0) { add(prism(stw, rect(uu - 3.5, uu + 3.5, v - 2.5, v + 2.5), 2.2, 1.7, col.roast, z, zo + 2, g)); add(flat(oct(uu + 3, v + 2, 1.6), col.herb, 4, zo + 3)); }
      else if (food === 1) { add(flat(oct(uu - 1, v, 3.5), col.salad, 1.9, zo + 2)); add(flat(oct(uu + 2, v - 1, 1.8), col.tomato, 2.1, zo + 3)); add(flat(oct(uu - 2, v + 2, 1.4), col.saladD, 2.1, zo + 3)); }
      else add(prism(stw, rect(uu - 4, uu + 4, v - 3, v + 3), near ? 2 : 3, 1.7, col.bread, z, zo + 2, g));
      // round 22 (Evgeni's sketch: a plate, the spoon beside it, the glass beside that): spoon handle toward the edge, bowl inward
      const sb = near ? v - 4.5 : v + 4.5; add(flat(rect(uu + 9.5, uu + 10.7, Math.min(v, sb) - (near ? 0 : 5), Math.max(v, sb) + (near ? 5 : 0)), col.steel, 0.3, zo)); add(flat(oct(uu + 10.1, sb, 2.2, 8, 3), col.steelD, 0.35, zo + 1));
      const H = near ? 7 : 11; add(prism(stw, oct(uu + 17, v, 2.6), H, 0, col.glass, z, zo + 2, g)); add(flat(oct(uu + 17, v, 2), k % 2 ? col.juice : col.water, H * 0.55, zo + 3));
      // round 23 (Evgeni 2026-12-04: "bit more detailed things on picture"): a folded napkin and a fork on the plate's other
      // side, a shine on the plate's rim, an ice cube and a light streak in the glass, a crumb of sauce on the food
      add(prism(stw, rect(uu - 10, uu - 5.5, v - 4, v + 4), 0.8, 0.2, col.napkin, z, zo, g)); add(flat(rect(uu - 9.9, uu - 5.6, v - 0.3, v + 0.3), col.napkinD, 1.05, zo + 1));
      add(flat(rect(uu - 8.2, uu - 7.4, v - 4.5, v + 4.5), col.steel, 1.1, zo + 2)); for (const dv of [-1, 0, 1]) add(flat(rect(uu - 8.4, uu - 8.0 + 0.2, v + (near ? -1 : 1) * 4.5 + dv * 0.8 - 0.2, v + (near ? -1 : 1) * 4.5 + dv * 0.8 + 0.2), col.steelD, 1.15, zo + 3));
      add(flat([[uu - 6, v - 4.5], [uu - 2, v - 6.4], [uu - 1.4, v - 5.8], [uu - 5.4, v - 3.9]], col.shine, 1.75, zo + 2));
      add(prism(stw, rect(uu + 16, uu + 18, v - 1, v + 1), 1.6, H * 0.55 - 1, col.ice, z, zo + 4, g));
      { const a = Sw(uu + 15.2, v + 2.4, 1), b = Sw(uu + 15.2, v + 2.4, H - 1); add(poly([[a[0] - 0.5, a[1]], [a[0] + 0.5, a[1]], [b[0] + 0.5, b[1]], [b[0] - 0.5, b[1]]], col.shine, z, zo + 5, g)); }
      if (food === 0) for (const dd of [-1.6, 0, 1.6]) add(flat(rect(uu - 3 + dd, uu - 2.4 + dd, v - 2.3, v + 2.3), col.grill, 3.95, zo + 3));
      placed++; };
    const shared = (uu, v, j) => { const zo = -14;
      if (j === 0) { add(prism(stw, oct(uu, v, 7, 10, 14), 2, 0, col.dish, z, zo, g)); add(flat(oct(uu, v, 5.5, 10, 12), col.rim, 2.1, zo + 1));
        add(prism(stw, oct(uu, v, 4.5, 8, 9), 6, 2.1, col.roast, z, zo + 2, g)); for (const dx of [-7, 7]) add(flat(oct(uu + dx, v + 3, 1.8), col.herb, 2.3, zo + 3)); }   // the roast on a big oval dish
      else if (j === 1) { const wine = k % 2 ? col.wine : col.bottle; add(prism(stw, oct(uu, v, 3.6), 18, 0, wine, z, zo, g)); add(prism(stw, oct(uu, v, 1.5), 7, 18, wine, z, zo + 1, g));
        add(prism(stw, oct(uu, v, 1.6), 2, 25, { top: col.cork, front: col.cork, side: col.cork }, z, zo + 2, g));
        add(poly([Sw(uu - 3.3, v + 3.3, 6), Sw(uu + 3.3, v + 3.3, 6), Sw(uu + 3.3, v + 3.3, 12), Sw(uu - 3.3, v + 3.3, 12)], col.label, z, zo + 3, g)); }        // a bottle with a label
      else if (j === 2) { add(prism(stw, rect(uu - 10, uu + 10, v - 6, v + 6), 5, 0, col.basket, z, zo, g));
        for (const [du, dv] of [[-5, -2], [1, 1], [6, -2], [-2, 3]]) add(prism(stw, oct(uu + du, v + dv, 3.2), 3, 5, col.bun, z, zo + 1, g)); }                   // a bread basket
      else if (j === 3) { add(prism(stw, oct(uu, v, 8, 10), 5, 0, col.dish, z, zo, g)); add(flat(oct(uu, v, 7, 10), col.salad, 5.1, zo + 1));
        for (const [du, dv, c] of [[-3, -2, col.tomato], [3, 1, col.saladD], [0, 3, col.tomato], [-4, 3, col.saladD]]) add(flat(oct(uu + du, v + dv, 1.6), c, 5.3, zo + 2)); }   // a salad bowl
      else { add(prism(stw, oct(uu, v, 4.5), 16, 0, col.jug, z, zo, g)); add(flat(oct(uu, v, 4), col.water, 10, zo + 1)); add(prism(stw, rect(uu + 4, uu + 7, v - 1, v + 1), 9, 4, col.jug, z, zo + 1, g)); }   // a water jug
      placed++; };
    // round 22 (Evgeni 2026-12-04: "the dishes are too organized, and they are far from the table ... align like a real meal", his
    // sketch: settings at the table's edges where people sit, a few on each side, not one in every slot): a seat at the far edge
    // or the near edge (or both), the shared dishes in the middle between the far seats and the lane, the gaps uneven
    const r = rnd(), farE = 13, nearE = Lv - 13, onRun = knockT(u + 5, nearE) != null, sides = onRun ? [false, true] : r < 0.35 ? [false] : r < 0.7 ? [true] : [false, true];
    for (const near of sides) { const v = near ? nearE : farE; if (clear(u, v, 10) && clear(u + 17, v, 6)) setting(u, v, near); }
    const um = u + sp * (0.45 + rnd() * 0.2), pm = pathV(um), fm = (farE + 18 + pm - lane - 8) / 2;
    if (um < Lu - 24 && rnd() < 0.6 && fm >= farE + 14 && clear(um, fm, 12)) shared(um, fm, (k + (rnd() * 5 | 0)) % 5);
  });
  const knocked = [];
  if (meal) for (let u = 30; u < Lu - 40; u += (d.meal.every || 64) * (0.8 + rnd() * 0.8)) meal(u, pathV(u));
  if (knocked.length) { const { T, xOfT, U, V } = env, M = (t, gg, du, dv, dh, secs, ease = 0) => T.move(xOfT(t), gg, du * U[0] + dv * V[0], du * U[1] + dv * V[1] + dh, secs, ease);
    for (const q of knocked) { const off = Lv + 10 - q.v, fall = 0.4;      // a paw swipe: out over the edge, then down past the table's front
      add([M(q.t, q.g, 4, off, 3, 0.16, 3), M(q.t + 0.16, q.g, 0, 6, floorH, fall, 2), T.alpha(xOfT(q.t + 0.16 + fall), q.g, 0, 0)]);
      const fu = q.u, fv = Lv + 16, tb = q.t + 0.16 + fall;
      for (let j = 0; j < 4; j++) { const gg = env.ctx.hideAtStart(env.ctx.group()), an = j * 1.6 + 0.3, s2 = 2 + (j % 2);
        const tri = [[0, s2], [s2 * 0.9, -s2 * 0.6], [-s2 * 0.9, -s2 * 0.5]].map(([a, b]) => Sw(fu + a, fv + b, floorH + 1));
        add(poly(tri, j % 2 ? col.plate.front : col.plate.side, z, -20, [gT, gg]));
        add([T.alpha(xOfT(tb), gg, 1, 0), M(tb, gg, 8 * Math.cos(an), 4 * Math.sin(an), 0, 0.3, 3), M(tb, gg, 0, 0, 5, 0.12, 3), M(tb + 0.12, gg, 0, 0, -5, 0.15, 2)]); } } }
  else for (let u = 24; u < Lu - 24; u += every * (0.7 + rnd() * 0.6)) {
    const pv = pathV(u);
    for (const side of [-1, 1]) {                                          // one behind the lane, one in front, when there is room
      const room = side < 0 ? pv - lane - 14 : Lv - 12 - (pv + lane);
      if (room < 6 || rnd() < 0.25) continue;
      const v = side < 0 ? 12 + rnd() * room : pv + lane + 2 + rnd() * room, uu = u + (rnd() - 0.5) * 16;
      if (!clear(uu, v, 10)) continue;
      thing(Math.floor(rnd() * 7), uu, v, side > 0); placed++;
    }
  }
  // under the table: the room part's things on the floor just in front of the table (a hint of what is coming)
  if (d.under !== false) for (let u = 60, k = 0; u < Lu - 40; u += 150 + rnd() * 120, k++) {
    const v = Lv + 18 + rnd() * 18, h = floorH, kind = k % 4;
    if (kind === 0) { add(prism(stw, rect(u - 12, u + 12, v - 5, v + 5), 3, h, col.sole, z, -26, g)); add(prism(stw, [[u - 11, v - 4.5], [u + 4, v - 4.5], [u + 11, v - 2], [u + 11, v + 2], [u + 4, v + 4.5], [u - 11, v + 4.5]], 7, h + 3, col.shoe, z, -25, g));
      add(prism(stw, rect(u - 11, u - 3, v - 4.5, v + 4.5), 5, h + 10, col.shoe, z, -24, g)); }                                     // a sneaker
    else if (kind === 1) { const c = col.sock[k % 3]; add(flat(rect(u - 12, u + 2, v - 3, v + 3), c, h + 0.3, -26)); add(flat(rect(u - 2, u + 4, v - 3, v + 8), c, h + 0.3, -26)); }   // a sock, lying flat
    else if (kind === 2) { add(prism(stw, [[u - 11, v - 5], [u + 9, v - 5], [u + 12, v], [u + 9, v + 5], [u - 11, v + 5]], 3, h, col.slipper, z, -26, g)); add(prism(stw, rect(u + 1, u + 9, v - 5, v + 5), 3, h + 3, col.slipper, z, -25, g)); }   // a slipper
    else { const c = Sw(u, v, h + 8); add([require("./scenekit.js").obj(497, c[0], c[1], { ch: col.yarn, z, zo: -25, s: 0.55, groups: g })]);
      for (let i = 0; i < 3; i++) add(poly([[c[0] - 7, c[1] - 4 + i * 4], [c[0] + 7, c[1] - 2 + i * 4], [c[0] + 7, c[1] - 1 + i * 4], [c[0] - 7, c[1] - 3 + i * 4]], col.yarnL, z, -24, g)); }   // a ball of yarn
  }
  // the wall behind the table: soft things on their own patch of wall, far apart
  // round 21 (Evgeni 2026-12-04: "more things on the walls - medals, shelves with flowers"): d.wallKinds picks the order (0 picture,
  // 1 clock, 2 hanging plant, 3 window, 4 a medal board, 5 a shelf with flower vases), d.wallEvery the spacing
  const wallKinds = d.wallKinds || [0, 1, 2, 3], wE = d.wallEvery || [260, 140];
  if (d.wall !== false) for (let u = 80, k = 0; u < Lu - 60; u += wE[0] + rnd() * wE[1], k++) {
    if (d.skipWall && d.skipWall.some(([a, b]) => u > a - 60 && u < b + 60)) continue;
    // d.clock false: no clock (HouseAdventure 2026-11-30: GD dims the clock's 497 face to grey ~0.1 s after it comes into view,
    // no trigger on its channel or group, the rim and hands unchanged -- autorun frames; he saw it as a flash). A picture instead.
    const v = -60, h0 = 150, kind0 = wallKinds[k % wallKinds.length], kind = (kind0 === 1 && d.clock === false) ? 0 : kind0, W = (u0, u1, a, b) => poly([Sw(u0, v, a), Sw(u1, v, a), Sw(u1, v, b), Sw(u0, v, b)], col.room.wall2, z, -27, g);
    add(W(u - 40, u + 40, h0 - 30, h0 + 110));
    if (kind === 0) { add(prism(stw, rect(u - 26, u + 26, v, v + 3), 60, h0, col.frame, z, -26, g));                                  // a picture: sky over hills
      add(poly([Sw(u - 22, v + 3.1, h0 + 4), Sw(u + 22, v + 3.1, h0 + 4), Sw(u + 22, v + 3.1, h0 + 56), Sw(u - 22, v + 3.1, h0 + 56)], col.sky, z, -25, g));
      add(poly([Sw(u - 22, v + 3.2, h0 + 4), Sw(u + 22, v + 3.2, h0 + 4), Sw(u + 22, v + 3.2, h0 + 22), Sw(u + 6, v + 3.2, h0 + 30), Sw(u - 22, v + 3.2, h0 + 20)], col.hill, z, -24, g)); }
    else if (kind === 1) { const c = Sw(u, v + 2, h0 + 40), K = require("./scenekit.js");                                              // a wall clock
      add([K.obj(497, c[0], c[1], { ch: col.frame.front, z, zo: -26, s: 0.95, groups: g }), K.obj(497, c[0], c[1], { ch: col.clockF, z, zo: -25, s: 0.8, groups: g })]);
      add(poly([[c[0] - 1, c[1]], [c[0] + 1, c[1]], [c[0] + 1, c[1] + 10], [c[0] - 1, c[1] + 10]], col.hand, z, -24, g)); add(poly([[c[0], c[1] - 1], [c[0] + 7, c[1] - 1], [c[0] + 7, c[1] + 1], [c[0], c[1] + 1]], col.hand, z, -24, g)); }
    else if (kind === 2) { add(prism(stw, oct(u, v + 10, 7), 10, h0 + 30, col.pot, z, -26, g));                                         // a hanging plant
      const t = Sw(u, v + 10, h0 + 40); add(poly([[t[0], t[1] + 92], [t[0] + 0.6, t[1] + 92], [t[0] + 0.6, t[1] + 2], [t[0], t[1] + 2]], col.hand, z, -27, g));
      for (let i = 0; i < 5; i++) { const a = (i - 2) * 6; add(poly([[t[0] + a, t[1]], [t[0] + a * 1.6 + 3, t[1] - 14 - (i % 2) * 8], [t[0] + a * 1.6 - 3, t[1] - 16 - (i % 2) * 8]], i % 2 ? col.plantD : col.plant, z, -25, g)); } }
    else if (kind === 4) { const K = require("./scenekit.js");                                                                           // a medal board
      add(prism(stw, rect(u - 30, u + 30, v, v + 3), 62, h0 - 4, col.plaque, z, -26, g));
      [[col.gold, col.ribbon[0]], [col.silver, col.ribbon[1]], [col.bronze, col.ribbon[2]]].forEach(([m, rb], i) => { const uu = u - 18 + i * 18, top = h0 + 52;
        add(poly([Sw(uu - 5, v + 3.1, top), Sw(uu + 5, v + 3.1, top), Sw(uu + 1.5, v + 3.1, top - 22), Sw(uu - 1.5, v + 3.1, top - 22)], rb, z, -25, g));
        add(poly([Sw(uu - 5, v + 3.2, top), Sw(uu - 1, v + 3.2, top), Sw(uu - 1, v + 3.2, top - 12), Sw(uu - 5, v + 3.2, top - 8)], col.matE, z, -25, g));
        const c = Sw(uu, v + 3.3, top - 28); add([K.obj(497, c[0], c[1], { ch: m, z, zo: -24, s: 0.36, groups: g }), K.obj(497, c[0] - 1, c[1] + 1, { ch: col.goldL, z, zo: -23, s: 0.14, groups: g })]); });
      add(poly([Sw(u - 22, v + 3.1, h0 + 2), Sw(u + 22, v + 3.1, h0 + 2), Sw(u + 22, v + 3.1, h0 + 8), Sw(u - 22, v + 3.1, h0 + 8)], col.gold, z, -25, g)); }   // a name plate
    else if (kind === 5) { const K = require("./scenekit.js"), sh = h0 + 10;                                                            // a shelf with flower vases
      add(prism(stw, rect(u - 38, u + 38, v, v + 13), 4, sh, col.shelf, z, -26, g));
      for (const s2 of [-1, 1]) add(prism(stw, rect(u + s2 * 28 - 2, u + s2 * 28 + 2, v, v + 3), 12, sh - 12, col.shelf, z, -27, g));   // brackets
      [[-22, 0, 14], [2, 1, 10], [24, 0, 16]].forEach(([du, vi, H], i) => { const uu = u + du, vv = v + 7;
        add(prism(stw, oct(uu, vv, 4.5, 8), H, sh + 4, col.vase[vi], z, -25, g));
        const t = Sw(uu, vv, sh + 4 + H);
        for (let f = 0; f < 3; f++) { const a = (f - 1) * 7, L = 16 + (f % 2) * 7, p = [t[0] + a, t[1] + L];
          add(poly([[t[0] - 0.6, t[1]], [t[0] + 0.6, t[1]], [p[0] + 0.6, p[1]], [p[0] - 0.6, p[1]]], col.stem, z, -24, g));
          add([K.obj(497, p[0], p[1], { ch: col.petal[(i + f) % col.petal.length], z, zo: -23, s: 0.3, groups: g }), K.obj(497, p[0], p[1], { ch: col.pistil, z, zo: -22, s: 0.11, groups: g })]); }
        add(poly([[t[0] - 2, t[1] + 6], [t[0] - 9, t[1] + 11], [t[0] - 3, t[1] + 9]], col.leaf, z, -24, g)); });
      add(prism(stw, rect(u - 10, u - 6, v + 3, v + 11), 12, sh + 4, col.frame, z, -25, g)); }   // a book leaning by them
    else { add(prism(stw, rect(u - 30, u + 30, v, v + 3), 80, h0 - 10, col.frame, z, -26, g));                                          // a window with curtains
      add(poly([Sw(u - 26, v + 3.1, h0 - 6), Sw(u + 26, v + 3.1, h0 - 6), Sw(u + 26, v + 3.1, h0 + 66), Sw(u - 26, v + 3.1, h0 + 66)], col.win, z, -25, g));
      for (const s of [-1, 1]) add(poly([Sw(u + s * 34, v + 4, h0 - 14), Sw(u + s * 20, v + 4, h0 - 14), Sw(u + s * 24, v + 4, h0 + 74), Sw(u + s * 36, v + 4, h0 + 74)], col.curtain, z, -24, g)); }
  }
  return { objects: out, placed };
}

// every prop of a station
function build(env, props) {
  const out = []; let scene = null;
  if (props.closet) out.push(...closet(env, props.closet));
  if (props.shelf) out.push(...shelf(env, props.shelf));
  if (props.tv) out.push(...tv(env, props.tv));
  if (props.dress) out.push(...dressing(env, Object.assign({ cat: props.cat }, props.dress)).objects);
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

module.exports = { catFace, catToes, dressing, build, propCheck, catParts, drawCat, CAT_COL, AHEAD };
