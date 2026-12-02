// node tests/cardcheck.js -- tools/cardcheck.js flags the main-level card problems Evgeni found (2026-12-02) on made-up cards,
// and runs on the committed numbers
"use strict";
const assert = require("assert"), C = require("../tools/cardcheck.js");
const d = {
  moments: {
    12: { name: "ToE", hardest: { ms: 95, asRouted: 67, t: 55 }, intense: { mode: "ufo", cps: 5, inputs: 11, from: 30, to: 33 } },
    16: { name: "HF", hardest: { ms: 113, asRouted: 113, t: 10 }, intense: { mode: "ship", cps: 13.4, inputs: 67, from: 76, to: 81 } },
    18: { name: "ToE2", hardest: { ms: 88, asRouted: 88, t: 3 }, intense: { mode: "ufo", cps: 5, inputs: 15, from: 78, to: 81 } },
    2: { name: "BoT", hardest: { ms: 142, asRouted: 142, t: 3 }, intense: { mode: "ship", cps: 2, inputs: 5, from: 1, to: 4 } },
  },
  beaten: { 2: true, 12: true, 16: true, 18: true, 21: true },
  pics: { 2: { hard: true, busy: true }, 12: { hard: true, busy: true }, 16: {}, 18: { hard: true, busy: true } },
  frames: { 2: { hard: { ok: true }, busy: { ok: true } }, 12: { hard: { ok: true }, busy: { ok: true } }, 18: { hard: { ok: true }, busy: { ok: false, px: 0.01 } } },
};
const r = C.check(d), has = (n, k) => r.some(x => x.n == n && x.kind === k);
assert(has(12, "WIDE"), "ToE's 67 ms that opens to 95 is WIDE");
assert(has(16, "BUSYFLY") && has(16, "NOPIC"), "Hexagon Force: busy ship and no pictures");
assert(has(18, "FRAME"), "ToE2's busy picture out of frame");
assert(has(21, "NOPIC"), "a beaten level with no moments");
assert(!r.some(x => x.n == 2), "Back On Track is fine: " + JSON.stringify(r.filter(x => x.n == 2)));
const live = C.check(C.load());   // the committed numbers: runs, whatever it finds
console.log(`ok (${r.length} made-up issues found; committed cards: ${live.length} issues)`);
