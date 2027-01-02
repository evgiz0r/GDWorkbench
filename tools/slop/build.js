#!/usr/bin/env node
// node tools/slop/build.js [--bare] [--only 20-52] [--out levels/x.gdlvl]      -> levels/gdlm_140_claude_slop.gdlvl + .planned.json
// GDLM 140 "Claude Slop" (Evgeni 2027-01-01: "Claude explaining in the level the workbench ... like a video in quotes"): play.js = the run, script.js = the words,
// look.js = the rules of the picture, places.js = the eleven chapters. SLOP.md.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, writeGdlvl } = require("../io.js"), { tuckEnd } = require("../islandkit.js"), PLAY = require("./play.js"), ROOT = path.resolve(__dirname, "../..");
const NAME = "Claude Slop", BASE = "gdlm_140_claude_slop";
function build() {
  const P = PLAY.layout(), end = P.path[P.path.length - 1], { objects, guards, thorns, mines, gaps, E, lid } = PLAY.solid(P);
  return { P, end, E, lid, guards, thorns, mines, gaps, objects: tuckEnd(objects.concat([].concat(P.FAR || []).map(q => ({ ...q, x: end.x + 1100 }))), end.x, 1200, 9980), header: P.header, events: P.events };
}
// the first push into the ship stands on the very edge of what the game takes: 7 ticks earlier there is room on both sides (tools/edgecentre.js)
const soft = L => L.events.map(e => e.type === "press" && Math.abs(e.tick - L.P.tickOf(192.5)) < 3 ? { ...e, tick: e.tick - 7 } : e);
// ... and what is drawn along his way (the line of light in the ship, the marks) has to lie on the way he really flies, so the path is flown once more with that press
function flown(L) { const ev = soft(L), w = GD.playWorld(GD.makeWorld(L.objects, L.header)), r = GD.run(w, ev), old = L.P.path, path = r.path.map((p, i) => ({ ...old[Math.min(i, old.length - 1)], ...p })); if (path.length < old.length - 2) throw new Error("slop: the softened route dies at x " + Math.round(path[path.length - 1].x)); return { ...L, events: ev, P: { ...L.P, events: ev, path: path.slice(0, old.length) } }; }
module.exports = { build, soft, flown, NAME, BASE };
if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, L = build(), only = arg("--only"), D = process.argv.includes("--bare") ? L : require("./look.js").dress(flown(L), only ? { only: only.split("-").map(Number) } : {});
  const out = path.resolve(ROOT, arg("--out") || (only ? "local/tmp/slop_look.gdlvl" : "levels/" + BASE + ".gdlvl")), rec = GD.newRecord(NAME, "Made by evgiz0r. Site: evgiz0r github io GDWorkbench"); GD.setField(rec, "k45", "i", PLAY.SONG);
  const lv = { header: D.header.replace(/(^|,)kA13,[^,]*/, "$1kA13," + PLAY.SONG_FROM.toFixed(3)), objects: D.objects }; if (!/kA13/.test(lv.header)) lv.header += ",kA13," + PLAY.SONG_FROM.toFixed(3);
  fs.mkdirSync(path.dirname(out), { recursive: true }); const OO = require("../objopt.js"); { const gone = new Set(require("../actorview.js").orphans(lv).map(q => q.g)); if (gone.size) { console.log("slop: triggers of " + gone.size + " groups with nothing in them, left out"); lv.objects = lv.objects.filter(o => !(gone.has(+((o.props || {})[51] || 0)) && [901, 1007, 1346, 1049, 2067].includes(o.id))); } } console.log("fewer objects, the same picture: " + OO.line(OO.opt(lv))); writeGdlvl(out, rec, lv); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: soft(L) })); console.log("wrote", path.relative(ROOT, out), lv.objects.length, "objects");
}
