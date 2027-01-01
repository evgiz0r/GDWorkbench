#!/usr/bin/env node
// node tools/mixlab.js [--fresh [id,id]] [--check] [--bare] [--out levels/x.gdlvl]      -> levels/gdlm_139_shapeshift.gdlvl + .planned.json
//
// GDLM 139 "Shapeshift" (Evgeni 2027-01-01: "more variety changes in the gameplay and structures, within the sections themselves. Some really special
// moments, and also ... changing actual game modes more often, inside sections"): four sections of one minute, each with a home mode, visits to
// other modes and one moment of its own, made by tools/mixplan.js. Song: unstable by mididucc (Newgrounds 1214150, CC BY-NC-SA), 180 BPM.
//   --fresh     plans everything again (~20 s) and keeps which seed each part took in specs/139_shapeshift.json; --fresh 1.2,3.0 = only those parts
//   --settle [n]  parts with a press that can be left out, a tight one or an unfair gate are planned again alone, up to n rounds; --turn k = with other seeds
//   --check     clears, presses that can be left out, timing windows, every gate fair (tools/transitions.js), unsteady hands in the flown parts
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { writeGdlvl, GD } = require("./io.js"), BP = require("../lib/beatplan.js"), MIX = require("./mixplan.js");
const ROOT = path.join(__dirname, ".."), SEEDS = process.env.MIXSEEDS || path.join(ROOT, "specs/139_shapeshift.json"), BASE = "gdlm_139_shapeshift", NAME = "GDLM 139 Shapeshift", SONG = 1214150, PERIOD = 0.333315, T0 = 0.05, FROM = 0.0538 + 4 * PERIOD - T0;   // level beat 0 = song beat 4: the drop is beat 32, the break 96, the second drop 128
const SECTIONS = [
  { name: "steps", home: "cube", from: 0.4, d: 0.2, parts: [["cube", 11.6, { rise: 2 }], ["ship", 10, { in: "off", rise: 0 }], ["cube", 10, { rise: 1 }]] },
  { name: "rails", home: "ball", from: 32, d: 0.4, parts: [["ball", 12, { in: "jump", rise: 0 }], ["wave", 10, { rise: 0 }], ["ball", 8, { rise: 2 }], ["ufo", 10, { in: "spring", rise: -1 }], ["weave", 14, { rise: 1 }], ["ball", 10, { in: "jump", rise: 0 }]] },
  { name: "void", home: "ship", from: 96, d: 0.3, parts: [["ship", 10, { in: "spring", rise: 1 }], ["glide", 12, { rise: 0 }], ["ship", 10, { in: "off", rise: -1 }]] },
  { name: "tower", home: "robot", from: 128, d: 0.5, parts: [["robot", 10, { in: "jump", rise: 1 }], ["swing", 12, { in: "off", rise: 0 }], ["robot", 8, { rise: 1 }], ["rocket", 12], ["spider", 10, { rise: -1 }], ["abyss", 12, { rise: 2 }]] }];
const END = 192, ROOM = { ms: { wave: 84, ship: 104, ufo: 100, swing: 136 }, slack: { swing: { reach: 55, slack: 18 }, wave: { reach: 34, slack: 10 }, ufo: { reach: 38, slack: 14 } }, decks: true }, SOLID = { thorns: { halls: true, stalk: 7, gap: 96, out: 26, deck: 200 }, guards: { past: 1 } };
function layout(o = {}) {
  const kept = fs.existsSync(SEEDS) ? JSON.parse(fs.readFileSync(SEEDS)).seeds : {}, seeds = o.fresh === true ? {} : { ...kept }; for (const id of [].concat(o.fresh && o.fresh !== true ? o.fresh : [])) delete seeds[id];
  const sections = SECTIONS.map((S, i) => ({ ...S, parts: S.parts.map(([w, n, a = {}], j) => [w, n, { ...a, seed: o.turn && o.turn[i + "." + j] || 0 }]) }));
  const L = MIX.plan({ PERIOD, T0, Y0: 300, row: 8, seed: 1, sections, seeds, log: o.log }); for (const q of L.parts) kept[q.id] = q.seed; if (o.fresh) fs.writeFileSync(SEEDS, JSON.stringify({ about: "GDLM 139: which seed each part of tools/mixlab.js took (section.part)", seeds: kept }, null, 1) + "\n");
  const P = L.P; P.ground([], END + 2.5, { base: 300, tail: 420 }); P.upTo(P.tickOf(END + 3));
  for (const q of L.parts) if (q.what === "ship" || q.what === "swing" || q.what === "ufo") P.halls.push({ x0: q.x0 + 200, x1: q.x1 - 150, reach: 150 });
  for (const p of P.pads) if (p.slide) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 });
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
const partAt = b => { for (const [i, S] of SECTIONS.entries()) { let t = S.from; for (const [j, q] of S.parts.entries()) { if (b < t + q[1] - 0.3) return i + "." + j; t += q[1]; } } return null; };
module.exports = { layout, build, check, SECTIONS, ROOM, SOLID, SONG, FROM, PERIOD, T0, END, NAME, BASE };
if (require.main === module) {
  const a = process.argv, arg = k => { const i = a.indexOf(k); return i > 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : null; }, fresh = a.includes("--fresh") ? (arg("--fresh") ? arg("--fresh").split(",") : true) : false, t = Date.now();
  let L; try { L = build({ fresh, log: fresh ? console.log : null }); } catch (e) { const m = /at beat ([\d.]+)/.exec(e.message); if (!m || !a.includes("--settle")) throw e; console.log(e.message); L = build({ fresh: [partAt(+m[1])], turn: { [partAt(+m[1])]: 7 + 10 * (+arg("--turn") || 0) } }); } console.log("planned in", ((Date.now() - t) / 1000).toFixed(1), "s, presses", L.events.filter(e => e.type === "press").length, "ends", L.P.beatNow().toFixed(1), "objects", L.objects.length, "guards", L.guards.length, "thorns", L.thorns.length);
  // --settle [n]: parts with a press that can be left out, a tight one or an unfair gate are planned again with other seeds, the rest stays
  const turn = {}, redo = bad => { console.log("-- again:", [...bad].join(" ")); for (const k of bad) turn[k] = (turn[k] || 0) + 1 + 10 * (+arg("--turn") || 0); try { L = build({ fresh: [...bad], turn, log: a.includes("-v") ? console.log : null }); } catch (e) { const m = /at beat ([\d.]+)/.exec(e.message), q = m && partAt(+m[1]); if (!q) throw e; console.log(e.message); redo([q]); } };
  if (a.includes("--settle")) for (let i = 0, n = +arg("--settle") || 6; i < n; i++) { const { bad } = check(L); bad.delete(undefined); if (!bad.size) break; redo(bad); }
  if (a.includes("--check") || a.includes("--settle")) check(L);
  const D = a.includes("--bare") || !fs.existsSync(path.join(__dirname, "mixlook.js")) ? L : require("./mixlook.js").dress(L), out = path.resolve(ROOT, arg("--out") || "levels/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG);
  const set = (h, k, v) => new RegExp("(^|,)" + k + ",").test(h) ? h.replace(new RegExp("(^|,)" + k + ",[^,]*"), "$1" + k + "," + v) : h + "," + k + "," + v, lv = { header: set(D.header, "kA13", FROM.toFixed(4)), objects: D.objects };
  fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, lv); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out), lv.objects.length, "objects");
}
