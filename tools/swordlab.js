// node tools/swordlab.js [--make]   -> specs/lab_sword.json (+ --make: make.js -> levels/gdlm_sword_fight_lab.gdlvl)
//
// SWORD FIGHT LAB (Evgeni 2026-11-28: "add the element of interaction with some deco, like something moving on my path or
// flies to me ... once we hit them, they do some death animation"). ~28 s of easy cube jumps; the cube holds a sword the whole
// way, goblins hop at it along the ground and bats dive at it, and each one is cut down as the blade meets it.
// Scene tools/scenes/swordfight.js (on top of tools/scenes/held.js); EFFECTS.md "Sword fight". Seen in GD only.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = 311.58 / 30, col = t => Math.round(t * V);
const SPIKES = [8.6, 11.5, 14.6, 17.8, 20.8, 24.0];
const FOES = [[3.5, "walker"], [5.4, "flyer"], [7.0, "walker"], [10.0, "flyer"], [13.0, "walker"], [16.1, "flyer"],
              [19.3, "walker"], [22.4, "flyer"], [25.4, "walker"]].map(([t, kind]) => ({ t, kind }));
// a hit needs the cube on the ground at blade height: no spike within 0.9 s of it
for (const f of FOES) for (const s of SPIKES) if (Math.abs(f.t - s) < 0.9) throw new Error(`foe at ${f.t} s too near the spike at ${s} s`);
const spec = {
  name: "GDLM sword fight lab",
  desc: "Sword fight lab: goblins and bats come at the cube, the sword cuts them down. Made by humans, with Claude",
  colours: { bg: [40, 46, 70], ground: [60, 70, 110] },
  song: { official: 7 }, grid: { bpm: 178.001, t0: 0.0099 },
  scene: "tools/scenes/swordfight.js",
  held: { sword: [1.0, 26.6], foes: FOES },
  objects: SPIKES.map(t => ["spike", col(t), 0]).concat([["spike", col(28.5), 0]]),
};
const out = path.join(ROOT, "specs", "lab_sword.json");
fs.writeFileSync(out, JSON.stringify(spec, null, 1));
console.log(`${out}: ${spec.objects.length} objects, ${FOES.length} foes`);
if (process.argv.includes("--make")) require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "make.js"), out, "--full"], { stdio: "inherit", windowsHide: true });
