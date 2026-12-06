// node tests/shipedge.js [seeds] [cols] [entry]  -- a ship piece as sectiongen makes it holds no spike that typebuild's joins (tools/cliffspikes.js)
// take out of the level afterwards (g122, 2026-12-06: the level's ship slid where the checked piece did not, because a spike that
// closed a slide stood on a cliff edge and was removed after the piece's checks)
"use strict";
const SG = require("../tools/sectiongen.js"), CS = require("../tools/cliffspikes.js");
const seeds = (process.argv[2] || "5,6,10451,10499").split(",").map(Number);
function toSpec(map, type) { const H = map.length, objects = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < map[0].length; c++) { const ch = map[H - 1 - r][c];
    if (ch === "#") objects.push(["block", c, r]); else if ("/\\7r".includes(ch)) objects.push(["slope", c, r]);
    else if (ch === "^") objects.push(["spike", c, r]); else if (ch === "v") objects.push(["spike", c, r, { rot: 180 }]); }
  return { objects, sectionsInfo: [{ mode: type === "wave" ? "wave" : "ship", from: 2, to: map[0].length - 2 }] }; }
let bad = 0;
for (const type of ["my-mwz1s7po", "fly", "wave"]) for (const seed of seeds) {
  const l = console.log; console.log = () => {}; let z; try { z = SG.make(type, { cols: +(process.argv[3] || 60), seed, tier: "normal", window: false, orbs: 0.3, knobTier: "normal", ...(process.argv[4] != null ? { entry: +process.argv[4] } : {}) }); } finally { console.log = l; }
  if (!z || !z.map) continue; const f = CS.find(toSpec(z.map, type));
  if (f.length) { bad++; console.log(`FAIL ${type} seed ${seed}: ${f.length} spike(s) the joins would take out: ${f.map(q => `col ${q.c} row ${q.r} ${q.why}`).join("; ")}`); }
  else console.log(`ok ${type} seed ${seed}${z.edgeSpikes ? ` (${z.edgeSpikes} edge spikes left out in the generator)` : ""}`); }
if (bad) process.exit(1);
