// lib/calmfly.js -- A FLYING STRETCH FLOWN AGAIN WITH FEW, CALM INPUTS (2026-12-24, RobTop's main levels: Hexagon Force's ships held 99
// legs under 100 ms and 45 presses in 13 s, Deadlocked's 24). The solver only asks "does it live", so its flights twitch; the merger in
// lib/natural.js takes one twitch out at a time and stops where a single merge dies. Here the whole stretch is searched at once, on the real
// physics: every 4 ticks (a frame) the button stays or changes, states that fly alike are kept once, and the cheapest flight to the end wins.
// What a flight costs is what a person feels: each press, legs under 150 ms (under 100 ms far more), and time spent close to a wall.
//   calm(GD, w, events, {from, to, air, mend}) -> {events, before, after} or null (nothing calmer that still clears)
//   calmAll(GD, w, events, {hand: lib/flyhand.js, mend}) -> {events, done, left}     every flying stretch
//   stretches(GD, w, events) -> [{mode, from, to, presses, inputs, short, close}]   from / to = ticks
// GD needs lib/physics.js and lib/natural.js. Works in node and the browser. Test: node tests/calmfly.js. Used by tools/tight.js --fix.
(function (root) { "use strict";
  const TPS = 240, SLOT = 4, QUICK = 24, BRISK = 36, NEAR = 12, ROOM = 40;
  const COST = { press: 1, quick: 4, brisk: 1, close: 0.12, tight: 0.03 };
  const FLIES = { ship: 1, wave: 1, ufo: 1, swing: 1 }, BEAM = 1200, FINALS = 60, AIR = [1, 4];
  const half = s => s.mode === "wave" ? (s.mini ? 3 : 5) : s.mini ? 9 : 15;

  function heldOf(events, n) { const h = new Uint8Array(n); let on = 0, i = 0; const ev = events.slice().sort((a, b) => a.tick - b.tick);
    for (let t = 0; t < n; t++) { while (i < ev.length && ev[i].tick <= t) on = ev[i++].type === "press" ? 1 : 0; h[t] = on; } return h; }
  function eventsOf(h) { const out = []; for (let t = 0; t < h.length; t++) if (h[t] !== (t ? h[t - 1] : 0)) out.push({ tick: t, type: h[t] ? "press" : "release" }); return out; }

  // one tick near a wall: 0 far away .. 1 within ROOM, plus "close" under NEAR; a slide or a ride costs nothing (lib/natural.js riding)
  function wallCost(GD, boxes, s) {
    if (s.mode === "wave" && s.vy === 0) return 0;
    if (GD.riding(boxes, s)) return 0;
    const one = q => { const [lo, hi] = GD.flyFree({ _flyBoxes: boxes }, q, q.x), c = Math.min(q.y - half(q) - lo, hi - q.y - half(q)), room = Math.min(ROOM, (hi - lo) / 2 - half(q));
      return (c < NEAR ? COST.close : 0) + (c < room ? COST.tight * (1 - Math.max(0, c) / Math.max(1, room)) : 0); };
    return one(s) + (s.p2 ? one(s.p2) : 0);
  }

  function measure(GD, boxes, path, events, a, b, air) {
    const ins = events.filter(e => e.tick >= a && e.tick < b), mode = path[a].mode;
    const press = ins.filter(e => e.type === "press"), legs = mode === "ufo" || mode === "swing" ? press : ins;
    let short = 0, brisk = 0, wall = 0;
    for (let i = 1; i < legs.length; i++) { const d = legs[i].tick - legs[i - 1].tick; if (d < QUICK) short++; else if (d < BRISK) brisk++; }
    for (let t = a; t < b && t < path.length; t += SLOT) wall += wallCost(GD, near(boxes, path[t].x), path[t]);
    return { presses: press.length, short, wall: +wall.toFixed(2), cost: press.length * COST.press + short * COST.quick + brisk * COST.brisk + wall * (air || 1) };
  }
  // the walls round x (a level's list is long and every state asks)
  const near = (boxes, x) => { const k = Math.floor(x / 60); let m = boxes._by; if (!m) { m = boxes._by = new Map(); for (const b of boxes) for (let c = Math.floor((b.x0 - 40) / 60); c <= Math.floor((b.x1 + 40) / 60); c++) { let l = m.get(c); if (!l) m.set(c, l = []); l.push(b); } } return m.get(k) || []; };
  const wallsOf = w => { if (!w._calmWalls) w._calmWalls = w.items.filter(b => b.kind === "solid" || b.kind === "hazard" || b.kind === "slope"); return w._calmWalls; };

  function stretches(GD, w, events) {
    const path = GD.run(w, events).path, out = [], boxes = wallsOf(w);
    for (let t = 0; t < path.length; t++) { if (!FLIES[path[t].mode]) continue; const a = t, mode = path[t].mode; while (t < path.length && path[t].mode === mode) t++;
      out.push(Object.assign({ mode, from: a, to: t }, measure(GD, boxes, path, events, a, t))); }
    return out;
  }

  function calm(GD, w, events, o) {
    const base = GD.run(w, events); if (!base.done) return null;
    const path = base.path, boxes = wallsOf(w), a = o.from, b = Math.min(o.to, path.length - 1), N = path.length + 4 * TPS, held = heldOf(events, N);
    const taps = path[a].mode === "ufo" || path[a].mode === "swing", air = o.air || 1, before = measure(GD, boxes, path, events, a, o.to, air);
    const debug = o.debug || (() => {});
    // the way there is the old one; `since` = ticks since the last change that counts as a leg
    let last = a; while (last > 0 && held[last - 1] === held[a]) last--;
    let front = [{ s: GD.cloneState(path[a]), h: a ? held[a - 1] : 0, since: Math.min(a - last, BRISK), cost: 0, up: null, t: a }];
    const beam = o.beam || BEAM;
    for (let t = a; t < b; t += SLOT) {
      const next = new Map(), n = Math.min(SLOT, b - t);
      for (const f of front) for (let h = 0; h < 2; h++) {
        let c = f.cost, since = f.since;
        const change = h !== f.h, counts = change && (!taps || h);
        if (counts) { if (since < QUICK) c += COST.quick; else if (since < BRISK) c += COST.brisk; since = 0; if (h) c += COST.press; }
        const s = GD.cloneState(f.s);
        for (let k = 0; k < n && !s.dead && !s.done; k++) GD.step(w, s, { press: k === 0 && change && !!h, held: !!h });
        if (s.dead) continue;
        c += air * wallCost(GD, near(boxes, s.x), s); since = Math.min(BRISK, since + n);
        const key = Math.round(s.y / 3) + "," + Math.round(s.vy / 0.5) + "," + h + "," + s.grav + "," + (s.sp || 0) + "," + (s.mini ? 1 : 0) + s.mode + Math.round(s.x / 8) + "," + (since >= BRISK ? 2 : since >= QUICK ? 1 : 0) +
          (s.p2 ? "," + Math.round(s.p2.y / 3) + "," + Math.round(s.p2.vy / 0.5) + "," + s.p2.grav : "");
        const was = next.get(key); if (!was || was.cost > c) next.set(key, { s, h, since, cost: c, up: f, t });
      }
      front = [...next.values()];
      if (!front.length) { debug(`no flight past tick ${t}`); return null; }
      if (front.length > beam) { front.sort((p, q) => p.cost - q.cost); front.length = beam; }
    }
    // the ends that carry on: the old inputs after the stretch still live (the whole level when they can)
    const inputsOf = f => { const h = held.slice(); for (let q = f; q.up; q = q.up) for (let k = q.t; k < Math.min(q.t + SLOT, b); k++) h[k] = q.h; return eventsOf(h); };
    front.sort((p, q) => p.cost - q.cost);
    let best = null, tried = 0; const live = [];
    for (const f of front) {
      if (f.cost >= before.cost - 0.5 || (best && f.cost >= best.cost)) break;
      const s = GD.cloneState(f.s); let h = f.h, t = b;
      for (; t < b + TPS * 1.5 && !s.dead && !s.done; t++) { GD.step(w, s, { press: !!held[t] && !h, held: !!held[t] }); h = held[t]; }
      if (s.dead) { live.push({ f, t }); continue; }
      if (tried++ >= FINALS) break;
      const ev = inputsOf(f), r = GD.run(w, ev);
      if (r.done && !GD.skipCheck(w, r.path, ev)) best = { ev, r, cost: f.cost }; else live.push({ f, t: r.path.length });
    }
    // none does as it is: the longest living ones, for the caller's mender (tools/seedsolve.js)
    if (!best && o.mend) { live.sort((p, q) => q.t - p.t || p.f.cost - q.f.cost);
      for (const l of live.slice(0, o.mends || 4)) { const ev = o.mend(inputsOf(l.f)); if (!ev) continue; const r = GD.run(w, ev);
        if (r.done && !GD.skipCheck(w, r.path, ev)) { best = { ev, r, cost: l.f.cost }; break; } } }
    if (!best) { debug(`${front.length} ends, none carries on (cheapest ${front[0].cost.toFixed(1)}, was ${before.cost.toFixed(1)}; ${live.length} cheaper ones die)`); return null; }
    let to = a; while (to < best.r.path.length && best.r.path[to].mode === path[a].mode) to++;
    const after = measure(GD, boxes, best.r.path, best.ev, a, to, air);
    return after.cost < before.cost - 0.5 ? { events: best.ev, before, after } : null;
  }
  // every flying stretch of a route, last one first (the ways in stay as they are). A calmer flight is kept only when a hand that is a
  // little late and a little off (lib/flyhand.js) dies in it no more often than in the old one.
  function calmAll(GD, w, events, o) {
    o = o || {}; const FH = o.hand, out = { events, done: [], left: [] };
    const danger = (ev, a, b, mode) => FH ? FH.rate(GD, w, GD.run(w, ev), { mode, a, b, events: ev, trials: 12 }).mean : 0;
    const list = stretches(GD, w, events).filter(s => s.to - s.from >= TPS && (s.short || s.presses >= 3) && (!o.only || o.only(s)));
    for (const s of list.reverse()) {
      let row = null, was = null, kept = false;
      // harder for a hand = it hugs the walls to save a press: once more with the walls costing more. (Walls at 20: Deadlocked's
      // first wave keeps one short leg of eight, but with two 25 ms inputs in the straight tube at block 157-183 where the quick taps have 80.)
      for (const air of AIR) {
        const r = calm(GD, w, out.events, Object.assign({}, o, { from: s.from, to: s.to, air })); if (!r) break;
        if (was === null) was = danger(out.events, s.from, s.to, s.mode);
        const now = danger(r.events, s.from, s.to, s.mode);
        row = { mode: s.mode, from: s.from, to: s.to, presses: [r.before.presses, r.after.presses], short: [r.before.short, r.after.short], hand: [+was.toFixed(2), +now.toFixed(2)], air };
        // more presses for next to nothing is no gain, and the next round would take them out again (Geometrical Dominator's last ship: 3 -> 5 -> 3)
        if (r.after.presses > r.before.presses && r.after.short >= r.before.short && was - now < 0.05) continue;
        if (now <= was + (r.before.short > r.after.short ? 0.1 : 0.03)) { out.events = r.events; out.done.push(row); kept = true; break; }
      }
      if (!kept && (row || s.short)) out.left.push(row ? Object.assign(row, { why: "harder for a hand" }) : s);
    }
    return out;
  }
  const API = { calm, calmAll, stretches };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.CalmFly = API;
})(typeof window !== "undefined" ? window : globalThis);
