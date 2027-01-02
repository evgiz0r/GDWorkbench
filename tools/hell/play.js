#!/usr/bin/env node
// node tools/hell/play.js [--fresh [id,id]] [--seed n] [--check]      plans the play of GDLM 143, the whole Hellgate song (HELLGATE.md "From nothing, 2027-01-02")
//
// Evgeni 2027-01-02: "go for the full level again, and with all the latest shit we learned, transitions inside sections, much more vibrant, hellish theme
// according to the music. In a way we are traveling through hell ... I don't want to reuse the things we had". So: thirteen places cut on the song, each
// planned click by click by tools/mixplan.js (every change of mode hangs in mid-air, no joins), and not one of them changes as often as the next.
// Level time = song time (kA13 0); beat b = T0 + b * PERIOD. The seeds each part took are kept in specs/143_hellgate.json.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), MIX = require("../mixplan.js"), SAFE = require("../mixsafe.js");
const ROOT = path.join(__dirname, "../.."), SEEDS = process.env.HELLSEEDS || path.join(ROOT, "specs/143_hellgate.json"), BASE = "gdlm_143_hellgate", NAME = "GDLM 143 Hellgate", SONG = 343707, PERIOD = 0.413759, T0 = 1.101;
// the song (beats): 16 the low lead comes in, 68 the first boom, 100 the drop, 132 the main drop, 171 voices, 227 calm melody, 288 silence, 300 playful,
// 360 the drums stop, 392 the build, 457 THE BANG, 500 the melody goes home, 552 the last hit
// Round two (Evgeni 2027-01-02 on the first one: "we changed the background deco, but the gameplay itself is pretty similar across all sections", "way too open in most times", "more
// claustrophobic, open, zoom in, zoom out", "I like those transitioning orbs ... dashes, inside the flying, jumping into them"): every place has its own way of playing. space = how
// near the walls come on foot (vast, low, tight), figs = what a flight is made of (tools/mixplan.js FIGURES), like = the moves this place is about, mass = its ledges are towers
// that stand in the rock, zoom = near in a passage, far in the open. The flights are cut by short hops from orb to orb.
const V = { space: "vast", mass: true, zoom: 0.66 }, T = { space: "tight", zoom: 0.98 }, HOP = { hops: true, zoom: 0.84 };
const SECTIONS = [
  // the gate: up the steps of a ruin, towers under him
  { name: "gate", home: "cube", from: 0, d: 0.1, parts: [["cube", 16, { rise: 1, wait: 1.7, space: "low", mass: true, like: { jump: 2, fall: 0.3 } }]] },
  // the river: down onto landing stages, through a culvert, and out over the wide water
  { name: "river", home: "ship", from: 16, d: 0.15, parts: [["ship", 13, { figs: ["deck", "cave"], zoom: 0.72 }], ["cube", 6, HOP], ["ball", 11, { ...T }], ["cube", 11, { ...V, like: { fall: 4, pad: 3 } }], ["wave", 11, { figs: ["tunnel"], zoom: 0.95 }]] },
  // the bones: long leaps from rib to rib, then quick through the spine
  { name: "bones", home: "robot", from: 68, d: 0.3, parts: [["robot", 16, { ...V, like: { jump: 3, spikes: 0.3 } }], ["spider", 16, { ...T, sway: 2, h: 12, zoom: 0.9 }]] },
  // the forge: thrown by pads under a low roof, a pipe, back and forth between the plates
  { name: "forge", home: "cube", from: 100, d: 0.4, parts: [["cube", 14, { speed: "2x", ...T, like: { pad: 2.5, spikes: 2, dash: 0.3 } }], ["ship", 10, { figs: ["tunnel"], zoom: 1.02 }], ["ball", 8, { ...T, fast: true }]] },
  // the city: between the towers, roof to roof, and down into the streets
  { name: "city", home: "wave", from: 132, d: 0.45, parts: [["wave", 10, { figs: ["cave"], zoom: 0.72 }], ["cube", 6, HOP], ["robot", 13, { ...V, like: { jump: 2, over: 2 } }], ["ship", 10, { figs: ["slalom"], zoom: 0.84 }]] },
  // the storm: nothing to stand on for a long time
  { name: "storm", home: "swing", from: 171, d: 0.3, parts: [["swing", 12, { speed: "1x", figs: ["cave"], zoom: 0.68 }], ["glide", 9], ["ship", 10, { figs: ["shaft"], zoom: 0.9 }], ["cube", 6, HOP], ["ufo", 10, { figs: ["ladder"], zoom: 0.9 }], ["cube", 9, { space: "low", mass: true }]] },
  // the ice: small in the cracks, long slides of sight outside
  { name: "ice", home: "ball", from: 227, d: 0.35, parts: [["ball", 13, { ...V, mass: false, h: 14 }], ["cube", 12, { ...T, mini: true, zoom: 1.1, like: { over: 0.05 } }], ["spider", 14, { sway: 4, h: 15, space: "low" }], ["swing", 11, { figs: ["tunnel"], zoom: 0.95 }], ["cube", 11, { ...V, like: { dash: 5, yellow: 2 } }]] },
  { name: "dark", home: "cube", from: 288, d: 0.2, parts: [["abyss", 12]] },
  // the fair: everything throws him about
  { name: "fair", home: "cube", from: 300, d: 0.4, parts: [["cube", 14, { ...V, like: { pad: 3, yellow: 2, jump: 0.7 } }], ["ball", 12, { ...T, fast: true }], ["ufo", 9, { figs: ["cave"], zoom: 0.74 }], ["cube", 6, HOP], ["ball", 10, { ...T, mini: true, zoom: 1.1 }], ["cube", 9, { space: "low", like: { spikes: 3 } }]] },
  // the volcano: down the throat of it, and along the lava
  { name: "volcano", home: "swing", from: 360, d: 0.35, parts: [["swing", 11, { lift: true, figs: ["shaft", "cave"], zoom: 0.76 }], ["cube", 6, HOP], ["robot", 15, { ...T, like: { spikes: 3, jump: 1.5 } }]] },
  // the climb: up, and faster
  { name: "climb", home: "cube", from: 392, d: 0.45, parts: [["cube", 10, { ...T, rise: 4, like: { jump: 2, yellow: 2 } }], ["rocket", 12], ["ship", 10, { lift: true, figs: ["shaft"], zoom: 0.9 }], ["ball", 11, { speed: "2x", ...T, fast: true }], ["wave", 12, { h: 19, figs: ["tunnel"], zoom: 0.84 }], ["cube", 10, { space: "low", like: { yellow: 3, red: 2 } }]] },
  { name: "bang", home: "ship", from: 457, d: 0.55, parts: [["ship", 12, { speed: "3x", lift: true, figs: ["cave"], zoom: 0.66 }], ["cube", 11, { ...V }], ["wave", 12, { speed: "2x", lift: true, figs: ["slalom"], zoom: 0.8 }], ["ball", 8, { ...T }]] },
  { name: "home", home: "cube", from: 500, d: 0.3, parts: [["cube", 15, { speed: "1x", ...V, like: { jump: 2, pad: 2 } }], ["ship", 12, { lift: true, figs: ["slalom", "shaft"], zoom: 0.78 }], ["cube", 6, HOP], ["robot", 17, { space: "low", mass: true }]] }];
for (const S of SECTIONS) { const i = SECTIONS.indexOf(S), n = S.parts.reduce((s, q) => s + q[1], 0), to = (SECTIONS[i + 1] || { from: 550 }).from; if (S.from + n !== to) throw new Error(S.name + " is " + n + " beats long, not " + (to - S.from)); }
const END = 550, { ROOM, SOLID, near, halls, masses, held, sizeOnly } = SAFE, wrong = (P, parts) => SAFE.wrong(P, parts);
function layout(o = {}) {
  const was = fs.existsSync(SEEDS) ? JSON.parse(fs.readFileSync(SEEDS)) : {}, kept = was.seeds || {}, seed = o.seed || was.seed || 1, seeds = o.fresh === true ? {} : { ...kept }; for (const id of [].concat(o.fresh && o.fresh !== true ? o.fresh : [])) delete seeds[id];
  const save = parts => { for (const q of parts) kept[q.id] = q.seed; fs.writeFileSync(SEEDS, JSON.stringify({ about: "GDLM 143: which seed each part of tools/hell/play.js took (section.part). Made by --fresh; seed = the one for the heights", seed, seeds: kept }, null, 1) + "\n"); };
  const L = MIX.plan({ PERIOD, T0, row: 8, novel: 0.5, deep: true, seed, sections: o.only ? SECTIONS.slice(0, o.only) : SECTIONS, seeds, log: o.log, debug: o.debug, vet: (P, parts) => { const bad = wrong(P, parts); if (!bad.length && o.fresh) save(parts.slice(0, -1)); return bad; } }); if (o.fresh) save(L.parts);
  const P = L.P, e = o.only ? L.parts[L.parts.length - 1].e : END; P.ground([], e + 2.5, { base: 300, tail: 420 }); P.upTo(P.tickOf(e + 3));
  halls(P, L.parts); return L;
}
function build(o = {}) { const L = layout(o), { P } = L, E = BP.edges(P, ROOM); masses(P, L.parts, E); BP.straight(E, SAFE.WALL); const S = BP.solids(GD, P, E, SOLID); return { ...L, E, ...S, objects: S.objects, header: P.header, events: P.events, end: P.path[P.path.length - 1] }; }
function check(L) {
  const { P } = L, w = GD.playWorld(GD.makeWorld(L.objects, L.header)), r = GD.run(w, L.events), id = b => (L.parts.find(q => b >= q.b - 0.3 && b < q.e - 0.3) || {}).id, v = BP.vet(GD, L.objects, L.header, L.events, { t0: P.t0, period: PERIOD, near: near(P) }), beat = t => (t / 240 - P.t0) / PERIOD;
  console.log("clears", v.clears, v.why || "", v.died ? beat(v.died.tick).toFixed(1) : ""); if (!v.clears) return { v };
  console.log("can be left out:", v.skips.map(b => b + "/" + id(b)).join(" ") || "none"); const tight = v.wins.filter(q => q.ms < 105); console.log("under 105 ms:", tight.map(q => `${q.b}${q.up ? "^" : ""}/${id(q.b)} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ") || "none");
  const gates = require("../transitions.js").routeChecks(GD, w, L.events, r.path).filter(q => q.fail && !sizeOnly(q)); console.log("unfair gates:", gates.map(q => { const t = q.t ?? q.tick, b = beat(typeof t === "number" && t < 400 ? t * 240 : t); return b.toFixed(1) + "/" + id(b) + " " + ["noinput", "held", "tap"].filter(k => q[k] && q[k].dies).join("+"); }).join(", ") || "none");
  return { v, gates };
}
module.exports = { sizeOnly, near, layout, build, check, wrong, masses, held, SECTIONS, ROOM, SOLID, SONG, PERIOD, T0, END, NAME, BASE };
if (require.main === module) {
  const a = process.argv, arg = k => { const i = a.indexOf(k); return i > 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : null; }, fresh = a.includes("--fresh") ? (arg("--fresh") ? arg("--fresh").split(",") : true) : false, t = Date.now();
  const L = build({ fresh, seed: +arg("--seed") || 0, only: +arg("--only") || 0, log: fresh ? (a.includes("--debug") ? 2 : 1) : 0 }); console.log("planned in", ((Date.now() - t) / 1000).toFixed(1), "s, presses", L.events.filter(e => e.type === "press").length, "ends", L.P.beatNow().toFixed(1), "x", Math.round(L.end.x), "objects", L.objects.length, "guards", L.guards.length, "thorns", L.thorns.length);
  if (a.includes("--check")) check(L);
}
