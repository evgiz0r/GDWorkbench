// node tools/nightruns.js [level.gdlvl] [--out levels/lab/night_runs]
// The GD test of a finished level with a plan (Night Slalom first): run files for the probe mod (`probe.js play file:<level> --events
// <file>`): .1 the route with screenshots at every gate and every 2.5 s, .2 every press a little early, .3 every press a little late, .4 the button held
// through each mode gate. Each run carries what our sim says, so a different end in GD is a finding. The early / late shift is the largest
// up to 10 ticks (42 ms) with which the sim still clears. --shots 2.1,5.3 = screenshots at just these seconds.
"use strict";
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js");
const args = process.argv.slice(2), at = args.indexOf("--shots") >= 0 ? args.splice(args.indexOf("--shots"), 2)[1].split(",").map(t => Math.round(+t * 60) * 4) : [], oi = args.indexOf("--out"), dir = oi >= 0 ? args[oi + 1] : path.join(__dirname, "..", "levels", "lab", "night_runs");
const file = args.find((a, i) => /\.gdlvl$/.test(a) && i !== oi + 1) || path.join(__dirname, "..", "levels", "gdlm_121_night_slalom.gdlvl");
const level = GD.parseLevel(readGdlvl(file).levelStr), E = JSON.parse(fs.readFileSync(file.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events, w = GD.makeWorld(level.objects, level.header);
const say = events => { const r = GD.run(w, events); return r.done ? "clears" : "dies at " + (r.path.length / 240).toFixed(2) + " s"; };
const route = GD.run(w, E).path, gates = []; route.forEach((q, i) => { if (i && q.mode !== route[i - 1].mode) gates.push(i); });
const shift = d => { for (let k = 10; k > 0; k--) { const ev = E.map(e => ({ ...e, tick: e.tick + d * k })); if (GD.run(w, ev).done) return { name: `every press ${Math.round(k / 0.24)} ms ${d < 0 ? "early" : "late"}`, sim: "clears", events: ev }; } return null; };
const held = g => { const a = g - 96, b = g + 96, before = E.filter(e => e.tick < a), l = before[before.length - 1], ev = before.concat(l && l.type === "press" ? [] : [{ tick: a, type: "press" }], [{ tick: b, type: "release" }]);
  let rest = E.filter(e => e.tick > b); if (rest[0] && rest[0].type === "release") rest = rest.slice(1); const events = ev.concat(rest); return { name: `held ${(a / 240).toFixed(1)}-${(b / 240).toFixed(1)} s`, sim: say(events), events }; };
const shots = at.length ? at : [...new Set(gates.flatMap(g => [g + 24, g + 240]).concat([route.length - 1000, route.length - 400], Array.from({ length: Math.floor(route.length / 600) }, (_, i) => 480 + i * 600)).map(t => Math.round(t / 4) * 4))].filter(t => t < route.length - 60).sort((a, b) => a - b);
const base = path.join(dir, "night"); fs.mkdirSync(dir, { recursive: true });
const put = (n, o) => { fs.writeFileSync(`${base}.${n}.json`, JSON.stringify(o)); for (const r of o.runs) console.log(`${n}  ${r.name}: the sim ${r.sim}`); };
put(1, { watch: { groups: [], every: 24, shots }, runs: [{ name: "route", sim: say(E), events: E }] });
[-1, 1].forEach((d, i) => { const r = shift(d); if (r) put(2 + i, { runs: [r] }); else console.log(2 + i, "no shift clears"); });
// the probe quits at the first clear: the holds that die share file .4, with one that clears as the last run; every other clearing hold gets its own file
const holds = gates.slice(0, -1).map(held), live = holds.filter(r => r.sim === "clears"), dead = holds.filter(r => r.sim !== "clears");
put(4, { runs: dead.concat(live.slice(0, 1)) }); live.slice(1).forEach((r, i) => put(5 + i, { runs: [r] }));
