#!/usr/bin/env node
// node tools/turnvs.js <level.gdlvl> <probe attempt .jsonl | index> [--events <file>] [--every N]
//   A probe-mod run of a level with rotated gameplay (2900 turns) against the sim, in WORLD coordinates (GD.worldXY):
//   probe.js diff compares the sim's frame x / y, which is wrong once a 2900 turns the frame (GDLM loop lab, 2026-12-14).
//   Prints the first parting (> 5 units for 8 ticks), the gap at each turn (sim state act "turn": max gap in the 10 ticks before to
//   40 after, game vy vs sim vy at the turn), and a timeline every N ticks (default 60). The game logs y 90 higher than
//   GD.worldXY (its ground line), so 90 is taken off. --events: the inputs the run played (default <level>.probe.json, else
//   the attempt's own presses).
"use strict";
const fs = require("fs");
const path = require("path");
const { GD } = require("./io.js");
const { levelOf } = require("./shoot.js");

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [lvlArg, logArg] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!lvlArg || !logArg) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
const every = Number(opt("--every", 60));

function logFile(a) {
  if (fs.existsSync(a)) return a;
  const dir = path.join(process.env.LOCALAPPDATA || "", "GeometryDash", "geode", "mods", "gdlm.probe", "attempts");
  const fl = fs.readdirSync(dir).filter(f => f.endsWith(".jsonl")).sort();
  return path.join(dir, fl[Number(a)]);
}
const lines = fs.readFileSync(logFile(logArg), "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const ticks = lines.filter(o => o.t === "tick"), death = lines.find(o => o.t === "death");

let events = null;
const ef = opt("--events", lvlArg.replace(/\.gdlvl$/, ".probe.json"));
if (fs.existsSync(ef)) events = JSON.parse(fs.readFileSync(ef, "utf8")).events;
if (!events) { // the attempt's own presses (deduplicated: the mod logs each btn line twice)
  const seen = new Set(); events = [];
  for (const b of lines.filter(o => o.t === "btn" && o.p1)) { const k = b.n + ":" + b.down; if (seen.has(k)) continue; seen.add(k); events.push({ tick: b.n, type: b.down ? "press" : "release" }); }
}
const L = levelOf(lvlArg), lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header), r = GD.run(w, events);
const sim = r.path.map(s => GD.worldXY(s));
const rows = ticks.map(t => { const i = t.n - 1, s = sim[i]; if (!s) return null; const gx = t.p[0], gy = t.p[1] - 90; return { n: t.n, gx, gy, sx: s[0], sy: s[1], d: Math.hypot(gx - s[0], gy - s[1]), gvy: t.p[2] }; });
const N = rows.length, f = v => v.toFixed(1);
console.log(`${L.name}: game ${death ? `died at tick ${death.n} (${(death.n / 240).toFixed(2)} s) at ${f(death.x)}, ${f(death.y - 90)} by object ${death.obj}` : "no death"}; sim of the same inputs ${r.dead ? "dies (" + r.why + ")" : r.done ? "clears" : "runs out"} after ${(r.path.length / 240).toFixed(2)} s`);
// the game logs some ticks twice (x held one tick): a parting = a gap over 5 units for 8 ticks running
const first = rows.find((q, i) => q && [0, 1, 2, 3, 4, 5, 6, 7].every(j => rows[i + j] && rows[i + j].d > 5));
console.log("first parting:", first ? `tick ${first.n} (${(first.n / 240).toFixed(3)} s) game ${f(first.gx)}, ${f(first.gy)} sim ${f(first.sx)}, ${f(first.sy)}` : "none");
let k = 0;
for (let i = 0; i < r.path.length; i++) {
  if (r.path[i].act !== "turn") continue;
  k++; const n = i + 1;
  if (n > N) { console.log(`turn ${k}: tick ${n} (${(n / 240).toFixed(3)} s) world ${f(sim[i][0])}, ${f(sim[i][1])} -- after the game's run ended`); continue; }
  let mx = 0, at = n;
  for (let j = Math.max(1, n - 10); j <= Math.min(N, n + 40); j++) if (rows[j - 1] && rows[j - 1].d > mx) { mx = rows[j - 1].d; at = j; }
  console.log(`turn ${k}: tick ${n} (${(n / 240).toFixed(3)} s) world ${f(sim[i][0])}, ${f(sim[i][1])}  max gap ${f(mx)} at tick ${at}  vy at the turn: game ${rows[n - 1].gvy} sim ${r.path[i].vy.toFixed(3)}`);
}
if (every > 0) for (let n = every; n <= N; n += every) { const q = rows[n - 1]; if (q) console.log(`  ${n} ${(n / 240).toFixed(2)}s game ${f(q.gx)}, ${f(q.gy)}  sim ${f(q.sx)}, ${f(q.sy)}  gap ${f(q.d)}`); }
