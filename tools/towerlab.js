// node tools/towerlab.js [--check] [--seed 5] [--floors 5] [--side same]   (also: node tools/towergen.js lab)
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
const HOLD = 18;
// --side same: GDLM 85 same-side tower lab (2902 teleports back to the left wall one floor up; does GD put the cube on the
// exit 2064's spot, keep its speed, and fire nothing twice?)
const NAMES = { back: ["GDLM 84 tower lab", "gdlm_84_tower_lab.gdlvl"], same: ["GDLM 85 same side tower lab", "gdlm_85_same_side_tower_lab.gdlvl"], rooms: ["GDLM 86 tower rooms lab", "gdlm_86_tower_rooms_lab.gdlvl"],
  faces: ["TowerOfSkill-GDWB", "gdlm_89_tower_of_faces.gdlvl"] };
// --side faces: GDLM 89, the designed tower (Evgeni 2026-11-29): the rooms tower, 5 floors normal -> hard -> harder -> insane
// -> demon, each floor in its difficulty face's colours (towergen themeOf), the view zoomed out a bit, the colours fading to
// the next floor's over each 3-2-1
const FACE_TIERS = ["normal", "hard", "harder", "insane", "extreme"];
// v2 (Evgeni 2026-11-29: "using our generators"; the song "Sheol is cool"; "make sure the song times correctly with all the
// porting waiting"): each floor a tools/sectiongen.js cube piece at its tier (towergen floorGen), on Sheol's beats, the song
// seeking to each floor's part over its 3-2-1 (towergen o.song). The parts: where its stems build (tools/songsteps.py):
// lead alone 48, drums 52, drums + melody 56, busier 60, the bass drop 68.
// v4 (Evgeni 2026-11-30: floors longer than a screen, the camera following, harder each floor, the song unbroken on a clean
// run): towergen o.long -- every floor 8 bars of Sheol, its piece starting on a bar line: 56.70 (drums + melody), 67.99 (the
// bass drop), 79.29, 90.58, 101.88 (the loudest stretch, demon), out at 113.17 as the drums drop away.
const FACE_SONG = { id: 592012, starts: [40, 48, 56, 64, 72].map(i => +(0.2269 + i * 240 / 170).toFixed(4)), bpm: 170, t0: 0.2269 };

function make(o = {}) {
  const faces = o.side === "faces";
  const z = T.gen({ floors: o.floors ?? (faces ? 5 : o.side === "same" || o.side === "rooms" ? 4 : 5), cols: o.cols ?? (faces ? 40 : 22), seed: o.seed ?? (faces ? 2 : 5), tier: o.tier ?? "hard", climb: "mix",
    side: faces ? "rooms" : o.side, tiers: faces ? FACE_TIERS : undefined, theme: faces, floorGen: faces, song: faces ? FACE_SONG : undefined, long: faces ? { bars: 8, cd: 16, zoom: 0.8 } : undefined, genCands: faces ? 5 : undefined });
  if (!z.ok) throw new Error("tower: " + z.why);
  const L = T.level(z, { camera: z.room && z.room.long ? "none" : "static" });
  if (!faces) {   // the lab's own question (the faces tower is a level, no lab markers)
  // question 2: a marker past the exit moved up by a channel-0 trigger 3 columns after the room
  L.objects.push({ id: 211, x: L.end - 60, y: (z.floors - 1) * z.pitch * 30 + 90, rot: 0, flipX: false, flipY: false, props: { "57": "9991", "135": "1" } });
  L.objects.push({ id: 901, x: L.x0 + (z.cols + 3) * 30, y: (z.floors - 1) * z.pitch * 30 + 60, rot: 0, flipX: false, flipY: false, props: { "51": "9991", "28": "0", "29": "60", "10": "0.5", "30": "1", "85": "2" } });
  }
  // same side, question 4: an x-walk trigger mid-room on floor 0 (group 9992's marker up 30): does it fire again when the
  // teleport brings the cube back past its x (marker up 60+) or once only (30, what the sim does)?
  if (o.side === "same") { L.objects.push({ id: 211, x: L.x0 + z.cols * 15, y: z.rows * 30 + 60, rot: 0, flipX: false, flipY: false, props: { "57": "9992", "135": "1" } });
    L.objects.push({ id: 901, x: L.x0 + z.cols * 15, y: 75, rot: 0, flipX: false, flipY: false, props: { "51": "9992", "28": "0", "29": "30", "10": "0.25", "30": "1", "85": "2" } }); }
  const events = L.ticks.flatMap(t => [{ tick: t, type: "press" }, { tick: t + HOLD, type: "release" }]);
  let w = GD.makeWorld(L.objects, L.header), r = GD.run(w, events);
  // v4: the deco pass (tools/towerdeco.js: block and structure designs per floor, effects on Sheol), then the route again
  if (faces && z.room.long && r.done && !r.dead && o.deco !== false) { const D = require("./towerdeco.js").deco(L, z, r);
    L.objects.push(...D.objects); L.header = D.header; for (const n of D.notes) console.log("  deco: " + n);
    w = GD.makeWorld(L.objects, L.header); r = GD.run(w, events); }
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
  const fired = r.end.fired || {};
  return { z, L, events, r, stations, unsafe, marker: Object.keys(fired).length };
}

function main(argv = process.argv.slice(2)) {
  const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : d; };
  const side = arg("side", "back"), [NAME, FILE] = NAMES[side], OUT = path.join(__dirname, "..", "levels", ...(side === "faces" ? [] : ["lab"]), FILE);
  const M = make({ seed: +arg("seed", 5), floors: argv.includes("--floors") ? +arg("floors") : undefined, side });
  console.log(M.z.map.join("\n"));
  console.log(M.r.done && !M.r.dead ? `the route clears in the sim (${((M.r.path.length - 1) / 240).toFixed(1)} s, ${M.L.ticks.length} presses held ${HOLD} ticks)` : "the route DIES: " + M.r.why);
  for (const f of (M.z.info || [])) if (f.type) console.log(`  floor ${f.k}: ${f.type}, ${f.pps} presses/s (target ${f.target}), windows ${(f.windows || []).join(" ")} ms (want ${f.wantMs}), skips ${f.skips}, of ${f.cands} candidates`);
  for (const s of M.stations) console.log(`  station ${s.n}: ${s.label} at tick ${s.at}, world ${s.sim.X}, ${s.sim.Y}${s.sim.hd ? " (reversed)" : ""}`);
  if (argv.includes("--check")) return;
  if (!M.r.done || M.r.dead) process.exit(1);
  const rec = GD.newRecord(NAME, (side === "faces" ? "Tower of Skill: climb five floors from normal to demon, each in its difficulty colours, on one unbroken Sheol by Xtrullor (CC BY-SA)." : side === "rooms" ? "Tower lab: sealed rooms, a teleport up to the next room, the camera a room at a time, a 3-2-1 pause before each room." : side === "same" ? "Tower lab: same side, a teleport up each floor." : "Tower climb lab: back and forth, one floor up a turn.") + " Made by evgiz0r, with Claude");
  if (M.z.song) { GD.setField(rec, "k45", "i", String(M.z.song.id)); GD.setField(rec, "k104", "s", String(M.z.song.id)); }
  writeGdlvl(OUT, rec, { header: M.L.header, objects: M.L.objects });
  const shots = M.stations.map(s => s.at + 60);
  // rooms with a pause: a shot a second into each holding lane (the next room should show "2"), and the countdown groups watched
  const top = M.z.floors * M.z.pitch * 30, cd = [];
  if (M.z.room && M.z.room.pause) { let py = null; M.r.path.forEach((st, i) => { const y = GD.worldXY(st)[1]; if (py != null && py < top && y > top) shots.push(i + 240); py = y; });
    for (let k = 0; k < M.z.floors - 1; k++) for (let i = 0; i < 3; i++) cd.push(T.CD_G + k * 3 + i); }
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/towerlab.js", stations: M.stations, events: M.events,
    watch: { groups: [...Array(M.z.floors).keys()].map(k => T.CAM_G + k).concat([9991, 9992], cd), every: 4, shots, half: true } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
}
module.exports = { make, main };
if (require.main === module) main();
