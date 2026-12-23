// lib/beatplan.js: a level flown first with every press on its beat, the solids put where that run needs them. A small made-up run through
// cube, ball, wave and ship: it clears, each press sits on its beat, no press can be left out, each has a fair window, gates forgive.
// Usage: node tests/beatplan.js   (~5 s)
"use strict";
const { GD } = require("../tools/io.js"), BP = require("../lib/beatplan.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const period = 0.6, t0 = 0.5, P = BP.plan({ GD, period, t0, y: 600, speed: "1x", mode: "cube", name: "test" }), G = (s, e, q = {}) => P.ground(s, e, Object.assign({ base: 495 }, q));
G([[2, "jump", { y: 4 }], [3, "fall", { y: 3 }], [4, "jump"], [4.5, "yellow", { y: 5 }], [5.6, "fall", { y: 3 }], [6.5, "jump", { y: 3, spikes: 1 }]], 8, { tail: 60 });
P.gate("ball", 8); G([[9, "jump", { y: 8 }], [10, "jump", { y: 4 }]], 11);
P.gate("wave", 12, { slide: 12.5 }); P.wave([[12.5, "s"], [13.5, "u"], [14.5, "d"], [15, "u"], [16, "d"]]); const y = P.state().y;
P.gate("ship", 16); P.fly("ship", 20, { way: [[16, y], [18, y + 120], [20, y]], tol: 60, amp: 200, gap: 1, quiet: 1.5 });
const { objects } = BP.solids(GD, P, BP.edges(P)), v = BP.vet(GD, objects, P.header, P.events, { t0, period });
ok(v.clears, "clears with its own presses" + (v.why ? " (" + v.why + ")" : ""));
const off = P.events.filter(e => e.type === "press").map(e => (e.tick / BP.TPS - t0) / period * 2).filter(b => Math.abs(b - Math.round(b)) > 0.03);
ok(!off.length, "every press on a half beat (" + off.length + " off)");
ok(!v.skips.length, "no press can be left out (" + v.skips.join(" ") + ")");
const least = Math.min(...v.wins.map(q => q.ms)); ok(v.wins.length > 7 && least >= 80, "the tightest press has " + least + " ms");
const R = P.room(84), w = P.beatT(12); let shut = 0; for (let t = 0; t < 110; t++) { const q = P.path[P.tickOf(12) + 12 + t]; if (R.at(R.hi, q.x) < P.path[P.tickOf(12)].y + (q.x - P.path[P.tickOf(12) + 12].x) - 40) shut++; }
ok(shut === 0, "the room at the wave gate reaches as high as a held button takes him (" + shut + " ticks short)");
P.gate("ball", 20); ok(P.state().mode === "ball", "a gate changes the mode"); P.gate("mini", 20.5); ok(!!P.state().mini, "a size gate shrinks him");
const f = x => 100 + Math.sin(x / 200) * 40; ok(BP.edge(f, 0, 900, -1).every(s => s.y + +s.props[32] * BP.SAW_R <= f(s.x) + 6), "an edge's saws stay on their side of the line");
// a pad he flies into: thrown up by one, thrown on by a second in the air, no press in between
const Q = BP.plan({ GD, period, t0, y: 600, speed: "1x", mode: "cube", name: "air" }); Q.ground([[2, "bigpad"], [2.8, "pad", { y: 8 }], [4.6, "jump", { y: 8 }]], 6, { base: 495 });
const air = Q.kicks.find(q => q.air), qs = BP.solids(GD, Q, BP.edges(Q)).objects, qr = GD.run(GD.makeWorld(qs, Q.header), Q.events);
ok(!!air && Q.events.filter(e => e.type === "press").length === 1, "a pad in the air throws him on without a press");
ok(qr.path.length > Q.path.length - 3 && Math.abs(qr.path[Q.path.length - 4].y - Q.path[Q.path.length - 4].y) < 1, "and the finished level flies the same there");
process.exit(bad ? 1 : 0);
