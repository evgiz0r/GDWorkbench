// node tools/cinemalab.js [--make]   -> specs/lab_cinema.json (+ --make: node tools/make.js on it -> levels/gdlm_cinema_lab.gdlvl)
//
// CINEMA LAB (Evgeni 2026-11-28, after playing a story level: "lets try - level moves into playing on a 3d table, moving
// diagonally on the table / we bonk into the wall with a death animation, but we live and see ourselves after a bit / ship
// gameplay spinning around the middle"). A ~29 s playable lab: easy cube jumps, then a ship corridor. The tricks are the
// scene tools/scenes/cinema.js (camera zoom / rotate / offset, hide / show player, shake, ghost trail: keys in EFFECTS.md
// "Camera and player triggers", read from 583 rated levels). They show only in GD; the viewer plays the gameplay.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30;      // columns a second at 1x
const col = t => Math.round(t * V);
const o = [], put = (type, c, r, e) => o.push(e ? [type, c, r, e] : [type, c, r]);

// v3 (Evgeni 2026-11-28 15:03: "can we make the original cube gone, and keep only the table one. make some easier
// obstacles"): only the table with the drawn 3D cube (the real icon hidden), 3 single spikes 1.8 s apart (each a pyramid
// the drawn cube jumps; no steps: the drawn cube can't climb). --real = the player's own icon and real spikes on the table
// instead (a first misreading of the note, kept as an option); --all = v2 (the table, the wall, the spinning ship).
const ALL = process.argv.includes("--all"), REAL = process.argv.includes("--real");
if (!ALL) {
  for (const t of [3.0, 4.8, 6.6]) put("spike", col(t), 0);
  for (const t of [9.6, 11.4]) put("spike", col(t), 0);   // after the table: a plain tail, so the quiet end signature (last 5 s) stays off the table
} else {
  // 0-2 s: a plain start; 2-8.5 s: on the table (a few single spikes and a step); 10.5 s: the wall (deco only)
  // on the table (2-8.6 s) only single spikes: each becomes a pyramid the drawn 3D cube jumps (no steps: the cube can't climb)
  for (const t of [1.0, 3.4, 4.6, 5.8, 7.0, 8.0]) put("spike", col(t), 0);
  put("spike", col(12.0), 0);
  // 12.8 s: the ship, in a wide corridor (ceiling at row 10), with soft pillars to steer round while the view spins
  const s0 = col(12.8), s1 = col(26.6);
  put("ship portal", s0, 2);
  for (let c = s0 - 2; c <= s1 + 2; c++) put("block", c, 10);
  [[15.2, "up"], [17.4, "down"], [19.6, "up"], [21.8, "down"], [24.0, "up"]].forEach(([t, k]) => {
    const c = col(t);
    for (let r = 0; r < 3; r++) for (let dc = 0; dc < 2; dc++) put("block", c + dc, k === "up" ? r : 9 - r);
  });
  put("cube portal", s1, 2);
  put("spike", col(28.2), 0);

}
const spec = {
  name: "GDLM cinema lab",
  desc: ALL ? "Cinema lab: onto a table, a fake death at a wall, a spinning ship. Made by humans, with Claude" : "Cinema lab: a 3D cube on a 3D table. Made by humans, with Claude",
  colours: { bg: [28, 40, 70], ground: [40, 58, 96] },
  song: { official: 7 }, grid: { bpm: 178.001, t0: 0.0099 },
  scene: "tools/scenes/cinema.js",
  cinema: ALL ? { table: [2.0, 8.6], wall: 10.5, spin: [13.6, 25.6] } : { table: [1.6, 7.8], realCube: REAL },
  objects: o,
};
const out = path.join(ROOT, "specs", "lab_cinema.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true });
