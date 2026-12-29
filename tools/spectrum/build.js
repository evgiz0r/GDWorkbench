#!/usr/bin/env node
// node tools/spectrum/build.js [--bare] [--only 20-52] [--out levels/x.gdlvl]      -> levels/gdlm_137_rainbow_road.gdlvl + .planned.json
// GDLM 137, the new Rainbow Road (Evgeni 2026-12-29: "a bit boring having all 7 planets ... just start over ... new ideas or shapes around moving parts"):
// seven colours, each its own shape, movement and way to play. play.js = the run, look.js = the rules of the picture, places.js = the nine places. SPECTRUM.md.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, writeGdlvl } = require("../io.js"), BP = require("../../lib/beatplan.js"), { tuckEnd } = require("../islandkit.js"), PLAY = require("./play.js"), ROOT = path.resolve(__dirname, "../..");
const NAME = "RainbowRoad", BASE = "gdlm_137_rainbow_road";
function build() {
  const P = PLAY.layout(), end = P.path[P.path.length - 1], E = BP.edges(P, PLAY.ROOM), xT = b => P.path[Math.min(P.path.length - 1, P.tickOf(b))].x, a = xT(52), b2 = xT(84), open = xT(251.6);
  // no ceiling where none is drawn: over the rolling orange, and over the road at the end
  // (inside the wheel it is the pip in its middle that he must not reach)
  const solid = { ...PLAY.SOLID, free: (x, y) => !(y > E.lo(x) + 60 && (x > a && x < b2 || x > open)) }, { objects, guards, thorns } = BP.solids(GD, P, E, solid), hubY = P.pads.find(p => p.dir > 0 && p.x1 > a && p.x0 < a + 60).y - 100 + 470 - 118;
  for (let x = xT(68) - 60; x < b2; x += 26) objects.push(BP.saw(x, hubY + 22, 22));
  // (a guard inside the road at the end would only be a flaw in it: nobody gets there)
  for (let i = guards.length - 1; i >= 0; i--) if (guards[i].x > open) { const g = guards[i], k = objects.findIndex(q => q.id === BP.SAW && Math.abs(q.x - g.x) < 0.5 && Math.abs(q.y - g.y) < 0.5); if (k >= 0) objects.splice(k, 1); guards.splice(i, 1); }
  return { P, end, E, guards, thorns, objects: tuckEnd(objects.concat([].concat(P.FAR || []).map(q => ({ ...q, x: end.x + 1100 }))), end.x, 1200, 9980), header: P.header, events: P.events };
}
module.exports = { build, NAME, BASE };
if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, L = build(), only = arg("--only"), D = process.argv.includes("--bare") ? L : require("./look.js").dress(L, only ? { only: only.split("-").map(Number) } : {});
  const out = path.resolve(ROOT, arg("--out") || (only ? "local/tmp/spectrum_look.gdlvl" : "levels/" + BASE + ".gdlvl")), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", PLAY.SONG);
  const lv = { header: D.header.replace(/(^|,)kA13,[^,]*/, "$1kA13," + PLAY.SONG_FROM.toFixed(3)), objects: D.objects }; if (!/kA13/.test(lv.header)) lv.header += ",kA13," + PLAY.SONG_FROM.toFixed(3);
  fs.mkdirSync(path.dirname(out), { recursive: true }); const OO = require("../objopt.js"); console.log("fewer objects, the same picture: " + OO.line(OO.opt(lv))); writeGdlvl(out, rec, lv); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out), lv.objects.length, "objects");
}
