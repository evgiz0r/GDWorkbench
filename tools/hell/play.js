#!/usr/bin/env node
// node tools/hell/play.js [--fresh [id,id]] [--seed n] [--check]      plans the play of GDLM 143, the whole Hellgate song (HELLGATE.md "From nothing, 2027-01-02")
//
// Evgeni 2027-01-02: "go for the full level again, and with all the latest shit we learned, transitions inside sections, much more vibrant, hellish theme
// according to the music. In a way we are traveling through hell ... I don't want to reuse the things we had". So: thirteen places cut on the song, each
// planned click by click by tools/mixplan.js (every change of mode hangs in mid-air, no joins), and not one of them changes as often as the next.
// Level time = song time (kA13 0); beat b = T0 + b * PERIOD. The seeds each part took are kept in specs/143_hellgate.json.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), MIX = require("../mixplan.js");
const ROOT = path.join(__dirname, "../.."), SEEDS = process.env.HELLSEEDS || path.join(ROOT, "specs/143_hellgate.json"), BASE = "gdlm_143_hellgate", NAME = "GDLM 143 Hellgate", SONG = 343707, PERIOD = 0.413759, T0 = 1.101;
// the song (beats): 16 the low lead comes in, 68 the first boom, 100 the drop, 132 the main drop, 171 voices, 227 calm melody, 288 silence, 300 playful,
// 360 the drums stop, 392 the build, 457 THE BANG, 500 the melody goes home, 552 the last hit
const SECTIONS = [
  { name: "gate", home: "cube", from: 0, d: 0.1, parts: [["cube", 16, { rise: 1 }]] },
  { name: "river", home: "ship", from: 16, d: 0.15, parts: [["ship", 13], ["cube", 16], ["ball", 11], ["wave", 12]] },
  { name: "bones", home: "robot", from: 68, d: 0.3, parts: [["robot", 16], ["spider", 16, { sway: 3, h: 14 }]] },
  { name: "forge", home: "cube", from: 100, d: 0.4, parts: [["cube", 14, { speed: "2x" }], ["ship", 10], ["ball", 8]] },
  { name: "city", home: "wave", from: 132, d: 0.45, parts: [["wave", 10], ["cube", 6, { hops: true }], ["ship", 9], ["robot", 14]] },
  { name: "storm", home: "swing", from: 171, d: 0.3, parts: [["swing", 18, { speed: "1x", h: 15, f: 8 }], ["glide", 9], ["ship", 12], ["ufo", 9], ["cube", 8]] },
  { name: "ice", home: "ball", from: 227, d: 0.35, parts: [["ball", 21], ["cube", 12], ["spider", 18, { sway: 4, h: 15 }], ["cube", 10]] },
  { name: "dark", home: "cube", from: 288, d: 0.2, parts: [["abyss", 12]] },
  { name: "fair", home: "cube", from: 300, d: 0.4, parts: [["cube", 18], ["ball", 12], ["ship", 10], ["spider", 12], ["cube", 8]] },
  { name: "volcano", home: "swing", from: 360, d: 0.35, parts: [["swing", 18, { h: 15 }], ["robot", 14]] },
  { name: "climb", home: "cube", from: 392, d: 0.45, parts: [["cube", 12], ["rocket", 12], ["ship", 10], ["ball", 11, { speed: "2x" }], ["wave", 12], ["cube", 8]] },
  { name: "bang", home: "ship", from: 457, d: 0.55, parts: [["ship", 12, { speed: "3x" }], ["cube", 11], ["wave", 12, { speed: "2x" }], ["ball", 8]] },
  { name: "home", home: "cube", from: 500, d: 0.3, parts: [["cube", 21, { speed: "1x" }], ["ship", 12], ["cube", 17]] }];
const END = 550, ROOM = { ms: { wave: 84, ship: 104, ufo: 100, swing: 170 }, slack: { swing: { reach: 60, slack: 32 }, wave: { reach: 26, slack: 3 }, ship: { reach: 36, slack: 6 }, ufo: { reach: 38, slack: 14 } }, decks: true }, SOLID = { thorns: { halls: true, stalk: 7, gap: 66, out: 12, clear: 4, deck: 200 }, guards: { past: 1 } };
const halls = (P, parts) => { for (const q of parts) if (["ship", "swing", "ufo"].includes(q.what)) P.halls.push({ x0: q.x0 + 200, x1: q.x1 - 150, reach: 150 }); for (const p of P.pads) if (p.slide) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 }); };
// the button held down for good from just before a click, on foot: where that plays five of the next clicks for him (the edges stand, the saws against it too)
function held(w, P, from) {
  const E = P.events, pr = E.filter(e => e.type === "press").map(e => e.tick), q = GD.startState(w), out = []; let j = 0, h = false;
  while (!q.dead && !q.done && q.tick < P.path.length) { const t = q.tick, k = t > from ? pr.findIndex(u => u >= t && u - t <= 20 && (u - t) % 20 === 0) : -1; let p = false; while (j < E.length && E[j].tick === t) { h = E[j].type === "press"; p = h; j++; }
    if (k >= 0 && ["cube", "robot", "ball", "spider"].includes(q.mode)) { const end = pr[k + 5], s = GD.cloneState(q); if (end) { let first = true; while (!s.dead && !s.done && s.tick <= end) { GD.step(w, s, { press: first, held: true }); first = false; } if (s.tick > end) { out.push("held from " + ((t / 240 - P.t0) / PERIOD).toFixed(1)); break; } } }
    GD.step(w, q, { press: p, held: h }); }
  return out;
}
// what is wrong with the run so far, in its last two parts: asked by the planner before it goes on
function wrong(P, parts) {
  const z = parts[parts.length - 1], h0 = P.halls.length, a = parts[Math.max(0, parts.length - 2)], from = Math.max(1, P.tickOf(a.b) - 30), T = P.path.length, out = []; halls(P, parts);
  try { const E = BP.edges(P, ROOM), S = BP.solids(GD, P, E, { ...SOLID, guards: { ...SOLID.guards, from: from - 240 } }), v = BP.vet(GD, S.objects, P.header, P.events, { t0: P.t0, period: PERIOD, from, cap: 30 }); if (!v.clears) out.push("dies"); else { out.push(...v.skips.filter(b => !z.out || b < z.e - 3).map(b => "skip " + b), ...v.wins.filter(q => q.ms < (q.mode === "ship" || q.mode === "wave" ? 96 : 105)).map(q => `tight ${q.b}:${q.ms}`));
      if (!out.length) { const w = GD.playWorld(GD.makeWorld(S.objects, P.header)), r = GD.run(w, P.events); out.push(...require("../transitions.js").routeChecks(GD, w, P.events, r.path, { at: t => t > from && t < T - 190 }).filter(q => q.fail).map(q => "gate " + q.t + " " + ["noinput", "held", "tap"].filter(k => q[k] && q[k].dies).join("+")), ...held(w, P, from)); } } }
  catch (e) { out.push("edges"); } P.halls.length = h0; return out;
}
function layout(o = {}) {
  const was = fs.existsSync(SEEDS) ? JSON.parse(fs.readFileSync(SEEDS)) : {}, kept = was.seeds || {}, seed = o.seed || was.seed || 1, seeds = o.fresh === true ? {} : { ...kept }; for (const id of [].concat(o.fresh && o.fresh !== true ? o.fresh : [])) delete seeds[id];
  const save = parts => { for (const q of parts) kept[q.id] = q.seed; fs.writeFileSync(SEEDS, JSON.stringify({ about: "GDLM 143: which seed each part of tools/hell/play.js took (section.part). Made by --fresh; seed = the one for the heights", seed, seeds: kept }, null, 1) + "\n"); };
  const L = MIX.plan({ PERIOD, T0, row: 8, novel: 0.5, deep: true, seed, sections: o.only ? SECTIONS.slice(0, o.only) : SECTIONS, seeds, log: o.log, debug: o.debug, vet: (P, parts) => { const bad = wrong(P, parts); if (!bad.length && o.fresh) save(parts.slice(0, -1)); return bad; } }); if (o.fresh) save(L.parts);
  const P = L.P, e = o.only ? L.parts[L.parts.length - 1].e : END; P.ground([], e + 2.5, { base: 300, tail: 420 }); P.upTo(P.tickOf(e + 3));
  halls(P, L.parts); return L;
}
function build(o = {}) { const L = layout(o), { P } = L, E = BP.edges(P, ROOM), S = BP.solids(GD, P, E, SOLID); return { ...L, E, ...S, objects: S.objects, header: P.header, events: P.events, end: P.path[P.path.length - 1] }; }
function check(L) {
  const { P } = L, w = GD.playWorld(GD.makeWorld(L.objects, L.header)), r = GD.run(w, L.events), id = b => (L.parts.find(q => b >= q.b - 0.3 && b < q.e - 0.3) || {}).id, v = BP.vet(GD, L.objects, L.header, L.events, { t0: P.t0, period: PERIOD }), beat = t => (t / 240 - P.t0) / PERIOD;
  console.log("clears", v.clears, v.why || "", v.died ? beat(v.died.tick).toFixed(1) : ""); if (!v.clears) return { v };
  console.log("can be left out:", v.skips.map(b => b + "/" + id(b)).join(" ") || "none"); const tight = v.wins.filter(q => q.ms < 105); console.log("under 105 ms:", tight.map(q => `${q.b}${q.up ? "^" : ""}/${id(q.b)} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ") || "none");
  const gates = require("../transitions.js").routeChecks(GD, w, L.events, r.path).filter(q => q.fail); console.log("unfair gates:", gates.map(q => { const t = q.t ?? q.tick, b = beat(typeof t === "number" && t < 400 ? t * 240 : t); return b.toFixed(1) + "/" + id(b) + " " + ["noinput", "held", "tap"].filter(k => q[k] && q[k].dies).join("+"); }).join(", ") || "none");
  return { v, gates };
}
module.exports = { layout, build, check, held, SECTIONS, ROOM, SOLID, SONG, PERIOD, T0, END, NAME, BASE };
if (require.main === module) {
  const a = process.argv, arg = k => { const i = a.indexOf(k); return i > 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : null; }, fresh = a.includes("--fresh") ? (arg("--fresh") ? arg("--fresh").split(",") : true) : false, t = Date.now();
  const L = build({ fresh, seed: +arg("--seed") || 0, only: +arg("--only") || 0, log: fresh ? (a.includes("--debug") ? 2 : 1) : 0 }); console.log("planned in", ((Date.now() - t) / 1000).toFixed(1), "s, presses", L.events.filter(e => e.type === "press").length, "ends", L.P.beatNow().toFixed(1), "x", Math.round(L.end.x), "objects", L.objects.length, "guards", L.guards.length, "thorns", L.thorns.length);
  if (a.includes("--check")) check(L);
}
