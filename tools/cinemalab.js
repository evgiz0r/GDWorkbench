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

// v4: the same gameplay, the table seen from the side (tools/scenes/cinema.js station S).
// v3 (Evgeni 2026-11-28: "keep only the table one. make some easier obsticles" / "make the original cube gone"): the whole
// level is the 3D table; the real icon is hidden from the start, only the drawn 3D cube is seen. 5 single spikes 2 s apart.
for (const t of [2.8, 4.8, 6.8, 8.8, 10.8]) put("spike", col(t), 0);

const spec = {
  name: "GDLM cinema lab",
  desc: "Cinema lab: a 3D cube running along a table, seen from the side. Made by evgiz0r, with Claude",
  colours: { bg: [34, 28, 40], ground: [150, 98, 52] },
  song: { official: 7 }, grid: { bpm: 178.001, t0: 0.0099 },
  scene: "tools/scenes/cinema.js",
  cinema: { side: [0.0, 12.0], hideFrom: 0.05, keepHidden: true },
  objects: o,
};
const out = path.join(ROOT, "specs", "lab_cinema.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out], { stdio: "inherit", windowsHide: true });
