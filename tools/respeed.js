// node tools/respeed.js <layout.json | level.gdlvl> <0.5x|1x|2x|3x|4x> <out.json | out.gdlvl> [--events plan.json]
//   -- the same layout at another start speed (header kA4), its route re-planned from the old presses by where they happened
//   (player x at each press / release, tools/seedsolve.js repairs only where they die). Evgeni 2026-12-04 on Snow Games:
//   "playing on 0.5speed ... would feel smoother": his layout at 0.5x died 40% in on his own presses moved in time; by place,
//   2 repairs and it clears. In: a layout doc ({level, events}: the editor's db "layouts" / "lpwork") or a .gdlvl + --events.
//   Out: .json = a layouts doc (level, events, at, name) ready for ArtifactData set; .gdlvl = the level + <out>.planned.json.
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), { GD, readGdlvl, writeGdlvl } = require("./io.js"), SS = require("./seedsolve.js");
const KA4 = { "0.5x": 1, "1x": 0, "2x": 2, "3x": 3, "4x": 4 };
function respeed(level, events, speed) {
  const r1 = GD.run(GD.makeWorld(level.objects, level.header), events), seeds = []; let cur = null;
  for (const e of events) { const q = r1.path[Math.min(r1.path.length - 1, e.tick)]; if (e.type === "press") cur = { x: q.x }; else if (cur) { cur.x1 = q.x; seeds.push(cur); cur = null; } }
  if (cur) seeds.push(cur);
  const header = /kA4,\d+/.test(level.header) ? level.header.replace(/kA4,\d+/, "kA4," + KA4[speed]) : level.header + ",kA4," + KA4[speed];
  const lv = { header, objects: level.objects }, w = GD.makeWorld(lv.objects, header), s = SS.solveSeeded(w, seeds, { maxRepairs: 60 }), r = GD.run(w, s.events || []);
  return { level: lv, events: s.events || [], done: r.done, x: r.path[r.path.length - 1].x, secs: r.path.length / 240, repairs: s.repairs, was: r1.path.length / 240 };
}
if (require.main === module) {
  const [, , inp, speed, out] = process.argv, ia = process.argv.indexOf("--events");
  if (!(speed in KA4)) throw new Error("speed: " + Object.keys(KA4).join(" | "));
  let level, events, doc = null;
  if (/\.json$/.test(inp)) { const j = JSON.parse(fs.readFileSync(inp, "utf8")); doc = j.data || j; level = GD.parseLevel(doc.level); events = typeof doc.events === "string" ? JSON.parse(doc.events) : doc.events; events = events.events || events; }
  else { level = readGdlvl(inp).level; const e = JSON.parse(fs.readFileSync(process.argv[ia + 1], "utf8")); events = e.events || e; }
  const R = respeed(level, events.slice().sort((a, b) => a.tick - b.tick), speed);
  console.log(speed + ": clears " + R.done + " (x " + Math.round(R.x) + "), " + R.secs.toFixed(1) + " s (was " + R.was.toFixed(1) + " s), repairs " + R.repairs);
  if (/\.json$/.test(out)) fs.writeFileSync(out, JSON.stringify(Object.assign({}, doc || {}, { level: GD.serializeLevel ? GD.serializeLevel(R.level) : null, events: R.events, at: new Date().toISOString() })));
  else { writeGdlvl(out, GD.newRecord("GDLM Snow Games", ""), R.level); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: R.events })); }
}
module.exports = { respeed };
