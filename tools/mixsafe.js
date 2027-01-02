// require("./mixsafe.js")      the walls round a run planned by tools/mixplan.js, and what is wrong with it: asked part by part while it is planned, so a bad part never gets built on
//
// Evgeni 2027-01-02 on the Hellgate: "we want to patch the tools, not just local fixes". This began in that level's own files (tools/hell/play.js); any level planned by mixplan uses it:
//   ROOM, SOLID   how near the walls of a flight stand and what hangs into them (lib/beatplan.js edges, solids)
//   masses        ledges that are towers, standing in the rock (a part with mass: true)        near   the stretches with near walls
//   wrong(P, parts) -> []  or what is wrong in the last two parts: dies, a click that can be left out, a tight one, an unfair gate, a button held down that plays it, clicks that do
//                 nothing (tools/leastclicks.js)
"use strict";
const { GD } = require("./io.js"), BP = require("../lib/beatplan.js"), LC = require("./leastclicks.js");
const ROOM = { ms: { wave: 84, ship: 104, ufo: 100, swing: 130 }, slack: { swing: { reach: 60, slack: 32 }, wave: { reach: 26, slack: 3 }, ship: { reach: 36, slack: 6 }, ufo: { reach: 38, slack: 14 } }, decks: true }, SOLID = { thorns: { halls: true, stalk: 7, gap: 66, out: 12, clear: 4, deck: 200 }, guards: { past: 1, dashes: true } };
// the walls are drawn in pieces WALL wide, and what kills is that line (lib/beatplan.js straight)
const WALL = 30;
const near = P => x => P.zones.some(z => z.ms && x >= z.x0 - 260 && x < z.x1);
const halls = (P, parts) => { for (const q of parts) if (!q.figs && ["ship", "swing", "ufo"].includes(q.what)) P.halls.push({ x0: q.x0 + 200, x1: q.x1 - 150, reach: 150 }); for (const p of P.pads) if (p.slide) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 }); };
// a ledge that is a tower: its body goes down into the rock under it (up, of one that hangs), if he never passes below
const masses = (P, parts, E) => { for (const p of P.pads) { delete p.tall; const q = parts.find(z => p.x0 >= z.x0 - 30 && p.x0 < z.x1); if (!q || !q.mass || p.roof || p.slide || P.path.some(u => u.x > p.x0 - 20 && u.x < p.x1 + 20 && (p.y - u.y) * p.dir > 5)) continue; const x = (p.x0 + p.x1) / 2, far = p.dir > 0 ? p.y - E.lo(x) : E.hi(x) - p.y; p.tall = Math.max(3, Math.min(14, Math.ceil(far / 30))); } };
// clicks that do nothing (tools/leastclicks.js): how many a part may have
const { spare } = LC;
// (a size gate on foot in the middle of a passage is that passage's play, like a jump: how much time its clicks leave is asked with all the others)
const sizeOnly = q => q.change === "mini" || q.change === "big";
// the button held down for good from just before a click, on foot: where that plays five of the next clicks for him (the edges stand, the saws against it too)
function held(w, P, from) {
  const E = P.events, pr = E.filter(e => e.type === "press").map(e => e.tick), q = GD.startState(w), out = []; let j = 0, h = false;
  while (!q.dead && !q.done && q.tick < P.path.length) { const t = q.tick, k = t > from ? pr.findIndex(u => u >= t && u - t <= 20 && (u - t) % 20 === 0) : -1; let p = false; while (j < E.length && E[j].tick === t) { h = E[j].type === "press"; p = h; j++; }
    if (k >= 0 && ["cube", "robot", "ball", "spider"].includes(q.mode)) { const end = pr[k + 5], s = GD.cloneState(q); if (end) { let first = true; while (!s.dead && !s.done && s.tick <= end) { GD.step(w, s, { press: first, held: true }); first = false; } if (s.tick > end) { out.push("held from " + ((t / 240 - P.t0) / P.period).toFixed(1)); break; } } }
    GD.step(w, q, { press: p, held: h }); }
  return out;
}
// what is wrong with the run so far, in its last two parts: asked by the planner before it goes on
function wrong(P, parts) {
  const z = parts[parts.length - 1], h0 = P.halls.length, a = parts[Math.max(0, parts.length - 2)], from = Math.max(1, P.tickOf(a.b) - 30), T = P.path.length, out = []; halls(P, parts);
  try { const E = BP.edges(P, ROOM); masses(P, parts, E); BP.straight(E, WALL); const S = BP.solids(GD, P, E, { ...SOLID, guards: { ...SOLID.guards, from: from - 240 } }), v = BP.vet(GD, S.objects, P.header, P.events, { t0: P.t0, period: P.period, from, cap: 30, near: near(P) }); if (!v.clears) out.push("dies"); else { out.push(...v.skips.filter(b => !z.out || b < z.e - 3).map(b => "skip " + b), ...v.wins.filter(q => q.ms < (["ship", "wave", "swing", "ufo"].includes(q.mode) ? 90 : z.what === "glide" ? 82 : 96)).map(q => `tight ${q.b}:${q.ms}`));
      if (!out.length) { const w = GD.playWorld(GD.makeWorld(S.objects, P.header)), r = GD.run(w, P.events); out.push(...require("./transitions.js").routeChecks(GD, w, P.events, r.path, { at: t => t > from && t < T - 190 }).filter(q => q.fail && !sizeOnly(q)).map(q => "gate " + q.t + " " + ["noinput", "held", "tap"].filter(k => q[k] && q[k].dies).join("+")), ...held(w, P, from)); if (!out.length && z.what !== "abyss") { const q = LC.least(w, P.events, [{ t0: Math.max(1, P.tickOf(z.b)), t1: P.tickOf(z.e) }], { cap: 300 })[0]; if (q.void > spare(q)) out.push("void " + q.void + "/" + q.clicks); } } } }
  catch (e) { out.push("edges"); if (process.env.EDGES) console.log(e.stack.slice(0, 400)); } P.halls.length = h0; return out;
}
module.exports = { WALL, ROOM, SOLID, near, halls, masses, held, sizeOnly, wrong };
