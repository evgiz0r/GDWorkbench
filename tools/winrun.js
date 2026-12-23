// tools/winrun.js -- an edit's checks run only over the window it can change, joined back to the base run (library).
//
// GDLM 111 (2026-12-08): closing the tower's lazy slides tried each blocker by replaying the whole 190 s route (1.4 s) and
// every slide of the level (5 s) per candidate: thousands of candidates, 40+ min, killed before it ended. An added block can
// change nothing before the player first comes near it, so a check starts from the base run's own state there and stops as
// soon as its state is the base run's again (every field, tick for tick: from there the two runs are the same).
//   base(GD, objects, header, events)          -> B (the base world, run and world positions of the route)
//   nearSpan(GD, B, added, r = 120)            -> [first tick, last tick] the route comes within r units of an added object, or null
//   route(GD, B, added)                        -> {ok, joined | full}: does the route still clear with `added`
//   slide(GD, B, added, s, prefix, k0)         -> {skipped, secs, k}: one slide (tools/slides.js, its `prefix` and start tick k0)
//                                                 replayed on the edited world from its start until it dies or leaves its mode
// Exact when the added objects are plain (no triggers, appended after the level's own, so every item index is kept).
// Test: node tests/winrun.js (window == full replay on the tower's blockers).
"use strict";

function same(a, b) {
  for (const k in a) { const x = a[k], y = b[k]; if (x === y) continue;
    if (x && y && typeof x === "object" && typeof y === "object") { if (JSON.stringify(x) !== JSON.stringify(y)) return false; continue; }
    return false; }
  for (const k in b) if (!(k in a)) return false;
  return true;
}
const copy = s => { const c = { ...s }; c.used = s.used.slice(); return c; };

function base(GD, objects, header, events) {
  const w = GD.makeWorld(objects, header), run = GD.run(w, events);
  const xy = run.path.map(p => GD.worldXY(p));
  return { GD, objects, header, events, w, run, xy, ok: !!run.done && !run.dead };
}

function nearSpan(GD, B, added, r = 120) {
  if (!added.length) return null;
  const x0 = Math.min(...added.map(q => q.x)) - r, x1 = Math.max(...added.map(q => q.x)) + r;
  const y0 = Math.min(...added.map(q => q.y)) - r, y1 = Math.max(...added.map(q => q.y)) + r;
  let a = -1, b = -1;
  for (let t = 0; t < B.xy.length; t++) { const [x, y] = B.xy[t];
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    if (added.some(q => Math.abs(q.x - x) < r && Math.abs(q.y - y) < r)) { if (a < 0) a = t; b = t; } }
  return a < 0 ? null : [a, b];
}

// step w from the base state at tick T with the inputs `events`; stop(s) -> true ends it
function resume(GD, w, B, events, T, stop) {
  const ev = new Map(); let held = false;
  // the button at T: the last input before T (a later event on the same tick wins, as in GD.run)
  for (const e of events) { ev.set(e.tick, e.type); if (e.tick < T) held = e.type === "press"; }
  const s = copy(B.run.path[T]), max = GD.maxTicksOf(w);
  while (!s.dead && !s.done && s.tick < max) {
    const e = ev.get(s.tick); let press = false;
    if (e === "press") { press = true; held = true; }
    if (e === "release") held = false;
    GD.step(w, s, { press, held });
    if (stop && stop(s)) break;
  }
  return s;
}

const worldOf = (GD, B, added) => GD.makeWorld(B.objects.concat(added), B.header);

function route(GD, B, added, w2) {
  const span = nearSpan(GD, B, added);
  if (!span) return { ok: B.ok, untouched: true };
  w2 = w2 || worldOf(GD, B, added);
  const T = Math.max(0, span[0] - 2), after = span[1];
  let joined = -1;
  const s = resume(GD, w2, B, B.events, T, q => {
    if (q.tick > after && (q.tick & 7) === 0 && B.run.path[q.tick] && same(q, B.run.path[q.tick])) { joined = q.tick; return true; }
    return false; });
  if (joined >= 0) return { ok: B.ok, joined };
  return { ok: !!s.done && !s.dead, full: true };
}

function slide(GD, B, added, sl, prefix, k0, w2) {
  const span = nearSpan(GD, B, added);
  w2 = w2 || worldOf(GD, B, added);
  const T = Math.max(0, Math.min(k0, span ? span[0] - 2 : k0)), mode = B.run.path[k0].mode;
  const presses = B.events.filter(e => e.type === "press").map(e => e.tick);
  let k = k0;
  const s = resume(GD, w2, B, prefix, T, q => { if (q.tick > k0 && (q.dead || q.mode !== mode)) return true; if (q.tick >= k0) k = q.tick; return false; });
  const skipped = presses.filter(t => t > k0 && t <= k).length;
  return { skipped, secs: (k - k0) / 240, k, dead: !!s.dead };
}
// the same rule as tools/slides.js (min 3 presses and 1 s), and "halved or gone" against the slide before the edit
const stillSlides = (r, s, min = 3) => r.skipped >= min && r.secs >= 1 && r.skipped > s.skipped / 2;

module.exports = { base, resume, nearSpan, route, slide, stillSlides, same, worldOf };
