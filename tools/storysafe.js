// node tools/storysafe.js specs/<story spec>.json  -- are a story fight level's no-gameplay transitions safe (Evgeni 2026-11-30:
//   "in transitions where no gameplay is done i shouldnt be able to die or skip anything")? Each stop (the family talking,
//   the ship hand-over) and the corridor back to the cube is played held all the way and tapped every 0.3 s: the level must
//   still clear. Stops before the ship are re-planned around the presses (tools/storyplan.js extra), later ones replay the
//   seeded route with the zone's presses swapped. STORYFIGHT.md "Safe transitions".
//   v2 (Evgeni's GD run, 2026-11-30: "i have to wait too long ... in between actions"): also the waits -- each stop at most
//   4.5 s, and outside the stops at most 3.5 s with nothing to press (rows "wait").
//   v3: no planned press inside a stop (rows "still": the player would jump while the family talks).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), { GD } = require("./io.js"), { build } = require("./make.js"), { plan } = require("./storyplan.js");
function check(spec) {
  const S = spec.story, out = [], log = console.log; console.log = () => {};
  let B; try { B = build(spec, "story"); } finally { console.log = log; }
  const w = GD.makeWorld(B.level.objects, B.level.header), base = [];
  for (const p of spec.seedPresses || []) { const t = Math.round(p.t * 240); base.push({ tick: t, type: "press" }, { tick: t + Math.max(1, Math.round(p.hold * 240)), type: "release" }); }
  const zones = S.stops.concat([[S.corridor[0], S.corridor[1] + 0.3]], S.terrain ? [[S.city, S.end]] : []);
  for (const [a, b] of zones) for (const how of ["hold", "taps"]) {
    const add = [];
    if (how === "hold") add.push({ tick: Math.round(a * 240) + 1, type: "press" }, { tick: Math.round(b * 240) - 1, type: "release" });
    else for (let t = a + 0.1; t < b - 0.1; t += 0.3) add.push({ tick: Math.round(t * 240), type: "press" }, { tick: Math.round(t * 240) + 12, type: "release" });
    let ok, why;
    if (b <= S.ship[0]) { const r = plan(spec, { extra: add }); ok = r.ok; why = r.why || (r.dieT != null ? "dies at " + r.dieT.toFixed(2) + " s" : ""); }
    else { const r = GD.run(w, base.filter(e => e.tick < a * 240 || e.tick > b * 240).concat(add).sort((x, y) => x.tick - y.tick));
      ok = r.done && !r.dead; why = ok ? "" : "dies at " + (r.end.tick / 240).toFixed(2) + " s"; }
    out.push({ zone: [a, +b.toFixed(2)], how, ok, why });
  }
  // the waits: a stop over 4.5 s, or over 3.5 s of play with no press
  for (const [a, b] of zones.slice(0, S.stops.length)) out.push({ zone: [a, b], how: "wait", ok: b - a <= 4.5, why: b - a > 4.5 ? `a ${(b - a).toFixed(1)} s stop (4.5 at most)` : "" });
  if (S.terrain) out.push({ zone: [S.city, S.end], how: "wait", ok: S.end - S.city <= 4.5, why: S.end - S.city > 4.5 ? `the last stop is ${(S.end - S.city).toFixed(1)} s` : "" });
  const inStop = t => zones.some(([a, b]) => t >= a && t <= b) || (S.terrain && t >= S.city);
  // a planned press inside a stop is the player jumping while everyone stands and talks (v3: v2's plan jumped twice in the
  // town, the ship hover's taps carried past the corridor's cube portal); the corridor is play, the stops are not
  for (const [a, b] of S.stops.concat(S.terrain ? [[S.city, S.end]] : [])) { const n = (spec.seedPresses || []).filter(p => p.t > a + 0.05 && p.t < b).length;
    out.push({ zone: [a, b], how: "still", ok: !n, why: n ? `${n} planned press(es) in a stop` : "" }); }
  const ts = (spec.seedPresses || []).map(p => p.t).filter(t => !inStop(t)).sort((a, b) => a - b);
  // play segments run from a stop's end (or the corridor's) to the next stop, a press or the segment's ends bound a wait
  const marks = ts.concat(zones.flatMap(z => z)).sort((a, b) => a - b);
  let gap = [0, 0]; for (let i = 1; i < marks.length; i++) { const m = (marks[i] + marks[i - 1]) / 2;
    if (!inStop(m) && marks[i] - marks[i - 1] > gap[1] - gap[0]) gap = [marks[i - 1], marks[i]]; }
  const g = gap[1] - gap[0];
  out.push({ zone: [+gap[0].toFixed(2), +gap[1].toFixed(2)], how: "wait", ok: g <= 3.5, why: `longest stretch of play with no press: ${g.toFixed(1)} s` + (g > 3.5 ? " (3.5 at most)" : "") });
  return out;
}
module.exports = { check };
if (require.main === module) {
  const r = check(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
  for (const q of r) console.log(`${q.ok ? "ok    " : q.how === "wait" ? "SLOW  " : q.how === "still" ? "JUMPS " : "UNSAFE"} ${q.zone[0]}-${q.zone[1]} s ${q.how}${q.why ? ": " + q.why : ""}`);
  process.exit(r.every(q => q.ok) ? 0 : 1);
}
