// A route that follows a DRAWN path, in any mode (cube, ball, spider, orbs, gravity): the sketch board's 〰 path read as
// the player's height along x, and a beam search over 60 fps inputs (hold / let go each frame, as a person presses with
// Click Between Steps off) that stays alive and stays closest to that line, with few presses. Made for whole levels drawn
// 1:1 (lib/sketchink.js readLayout: the RGB dream sketch, Evgeni 2026-12-14); any level + any drawn line works.
//   const PR = require("../lib/pathroute.js");   // browser: GD.PATHROUTE (after physics.js)
//   const r = PR.follow(GD, world, path, { beam: 300, frame: 4, pressCost: 6, from, until })
//     -> { ok, events: [{tick, type}], presses, dieX, end, offBy: [{x, dy}] (worst stretches), ticks }
//   PR.lineOf(path) -> y(x): his drawn points sorted by x, each x the median of the points within 12 units (his strokes
//     go back and forth a little), straight between
// Pure JS. Test: node tests/pathroute.js.
(function (OUT) {
  "use strict";
  function lineOf(path) {
    const P = path.slice().sort((a, b) => a[0] - b[0]); if (!P.length) return () => null;
    const xs = [], ys = [];
    for (let i = 0; i < P.length; i++) {
      const x = P[i][0], near = []; for (let j = i; j >= 0 && x - P[j][0] <= 12; j--) near.push(P[j][1]); for (let j = i + 1; j < P.length && P[j][0] - x <= 12; j++) near.push(P[j][1]);
      near.sort((a, b) => a - b); const y = near[near.length >> 1];
      if (xs.length && x - xs[xs.length - 1] < 4) continue; xs.push(x); ys.push(y);
    }
    return x => { if (x <= xs[0]) return ys[0]; if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
      let lo = 0, hi = xs.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
      const t = (x - xs[lo]) / (xs[hi] - xs[lo] || 1); return ys[lo] + (ys[hi] - ys[lo]) * t; };
  }
  function follow(GD, w, path, o = {}) {
    const yAt = typeof path === "function" ? path : lineOf(path);
    const F = o.frame || 4, BEAM = o.beam || 300, PC = o.pressCost == null ? 6 : o.pressCost, until = o.until || Infinity;
    const clone = s => { const c = { ...s }; c.used = s.used.slice(); if (s.it) c.it = { ...s.it }; return c; };
    // v33 (RGB dream, his "dont think i need to click here" and the spider flicking back off the ground): no press within GAP
    // ticks (80 ms) of the one before -- a double tap no player plays; where nothing else gets past, the fit moves the box / orb
    const GAP = o.minGap == null ? 19 : o.minGap;
    // v35 (RGB dream, his "off" mark at 45.06 s): a spider press is a TELEPORT to the surface across, never a slow fall up / down
    // to a ledge further on (the press came before the platform above began, so the spider floated 0.3 s and caught its corner).
    // A spider press whose run is not on a surface again within F ticks costs SPIDER_FALL (o.spiderFall, 0 = off)
    const SPF = o.spiderFall == null ? 1e5 : o.spiderFall;
    // v38 (RGB dream, his 40.5 s mark: "it skips the gameplay ... THE INTENDED WAY OF THE LAYOUT MUST BE THE ONE"): the route
    // rode ON TOP of his tunnel while his path ran INSIDE it -- 4 rows off, which the height cost alone let through. Now a route
    // with a structure between it and his line (o.walls(x, yRoute, yHis) -> true: a solid cell wholly between the two) is on
    // the wrong side of his layout and pays o.wrongSide (3000) every frame, far more than any height gap: it takes his way
    const WALLS = o.walls || null, WRONG = o.wrongSide == null ? 3000 : o.wrongSide;
    let beam = [{ s: o.start || GD.startState(w), held: false, cost: 0, ev: null, lp: -1e9 }];
    let best = null, dieX = null; const max = GD.maxTicksOf(w);
    for (let t = 0; t < max; t += F) {
      const next = new Map();
      for (const n of beam) for (const h of [false, true]) {
        let press = h && !n.held; if (press && n.s.tick - n.lp < GAP) continue;
        const s = clone(n.s); let dead = false, dc = 0;
        for (let k = 0; k < F; k++) { GD.step(w, s, { press: press && k === 0, held: h }); if (s.dead) { dead = true; break; } if (s.done) break; }
        if (dead) { const px = GD.progressX ? GD.progressX(s) : s.x; if (dieX == null || px > dieX) dieX = px; continue; }
        const px = GD.progressX ? GD.progressX(s) : s.x, py = GD.worldXY ? GD.worldXY(s)[1] : s.y, want = yAt(px);
        dc = want == null ? 0 : Math.min(Math.abs(py - want), 200);
        if (WALLS && want != null && Math.abs(py - want) > 25 && WALLS(px, py, want)) dc += WRONG;
        const fall = press && SPF && n.s.mode === "spider" && !s.grounded ? SPF : 0;
        const cost = n.cost + dc + (press ? PC : 0) + fall;
        const ev = h === n.held ? n.ev : { tick: s.tick - F, type: h ? "press" : "release", prev: n.ev };
        const key = [Math.round(s.x), Math.round(s.y * 2), Math.round(s.vy * 4), s.grav, s.mode, s.mini ? 1 : 0, h ? 1 : 0, s.grounded ? 1 : 0].join(",");
        const lp = press ? s.tick - F : n.lp, key2 = key + (s.tick - lp < GAP ? ",r" : "");
        const q = next.get(key2); if (!q || q.cost > cost) next.set(key2, { s, held: h, cost, ev, lp });
      }
      if (!next.size) break;
      beam = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, BEAM);
      const done = beam.find(n => n.s.done); if (done) { best = done; break; }
      best = beam[0];
      if ((GD.progressX ? GD.progressX(best.s) : best.s.x) >= until) break;
    }
    const events = []; for (let e = best && best.ev; e; e = e.prev) events.push({ tick: e.tick, type: e.type });
    events.reverse();
    const ok = !!(best && (best.s.done || (GD.progressX ? GD.progressX(best.s) : best.s.x) >= until));
    return { ok, events, presses: events.filter(e => e.type === "press").length, dieX: ok ? null : dieX, end: best && best.s, cost: best && best.cost };
  }
  // a solid-cell set ("c,r" keys, 30-unit cells) -> walls(x, ya, yb): a cell in x's column lies wholly between the two heights
  function wallsOf(cells, B = 30) { const has = new Set(cells);
    return (x, ya, yb) => { const c = Math.floor(x / B), lo = Math.min(ya, yb), hi = Math.max(ya, yb);
      for (let r = Math.ceil(lo / B); (r + 1) * B <= hi; r++) if (has.has(c + "," + r)) return true; return false; }; }
  // where a finished run is on the other side of a structure from his drawn line (v38, the check behind his 40.5 s mark):
  // spans of more than minTicks (12) -> [{t0, t1, x0, x1}]
  function wrongSide(objects, runPath, yAt, o = {}) { const walls = wallsOf(objects.filter(q => q.id === 1).map(q => Math.floor(q.x / 30) + "," + Math.floor(q.y / 30)));
    const out = []; let run = null;
    runPath.forEach((q, t) => { const w = yAt(q.x), bad = w != null && Math.abs(q.y - w) > 25 && walls(q.x, q.y, w);
      if (bad && !run) run = { t0: t, x0: q.x }; if (!bad && run) { run.t1 = t; run.x1 = q.x; out.push(run); run = null; } });
    return out.filter(r => r.t1 - r.t0 > (o.minTicks || 12)); }
  OUT.PATHROUTE = { follow, lineOf, wallsOf, wrongSide };
  if (typeof module !== "undefined" && module.exports === OUT) Object.assign(module.exports, OUT.PATHROUTE);
})(typeof module !== "undefined" ? module.exports : (globalThis.GD = globalThis.GD || {}));
