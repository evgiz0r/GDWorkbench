#!/usr/bin/env node
// node tools/lagstress.js build --rooms a.gdlvl,b.gdlvl [--k 3,6,12,24] [--out local/lagstress]
//      -> THE MANY-SEEDS TOWER UNDER LOAD (Evgeni 2026-12-13: "generate just large amount of simple layouts, and see if we have
//         some lags when we get high amount of objects ... with the many seeds and swaps into new towers"). For each K, a random
//         tower (tools/towervariants.js, RANDOM_LAYOUTS.md) with K rooms a floor, the rooms given repeated round robin, written to
//         <out>/rt<K>.gdlvl; one line per K streamed to <out>/results.jsonl (peekable at any moment), a table at the end.
// node tools/lagstress.js measure <level.gdlvl> [...]
//      -> what one RUN costs, not the whole file: the whole level's budget (tools/levelbudget.js) beside what the player meets
//         along the rolled tower's route (<level>.planned.json): the most objects within GD's view (an unzoomed window
//         -VIEW_L .. +VIEW_R of the player, every height), the most solids / hazards within 2 of GD's 100-unit collision
//         sections of the player, triggers by kind in the played x span, and the file size GD has to load.
// node tools/lagstress.js shift <room.gdlvl> [--at 0,100000,200000,300000]
//      -> does a room's own route (<room>.planned.json) still clear when the room sits far along x (32-bit x: past 2^18 =
//         262,144 units a step is 1/32 unit; RANDOM_LAYOUTS.md "Lag stress"): the room shifted by a whole number of the empty
//         run's ticks, the route by those ticks.
// node tools/lagstress.js gd <attempt.jsonl> [...]
//      -> the real game's frames (probe mod v0.12.0 "frame" / "load" lines, played with `probe.js play file:<lvl>`): load time,
//         objects GD created, frames, fps median, 1% low, frames over 20 ms / 33 ms and where (x) the worst ones were.
// node tools/lagstress.js fixed <rtK.gdlvl> [...] [--code 2-2-2-2-2]
//      -> a TEST copy for GD runs (RANDOM_LAYOUTS.md "Probe runs in GD", option a): every random link (1912) at 100 %, so GD always
//         picks room 1 in each slot; writes <rtK>f.gdlvl + .planned.json (the "1-..-1" route from <rtK>.routes.json), checked in the sim.
//         GD 2026-12-13: playing rtK itself with its planned route dies in seconds, GD rolls other rooms than the route's.
// Light (no solve, no heavy slot) except `build`, which replays every layout's route in the sim (towervariants' own check).
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.join(__dirname, "..");
const VIEW_L = 160, VIEW_R = 460;   // GD's unzoomed view round the player (x 1/4 into a ~620-unit wide window)

function measure(file) {
  const { GD, readGdlvl } = require("./io.js"), LB = require("./levelbudget.js"), OB = require("../lib/objects.js");
  const R = readGdlvl(file), L = R.level, b = LB.budget(L), bytes = fs.statSync(file).size;
  const out = { file: path.relative(ROOT, file), objects: b.objects, bytes, groups: b.groups, triggers: b.triggers, work: b.work, over1000: b.over1000 };
  const pf = file.replace(/\.gdlvl$/, ".planned.json");
  if (!fs.existsSync(pf)) return out;
  const ev = JSON.parse(fs.readFileSync(pf, "utf8")).events, w = GD.makeWorld(L.objects, L.header), r = GD.run(w, ev);
  out.run = { done: !!r.done, dead: !!r.dead, secs: +(r.path.length / 240).toFixed(1) };
  // objects by x (sorted) for window counts; solids / hazards by 100-unit section
  const xs = L.objects.map(q => q.x).sort((a, c) => a - c), lo = v => { let a = 0, c = xs.length; while (a < c) { const m = (a + c) >> 1; if (xs[m] < v) a = m + 1; else c = m; } return a; };
  const sect = new Map(); for (const q of L.objects) { const k = (OB.objInfo(q.id) || {}).kind; if (k === "solid" || k === "hazard" || k === "slope") { const s = Math.floor(q.x / 100); sect.set(s, (sect.get(s) || 0) + 1); } }
  let view = 0, viewSum = 0, n = 0, coll = 0, xmin = Infinity, xmax = -Infinity;
  for (let i = 0; i < r.path.length; i += 24) { const x = GD.worldXY(r.path[i])[0]; xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
    const v = lo(x + VIEW_R) - lo(x - VIEW_L); view = Math.max(view, v); viewSum += v; n++;
    const s = Math.floor(x / 100); let c = 0; for (let d = -2; d <= 2; d++) c += sect.get(s + d) || 0; coll = Math.max(coll, c); }
  out.run.viewPeak = view; out.run.viewMean = n ? Math.round(viewSum / n) : 0; out.run.collPeak = coll;
  // triggers the run can reach: in the played x span (a tower's run teleports, so this is an upper bound for the rooms it skips)
  const trig = L.objects.filter(q => (OB.objInfo(q.id) || {}).kind === "trigger");
  out.run.triggersAll = trig.length;
  return out;
}

function build() {
  const rooms = String(arg("rooms", "")).split(",").filter(Boolean), Ks = String(arg("k", "3,6,12")).split(",").map(Number), dir = path.resolve(arg("out", path.join(ROOT, "local", "lagstress")));
  if (!rooms.length) throw new Error("--rooms a.gdlvl,b.gdlvl");
  fs.mkdirSync(dir, { recursive: true }); const res = path.join(dir, "results.jsonl"), rows = [];
  for (const K of Ks) { const list = Array.from({ length: K }, (_, i) => rooms[i % rooms.length]), out = path.join(dir, `rt${K}.gdlvl`), t0 = Date.now();
    const p = cp.spawnSync(process.execPath, [path.join(__dirname, "towervariants.js"), "--rooms", list.join(","), "--out", out, "--name", `GDLM lag ${K}`],
      { encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28, env: Object.assign({}, process.env, { GDLM_HEAVY: "off" }) });
    const secs = Math.round((Date.now() - t0) / 1000), tail = (p.stdout || "").split("\n").find(l => /^wrote /.test(l)) || (p.stderr || "").split("\n").slice(-6).join(" | ");
    const row = Object.assign({ k: K, rooms: rooms.length, buildS: secs, note: tail.trim().slice(0, 200), at: new Date().toISOString() }, p.status === 0 ? measure(out) : { failed: true });
    rows.push(row); fs.appendFileSync(res, JSON.stringify(row) + "\n"); console.log(line(row)); }
  console.log("\n" + table(rows));
}
const k = v => v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? Math.round(v / 1e3) + "k" : String(Math.round(v));
const line = r => r.failed ? `K ${r.k}: FAILED (${r.note})` : `K ${r.k}: ${r.objects} objects, ${(r.bytes / 1024).toFixed(0)} KB, build ${r.buildS} s; run: view peak ${r.run ? r.run.viewPeak : "-"}, mean ${r.run ? r.run.viewMean : "-"}, collision peak ${r.run ? r.run.collPeak : "-"}`;
const table = rows => ["| rooms a floor | objects | file KB | triggers | groups | objects in view along a run (peak / mean) | solids+hazards near the player (peak) |", "|---|---|---|---|---|---|---|"]
  .concat(rows.filter(r => !r.failed).map(r => `| ${r.k} | ${r.objects} | ${(r.bytes / 1024).toFixed(0)} | ${r.run ? r.run.triggersAll : "-"} | ${r.groups} | ${r.run ? r.run.viewPeak + " / " + r.run.viewMean : "-"} | ${r.run ? r.run.collPeak : "-"} |`)).join("\n");

function gd(files) {
  for (const f of files) { const L = fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);
    const st = L.find(q => q.t === "start") || {}, ld = L.find(q => q.t === "load"), fr = L.filter(q => q.t === "frame"), ticks = new Map(L.filter(q => q.t === "tick").map(q => [q.n, q.p]));
    if (!fr.length) { console.log(`${f}: no frame lines (probe mod before v0.12.0?)`); continue; }
    const us = fr.map(q => q.us).sort((a, b) => a - b), q = p => us[Math.min(us.length - 1, Math.floor(p * us.length))];
    const worst = fr.slice().sort((a, b) => b.us - a.us).slice(0, 5).map(q2 => { const p = ticks.get(q2.n); return `${(q2.us / 1000).toFixed(1)} ms @ x ${p ? Math.round(p[0] ?? p.x ?? 0) : "?"}`; });
    console.log(`${path.basename(f)}: ${st.level || "?"} -- load ${ld ? ld.ms : st.load_ms ?? "?"} ms, ${ld ? ld.objects : st.objects ?? "?"} objects; ${fr.length} frames, ` +
      `fps median ${(1e6 / q(0.5)).toFixed(0)}, 1% low ${(1e6 / q(0.99)).toFixed(0)}, over 20 ms: ${us.filter(v => v > 20000).length}, over 33 ms: ${us.filter(v => v > 33000).length}; worst ${worst.join(", ")}`); }
}

function shift(file, ats) {
  process.env.GDLM_RUNCACHE = "0";   // long empty runs: the run cache would keep every path (8 GB heap, 2026-12-13)
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file).level, ev = JSON.parse(fs.readFileSync(file.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
  // the empty run (a wall just past the spot ends it: GD.run has no tick cap): its x after n ticks is where the room goes
  const empty = at => GD.run(GD.makeWorld([{ id: 1, x: at + 600, y: 15, props: {} }], L.header), []).path, P = empty(30), dx = P[2].x - P[1].x;
  for (const at of ats) { const n = Math.round(at / dx), E = n ? empty(at) : P;
    const S = n ? E[n].x - E[0].x : 0, objs = L.objects.map(o => Object.assign({}, o, { x: o.x + S }));
    const r = GD.run(GD.makeWorld(objs, L.header), ev.map(e => Object.assign({}, e, { tick: e.tick + n })));
    console.log(`+${Math.round(S)}: ${r.done && !r.dead ? "clears" : "DIES (" + r.why + ") at room x " + Math.round(GD.worldXY(r.path[r.path.length - 1])[0] - S)}`); } }

// want: the layout to hold, a room per floor ("2-2-2-2-2"); default room 1 everywhere, written as <name>f, others as <name>f<rooms>
function fixed(file, want) {
  const { GD, readGdlvl, writeGdlvl } = require("./io.js"), R = readGdlvl(file); let n = 0;
  const RJ = JSON.parse(fs.readFileSync(file.replace(/\.gdlvl$/, ".routes.json"), "utf8")), code = want || RJ.slots.map(() => 1).join("-"), ev = RJ.routes[code];
  if (!ev) throw new Error("no route for layout " + code);
  // a floor's links (towervariants.js) sit on one row, left to right: link j picks room j + 1 (key 51) or passes on (71), the last
  // link's 71 is the last room. Its first link gets the wanted room at 100 %
  const rows = {}; for (const q of R.level.objects) if (q.id === 1912) { (rows[q.y] = rows[q.y] || []).push(q); n++; }
  const floors = Object.keys(rows).map(Number).sort((a, b) => a - b).map(y => rows[y].sort((a, b) => a.x - b.x)), v = code.split("-").map(Number);
  if (floors.length !== v.length) throw new Error(`${floors.length} rows of random links, ${v.length} floors in ${code}`);
  floors.forEach((ls, s) => { const picks = ls.map(q => q.props["51"]).concat(ls[ls.length - 1].props["71"]); ls[0].props["51"] = picks[v[s] - 1]; for (const q of ls) q.props["10"] = "100"; });
  const tag = "f" + (v.every(k => k === 1) ? "" : v.join("")), r = GD.run(GD.makeWorld(R.level.objects, R.level.header), ev), out = file.replace(/\.gdlvl$/, tag + ".gdlvl");
  GD.setField(R.rec, "k2", "s", R.name + tag); writeGdlvl(out, R.rec, R.level); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: ev }));
  console.log(`${path.basename(out)}: ${n} random links at 100 %, layout ${code}, sim ${r.done && !r.dead ? "clears" : "DIES"} (${(r.path.length / 240).toFixed(1)} s)`); }

module.exports = { measure, shift, fixed };
if (require.main === module) { const cmd = argv[0];
  if (cmd === "build") build();
  else if (cmd === "measure") for (const f of argv.slice(1).filter(a => !a.startsWith("--"))) { const m = measure(path.resolve(f)); console.log(JSON.stringify(m)); }
  else if (cmd === "gd") gd(argv.slice(1));
  else if (cmd === "shift") shift(path.resolve(argv[1]), String(arg("at", "0,100000,200000,300000")).split(",").map(Number));
  else if (cmd === "fixed") for (const f of argv.slice(1).filter((a, i, A) => a !== "--code" && A[i - 1] !== "--code")) fixed(path.resolve(f), argv.includes("--code") ? argv[argv.indexOf("--code") + 1] : null);
  else { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 27).join("\n")); process.exitCode = 1; } }
