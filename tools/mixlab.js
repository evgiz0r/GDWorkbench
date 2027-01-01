#!/usr/bin/env node
// node tools/mixlab.js [--fresh [id,id]] [--check] [--bare] [--out levels/x.gdlvl]      -> levels/gdlm_139_shapeshift.gdlvl + .planned.json
//
// GDLM 139 "Shapeshift" (Evgeni 2027-01-01: "more variety changes in the gameplay and structures, within the sections themselves. Some really special
// moments, and also ... changing actual game modes more often, inside sections"): one minute in five sections, two without a change of
// mode, one with six, every change in mid-air, made by tools/mixplan.js. Song: unstable by mididucc (Newgrounds 1214150, CC BY-NC-SA), 180 BPM.
//   --fresh     plans everything again (~100 s) and keeps which seed each part took in specs/139_shapeshift.json; --fresh 1.2,3.0 = only those parts; --seed n = other heights
//   --check     clears, presses that can be left out, timing windows, every gate fair (tools/transitions.js), unsteady hands in the flown parts
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { writeGdlvl, GD } = require("./io.js"), BP = require("../lib/beatplan.js"), MIX = require("./mixplan.js");
const ROOT = path.join(__dirname, ".."), SEEDS = process.env.MIXSEEDS || path.join(ROOT, "specs/139_shapeshift.json"), BASE = "gdlm_139_shapeshift", NAME = "GDLM 139 Shapeshift", SONG = 1214150, PERIOD = 0.333315, T0 = 0.05, FROM = 0.0538 + 4 * PERIOD - T0;   // level beat 0 = song beat 4: the drop is beat 32, the break 96, the second drop 128
// how long a section is and how often it changes is not the same twice (Evgeni 2027-01-01: "sections that are shorter and without changes or longer with changes")
const SECTIONS = [
  { name: "steps", home: "cube", from: 2, d: 0.2, parts: [["cube", 14], ["cube", 16]] },
  { name: "rails", home: "ball", from: 32, d: 0.4, parts: [["ball", 11], ["wave", 9], ["cube", 6, { hops: true }], ["ship", 10], ["ball", 9], ["ufo", 9], ["cube", 10]] },
  { name: "void", home: "ship", from: 96, d: 0.3, parts: [["ship", 11], ["glide", 9], ["ship", 12]] },
  { name: "web", home: "spider", from: 128, d: 0.4, parts: [["spider", 20, { sway: 4, h: 16 }]] },
  { name: "tower", home: "robot", from: 148, d: 0.5, parts: [["robot", 9], ["swing", 10], ["rocket", 12], ["abyss", 13]] }];
const END = 192, ROOM = { ms: { wave: 84, ship: 104, ufo: 100, swing: 136 }, slack: { swing: { reach: 55, slack: 18 }, wave: { reach: 34, slack: 10 }, ufo: { reach: 38, slack: 14 } }, decks: true }, SOLID = { thorns: { halls: true, stalk: 7, gap: 96, out: 26, deck: 200 }, guards: { past: 1 } };
const halls = (P, parts) => { for (const q of parts) if (q.what === "ship" || q.what === "swing" || q.what === "ufo") P.halls.push({ x0: q.x0 + 200, x1: q.x1 - 150, reach: 150 }); for (const p of P.pads) if (p.slide) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 }); };
// (a last click before a gate decides where the next part begins: whether it can be left out shows once that part stands)
// what is wrong with the run so far, in its last two parts (the part before the new one can only be judged now): asked by the planner before it goes on
function wrong(P, parts) {
  const z = parts[parts.length - 1], h0 = P.halls.length, a = parts[Math.max(0, parts.length - 2)], from = Math.max(1, P.tickOf(a.b) - 30), T = P.path.length, out = []; halls(P, parts);
  try { const E = BP.edges(P, ROOM), S = BP.solids(GD, P, E, SOLID), v = BP.vet(GD, S.objects, P.header, P.events, { t0: P.t0, period: PERIOD, from, cap: 30 }); if (!v.clears) out.push("dies"); else { out.push(...v.skips.filter(b => !z.out || b < z.e - 3).map(b => "skip " + b), ...v.wins.filter(q => q.ms < (q.mode === "ship" || q.mode === "wave" ? 96 : 105)).map(q => "tight " + q.b));
      if (!out.length) { const w = GD.playWorld(GD.makeWorld(S.objects, P.header)), r = GD.run(w, P.events); out.push(...require("./transitions.js").routeChecks(GD, w, P.events, r.path, { at: t => t > from && t < T - 190 }).filter(q => q.fail).map(q => "gate " + q.t + " " + ["noinput", "held", "tap"].filter(k => q[k] && q[k].dies).join("+"))); } } }
  catch (e) { out.push("edges"); } P.halls.length = h0; return out;
}
function layout(o = {}) {
  const was = fs.existsSync(SEEDS) ? JSON.parse(fs.readFileSync(SEEDS)) : {}, kept = was.seeds || {}, seed = o.seed || was.seed || 1, seeds = o.fresh === true ? {} : { ...kept }; for (const id of [].concat(o.fresh && o.fresh !== true ? o.fresh : [])) delete seeds[id];
  const L = MIX.plan({ PERIOD, T0, row: 8, seed, sections: SECTIONS, seeds, log: o.log, debug: o.debug, vet: wrong }); for (const q of L.parts) kept[q.id] = q.seed; if (o.fresh) fs.writeFileSync(SEEDS, JSON.stringify({ about: "GDLM 139: which seed each part of tools/mixlab.js took (section.part). Made by --fresh; seed = the one for the heights", seed, seeds: kept }, null, 1) + "\n");
  const P = L.P; P.ground([], END + 2.5, { base: 300, tail: 420 }); P.upTo(P.tickOf(END + 3));
  halls(P, L.parts);
  return L;
}
function build(o = {}) { const L = layout(o), { P } = L, E = BP.edges(P, ROOM), S = BP.solids(GD, P, E, SOLID); return { ...L, E, ...S, objects: S.objects, header: P.header, events: P.events, end: P.path[P.path.length - 1] }; }
function check(L) {
  const { P } = L, w = GD.playWorld(GD.makeWorld(L.objects, L.header)), r = GD.run(w, L.events), id = b => (L.parts.find(q => b >= q.b - 0.3 && b < q.e - 0.3) || {}).id, v = BP.vet(GD, L.objects, L.header, L.events, { t0: P.t0, period: PERIOD }), bad = new Set(), beat = t => (t / 240 - P.t0) / PERIOD;
  console.log("clears", v.clears, v.why || "", v.died ? beat(v.died.tick).toFixed(1) : ""); if (!v.clears) { const b = beat(v.died.tick); bad.add(id(b)); return { bad }; }
  console.log("can be left out:", v.skips.map(b => (bad.add(id(b)), b + "/" + id(b))).join(" ") || "none"); const tight = v.wins.filter(q => q.ms < 105); console.log("under 105 ms:", tight.map(q => (bad.add(id(q.b)), `${q.b}${q.up ? "^" : ""}/${id(q.b)} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`)).join(", ") || "none");
  const gates = require("./transitions.js").routeChecks(GD, w, L.events, r.path).filter(q => q.fail); console.log("unfair gates:", gates.map(q => { const t = q.t ?? q.tick; const b = beat(typeof t === "number" && t < 200 ? t * 240 : t); bad.add(id(b)); return b.toFixed(1) + "/" + id(b) + " " + (q.what || "") + " " + ["noinput", "held", "tap"].filter(k => q[k] && q[k].dies).join("+"); }).join(", ") || "none");
  return { bad, v, gates };
}
module.exports = { layout, build, check, SECTIONS, ROOM, SOLID, SONG, FROM, PERIOD, T0, END, NAME, BASE };
if (require.main === module) {
  const a = process.argv, arg = k => { const i = a.indexOf(k); return i > 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : null; }, fresh = a.includes("--fresh") ? (arg("--fresh") ? arg("--fresh").split(",") : true) : false, t = Date.now();
  const L = build({ fresh, seed: +arg("--seed") || 0, log: fresh ? console.log : null }); console.log("planned in", ((Date.now() - t) / 1000).toFixed(1), "s, presses", L.events.filter(e => e.type === "press").length, "ends", L.P.beatNow().toFixed(1), "objects", L.objects.length, "guards", L.guards.length, "thorns", L.thorns.length);
  if (a.includes("--check")) check(L);
  const D = a.includes("--bare") || !fs.existsSync(path.join(__dirname, "mixlook.js")) ? L : require("./mixlook.js").dress(L), out = path.resolve(ROOT, arg("--out") || "levels/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG);
  const set = (h, k, v) => new RegExp("(^|,)" + k + ",").test(h) ? h.replace(new RegExp("(^|,)" + k + ",[^,]*"), "$1" + k + "," + v) : h + "," + k + "," + v, lv = { header: set(D.header, "kA13", FROM.toFixed(4)), objects: D.objects };
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, lv); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out), lv.objects.length, "objects");
}
