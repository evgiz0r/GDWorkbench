// node tools/story3d.js [--make]   -> specs/90_story3d.json (+ --make: tools/make.js -> levels/gdlm_90_cat_and_tv.gdlvl)
//
// GDLM 90, the 3D story level (Evgeni 2026-11-29, his design; DEPTH3D.md "The story level"):
//   1  two tables: on the first a cat pushes a cup off and chases us; cups, teacups and spoons in glasses are the hazards
//      (theme "kitchen", tools/depththeme.js); the cat pounces at the hand-over, the second table shakes and cups by the path
//      are knocked onto it;
//   2  (next) into a big TV: the ship plays on its screen -- clouds, the channel switches to a desert with planes coming at us,
//      the view moves on with the TV, a last hit we can't dodge, out as the ball;
//   3  (next) the ball on the room floor among shoes, socks and the cat, off the walls and the sofa, into the computer, the
//      signature and "the end".
// Every object belongs to the theme (no plain blocks or spikes); the machinery stays hidden. Checked by the self-iteration
// loop: node tools/storyloop.js specs/90_story3d.json (the rules + frames at each story beat).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30, col = t => Math.round(t * V);
const o = [], put = (type, t, r, e) => o.push(e ? [type, col(t), r, e] : [type, col(t), r]);
const block = (t0, t1, r = 0) => { for (let c = col(t0); c <= col(t1); c++) o.push(["block", c, r]); };

// PART 1, table 1 (1.7-8.2 s): the cat scene; mug, sponge, glass + spoon, a loaf, a mug
put("spike", 2.8, 0); put("yellow pad", 4.2, 0); put("spike", 5.5, 0); block(6.3, 7.0); put("spike", 7.7, 0);
// table 2 (8.2-20.2 s): the two that fall off the shelf at the shake (10.4, 11.3), then the turns at 12.2-13.0 and 15.0-15.8
put("spike", 10.4, 0); put("spike", 11.3, 0); put("yellow orb", 14.2, 1); put("spike", 17.2, 0); block(18.0, 18.7); put("spike", 19.5, 0);

// table 2's end: a sponge launches the cube into the TV standing there (20.0 s); ship portals (hidden) catch it in the air
put("yellow pad", 19.98, 0);
for (const r of [1, 4, 7]) put("ship portal", 20.45, r);

// PART 2, in the TV (20.65-45.4 s): the ship on the screen. Clouds (21.6-32.4): cloud columns from the floor and the roof with
// a 4-row gap, the gap wandering; each column 2 squares wide (tools/tvscene.js draws the clouds, the blocks hide)
// the first gate 2.6 s after the ship portal (Evgeni 2026-11-30 died twice 0.2 s into the ship on a gate at 21.8 s: "cant die in like 0.5 seconds of transition")
const GATES = [[23.15, 3], [24.5, 6], [25.85, 4], [27.2, 7], [28.55, 4], [29.9, 6], [31.25, 3]];
for (const [t, c] of GATES) for (let dc = 0; dc < 2; dc++) { const cc = col(t) + dc;
  for (let r = 0; r <= c - 3; r++) o.push(["block", cc, r]); for (let r = c + 2; r <= 9; r++) o.push(["block", cc, r]); }
// the desert (33.2-44.6): planes flying at us, one lane each; plane i reaches the player at tr, in row r: three hidden saws
// along its fuselage in group PG + i, moved left at PLANE_V from tr - LEAD_T (tools/tvscene.js draws the plane)
const PLANE_V = 110, LEAD_T = 2.6, PG = 9001, PLANES = [[34.6, 6], [36.0, 2], [37.3, 7], [38.6, 3], [39.9, 5], [41.4, 8], [42.7, 2]];
const planes = PLANES.map(([tr, r], i) => { const nose = tr * 311.58 + PLANE_V * LEAD_T, cx = nose + 50;
  for (const dx of [-30, 0, 30]) o.push([98, (cx + dx - 15) / 30, r, { group: PG + i }]);
  return { group: PG + i, start: +(tr - LEAD_T).toFixed(3), speed: PLANE_V, secs: LEAD_T + 3 }; });
// the hit (45.2): the ship can't get away. Hidden from there, it goes through a column of teleports (2.2's 2902 -> its exit
// 2064, checked in GD by the tower labs) to the floor, then a ball portal there: the ball's band is always the room's 0-240,
// whatever height the hit came at
const TP = 9100;
for (const r of [1, 4, 7, 10]) put(2902, 45.27, r, { props: { 51: String(TP), 11: "1", 36: "1", 350: "1" } });
put(2064, 45.45, 0, { props: { 57: String(TP) } });
put("ball portal", 45.58, 1);
// PART 3, the room (45.45-66 s), side-on, the ball between the floor and the shelf (row 7): shoes on the floor, socks hanging
// from the shelf, the sleeping cat, the sofa (arms rows 0-3, seat rows 0-2, the remote on it), the study's desk (rows 0-2)
// under a hanging lamp, the monitor the ball goes into (tools/roomscene.js draws each over its hitboxes)
const ROOM = { cut: 45.42, tv: [45.62, 46.05], show: 46.0, shelves: [[45.4, 62.0]], shoes: [47.1, 49.3, 57.9], socks: [48.2, 50.4, 53.45, 56.4],
  cat: 51.5, sofa: [52.75, 55.65], remote: 54.25, door: 56.9, desk: [58.95, 61.0], lamp: 59.55, mouse: 59.85, monitor: 60.2, into: 60.12, end: 66.0 };
for (const t of ROOM.shoes) { put("spike", t, 0); o.push(["spike", col(t) + 1, 0]); }
for (const t of ROOM.socks) put("spike", t, 7, { rot: 180 });
for (let k = 0; k < 3; k++) o.push(["spike", col(ROOM.cat) + k, 0]); o.push(["spike", col(ROOM.cat) + 1, 1]);
{ const a = col(ROOM.sofa[0]), b = col(ROOM.sofa[1]);
  for (let c = a; c <= b; c++) { const top = c < a + 1 || c > b - 1 ? 3 : 2; for (let r = 0; r <= top; r++) o.push(["block", c, r]); } }
put("spike", ROOM.remote, 3);
put("spike", ROOM.lamp, 7, { rot: 180 });
put("yellow pad", ROOM.mouse, 3);
{ const a = col(ROOM.desk[0]), b = col(ROOM.desk[1]); for (let c = a; c <= b; c++) for (let r = 0; r <= 2; r++) o.push(["block", c, r]); }
// the level's end, after the signature's 5 s: a hidden block high in the band (the ball rolls on the floor by then)
o.push(["block", col(ROOM.end), 5]);

// the taps a player makes (the human route presses here, tools/planned.js): a jump just before each cup, onto the loaf and off
// it, the bubble. Without them the solver's fewest-press route holds the button through the whole table and the cube bounces
// all the way (it clears, but nobody plays it so).
const taps = [];
for (const [type, c] of o) if (type === "spike" && c < col(20)) taps.push(+(c / V - 0.2).toFixed(3));
taps.push(6.12, 14.15, 17.85); taps.sort((a, b) => a - b);
// (the ship's presses are not planned: tools/taproute.js saves the taps only where they clear the whole level, so the TV part
// gets its route from the solver; the tables keep these)

const spec = {
  name: "GDLM 90 cat and tv",
  desc: "Chased by a cat over the kitchen tables, into the TV, out into the room. Song: Swirl! by Waterflame (CC BY-NC-SA). Made by evgiz0r, with Claude",
  colours: { bg: [28, 22, 34], ground: [128, 84, 46] },
  // Swirl! by Waterflame (CC BY-NC-SA; Evgeni's pick 2026-11-29), from 2:49.6 on a beat: its layer changes land on our part
  // changes (tools/songfit.js: song 190.1 / 202.6 / 215.4 / 229.6 s against level 20.6 / 32.9 / 45.45 / 60.1)
  song: { custom: 550054 }, offset: 169.633, grid: { bpm: 141.012, t0: 0.2826 },
  scene: "tools/scenes/story3d.js",
  tv: { flash: 20.5, on: 20.65, off: 45.45, zoom: 0.5, tilt: -8, glitch: [24.5, 32.8, 40.0, 44.85], clouds: [21.0, 32.6], channel: 32.9, desert: [32.9, 45.4], push: [43.0, 45.2, 1.0],
    hit: { t: 45.2, slow: [45.19, 45.44, 0.3] }, planes },
  room: ROOM,
  // the story beats the loop frames and captions (tools/storyloop.js): what each moment must show
  story: { beats: [
    { t: 2.0, say: "table 1 fades in: the closet, the cat at its cup, the path marked" },
    { t: 3.2, say: "the cat paws the cup toward the edge; a mug ahead on the path" },
    { t: 4.35, say: "the cup falls off the table and breaks on the floor" },
    { t: 4.7, say: "the cat notices the cube: a ! over it" },
    { t: 5.6, say: "the cat runs after the cube, off the lane" },
    { t: 6.6, say: "the cube on the loaf; the cat behind" },
    { t: 7.8, say: "the cat leaps; table 2 docked ahead, its start gate" },
    { t: 8.35, say: "the cat lands where the cube was; table 2 shakes" },
    { t: 8.7, say: "two cups by the path hop onto it" },
    { t: 9.6, say: "the fallen cups on the lane, marked, ahead of the cube" },
    { t: 14.2, say: "the bubble (orb) over the lane after the bend" },
    { t: 19.0, say: "the loaf, then the last cup; the end of table 2" },
    { t: 20.3, say: "the TV at the table's end: the cube jumps at its screen" },
    { t: 20.58, say: "white flash: into the TV" },
    { t: 21.6, say: "inside the TV (bezel round the view): a ship in the sky" },
    { t: 24.5, say: "flying between clouds: the gap readable" },
    { t: 29.9, say: "clouds still; the ship in view, never off screen" },
    { t: 32.95, say: "the channel switches: static" },
    { t: 34.0, say: "the desert: sand below, the first plane seen coming" },
    { t: 37.3, say: "dodging planes; each seen ahead" },
    { t: 41.4, say: "planes from high and low" },
    { t: 43.8, say: "the TV pushes in: zooming toward the screen" },
    { t: 44.9, say: "a big plane homes in, no way out" },
    { t: 45.25, say: "the hit: shards, the ship gone" },
    { t: 45.7, say: "out of the TV: the room side-on, a TV with static" },
    { t: 46.3, say: "the ball out of the TV's screen, on the floor" },
    { t: 47.0, say: "a sneaker on the floor; the ball up to the shelf" },
    { t: 48.1, say: "a sock hanging from the shelf; the ball back down" },
    { t: 51.4, say: "the cat asleep on the floor (z z)" },
    { t: 53.6, say: "the ball on the sofa's seat" },
    { t: 54.2, say: "the remote on the seat" },
    { t: 56.9, say: "the doorway into the study" },
    { t: 59.4, say: "the desk, the hanging lamp, the computer ahead" },
    { t: 60.05, say: "the ball goes into the monitor" },
    { t: 61.0, say: "THE END on the screen" },
    { t: 64.0, say: "the signature over THE END" },
  ] },
  // the tables' u (along them) x1.45 (Evgeni 2026-11-30: "i still want the jump a bit further. not high though, but just
  // further distance"): the drawn cube covers 1.45x the table per second, so each jump lands 1.45x further on; times unchanged
  depth: { stations: [
    { t: [1.7, 8.2], follow: 1, theme: "kitchen", path: [[1.2, 29, 55], [8.2, 1247, 55]], table: { Lu: 1264, Lv: 110, x: -35, y: 30 },
      props: { closet: { u0: 522, u1: 783 }, dress: { seed: 11, skipWall: [[522, 783]] },
        cat: { u: 682, v: 80, push: [1.9, 3.9], taps: 5, fall: 0.4, notice: 4.45, chase: 5.15, runTo: [1000, 101], pounce: [7.45, 8.2], land: [1227, 57], leap: 46 } } },
    // the cat lands on table 1's end at 8.2 s: table 2 shakes, two cups standing by the path are shaken onto it
    { t: [8.7, 20.6], follow: 1, preview: 3, theme: "kitchen", table: { Lu: 2175, Lv: 230 }, coverUntil: 20.7, handOff: 20.62,
      shake: { t: 8.2, secs: 0.6, amp: 4 }, fall: { t: 8.45, window: [1.4, 3.2], from: [-38, 0], hop: 14, secs: 0.5 },
      path: [[8.2, 17, 55], [12.2, 713, 55], [13.0, 829, 115], [15.0, 1177, 115], [15.8, 1293, 175], [20.6, 2129, 175]],
      props: { tv: { u: 2143, v0: 110, v1: 222, h0: 14, h1: 120 }, dress: { seed: 23, skipWall: [[2001, 2175]] } } },
  ] },
  // the solver starts from the taps (tools/seedsolve.js) and searches only past them (the TV part): the saved route keeps a
  // player's taps on the tables instead of one press held over them
  seedPresses: taps.map(t => ({ t, hold: 0.08 })),
  objects: o,
};
const out = path.join(ROOT, "specs", "90_story3d.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
fs.writeFileSync(path.join(ROOT, "levels", "gdlm_90_cat_and_tv.planned.json"), JSON.stringify({ planned: taps.map(t => ({ t, what: "tap" })) }, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) process.exit(require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true }).status);
