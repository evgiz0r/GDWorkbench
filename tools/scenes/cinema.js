// tools/scenes/cinema.js -- the cinema lab's scene (spec specs/lab_cinema.json, made by tools/cinemalab.js): three story
// tricks from Evgeni's ideas (2026-11-28, after playing a story level), built from GD's camera and player triggers:
//   A  a 3D table: the screen becomes a room with a table in perspective, the icon a drawn 3D cube walking into the depth and
//      jumping pyramids that stand for the real spikes (v2; v1 was a flat desk with the camera turned, "not like you imagine").
//   B  a fake death: the cube bonks into a wall, a death burst (shards + a ring in the player's colour 1005), shake, a zoom
//      punch, the player hidden (1612) ... and a second later it is there again (1613) with a ghost trail. The wall is deco.
//   C  ship gameplay with the view spinning around the middle: camera rotate BY 360 (key 70), re-fired every 4 s.
// spec.cinema = {table: [t0, t1], wall: t, spin: [t0, t1]} in level seconds. Camera triggers show only in GD (EFFECTS.md).
"use strict";
const FX = require("../effects.js"), K = require("../scenekit.js");
const T = FX.T, E = FX.E, D = (id, x, y, o) => K.obj(id, x, y, o);
module.exports = function ({ spec, xOfT, header, objects }) {
  const C = spec.cinema, TPS = 240, path = [];
  for (let i = 0; i <= 40 * TPS; i++) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 3701, ch0: 820 }), out = [], add = (...as) => { for (const a of as) for (const o of a) out.push(o); };

  // ---- A: a real 3D table (v2, Evgeni: "more like actual 3d table, like you imagine, and im a 3d cube, jumping towards in
  // 3d"). GD has no 3D, so it is faked: the screen is covered by a room with a table drawn in true perspective (one eye, one
  // vanishing point), all locked to the camera; the real icon is hidden and a drawn cube (lit top, front, shaded side) walks
  // across the table into the depth -- moved and scaled in 4 legs that follow the projection -- and lifts by the real
  // player's y (lock to player y, smaller the farther it is). Every real spike under the cover is a pyramid on the table at
  // the depth the cube has when the real player reaches it, so jumping the pyramid IS jumping the spike.
  // v3 (Evgeni 2026-11-28 15:03: "can we make the original cube, and keep only the table one. make some easier obstacles"):
  // spec.cinema.realCube = the player's own icon and the real spikes play ON the table (it is drawn behind the gameplay, on
  // the B layers, its near edge at the ground line); no drawn cube, no pyramids, the player is never hidden.
  if (C.table) {
    const real = !!C.realCube, Z2 = real ? "B2" : "T2";
    const [t0, t1] = C.table, tL = t0 - 0.8, xL = xOfT(tL), dur = t1 + 0.8 - tL;
    // the eye: screen x = VX + F X / Z, y = VY + F (Y - 1) / Z; the table top is Y = 0 from Z = 1 (near edge) to Z = 3
    const VX = 110, VY = 300, F = 340, P = (X, Y, Z) => [xL + VX + F * X / Z, VY + F * (Y - 1) / Z];
    const tOf = x => { let lo = t0 - 1, hi = t1 + 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (xOfT(m) < x) lo = m; else hi = m; } return lo; };
    const sTab = ctx.hideAtStart(ctx.group()), sCube = ctx.hideAtStart(ctx.group()), sShadow = ctx.hideAtStart(ctx.group());
    const cC = ctx.group(), cS = ctx.group();                       // scale centres of the cube and its shadow
    const room = ctx.channel([30, 24, 36]), wall = ctx.channel([46, 38, 52]), wood = ctx.channel([176, 118, 66]), woodD = ctx.channel([120, 76, 40]);
    const grain = ctx.channel([146, 96, 52]), lip = ctx.channel([214, 166, 108]), dark = ctx.channel([14, 10, 16]), shade = ctx.channel([0, 0, 0], { opacity: 0.45 });
    const spk = ctx.channel([40, 40, 48]), spkL = ctx.channel([230, 230, 240]), cer = ctx.channel([226, 232, 240]), coffee = ctx.channel([70, 40, 24]);
    // a convex polygon (world y-up points) -> GD right triangles (693), exactly (tools/svg2gd.js triToRight, a y-down frame)
    const SV = require("../svg2gd.js");
    const poly = (pts, ch, z, zo, groups, o = {}) => {
      const out = [];
      for (let i = 1; i + 1 < pts.length; i++) for (const t of SV.triToRight([pts[0], pts[i], pts[i + 1]].map(([x, y]) => [x, -y]), null, 1, 0.6))
        out.push(D(693, t.x, -t.y, { ch, z, zo, sx: t.w / 30, sy: t.h / 30, rot: ((t.rot % 360) + 360) % 360, flipX: !!t.fx, groups, hsv: o.hsv }));
      return out;
    };
    // the room: one cover over the whole screen (hides the real level under it), a wall band, the table and its front edge
    add([D(211, xL + 85, 75, { ch: room, z: Z2, zo: 0, sx: 22, sy: 13, groups: [sTab] }), D(211, xL + 85, 232, { ch: wall, z: Z2, zo: 1, sx: 22, sy: 3.2, groups: [sTab] })]);
    const corner = (X, Z) => P(X, 0, Z);
    add(poly([corner(-1.2, 1), corner(1.05, 1), corner(1.05, 3), corner(-1.2, 3)], wood, Z2, 2, [sTab]));
    add(poly([corner(-1.2, 1), corner(1.05, 1), [P(1.05, 0, 1)[0], P(1.05, 0, 1)[1] - 26], [P(-1.2, 0, 1)[0], P(-1.2, 0, 1)[1] - 26]], woodD, Z2, 3, [sTab]));
    add(poly([corner(-1.2, 2.96), corner(1.05, 2.96), corner(1.05, 3), corner(-1.2, 3)], lip, Z2, 3, [sTab]));
    for (let X = -1.0; X < 1.0; X += 0.25) add(poly([corner(X - 0.006, 1), corner(X + 0.006, 1), corner(X + 0.006, 3), corner(X - 0.006, 3)], grain, Z2, 3, [sTab]));
    for (const Z of [1.4, 1.9, 2.5]) add(poly([corner(-1.2, Z), corner(1.05, Z), corner(1.05, Z + 0.012), corner(-1.2, Z + 0.012)], grain, Z2, 3, [sTab]));
    // a mug at the far right corner (it reads the scale: something you know the size of)
    { const [mx, my] = P(0.75, 0, 2.6), h = F * 0.32 / 2.6, w = F * 0.22 / 2.6;
      add([D(211, mx, my + h / 2, { ch: cer, z: Z2, zo: 6, sx: w / 30, sy: h / 30, groups: [sTab] }), D(497, mx, my + h, { ch: coffee, z: Z2, zo: 7, sx: w / 50, sy: w / 150, groups: [sTab] }),
        D(497, mx, my, { ch: cer, z: Z2, zo: 5, sx: w / 50, sy: w / 150, groups: [sTab] }), D(497, mx + w * 0.55, my + h * 0.55, { ch: cer, z: Z2, zo: 4, s: h * 0.5 / 50, groups: [sTab] })]); }
    // the cube's walk: base centre from (X, Z) = (-0.78, 1.25) to (-0.16, 2.75), at an even 3D speed
    const e = 0.18, A0 = [-0.78, 1.25], A1 = [-0.16, 2.75], at = t => { const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); return [A0[0] + (A1[0] - A0[0]) * u, A0[1] + (A1[1] - A0[1]) * u]; };
    // the drawn cube, as seen from its start: silhouette outline, top, front, the side facing the middle
    if (!real) { const [X, Z] = A0, c = (dx, y, dz) => P(X + dx, y, Z + dz * 0.55), h = e / 2;   // depth drawn at 0.55: seen this close, a true-depth cube reads as a long box
      const top = [c(-h, e, -h), c(h, e, -h), c(h, e, h), c(-h, e, h)], front = [c(-h, 0, -h), c(h, 0, -h), c(h, e, -h), c(-h, e, -h)], side = [c(h, 0, -h), c(h, 0, h), c(h, e, h), c(h, e, -h)];
      const hull = [c(-h, 0, -h), c(h, 0, -h), c(h, 0, h), c(h, e, h), c(-h, e, h), c(-h, e, -h)], [bx, by] = P(X, 0, Z);
      const grow = pts => pts.map(([x, y]) => [bx + (x - bx) * 1.05, by + (y - by) * 1.04 - 1]);
      add(poly(grow(hull), dark, "T3", 0, [sCube]));
      // the faces: the icon's look (spec.cinema.cube = {top, front, side, eye}; default lime with a cyan eye, like the icon in
      // the recordings), each face its own channel -- no HSV or see-through overlays, which the viewer does not draw
      const cc = C.cube || {}, cT = ctx.channel(cc.top || [150, 255, 40]), cF = ctx.channel(cc.front || [110, 210, 10]), cSd = ctx.channel(cc.side || [62, 128, 0]);
      const cEye = ctx.channel(cc.eye || [0, 240, 255]);
      add(poly(top, cT, "T3", 1, [sCube]), poly(front, cF, "T3", 2, [sCube]), poly(side, cSd, "T3", 2, [sCube]));
      // the icon's face on the front: nested squares (the front is parallel to the screen, so they are plain squares)
      const [fx0, fy0] = c(-h, 0, -h), [fx1, fy1] = c(h, e, -h), fw = fx1 - fx0, fcx = (fx0 + fx1) / 2, fcy = (fy0 + fy1) / 2;
      [[0.66, dark], [0.5, cF], [0.32, dark], [0.22, cEye]].forEach(([k, ch], i) => add([D(211, fcx, fcy, { ch, z: "T3", zo: 4 + i, s: fw * k / 30, groups: [sCube] })]));
      add([D(211, bx, by + F * e / 2 / Z, { ch: dark, z: "T3", zo: -5, s: 0.05, groups: [sCube, cC] })]);
      // its shadow on the table: a dark ellipse that stays down when the cube jumps
      add([D(497, bx + 2, by + 1, { ch: shade, z: Z2, zo: 8, sx: F * e * 1.5 / Z / 50, sy: F * e * 0.5 / Z / 50, groups: [sShadow, cS] })]);
    }
    // the walk in 4 legs: move the cube's base point along the projection, scale by the depth (about its own centre)
    const legs = real ? 0 : 4;
    for (let k = 0; k < legs; k++) {
      const ta = t0 + (t1 - t0) * k / legs, tb = t0 + (t1 - t0) * (k + 1) / legs, [Xa, Za] = at(ta), [Xb, Zb] = at(tb), pa = P(Xa, 0, Za), pb = P(Xb, 0, Zb), x = xOfT(ta), secs = tb - ta;
      for (const [g, cen] of [[sCube, cC], [sShadow, cS]]) add([T.move(x, g, pb[0] - pa[0], pb[1] - pa[1], secs), T.scale(x, g, Za / Zb, Za / Zb, secs, { centre: cen })]);
      add([T.lockPlayer(x, sCube, secs, { x: false, y: true, modY: 1.3 / ((Za + Zb) / 2) })]);   // a jump lifts it, less when far
    }
    // the real spikes as pyramids on the table, each where the cube's base is when the real player reaches the spike
    const spikes = real ? [] : (objects || []).filter(o => o.id === 8 && o.x > xOfT(t0) && o.x < xOfT(t1)).map(o => tOf(o.x));
    for (const ts of spikes) {
      const [X, Z] = at(ts), b = e * 0.42, ap = P(X, e * 0.95, Z), q = (dx, dz) => P(X + dx, 0, Z + dz);
      add(poly([q(-b, -b), q(b, -b), ap], spk, Z2, 10, [sTab]), poly([q(b, -b), q(b, b), ap], dark, Z2, 10, [sTab]));
      add(poly([q(-b, -b), q(-b + 0.012, -b), ap], spkL, Z2, 11, [sTab]), poly([q(b - 0.006, -b), q(b + 0.006, -b), ap], spkL, Z2, 11, [sTab]));
    }
    // everything rides the screen, fades in, the real icon goes and comes back; the ground takes the table's front colour
    for (const g of real ? [sTab] : [sTab, sCube, sShadow]) add([T.lockCamera(xL, g, dur), T.alpha(xL, g, 1, 0.6), T.alpha(xOfT(t1 + 0.1), g, 0, 0.5)]);
    if (!real) add([T.hidePlayer(xOfT(t0 - 0.15)), T.showPlayer(xOfT(t1 + 0.15))]);
    add([K.colour(xL, 1001, [120, 76, 40], 0.6), K.colour(xL, 1009, [100, 62, 32], 0.6), K.colour(xOfT(t1 + 0.1), 1001, spec.colours.ground, 0.5), K.colour(xOfT(t1 + 0.1), 1009, spec.colours.ground, 0.5)]);
    console.log(`   cinema: 3D table, ${spikes.length} pyramids at ${spikes.map(t => t.toFixed(2)).join(", ")} s`);
  }

  // ---- B: the fake death at a wall
  if (C.wall != null) {
    const xw = xOfT(C.wall), xh = xw - 30, ht = C.wall - 30 / 311.58;   // the player's right edge reaches the wall
    const brick = ctx.channel([120, 54, 44]), mortar = ctx.channel([60, 30, 28]), gW = ctx.group();
    for (let r = 0; r < 12; r++) for (let c = 0; c < 2; c++) add([D(211, xw + 15 + c * 30 + (r % 2 ? 15 : 0), 12 + r * 24, { ch: brick, z: "B1", zo: 10, sx: 0.93, sy: 0.75, groups: [gW] })]);
    add([D(211, xw + 45, 150, { ch: mortar, z: "B1", zo: 9, sx: 2.6, sy: 10.2, groups: [gW] })]);
    // the burst where the cube was: 12 shards and a ring in the player's colour (channel 1005)
    const gB = ctx.hideAtStart(ctx.group()), gRing = ctx.hideAtStart(ctx.group());
    const sh = [];
    for (let i = 0; i < 12; i++) { const gi = ctx.group(); sh.push(gi); add([D(211, xh, 15, { ch: 1005, z: "T1", zo: 20, s: 0.22 + (i % 3) * 0.08, rot: i * 30, groups: [gB, gi] })]); }
    add([D(497, xh, 15, { ch: 1005, z: "T1", zo: 19, s: 0.4, groups: [gRing] })]);
    add([T.hidePlayer(xh), T.shake(xh, 3, 0.35), T.zoomE(xh, 1.25, 0.06, 0), T.zoomE(xh + 25, 1, 0.7, 13), T.camRotate(xh, 4, 0.05), T.camRotate(xh + 25, 0, 0.5, { ease: 13 })]);
    add([T.alpha(xh, gB, 1, 0), T.alpha(xh, gRing, 0.9, 0), T.scale(xh, gRing, 5, 5, 0.4, { ease: E.hit }), T.alpha(xh + 6, gRing, 0, 0.4), T.alpha(xOfT(ht + 0.25), gB, 0, 0.5)]);
    sh.forEach((gi, i) => { const a = i * Math.PI * 2 / 12 + 0.2; add([T.move(xh, gi, Math.cos(a) * 95, Math.max(-10, Math.sin(a) * 95), 0.6, E.hit), T.rotate(xh, gi, 200 + i * 15, 0.6)]); });
    add([T.move(xh, gW, 8, 0, 0.05), T.move(xh + 18, gW, -8, 0, 0.3, E.settle)]);   // the wall takes the hit
    // ... and the cube is back a second later, with a ghost trail and a small pop
    const xs = xOfT(ht + 1.0), gPop = ctx.hideAtStart(ctx.group());
    add([D(497, xs, 15, { ch: 1005, z: "T1", zo: 19, s: 0.3, groups: [gPop] })]);
    add([T.showPlayer(xs), T.trailOn(xs), T.alpha(xs, gPop, 0.8, 0), T.scale(xs, gPop, 3, 3, 0.3, { ease: E.hit }), T.alpha(xs + 4, gPop, 0, 0.3), T.trailOff(xOfT(ht + 2.4))]);
  }

  // ---- C: the spin
  if (C.spin) {
    const [t0, t1] = C.spin, n = Math.max(1, Math.round((t1 - t0) / 4)), per = (t1 - t0) / n;
    for (let k = 0; k < n; k++) add([T.camRotate(xOfT(t0 + k * per), 360, per, { add: true, ease: k === 0 ? 14 : k === n - 1 ? 15 : 0 })]);
  }
  add(ctx.prelude());
  console.log(`   cinema: table ${C.table ? C.table.join("-") + " s" : "none"}${C.realCube ? " (the real cube)" : ""}, wall ${C.wall ?? "none"}, spin ${C.spin ? C.spin.join("-") + " s" : "none"}; ${out.length} objects`);
  return { objects: out, header: ctx.header(header) };
};
