// node tools/towerlab.js [--name "GDLM 102 ..."] [--check] [--seed 5] [--floors 5] [--side same] [--side faces --layouts a+b+c,d+e+f --reroll 2:7] [--reuse-song]   (also: node tools/towergen.js lab)
// -> levels/lab/gdlm_84_tower_lab.gdlvl + .probe.json: GDLM 84 tower lab, for the probe mod to play hands-off from its file
// (LABS.md). One generated tower climb (tools/towergen.js: back and forth, one floor higher each turn, red-pad and pad+orb
// climbs, low ceilings) with the static camera rising a floor per climb. Questions for the game:
//   1. the reverse: does each rotate-gameplay turn (2900, 167 = 3 / 4, channels 40+) land the cube on the next floor where
//      the sim does (stations: one per floor, the landing tick and world x / y) -- the sim's 2900 is gdsolver's model,
//      checked in GD only on Dash's turns (PHYSICS.md "Rotated gameplay")
//   2. channel 0 after the last turn: a move trigger past the exit (group 9991, a marker square) must fire
//   3. the static camera: one 1914 per climb (key 71 = centre groups 9970+k, one a floor): does the view hold the room
//      still and rise a floor at a time (screenshots at each landing: watch shots). Run 1 (one centre object moved up
//      150 a climb, group 9990) cleared Q1 / Q2 but the view stayed on the bottom room: GD reads the target once.
// --check: the sim's numbers per station only (no file written).
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const T = require("./towergen.js");
const OB = require("../lib/objects.js"), K = require("./scenekit.js");
const HOLD = 18;
// --side same: GDLM 85 same-side tower lab (2902 teleports back to the left wall one floor up; does GD put the cube on the
// exit 2064's spot, keep its speed, and fire nothing twice?)
const NAMES = { back: ["GDLM 84 tower lab", "gdlm_84_tower_lab.gdlvl"], same: ["GDLM 85 same side tower lab", "gdlm_85_same_side_tower_lab.gdlvl"], rooms: ["GDLM 86 tower rooms lab", "gdlm_86_tower_rooms_lab.gdlvl"],
  faces: ["TowerOfSkill GDWB", "gdlm_89_tower_of_faces.gdlvl"] };
// --side faces: GDLM 89, the designed tower (Evgeni 2026-11-29): the rooms tower, 5 floors normal -> hard -> harder -> insane
// -> demon, each floor in its difficulty face's colours (towergen themeOf), the view zoomed out a bit, the colours fading to
// the next floor's over each 3-2-1
// v15 (Evgeni 2026-11-30: "Tower on Glorious Morning 2 - just 2 floors"): two floors, hard then insane, on the song's strongest
// stretch; the five-floor ladder is FACE_TIERS5 (--floors5)
// v17 (Evgeni 2026-12-01: "lets remove the checkpoints in the middle", "and make it single sections"): a floor is one stretch
// between its door checkpoints, no mid-floor checkpoint; --mid brings them back
const MID = process.argv.includes("--mid");
const FACE_TIERS5 = ["normal", "hard", "harder", "insane", "extreme"], FIVE = process.argv.includes("--floors5");
// --reroll 2:7[,1:3]: floor 2 (1-based) gets layout seed 7 -- a new layout in that slot only, the others from the cache
const argOf = f => { const i = process.argv.indexOf(f); return i >= 0 ? process.argv[i + 1] : null; };
// --section 2:wave[,3:ship] (2026-12-01): rebuild only those sections of those floors (1-based floor of this tower; a section by
// its mode, type or 1-based number), every other section of the floor pinned to its pick; with GDLM_GENCACHE_ANY=1 the floors
// come out as the last build made them even after the generator changed (towergen o.redo, tools/gencache.js anyCode)
const REDO = {}; for (const kv of (argOf("--section") || "").split(",").filter(Boolean)) { const [f, w] = kv.split(":"); (REDO[+f - 1] = REDO[+f - 1] || []).push(w); }
// --keep 1,3: those floors bit-for-bit from the last build's floor record (<out>.floors.json, towergen o.floorStore): no tries, no generation
const KEEP = new Set((argOf("--keep") || "").split(",").filter(Boolean).map(f => +f - 1));
const REROLL = {}; for (const kv of (argOf("--reroll") || "").split(",").filter(Boolean)) { const [f, n] = kv.split(":").map(Number); REROLL[f - 1] = n; }
const FACE_TIERS = FIVE ? FACE_TIERS5.slice() : ["hard", "insane"];
// v6 (Evgeni 2026-11-30 after v5.1 in GD: "besides that ufo its maybe slightly too easy"): the floors' gameplay a notch above
// their face (normal -> hard ... insane -> extreme; the top floor stays extreme, the generators' top), faces and names unchanged
const FACE_GEN_TIERS = FIVE ? ["hard", "harder", "insane", "extreme", "extreme"] : ["harder", "extreme"];
// v2 (Evgeni 2026-11-29: "using our generators"; the song "Sheol is cool"; "make sure the song times correctly with all the
// porting waiting"): each floor a tools/sectiongen.js cube piece at its tier (towergen floorGen), on Sheol's beats, the song
// seeking to each floor's part over its 3-2-1 (towergen o.song). The parts: where its stems build (tools/songsteps.py):
// lead alone 48, drums 52, drums + melody 56, busier 60, the bass drop 68.
// v4 (Evgeni 2026-11-30: floors longer than a screen, the camera following, harder each floor, the song unbroken on a clean
// run): towergen o.long -- every floor 8 bars of Sheol, its piece starting on a bar line: 56.70 (drums + melody), 67.99 (the
// bass drop), 79.29, 90.58, 101.88 (the loudest stretch, demon), out at 113.17 as the drums drop away.
// v5 (Evgeni 2026-11-30 after playing v4: "the gameplay is very bland, all cube. i want good variance, more gameplay per
// section", "much more gameplay difference"): every floor three sections of different modes (towergen o.floorBuild: a little
// typebuild level per floor), a cube first at the door; the modes change from floor to floor, the rooms 14 rows tall.
// (the door's cube is a cube piece, never the "entrance"; the last section may fly: towergen turns it back into a cube at the
// run-out)
// v7 (Evgeni on v6, 2026-11-30: "can we do bit more difficult, i feel the cps on the higher ones is not big"; v6's floor 5 was
// 0.64 presses/s): the press density climbs floor by floor (FACE_PACE, typebuild's pace = sectiongen paceMul), and the top floor
// plays busy modes (a closed cube, ship, wave) instead of the staircase and the ball
const FACE_PACE = process.argv.includes("--floors5") ? [1.3, 1.55, 1.8, 2.1, 2.4] : [1.55, 2.1];   // v15 two floors: the hard and insane paces
// v8 (Evgeni 2026-11-30 on v7: "im missing some more reverse play ... we have decent generators on stairpath, spider, ball, ship
// corridor, (wave is soso), swing is ok but hard, robot i dont think ive seen"): his well-rated types, upside-down play on every
// floor from 2 up (the stair path flips onto the undersides, cube-ud, ball, spider; "ship-ud" is supported, but on the top floor
// its seeds slid through with 3 presses in 11 s, so not used yet), the robot generator (my-mwzejbmf) on two floors, no wave / swing (a wave
// sliding into its exit died: rules.js "wave slide")
const FACE_FLOORS = (!FIVE ? [["opencube", "ball", "ship"], ["my-mwz1637w", "robot", "wave@insane"]]   /* v16 (Evgeni on v15: "there is a hard reverse there for me"): the wave at insane, so no reverse (sectiongen: reverse wave only at extreme) */ : [["opencube", "ball", "ship"], ["my-mwz1637w", "robot", "spider"], ["opencube", "cube-ud", "ship"], ["my-mwz1637w", "ball", "spider"], ["opencube", "spider", "ship"]])   // v8: the top floor spider, not robot (its generator gave 0-2 presses: the demon floor slid through at 0.32 presses/s); robot stays on floor 1; swing and spider after the closed cube died at its join in 6 of 6 tries
  // --layouts "opencube+ball+ship,my-mwz1637w+robot+wave": a floor's modes per slot (the door contract: only changed slots rebuild)
  .map((ms, k) => { const L = (argOf("--layouts") || "").split(",")[k]; return L ? L.split("+") : ms; })
  .map((ms, k) => ({ pace: FACE_PACE[k], seed: REROLL[k], modes: ms.map(mt => { const [m, tier] = mt.split("@"), r = /cube$|stair|my-mwz1637w/.test(m) ? { mode: "cube", type: m } : m === "ship-ud" ? { mode: "ship", ud: true } : { mode: m }; return tier ? Object.assign(r, { tier }) : r; }) }));   // "mode@tier": that section's own tier
// v15 (Evgeni 2026-11-30: a new song for the tower, Sheol stays with FamilyGuard; he picked Glorious Morning 2): Waterflame's
// Glorious Morning 2 (554504, CC BY-NC-SA), 150 BPM, 8 bars a floor: two floors on the strongest stretch, the big hit at 38.7 s
// (bar 24) and the full drop at 51.5 (bar 32) to 64.3; the build-up before plays in the run-in (five floors: from bar 8).
const FACE_SONG = { id: 554504, starts: (FIVE ? [8, 16, 24, 32, 40] : [24, 32]).map(i => +(0.3348 + i * 240 / 150).toFixed(4)), bpm: 150, t0: 0.3348 };
// --song 743197:150:0.0416:42,50 (2026-12-05, the random tower: no song twice): another song for the faces tower -- id, BPM, the
// first downbeat (knowledge/song_notes) and the bar each floor starts on (one per floor)
if (argOf("--song")) { const [id, bpm, t0, bars] = argOf("--song").split(":"); Object.assign(FACE_SONG, { id: +id, bpm: +bpm, t0: +t0,
  starts: bars.split(",").map(i => +(+t0 + +i * 240 / +bpm).toFixed(4)) }); }
// --slots 2,3,4 (with --floors5; Evgeni 2026-12-01: "tower - 3 floors - 3 - 3 - 4 sections" after a 5-floor build): a tower of
// some of the five slots -- their tiers, paces, song parts and layouts -- each floor's layout seed set so it comes out the SAME
// as in the five-floor tower (towergen's brief seed is (seed * 1009 + k * 97 + try * 13) mod 9973: solved for the new index k),
// so every floor comes from the cache (the door contract)
const SLOTS = FIVE && argOf("--slots") ? argOf("--slots").split(",").map(n => +n - 1) : null;
if (SLOTS) {
  const M = 9973, inv = (a => { for (let x = 1; x < M; x++) if ((a * x) % M === 1) return x; })(1009), base = +(argOf("--seed") || 5);
  const pick = arr => SLOTS.map(i => arr[i]), F = pick(FACE_FLOORS);
  F.forEach((f, k) => { if (f.seed == null) { const want = (((base * 1009 + SLOTS[k] * 97 - k * 97) % M) + M) % M; f.seed = (want * inv) % M; } });
  FACE_FLOORS.splice(0, FACE_FLOORS.length, ...F); FACE_TIERS.splice(0, FACE_TIERS.length, ...pick(FACE_TIERS.slice()));
  FACE_GEN_TIERS.splice(0, FACE_GEN_TIERS.length, ...pick(FACE_GEN_TIERS.slice())); FACE_SONG.starts = pick(FACE_SONG.starts);
}
// --bars N (Evgeni 2026-12-01 on v19: "i want it harder, too much dead space hmm, and longer section"): N bars a floor (8 before);
// the floors' song parts laid end to end so the last floor keeps its own start (Glorious Morning 2's full drop)
const BARS = +(argOf("--bars") || 8);
if (BARS !== 8 && FACE_SONG.starts.length) { const bar = 240 / FACE_SONG.bpm, n = FACE_SONG.starts.length, last = FACE_SONG.starts[n - 1];
  FACE_SONG.starts = FACE_SONG.starts.map((_, k) => +(last - (n - 1 - k) * BARS * bar).toFixed(4)); }
// --max-gap S: the longest no-click stretch inside a floor (towergen o.maxGap, 2.2 s before)
// --lives N (Evgeni 2026-12-07, the 3-minute 5-floor tower: "starting with 1 life"): the lives at the start (3 before), +1 a floor stays
const LIVES = String(+(argOf("--lives") || 3));
const MAXGAP = argOf("--max-gap") ? +argOf("--max-gap") : undefined;

function make(o = {}) {
  const faces = o.side === "faces";
  const z = T.gen({ floors: o.floors ?? (faces ? FACE_TIERS.length : o.side === "same" || o.side === "rooms" ? 4 : 5), cols: o.cols ?? (faces ? 40 : 22), seed: o.seed ?? (faces ? 2 : 5), tier: o.tier ?? "hard", climb: "mix",
    side: faces ? "rooms" : o.side, tiers: faces ? FACE_TIERS : undefined, theme: faces, floorGen: faces, song: faces ? FACE_SONG : undefined, long: faces ? { bars: BARS, cd: 8, out: +(argOf("--runout") || 6), zoom: 0.7 } : undefined, genCands: faces ? 5 : undefined,
    floorBuild: faces && o.v4 !== true ? FACE_FLOORS : undefined, redo: Object.keys(REDO).length ? REDO : undefined, keep: KEEP.size ? KEEP : undefined, floorStore: o.floorStore, failDump: process.env.TG_FAILDUMP, reuseSong: o.reuseSong, partsLevel: o.partsLevel, partsName: o.partsName, genTiers: faces && o.v5 !== true ? FACE_GEN_TIERS : undefined, doorSigns: faces, floorPace: 1.45, floorBudgetMin: +(argOf("--budget") || 10 * Math.max(1, BARS / 8)),   /* a floor's budget grows with its length (2026-12-07: a 24-bar floor's one try takes ~15 min, the 10 min budget of 8-bar floors threw floor 3 with its first try unfinished) */ maxGap: MAXGAP, maxDoorGap: MAXGAP ? Math.max(3.2, MAXGAP) : undefined,   /* a door's grace (Evgeni 2026-12-01: "between levels need that grace of few moments"): run-out + teleport + a 1.5 s respawn run-in */ maxEndGap: MAXGAP ? Math.min(1.6, MAXGAP * 0.75) : undefined, genRows: faces && o.v4 !== true ? 18 : undefined /* 17 until v22: a wave one row wider (flyRoom) is 18 rows tall */, jobs: o.jobs || Math.max(2, require("os").cpus().length - 1),   /* all cores but one (Evgeni 2026-12-01: "i want to parallelize if possible") */
    floorLog: o.floorLog || ((k, att, lines) => { const f = path.join(__dirname, "..", "local", "towerlab", `floor${k + 1}_try${att + 1}.log`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, lines.join("\n")); console.log(`  floor ${k + 1} try ${att + 1}: ${lines.filter(l => / seed /.test(l)).length} seed lines, log ${path.relative(process.cwd(), f)}`); }) });
  if (!z.ok) throw new Error("tower: " + z.why);
  // v8 (Evgeni on v7: "the end of level is just regular blocks ... something that happens on top of towers"): a longer roof run
  // after the top room for the trophy finale, its words and the signature; v10 (Evgeni on v9: "it keeps moving too much on the
  // top, for like another 10 seconds after i finish. it should just stop"): 90 columns (~8.7 s, was 110 ~10.6 s), the least
  // that holds the trophy's landing, its sign and the 5 s signature apart; v14 (Evgeni on v13: "the whole few seconds of end are meh
  // with texts overlapping on that trophy"): 110 again, so "YOU DEFEATED THE TOWER" fades out before the signature comes in
  // v18 (Evgeni 2026-12-01 on v17: "the ending is too long, just finish 3-4 seconds after last floor"): 42 columns (~4 s at
  // ~10.4 columns a second); the trophy, its words and the signature share those seconds side by side
  const L = T.level(z, { camera: z.room && z.room.long ? "none" : "static", after: faces ? 42 : undefined });
  if (!faces) {   // the lab's own question (the faces tower is a level, no lab markers)
  // question 2: a marker past the exit moved up by a channel-0 trigger 3 columns after the room
  L.objects.push({ id: 211, x: L.end - 60, y: (z.floors - 1) * z.pitch * 30 + 90, rot: 0, flipX: false, flipY: false, props: { "57": "9991", "135": "1" } });
  L.objects.push({ id: 901, x: L.x0 + (z.cols + 3) * 30, y: (z.floors - 1) * z.pitch * 30 + 60, rot: 0, flipX: false, flipY: false, props: { "51": "9991", "28": "0", "29": "60", "10": "0.5", "30": "1", "85": "2" } });
  }
  // same side, question 4: an x-walk trigger mid-room on floor 0 (group 9992's marker up 30): does it fire again when the
  // teleport brings the cube back past its x (marker up 60+) or once only (30, what the sim does)?
  if (o.side === "same") { L.objects.push({ id: 211, x: L.x0 + z.cols * 15, y: z.rows * 30 + 60, rot: 0, flipX: false, flipY: false, props: { "57": "9992", "135": "1" } });
    L.objects.push({ id: 901, x: L.x0 + z.cols * 15, y: 75, rot: 0, flipX: false, flipY: false, props: { "51": "9992", "28": "0", "29": "30", "10": "0.25", "30": "1", "85": "2" } }); }
  const events = L.events(HOLD);
  let w = GD.makeWorld(L.objects, L.header), r = GD.run(w, events);
  // v4: the deco pass (tools/towerdeco.js: block and structure designs per floor, effects on Sheol), then the route again
  if (faces && z.room.long && r.done && !r.dead && o.deco !== false) { const D = require("./towerdeco.js").deco(L, z, r);
    L.objects.push(...D.objects); L.header = D.header; for (const n of D.notes) console.log("  deco: " + n);
    w = GD.makeWorld(L.objects, L.header); r = GD.run(w, events);
    if (!r.done || r.dead) { const [X, Y] = GD.worldXY(r.path[r.path.length - 1]); console.log(`  !! the deco kills the route: ${r.why} at x ${Math.round(X)} y ${Math.round(Y)} (${((r.path.length - 1) / 240).toFixed(2)} s)`);
      const near = L.objects.filter(q => Math.abs(q.x - X) < 40 && Math.abs(q.y - Y) < 40 && (OB.objInfo(q.id) || {}).kind === "hazard"); console.log("     hazards there: " + near.map(q => q.id + "@" + Math.round(q.x) + "," + Math.round(q.y) + " " + JSON.stringify(q.props)).join(" | ")); } }
  if (faces && z.room.long && o.seal !== false) { const S = seal(L.objects, z, { xEnd: L.end - (L.after || 10) * 30 }); console.log(`  sealed: ${S.nCeil} ceiling blocks, ${S.nGate} gate portals stacked, ${S.nTp} teleports up to the ceiling`);
    // v8: band edges the route rides with no block on them get a real one (tools/bandroof.js: GD put HouseAdventure's ball roof
    // 80 units off the sim's band; hazards hung on a band roof are only right if a block holds that roof)
    // v11-v22: tools/bandroof.js solidify made every flying band edge solid and took ALL of them back out when one killed the
    // route (GDLM 111 v1: 2 of 7 killed, so floor 1's ship roof went too and a hold rode the room's roof past the whole ship;
    // Evgeni 2026-12-08: "Full skip ... fully block top bot with structures. In the tower"). Now tools/towerseal.js: each band
    // edge kept on its own, then every lazy slide (tools/slides.js) closed by a hung / standing block column, a roof spike where
    // there is no room for one; the new blocks dressed like their neighbours
    // 2026-12-09: passes until no slide is left or a pass closes none (GDLM 111: one pass left 6 slides and a way out at 33.8 s,
    // the --slides-only passes after it 4 then 2; each ~2 min)
    const TSL = require("./towerseal.js"); let prevLeft = Infinity;
    for (let pass = 0; pass < (faces ? 4 : 1); pass++) {
      const SS = TSL.seal({ header: L.header, objects: L.objects }, events, faces ? { tierAt: y => FACE_GEN_TIERS[Math.max(0, Math.min(FACE_GEN_TIERS.length - 1, Math.floor(y / (z.pitch * 30))))] } : { bands: true, rounds: 0, spikes: false });
      if (!(SS.objects && SS.left)) break;
      L.objects.length = 0; L.objects.push(...SS.objects); const nd = faces ? TSL.dress({ header: L.header, objects: L.objects }, SS.added) : 0;
      for (const l of SS.log) console.log("  seal: " + l); console.log(`  sealed flying stretches (pass ${pass + 1}): ${SS.added.length} blocks / spikes (+${nd} deco), ${SS.left.length} lazy slide(s) left`);
      if (!SS.left.length || SS.left.length >= prevLeft || !SS.added.length) break; prevLeft = SS.left.length; }
    w = GD.makeWorld(L.objects, L.header); r = GD.run(w, events);
    const where = r => { const [X, Y] = GD.worldXY(r.path[r.path.length - 1]); return `${r.why} at x ${Math.round(X)} y ${Math.round(Y)} (${((r.path.length - 1) / 240).toFixed(2)} s)`; };
    if (!r.done || r.dead) console.log("  !! sealing kills the route: " + where(r));
    const X = require("./escape.js").escapes(GD, L.objects, L.header, events, { unscaled: true });
    console.log(`  escape: ${X.length ? X.length + " WAY(S) OUT: " + X.slice(0, 3).map(e => `${e.pattern} from ${e.t} s -> x ${e.x} y ${e.y}${e.unscaled ? " (unscaled)" : ""}`).join("; ") : "none (any presses stay in the rooms)"}`); }
  // stations: each floor's landing (world x, y in level units; tick) and each turn
  const stations = []; let last = -1;
  r.path.forEach(s => { if (!s.grounded) return; const [X, Y] = GD.worldXY(s), k = Math.round((Y - 15) / (z.pitch * 30));
    if (k !== last && Math.abs(Y - 15 - k * z.pitch * 30) < 1) { stations.push({ n: stations.length + 1, label: "lands on floor " + k, at: s.tick, sim: { X: +X.toFixed(2), Y: +Y.toFixed(2), hd: s.hd || 0 } }); last = k; } });
  // v4: the transitions are safe (Evgeni 2026-11-30: "in transitions where no gameplay is done i shouldnt be able to die or
  // skip anything"): one extra press anywhere in a floor's run-in (door -> its piece) or run-out (piece -> teleport), every
  // 0.1 s, and the route must still clear
  let unsafe = null;
  if (faces && z.room.long && r.done && !r.dead) { unsafe = []; const W = z.cols, P = z.pitch, pc = z.room.long.cd * 30, end = (z.room.long.cd + z.room.long.span) * 30;
    const wp = r.path.map(s => { const [X, Y] = GD.worldXY(s), k = Math.max(0, Math.min(z.floors - 1, Math.floor((Y + 30) / (P * 30)))); return { X: X - L.x0 - k * W * 30, k, t: s.tick }; });
    const spans = []; for (let k = 0; k < z.floors; k++) { const up = wp.find(p => p.k === k + 1), f = wp.filter(p => p.k === k && (!up || p.t < up.t));
      const a = f.find(p => p.X >= (k ? 45 : 0)), b = f.find(p => p.X >= pc), c = f.find(p => p.X >= end), d = f[f.length - 1];
      if (a && b) spans.push([k, "run-in", a.t + 6, b.t - 6]); if (c && d && k < z.floors - 1) spans.push([k, "run-out", c.t + 6, d.t - 2]); }
    if (process.env.TL_DEBUG) console.log(JSON.stringify(spans));
    for (const [k, what, t0, t1] of spans) for (let t = t0; t <= t1; t += 24) {
      const ev = events.concat([{ tick: t, type: "press" }, { tick: t + HOLD, type: "release" }]).sort((p, q) => p.tick - q.tick);
      const rr = GD.run(GD.makeWorld(L.objects, L.header), ev); if (!rr.done || rr.dead) unsafe.push({ floor: k, what, tick: t, why: rr.why }); }
    console.log(`  transitions: ${spans.length} run-ins / run-outs, an extra press every 0.1 s: ${unsafe.length ? unsafe.length + " DIE (" + unsafe.slice(0, 4).map(u => "floor " + (u.floor + 1) + " " + u.what).join(", ") + ")" : "never dies"}`); }
  const fired = GD.firedAll(r.end.fired) || {};
  return { z, L, events, r, stations, unsafe, marker: Object.keys(fired).length };
}

// SEALED ROOMS (Evgeni on v5, 2026-11-30: "in the end of the floor1 i just flew out with the ball", "in these towers need to block
// flying off really hard"): whatever the generator or the deco left open is closed on the written level --
//  - each floor's ceiling row filled from its room's first block to its last (floor 1's was open over its first 10 columns);
//  - every stretched mode / gravity gate (key 129) gets a stack of normal-size copies over its height, hidden as machinery,
//    in case GD does not grow a portal's box with its scale (unchecked; the ball that flew out had missed one);
//  - each teleport column reaches up to the ceiling (a ball rolling on the ceiling passed over it).
// tools/escape.js --unscaled checks the result: any pattern of presses from any moment stays inside.
function seal(objects, z, o = {}) {
  const P = z.pitch, inner = (P - 1 - 2) * 30, MACH = "9940", out = []; let nCeil = 0, nGate = 0, nTp = 0;
  for (let k = 0; k < z.floors; k++) { const top = k * P * 30, cy = top + inner + 15;
    const room = objects.filter(o => o.id === 1 && o.y >= top - 15 && o.y <= cy), have = new Set(room.filter(o => o.y === cy).map(o => Math.round(o.x)));
    if (!room.length) continue; const x0 = Math.min(...room.map(o => o.x)), x1 = Math.min(Math.max(...room.map(o => o.x)), k === z.floors - 1 && o.xEnd ? o.xEnd : Infinity), ch = (room.find(o => o.y === cy) || room[0]).props["21"];
    // v8: only over the rooms (the top floor's run onto the summit stays open to the sky), and the new ceiling blocks dressed:
    // a cover in the floor's block colour with a light seam under it (tools/bareblocks.js: no GD grid blocks in a designed level)
    let run = null; const flush = () => { if (!run) return; const w = run[1] - run[0] + 30, mx = (run[0] + run[1]) / 2;
      out.push(K.obj(211, mx, cy, { ch: ch ? +ch : 1, z: "T1", zo: 6, sx: w / 30, sy: 1 }), K.obj(211, mx, cy - 14, { ch: 620 + k, z: "T1", zo: 7, sx: w / 30, sy: 0.08 })); run = null; };
    for (let x = x0; x <= x1 + 0.1; x += 30) if (!have.has(Math.round(x))) { out.push({ id: 1, x, y: cy, rot: 0, flipX: false, flipY: false, props: ch ? { "21": ch } : {} }); nCeil++;
      if (run && x - run[1] < 31) run[1] = x; else { flush(); run = [x, x]; } } else flush();
    flush();
    // teleport columns of this floor up to the ceiling
    const cols = new Map(); for (const o of objects) if (o.id === 2902 && o.y > top && o.y < top + inner && +((o.props || {})["51"] || 0) >= 9950) { const key = Math.round(o.x); if (!cols.has(key) || cols.get(key).y < o.y) cols.set(key, o); }
    for (const t of cols.values()) { const ys = []; for (let y = t.y + 90; y <= top + inner - 45; y += 90) ys.push(y); if ((ys[ys.length - 1] ?? t.y) < top + inner - 45) ys.push(top + inner - 45);
      for (const y of ys) { out.push(Object.assign({}, t, { y, props: Object.assign({}, t.props) })); nTp++; } } }
  for (const o of objects) if ([10, 11, 12, 13, 47, 111, 660, 1331, 1933].includes(o.id) && +((o.props || {})["129"] || 1) > 1.5 && (String((o.props || {})["57"] || "") === MACH || (o.props || {})["135"] === "1") && !(o.props || {})["57"]?.includes(".")) {   // v6: the gates are hidden machinery themselves (MACH_G); v8: only those -- a stretched portal inside a generated floor (the stair path's gravity flips) is gameplay its route was checked with, and stacking it killed the route
    const h = 90 * +o.props["129"];
    for (let y = o.y - h / 2 + 45; y <= o.y + h / 2 - 45 + 0.1; y += 60) { out.push({ id: o.id, x: o.x, y, rot: 0, flipX: false, flipY: false, props: { "57": MACH } }); nGate++; } }
  objects.push(...out);
  return { nCeil, nGate, nTp };
}

// v8 (Evgeni 2026-11-30: "and checkpoints in the middle"): a checkpoint half way through each floor too (lives.js --mid: the calm
// spot nearest the floor's middle with 0.5 s+ before the next press), giving no life -- the door's checkpoint gives the +1
const mids = doors => { const span = doors.length > 1 ? doors[1] - doors[0] : 3660; return [Math.max(300, doors[0] - span)].concat(doors, [doors[doors.length - 1] + span]); };
function addLives(OUT, events, objects, hudOff) {   // hudOff: the x where the HUD fades (the summit); --hud-y 268 + zoomcentre's offset (the view sits 69 lower since v9, so the HUD comes down with it) + --hud-zoom 0.7 + --hud-stack: the top-left corner at the tower's zoom 0.7 (v8 in GD sat 88 inward and its face covered the word)
  const PL = OUT.replace(/\.gdlvl$/, ".planned.json"); fs.writeFileSync(PL, JSON.stringify({ events: events, from: "tools/towerlab.js" }));
  const doors = objects.filter(q => q.id === 2064 && +((q.props || {})["57"] || "").split(".")[0] >= T.TP_G).map(q => Math.round(q.x + 45)).sort((a, b) => a - b);
  const cp = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "lives.js"), "add", OUT, "--lives", LIVES, "--gain", "1", "--respawn-pause", "2", "--hud-relock", "--hud-ui", "--groups", "9000", "--at", doors.join(","), ...(MID ? ["--mid", mids(doors).join(",")] : []), "--gain-at", doors.join(","), "--hud-floors", doors.join(","), "--hud-y", String(Math.round(268 + require("./zoomcentre.js").comp(0.7))), "--hud-zoom", "0.7", "--hud-cam-off", String(require("./zoomcentre.js").comp(0.7)), "--hud-stack", "--hud-scale", "0.7", ...(hudOff != null ? ["--hud-off", String(hudOff)] : []), "--hud-faces", FACE_TIERS.join(","), "--route", PL, "--out", OUT],
    { encoding: "utf8", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) });
  console.log((cp.stdout || "").trim().split("\n").map(l => "  lives: " + l).join("\n")); if (cp.status) { console.log(cp.stderr); process.exit(1); }
  const pj = OUT.replace(/\.gdlvl$/, ".probe.json"), probe = JSON.parse(fs.readFileSync(pj, "utf8")), ev = JSON.parse(fs.readFileSync(PL, "utf8")).events;
  const sh = ev[0].tick - events[0].tick; probe.events = ev; probe.stations.forEach(st => { st.at += sh; }); probe.watch.shots = probe.watch.shots.map(t => t + sh); probe.lives = { lives: +LIVES, gain: 1, doors };
  fs.writeFileSync(pj, JSON.stringify(probe, null, 1)); console.log("  lives: route and probe file moved by the start lane (" + sh + " ticks)");
}

function main(argv = process.argv.slice(2)) {
  const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : d; };
  const side = arg("side", "back"), FILE = NAMES[side][1], NAME = arg("name", NAMES[side][0]), OUT = argv.includes("--out") ? path.resolve(arg("out")) : path.join(__dirname, "..", "levels", ...(side === "faces" ? [] : ["lab"]), FILE);   // --out: a trial build beside the real one
  // --lives-only: the lives step again on the written level (its .planned.json = the route without lives)
  if (argv.includes("--lives-only")) { const R = require("./io.js").readGdlvl(OUT), ev = JSON.parse(fs.readFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
    if (R.level.objects.some(q => q.id === 3641)) { console.log("already has lives: rebuild without --lives-only"); process.exit(1); } addLives(OUT, ev, R.level.objects); return; }
  // --seal-only: the sealing step on the written level (it has lives already: its route from .planned.json)
  if (argv.includes("--seal-only")) { const io = require("./io.js"), R = io.readGdlvl(OUT), z = { pitch: 20, floors: 5 };
    const S = seal(R.level.objects, z); writeGdlvl(OUT, R.rec, R.level); console.log(`sealed ${path.relative(process.cwd(), OUT)}: ${S.nCeil} ceiling blocks, ${S.nGate} gate portals stacked, ${S.nTp} teleports up to the ceiling`); return; }
  // --slides-only: the flying-stretch sealing (tools/towerseal.js) on the written level, its route from .planned.json (no relayout)
  if (argv.includes("--slides-only")) { const io = require("./io.js"), R = io.readGdlvl(OUT), ev = JSON.parse(fs.readFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events, TSL = require("./towerseal.js");
    const SS = TSL.seal(R.level, ev, { tierAt: y => FACE_GEN_TIERS[Math.max(0, Math.min(FACE_GEN_TIERS.length - 1, Math.floor(y / 600)))] }); for (const l of SS.log) console.log("  " + l);
    if (!SS.left) { console.log("route broken: nothing written"); process.exit(1); }
    R.level.objects = SS.objects; const nd = TSL.dress(R.level, SS.added); writeGdlvl(OUT, R.rec, R.level);
    console.log(`sealed ${path.relative(process.cwd(), OUT)}: ${SS.added.length} blocks / spikes (+${nd} deco), ${SS.left.length} lazy slide(s) left`); return; }
  const M = make({ seed: +arg("seed", 5), floors: argv.includes("--floors") ? +arg("floors") : undefined, side, reuseSong: argv.includes("--reuse-song"), partsLevel: path.basename(OUT, ".gdlvl"), partsName: NAME, floorStore: side === "faces" ? OUT.replace(/\.gdlvl$/, ".floors.json") : undefined });   // parts: each floor playable as it lands (tools/parts.js)
  console.log(M.z.map.join("\n"));
  console.log(M.r.done && !M.r.dead ? `the route clears in the sim (${((M.r.path.length - 1) / 240).toFixed(1)} s, ${M.L.ticks.length} presses held ${HOLD} ticks)` : "the route DIES: " + M.r.why);
  for (const f of (M.z.info || [])) if (f.type) console.log(`  floor ${f.k}: ${f.type}, ${f.pps} presses/s, longest gap ${f.maxGap} s (door ${f.doorGap} s), of ${f.cands} candidates`);
  for (const s of M.stations) console.log(`  station ${s.n}: ${s.label} at tick ${s.at}, world ${s.sim.X}, ${s.sim.Y}${s.sim.hd ? " (reversed)" : ""}`);
  if (argv.includes("--check")) return;
  if (!M.r.done || M.r.dead) process.exit(1);
  const rec = GD.newRecord(NAME, (side === "faces" ? ("Tower of Skill: climb the tower floor by floor, each in its difficulty colours, on " + ((require("../knowledge/free_songs.json").songs || require("../knowledge/free_songs.json")).find?.(q => +q.id === FACE_SONG.id) || { credit: "its song" }).credit + ".") : side === "rooms" ? "Tower lab: sealed rooms, a teleport up to the next room, the camera a room at a time, a 3-2-1 pause before each room." : side === "same" ? "Tower lab: same side, a teleport up each floor." : "Tower climb lab: back and forth, one floor up a turn.") + " Made by evgiz0r");
  if (M.z.song) { GD.setField(rec, "k45", "i", String(M.z.song.id)); GD.setField(rec, "k104", "s", String(M.z.song.id)); }
  // v11: loose last clicks closed (Evgeni 2026-11-30: "the last click in the tower in almost every section is free"):
  // v14 (the coordinator, from tools/portalflat.js and tools/dropread.js): 2 flat blocks before a portal entered on the ground,
  // and drops that read like jumps get their landing extended back; each kept only while the route still clears
  if (side === "faces") for (const [tool, name] of [["./portalflat.js", "portal flat"], ["./dropread.js", "confusing drops"]]) {
    const r = require(tool).fixSpec(null, { header: M.L.header, objects: M.L.objects }, M.events);
    if (r.n) M.L.objects = r.objects; console.log(`  ${name}: ${r.n} fixed` + r.log.map(l => "\n    " + l).join("")); }
  // tools/lastfix.js on the finished objects and the route (the generators thread, PR on main 518200d)
  if (side === "faces") { const LF = require("./lastfix.js").fix({ header: M.L.header, objects: M.L.objects }, M.events);
    if (LF.added.length) M.L.objects = LF.objects;
    console.log(`  last clicks: ${LF.added.length} spike(s) close loose ends, ${LF.left ? LF.left.length : "?"} left` + LF.log.map(l => "\n    " + l).join("")); }
  // tools/deadend.js (the generators thread; Evgeni: "thats why its better to block falls of the map completely"): side ways a
  // held / let-go player rides off the route and only dies on later get a mounted spike where they leave, kept if the route clears
  if (side === "faces") { const DE = require("./deadend.js").fix({ header: M.L.header, objects: M.L.objects }, M.events);
    if (DE.added.length) M.L.objects = DE.objects;
    console.log(`  dead ends: ${DE.added.length} spike(s) block side ways` + DE.log.map(l => "\n    " + l).join("")); }
  // v14 (Evgeni on v13: "spike without deco ( there are some more )"): the spikes lastfix / deadend added after the deco pass
  // wear their nearest dressed neighbour's design (tools/barehaz.js; rules.js "bare hazards")
  if (side === "faces") { const n = require("./barehaz.js").dress(M.L.objects, M.L.header); console.log(`  bare hazards dressed: ${n}`); }
  // v23: hazards that read plain in GD (under 3 parts, nothing over the body) wear a full design (barehaz redress; spikedesign check)
  if (side === "faces") { const n = require("./barehaz.js").redress(M.L.objects); console.log(`  plain hazards redressed: ${n}`); }
  // v23 (Evgeni 2026-12-01 on v22's floor 1 ship, a screenshot: "some naked spikes"): the spikes wore their design, but GD drew their
  // rims in the Obj channel (1004), white by default -- they read as plain spikes. The tower never went through make.js's write, which
  // sets it: the same fix here (tools/basecolour.js, rules.js "base colour")
  if (side === "faces") { const L2 = { header: M.L.header, objects: M.L.objects }, bc = require("./basecolour.js").fix(L2, { obj: "auto" }); M.L.header = L2.header; console.log(`  base colour: Obj ${bc.obj ? "-> rgb " + bc.obj.join(",") : "unchanged"}, ${bc.detail} detail(s)`); }
  // v16 (Evgeni on v15: "this block helps not to die, but its just like a plaster with no deco"): blocks the fixers added
  // (portal flat, drops) wear their nearest neighbour's colours and design (tools/dressblock.js dressPlain; bareblocks PLAIN)
  if (side === "faces") { const D = require("./dressblock.js").dressPlain({ header: M.L.header, objects: M.L.objects }); console.log(`  plain blocks dressed: ${D.plain} (${D.added} deco)`); }
  writeGdlvl(OUT, rec, { header: M.L.header, objects: M.L.objects });
  const shots = M.stations.map(s => s.at + 60);
  // rooms with a pause: a shot a second into each holding lane (the next room should show "2"), and the countdown groups watched
  const top = M.z.floors * M.z.pitch * 30, cd = [];
  if (M.z.room && M.z.room.pause) { let py = null; M.r.path.forEach((st, i) => { const y = GD.worldXY(st)[1]; if (py != null && py < top && y > top) shots.push(i + 240); py = y; });
    for (let k = 0; k < M.z.floors - 1; k++) for (let i = 0; i < 3; i++) cd.push(T.CD_G + k * 3 + i); }
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/towerlab.js", stations: M.stations, events: M.events,
    watch: { groups: [...Array(M.z.floors).keys()].map(k => T.CAM_G + k).concat([9991, 9992], cd), every: 4, shots, half: true } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
  // v5 LIVES (Evgeni 2026-11-30: "we wanted the lives implemented ( lets start with 3 , gain 1 as you go level 1 up, each level
  // restarts )", "1 checkpoint ... 1 per each floor in the tower", "on places we dont instantly need to hit"): tools/lives.js on
  // the written level -- 3 lives, +1 at each floor reached, one checkpoint at each floor's door (the calm bar of its 3-2-1, no
  // press needed), the lives' own marker in the floor's colours; no slow-motion respawn (the door's 3-2-1 is the countdown);
  // the song seeks to the floor's moment on a respawn. The route and the probe file follow the lives' start lane.
  if (side === "faces" && !argv.includes("--no-lives")) addLives(OUT, M.events, M.L.objects, M.L.end - (M.L.after || 10) * 30);
  else if (side === "faces") fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: M.events, from: "tools/towerlab.js" }));   // --no-lives (the random tower's rooms, tools/towervariants.js): the route the steps below read
  // v6: the first moments under a black cover that fades out once GD's parked first-attempt camera has caught up (Evgeni on
  // v5.1: 'there is still a "jump" in the tower in the first attempt. maybe we hide the first few moments and fade in')
  if (side === "faces") { const io = require("./io.js"), R = io.readGdlvl(OUT), PLf = OUT.replace(/\.gdlvl$/, ".planned.json"), ev = JSON.parse(fs.readFileSync(PLf, "utf8")).events;
    const p = GD.run(GD.makeWorld(R.level.objects, R.level.header), ev).path;
    R.level.objects.push(...require("./startfade.js").cover(R.level.objects, p, { group: 9590 }));
    // v6.1: D tiles at every wave entry AND exit (Evgeni on v6: "i cant slide with my wave into the swing, need d blocks in the entrance")
    const wa = require("./wavearm.js").arm(R.level); R.level.objects.push(...wa.added);
    // v8: each door shines up as the player goes in (Evgeni on v7: "when we go inside a door, there should be ideally some animation
    // by that door, getting shinier"): tools/doorfx.js on the route
    // (doorfx: placed below with the door camera, after the route repair)
    // v11: the view framed from a door's first tick (Evgeni on v10: "the gameplay on the upper and upper towers in the beggining is
    // too hght on the screen"): GD's camera climbed ~2 s after each 600-unit teleport; tools/doorcam.js cancels the climb with
    // a camera offset pulse (zoomcentre below adds the zoom's centring to it). Respawns get theirs from lib/lives.js camSnap.
    // (placed below, after the route repair: a route that dies before the last door gave that door no pulse)
    // colour channels past GD's range (1-999 + the named 1000-1014) draw white in GD (Hellgate thread, PR 255): the door signs'
    // 1180+ were white plates in v6.1. tools/chanfix.js moves them under 1000, as make.js does on every write
    const cf = require("./chanfix.js").remap(R.level);
    io.writeGdlvl(OUT, R.rec, R.level);
    // v8: the lives step shifts the route by its start lane, which can move a tight flying press off (x is a 32-bit float)
    { const rf = require("./routefix.js").fix(OUT); if (rf.repairs) console.log(`  route repaired after the lives shift (${rf.repairs}; it died: ${rf.why})`); else if (!rf.ok) console.log("  !! the route dies on the written level and could not be repaired"); }
    // v9: every zoom centred on the play (the camera thread, PR 285: GD zooms with the view's bottom fixed, so 0.7 put each band
    // ~2 blocks under the middle -- Evgeni's 3 deaths of 3 on floor 1); towerlab writes without make.js, so it runs here, last
    { const R2 = io.readGdlvl(OUT), ev2 = JSON.parse(fs.readFileSync(PLf, "utf8")).events;
      const dfx = require("./doorfx.js").add(R2.level, ev2); R2.level.objects.push(...dfx.added);
      // v12: GD's camera follows a door teleport most of the way by itself (lib/camera.js TP_FOLLOW, from the death run); the
      // pulse is only the rest of the lag (the full sim lag sent the view ABOVE the floor)
      const dcam = require("./doorcam.js").add(R2.level, ev2, { rowY: 3300 }); R2.level.objects.push(...dcam.added);
      console.log(`  door camera: ${dcam.doors.length} pulse(s) ` + dcam.doors.map(d => `${d.t} s +${d.L}`).join(", "));
      const n = require("./zoomcentre.js").fix(R2.level); if (n) { console.log(`  zoom centring: ${n} camera offset(s)`); }
      // v13 (Evgeni on v12: "the player is too high after the first level"): ground modes keep GD's own dead-zone framing
      const gm = require("./zoomcentre.js").groundModes(R2.level, ev2, GD, { highBand: 450 })   /* v16: floors 2+ bands uncentred too (Evgeni on v15: "the gameplay on 2nd floor is too high again") */; console.log(`  ground modes uncentred: ${gm.stretches.length} stretch(es), ${gm.changed} offset(s)`);
      io.writeGdlvl(OUT, R2.rec, R2.level); }
    // v10: portals a nearby route jumps past (tools/portalpass.js, the generators thread 2026-11-30: v9 had 5; Evgeni on floor 4's
    // stair path: "im missing a portal") stretched over their corridor, or guarded in ball / spider, with the route still clearing
    { const PP = require("./portalpass.js"), R3 = io.readGdlvl(OUT), pf = OUT.replace(/\.gdlvl$/, ".planned.json");
      const evs = fs.existsSync(pf) ? (JSON.parse(fs.readFileSync(pf, "utf8")).events || null) : null;
      if (evs) { const fx = PP.fixGate(R3.level.objects, R3.level.header, evs); const GDp = require("../lib/physics.js"), rr = fx.added && (fx.added.length || fx.added > 0) ? GDp.run(GDp.makeWorld(fx.objects, R3.level.header), evs) : null;
        // v22: a stretched gravity portal caught the upside-down robot after it (the route died at 29 s): keep a fix only when the
        // whole route still clears with it
        if (rr && (rr.dead || !rr.done)) console.log("  portal pass: fix dropped (the route dies with it at x " + Math.round(rr.path[rr.path.length - 1].x) + ")");
        else if (rr) { R3.level.objects = fx.objects; io.writeGdlvl(OUT, R3.rec, R3.level); console.log(`  portal pass: ${fx.added} fix(es) for ${fx.rows.length} portal(s) a nearby route passed`); } } }
    // v22 (Evgeni 2026-12-01: "in ship corridors, we dont have spikes on the edge of a cliff (if you slide the slope you done
    // instantly die)"): ship spikes at a cliff edge / slope end taken out with their design (tools/shipedge.js)
    { const r = require("./shipedge.js").fix(OUT); console.log(`  ship edges: ${r.removed} spike(s) taken out (+ ${r.deco} design piece(s)), route ${r.clears ? "clears" : "DIES"}`); }
    console.log(`start fade: the first 0.9 s under a black cover; wave arm: ${wa.added.length} D tiles; ${Object.keys(cf.map || {}).length} colour channel(s) moved under 1000`); }
  // v6: saws too tight for a flying player at each floor's gameplay tier, a UFO a hop more (tools/shiproom.js; Evgeni on v5.1:
  // "that saw in the ufo its too hard" -- 38 units of room, the ship's rule at the floor's tier had passed it)
  if (side === "faces") { const SR = require("./shiproom.js"), q = SR.check(OUT, s => FACE_GEN_TIERS[Math.max(0, Math.min(4, Math.floor(s.cy / (M.z.pitch * 30))))]);
    console.log(q ? `saw room (${q.from}): ${q.list.length} saws passed in flight, ${q.bad.length} too tight` + q.bad.map(b => `\n  !! block ${b.x} (${b.t} s, ${b.mode}): ${b.room} < ${b.rule}`).join("") : "saw room: no route"); }
  // GD's 40k object cap (GDLM 111 came out at 87.9k): towerdeco keeps its deco in a budget; last, tools/thin.js takes out the deco
  // never in view along the route and the block insides nothing can reach, then tools/levelbudget.js says if it fits
  if (side === "faces") { const io = require("./io.js"), TH = require("./thin.js"), R = io.readGdlvl(OUT), ev = TH.eventsOf(OUT);
    const t = TH.thin(R, ev); io.writeGdlvl(OUT, R.rec, R.level); console.log(t.note);
    const LB = require("./levelbudget.js"), n = R.level.objects.length;
    console.log(n > LB.MARGIN_OBJ ? `!! objects: ${n}, over the ${LB.MARGIN_OBJ} mark (GD caps a level at ${LB.HIGH_OBJ}): lower towerdeco's budget` : `objects: ${n} (under ${LB.MARGIN_OBJ})`); }

}
module.exports = { make, main };
if (require.main === module) main();
