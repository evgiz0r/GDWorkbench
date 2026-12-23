// tools/lookdemo.js -- the looks demo: one bare level (levels/lab/looks_stage.gdlvl, a Hellgate 1:34 layout with its deco taken off) with
// a different look of tools/looks/ from every section on, so all of them can be seen while playing.
// usage: node tools/lookdemo.js [--plan 0:clockwork,6.37:papercut,...] [--second] [--out levels/lab/gdlm_looks_demo.gdlvl] [--signs]
//        --signs = each look's name on a sign as it starts, --second = every look in its second colours. Look at it: node tools/wbshots.js <out> --route <out .route.json> --at ...
"use strict";
const fs = require("fs"), path = require("path"), io = require("./io.js"), { GD } = io, LD = require("./lookdress.js"), KIT = require("./looks/kit.js");
const ROOT = path.join(__dirname, ".."), STAGE = path.join(ROOT, "levels/lab/looks_stage.gdlvl"), TPS = 240;
// on the bars of the stage's song (145.01 bpm), at its mode changes and once inside every long mode
const PLAN = "0:clockwork,6.37:papercut,13.37:geode,20.1:tiles,26.85:synth,33.5:glass,40.16:tanks,46.8:mainboard,53.4:city,60:domino,65.92:magma,75.83:canopy,81.3:shoji,86.83:blueprint";
const TITLE = { clockwork: "Clockwork", papercut: "Paper", geode: "Crystal", tiles: "Tiles", synth: "Synth", glass: "Glass", tanks: "Water", mainboard: "Circuit", city: "City", domino: "Domino", magma: "Magma", canopy: "Forest", shoji: "Ink", blueprint: "Blueprint" };
const GRID = { t0: 1.101, bpm: 145.0119514 }, OFFSET = 1.101, END = 95;   // the play is over at 93.7 s: the last roof stops soon after

function build(o = {}) {
  const R = io.readGdlvl(STAGE), level = R.level, events = JSON.parse(fs.readFileSync(STAGE.replace(".gdlvl", ".route.json"), "utf8")).events;
  const plan = (o.plan || PLAN).split(",").map(q => { const [t, look, pal] = q.split(":"); return { t: +t, look, palette: +(pal || (o.second ? 1 : 0)) }; });
  const p0 = GD.run(GD.makeWorld(level.objects, level.header), events).path, xEnd = p0[Math.round(END * TPS)].x;
  level.objects = level.objects.filter(q => q.x < xEnd);
  const at = LD.atTimes(GD, level, events, plan.map(q => q.t)), sections = plan.map((q, i) => ({ x0: at[i].x0, look: q.look, palette: q.palette }));
  const r = KIT.dress(level, Object.assign({ GD, events, sections }, LD.beatsOf({ grid: GRID, offset: OFFSET }, 100)));
  for (const q of r.objects) level.objects.push(q); level.header = r.header;
  const notes = r.notes.slice(); let signs = null;
  if (o.signs) { signs = require("./gatesigns.js").apply(level, events, { gateSigns: plan.map(q => ({ t: Math.max(1.2, q.t), text: TITLE[q.look] || q.look })) }); notes.push(...signs.notes); }
  // the end sign: over the empty room after the last spike, where the player is on the last roof
  const SIG = require("./signature.js"), tEnd = END - 0.02, sopts = { col: 0, floorY: 0 }, near = (l, v) => { let b = 0; for (let i = 0; i < l.length; i++) if (Math.abs(l[i].x - v) < Math.abs(l[b].x - v)) b = i; return b / TPS; };
  level.header = SIG.header(level.header, sopts);
  level.objects.push(...SIG.overlay(Object.assign({}, sopts, { endX: p0[Math.round(tEnd * TPS)].x, xOfT: t => p0[Math.round(t * TPS)].x, tOfX: x => near(p0, x), secs: 0.9, scale: 0.7, dx: -30, cam: p0[Math.round(tEnd * TPS)].y - 160, top: 110 })));
  notes.push(...LD.finish(level));
  const run = GD.run(GD.makeWorld(level.objects, level.header), events);
  GD.setField(R.rec, "k2", "s", "GDLM looks demo");
  return { rec: R.rec, level, events, notes, groups: r.groups, channels: r.channels, secs: (run.path || run).length / TPS, done: run.done, why: run.why };
}
module.exports = { build, PLAN, TITLE, STAGE };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, out = opt("--out") || path.join(ROOT, "levels/lab/gdlm_looks_demo.gdlvl");
  const d = build({ plan: opt("--plan"), second: a.includes("--second"), signs: a.includes("--signs") });
  io.writeGdlvl(out, d.rec, d.level); fs.writeFileSync(out.replace(/\.gdlvl$/, ".route.json"), JSON.stringify({ events: d.events }));
  for (const n of d.notes) console.log("  " + n);
  console.log(`${path.relative(process.cwd(), out)}: ${d.level.objects.length} objects, groups to ${d.groups}, colours to ${d.channels}, ends at ${d.secs.toFixed(2)} s, ${d.done ? "clears" : "DIES: " + d.why}`);
}
