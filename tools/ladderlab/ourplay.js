#!/usr/bin/env node
"use strict";
// One GD play of a level of OUR OWN (played from file: tools/playtest.js) against the simulation, and its log in the small gdruns form (numbers only).
//   node tools/ladderlab/ourplay.js <level.gdlvl> <planned.json> <probe log.jsonl> [--out knowledge/labs/<name>.tsv.gz]
// Prints: how it ended, where GD and the simulation first part, the lowest full second of fps.
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const { GD, readGdlvl } = require("../io.js"), G = require("../gdruns.js");
const [lvl, plan, log] = process.argv.slice(2), oi = process.argv.indexOf("--out"), out = oi > 0 ? process.argv[oi + 1] : null;
const P = JSON.parse(fs.readFileSync(plan, "utf8")), events = (P.events || P).map(e => ({ tick: e.tick, type: e.type }));
const r = require("../probe.js").read(log), T = r.ticks, L = readGdlvl(lvl).level, w = GD.playWorld(GD.makeWorld(L.objects, L.header));
const m = new Map(events.map(e => [e.tick, e.type === "press" ? 1 : 0])); let h = 0, last = -1;
const rows = T.map(t => { for (let i = last + 1; i <= t.n; i++) if (m.has(i)) h = m.get(i); last = t.n; const p = t.p; return [t.n, p[8].toFixed(4), p[9].toFixed(4), p[2].toFixed(3), p[3], p[4] ? -1 : 1, p[6] < 1 ? 1 : 0, p[7], h].join("\t"); });
const run = { rows: [] }; for (const t of T) { const p = t.p; run.rows[t.n - 1] = { x: p[8], y: p[9] - 90, vy: p[2], mode: p[3], grav: p[4] ? -1 : 1, mini: p[6] < 1 }; }
const sim = GD.run(w, events, { asGame: true }), f = G.partings(sim, run)[0], end = T[T.length - 1].n;
console.log(path.basename(lvl), r.end && r.end.result === "complete" ? "cleared" : "died", "tick", end, (end / 240).toFixed(2) + " s", "x", run.rows[end - 1].x.toFixed(1), "block", Math.round(run.rows[end - 1].x / 30), run.rows[end - 1].mode, r.death ? JSON.stringify(r.death) : "");
console.log("sim:", sim.dead ? "dies " + (sim.path.length - 1) : "clears", "| first parting:", f ? `tick ${f.t} (${(f.t / 240).toFixed(2)} s) x ${f.gd.x.toFixed(1)} ${f.gd.mode} dx ${f.dx.toFixed(2)} dy ${f.dy.toFixed(2)}` : "none");
const us = fs.readFileSync(log, "utf8").split("\n").filter(l => l.startsWith('{"t":"frame"') && !l.includes('"n":0,')).map(l => JSON.parse(l).us / 1e6);
let acc = 0, n = 0, low = Infinity; for (const u of us) { acc += u; n++; if (acc >= 1) { low = Math.min(low, n / acc); acc = n = 0; } }
console.log("lowest full second:", low.toFixed(1), "fps");
if (out) { const head = { log: path.basename(log), level: path.basename(lvl), outcome: r.end && r.end.result === "complete" ? "cleared" : "died", tick: end, cols: "tick x y vy mode gravity mini speed held", events }; fs.writeFileSync(out, zlib.gzipSync("# " + JSON.stringify(head) + "\n" + rows.join("\n") + "\n", { level: 9 })); console.log("->", out); }
