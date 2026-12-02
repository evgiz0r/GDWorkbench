// node tests/late_presses.js  -- last-safe-tick presses (lib/natural.js latePresses) and the planner's own account of its
// time (naturalPlan .stats). The main levels' quirks sweep (2026-12-03): Deadlocked's, Hexagon Force's and Fingerdash's
// "human" routes were the solver's raw ones because the planner's budget ran out unseen, and 461 presses over the mains sat
// on their last safe tick with 100 ms+ free before them (ToE's first jump: 2 ticks from death, 43 ticks free earlier).
const assert = require("assert");
const { GD } = require("../tools/io.js"), N = require("../lib/natural.js");
// one spike on flat ground: the latest jump that clears it is flagged, a jump in the middle of its window is not
const w = GD.makeWorld([{ id: 8, x: 600, y: 15 }, { id: 1, x: 1500, y: 315 }]);
const clears = t => { const r = GD.run(w, [{ tick: t, type: "press" }, { tick: t + 18, type: "release" }]); return r.done; };
let last = 0; for (let t = 0; t < 900; t++) if (clears(t)) last = t;
let first = last; while (first > 0 && clears(first - 1)) first--;
assert(last - first >= 30, `the spike has a wide window (${first}-${last})`);
const at = t => N.latePresses(w, [{ tick: t, type: "press" }, { tick: t + 18, type: "release" }]);
assert.strictEqual(at(last).length, 1, "the last safe tick is flagged");
assert.strictEqual(at(last - 1).length, 1, "a tick before it too");
assert.strictEqual(at(Math.round((first + last) / 2)).length, 0, "the middle of the window is not");
// the human plan never leaves one, even with a budget too small for its fly pass (the early pass runs before fly)
const raw = { ok: true, events: [{ tick: last, type: "press" }, { tick: last + 1, type: "release" }] };
const n = N.naturalPlan(w, raw, w.objects, {});
assert(n.path[n.path.length - 1].done, "the plan finishes");
assert.strictEqual(N.latePresses(w, n.events).length, 0, "the plan's jump is not on its last safe tick: " + JSON.stringify(n.events));
// .stats: every pass timed, no budget hit here; a 1 ms budget says where it ran out and still returns a finishing route
assert(n.stats && n.stats.passes.some(p => p.name === "early") && n.stats.passes.some(p => p.name === "fly"), "stats name the passes");
assert.strictEqual(n.stats.budgetHit, null);
const n1 = N.naturalPlan(w, raw, w.objects, { budgetMs: 1 });
assert(n1 && n1.path[n1.path.length - 1].done && n1.stats, "a spent budget returns a finishing route with stats");
console.log("late_presses: ok");
