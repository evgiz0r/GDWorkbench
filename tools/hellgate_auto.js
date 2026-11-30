// node tools/hellgate_auto.js [--seed N (4: the lowest of seeds 1-4, 11.5 blocks)] [--rate R] [--out levels/gdlm_44_hellgate_auto.gdlvl] [--session hellgate-auto] [--quiet] [--drop <song s>] [--dragons flyby|hover]
//   -> Hellgate's auto part (HELLGATE.md: song 343707 from 180.7 to 215.4 s) as a standalone piece, to be stitched onto
//      GDLM 44 later: the chase (Evgeni, 2026-11-28: "we are running, and some demons are chasing us. shooting at us,
//      throwing fire ... dragons above flying. we avoid by some auto gameplay that avoid those things. and then on the beat
//      we pass the gate, and it closes on them" -- the gate is the ending thread's, tools/hellgate_ending.js, from 215.4 s).
//   Writes <out> and <out>.dodges.json: every dodge (a trigger that turned the player on a note) with the spot the player
//   would have reached without it (the zero-press run with that one trigger taken out), so the chasers' shots land there.
//
// Built from (no new mechanics here, all from the general tools):
//   1. tools/autobeat.js --offset: triggers on the song's notes in level time (kA13 = 178.47: a 2 s lead-in before 180.5 s),
//      no ending (the ending part follows); the home wall hands over a plain 1x cube on the ground.
//   2. 180.7-191.4 s raw (Evgeni: "10 seconds of the auto to show the actual gameplay behind the scenes, that it's real"):
//      plain blocks under Hellgate's sky; from 191.4 s the structure deco pass in the hellgate design theme.
//   3. The chasers (demons, dragons, their shots) come from tools/hellgate_chase.js (the ending thread's library) when it
//      is there: deco only, the zero-press run is checked again on the final file.
// Seam (agreed with the ending thread 2026-11-28): at 215.4 s the player is a cube at 1x on flat ground, normal gravity and
// size, nothing ahead.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const AB = require("./autobeat.js"), SDC = require("./structdeco.js"), K = require("./scenekit.js");
const ROOT = path.join(__dirname, "..");
const TPS = GD.PHYS.TPS;
const SONG = "343707", OFFSET = 178.47, FROM_BEAT = 436, BEATS = 81;   // beats 436..517 = song 180.5..214.0 s: the home wall 2 beats later (~214.9), the cube down by 215.4
// (81, was 79: the auto played to 213.0 and then ran flat 5.5 s -- tools/autocheck.js STILL ENDING, Evgeni: "the last scene keeps going")
const CUT = { raw: 180.7, deco: 190.81, brk: 203.4, end: 215.4 };           // song seconds (tools/sections.js 343707); the decorated look begins ON the mega bang (190.81, was 191.4)
const lt = s => s - OFFSET;                                                   // song second -> level second

function stage(o, st, file, note, data) {
  if (!o.session) return;
  try { require("./stages.js").put({ session: o.session, base: path.basename(o.out, ".gdlvl"), name: o.name, stage: st,
    levelStr: file ? readGdlvl(file).levelStr : undefined, data, note }); }
  catch (e) { if (!o.quiet) console.log("  stages: " + e.message); }
}

// the spot each dodge saved the player from: the level with that one trigger left out, run from the start for a beat past it
function dodges(file, b, o = {}) {
  const L = readGdlvl(file).level, period = b.g.period, out = [];
  const trig = b.placed.filter(t => t.kind !== "none" && t.kind !== "speed" && t.tick / TPS < lt(CUT.end));
  const p = b.fin.p;
  for (const t of trig) {
    // the trigger object: the one autobeat put nearest the player's x on that tick
    const s = p[Math.min(p.length - 1, t.tick)];
    let best = -1, bd = 1e9;
    L.objects.forEach((q, i) => { const k = GD.objInfo(q.id).kind; if (k === "decoration" || q.id === 1) return; const d = Math.hypot(q.x - s.x, q.y - s.y); if (d < bd) { bd = d; best = i; } });
    if (best < 0 || bd > 120) continue;
    const objs = L.objects.filter((_, i) => i !== best), w = GD.makeWorld(objs, L.header);
    const upto = t.tick + Math.round(period * TPS);
    const r = GD.run(w, [], { maxTicks: upto + 1 });
    const q = r.path && r.path[Math.min(r.path.length - 1, upto)];
    const real = p[Math.min(p.length - 1, upto)];
    if (!q) continue;
    out.push({ t: +(t.tick / TPS).toFixed(3), song: +(t.tick / TPS + OFFSET).toFixed(3), kind: t.kind,
      at: { x: +q.x.toFixed(1), y: +q.y.toFixed(1) }, real: { x: +real.x.toFixed(1), y: +real.y.toFixed(1) },
      miss: +Math.hypot(q.x - real.x, q.y - real.y).toFixed(1), diedThere: !!(r.dead && r.path.length <= upto + 1) });
  }
  return out.filter(d => d.miss >= 20);   // a trigger that hardly moved the player is no dodge
}

// The creatures belong to the level, not to the player's strings (Evgeni 2026-11-28: "it seems like they are jumping on air
// ... can they follow my auto route, and have some kind of jump like me"; "the dragons are jumping too. they should be like
// part of the level"; "more connected to the objects and gameplay, instead of just control from the player"):
//   - each demon runs ON the level a few blocks behind: on the player's own footing where the player ran as an upright
//     cube, else on the block tops under it (never flying, never upside down), jumping and falling like a cube between
//     them; move triggers sampled and simplified (Douglas-Peucker, 2 units); no lock to the player's y at all;
//   - the dragons fly over the TERRAIN: their height is a slow envelope of the route and the structures under them
//     (+ clearance), glided with eased moves every 0.6 s, so they never hop with a single jump;
//   - the mega drop (song 190.81 s, after the silence at 190.5: Evgeni "on 12.17sec there is a MEGA drop ... the
//     highlight of the song before the outro"): the dragons are not there before it -- they dive in from above on the
//     hit and breathe a volley onto the blocks ahead, and all the demons leap at once with their arms up.
const DROP = 190.81;                                   // song s: the mega drop's hit (notes: silence 190.5-190.75, then 0.81)
const HUSH = 190.19, KICK = 191.43;                    // song s: the last hit before the silence (impacts: entry 0.75); the measured drop, where the music goes 2x

// THE MEGA BANG (Evgeni 2026-11-29, his marks by ear, knowledge/song_notes/hellgate_marks.json: "~189 - MEGA bang in the song,
// the climax before the outro. cannot be just the normal gameplay, it also changes completely the style. has to be some kind of
// change in the game and an effect on that boom"). Three beats, each a moment (its triggers in group 991, so tools/moments.js
// check counts them):
//   HUSH 190.19 -- the "prepare": the sky, the ground and the decorated blocks ahead sink to near black over the silence;
//   DROP 190.81 -- the boom: the decorated look begins here (the raw part ends on it), the blocks' rims ignite white-hot and
//     settle into the theme, the sky turns blood red and settles, a gate slams shut behind the player (the old part closed
//     off), the camera pulls back and lifts (cameraBreath, a breath, not a punch); the dragons dive in, the demons leap;
//   KICK 191.43 -- the new pattern: the music's 2x (autobeat's speed plan puts the portal here), slabs fall ahead and land on it.
// No pulse, no flash of the whole screen: one-off colour turns and moves (EFFECTS.md "Rules").
function megaBang(b, p, o) {
  const FX = require("./effects.js"), T = FX.T, B = require("./blockdesigns.js"), ROLES = B.ROLES || ["base", "deep", "inner", "line", "inline", "glow", "hi", "shadow", "detail", "core"];
  const ctx = FX.context({ path: p, grid: { t0: b.g.t0, period: b.g.period }, group0: 6001, ch0: 960, hue: 8 });
  const xAt = t => ctx.xAt(t), tH = lt(HUSH), tD = lt(DROP), tK = lt(KICK), out = [];
  const dim = (rgb, k) => rgb.map(c => Math.round(c * k));
  const pal = B.PAL.fire, sky = o.sky, ch = r => 912 + ROLES.indexOf(r);
  // the hush: everything sinks over 0.55 s (to ~15%), held through the silence
  out.push(T.colour(xAt(tH), 1000, dim(sky.bg, 0.15), 0.55), T.colour(xAt(tH), 1001, dim(sky.ground, 0.2), 0.55));
  for (const r of ["base", "deep", "inner", "line", "glow"]) if (pal[r]) out.push(T.colour(xAt(tH), ch(r), dim(pal[r], r === "line" || r === "glow" ? 0.1 : 0.2), 0.55));
  // the boom: white-hot rims settling into the palette, the body back, a blood-red sky easing to the theme's
  for (const r of ["line", "glow", "inner"]) if (pal[r]) out.push(T.colour(xAt(tD), ch(r), [255, 245, 215], 0.04), T.colour(xAt(tD + 0.08), ch(r), pal[r], 1.1));
  for (const r of ["base", "deep"]) if (pal[r]) out.push(T.colour(xAt(tD), ch(r), pal[r], 0.15));
  out.push(T.colour(xAt(tD), 1000, [150, 18, 6], 0.05), T.colour(xAt(tD + 0.1), 1000, sky.bg, 1.6), T.colour(xAt(tD), 1001, sky.ground, 0.3));
  const y = ctx.yAt(tD);
  out.push(...FX.gateShut(ctx, { t: tD, y, size: 1 }), ...FX.cameraBreath(ctx, { t: tD, size: 1 }));
  out.push(...FX.slabsFall(ctx, { t: tK, size: 0.9 }));
  // tag the moment triggers (group 991) so the judge's transition check sees them
  for (const q of out) if (q.props && q.props[10] !== undefined) q.props[57] = q.props[57] ? q.props[57] + ".991" : "991";
  megaBang.stats = { hush: +tH.toFixed(2), boom: +tD.toFixed(2), kick: +tK.toFixed(2), objects: out.length };
  return { objects: out.concat(ctx.prelude()), header: h => ctx.header(h), quiet: [tH, tD + 1.8] };
}

// EFFECTS ON THE BLOCKS AND THE SKY (Evgeni 2026-11-28: "effects on blocks, color changes"), colour triggers only (no pulse,
// no flash of the whole screen; EFFECTS.md "Rules"): the structures' rim and glow channels light up on the song's strong
// hits and settle back in ~0.35 s (a molten flare running through every block at once), and the sky breathes: a bar at a
// time it eases a little brighter on the loud bars and back on the quiet ones. Channels: the structure pass's palettes
// (912.. / 922.., roles base deep inner line inline glow ...), the sky 1000.
function blockLights(b, p, o) {
  const FX = require("./effects.js"), T = FX.T, out = [];
  const xAt = t => p[Math.min(p.length - 1, Math.max(0, Math.round(t * TPS)))].x, tAtX = x => { let i = 0; while (i < p.length - 1 && p[i].x < x) i++; return i / TPS; };
  const t0 = tAtX(o.col0 * 30), tB = tAtX(o.colB * 30), t1 = lt(CUT.end) - 0.3;
  const B = require("./blockdesigns.js"), ROLES = B.ROLES || ["base", "deep", "inner", "line", "inline", "glow", "hi", "shadow", "detail", "core"];
  const chOf = (c0, role) => c0 + ROLES.indexOf(role);
  const looks = [{ c0: 912, a: t0, z: tB, pal: B.PAL.fire, flare: [255, 225, 150] }, { c0: 922, a: tB, z: t1, pal: Object.assign({}, B.PAL.fire, { line: [255, 190, 80], glow: [255, 110, 30] }), flare: [255, 245, 200] }];
  const notes = ((o.notes && o.notes.notes) || []).map(n => ({ t: n.t - OFFSET, s: n.strength })).filter(n => n.t > t0 && n.t < t1);
  let last = -9, flares = 0;
  for (const n of notes) {
    if (n.s < 0.8 || n.t - last < 0.3 || (o.quiet && n.t > o.quiet[0] - 0.4 && n.t < o.quiet[1])) continue; last = n.t;
    const L = looks.find(k => n.t >= k.a && n.t < k.z); if (!L) continue;
    for (const role of ["line", "glow"]) { const ch = chOf(L.c0, role); out.push(T.colour(xAt(n.t), ch, L.flare, 0.03), T.colour(xAt(n.t + 0.05), ch, L.pal[role] || L.flare, 0.35)); }
    flares++;
  }
  // the sky breathes per bar with the music's loudness (the measured bars), never more than ~12% brighter
  const DT = require("./designthemes.js"), skies = DT.resolve("hellgate").skies;
  const bars = ((o.notes && o.notes.bars) || []).map(bb => ({ t: bb.t - OFFSET, v: bb.intensity || 0 })).filter(bb => bb.t > t0 && bb.t < t1);
  // each section's sky as the structure pass set it (its colour trigger on 1000, fitted to the blocks), else the theme's
  const skyAt = x => { let best = null; for (const q of o.deco || []) if (q.id === 899 && String(q.props && q.props[23]) === "1000" && q.x <= x + 61 && (!best || q.x > best.x)) best = q; return best ? [7, 8, 9].map(k => +best.props[k]) : null; };
  for (const bb of bars) { if (o.quiet && bb.t > o.quiet[0] - 0.7 && bb.t < o.quiet[1]) continue; const base = skyAt(xAt(bb.t)) || (bb.t < tB ? skies[0] : skies[2]).bg, k = 1 + 0.12 * Math.max(0, Math.min(1, (bb.v - 0.4) / 0.5));
    out.push(T.colour(xAt(bb.t), 1000, base.map(c => Math.min(255, Math.round(c * k))), 0.6)); }
  blockLights.stats = { flares, bars: bars.length };
  return out;
}

function chaseObjects(file, b, D, o = {}) {
  const CH = require("./hellgate_chase.js"), FX = require("./effects.js"), FXT = FX.T, E = { hit: 12, settle: 13, in: 14, out: 15 };
  const ctx = FX.context({ path: b.fin.p, grid: { t0: b.g.t0, period: b.g.period } });
  const kit = CH.kit({ g0: 4001, ch0: 850 }), shots = CH.kit({ g0: 5001, ch0: 850 });
  const beat = { t0: b.g.t0, period: b.g.period }, out = [], R = require("./grounded.js").route(b.fin.p), xAt = t => ctx.xAt(t);
  const T0 = 0.3, T1 = lt(CUT.end), tDrop = lt(o.drop || DROP);
  const ch = kit.chasers(ctx, { t0: T0, t1: T1, beat });
  // demons: they run on BLOCKS (Evgeni: "if we follow the route, the gravity and motion will feel weird. cube is easy its
  // symmetrical. such demon is very awkward in its relation to the other objects"): the surface each demon aims for is the
  // player's own footing where the player ran as an upright cube on the ground, else the highest block top under the demon
  // at or below the player's height there (the ground if none); they reach it like a cube -- a jump up, a fall down --
  // never floating, never upside down, never flying with the ship
  // demons: planned walkers (tools/grounded.js walker): a block top in view under each one at every moment, room for its
  // body, a little faster or slower than the player to reach it (Evgeni: "sometimes they drop off screen", "they go
  // through a lot of blocks"); cube-like jumps and falls between tops; hidden (faded) only where nothing fits
  const GR = require("./grounded.js"), LO = readGdlvl(file).level.objects, S = GR.solids(LO, GD), HZ = GR.solids(LO, GD, "hazard"), V0 = GR.view(R, T0, T1);
  // a safe frame inside the camera (Evgeni's GD run 2026-11-28, frames every 0.25 s: demons high on the flying stretches' structures
  // came out cut by the top edge, dragons passed along the top, the back demon half past the left edge): creatures plan
  // against the view less 55 units at the top and 15 at the bottom, and no demon further back than 165 (the screen's left
  // edge is ~195 behind the player)
  const V = t => { const [lo, hi] = V0(t); return [lo + 15, hi - 55]; }, BACK = -175;
  const plans = [];
  ch.demons.forEach(dm => plans.push(GR.walker({ route: R, solids: S, hazards: HZ, t0: T0, t1: T1, xAt, view: V, dx: dm.dx, range: [Math.max(BACK, dm.dx - 130), Math.min(-60, dm.dx + 60)], w: 26, h: dm.h, avoid: plans.slice() })));
  const feet = (dm, t) => plans[ch.demons.indexOf(dm)].feet(t), dxOf = (dm, t) => plans[ch.demons.indexOf(dm)].dx(t);
  ch.demons.forEach((dm, i) => {
    const P = plans[i];
    out.push(...GR.moves(FXT, xAt, dm.group, T0, T1, P.feet, { abs: true }));
    out.push(...GR.moves(FXT, xAt, dm.group, T0, T1, t => P.dx(t) - dm.dx, { axis: "x", abs: true, tol: 1.5 }));
    let seen = true;
    for (let t = T0; t < T1; t += 0.05) { const s2 = P.seen(t); if (s2 !== seen) { out.push(FXT.alpha(xAt(t), dm.group, s2 ? 1 : 0, 0.35)); seen = s2; } }
  });
  const stats = { hidden: plans.map(p => +p.hiddenShare.toFixed(3)) };
  // the leap on the drop: up 90 and back, a little apart, arms thrown up
  ch.demons.forEach((dm, i) => {
    const t = tDrop + 0.04 * i;
    out.push(FXT.move(xAt(t), dm.group, 0, 90, 0.28, E.out), FXT.move(xAt(t + 0.28), dm.group, 0, -90, 0.3, E.in));
    out.push(FXT.rotate(xAt(t), dm.arm, -55, 0.2, { ease: E.hit }), FXT.rotate(xAt(t + 0.45), dm.arm, 55, 0.3, { ease: E.settle }));
  });
  // dragons, two ways (o.dragons):
  //   "flyby" (default; Evgeni 2026-11-28: "maybe they are flying towards the player? from left to right. that way we can
  //     avoid a lot of the jumping into just pure movement"): passes -- a dragon comes in from behind on the left, sweeps
  //     over and ahead at a height clear of the blocks along its whole sweep (grounded.js pass), and leaves on the right;
  //     the two take turns; the first pass of both sweeps in on the mega drop's hit;
  //   "hover": planned flyers (grounded.js flyer), each at a height in view clear of the blocks, changing it slowly.
  const tD0 = tDrop - 1, UPP = 0.32, SPAWN = 238, mode = o.dragons || "flyby";
  const dr = kit.dragons(ctx, { t0: tD0, t1: T1, y: SPAWN });
  out.push(...ch.objects, ...dr.objects);
  const dims = [0, 1].map(i => { const upp = UPP * (i ? 0.8 : 1), x0 = -40 + i * 170; return { upp, x0, w: CH.DRAGON.w * upp, h: CH.DRAGON.h * upp, spawnTop: SPAWN - i * 16 }; });
  const off = [0, 1].map(() => ({ x: [], y: [] }));        // each dragon's offset from where the kit put it: [t, value] steps
  const offAt = (A, t) => { let v = 0; for (const [u, d, secs] of A) { if (t <= u) break; v += d * Math.min(1, (t - u) / Math.max(secs, 1e-6)); } return v; };
  const mv = (i, axis, t, d, secs, ease = 0) => { off[i][axis].push([t, d, secs]); out.push(FXT.move(xAt(t), dr.groups[i], axis === "x" ? d : 0, axis === "y" ? d : 0, secs, ease)); };
  stats.dragons = mode;
  if (mode === "flyby") {
    dr.groups.forEach(g => out.push(FXT.alpha((b.fin.p[0].x || 0) + 3, g, 0, 0)));            // unseen until their first pass
    const L = -380, Rt = 560, PASS = 2.6, passes = [];
    passes.push({ i: 0, t: tDrop - 0.7, fixed: true }, { i: 1, t: tDrop - 0.45, fixed: true });
    for (let t = tDrop + PASS + 0.8, k = 0; t + PASS < T1 - 0.2; t += PASS * 0.75, k++) passes.push({ i: k % 2, t });
    const cur = [{ x: 0, y: 0 }, { x: 0, y: 0 }], busy = [0, 0];
    stats.passes = [];
    for (const p of passes.sort((a, c) => a.t - c.t)) {
      if (p.t < busy[p.i]) continue;
      const d = dims[p.i], dur = PASS * (p.i ? 0.9 : 1);
      let top = null;
      for (const sh of p.fixed ? [0] : [0, 0.3, -0.3, 0.6]) {                          // a pass may come a little earlier or later
        if (p.t + sh < busy[p.i] || p.t + sh + dur > T1 - 0.2) continue;
        const c = GR.pass({ route: R, solids: S, view: V, xAt, t0: p.t + sh, t1: p.t + sh + dur, dxFrom: L - d.x0, dxTo: Rt - d.x0, x0: d.x0, w: d.w, h: d.h, swoop: 35 });
        if (!top || c.c < top.c) { top = c; top.sh = sh; }
      }
      if (!top) continue;
      p.t += top.sh;
      const tA = p.t - 0.03;
      mv(p.i, "x", tA, L - d.x0 - cur[p.i].x, 0); mv(p.i, "y", tA, top.top - d.spawnTop - cur[p.i].y, 0);
      if (p === passes[0] || p.t <= tDrop) out.push(FXT.alpha(xAt(tA), dr.groups[p.i], 1, 0));
      mv(p.i, "x", p.t, Rt - L, dur, 0);
      mv(p.i, "y", p.t, top.end - top.top, dur, 0);
      if (top.swoop) { mv(p.i, "y", p.t, -top.swoop, dur / 2, 13); mv(p.i, "y", p.t + dur / 2, top.swoop, dur / 2, 13); }
      cur[p.i] = { x: Rt - d.x0, y: top.end - d.spawnTop };
      busy[p.i] = p.t + dur;
      p.top = top.top; p.dur = dur; stats.passes.push({ t: +p.t.toFixed(2), i: p.i, from: Math.round(top.top), to: Math.round(top.end), hits: top.hits });
    }
  } else {
    dims.forEach((d, i) => {
      const f = GR.flyer({ route: R, solids: S, t0: tD0, t1: T1, xAt, view: V, x0: d.x0, x1: d.x0 + d.w, h: d.h, pref: i ? 0.78 : 0.92 });
      mv(i, "y", tD0 - 0.02, f.top(tD0) - d.spawnTop, 0);
      const q = GR.moves({ move: (x, g, dx, dy, secs) => ({ dy, secs }) }, t => t, 0, tD0, T1, t => f.top(t) - f.top(tD0), { tol: 2 });
      let tt = tD0; for (const m of GR.simplify([...Array(Math.ceil((T1 - tD0) * 60) + 1).keys()].map(k => [tD0 + k / 60, f.top(Math.min(T1, tD0 + k / 60)) - f.top(tD0)]), 2).reduce((acc, pt, k, arr) => (k ? acc.concat([[arr[k - 1][0], pt[1] - arr[k - 1][1], pt[0] - arr[k - 1][0]]]) : acc), [])) { if (Math.abs(m[1]) >= 0.05) mv(i, "y", m[0], m[1], m[2]); }
      stats.dragonHits = (stats.dragonHits || []).concat(+f.hitShare.toFixed(3));
    });
  }
  const mouthAt = (i, t) => { const m = dr.mouth(i, t); return { x: m.x + offAt(off[i].x, t), y: m.y + offAt(off[i].y, t) }; };
  const inView = (i, t) => { const m = mouthAt(i, t), dx = m.x - xAt(t), [vb, vt] = V(t); return dx > -170 && dx < 360 && m.y > vb + 20 && m.y < vt - 10; };
  const segTop = x => b.segs.reduce((m, sg) => (sg.dir > 0 && x >= sg.x0 && x <= sg.x1 ? Math.max(m, sg.H) : m), 0);
  // the drop's volley: both dragons breathe onto the blocks ahead of the player, landing a beat after the dive
  const vol = [];
  for (const [i, dt, dx] of [[0, 0.5, -60], [1, 0.62, 70], [0, 0.78, 150]]) {
    const t = tDrop + 0.45 + dt, s = R.at(t), fl = 0.7;
    vol.push(...shots.attack(ctx, { t, from: mouthAt(i, t - fl), at: { x: s.x + dx, y: Math.max(0, segTop(s.x + dx) || s.y - 15) }, flight: fl, size: 1.2 }));
  }
  out.push(...vol);
  // the shots: the dodges that moved the player most, at least 0.45 s apart, landing a beat after the dodge (where the
  // player would have been then), flying o.flight s (1.1: Evgeni 2026-11-28 "i want the shots to be slower", was 0.5);
  // demons throw from where they stand on the route; dragons spit once they are there (after the drop + volley)
  const pick = [], gap = o.shotGap || 0.45, max = o.shots || 40, fl = o.flight || 1.1, quiet = [tDrop - 0.3, tDrop + 1.65];
  for (const d of D.slice().sort((a, c) => c.miss - a.miss)) {
    if (pick.length >= max) break;
    const t = d.t + b.g.period;
    if (t >= T1 - 0.2 || t - fl < 0.4 || (t > quiet[0] && t < quiet[1]) || pick.some(q => Math.abs(q.t - d.t) < gap)) continue;
    pick.push(d);
  }
  pick.sort((a, c) => a.t - c.t);
  pick.forEach((d, i) => {
    const t = d.t + b.g.period, tl = t - fl, dm = ch.demons[i % ch.demons.length];
    const di = [0, 1].find(k => tl >= tDrop && inView(k, tl)), sky = di !== undefined && i % 3 !== 2;
    const from = sky ? mouthAt(di, tl) : { x: xAt(tl) + dxOf(dm, tl) + 20, y: feet(dm, tl) + 0.8 * dm.h };
    out.push(...shots.attack(ctx, { t, from, at: d.at, flight: fl, size: sky ? 1 : 0.8 }));
  });
  // the AUTO sign (Evgeni 2026-11-30: "when we enter auto part, we should mention sign auto somehow. but lets not many just
  // sloppy text somewhere. lets design the way we present text as well"): tools/levelsigns.js, hung on chains over the lane,
  // easing in as the cube lands for the run; in the fire palette
  const SG = require("./levelsigns.js").kit({ g0: 9600, ch0: 1180, palette: { plate: [24, 8, 10], frame: [255, 140, 50], text: [255, 222, 160], glow: [255, 90, 30], chain: [80, 44, 36] } });
  if (o.sign !== false) { const ts = T0 + 1.9; out.push(...SG.sign(ctx, { t: ts, text: "AUTO", sub: "sit back", style: "hang", objects: LO, hold: 2.4 })); stats.sign = +ts.toFixed(2); }
  return { objects: out, attacks: pick.length + 3, drop: +tDrop.toFixed(2), stats, header: h => SG.header(shots.header(kit.header(h))) };
}

function build(o) {
  const t0 = Date.now();
  const b = AB.buildInSong({ song: SONG, seed: o.seed, rate: o.rate, offset: OFFSET, from: FROM_BEAT, beats: BEATS, ending: false, bandRows: o.bandRows, calm: o.calm, quiet: o.quiet });
  if (!b.measures.clears) throw new Error("autobeat: the auto run dies (" + b.fin.why + ")");
  stage(o, "song", null, `Hellgate ${CUT.raw}-${CUT.end} s: ${b.measures.triggers} notes chosen`, { song: SONG });
  AB.write(o.out, b, o.name);
  stage(o, "layout", o.out, `autobeat seed ${o.seed}: ${b.measures.triggers} triggers, clears with no press`);
  const R = readGdlvl(o.out), level = R.level, p = b.fin.p;
  const xAt = t => p[Math.min(p.length - 1, Math.max(0, Math.round(t * TPS)))].x;
  // the seam: the player at the 215.4 s cut
  const sE = p[Math.min(p.length - 1, Math.round(lt(CUT.end) * TPS))];
  const seam = { song: CUT.end, x: +sE.x.toFixed(1), y: +sE.y.toFixed(1), mode: sE.mode, sp: sE.sp, grav: sE.grav, mini: !!sE.mini, onGround: !!sE.g };
  // the deco: raw before 191.4 s, the hellgate theme after
  const col0 = Math.floor(xAt(lt(CUT.deco)) / 30);
  const body = { header: level.header, objects: level.objects.filter(q => q.x >= col0 * 30 - 15) };
  // two looks after the raw part (Evgeni 2026-11-28: "i want the auto part general deco to improve (effects on blocks, color
  // changes, more designs)"): the drop (191.4-203.4 s) in hellgate's layered molten rock, the break (203.4 s on) in nested
  // frames with long depth, a hotter palette, its own sky and backdrop -- one look per section, 3 a level (raw + 2)
  const colB = Math.floor(xAt(lt(CUT.brk)) / 30);
  const HOT = Object.assign({}, require("./blockdesigns.js").PAL.fire, { base: [120, 22, 12], deep: [52, 6, 4], inner: [255, 200, 90], line: [255, 190, 80], glow: [255, 110, 30] });
  const r = SDC.pass(body, [], { sections: [{ from: col0, theme: "hellgate", sky: 0, backdrop: "a" },
    { from: colB, theme: "hellgate", design: "nested frames", effects: ["long depth"], pal: HOT, sky: 2, backdrop: "c" }], holders: "chain", interior: true }, {});
  const DT = require("./designthemes.js"), sky = DT.resolve("hellgate").skies[0];
  let header = K.channels(r.header, { 1000: { rgb: sky.bg }, 1001: { rgb: sky.ground }, 1009: { rgb: sky.ground } });
  // the structure pass dressed only what lies past col0, but its header keeps the colours of the whole level
  // the boom sets the sky and the ground itself (megaBang), so the structure pass's own sky turn at the deco start goes
  const bang = megaBang(b, p, { sky }), xBoom = xAt(lt(DROP));
  const add = r.objects.filter(q => !(q.id === 899 && ["1000", "1001"].includes(String(q.props && q.props[23])) && Math.abs(q.x - xBoom) < 90));
  header = bang.header(header);
  add.push(...blockLights(b, p, { col0, colB, header: r.header, notes: AB.musicOf(SONG), deco: r.objects, quiet: bang.quiet }), ...bang.objects);
  if (!o.quiet) r.notes.forEach(n => console.log("  " + n));
  writeGdlvl(o.out, R.rec, { header, objects: level.objects.concat(add) });
  stage(o, "deco", o.out, `raw to ${CUT.deco} s, hellgate theme after: ${add.length} deco objects`);
  // the dodges: where the shots land
  const D = dodges(o.out, b);
  fs.writeFileSync(o.out.replace(/\.gdlvl$/, ".dodges.json"), JSON.stringify({ song: SONG, offset: OFFSET, cuts: CUT, seam, dodges: D }, null, 1));
  // the chase (tools/hellgate_chase.js, shared with the ending): demons from the start, dragons from the decorated part, a
  // fireball for each strong dodge landing where the player would have been. The creatures take groups 4001-4099 (the
  // ending's kit starts at 4101), the fireballs their own kit at 5001+ (8 groups each); both share channels 850+ (same colours)
  const chase = chaseObjects(o.out, b, D, o);
  // the piece ends ~0.5 s after the seam: everything past it belongs to the ending (tools/splice.js cuts it there anyway), and deco
  // reaching on past the seam stretched the level into seconds of plain run (STILL ENDING)
  { const C = readGdlvl(o.out), cutX = seam.x + 150;
    writeGdlvl(o.out, C.rec, { header: chase.header(C.level.header), objects: C.level.objects.concat(chase.objects).filter(q => q.x <= cutX) }); }
  stage(o, "deco", o.out, `the chase: ${chase.attacks} fireballs, demons + dragons, ${chase.objects.length} objects`);
  // deco only: the final file must still clear with no press, on the same path
  const F = readGdlvl(o.out), w = GD.makeWorld(F.level.objects, F.level.header), run = GD.run(w, []);
  const n = Math.min(run.path.length, p.length, Math.round(lt(CUT.end) * TPS) + 1), same = n > 0 && [...Array(n).keys()].every(i => Math.abs(run.path[i].x - p[i].x) < 0.01 && Math.abs(run.path[i].y - p[i].y) < 0.01);
  const clears = !run.dead;
  if (clears) require("./planned.js").writeAuto(o.out, "tools/hellgate_auto.js: clears with no press");
  stage(o, "final", o.out, clears ? `clears with no press, ${D.length} dodges` : "DIES after the deco");
  const M = Object.assign({}, b.measures, { deco: add.length, dodges: D.length, chase: chase.stats, lights: blockLights.stats, bang: megaBang.stats, seam, finalClears: clears, samePath: same, buildSecs: +((Date.now() - t0) / 1000).toFixed(1) });
  return { b, M, D, clears };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const o = { seed: +(opt("--seed") || 4), rate: opt("--rate") ? +opt("--rate") : 3, name: opt("--name") || "GDLM 44 hellgate auto",
    session: opt("--session"), bandRows: opt("--band-rows") ? +opt("--band-rows") : undefined, flight: opt("--flight") ? +opt("--flight") : undefined, drop: opt("--drop") ? +opt("--drop") : undefined, dragons: opt("--dragons") || undefined, calm: a.includes("--calm") ? (+(opt("--calm") || 0) || true) : undefined, out: path.resolve(opt("--out") || path.join(ROOT, "levels", "gdlm_44_hellgate_auto.gdlvl")), quiet: a.includes("--quiet") };
  const res = build(o);
  console.log(JSON.stringify(res.M));
  console.log(`${res.clears ? "CLEARS with no press" : "DIES after the deco"} -> ${path.relative(ROOT, o.out)} (${res.M.buildSecs} s)`);
  if (!res.clears) process.exit(1);
}
module.exports = { build, dodges, CUT, OFFSET };
