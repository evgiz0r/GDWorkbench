// node tests/genprejump.js -- prejumps per generated piece (tools/genprejump.js) and sectiongen closePrejumps:
// a staircase makes a prejump when the pass is off; the in-generator pass closes it, keeps the plan clearing and the blockers.
// (Until 2026-12-23 the stair path was the example; its pieces have none any more.)
process.env.GDLM_HEAVY = "off";
const SG = require("../tools/sectiongen.js"), GP = require("../tools/genprejump.js");
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const o = { cols: 100, seed: 1, tier: "normal", window: false, releaseWin: true, knobTier: "normal" };
const open = quiet(() => SG.make("staircase", Object.assign({}, o, { closePrejumps: false })));
const shut = quiet(() => SG.make("staircase", o));
const a = GP.prejumpsOf(open), b = GP.prejumpsOf(shut);
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
ok(a.length > 0, `staircase seed 1 normal, no closing: ${a.length} prejumps`);
ok(b.length < a.length, `closePrejumps: ${a.length} -> ${b.length}, closed ${shut.prejumpsClosed || 0}`);
ok(shut.presses && shut.presses.length, "the piece keeps its planned presses");
const oc = quiet(() => SG.make("opencube", o));
ok(GP.prejumpsOf(oc).length === 0, "opencube seed 1: no prejumps");
process.exit(bad ? 1 : 0);
