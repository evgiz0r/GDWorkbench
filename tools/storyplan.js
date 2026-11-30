// node tools/storyplan.js specs/<story spec>.json [--write]   -- the planned presses of a story fight level (STORYFIGHT.md)
//   Presses first, as the kit placed the monsters: a cube jump into each skeleton (the middle of the press ticks that cut it
//   down), and in the ship part a hover that flies to each wraith's height and shoots (a press = a beam). Checked by one
//   real run over the whole level. --write puts them in the spec as "seedPresses" (tools/seedsolve.js: make.js then only
//   replays them instead of searching a 110 s level, which ran over 15 min).
"use strict";
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"), { build } = require("./make.js");
const TPS = 240;
function plan(spec, opts = {}) {
  const T0 = Date.now();
  const log = console.log; console.log = () => {};
  let B; try { B = build(spec, "story"); } finally { console.log = log; }
  const w = GD.makeWorld(B.level.objects, B.level.header), S = spec.story;
  const end = Math.round((S.end + 1) * TPS), shipT = Math.round(S.ship[0] * TPS), corrT = Math.round(S.corridor[1] * TPS);
  const ev = (opts.extra || []).slice();   // extra presses (a player pressing in a stop): planned around
  const runTo = (events, tick) => { let s = GD.startState(w), i = 0, held = false;
    const sorted = events.slice().sort((a, b) => a.tick - b.tick);
    while (s.tick < tick && !s.dead && !s.done) { let press = false;
      while (i < sorted.length && sorted[i].tick <= s.tick) { const e = sorted[i++]; if (e.type === "press") { press = !held; held = true; } else held = false; }
      GD.step(w, s, { press, held }); }
    return s; };
  // the skeletons: try each press tick from tHit - 0.7 s to tHit; keep the ones alive 1.2 s after
  for (const k of S.skeletons) {
    const good = [], t0 = Math.round((k.tHit - 0.7) * TPS), base = runTo(ev, t0), tEnd = Math.round((k.tHit + 1.2) * TPS);
    for (let t = t0; t <= Math.round(k.tHit * TPS); t += 4) {
      const s = { ...base };
      while (s.tick < tEnd && !s.dead) GD.step(w, s, { press: s.tick === t, held: s.tick >= t && s.tick < t + 2 });
      if (!s.dead) good.push(t); }
    if (!good.length) return { ok: false, why: `no jump cuts the skeleton at ${k.tHit} s` };
    const t = good[Math.floor(good.length / 2)]; ev.push({ tick: t, type: "press" }, { tick: t + 2, type: "release" });
    k._window = [good[0] / TPS, good[good.length - 1] / TPS];
  }
  // the ship: a hover by frames (4 ticks) to a target height; every press is a beam
  const W = S.wraiths.slice().sort((a, b) => a.tMid - b.tMid);
  const corr0 = Math.round(S.corridor[0] * TPS), target = tk => { const t = tk / TPS; if (tk > corr0) return 50;
    for (const q of W) if (t < q.tMid + 0.35) return q.y; return 150; };
  let s = runTo(ev, shipT), held = false;
  while (s.tick < corrT + TPS && !s.dead && !s.done) {
    if (s.tick % 4 === 0) { const e = s.y + s.vy * 6 - target(s.tick), want = held ? e < 10 : e < -10;   // a band: a person's few holds
      if (want && !held) ev.push({ tick: s.tick, type: "press" }); if (!want && held) ev.push({ tick: s.tick, type: "release" }); held = want; }
    GD.step(w, s, { press: held && ev.length && ev[ev.length - 1].tick === s.tick && ev[ev.length - 1].type === "press", held });
    if (process.env.STORYPLAN_LOG && (s.tick % 1200 === 0 || (s.tick > 21600 && s.tick % 24 === 0))) console.error("  ship", (s.tick / TPS).toFixed(0), "s", Math.round(s.y), Date.now() - T0, "ms");
  }
  if (held) ev.push({ tick: s.tick, type: "release" });
  if (process.env.STORYPLAN_LOG) console.error("  check run", Date.now() - T0, "ms");
  const r = GD.run(w, ev);
  if (process.env.STORYPLAN_LOG) console.error("  end", (r.end.tick / TPS).toFixed(2), "s at x", Math.round(r.end.x));
  return { ok: r.done && !r.dead, dieAt: r.dead ? r.end.x : null, dieT: r.dead ? r.end.tick / TPS : null, events: ev, skeletons: S.skeletons.map(k => k._window) };
}
module.exports = { plan };
if (require.main === module) {
  const f = process.argv[2], spec = JSON.parse(fs.readFileSync(f, "utf8")), r = plan(spec);
  console.log(r.ok ? `clears with ${r.events.filter(e => e.type === "press").length} presses` : `NOT clear: ${r.why || "dies at " + (r.dieT || 0).toFixed(2) + " s"}`);
  if (r.skeletons) r.skeletons.forEach((q, i) => q && console.log(`  skeleton ${i + 1}: jump window ${q[0].toFixed(2)}-${q[1].toFixed(2)} s`));
  if (r.ok && process.argv.includes("--write")) {
    const seeds = []; for (let i = 0; i < r.events.length; i++) if (r.events[i].type === "press") { const rel = r.events.slice(i + 1).find(e => e.type === "release");
      seeds.push({ t: +(r.events[i].tick / TPS).toFixed(4), hold: +(((rel ? rel.tick : r.events[i].tick + 2) - r.events[i].tick) / TPS).toFixed(4) }); }
    spec.seedPresses = seeds; fs.writeFileSync(f, JSON.stringify(spec, null, 2) + "\n"); console.log(`  ${seeds.length} seedPresses -> ${f}`);
  }
}
