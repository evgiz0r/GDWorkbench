// Scene: the deco you fight (STORYFIGHT.md; Evgeni 2026-11-29, the 5th catalogue level). A family of cubes brings the
// player a sword, skeletons rise from the ground and run at them, a jump cuts them down; then the family gives a ship with a
// laser and big wraiths drift in; a corridor back to a cube, the family says it is over, the city, the end.
// Spec key "story": { stops: [[t0, t1], ...], skeletons: [{tHit, hp}], wraiths: [{tMid, y, hp}], ship: [t0, t1],
//   corridor: [t0, t1], lines: [[t0, t1, text]], city: t, end: t, swordGive: t, swordEnd: t, shipGive: [t0, t1] }
// Everything visible in a stop is locked to the player (the sky, the ground, the family, the words) and no world prop is in
// view, so the player looks stopped while GD runs on at 1x. Monsters are deco: only the family's block and the hidden spike
// make a death (tools/storyfight.js).
"use strict";
const FX = require("../effects.js"), K = require("../scenekit.js"), SF = require("../storyfight.js");
const T = FX.T, V = SF.V;
module.exports = function ({ spec, xOfT, header }) {
  const S = spec.story, TPS = 240, path = [];
  for (let i = 0; i <= (S.end + 5) * TPS; i += 1) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 6001, ch0: 860 }), k = SF.kit({ xOfT, ctx }), at = xOfT;
  k.base({ end: S.end + 10, sky: S.sky, ground: S.ground });
  k.family({ arrive: S.arrive || [0.6, 3.4] });
  k.hops(S.arrive ? S.arrive[0] : 0.6, S.arrive ? S.arrive[1] : 3.4, 0.4, 9);
  for (const st of S.stops) k.hops(st[0] + 0.3, st[1] - 0.3, 1.6, 7);
  for (const [t0, t1, text, o] of S.lines) k.say(t0, t1, text, o || {});
  k.sword({ tGive: S.swordGive, t1: S.swordEnd });
  const skel = S.skeletons.map(s => k.skeleton(s));
  // ---- the ship: drawn at the family, slides into the player, a hidden ship portal; the family get ships too
  const shipCh = ctx.channel([120, 220, 255]), shipDk = ctx.channel([40, 80, 120]);
  { const [g0, g1] = S.shipGive, g = ctx.hideAtStart(ctx.group()), gs = [k.G.P, g];
    const sx = -55;
    k.add(k.rect(sx, 12, 34, 10, shipDk, "T2", 1, gs), k.rect(sx + 4, 16, 24, 6, shipCh, "T2", 2, gs), ...k.poly([[sx + 17, 7], [sx + 30, 12], [sx + 17, 17]], shipCh, "T2", 3, gs));
    k.add(T.alpha(at(g0), g, 1, 0.3), T.move(at(g0 + 0.5), g, -sx, 3, g1 - g0 - 0.8, 13), T.alpha(at(S.ship[0]), g, 0, 0.1));
    const portal = ctx.hideAtStart(ctx.group());
    k.add(K.obj(13, at(S.ship[0]), 45, { groups: [portal] }), K.obj(13, at(S.ship[0]), 135, { groups: [portal] }));   // two high: a jump in the stop cannot pass over it
    // the family's ships: under each cube, from the hand-over to the corridor's end; the family rides at 0.85 of the player's height
    const fg = ctx.hideAtStart(ctx.group());
    for (const c of k.groups.cubes) k.add(k.rect(c.dx, -2, c.s + 14, 7, shipDk, "T1", 0, [k.G.P, k.groups.famY, c.g, fg]), k.rect(c.dx + 2, 1, c.s + 6, 3, shipCh, "T1", 0, [k.G.P, k.groups.famY, c.g, fg]));
    k.add(T.alpha(at(S.shipGive[1] - 0.6), fg, 1, 0.4), T.alpha(at(S.corridor[1] + 0.4), fg, 0, 0.4));
    k.add(T.lockPlayer(at(S.ship[0] - 0.2), k.groups.famY, S.corridor[1] - S.ship[0] + 1.8, { x: false, y: true, modY: 0.85 })); }
  k.laser({ t0: S.ship[0] + 0.1, t1: S.corridor[1] });
  const wr = S.wraiths.map(w => k.wraith(w));
  // ---- the ship part's roof: solid and flat at row 10; the corridor's walls closing in below it are background, and a cube
  //      portal stands over the whole height, so a transition is safe pressed or not (Evgeni 2026-11-30: no death, no skip)
  const blk = ctx.channel(S.blocks || [44, 36, 66]), blkL = ctx.channel([96, 80, 140]), blkB = ctx.channel([30, 26, 46]);
  const out = [];
  const x0 = at(S.ship[0]) - 60, xc0 = at(S.corridor[0]), xc1 = at(S.corridor[1]);
  for (let x = Math.ceil(x0 / 30) * 30 + 15; x < xc1 + 60; x += 30) {
    const f = x < xc0 ? 0 : Math.min(1, (x - xc0) / (xc1 - 90 - xc0));
    const roof = Math.round(10 - 4 * f);                         // the walls come down in the background from row 10 to row 6
    out.push(K.obj(1, x, 315, { ch: blk }));
    for (let r = roof; r < 10; r++) out.push(K.obj(211, x, r * 30 + 15, { ch: blkB, z: "B1" }));
    out.push(K.obj(211, x, roof * 30 + 1.5, { ch: blkL, z: roof < 10 ? "B1" : "T1", zo: 5, sy: 0.1 }));
  }
  for (const y of [45, 135, 225, 285]) out.push(K.obj(12, xc1, y, {}));
  // ---- world props (graveyard, then the city), never in view during a stop
  const free = S.stops.map(([a, b]) => [at(a) - 280, at(b) + 400]).concat([[-1e9, at(S.stops[0][1]) + 400]]);
  const ok = x => !free.some(([a, b]) => x > a && x < b);
  const pch = ctx.channel([40, 34, 54]), pch2 = ctx.channel([58, 50, 74]), rnd = K.rng(7);
  for (let x = 0; x < at(S.ship[0]) - 300; x += 110 + rnd() * 170) if (ok(x)) {
    const kind = rnd();
    if (kind < 0.5) { const h = 30 + rnd() * 16; out.push(K.obj(211, x, h / 2, { ch: pch, z: "B2", sx: 0.75, sy: h / 30 }), K.obj(211, x, h, { ch: pch2, z: "B2", zo: 1, sx: 0.55, sy: 0.18 })); }
    else if (kind < 0.8) { out.push(K.obj(211, x, 24, { ch: pch, z: "B2", sx: 0.14, sy: 1.6 }), K.obj(211, x, 32, { ch: pch, z: "B2", sx: 0.6, sy: 0.14 })); }
    else { out.push(K.obj(211, x, 50, { ch: pch, z: "B3", sx: 0.2, sy: 3.4 }), K.obj(211, x + 14, 78, { ch: pch, z: "B3", sx: 0.9, sy: 0.12, rot: -25 }), K.obj(211, x - 12, 64, { ch: pch, z: "B3", sx: 0.7, sy: 0.12, rot: 30 })); }
  }
  for (let x = xc1 + 120; x < at(S.city) - 300; x += 160 + rnd() * 160) if (ok(x)) out.push(K.obj(211, x, 18, { ch: pch, z: "B2", sx: 0.75, sy: 1.2 }));
  // the city: lit windows on dark towers
  const cityA = at(S.city) + 420, win = ctx.channel([255, 214, 120]), tw = ctx.channel([30, 28, 46]);
  for (let x = cityA, i = 0; x < at(S.end) + 600; x += 70 + rnd() * 50, i++) {
    const h = 90 + rnd() * 170, w = 50 + rnd() * 30;
    out.push(K.obj(211, x, h / 2, { ch: tw, z: "B3", sx: w / 30, sy: h / 30 }));
    for (let yy = 24; yy < h - 14; yy += 22) for (let xx = -w / 2 + 12; xx < w / 2 - 8; xx += 16) if (rnd() < 0.55) out.push(K.obj(211, x + xx, yy, { ch: win, z: "B3", zo: 1, sx: 0.2, sy: 0.26 }));
  }
  // the level's end: GD (and make.js's quiet signature) end a level at its furthest gameplay object, so a hidden block marks it
  const endG = ctx.hideAtStart(ctx.group()); out.push(K.obj(1, at(S.end), 420, { groups: [endG] }));
  k.add(out);
  const objects = k.objects();
  return { objects, header: ctx.header(header), signature: { col: Math.round(at(S.end) / 30) }, skeletons: skel, wraiths: wr };
};
