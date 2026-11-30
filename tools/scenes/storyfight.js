// Scene: the deco you fight (STORYFIGHT.md; Evgeni 2026-11-29, the 5th catalogue level). A family of cubes brings the
// player a sword, skeletons rise from the ground and run at them, a jump cuts them down; then the family gives a ship with a
// laser and big wraiths drift in; a corridor back to a cube, the family says it is over, the city, the end.
// Spec key "story": { stops: [[t0, t1], ...], skeletons: [{tHit, hp}], wraiths: [{tMid, y, hp}], ship: [t0, t1],
//   corridor: [t0, t1], lines: [[t0, t1, text]], city: t (the last stop starts there), end: t, swordGive: t, swordEnd: t,
//   shipGive: [t0, t1], terrain: true (v2: blocks, spikes and stairs between the fights), shipHazards: true, sky, ground, blocks }
// Everything visible in a stop is locked to the player (the sky, the ground, the family, the words, at the end the city) and
// no world prop is in view, so the player looks stopped while GD runs on at 1x. A monster kills through the hidden column
// riding behind it (tools/storyfight.js). v2 (Evgeni's GD run, 2026-11-30): brighter, shorter, play between the fights, the
// family on a back lane following the player's height, a spiked ship corridor with saws, everyone stops in the town.
"use strict";
const FX = require("../effects.js"), K = require("../scenekit.js"), SF = require("../storyfight.js");
const T = FX.T, V = SF.V;
module.exports = function ({ spec, xOfT, header }) {
  const S = spec.story, TPS = 240, path = [];
  for (let i = 0; i <= (S.end + 5) * TPS; i += 1) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 6001, ch0: 860 }), k = SF.kit({ xOfT, ctx }), at = xOfT;
  k.base({ end: S.end + 10, sky: S.sky, ground: S.ground, groundLine: S.groundLine });
  k.family({ arrive: S.arrive || [0.6, 3.4], z: S.terrain ? "B2" : "T1", zo: S.terrain ? 50 : 0 });
  // the family follows the player's height in the cube part too (a back lane: they pass behind the blocks, never through them)
  if (S.terrain) k.add(T.lockPlayer(at(S.stops[0][1]), k.groups.famY, S.ship[0] - 0.5 - S.stops[0][1], { x: false, y: true, modY: 0.8 }));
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
    const fz = S.terrain ? "B2" : "T1", fzo = S.terrain ? 49 : 0;
    for (const c of k.groups.cubes) k.add(k.rect(c.dx, -2, c.s + 14, 7, shipDk, fz, fzo, [k.G.P, k.groups.famY, c.g, fg]), k.rect(c.dx + 2, 1, c.s + 6, 3, shipCh, fz, fzo, [k.G.P, k.groups.famY, c.g, fg]));
    k.add(T.alpha(at(S.shipGive[1] - 0.6), fg, 1, 0.4), T.alpha(at(S.corridor[1] + 0.4), fg, 0, 0.4));
    k.add(T.lockPlayer(at(S.ship[0] - 0.2), k.groups.famY, S.corridor[1] - S.ship[0] + 1.8, { x: false, y: true, modY: 0.85 })); }
  k.laser({ t0: S.ship[0] + 0.1, t1: S.corridor[1] });
  const wr = S.wraiths.map(w => k.wraith(w));
  // ---- the ship part's roof: solid and flat at row 10; the corridor's walls closing in below it are background, and a cube
  //      portal stands over the whole height, so a transition is safe pressed or not (Evgeni 2026-11-30: no death, no skip)
  const blk = ctx.channel(S.blocks || [44, 36, 66]), blkL = ctx.channel(S.blockLight || [96, 80, 140]), blkB = ctx.channel(S.blockBack || [30, 26, 46]);
  const out = [], spk = ctx.channel(S.spikes || [236, 232, 248]);
  // ---- v2: play between the fights. Each gap between two skeletons (and after the first stop) gets one obstacle on the
  //      ground, cycling the kinds; the ground stays flat where a skeleton runs. storyplan.js finds the jumps.
  const terrain = [];
  if (S.terrain) {
    const blockAt = (c, r, xs) => { const x = xs + c * 30 + 15, y = r * 30 + 15;
      out.push(K.obj(1, x, y, { ch: blk, z: "B1", zo: 10 }), K.obj(211, x, y + 13.5, { ch: blkL, z: "B1", zo: 11, sy: 0.1 })); };
    const spikeAt = (c, r, xs) => out.push(K.obj(8, xs + c * 30 + 15, r * 30 + 15, { ch: spk, z: "B1", zo: 12 }));
    const KINDS = {
      spike: xs => spikeAt(4, 0, xs),
      double: xs => { spikeAt(4, 0, xs); spikeAt(5, 0, xs); },
      step: xs => { for (let c = 2; c <= 5; c++) blockAt(c, 0, xs); spikeAt(9, 0, xs); },
      stairs: xs => { blockAt(1, 0, xs); blockAt(2, 0, xs); for (let c = 4; c <= 8; c++) { blockAt(c, 0, xs); blockAt(c, 1, xs); } },
      ledge: xs => { for (let c = 2; c <= 11; c++) blockAt(c, 0, xs); spikeAt(8, 1, xs); },
      gap: xs => { spikeAt(3, 0, xs); for (let c = 5; c <= 7; c++) blockAt(c, 0, xs); spikeAt(8, 0, xs); },
    };
    const order = S.terrainOrder || ["spike", "step", "double", "stairs", "ledge", "spike", "gap", "stairs", "double"];
    const hits = S.skeletons.map(q => q).sort((a, b) => a.tHit - b.tHit);
    let prevEnd = S.stops[0][1] + 0.5;
    hits.forEach((q, i) => {
      const t0 = prevEnd, t1 = q.tHit - 0.9, cols = Math.floor((at(t1) - at(t0)) / 30);
      const kind = order[i % order.length], need = { spike: 7, double: 8, step: 11, stairs: 10, ledge: 13, gap: 10 }[kind];
      if (cols >= need) { const xs = Math.round(at(t0) / 30) * 30; KINDS[kind](xs); terrain.push({ kind, t0: +t0.toFixed(2), x: xs }); }
      prevEnd = q.tHit + ((q.hp || 1) > 1 ? 1.6 : 0.6);
    });
  }
  const x0 = at(S.ship[0]) - 60, xc0 = at(S.corridor[0]), xc1 = at(S.corridor[1]);
  for (let x = Math.ceil(x0 / 30) * 30 + 15; x < xc1 + 60; x += 30) {
    const f = x < xc0 ? 0 : Math.min(1, (x - xc0) / (xc1 - 90 - xc0));
    const roof = Math.round(10 - 4 * f);                         // the walls come down in the background from row 10 to row 6
    out.push(K.obj(1, x, 315, { ch: blk }));
    for (let r = roof; r < 10; r++) out.push(K.obj(211, x, r * 30 + 15, { ch: blkB, z: "B1" }));
    out.push(K.obj(211, x, roof * 30 + 1.5, { ch: blkL, z: roof < 10 ? "B1" : "T1", zo: 5, sy: 0.1 }));
  }
  for (const y of [45, 135, 225, 285]) out.push(K.obj(12, xc1, y, {}));
  // ---- v2: the ship corridor's own hazards: spikes along the floor and hanging from the roof, and a saw in each long
  //      stretch at the height away from the next wraith (the planned hover keeps clear of them)
  if (S.shipHazards) {
    const xa = at(S.ship[0] + 1.3), xb = at(S.corridor[0]) - 30;
    for (let x = Math.ceil(xa / 60) * 60 + 15; x < xb; x += 60) out.push(K.obj(8, x, 15, { ch: spk, z: "B1", zo: 12 }), K.obj(8, x + 30, 285, { ch: spk, z: "B1", zo: 12, flipY: true }));
    const W = S.wraiths.slice().sort((a, b) => a.tMid - b.tMid);
    for (let i = 1; i < W.length; i++) { if (W[i].tMid - W[i - 1].tMid < 2.4) continue;
      const y = W[i].y > 165 ? 70 : 235, t = W[i].tMid - 0.95;
      out.push(K.obj(1705, at(t), y, { ch: spk, z: "B1", zo: 12 })); terrain.push({ kind: "saw", t0: +t.toFixed(2), y }); }
  }
  // ---- world props (graveyard, then the city), never in view during a stop
  const stopsAll = S.stops.concat(S.terrain ? [[S.city, S.end + 1]] : []);
  const free = stopsAll.map(([a, b]) => [at(a) - 280, at(b) + 400]).concat([[-1e9, at(S.stops[0][1]) + 400]]);
  const ok = x => !free.some(([a, b]) => x > a && x < b);
  const pch = ctx.channel(S.props || [40, 34, 54]), pch2 = ctx.channel(S.props2 || [58, 50, 74]), rnd = K.rng(7);
  for (let x = 0; x < at(S.ship[0]) - 300; x += 110 + rnd() * 170) if (ok(x)) {
    const kind = rnd();
    if (kind < 0.5) { const h = 30 + rnd() * 16; out.push(K.obj(211, x, h / 2, { ch: pch, z: "B2", sx: 0.75, sy: h / 30 }), K.obj(211, x, h, { ch: pch2, z: "B2", zo: 1, sx: 0.55, sy: 0.18 })); }
    else if (kind < 0.8) { out.push(K.obj(211, x, 24, { ch: pch, z: "B2", sx: 0.14, sy: 1.6 }), K.obj(211, x, 32, { ch: pch, z: "B2", sx: 0.6, sy: 0.14 })); }
    else { out.push(K.obj(211, x, 50, { ch: pch, z: "B3", sx: 0.2, sy: 3.4 }), K.obj(211, x + 14, 78, { ch: pch, z: "B3", sx: 0.9, sy: 0.12, rot: -25 }), K.obj(211, x - 12, 64, { ch: pch, z: "B3", sx: 0.7, sy: 0.12, rot: 30 })); }
  }
  for (let x = xc1 + 120; x < at(S.city) - 300; x += 160 + rnd() * 160) if (ok(x)) out.push(K.obj(211, x, 18, { ch: pch, z: "B2", sx: 0.75, sy: 1.2 }));
  // v2: the ship flies in a band of open sky; drifting clouds behind it (tools/brightness.js called those frames FLAT:
  // one sky colour and nothing else)
  if (S.terrain) { const cl = ctx.channel(S.clouds || [138, 132, 192]), cl2 = ctx.channel(S.clouds2 || [118, 112, 174]);
    for (let x = at(S.stops[1][1]) + 420; x < xc1; x += 120 + rnd() * 160) { const y = 50 + rnd() * 220, w = 70 + rnd() * 140, h = 10 + rnd() * 14;
      out.push(K.obj(211, x, y, { ch: rnd() < 0.5 ? cl : cl2, z: "B3", zo: 2, sx: w / 30, sy: h / 30 }), K.obj(211, x + w * 0.15, y + h * 0.7, { ch: cl, z: "B3", zo: 3, sx: w * 0.5 / 30, sy: h * 0.8 / 30 })); } }
  // the city: lit windows on towers. v2: the last stop starts at S.city with the city in view, locked to the player from then
  // on, so the family and the player stand still in the town to the end (Evgeni: "they keep moving for another many seconds")
  const cityG = ctx.group(), cityA = S.terrain ? at(S.city) + 60 : at(S.city) + 420;
  const win = ctx.channel([255, 214, 120]), tw = ctx.channel(S.towers || [30, 28, 46]);
  const cityEnd = S.terrain ? at(S.city) + 1000 : at(S.end) + 600;
  for (let x = cityA, i = 0; x < cityEnd; x += 70 + rnd() * 50, i++) {
    const h = 90 + rnd() * 170, w = 50 + rnd() * 30;
    out.push(K.obj(211, x, h / 2, { ch: tw, z: "B3", sx: w / 30, sy: h / 30, groups: [cityG] }));
    for (let yy = 24; yy < h - 14; yy += 22) for (let xx = -w / 2 + 12; xx < w / 2 - 8; xx += 16) if (rnd() < 0.55) out.push(K.obj(211, x + xx, yy, { ch: win, z: "B3", zo: 1, sx: 0.2, sy: 0.26, groups: [cityG] }));
  }
  if (S.terrain) { k.add(T.lockPlayer(at(S.city), cityG, S.end - S.city + 2)); k.hops(S.city + 0.3, S.end - 0.2, 1.6, 7); }
  // the level's end: GD (and make.js's quiet signature) end a level at its furthest gameplay object, so a hidden block marks it
  const endG = ctx.hideAtStart(ctx.group()); out.push(K.obj(1, at(S.end), 420, { groups: [endG] }));
  k.add(out);
  const objects = k.objects();
  return { objects, header: ctx.header(header), signature: { col: Math.round(at(S.end) / 30) }, skeletons: skel, wraiths: wr, terrain };
};
