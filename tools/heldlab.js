// node tools/heldlab.js [--make]   -> specs/lab_held.json (+ --make: make.js -> levels/gdlm_held_items_lab.gdlvl)
//
// HELD ITEMS LAB (Evgeni 2026-11-28: "can we also make our own cube different ingame, like holding a sword, or a
// flashlight"). ~24 s of easy cube jumps: the cube holds a sword (1-8 s), then the room goes dark and it holds a flashlight
// with a light cone (10-18 s). Scene tools/scenes/held.js; EFFECTS.md "Held items". The items show in GD only.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30, col = t => Math.round(t * V);
const SPIKES = [3.0, 5.0, 7.0, 11.8, 13.8, 15.8, 19.5];
const o = SPIKES.map(t => ["spike", col(t), 0]);
const spec = {
  name: "GDLM held items lab",
  desc: "Held items lab: the cube holds a sword, then a flashlight in the dark. Made by evgiz0r, with Claude",
  colours: { bg: [40, 46, 70], ground: [60, 70, 110] },
  song: { official: 7 }, grid: { bpm: 178.001, t0: 0.0099 },
  scene: "tools/scenes/held.js",
  held: { sword: [1.0, 8.4], flashlight: [10.0, 17.6], spikeX: SPIKES.map(t => col(t) * 30 + 15), bg: [40, 46, 70], ground: [60, 70, 110] },
  objects: o,
};
const out = path.join(ROOT, "specs", "lab_held.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log(`${out}: ${o.length} objects`);
if (process.argv.includes("--make")) require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out, "--full"], { stdio: "inherit", windowsHide: true });
