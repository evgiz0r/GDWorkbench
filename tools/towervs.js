// node tools/towervs.js <tower lab .probe.json> [attempt log .jsonl]   -- a tower lab's run in GD against the sim (LABS.md)
//   For GDLM 84 / 85 (tools/towerlab.js): stations {n, label, at (tick), sim {X, Y}} -> the game's world x / y (log p[8],
//   p[9] - 90) at tick `at` and at+1 (game tick = sim step + 1), DIFF when off by more than 2 units; every x jump over 20
//   units (a teleport: from / to, speed before and after); each watched group's move (first -> last y, the tick it starts
//   and settles); the camera's zoom over the run (cam[2]) and when it changes. Default log: the newest attempt of the lab's
//   level in the probe mod's attempts folder. Read-only. Written 2026-11-29 for the GDLM 84 v3 / GDLM 85 runs.
const fs = require("fs"), path = require("path");
const P = require("./probe.js");
const [lab, logArg] = process.argv.slice(2);
if (!lab) { console.log("usage: node tools/towervs.js <lab.probe.json> [attempt.jsonl]"); process.exit(2); }
const J = JSON.parse(fs.readFileSync(lab, "utf8"));
let F = logArg;
if (!F) {
  const dir = P.attemptsDir ? P.attemptsDir() : path.join(process.env.LOCALAPPDATA || "", "GeometryDash", "geode", "mods", "gdlm.probe", "attempts");
  const key = J.level.replace(/ /g, "_");
  const c = fs.readdirSync(dir).filter(f => f.includes(key) && f.endsWith(".jsonl")).sort();
  if (!c.length) { console.log("no attempt of " + J.level + " in " + dir); process.exit(1); }
  F = path.join(dir, c[c.length - 1]);
}
const L = fs.readFileSync(F, "utf8").trim().split("\n").map(l => JSON.parse(l));
const T = L.filter(l => l.t === "tick"), O = L.filter(l => l.t === "objs"), end = L.find(l => l.t === "end");
const at = n => T.find(t => t.n === n);
const xy = t => t && [t.p[8], t.p[9] - 90];
console.log(`${J.level}: ${path.basename(F)}, ${T.length} ticks, ${end ? end.result || JSON.stringify(end).slice(0, 80) : "no end line"}`);
let diffs = 0;
for (const s of J.stations) {
  const a = xy(at(Math.max(1, s.at))), b = xy(at(Math.max(1, s.at) + 1));
  if (!a) { console.log(` ${s.n} ${s.label}: no tick ${s.at}`); diffs++; continue; }
  const best = [a, b].filter(Boolean).reduce((m, p) => Math.hypot(p[0] - s.sim.X, p[1] - s.sim.Y) < Math.hypot(m[0] - s.sim.X, m[1] - s.sim.Y) ? p : m);
  const d = Math.hypot(best[0] - s.sim.X, best[1] - s.sim.Y), bad = d > 2; if (bad) diffs++;
  console.log(` ${s.n} ${s.label} (tick ${s.at}): game x ${a[0].toFixed(2)} y ${a[1].toFixed(2)}` + (b ? ` | +1: x ${b[0].toFixed(2)} y ${b[1].toFixed(2)}` : "") +
    ` | sim x ${s.sim.X} y ${s.sim.Y} -> ${bad ? "DIFF " + d.toFixed(1) : "ok (" + d.toFixed(2) + ")"}`);
}
let prev = null, pprev = null;
for (const t of T) {
  const p = xy(t);
  if (prev && Math.abs(p[0] - prev[0]) > 20) {
    const nx = xy(at(t.n + 1));
    console.log(` teleport at tick ${t.n}: from x ${prev[0].toFixed(2)} y ${prev[1].toFixed(2)} to x ${p[0].toFixed(2)} y ${p[1].toFixed(2)}; ` +
      `speed ${(prev[0] - pprev[0]).toFixed(3)} -> ${nx ? (nx[0] - p[0]).toFixed(3) : "?"} units/tick`);
  }
  pprev = prev; prev = p;
}
const groups = O.length ? O[0].o.map(r => r[0]) : [];
for (const g of groups) {
  const ys = O.map(o => { const r = o.o.find(r => r[0] === g); return r && [o.n, r[6], r[5]]; }).filter(Boolean);
  const y0 = ys[0][1], y1 = ys[ys.length - 1][1];
  if (Math.abs(y1 - y0) < 0.01) { console.log(` group ${g}: did not move (y ${y0})`); continue; }
  const st = ys.find(v => Math.abs(v[1] - y0) > 0.01), stop = ys.find(v => Math.abs(v[1] - y1) < 0.01);
  console.log(` group ${g}: y ${y0} -> ${y1} (${(y1 - y0 >= 0 ? "+" : "") + (y1 - y0).toFixed(2)}), starts tick ~${st[0]}, settles tick ~${stop[0]}`);
}
// camera height: one line per move (start / settle tick, y from -> to, where the cube was when it started)
{ let mv = null; const cube = n => { const t = at(n); return t ? `cube x ${t.p[8].toFixed(0)} y ${(t.p[9] - 90).toFixed(0)}` : ""; };
  for (let i = 1; i < O.length; i++) {
    const y = O[i].cam[1], yp = O[i - 1].cam[1], moving = Math.abs(y - yp) > 0.05;
    if (moving && !mv) mv = O[i - 1];
    if (mv && !moving) { if (Math.abs(O[i].cam[1] - mv.cam[1]) > 5) console.log(` camera y ${mv.cam[1].toFixed(1)} -> ${O[i].cam[1].toFixed(1)}: ticks ${mv.n}-${O[i - 1].n} (start: ${cube(mv.n)})`); mv = null; }
  } }
// zoom: one line per change (from the value it held, the tick it starts moving, the tick it settles, the new value)
let held = O.length && O[0].cam ? O[0].cam[2] : 1, mv = null;
for (let i = 1; i < O.length; i++) {
  const z = O[i].cam[2], zp = O[i - 1].cam[2];
  if (z !== zp && !mv) mv = O[i - 1];
  if (mv && z === zp) { console.log(` camera zoom ${held} -> ${z}: ticks ${mv.n}-${O[i - 1].n} (cam y ${mv.cam[1]} -> ${O[i].cam[1]})`); held = z; mv = null; }
}
if (mv) console.log(` camera zoom ${held} -> still moving at the end (${O[O.length - 1].cam[2]})`);
console.log(diffs ? `${diffs} station(s) differ` : "every station matches the sim");
