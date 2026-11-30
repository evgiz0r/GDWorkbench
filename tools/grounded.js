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
//   G.solids(objects, GD, kind)           -> [{x0, x1, top, bot}]        every solid's box (kind "hazard": the hazards')
//   G.floorUnder(solids, x, yMax)         -> the highest block top at x at or below yMax (0 = the ground)
//   G.runner({route, solids, dx, t0, t1}) -> t => feet height (a walker dx units behind the player, cube-like)
//   G.glide({route, t0, t1, floor, smooth}) -> t => a smoothed terrain height for flyers
//   G.moves(T, xAt, group, t0, t1, v, {dt, tol, ease, axis, abs}) -> move triggers making the group's y (or x) offset follow v(t) - v(t0)
//   G.view(route, t0, t1)                 -> t => [bottom, top] of the viewer's camera window (lib/camera.js)
//   G.walker({route, solids, dx, range, w, h, avoid}) -> {dx(t), feet(t), seen(t)}  a walker that always stands on a block in view
//   G.flyer({route, solids, x0, x1, h, pref})          -> {top(t)}                   a hovering flyer clear of the blocks, in view
//   G.pass({route, solids, view, t0, t1, dxFrom, dxTo, w, h, swoop}) -> {top, end, swoop, hits}  one fly-by: start / end heights, clear of blocks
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

function solids(objects, GD, kind = "solid") {
  GD = GD || require("./io.js").GD;
  const out = [];
  for (const q of objects) {
    const i = GD.objInfo(q.id); if (i.kind !== kind || !i.hit) continue;
    const sx = +(q.props && q.props[32]) || 1, w = i.hit.w * sx, h = i.hit.h * sx;
    out.push({ x0: q.x - w / 2, x1: q.x + w / 2, top: q.y + h / 2, bot: q.y - h / 2 });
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
// o.axis "x" moves along x instead; o.abs: also move to v(t0) at t0 first (0 s), for a group placed at offset 0
function moves(T, xAt, g, t0, t1, v, o = {}) {
  const dt = o.dt || 1 / 60, pts = [], X = o.axis === "x";
  const mv = (t, d, secs) => T.move(xAt(t), g, X ? d : 0, X ? 0 : d, secs, o.ease || 0);
  for (let t = t0; t < t1; t += dt) pts.push([t, v(t)]);
  pts.push([t1, v(t1)]);
  const q = simplify(pts, o.tol ?? 2), out = [];
  if (o.abs && Math.abs(q[0][1]) >= 0.05) out.push(mv(Math.max(0, t0 - 0.02), q[0][1], 0));
  for (let k = 1; k < q.length; k++) {
    const d = q[k][1] - q[k - 1][1];
    if (Math.abs(d) < 0.05) continue;
    out.push(mv(q[k - 1][0], d, q[k][0] - q[k - 1][0]));
  }
  return out;
}

// every move trigger locking a group of 12+ objects (a creature or set piece, not a small glow riding with the player; 30 until
// GDLM 95 v2, whose 18-object family rode the player's jumps in the air: Evgeni 2026-11-30, "the family is on air") to
// the player's y (key 59) for over 2 s with a mod >= 0.5: the ones to replace by runner / glide
function check(level, opts = {}) {
  const groups = new Map();
  for (const q of level.objects) { const g = q.props && q.props[57]; if (!g) continue; for (const k of String(g).split(".")) groups.set(k, (groups.get(k) || 0) + 1); }
  const out = [];
  for (const q of level.objects) {
    if (q.id !== 901 || !q.props || String(q.props[59]) !== "1") continue;
    const secs = +q.props[10] || 0, mod = q.props[144] !== undefined ? +q.props[144] : 1, g = String(q.props[51]);
    // held by the player (x and y both at 1: a sword in the hand, a beam from the ship) rides with it, as it should
    if (String(q.props[58]) === "1" && (q.props[143] === undefined || +q.props[143] === 1) && mod === 1) continue;
    if (secs > 2 && mod >= 0.5 && (groups.get(g) || 0) >= (opts.minObjects ?? 12)) out.push({ x: q.x, group: g, objects: groups.get(g) || 0, secs, mod });
  }
  return out;
}

// ---- planned paths (Evgeni 2026-11-28 on the first runner: "sometimes they drop off screen", "they go through a lot of
// blocks"): a walker may run a little faster or slower than the player (its dx moves inside a range) so it always has a
// block top IN VIEW to stand on, with room for its body; a flyer picks a height in view where its box hits no block.
// Both are a cheapest-path search (Viterbi) over time steps of 0.05 s.

// the game's camera window over time (lib/camera.js, game look): t => [bottom, top] in level y. By the player's REAL mode:
// in ship / ufo / ball / wave the camera holds the flying band, not the cube's follow. (Evgeni 2026-11-28, Hellgate auto
// in GD: "when the cube moves off screen it gets super junky": the plans used the cube camera everywhere, up to 153 units
// off the real one in the auto's ufo / ball / ship two thirds, so demons and dragons "in view" were off the game's screen.)
function view(route, t0, t1) {
  const CAM = require("../lib/camera.js"), P = [], dt = 1 / 240;
  let cam = null;
  for (let t = 0; t <= t1 + 0.5; t += dt) { const s = route.at(t), w = CAM.want(s); cam = cam === null ? w : CAM.ease(cam, w, dt, s); P.push(cam); }
  return t => { const c = P[Math.min(P.length - 1, Math.max(0, Math.round(t / dt)))], lo = c - CAM.BELOW; return [lo, lo + CAM.VIEW_H]; };
}
const boxHits = (S, x0, x1, y0, y1) => { let a = 0; for (const r of S) { if (r.x1 <= x0 || r.x0 >= x1) continue; const top = r.top, bot = r.bot ?? r.top - 30; const o = Math.min(y1, top) - Math.max(y0, bot); if (o > 0) a += o * (Math.min(x1, r.x1) - Math.max(x0, r.x0)); } return a; };

// a walker: o = {route, solids, hazards (never stands on one), t0, t1, xAt, dx (preferred), range [lo, hi] (dx limits), w (body width), h (body height),
//   speed (max dx change, units/s; 160), avoid: [{dx(t), feet(t)}] other walkers to keep 35 units from}
// -> { dx(t), feet(t), seen(t) }: feet already cube-like (jumps / falls between tops); seen false where nothing fits (hide it)
function walker(o) {
  const R = o.route, S = o.solids, xAt = o.xAt || R.xAt, st = 0.05, V = o.view || view(R, o.t0, o.t1);
  const [lo, hi] = o.range || [o.dx - 120, o.dx + 70], w = o.w || 30, h = o.h || 70, sp = (o.speed || 160) * st;
  const steps = Math.ceil((o.t1 - o.t0) / st) + 1, cand = [], cost = [], back = [];
  for (let k = 0; k < steps; k++) {
    const t = o.t0 + k * st, [vb, vt] = V(t), px = xAt(t), c = [];
    for (let dx = lo; dx <= hi; dx += 8) {
      const x = px + dx, tops = new Set([0]);
      for (const r of S) if (x >= r.x0 + 4 && x <= r.x1 - 4) tops.add(r.top);
      for (const top of tops) {
        if (top < vb + 10 || top + h * 0.6 > vt) continue;                         // feet and most of the body in view
        if (boxHits(S, x - w / 2, x + w / 2, top + 2, top + h) > 0) continue;       // room for the body
        if (o.hazards && boxHits(o.hazards, x - w / 2 - 6, x + w / 2 + 6, top - 2, top + h) > 0) continue;   // never on a spike
        let pen = 0;
        for (const a of o.avoid || []) if (Math.abs(a.dx(t) - dx) < 35 && Math.abs(a.feet(t) - top) < 40) pen += 3;
        c.push({ dx, top, pen });
      }
    }
    c.push({ hidden: true, dx: o.dx, top: null, pen: 0 });
    cand.push(c);
  }
  const unit = c => (c.hidden ? 6 : 0) + Math.abs(c.dx - o.dx) * 0.004 + c.pen;
  cost[0] = cand[0].map(unit); back[0] = cand[0].map(() => -1);
  for (let k = 1; k < steps; k++) {
    const pc = cand[k - 1], pcost = cost[k - 1], cur = cand[k];
    cost[k] = []; back[k] = [];
    cur.forEach((c, j) => {
      let best = Infinity, bi = -1;
      pc.forEach((p, i) => {
        if (!isFinite(pcost[i])) return;
        let tr;
        if (c.hidden || p.hidden) tr = c.hidden && p.hidden ? 0 : 1.5;
        else {
          const ddx = Math.abs(c.dx - p.dx); if (ddx > sp + 0.01) return;
          const dy = c.top - p.top; if (dy > 100) return;                          // a cube-sized jump up at most
          tr = ddx * 0.01 + (dy !== 0 ? 0.6 + Math.abs(dy) * 0.004 : 0);
        }
        const v = pcost[i] + tr; if (v < best) { best = v; bi = i; }
      });
      cost[k][j] = best + unit(c); back[k][j] = bi;
    });
  }
  let j = cost[steps - 1].reduce((b, v, i, a) => (v < a[b] ? i : b), 0);
  const pick = Array(steps);
  for (let k = steps - 1; k >= 0; k--) { pick[k] = cand[k][j]; j = back[k][j]; }
  // smooth dx (no hidden gaps): carry the last seen dx through hidden stretches
  const DX = [], SEEN = [], AIM = [];
  let last = o.dx, lastTop = 0;
  pick.forEach(c => { if (!c.hidden) { last = c.dx; lastTop = c.top; } DX.push(last); SEEN.push(!c.hidden); AIM.push(c.hidden ? lastTop : c.top); });
  const sm = DX.map((_, k) => { let s = 0, n = 0; for (let q = Math.max(0, k - 4); q <= Math.min(DX.length - 1, k + 4); q++) { s += DX[q]; n++; } return s / n; });
  const at = (A, t) => A[Math.min(A.length - 1, Math.max(0, Math.round((t - o.t0) / st)))];
  // feet: cube-like toward each step's top (jump over the highest aim of the next 0.35 s, fall down)
  const g = 3000, DT = 1 / 120, F = []; let y = AIM[0], vy = 0, air = false;
  const aim = t => at(AIM, t);
  for (let t = o.t0; t <= o.t1 + DT; t += DT) {
    const a = aim(t);
    if (!air) {
      if (a > y + 3) { let mx = a; for (let u = t; u < t + 0.35; u += 0.02) mx = Math.max(mx, aim(u)); vy = Math.sqrt(2 * g * (mx - y + 8)); air = true; }
      else if (a < y - 1) { air = true; vy = 0; }
      else y = a;
    }
    if (air) { vy -= g * DT; y += vy * DT; if (vy <= 0 && y <= a) { y = a; vy = 0; air = false; } }
    F.push(y);
  }
  return { dx: t => at(sm, t), feet: t => F[Math.min(F.length - 1, Math.max(0, Math.round((t - o.t0) / DT)))], seen: t => at(SEEN, t),
    hiddenShare: SEEN.filter(v => !v).length / SEEN.length };
}

// a flyer: o = {route, solids, t0, t1, xAt, x0, x1 (its box left / right as dx from the player), h (box height),
//   pref (preferred top above the view's bottom, 0-1 of the view; 0.85), speed (max height change, units/s; 140)}
// -> top(t): its box's top, in view and out of every block where it can be
function flyer(o) {
  const R = o.route, S = o.solids, xAt = o.xAt || R.xAt, st = 0.05, V = o.view || view(R, o.t0, o.t1), h = o.h, sp = (o.speed || 140) * st;
  const steps = Math.ceil((o.t1 - o.t0) / st) + 1, cand = [], cost = [], back = [];
  for (let k = 0; k < steps; k++) {
    const t = o.t0 + k * st, [vb, vt] = V(t), px = xAt(t), c = [], want = vb + (o.pref ?? 0.9) * (vt - vb);
    for (let top = Math.round((vb + h + 10) / 5) * 5; top <= vt + 10; top += 5) {
      const hit = boxHits(S, px + o.x0, px + o.x1, top - h, top);
      c.push({ top, u: hit * 0.002 + Math.abs(top - want) * 0.01 });
    }
    if (!c.length) c.push({ top: vt, u: 0 });
    cand.push(c);
  }
  cost[0] = cand[0].map(c => c.u); back[0] = cand[0].map(() => -1);
  for (let k = 1; k < steps; k++) {
    const pc = cand[k - 1], pcost = cost[k - 1];
    cost[k] = []; back[k] = [];
    cand[k].forEach((c, j) => {
      let best = Infinity, bi = 0;
      pc.forEach((p, i) => { const d = Math.abs(c.top - p.top); if (d > sp + 0.01) return; const v = pcost[i] + d * 0.02; if (v < best) { best = v; bi = i; } });
      if (!isFinite(best)) pc.forEach((p, i) => { const v = pcost[i] + Math.abs(c.top - p.top) * 0.2; if (v < best) { best = v; bi = i; } });
      cost[k][j] = best + c.u; back[k][j] = bi;
    });
  }
  let j = cost[steps - 1].reduce((b, v, i, a) => (v < a[b] ? i : b), 0);
  const T = Array(steps);
  for (let k = steps - 1; k >= 0; k--) { T[k] = cand[k][j].top; j = back[k][j]; }
  const sm = T.map((_, k) => { let s = 0, n = 0; for (let q = Math.max(0, k - 3); q <= Math.min(T.length - 1, k + 3); q++) { s += T[q]; n++; } return s / n; });
  let hits = 0; for (let k = 0; k < steps; k++) { const t = o.t0 + k * st, px = xAt(t); if (boxHits(S, px + o.x0, px + o.x1, sm[k] - h, sm[k]) > 0) hits++; }
  return { top: t => sm[Math.min(sm.length - 1, Math.max(0, Math.round((t - o.t0) / st)))], hitShare: hits / steps };
}

// a fly-by pass: o = {route, solids, view, xAt, t0, t1, dxFrom, dxTo (the box's left edge as dx from the player, linear over
//   the pass), x0 (unused), w, h, swoop (units it dips in the middle)} -> { top, swoop, hits }: one height for the box's top
//   over the whole pass, in view at its middle, touching the fewest blocks along the sweep; the swoop shrinks where it would hit
function pass(o) {
  const R = o.route, xAt = o.xAt || R.xAt, V = o.view, N = 24, tm = (o.t0 + o.t1) / 2, [vb, vt] = V(tm);
  const at = k => { const f = k / N, t = o.t0 + f * (o.t1 - o.t0); return { f, t, x: xAt(t) + o.dxFrom + f * (o.dxTo - o.dxFrom), dip: Math.sin(Math.PI * f) }; };
  const P = [...Array(N + 1).keys()].map(at), xa = P[0].x - 10, xb = P[N].x + o.w + 10;
  const S = o.solids.filter(r => r.x1 > xa && r.x0 < xb);
  let best = null;
  // a straight sweep, level or sloped (start and end heights), with an optional dip in the middle
  for (let y0 = Math.round(vt - 5); y0 >= vb + o.h + 40; y0 -= 10) for (let y1 = Math.min(vt + 40, y0 + 120); y1 >= Math.max(vb + o.h + 40, y0 - 120); y1 -= 10) for (const sw of [o.swoop || 0, 0]) {
    let hits = 0, out = 0;
    for (const p of P) { const [b2, t2] = V(p.t), yt = y0 + p.f * (y1 - y0) - sw * p.dip, yb = yt - o.h;
      const m = 0.12 * o.w, mh = 0.15 * o.h;                       // the art's box is generous: wings and tail tips may graze
      if (boxHits(S, p.x + m, p.x + o.w - m, yb + mh, yt - mh) > 0) hits++;
      if (yt > t2 + 20 || yb < b2) out++; }
    const c = hits * 10 + out * 2 + Math.abs((y0 + y1) / 2 - (vb + 0.88 * (vt - vb))) * 0.01 + Math.abs(y1 - y0) * 0.005 - sw * 0.01;
    if (!best || c < best.c) best = { c, top: y0, end: y1, swoop: sw, hits };
  }
  return best;
}

module.exports = { route, solids, floorUnder, runner, glide, simplify, moves, check, view, walker, flyer, pass };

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
