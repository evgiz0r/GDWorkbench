// node tools/grounded.js check <level.gdlvl> [...]   -- creatures tied to the player's height (WARN)
//
// Animations belong to the level, not to the player's strings (Evgeni 2026-11-28, on Hellgate's chasers: "it seems like
// they are jumping on air"; "the dragons are jumping too. they should be like part of the level"; "if we follow the route,
// the gravity and motion will feel weird. cube is easy its symmetrical. such demon is very awkward in its relation to the
// other objects"; "animations should somewhat be together with the gameplay objects ... not for a singular session").
// So a creature (or any animated deco with a ground) moves by the LEVEL's objects:
//   - a walker stands on real block tops (or the player's own footing where the player is an upright cube on the ground)
//     and gets from one to the next like a cube: a jump up, a fall down -- never floating, never upside down, never flying
//     with the ship;  runner(...)
//   - a flyer glides over a slow line of the terrain (the route's height, smoothed over ~1.6 s) with eased moves, so it
//     never copies a single jump;  glide(...)
//   - both as move triggers (901), simplified (Douglas-Peucker), never a lock to the player's y.
// Lock-to-player y (901 key 59) on deco for more than 2 s is what this replaces: `check` lists every one (judge WARN,
// knowledge/checklist.md "Creatures on the level"). Background parallax that follows the camera is fine (lockCamera).
//
// API:  const G = require("./grounded.js");
//   G.route(path)                         -> { at(t), atX(x), xAt(t) }   path = a run's per-tick states (x, y, mode, grav, mini)
//   G.solids(objects)                     -> [{x0, x1, top}]             every solid's box top
//   G.floorUnder(solids, x, yMax)         -> the highest block top at x at or below yMax (0 = the ground)
//   G.runner({route, solids, dx, t0, t1}) -> t => feet height (a walker dx units behind the player, cube-like)
//   G.glide({route, t0, t1, floor, smooth}) -> t => a smoothed terrain height for flyers
//   G.moves(T, xAt, group, t0, t1, v, {dt, tol, ease}) -> move triggers making the group's y offset follow v(t) - v(t0)
// Test: node tests/grounded.js
"use strict";
const TPS = 240;

function route(p) {
  const X = p.map(s => s.x);
  const atX = x => {                                   // the route state when the player was at x (x is non-decreasing)
    if (x <= X[0]) return p[0];
    let lo = 0, hi = p.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] <= x) lo = m; else hi = m; }
    return p[lo];
  };
  const at = t => p[Math.min(p.length - 1, Math.max(0, Math.round(t * TPS)))];
  return { atX, at, xAt: t => at(t).x };
}

function solids(objects, GD) {
  GD = GD || require("./io.js").GD;
  const out = [];
  for (const q of objects) {
    const i = GD.objInfo(q.id); if (i.kind !== "solid" || !i.hit) continue;
    const sx = +(q.props && q.props[32]) || 1, w = i.hit.w * sx, h = i.hit.h * sx;
    out.push({ x0: q.x - w / 2, x1: q.x + w / 2, top: q.y + h / 2 });
  }
  return out;
}
const floorUnder = (S, x, yMax) => S.reduce((m, r) => (x >= r.x0 && x <= r.x1 && r.top <= yMax + 4 && r.top > m ? r.top : m), 0);

// a walker dx (< 0: behind) from the player: where the player was an upright cube on the ground at that x, its footing;
// else the highest block top under the walker at or below the player's height there. Reached like a cube (gravity g u/s^2:
// a cube jump is ~3000), jumping a little over the highest aim of the next 0.35 s.
function runner(o) {
  const R = o.route, S = o.solids, dx = o.dx || 0, t0 = o.t0, t1 = o.t1, g = o.g || 3000, DT = 1 / 120;
  const xAt = o.xAt || R.xAt;
  const aim = t => { const x = xAt(t) + dx, s = R.atX(x), half = s.mini ? 9 : 15;
    return s.mode === "cube" && s.grav > 0 ? Math.max(0, s.y - half) : floorUnder(S, x, s.y - half); };
  const v = []; let y = aim(t0), vy = 0, air = false;
  for (let t = t0; t <= t1 + DT; t += DT) {
    const a = aim(t);
    if (!air) {
      if (a > y + 3) { let mx = a; for (let u = t; u < t + 0.35; u += 0.02) mx = Math.max(mx, aim(u)); vy = Math.sqrt(2 * g * (mx - y + 8)); air = true; }
      else if (a < y - 1) { air = true; vy = 0; }
      else y = a;
    }
    if (air) { vy -= g * DT; y += vy * DT; if (vy <= 0 && y <= a) { y = a; vy = 0; air = false; } }
    v.push(y);
  }
  return t => v[Math.min(v.length - 1, Math.max(0, Math.round((t - t0) / DT)))];
}

// a flyer's line: the route's height (or the floor under it plus 15, if higher), averaged over +-smooth/2 s
function glide(o) {
  const R = o.route, half = (o.smooth ?? 1.6) / 2, floor = o.floor || (() => 0), t0 = o.t0 - half - 0.2, t1 = o.t1 + half + 0.2, st = 0.1;
  const raw = []; for (let t = t0; t <= t1; t += st) { const s = R.at(t); raw.push(Math.max(s.y, floor(s.x) + 15)); }
  return t => { let s = 0, n = 0; for (let k = 0; k < raw.length; k++) { const u = t0 + k * st; if (Math.abs(u - t) <= half) { s += raw[k]; n++; } } return n ? s / n : 0; };
}

// Douglas-Peucker on (t, v) samples
function simplify(pts, tol) {
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [i, j] = st.pop(); let m = -1, md = tol;
    for (let k = i + 1; k < j; k++) {
      const f = (pts[k][0] - pts[i][0]) / (pts[j][0] - pts[i][0]), v = pts[i][1] + f * (pts[j][1] - pts[i][1]), d = Math.abs(pts[k][1] - v);
      if (d > md) { md = d; m = k; }
    }
    if (m > 0) { keep[m] = 1; st.push([i, m], [m, j]); }
  }
  return pts.filter((_, k) => keep[k]);
}
// move triggers (T = effects.js T) making a group's y offset follow v(t) - v(t0)
function moves(T, xAt, g, t0, t1, v, o = {}) {
  const dt = o.dt || 1 / 60, pts = [];
  for (let t = t0; t < t1; t += dt) pts.push([t, v(t)]);
  pts.push([t1, v(t1)]);
  const q = simplify(pts, o.tol ?? 2), out = [];
  for (let k = 1; k < q.length; k++) {
    const dy = q[k][1] - q[k - 1][1];
    if (Math.abs(dy) < 0.05) continue;
    out.push(T.move(xAt(q[k - 1][0]), g, 0, dy, q[k][0] - q[k - 1][0], o.ease || 0));
  }
  return out;
}

// every move trigger locking a group of 30+ objects (a creature or set piece, not a small glow riding with the player) to
// the player's y (key 59) for over 2 s with a mod >= 0.5: the ones to replace by runner / glide
function check(level, opts = {}) {
  const groups = new Map();
  for (const q of level.objects) { const g = q.props && q.props[57]; if (!g) continue; for (const k of String(g).split(".")) groups.set(k, (groups.get(k) || 0) + 1); }
  const out = [];
  for (const q of level.objects) {
    if (q.id !== 901 || !q.props || String(q.props[59]) !== "1") continue;
    const secs = +q.props[10] || 0, mod = q.props[144] !== undefined ? +q.props[144] : 1, g = String(q.props[51]);
    if (secs > 2 && mod >= 0.5 && (groups.get(g) || 0) >= (opts.minObjects ?? 30)) out.push({ x: q.x, group: g, objects: groups.get(g) || 0, secs, mod });
  }
  return out;
}

module.exports = { route, solids, floorUnder, runner, glide, simplify, moves, check };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] !== "check" || !a[1]) { console.log("usage: node tools/grounded.js check <level.gdlvl> [...]"); process.exit(1); }
  const { readGdlvl } = require("./io.js");
  let bad = 0;
  for (const f of a.slice(1)) {
    const c = check(readGdlvl(f).level);
    bad += c.length;
    console.log(`${f}: ${c.length ? c.length + " group(s) tied to the player's height" : "ok"}`);
    c.forEach(r => console.log(`  x ${Math.round(r.x)}: group ${r.group} (${r.objects} objects) follows the player's y x${r.mod} for ${r.secs} s -> grounded.js runner / glide`));
  }
  process.exit(bad ? 2 : 0);
}
