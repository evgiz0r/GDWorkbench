// node tests/lc_incremental.js -- tools/layoutcheck.js check() with z.baseEvents (typebuild's polish re-checks): when the
// parent map's route still clears it is kept as the route (no solve, no natural plan) and the measures are taken on it;
// a route that dies on the new map falls back to a full check. ~40 s.
require("../tools/heavy.js").claim();
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
let bad = 0;
const z = SG.make("ball", { cols: 40, seed: 4242, tier: "normal", beatCols: 10, speed: 1, window: false }); z.speedName = "1x";
const c = LC.check(z);
if (!c.ok) { console.log("skip: the piece does not solve"); process.exit(0); }
// the same map with its own route: kept, the same inputs and measures
const k = LC.check(Object.assign({}, z, { baseEvents: c.events }));
const ok1 = k.ok && k.incremental && JSON.stringify(k.events) === JSON.stringify(c.events) && k.presses === c.presses && JSON.stringify(k.inputs) === JSON.stringify(c.inputs);
if (!ok1) bad++; console.log(`${ok1 ? "ok  " : "BAD "} the parent's route kept: ${k.presses} presses, incremental ${!!k.incremental}`);
// a route that dies (every press dropped): a full check
const f = LC.check(Object.assign({}, z, { baseEvents: [{ tick: 5, type: "press" }, { tick: 6, type: "release" }] }));
const ok2 = f.ok && !f.incremental && f.presses === c.presses;
if (!ok2) bad++; console.log(`${ok2 ? "ok  " : "BAD "} a route that dies: full check (${f.presses} presses)`);
process.exit(bad ? 1 : 0);
