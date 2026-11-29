// lib/solvetools.js -- small solver tools a reasoning helper (tools/stuckhelp.js) or a session calls when the full search is
// stuck (Evgeni 2026-11-29: the AI says "that's roughly the path", an agent with solver tools closes the loop itself).
// Node and browser, no dependencies; the CLI is tools/solvetools.js. Positions are world x / y in units (30 a block).
//   at(w, events, tick)                      the route's state at a tick (replay)
//   solveTo(w, from, region, opts)           the sweep from a state until the player is inside a region
//                                            {x0, x1, y0?, y1?, mode?, grav?} -> {ok, events (absolute ticks), state, why}
//   solveIn(w, from, corridor, opts)         the sweep, dropping every state outside the corridor: [{x0, x1, y0, y1, p2y0?, p2y1?}]
//                                            bands (a state whose x is in no band is free); opts.to = an x to stop at (won there)
//   replay(w, events)                        {done, dead, why, killer, end, path}
//   whatKills(w, events, opts)               the killer of a route that dies, the last presses, and for each of them the shifts
//                                            (-k..+k ticks), drops and an added tap near the death that live longer
(function (G) {
  const GD = (typeof module !== "undefined" && module.exports) ? require("./physics.js") : G;
  const PX = s => GD.progressX ? GD.progressX(s) : s.x;
  const inBand = (b, s) => { const [X, Y] = GD.worldXY ? GD.worldXY(s) : [s.x, s.y];
    if (X < b.x0 || X > b.x1) return null;
    const ok1 = (b.y0 == null || Y >= b.y0) && (b.y1 == null || Y <= b.y1);
    const ok2 = !s.p2 || ((b.p2y0 == null || s.p2.y >= b.p2y0) && (b.p2y1 == null || s.p2.y <= b.p2y1));
    return ok1 && ok2; };
  function at(w, events, tick) { const r = GD.run(w, events, { path: true }); return r.path[Math.min(tick, r.path.length - 1)]; }
  function replay(w, events) { const r = GD.run(w, events, { path: true }); return { done: !!r.done, dead: !!r.dead, why: r.why, killer: r.killer, end: r.path[r.path.length - 1], path: r.path }; }
  function solveTo(w, from, region, opts) {
    opts = opts || {};
    const goal = s => { const [X, Y] = GD.worldXY ? GD.worldXY(s) : [s.x, s.y];
      return X >= region.x0 && X <= region.x1 && (region.y0 == null || Y >= region.y0) && (region.y1 == null || Y <= region.y1) &&
        (region.mode == null || s.mode === region.mode) && (region.grav == null || s.grav === region.grav); };
    const r = GD.solveFrom(w, from, Object.assign({ noTraps: true }, opts, { goal }));
    return { ok: !!r.ok, events: r.ok ? r.events : r.trail || [], why: r.why, dieAt: r.dieAt ? +(PX(r.dieAt) / 30).toFixed(1) : null, goalTick: r.goalTick };
  }
  function solveIn(w, from, corridor, opts) {
    opts = opts || {};
    const keep = s => { for (const b of corridor) { const v = inBand(b, s); if (v !== null) return v; } return true; };
    const goal = opts.to != null ? (s => PX(s) >= opts.to) : null;
    const r = GD.solveFrom(w, from, Object.assign({ noTraps: true }, opts, { keep }, goal ? { goal } : {}));
    return { ok: !!r.ok, events: r.ok ? r.events : r.trail || [], why: r.why, dieAt: r.dieAt ? +(PX(r.dieAt) / 30).toFixed(1) : null };
  }
  function whatKills(w, events, opts) {
    opts = opts || {}; const K = opts.k || 24;
    const base = replay(w, events); if (base.done) return { clears: true };
    const endX = PX(base.end), presses = events.map((e, i) => ({ e, i })).filter(x => x.e.type === "press" && x.e.tick < base.end.tick).slice(-(opts.last || 4));
    const alts = [];
    const tryEv = (ev, what) => { const q = replay(w, ev.slice().sort((a, b) => a.tick - b.tick)); const x = q.done ? Infinity : PX(q.end); if (x > endX + 15) alts.push({ what, reaches: x === Infinity ? "end" : +(x / 30).toFixed(1) }); };
    for (const { e, i } of presses) {
      const rel = events.findIndex((x, k) => k > i && x.type === "release");
      for (let d = -K; d <= K; d += 2) { if (!d) continue; const ev = events.map((x, k) => k === i || k === rel ? { ...x, tick: x.tick + d } : x); tryEv(ev, `press ${e.tick} moved ${d > 0 ? "+" : ""}${d}`); }
      tryEv(events.filter((x, k) => k !== i && k !== rel), `press ${e.tick} dropped`);
    }
    for (let t = base.end.tick - 120; t < base.end.tick; t += 4) tryEv(events.concat([{ tick: t, type: "press" }, { tick: t + 4, type: "release" }]), `tap added at ${t}`);
    alts.sort((a, b) => (b.reaches === "end" ? 1e9 : b.reaches) - (a.reaches === "end" ? 1e9 : a.reaches));
    const k = base.killer;
    return { clears: false, dies: +(endX / 30).toFixed(1), tick: base.end.tick, why: base.why, killer: k ? { id: k.id, x: k.x, y: k.y } : null, mode: base.end.mode, p2: !!base.end.p2, alternatives: alts.slice(0, opts.top || 8) };
  }
  const OUT = { at, replay, solveTo, solveIn, whatKills };
  if (typeof module !== "undefined" && module.exports) module.exports = OUT; else G.SOLVETOOLS = OUT;
})(typeof window !== "undefined" ? (window.GD = window.GD || {}) : {});
