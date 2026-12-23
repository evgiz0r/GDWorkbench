// node tools/slides.js <level.gdlvl> [--min 3] [--route r.json] [--paths]  -- (--route: a route file of {events} instead of the
//   saved one, e.g. a build handed over from another computer; --paths: each slide's way, a point every 0.1 s, against the route's)
//   lazy slides: where holding (or letting go of) the button the whole way
//   skips a run of the route's presses in a flying mode (ship, ufo, wave, swing) or by holding a dash orb's dash on.
//
// Evgeni on GDLM 78 v9 (2026-11-28): "the ship has a lot of places it could slide, as these are slopes, need to block full sliding
// from being possible ( like holding or releaseing completely skipping a lot of gameplay )". From the saved route, at each press
// and release in a flying stretch the button is then held (or let go) for good; the run is followed until it dies or the mode
// ends. A SLIDE = it lives through `min` or more of the route's presses (default 3) and 1 s or more: those presses can be
// skipped. tools/typebuild.js scores section seeds by layoutcheck lazyCheck (the section alone); this is the whole level's check,
// run by typebuild --run beside skips.js and outside.js, and by the judge report.
// Ball and spider ride an EDGE (Evgeni on HouseAdventure's ball room, 2026-11-30: "sliding on the top with the ball and the
// things dont kill me"): from each press in those modes the button is let go and never pressed again, so the player stays on
// one side of the band (input "edge"); living through 3+ of the route's presses that way is a top / bottom cheese path.
//   slides(GD, w, events, path, {min, paths}) -> [{t0, t1, mode, input: "hold" | "release", skipped, x0, x1}]
"use strict";
const FLY = new Set(["ship", "ufo", "wave", "swing"]), EDGE = new Set(["ball", "spider"]);

function slides(GD, w, events, path, o = {}) {
  const min = o.min ?? 3, TPS = 240, out = [], presses = events.filter(e => e.type === "press").map(e => e.tick);
  // a dash is a hold like a flying mode (Evgeni 2026-11-28): the press that starts one, held for good, is tested too
  const at = t => path[Math.min(t, path.length - 1)] || {};
  const starts = events.filter(e => e.tick < path.length && (FLY.has(at(e.tick).mode) || (e.type === "press" && EDGE.has(at(e.tick).mode)) || (e.type === "press" && (at(e.tick + 1).dashing || at(e.tick + 2).dashing))));   // (an input after the level's end starts nothing)
  // o.every (ticks): also from every that many ticks of the route, not only at its own inputs (GDLM 110 v3, 2026-12-05: the
  // generators close the slides from their planned presses, but the level's route presses elsewhere, and a hold or a let-go
  // from there rode a ceiling past 3-4 presses; a player can let go at any moment, so a piece is checked from any moment)
  if (o.every > 0) { for (let t = 1; t < path.length; t += o.every) { const m = at(t).mode;
      if (FLY.has(m)) starts.push({ tick: t, type: "press", synth: true }, { tick: t, type: "release", synth: true });
      else if (EDGE.has(m)) starts.push({ tick: t, type: "press", synth: true }); }
    starts.sort((a, b) => a.tick - b.tick); }
  let coveredTo = -1;
  for (const e of starts) {
    if (e.tick < coveredTo) continue;
    const edge = EDGE.has(at(e.tick).mode), dash = !edge && !FLY.has(at(e.tick).mode), mode = path[e.tick].mode, input = edge ? "edge" : e.type === "press" ? "hold" : "release";
    const prefix = e.synth ? events.filter(q => q.tick < e.tick) : events.filter(q => q.tick <= e.tick);
    if (e.synth) { const last = prefix[prefix.length - 1], down = last && last.type === "press";
      if (!edge && e.type === "press" && !down) prefix.push({ type: "press", tick: e.tick });
      if (!edge && e.type === "release" && down) prefix.push({ type: "release", tick: e.tick });
      if (edge && down) prefix.push({ type: "release", tick: e.tick }); }
    if (edge && !e.synth) { const rel = events.find(q => q.type === "release" && q.tick > e.tick); prefix.push({ type: "release", tick: rel ? rel.tick : e.tick + 1 }); }   // up to and with this input, then nothing more: the button stays as it is
    const p = GD.run(w, prefix).path;
    // how far it lives while still in the same mode
    let k = e.tick; while (k + 1 < p.length && !p[k + 1].dead && p[k + 1].mode === mode) k++;
    const skipped = presses.filter(t => t > e.tick && t <= k).length, secs = (k - e.tick) / TPS;
    if (skipped >= min && secs >= 1) {
      const q = { t0: +(e.tick / TPS).toFixed(2), t1: +(k / TPS).toFixed(2), mode: dash ? mode + " dash" : mode, input, skipped, x0: +(path[e.tick].x / 30).toFixed(1), x1: +(p[k].x / 30).toFixed(1) };
      // o.paths: the slide's own path beside the route's, every 4 ticks ([x, y, routeY] units), for a blocker (tools/typebuild.js)
      if (o.paths) { q.k0 = e.tick; q.prefix = prefix; q.pts = []; for (let t = e.tick; t <= k; t += 4) q.pts.push([p[t].x, p[t].y, (path[Math.min(t, path.length - 1)] || {}).y]); }
      out.push(q);
      coveredTo = k;
    }
  }
  return out;
}
module.exports = { slides };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--"));
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  require("./heavy.js").claim();
  const { readGdlvl, GD } = require("./io.js"), L = readGdlvl(f), ri = a.indexOf("--route"), S = ri >= 0 ? JSON.parse(require("fs").readFileSync(a[ri + 1], "utf8")) : require("./solutions.js").get(L.levelStr, true);
  if (!S || !S.events) { console.log("no saved route: node tools/solutions.js " + f); process.exit(1); }
  const w = GD.makeWorld(L.level.objects, L.level.header), path = GD.run(w, S.events).path;
  const r = slides(GD, w, S.events, path, { min: a.includes("--min") ? +a[a.indexOf("--min") + 1] : 3, paths: a.includes("--paths") });
  console.log(`${L.name}: ${r.length ? r.length + " lazy slide(s)" : "no lazy slide (holding or letting go never skips 3+ presses)"}`);
  for (const s of r) { console.log(`   ${s.t0}-${s.t1} s, blocks ${s.x0}-${s.x1}, ${s.mode}: ${s.input === "edge" ? "riding that edge (no more flips)" : s.input + " the whole way"} skips ${s.skipped} presses`);
    if (s.pts) console.log("      " + s.pts.filter((q, i) => i % 24 === 0).map(([x, y, ry]) => `${(x / 30).toFixed(0)}:${(y / 30).toFixed(1)}${ry != null ? "/" + (ry / 30).toFixed(1) : ""}`).join(" ")); }
}
