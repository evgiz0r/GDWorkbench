// lib/runcache.js -- GD.run, exact, without replaying what an earlier run already played.
//
// The route planner (lib/natural.js), the windows (lib/windows.js), firmUp and the no-skip checks call GD.run
// thousands of times on one world, each with an input list that differs from an earlier one in one spot (a tap
// moved, a press dropped, a hold cut). Each call replayed the whole level from tick 0: Hexagon Force's viewer
// route took ~15 min after a 9.5 min solve (2026-11-24). Here a run:
//   1. starts from the state of a cached run on the same world at the first tick where their inputs differ
//      (the states before it are the same: step() is a pure function of the world, the state and the input);
//   2. once past the last tick where they differ, checks every few ticks whether its state is EXACTLY the cached
//      run's state at that tick (every field, objects compared by content) with the same button; from there on
//      the two runs are the same, so it takes the cached tail and the cached end.
// The result is the same object shape as GD.run's ({ path, dead, done, why, killer, end }). Path states are shared
// with the cached runs (GD.run's states are snapshots nobody writes to); the path array itself is new.
// { until: tick } stops a run that has not joined by that tick: checks that ask about one spot need no more (partial: true).
// Such a run is kept only when no earlier run held most of what it played: a world never run whole (a tried block, a moved portal) replayed
// the level from its start for every question asked about one spot (2026-12-23: 293 s of a 298 s job in tools/portalstack.js). A kept
// part is only started from, never joined: it has no end.
// { from: tick }: the path from that tick on (path[0] is that tick).
// { verdict: true }: only how the run ends: no path, ticks = how many states it would have. The run is not kept for later ones.
// GDLM_RUNCACHE=0 (node) or GD.RUNCACHE = false turns it off. Test: node tests/runcache.js (cached == plain).
(function (root) {
  const KEEP = 6, EVERY = 8, PART = 480;
  let GD = null;
  const off = () => GD.RUNCACHE === false || (typeof process !== "undefined" && process.env && process.env.GDLM_RUNCACHE === "0");

  // the inputs as GD.run reads them: a number is a 1-tick tap; a later event on the same tick wins. The map is GD.run's
  // own (it looks up whole ticks only); the list, used to compare runs, keeps only what GD.run can ever read: a
  // fractional, negative or non-number tick never fires there (score.js's moved inputs had ticks like 100.5, and
  // the cache indexed path[100.5]: a crash, gd-style 2026-11-24)
  function norm(events) {
    const ev = new Map();
    for (const e of events || []) {
      if (typeof e === "number") { ev.set(e, "press"); if (!ev.has(e + 1)) ev.set(e + 1, "release"); }
      else if (e) ev.set(e.tick, e.type);
    }
    const list = [...ev.entries()].filter(([t]) => Number.isInteger(t) && t >= 0).sort((a, b) => a[0] - b[0]);
    return { map: ev, list };
  }
  // first and last tick where two input lists differ (Infinity / -1 when the same)
  function diff(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[i][0] === b[i][0] && a[i][1] === b[i][1]) i++;
    const first = i < a.length || i < b.length ? Math.min(i < a.length ? a[i][0] : Infinity, i < b.length ? b[i][0] : Infinity) : Infinity;
    let j = a.length - 1, k = b.length - 1;
    while (j >= i && k >= i && a[j][0] === b[k][0] && a[j][1] === b[k][1]) { j--; k--; }
    const last = Math.max(j >= i ? a[j][0] : -1, k >= i ? b[k][0] : -1);
    return { first, last };
  }
  // the button before tick t
  function heldAt(list, t) { let h = false; for (const [tk, ty] of list) { if (tk >= t) break; if (ty === "press") h = true; else if (ty === "release") h = false; } return h; }
  const clone = s => GD.cloneState(s);
  // two lists or maps that surely differ, without writing either out: one value that is not the same, and the entry that told them
  // apart last time is looked at first (a trigger fired a tick later in one run than in the other stays so to the end)
  const TOLD = {};
  function differ(field, x, y) {
    const q = TOLD[field]; if (q !== undefined && x[q] !== y[q] && !(isObj(x[q]) && isObj(y[q]))) return true;
    for (const i in x) { const p = x[i], r = y[i]; if (p !== r && !(isObj(p) && isObj(r))) { TOLD[field] = i; return true; } }
    for (const i in y) if (!(i in x)) { TOLD[field] = i; return true; }
    return false;
  }
  // every field the same, objects by content; the cheap fields first (y and vy settle it on nearly every tick, and the lists of
  // used orbs and fired triggers are long)
  const isObj = x => x !== null && typeof x === "object";
  function same(a, b) {
    for (const k in a) { const x = a[k], y = b[k]; if (x !== y && !(isObj(x) && isObj(y))) return false; }
    for (const k in b) if (!(k in a)) return false;
    for (const k in a) { const x = a[k], y = b[k]; if (x !== y && isObj(x) && isObj(y) && differ(k, x, y)) return false; }
    for (const k in a) { const x = a[k]; if (x !== b[k] && JSON.stringify(x) !== JSON.stringify(b[k])) return false; }
    return true;
  }

  function install(G) {
    if (!G.run || G.run.cached) return;
    GD = G;
    const plain = GD.run, caches = new WeakMap();
    const run = function (w, events, o) {
      // player 2's button (GDLM_ROOMS: an event with p2) is GD.run's own: the cache keeps one button only
      // a recorded GD play looks one press ahead (asGame): not for the cache either
      if (off() || (o && o.asGame) || (events && events.some(e => e && e.p2))) return plain(w, events, o);
      const E = norm(events), from = o && o.from > 0 ? o.from : 0;
      let list = caches.get(w); if (!list) caches.set(w, list = []);
      // the cached run that agrees longest
      let best = null, bd = null, half = null, hd = 0;
      for (const c of list) { const d = diff(E.list, c.E.list);
        if (c.part) { const f = Math.min(d.first, c.path.length - 1); if (!half || f > hd) { half = c; hd = f; } } else if (!best || d.first > bd.first) { best = c; bd = d; } }
      // a part goes further along these inputs than any whole run does
      const part = half && hd > (best ? Math.min(bd.first, best.path.length - 1) : 0) + PART; if (part) { best = half; bd = { first: hd, last: Infinity }; }
      const out = r => { const i = list.indexOf(r.c); if (i >= 0) list.splice(i, 1); list.unshift(r.c); if (list.length > KEEP) list.pop(); return r.res; };
      // GD.run's own limit (a level that turns its gameplay, 2900, gets 3x: the old copy here cut tower climbs short, 2026-11-29)
      const max = GD.maxTicksOf ? GD.maxTicksOf(w) : Math.ceil((w.endX / (GD.SPEEDS[0].x * 60) + 5) * GD.PHYS.TPS);
      if (best && !part) {
        const L = best.path.length - 1;
        // the cached run ended (died, finished or timed out) before the inputs differ: this run is the same
        if (L < bd.first && o && o.verdict) return { ...best.res, ticks: best.path.length, end: clone(best.res.end) };
        if (L < bd.first) return out({ c: best, res: { ...best.res, path: best.path.slice(from), end: clone(best.res.end) } });
      }
      const stop = o && o.until < max ? o.until : max, T = best ? Math.min(bd.first, stop) : 0, verdict = !!(o && o.verdict);
      // path = the states from tick p0 on; what the cached run already holds before that is only copied when the run is kept
      const s = best ? clone(best.path[T]) : GD.startState(w), p0 = best ? Math.min(from, T) : 0, tail = verdict ? null : best ? best.path.slice(p0, T + 1) : [clone(s)];
      let held = best ? heldAt(E.list, T) : false, joined = null;
      while (!s.dead && !s.done && s.tick < stop) {
        const e = E.map.get(s.tick);
        let press = false;
        if (e === "press") { press = true; held = true; }
        if (e === "release") held = false;
        GD.step(w, s, { press, held });
        if (!verdict) tail.push(clone(s));
        // back on the cached run: same tick, same state, same button, same inputs from here on
        if (best && s.tick > bd.last && s.tick % EVERY === 0 && s.tick < best.path.length && held === heldAt(best.E.list, s.tick) && same(s, best.path[s.tick])) { joined = best; break; }
      }
      if (verdict) { const r = joined ? joined.res : s, part = !joined && !s.dead && !s.done && s.tick < max;
        return { dead: r.dead, done: r.done, why: r.why, killer: r.killer, end: clone(joined ? r.end : s), ticks: joined ? joined.path.length : s.tick + 1, ...(part ? { partial: true } : {}) }; }
      // stopped by o.until: marked, and kept as a part when much of it was new
      if (!joined && !s.dead && !s.done && s.tick < max) {
        if (s.tick - T > PART) { const i = list.findIndex(c => c.part); if (i >= 0) list.splice(i, 1);   // (one part a world: the newest)
          list.push({ E, part: true, path: p0 ? best.path.slice(0, p0).concat(tail) : tail }); if (list.length > KEEP) list.splice(KEEP - 1, 1); }
        return { path: tail.slice(from - p0), dead: s.dead, done: s.done, why: s.why, killer: s.killer, end: clone(s), partial: true }; }
      const path = p0 ? best.path.slice(0, p0).concat(tail) : tail;
      let res;
      if (joined) {
        for (let t = s.tick + 1; t < joined.path.length; t++) path.push(joined.path[t]);
        res = { path, dead: joined.res.dead, done: joined.res.done, why: joined.res.why, killer: joined.res.killer, end: clone(joined.res.end) };
      } else res = { path, dead: s.dead, done: s.done, why: s.why, killer: s.killer, end: clone(s) };
      const c = { E, path, res: { dead: res.dead, done: res.done, why: res.why, killer: res.killer, end: res.end } };
      return out({ c, res: { ...res, path: path.slice(from) } });
    };
    run.cached = true; run.plain = plain;
    GD.run = run;
  }
  root.installRunCache = install;
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
