// node tests/playend.js   -- where the play ends (tools/signplay.js playEndOf): the end sign and the level's end come after it
"use strict";
require("../tools/make.js"); const { playEndOf } = require("../tools/signplay.js");
let bad = 0; const ok = (n, a, b) => { const g = a === b; if (!g) bad++; console.log(`${g ? "ok  " : "FAIL"} ${n}: ${a}${g ? "" : " want " + b}`); };
const o = (id, x) => ({ id, x, y: 100 }), spike = 8, block = 1, slope = 1338, wave = 660, cube = 12;
ok("a cube part: blocks and slopes after the last spike are no play", playEndOf([o(cube, 0), o(spike, 300), o(slope, 600), o(block, 900)]), 300);
ok("a wave's bare tunnel: to its last slope, the floor after it not", playEndOf([o(spike, 300), o(wave, 400), o(slope, 3000), o(block, 3300)]), 3000);
ok("a wave part before a cube part adds nothing", playEndOf([o(wave, 400), o(cube, 900), o(spike, 1000), o(slope, 1500)]), 1000);
ok("no hazard at all", playEndOf([o(block, 100)]), -Infinity);
process.exitCode = bad ? 1 : 0;
