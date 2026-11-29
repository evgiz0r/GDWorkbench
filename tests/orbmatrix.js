// node tests/orbmatrix.js -- which orbs and pads act in which mode (tools/orbmatrix.js; PHYSICS.md "Orbs and pads per mode").
// The facts the generators lean on: the wave ignores jump orbs and jump pads, but flips on a blue / green orb and dashes.
const { matrix } = require("../tools/orbmatrix.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const m = matrix(), eff = (md, t) => m[md][t].eff;
for (const t of ["yellow orb", "pink orb", "red orb", "black orb", "yellow pad", "pink pad", "red pad"])
  ok(/^(none|not taken)$/.test(eff("wave", t)), `wave ignores the ${t} (${eff("wave", t)})`);
ok(eff("wave", "blue orb") === "flip" && eff("wave", "green orb") === "flip", "wave flips on blue and green orbs");
ok(eff("wave", "green dash") === "dash", "wave takes a dash orb");
for (const md of ["cube", "ship", "ball", "ufo", "robot", "spider"]) ok(/^up/.test(eff(md, "yellow orb")), `${md}: a yellow orb launches (${eff(md, "yellow orb")})`);
ok(/^down/.test(eff("cube", "black orb")), `cube: a black orb sends it down (${eff("cube", "black orb")})`);
// a stale knowledge/orb_modes.json would mislead the generators
const saved = require("../knowledge/orb_modes.json").modes;
ok(JSON.stringify(saved) === JSON.stringify(m), "knowledge/orb_modes.json matches today's sim (else: node tools/orbmatrix.js --write)");
process.exit(fails ? 1 : 0);
