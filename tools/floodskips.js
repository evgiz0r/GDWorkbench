#!/usr/bin/env node
"use strict";
// Which routes of the floods go round their level instead of through it: the longest stretch with no input, and the mode portals passed untouched in it.
//   node tools/floodskips.js [route.json ...]      (none = every local/ladder/flood/c<id>.json)
// One that runs 1500 ticks without an input is mostly a way under or over the level, which a wall at the end stops (portals missed alone say nothing: many are decoration)
// (Forest #2 86517581, 2026-12-29: on the ground under everything to 99.7 %): search again with floodroute --must <the x of the first ones missed>.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("./io.js");
const dir = path.join(ROOT, "local", "ladder", "flood"), files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter(f => /^c\d+\.json$/.test(f)).map(f => path.join(dir, f));
for (const f of files) { const id = /c(\d+)/.exec(path.basename(f))[1], lv = path.join(ROOT, "local", "community", id + ".gdlvl"); if (!fs.existsSync(lv)) continue;
  try { const L = readGdlvl(lv).level, P = GD.playWorld(GD.makeWorld(L.objects, L.header)), ev = JSON.parse(fs.readFileSync(f, "utf8")).events, r = GD.run(P, ev), end = r.path[r.path.length - 1];
    const used = new Set(end.used), xs = [...new Set(P.items.filter(b => b.kind === "mode").map(b => b.o.x))].sort((a, b) => a - b);
    const seen = new Set(P.items.filter(b => b.kind === "mode" && used.has(b.i)).map(b => b.o.x)), turned = r.path.some(s => s.frame);
    let idle = 0, at = 0, p = 0; for (const e of [...ev, { tick: r.path.length - 1 }]) { if (e.tick - p > idle) { idle = e.tick - p; at = p; } p = e.tick; }
    if (idle < 1500) continue;
    const x0 = r.path[Math.min(at, r.path.length - 1)].x, x1 = r.path[Math.min(at + idle, r.path.length - 1)].x, miss = xs.filter(x => x > x0 && x < x1 && !seen.has(x));
    console.log(id, "ends", r.path.length - 1, "x", end.x.toFixed(0), "of", P.endX.toFixed(0), "| no input for", idle, "ticks from", at, "x", x0.toFixed(0), "to", x1.toFixed(0), "| portals missed there:", miss.slice(0, 8).map(Math.round).join(",") || "none", turned ? "| turned gameplay" : "");
  } catch (e) { console.log(id, "failed", e.message.slice(0, 80)); } }
