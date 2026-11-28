// node tools/hellgate_auto.js [--seed N (4: the lowest of seeds 1-4, 11.5 blocks)] [--rate R] [--out levels/gdlm_44_hellgate_auto.gdlvl] [--session hellgate-auto] [--quiet] [--drop <song s>]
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
const SONG = "343707", OFFSET = 178.47, FROM_BEAT = 436, BEATS = 79;   // beats 436..515 = song 180.5..213.2 s: the home wall 2 beats later, the cube down by 215.4
const CUT = { raw: 180.7, deco: 191.4, brk: 203.4, end: 215.4 };            // song seconds (tools/sections.js 343707)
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
  const GR = require("./grounded.js"), S = GR.solids(readGdlvl(file).level.objects, GD);
  const feetF = ch.demons.map(dm => GR.runner({ route: R, solids: S, dx: dm.dx, t0: T0, t1: T1, xAt }));
  const feet = (dm, t) => feetF[ch.demons.indexOf(dm)](t);
  ch.demons.forEach((dm, i) => out.push(...GR.moves(FXT, xAt, dm.group, T0, T1, feetF[i])));
  // the leap on the drop: up 90 and back, a little apart, arms thrown up
  ch.demons.forEach((dm, i) => {
    const t = tDrop + 0.04 * i;
    out.push(FXT.move(xAt(t), dm.group, 0, 90, 0.28, E.out), FXT.move(xAt(t + 0.28), dm.group, 0, -90, 0.3, E.in));
    out.push(FXT.rotate(xAt(t), dm.arm, -55, 0.2, { ease: E.hit }), FXT.rotate(xAt(t + 0.45), dm.arm, 55, 0.3, { ease: E.settle }));
  });
  // dragons: the terrain line -- the route's height (or the floor under it if higher), smoothed over 1.6 s: they glide over
  // the level in view (the camera shows ~160 units above the player), never with a single jump
  const segTop = x => b.segs.reduce((m, sg) => (sg.dir > 0 && x >= sg.x0 && x <= sg.x1 ? Math.max(m, sg.H) : m), 0);
  const env = require("./grounded.js").glide({ route: R, t0: tDrop - 2, t1: T1, floor: segTop, smooth: 1.6 });
  const CLEAR = 150, HIGH = 320, tD0 = tDrop - 1;          // dragons wait out of view above, from a second before the drop
  const y0 = Math.round(env(tDrop) + CLEAR);
  const dr = kit.dragons(ctx, { t0: tD0, t1: T1, y: y0 + HIGH });
  out.push(...ch.objects, ...dr.objects);
  const DIVE = 0.45;
  out.push(FXT.move(xAt(tDrop - 0.05), dr.group, 0, -HIGH, DIVE, E.out));          // the dive on the hit
  for (let t = tDrop + DIVE, prev = 0; t < T1; t += 0.6) {                         // then the glide over the terrain
    const v = Math.round(env(t + 0.6) + CLEAR) - y0, dy = v - prev;
    if (Math.abs(dy) >= 2) out.push(FXT.move(xAt(t), dr.group, 0, dy, 0.6, E.settle));
    prev += Math.abs(dy) >= 2 ? dy : 0;
  }
  const drY = t => t < tDrop - 0.05 ? HIGH : t < tDrop + DIVE ? HIGH * (1 - Math.min(1, (t - tDrop + 0.05) / DIVE)) : 0;
  const drGlide = t => { let prev = 0; for (let u = tDrop + DIVE; u < Math.min(t, T1); u += 0.6) { const v = Math.round(env(u + 0.6) + CLEAR) - y0; if (Math.abs(v - prev) >= 2) prev = v; } return prev; };
  const mouthAt = (i, t) => { const m = dr.mouth(i, t); return { x: m.x, y: m.y - HIGH + drY(t) + drGlide(t) }; };
  // the drop's volley: both dragons breathe onto the blocks ahead of the player, landing a beat after the dive
  const vol = [];
  for (const [i, dt, dx] of [[0, 0.5, -60], [1, 0.62, 70], [0, 0.78, 150]]) {
    const t = tDrop + DIVE + dt, s = R.at(t), fl = 0.7;
    vol.push(...shots.attack(ctx, { t, from: mouthAt(i, t - fl), at: { x: s.x + dx, y: Math.max(0, segTop(s.x + dx) || s.y - 15) }, flight: fl, size: 1.2 }));
  }
  out.push(...vol);
  // the shots: the dodges that moved the player most, at least 0.45 s apart, landing a beat after the dodge (where the
  // player would have been then), flying o.flight s (1.1: Evgeni 2026-11-28 "i want the shots to be slower", was 0.5);
  // demons throw from where they stand on the route; dragons spit once they are there (after the drop + volley)
  const pick = [], gap = o.shotGap || 0.45, max = o.shots || 40, fl = o.flight || 1.1, quiet = [tDrop - 0.3, tDrop + DIVE + 1.2];
  for (const d of D.slice().sort((a, c) => c.miss - a.miss)) {
    if (pick.length >= max) break;
    const t = d.t + b.g.period;
    if (t >= T1 - 0.2 || t - fl < 0.4 || (t > quiet[0] && t < quiet[1]) || pick.some(q => Math.abs(q.t - d.t) < gap)) continue;
    pick.push(d);
  }
  pick.sort((a, c) => a.t - c.t);
  pick.forEach((d, i) => {
    const t = d.t + b.g.period, tl = t - fl, sky = tl >= tDrop + DIVE && i % 3 !== 2, dm = ch.demons[i % ch.demons.length];
    const from = sky ? mouthAt(i % 2, tl) : { x: xAt(tl) + dm.dx + 20, y: feet(dm, tl) + 0.8 * dm.h };
    out.push(...shots.attack(ctx, { t, from, at: d.at, flight: fl, size: sky ? 1 : 0.8 }));
  });
  return { objects: out, attacks: pick.length + 3, drop: +tDrop.toFixed(2), header: h => shots.header(kit.header(h)) };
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
  const r = SDC.pass(body, [], { sections: [{ from: col0, theme: "hellgate" }], holders: "chain", interior: true }, {});
  const DT = require("./designthemes.js"), sky = DT.resolve("hellgate").skies[0];
  let header = K.channels(r.header, { 1000: { rgb: sky.bg }, 1001: { rgb: sky.ground }, 1009: { rgb: sky.ground } });
  // the structure pass dressed only what lies past col0, but its header keeps the colours of the whole level
  const add = r.objects.slice();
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
  { const C = readGdlvl(o.out); writeGdlvl(o.out, C.rec, { header: chase.header(C.level.header), objects: C.level.objects.concat(chase.objects) }); }
  stage(o, "deco", o.out, `the chase: ${chase.attacks} fireballs, demons + dragons, ${chase.objects.length} objects`);
  // deco only: the final file must still clear with no press, on the same path
  const F = readGdlvl(o.out), w = GD.makeWorld(F.level.objects, F.level.header), run = GD.run(w, []);
  const n = Math.min(run.path.length, p.length, Math.round(lt(CUT.end) * TPS) + 1), same = n > 0 && [...Array(n).keys()].every(i => Math.abs(run.path[i].x - p[i].x) < 0.01 && Math.abs(run.path[i].y - p[i].y) < 0.01);
  const clears = !run.dead;
  if (clears) require("./planned.js").writeAuto(o.out, "tools/hellgate_auto.js: clears with no press");
  stage(o, "final", o.out, clears ? `clears with no press, ${D.length} dodges` : "DIES after the deco");
  const M = Object.assign({}, b.measures, { deco: add.length, dodges: D.length, seam, finalClears: clears, samePath: same, buildSecs: +((Date.now() - t0) / 1000).toFixed(1) });
  return { b, M, D, clears };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const o = { seed: +(opt("--seed") || 4), rate: opt("--rate") ? +opt("--rate") : 3, name: opt("--name") || "GDLM 44 hellgate auto",
    session: opt("--session"), bandRows: opt("--band-rows") ? +opt("--band-rows") : undefined, flight: opt("--flight") ? +opt("--flight") : undefined, drop: opt("--drop") ? +opt("--drop") : undefined, calm: a.includes("--calm") ? (+(opt("--calm") || 0) || true) : undefined, out: path.resolve(opt("--out") || path.join(ROOT, "levels", "gdlm_44_hellgate_auto.gdlvl")), quiet: a.includes("--quiet") };
  const res = build(o);
  console.log(JSON.stringify(res.M));
  console.log(`${res.clears ? "CLEARS with no press" : "DIES after the deco"} -> ${path.relative(ROOT, o.out)} (${res.M.buildSecs} s)`);
  if (!res.clears) process.exit(1);
}
module.exports = { build, dodges, CUT, OFFSET };
