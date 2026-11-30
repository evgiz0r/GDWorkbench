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
const FX = require("../effects.js"), K = require("../scenekit.js"), SF = require("../storyfight.js"), G = require("../grounded.js");
const T = FX.T, V = SF.V;
module.exports = function ({ spec, xOfT, header }) {
  const S = spec.story, TPS = 240, path = [];
  for (let i = 0; i <= (S.end + 5) * TPS; i += 1) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 6001, ch0: 600 }), k = SF.kit({ xOfT, ctx }), at = xOfT;
  // v6 (Evgeni 2026-11-30: "lets make the skeleton part a bit more dark"): S.dark = {sky, ground, groundLine} are the
  // colours up to the sword's end; they fade to the level's own (S.sky ...) in the stop before the ship
  const D_ = S.dark;
  k.base({ end: S.end + 25, sky: D_ ? D_.sky : S.sky, ground: D_ && D_.ground || S.ground, groundLine: D_ && D_.groundLine || S.groundLine,
    turn: D_ ? { x: at(S.swordEnd + 0.3), secs: 1.6, sky: S.sky, ground: S.ground, groundLine: S.groundLine } : null });
  // B1, not B2 (v4, tools/depthflip.js): the family walks past the B2 lanterns, graves and mist -- one layer with them let
  // GD flip their order; on B1 it is always in front of the back deco and still behind the play blocks (T1)
  k.family({ arrive: S.arrive || [0.6, 3.4], z: S.terrain ? "B1" : "T1", zo: S.terrain ? 50 : 0 });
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
    const fz = S.terrain ? "B1" : "T1", fzo = S.terrain ? 49 : 0;
    for (const c of k.groups.cubes) k.add(k.rect(c.dx, -2, c.s + 14, 7, shipDk, fz, fzo, [k.G.P, k.groups.famY, c.g, fg]), k.rect(c.dx + 2, 1, c.s + 6, 3, shipCh, fz, fzo, [k.G.P, k.groups.famY, c.g, fg]));
    k.add(T.alpha(at(S.shipGive[1] - 0.6), fg, 1, 0.4), T.alpha(at(S.corridor[1] + 0.4), fg, 0, 0.4));
    // v3 (Evgeni 2026-11-30: "the family is on air when we jump"): the family's ships fly their own slow line through the
    // heights the player will shoot from (a little under each wraith), never a lock to the player's y (tools/grounded.js check)
    if (S.terrain) { const W = S.wraiths.slice().sort((a, b) => a.tMid - b.tMid), key = [[S.ship[0], 0], [S.ship[0] + 1.2, 50]];
      for (const w of W) key.push([w.tMid - 0.6, Math.max(20, Math.min(210, 0.85 * (w.y - 15)))]);
      key.push([S.corridor[0], 45], [S.corridor[1] - 0.1, 0]);
      const line = t => { if (t <= key[0][0]) return 0; for (let i = 1; i < key.length; i++) if (t <= key[i][0]) {
        const [ta, ya] = key[i - 1], [tb, yb] = key[i], f = (t - ta) / (tb - ta), e = f * f * (3 - 2 * f); return ya + (yb - ya) * e; } return 0; };
      k.add(G.moves(T, at, k.groups.famY, S.ship[0], S.corridor[1], line, { tol: 2.5, dt: 1 / 30 })); }
    else k.add(T.lockPlayer(at(S.ship[0] - 0.2), k.groups.famY, S.corridor[1] - S.ship[0] + 1.8, { x: false, y: true, modY: 0.85 })); }
  k.laser({ t0: S.ship[0] + 0.1, t1: S.corridor[1] });
  const wr = S.wraiths.map(w => k.wraith(Object.assign({ mark: S.markWraiths ? 1.4 : 0 }, w)));
  // ---- the ship part's roof: solid and flat at row 10; the corridor's walls closing in below it are background, and a cube
  //      portal stands over the whole height, so a transition is safe pressed or not (Evgeni 2026-11-30: no death, no skip)
  const blk = ctx.channel(S.blocks || [44, 36, 66]), blkL = ctx.channel(S.blockLight || [96, 80, 140]), blkB = ctx.channel(S.blockBack || [30, 26, 46]);
  const out = [], spk = ctx.channel(S.spikes || [236, 232, 248]);
  // ---- v2: play between the fights. Each gap between two skeletons (and after the first stop) gets one obstacle on the
  //      ground, cycling the kinds; the ground stays flat where a skeleton runs. storyplan.js finds the jumps.
  // v6 (Evgeni 2026-11-30: "some kind of block texture which is spooky and not the base" / "and spike design"): with
  // S.design (a tools/blockdesigns.js palette name) each block is crypt stone and each spike wears a spikedesign.js
  // dressing in the same palette. The block design sits on T1 over its block, as the structure deco pass does (the
  // family walks the tops on B1, behind the blocks); the spikes' parts stay on B1 around their spike (zo 26 / 31+). A first
  // try put the design on B1 under a B2 block: the viewer draws play blocks after all back deco, so they came out black.
  const BD = require("../blockdesigns.js"), SD = require("../spikedesign.js");
  const pal = S.design && BD.PAL[S.design], C = {};
if (pal) for (const r of BD.ROLES) C[r] = ctx.channel(pal[r], Object.assign({}, r === "glow" ? { opacity: 0.55, blend: true } : r === "core" ? { opacity: 0.6, blend: true } : r === "detail" ? { blend: true } : {}));
  const onB1 = (objs, zo) => objs.map(o => { delete o.props[155]; o.props[24] = "3"; o.props[25] = String(zo(+(o.props[25] || 0), o)); return o; });
  const crypt = BD.DESIGNS.find(d => d.name === "crypt stone");
  // the dressing of one hazard on B1 (spikes zo 30 with their front parts above, behind parts at 26)
  const dressOn = (h, name) => pal ? SD.strip(onB1(SD.dress(h, name, { line: C.line, inner: C.inner, glow: C.glow, core: C.core, shadow: C.shadow, deep: C.deep, detail: C.detail }),
    (zo, o) => o._part && o._part.front ? 31 + Math.max(0, zo - 31) : 26)) : [];
  const terrain = [], tops = [];
  if (S.terrain) {
    const blockAt = (c, r, xs) => { const x = xs + c * 30 + 15, y = r * 30 + 15; tops.push({ x0: x - 15, x1: x + 15, top: y + 15 });
      if (!pal) { out.push(K.obj(1, x, y, { ch: blk, z: "B1", zo: 10 }), K.obj(211, x, y + 13.5, { ch: blkL, z: "B1", zo: 11, sy: 0.1 })); return; }
      out.push(K.obj(1, x, y, { ch: C.deep }), ...crypt.draw(x, y, C, { crack: (Math.round(x / 30) + r) % 2 === 0, seam: r % 2 ? 4 : 0 })); };
    const spikeAt = (c, r, xs) => { const x = xs + c * 30 + 15; tops.push({ x0: x - 10, x1: x + 10, top: r * 30 + 30 });   // the family hops it
      const h = K.obj(8, x, r * 30 + 15, { ch: pal ? C.line : spk, z: "B1", zo: 30 }); out.push(h);
      out.push(...dressOn(h, S.spikeDesign || "layers")); };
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
    // v3 (Evgeni 2026-11-30: "the family is on air when we jump on a platform. they should follow just jump on platforms (and
    // not jump when we jump)"): each cube walks the block tops under it like a cube (tools/grounded.js runner: a jump up onto
    // a step, a fall off its end, a hop over a spike), never the player's height
    const flat = { y: 1e6, mode: "ship", grav: 1 }, R = { atX: x => Object.assign({ x }, flat) };
    for (const c of k.groups.cubes) { const t0 = S.stops[0][1], t1 = S.stops[1][0];
      const v = G.runner({ route: R, solids: tops, dx: c.dx, t0, t1, xAt: at });
      k.add(G.moves(T, at, c.g, t0, t1, v, { tol: 1.5 })); }
  }
  const x0 = at(S.ship[0]) - 60, xc0 = at(S.corridor[0]), xc1 = at(S.corridor[1]);
  for (let x = Math.ceil(x0 / 30) * 30 + 15; x < xc1 + 60; x += 30) {
    const f = x < xc0 ? 0 : Math.min(1, (x - xc0) / (xc1 - 90 - xc0));
    const roof = Math.round(10 - 4 * f);                         // the walls come down in the background from row 10 to row 6
    out.push(K.obj(1, x, 315, { ch: pal ? C.deep : blk })); if (pal) out.push(...crypt.draw(x, 315, C, { crack: Math.round(x / 30) % 3 === 0, seam: Math.round(x / 30) % 2 ? 4 : 0 }));
    for (let r = roof; r < 10; r++) out.push(K.obj(211, x, r * 30 + 15, { ch: blkB, z: "B1" }));
    out.push(K.obj(211, x, roof * 30 + 1.5, { ch: blkL, z: roof < 10 ? "B1" : "T1", zo: 5, sy: 0.1 }));
  }
  // v7 (Evgeni 2026-11-30: "hide the last green portals, i want the scene to be pure from gd objects there"): the cube
  // portals at the corridor's end are at opacity 0 from the start, as the ship portal is
  { const cg = ctx.hideAtStart(ctx.group()); for (const y of [45, 135, 225, 285]) out.push(K.obj(12, xc1, y, { groups: [cg] })); }
  // ---- v2: the ship corridor's own hazards: spikes along the floor and hanging from the roof, and a saw in each long
  //      stretch at the height away from the next wraith (the planned hover keeps clear of them)
  if (S.shipHazards) {
    const xa = at(S.ship[0] + 1.3), xb = at(S.corridor[0]) - 30;
    // v6 (Evgeni 2026-11-30: "the deco in the family in the ship is still bit soso"): the corridor's spikes and saws wear the
    // same crypt dressing as the sword part's
    for (let x = Math.ceil(xa / 60) * 60 + 15; x < xb; x += 60) { const lo = K.obj(8, x, 15, { ch: pal ? C.line : spk, z: "B1", zo: 30 }), hi = K.obj(8, x + 30, 285, { ch: pal ? C.line : spk, z: "B1", zo: 30, flipY: true });
      out.push(lo, hi, ...dressOn(lo, S.spikeDesign || "layers"), ...dressOn(hi, S.spikeDesign || "layers")); }
    const W = S.wraiths.slice().sort((a, b) => a.tMid - b.tMid);
    for (let i = 1; i < W.length; i++) { if (W[i].tMid - W[i - 1].tMid < 2.4) continue;
      const y = W[i].y > 165 ? 70 : 235, t = W[i].tMid - 0.95;
      const sw = K.obj(1705, at(t), y, { ch: pal ? C.line : spk, z: "B1", zo: 30 }); out.push(sw, ...dressOn(sw, "sawforge")); terrain.push({ kind: "saw", t0: +t.toFixed(2), y }); }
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
  // v3 (Evgeni 2026-11-30: "a bit more deco on the background, maybe some spooky stuff"): a moon riding with the view, and a
  // spooky world between the stops -- graves with crosses, dead trees, a broken fence, lanterns with a glow, mist on the ground,
  // bats flapping across the sky. All behind the play (B2-B4), never in view in a stop.
  if (S.spooky) {
    const moon = ctx.channel([250, 240, 205]), moonG = ctx.channel([255, 240, 190], { blend: true, opacity: 0.25 }), crater = ctx.channel([214, 204, 176]);
    // the moon on B4, a layer of its own (v4, Evgeni: "the moon is a bit glitchy with the deco, sometimes its hidden sometimes
    // it hides"): v3 had it on B4 with the dead trees, riding with the view over them, and two objects on one layer keep their
    // order in GD only inside one sprite-sheet / blending batch (tools/depthflip.js). Now the sky bands are on B5, the moon
    // alone on B4 and the trees on B3, so it sits steadily between the sky and the trees.
    k.add(...k.disc(230, 178, 30, moon, "B4", -3, [k.G.P], 14), ...k.disc(230, 178, 50, moonG, "B4", -4, [k.G.P], 14),
      ...k.disc(220, 185, 6, crater, "B4", -2, [k.G.P], 8), ...k.disc(240, 170, 4, crater, "B4", -2, [k.G.P], 8));
    const mist = ctx.channel([200, 190, 240], { blend: true, opacity: 0.18 }), lamp = ctx.channel([255, 196, 90]), lampG = ctx.channel([255, 170, 60], { blend: true, opacity: 0.35 });
    const R2 = K.rng(11), x1s = at(S.ship[0]) - 300;
    for (let x = 0; x < x1s; x += 90 + R2() * 120) { if (!ok(x)) continue; const kind = R2();
      if (kind < 0.3) {   // a cross over a grave
        out.push(K.obj(211, x, 30, { ch: pch2, z: "B3", sx: 0.16, sy: 2 }), K.obj(211, x, 44, { ch: pch2, z: "B3", sx: 0.75, sy: 0.15 }), K.obj(211, x, 4, { ch: pch, z: "B3", zo: 1, sx: 1.4, sy: 0.25 }));
      } else if (kind < 0.5) {   // a fence piece
        for (let j = 0; j < 4; j++) out.push(K.obj(211, x + j * 14, 16 + (j % 2) * 3, { ch: pch, z: "B3", sx: 0.1, sy: 1.1 + (j % 2) * 0.2, rot: j === 3 ? 12 : 0 }));
        out.push(K.obj(211, x + 21, 22, { ch: pch, z: "B3", sx: 1.6, sy: 0.08, rot: -4 }));
      } else if (kind < 0.65) {   // a lantern on a post
        out.push(K.obj(211, x, 30, { ch: pch, z: "B2", sx: 0.12, sy: 2 }), K.obj(211, x, 63, { ch: lamp, z: "B2", zo: 1, sx: 0.3, sy: 0.36 }),
          ...k.disc(x, 63, 26, lampG, "B2", 0, [], 10));
      } else {   // a tall dead tree in the far back
        const h = 80 + R2() * 70; out.push(K.obj(211, x, h / 2, { ch: pch, z: "B3", zo: -2, sx: 0.28, sy: h / 30 }));
        for (let j = 0; j < 4; j++) { const yy = h * (0.45 + j * 0.15), sd = j % 2 ? 1 : -1;
          out.push(K.obj(211, x + sd * 14, yy + 6, { ch: pch, z: "B3", zo: -2, sx: 1.0 - j * 0.15, sy: 0.12, rot: sd * -30 })); } }
    }
    for (let x = 0; x < x1s; x += 260) if (ok(x) && ok(x + 200)) out.push(K.obj(211, x + 130, 10 + R2() * 10, { ch: mist, z: "B2", zo: 5, sx: 9 + R2() * 4, sy: 0.7 }));
    // bats: a small V flapping, flying left across the sky between the fights
    const bat = ctx.channel([24, 20, 36]);
    for (let t = S.stops[0][1] + 1.2; t < S.stops[1][0] - 2; t += 3.4 + R2() * 2) {
      const xb = at(t) + 460, yb = 120 + R2() * 90, g = ctx.group(), bd = ctx.group(), wl = ctx.group(), wr = ctx.group();
      out.push(K.obj(211, xb, yb, { ch: bat, z: "B3", zo: 4, sx: 0.25, sy: 0.25, groups: [g, bd] }),
        K.obj(211, xb - 8, yb + 3, { ch: bat, z: "B3", zo: 4, sx: 0.55, sy: 0.12, rot: -25, groups: [g, wl] }), K.obj(211, xb + 8, yb + 3, { ch: bat, z: "B3", zo: 4, sx: 0.55, sy: 0.12, rot: 25, groups: [g, wr] }));
      k.add(T.move(at(t), g, -520, -30, 3.2, 0));
      for (let u = t; u < t + 3.2; u += 0.24) k.add(T.rotate(at(u), wl, 40, 0.12, { centre: bd }), T.rotate(at(u + 0.12), wl, -40, 0.12, { centre: bd }),
        T.rotate(at(u), wr, -40, 0.12, { centre: bd }), T.rotate(at(u + 0.12), wr, 40, 0.12, { centre: bd }));
    }
  }
  for (let x = xc1 + 120; x < at(S.city) - 300; x += 160 + rnd() * 160) if (ok(x)) out.push(K.obj(211, x, 18, { ch: pch, z: "B2", sx: 0.75, sy: 1.2 }));
  // v2: the ship flies in a band of open sky; drifting clouds behind it (tools/brightness.js called those frames FLAT:
  // one sky colour and nothing else)
  if (S.terrain) { const cl = ctx.channel(S.clouds || [138, 132, 192]), cl2 = ctx.channel(S.clouds2 || [118, 112, 174]);
    if (!S.shipSky) for (let x = at(S.stops[1][1]) + 420; x < xc1; x += 120 + rnd() * 160) { const y = 50 + rnd() * 220, w = 70 + rnd() * 140, h = 10 + rnd() * 14;
      out.push(K.obj(211, x, y, { ch: rnd() < 0.5 ? cl : cl2, z: "B3", zo: 2, sx: w / 30, sy: h / 30 }), K.obj(211, x + w * 0.15, y + h * 0.7, { ch: cl, z: "B3", zo: 3, sx: w * 0.5 / 30, sy: h * 0.8 / 30 })); }
    // v6 (Evgeni 2026-11-30: "the deco in the family in the ship is still bit soso"; v5's sky was flat rectangles on one
    // colour): S.shipSky = a night flight -- puffy clouds of round puffs in two depths with a lit rim on top, twinkling stars
    // riding with the view, and a far ruined skyline low behind the floor spikes
    if (S.shipSky) { const R3 = K.rng(23), xs0 = at(S.ship[0]) - 200, xs1 = xc1;
      const cF = ctx.channel([84, 80, 132]), cN = ctx.channel([108, 102, 158]), cR = ctx.channel([150, 142, 200], { blend: true, opacity: 0.16 });
      const puff = (x, y, w, chB, z, zo) => { const n = 3 + Math.floor(R3() * 2);
        for (let j = 0; j < n; j++) { const r = w * (0.18 + R3() * 0.12), px = x - w / 2 + (j + 0.5) * w / n, py = y + r * 0.4 + R3() * 6;
          k.add(...k.disc(px, py, r, chB, z, zo, [], 10)); if (z === "B2") k.add(...k.disc(px - r * 0.1, py + r * 0.35, r * 0.45, cR, z, zo + 1, [], 8)); }
        out.push(K.obj(211, x, y, { ch: chB, z, zo, sx: w / 30, sy: 0.5 })); };
      for (let x = xs0; x < xs1; x += 260 + R3() * 220) puff(x, 70 + R3() * 170, 110 + R3() * 90, cF, "B3", 2);   // far, darker
      for (let x = xs0 + 150; x < xs1; x += 420 + R3() * 300) puff(x, 60 + R3() * 190, 140 + R3() * 80, cN, "B2", 2);   // near, lit rim
      // the far skyline: broken towers and a wall, low and dark (below the floor spikes' tips, so the play stays clear)
      const sk = ctx.channel([40, 34, 62]);
      for (let x = xs0; x < xs1; x += 90 + R3() * 110) { const h = 26 + R3() * 34, w = 30 + R3() * 30;
        out.push(K.obj(211, x, h / 2, { ch: sk, z: "B3", zo: -3, sx: w / 30, sy: h / 30 }));
        if (R3() < 0.5) out.push(K.obj(211, x - w / 4, h + 5, { ch: sk, z: "B3", zo: -3, sx: w * 0.2 / 30, sy: 10 / 30 }), K.obj(211, x + w / 4, h + 5, { ch: sk, z: "B3", zo: -3, sx: w * 0.2 / 30, sy: 10 / 30 })); }
      // stars: ride with the view, shown over the flight only, two sets twinkling against each other
      const st = ctx.channel([255, 250, 230], { blend: true }), sA = ctx.hideAtStart(ctx.group()), sB = ctx.hideAtStart(ctx.group());
      for (let j = 0; j < 46; j++) { const x = -380 + R3() * 1300, y = 170 + R3() * 140, sz = 0.06 + R3() * 0.1;
        k.add(K.obj(211, x, y, { ch: st, z: "B5", zo: 20, sx: sz, sy: sz, rot: 45, groups: [k.G.P, j % 2 ? sA : sB] })); }
      const t0s = S.ship[0] - 0.4, t1s = S.corridor[1];
      k.add(T.alpha(at(t0s), sA, 1, 0.6), T.alpha(at(t0s), sB, 0.5, 0.6));
      for (let t = t0s + 0.8; t < t1s - 1; t += 1.6) k.add(T.alpha(at(t), sA, 0.45, 0.8), T.alpha(at(t), sB, 1, 0.8), T.alpha(at(t + 0.8), sA, 1, 0.8), T.alpha(at(t + 0.8), sB, 0.45, 0.8));
      k.add(T.alpha(at(t1s - 0.5), sA, 0, 0.5), T.alpha(at(t1s - 0.5), sB, 0, 0.5));
    } }
  // the city: lit windows on towers. v2: the last stop starts at S.city with the city in view, locked to the player from then
  // on, so the family and the player stand still in the town to the end (Evgeni: "they keep moving for another many seconds")
  const cityG = ctx.group(), cityA = S.terrain ? at(S.city) + 60 : at(S.city) + 420, winG = [ctx.group(), ctx.group(), ctx.group()];
  const win = ctx.channel([255, 214, 120]), tw = ctx.channel(S.towers || [30, 28, 46]);
  const cityEnd = S.terrain ? at(S.city) + 1000 : at(S.end) + 600;
  for (let x = cityA, i = 0; x < cityEnd; x += 70 + rnd() * 50, i++) {
    const h = 90 + rnd() * 170, w = 50 + rnd() * 30;
    out.push(K.obj(211, x, h / 2, { ch: tw, z: "B3", sx: w / 30, sy: h / 30, groups: [cityG] }));
    const wg = S.finale ? winG[Math.min(2, Math.floor((x - cityA) / ((cityEnd - cityA) / 3)))] : null;
    for (let yy = 24; yy < h - 14; yy += 22) for (let xx = -w / 2 + 12; xx < w / 2 - 8; xx += 16) if (rnd() < 0.55) out.push(K.obj(211, x + xx, yy, { ch: win, z: "B3", zo: 1, sx: 0.2, sy: 0.26, groups: wg ? [cityG, wg] : [cityG] }));
  }
  if (S.terrain && !S.finale) { k.add(T.lockPlayer(at(S.city), cityG, S.end - S.city + 25)); k.hops(S.city + 0.3, S.end - 0.2, 1.6, 7); }
  // v3 (Evgeni 2026-11-30: "the ending takes a bit too long and we are still moving ... we can do something much cooler"):
  // the stop comes right after the corridor and everything in view is locked from that tick (nothing scrolls,
  // tools/endscene.js WALK), and the arrival is a short show on the song's beats: the town's windows light up street by
  // street, home lights its door, fireworks go up over the roofs and the family jumps for joy on the bars.
  if (S.terrain && S.finale) {
    const b = S.finale.beat || 0.353125, t0 = S.city, beat = n => t0 + n * b, hx = at(S.city) + 240;
    k.add(T.lockPlayer(at(S.city), cityG, S.end - S.city + 25));
    for (const g of winG) k.add(T.alpha(at(S.city - 2.5), g, 0.15, 0));
    winG.forEach((g, i) => k.add(T.alpha(at(beat(1 + i)), g, 1, 0.12)));
    // home: a small house in front of the towers, its door lit on the first bar
    const wall = ctx.channel([70, 58, 96]), roof = ctx.channel([120, 56, 70]), door = ctx.channel([255, 200, 110]), doorG = ctx.hideAtStart(ctx.group());
    out.push(K.obj(211, hx, 34, { ch: wall, z: "B2", zo: 2, sx: 3, sy: 2.3, groups: [cityG] }), K.obj(211, hx, 18, { ch: wall, z: "B2", zo: 3, sx: 0.9, sy: 1.2, groups: [cityG] }),
      K.obj(211, hx, 18, { ch: door, z: "B2", zo: 4, sx: 0.7, sy: 1.05, groups: [cityG, doorG] }),
      K.obj(211, hx - 28, 46, { ch: door, z: "B2", zo: 4, sx: 0.45, sy: 0.45, groups: [cityG, doorG] }), K.obj(211, hx + 28, 46, { ch: door, z: "B2", zo: 4, sx: 0.45, sy: 0.45, groups: [cityG, doorG] }));
    out.push(...k.poly([[hx - 54, 68], [hx, 104], [hx + 54, 68]], roof, "B2", 2, [cityG]));
    k.add(T.alpha(at(beat(4)), doorG, 1, 0.2));
    // fireworks: a rocket goes up, a ring of sparks opens and fades
    const fw = [[255, 214, 90], [255, 120, 190], [120, 230, 255], [190, 255, 140]].map(c => ctx.channel(c, { blend: true }));
    [[4, 120, 175], [6, 300, 195], [8, 200, 165], [9, 380, 180]].forEach(([n, dx, y], j) => {
      const tb = beat(n), x = at(S.city) + dx, ch = fw[j % fw.length], rk = ctx.hideAtStart(ctx.group());
      out.push(K.obj(211, x, 10, { ch, z: "B2", zo: 6, sx: 0.12, sy: 0.4, groups: [cityG, rk] }));
      k.add(T.alpha(at(tb - 0.35), rk, 1, 0), T.move(at(tb - 0.35), rk, 0, y - 10, 0.35, 12), T.alpha(at(tb), rk, 0, 0.05));
      const sg = ctx.hideAtStart(ctx.group());
      for (let i = 0; i < 10; i++) { const a = 2 * Math.PI * i / 10, g = ctx.group();
        out.push(K.obj(211, x, y, { ch, z: "B2", zo: 6, sx: 0.2, sy: 0.2, rot: i * 36, groups: [cityG, sg, g] }));
        k.add(T.move(at(tb), g, 62 * Math.cos(a), 62 * Math.sin(a) - 8, 0.6, 12)); }
      out.push(...k.disc(x, y, 30, ch, "B2", 5, [cityG, sg], 10));
      k.add(T.alpha(at(tb), sg, 1, 0), T.alpha(at(tb + 0.3), sg, 0, 0.45));
    });
    // the family jumps for joy on the bars, one after another
    for (const n of [4, 8]) k.groups.cubes.forEach((c, i) => k.add(T.move(at(beat(n) + i * 0.08), c.g, 0, 26, 0.17, 15), T.move(at(beat(n) + i * 0.08 + 0.17), c.g, 0, -26, 0.17, 14)));
    k.hops(S.city + 0.2, beat(3.6), 0.7, 6);
  }
  // the level's end: GD (and make.js's quiet signature) end a level at its furthest gameplay object, so a hidden block marks it
  const endG = ctx.hideAtStart(ctx.group()); out.push(K.obj(1, at(S.end), 420, { groups: [endG] }));
  k.add(out);
  const objects = k.objects();
  return { objects, header: ctx.header(header), signature: { col: Math.round(at(S.end) / 30) }, skeletons: skel, wraiths: wr, terrain };
};
