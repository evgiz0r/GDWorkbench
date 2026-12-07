// node tests/genprejump.js -- prejumps per generated piece (tools/genprejump.js) and sectiongen closePrejumps:
// the stair path's guard saws make prejumps; the in-generator pass closes some, keeps the plan clearing and the blockers.
process.env.GDLM_HEAVY = "off";
const SG = require("../tools/sectiongen.js"), GP = require("../tools/genprejump.js");
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const o = { cols: 100, seed: 1, tier: "normal", window: false, releaseWin: true, knobTier: "normal" };
const open = quiet(() => SG.make("my-mwz1637w", Object.assign({}, o, { closePrejumps: false })));
const shut = quiet(() => SG.make("my-mwz1637w", o));
const a = GP.prejumpsOf(open), b = GP.prejumpsOf(shut);
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
ok(a.length > 0, `stair path seed 1 normal, no closing: ${a.length} prejumps (the guard saws)`);
ok(b.length < a.length, `closePrejumps: ${a.length} -> ${b.length}, closed ${shut.prejumpsClosed || 0}`);
ok(shut.presses && shut.presses.length, "the piece keeps its planned presses");
const oc = quiet(() => SG.make("opencube", o));
ok(GP.prejumpsOf(oc).length === 0, "opencube seed 1: no prejumps");
process.exit(bad ? 1 : 0);
