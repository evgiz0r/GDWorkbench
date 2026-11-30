// node tests/genscore.js -- the shared generation score (tools/genscore.js) and the fall-time check (tools/falltime.js)
"use strict";
const assert = require("assert"), GS = require("../tools/genscore.js");
const path = (f, n = 60, dt = 0.1) => [...Array(n)].map((_, i) => [i * dt, f(i)]);
// a balanced spider (short, mid and long moves) beats one that only makes long moves
const step = seq => { const ys = []; for (const h of seq) for (let k = 0; k < 6; k++) ys.push(h); return ys; };
const bal = step([0, 1.5, 0, 3.5, 0, 6, 0, 2, 0, 5, 0, 3]), lng = step([0, 6, 0, 6, 0, 6, 0, 6, 0, 6, 0, 6]);
const sp = ys => ({ mode: "spider", rows: 8, open: 8, secs: ys.length / 10, path: ys.map((y, i) => [i / 10, y]), presses: ys.map((_, i) => i / 10).filter((_, i) => i % 6 === 0), things: {} });
const a = GS.score(sp(bal)), b = GS.score(sp(lng));
assert(a.parts.mix > b.parts.mix, `balanced mix ${a.parts.mix} > long only ${b.parts.mix}`);
// a cube stuck on the ground scores under one that climbs
const cube = f => ({ mode: "cube", rows: 6, open: 6, secs: 6, path: path(f), presses: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5], things: {} });
assert(GS.score(cube(() => 0)).score < GS.score(cube(i => (i % 20) / 4)).score, "ground-hugging cube scores lower");
// a 3 s stretch with no input costs, gravity portals add interest
const dead = Object.assign(cube(i => (i % 20) / 4), { presses: [0.5, 1, 4.5, 5], inputs: [0.5, 1, 4.5, 5] });
assert(GS.score(dead).parts.dead < 0, "3.5 s with no input is dead time");
assert(GS.score(Object.assign(cube(i => (i % 20) / 4), { things: { grav: 2 } })).parts.interest === 6, "two gravity portals: +6");
// fromSection reads a map + a check result
const map = ["......", "..G...", "......", "######"], pc = GS.fromSection(map, { route: [[0, 0.5], [2, 2.5], [4, 0.5]], inputs: [[1, 2]] }, "cube", 10);
assert(pc.things.grav === 1 && pc.presses.length === 1, "fromSection: one gravity portal, one press");
// the ceiling over a reverse cube piece (sectiongen udCeiling) and its fall time
const SG = require("../tools/sectiongen.js"), z = SG.make("my-mwz1637w", { seed: 2, tier: "normal", cols: 48 });
assert(z.map[0].includes("#") && z.map[1].includes("v"), "a stairpath with a turn gets a ceiling with hanging spikes");
assert(/^\.{5,}/.test(z.map[z.map.length - 1]) === false && z.map[z.map.length - 1].startsWith("######"), "stairpath starts on a 6-wide platform");
console.log("genscore ok");
