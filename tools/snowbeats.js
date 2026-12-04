// node tools/snowbeats.js <level.gdlvl> <planned.json> [--bpm 89.99 --t0 0.3656 --div 2]
//   -- each input of a route against the song's beat grid, per mode (Evgeni 2026-12-04, Snow Games: "the flying doesnt really have to
//   beat with the song; the waving should have the beats in the obvious locations"): ms to the nearest 1/div beat, and the share on it.
"use strict";
const fs = require("fs"), { GD, readGdlvl } = require("./io.js");
const a = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
function report(level, events, o = {}) { const P = 60 / (o.bpm || 89.99), t0 = o.t0 == null ? 0.3656 : o.t0, g = P / (o.div || 2);
  const r = GD.run(GD.makeWorld(level.objects, level.header), events), by = {};
  for (const e of events) { const q = r.path[Math.min(r.path.length - 1, e.tick)], t = e.tick / 240, k = Math.round((t - t0) / g), d = (t - (t0 + k * g)) * 1000;
    (by[q.mode] = by[q.mode] || []).push({ t, type: e.type, d }); }
  return by; }
if (require.main === module) { const lv = readGdlvl(process.argv[2]).level, j = JSON.parse(fs.readFileSync(process.argv[3], "utf8")), ev = (j.events || j).slice().sort((p, q) => p.tick - q.tick);
  const by = report(lv, ev, { bpm: a("--bpm", 89.99), t0: a("--t0", 0.3656), div: a("--div", 2) });
  for (const m in by) { const L = by[m], on = L.filter(q => Math.abs(q.d) <= 40).length;
    console.log(m + ": " + L.length + " inputs, " + on + " within 40 ms of a half beat; " + L.map(q => q.type[0] + q.t.toFixed(2) + "(" + Math.round(q.d) + ")").join(" ")); } }
module.exports = { report };
