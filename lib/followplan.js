// Following a DRAWN path: the presses that take a level along the route someone drew, not just any route that lives
// (Evgeni 2026-12-15, Rainbow Road from his layout: "I marked all the path ... there shouldn't be skips"). The planner plays
// the level greedily: it runs until the player dies or strays from the drawn path (off by more than `tol` units for `stray`
// ticks in a row), then tries a new input at each tick of a window before that point (a tap, or a press held for one of the
// mode's lengths: robot jump heights, ship climbs), each played only `look` ticks past the trouble from a saved state, and keeps
// the one that gets furthest, closest to the path. Fixed inputs (dash holds) are given as x spans and never moved.
//   const FP = require("../lib/followplan.js");
//   const r = FP.follow(GD, w, { exp: s => y | null, fixed: [{ x0, x1 }], tol: 60, stray: 60 })
//     -> { events: [{tick, type}], ok, dead, why, x, stuck, dev: {mean, max}, log: [...] }
// exp(s) = where the drawn path wants the player's centre (world y) at the state's x, or null where it does not care.
// Pure JS (node and browser).
(function (OUT) {
  "use strict";
  const clone = s => { const c = { ...s }; c.used = s.used.slice(); return c; };
  const HOLDS = { cube: [1], ball: [1], spider: [1], ufo: [1], wave: [1, 12, 30], swing: [1], robot: [1, 8, 16, 28, 44], ship: [4, 10, 18, 28, 42, 60, 90] };

  function follow(GD, w, o) {
    o = o || {};
    const tol = o.tol || 60, stray = o.stray || 60, look = o.look || 260, win = o.win || 150, every = o.every || 2, maxN = o.max || 2000;
    GD.run(w, [{ tick: 0, type: "release" }]);   // sets the physics environment up (run's envFresh)
    const s0 = GD.startState(w), max = GD.maxTicksOf(w);
    const t1 = clone(s0); GD.step(w, t1, { press: false, held: false });
    const vt = t1.x - s0.x, tickAt = x => Math.max(0, Math.ceil((x - s0.x) / vt));
    const fixed = (o.fixed || []).map(f => ({ a: tickAt(f.x0), b: tickAt(f.x1) }));
    const inputs = [];   // { a: press tick, b: release tick }
    const evMap = list => { const m = new Map(); for (const i of list) { m.set(i.a, "press"); if (!m.has(i.b)) m.set(i.b, "release"); } return m; };
    const all = extra => fixed.concat(inputs, extra ? [extra] : []);
    // play from a checkpoint {s, held} to tick `until` (or death / stray / the end); returns where it stopped and why
    function play(cp, ev, until, devAcc) {
      const s = clone(cp.s); let held = cp.held, bad = 0, badAt = -1, devSum = 0, devN = 0;
      const cps = [];
      while (!s.dead && !s.done && s.tick < until && s.tick < max) {
        if (cps && s.tick % 30 === 0) cps.push({ s: clone(s), held });
        const e = ev.get(s.tick); let press = false;
        if (e === "press") { press = true; held = true; } else if (e === "release") held = false;
        GD.step(w, s, { press, held });
        const y = o.exp && !free.some(f => s.tick >= f[0] && s.tick < f[1]) ? o.exp(s) : null;
        if (y != null && !s.dead) { const d = Math.abs(s.y - y); devSum += d; devN++; if (d > tol) { if (!bad) badAt = s.tick; if (++bad > stray) return { tick: badAt, why: "strays from the path", s, held, cps, devSum, devN, stray: true }; } else bad = 0; }
        else bad = 0;
      }
      return { tick: s.tick, why: s.dead ? s.why : s.done ? "done" : "until", s, held, cps, devSum, devN, dead: s.dead, done: s.done };
    }
    let cps = [{ s: clone(s0), held: false }];
    const cpBefore = t => { let c = cps[0]; for (const p of cps) { if (p.s.tick <= t) c = p; else break; } return c; };
    const log = [];
    const free = [];   // tick spans where no input keeps to the path: played for life only
    let stuck = null, backs = 0;
    const banned = [];   // [a0, a1, d]: candidates tried and taken back (they led nowhere)
    for (let n = 0; n < maxN; n++) {
      const ev = evMap(all()), from = cps[cps.length - 1];
      const r = play(from, ev, max);
      cps = cps.filter(c => c.s.tick < from.s.tick).concat(r.cps);
      if (r.done || (!r.dead && !r.stray)) { log.push(`clears at x ${r.s.x.toFixed(0)}`); break; }
      const D = r.tick;
      const busyEnd = Math.max(0, ...inputs.map(i => i.b), ...fixed.filter(f => f.a <= D).map(f => f.b));
      const lo = Math.max(busyEnd + 2, D - win);
      const mode = r.s.mode;
      let best = null;
      for (let t = r.stray ? D + stray : D; t >= lo; t -= every) {
        if (fixed.some(f => t >= f.a - 1 && t <= f.b + 1)) continue;
        const cp = cpBefore(t);
        for (const d of HOLDS[mode] || [1]) {
          const cand = { a: t, b: t + d };
          if (banned.some(z => t >= z[0] && t <= z[1] && z[2] === d)) continue;
          if (fixed.some(f => cand.b >= f.a - 1 && cand.a <= f.b)) continue;
          const q = play(cp, evMap(all(cand)), D + look);
          const reach = q.done ? Infinity : q.tick, dev = q.devN ? q.devSum / q.devN : 0;
          if (!best || reach > best.reach || (reach === best.reach && dev < best.dev)) best = { cand, reach, dev, why: q.why };
        }
      }
      if (!best || best.reach <= D) {
        if (r.stray) { free.push([D - stray, D + 240]); cps = cps.filter(c => c.s.tick < D - stray); log.push(`  ${(D / 240).toFixed(2)} s x ${r.s.x.toFixed(0)}: nothing keeps to the path here, playing it for life`); continue; }
        // no single input gets on: hand the stretch to a full search (o.rescue: from a state about 1.5 s back, the last inputs
        // there taken out, to 1 s past the trouble), and go on following from its end
        if (o.rescue && backs < (o.rescues || 60)) {
          backs++;
          const back = Math.max(0, D - 360), keep = inputs.slice(), cpsKeep = cps.slice();
          while (inputs.length && inputs[inputs.length - 1].a >= back) inputs.pop();
          cps = cps.filter(c => c.s.tick <= back); const cp = cps[cps.length - 1];
          const gx = r.s.x + 300, evs = o.rescue(cp.s, cp.held, gx);
          if (evs) {
            let a0 = null;
            for (const e of evs.slice().sort((p, q) => p.tick - q.tick)) {
              if (e.tick < cp.s.tick || fixed.some(f => e.tick >= f.a - 1 && e.tick <= f.b + 1)) continue;
              if (e.type === "press" && a0 == null) a0 = e.tick; else if (e.type === "release" && a0 != null) { inputs.push({ a: a0, b: Math.max(e.tick, a0 + 1) }); a0 = null; }
            }
            if (a0 != null) inputs.push({ a: a0, b: a0 + 1 });
            inputs.sort((p, q) => p.a - q.a);
            log.push(`  ${(D / 240).toFixed(2)} s x ${r.s.x.toFixed(0)} (${r.why}): searched from ${(cp.s.tick / 240).toFixed(2)} s`); continue;
          }
          inputs.length = 0; inputs.push(...keep); cps = cpsKeep;   // the search found nothing: back as it was
        }
        if (!o.rescue && inputs.length && backs < (o.backs || 300)) {   // take the last input back and try another
          const last = inputs.pop(); backs++; banned.push([last.a - 3, last.a + 3, last.b - last.a]);
          cps = cps.filter(c => c.s.tick <= last.a); if (o.verbose) log.push(`  back: drop the input at ${(last.a / 240).toFixed(3)} s`); continue;
        }
        stuck = { t: +(D / 240).toFixed(2), x: Math.round(r.s.x), y: Math.round(r.s.y), mode, why: r.why };
        log.push(`  STUCK at ${stuck.t} s x ${stuck.x} (${r.why}, ${mode})`); break;
      }
      inputs.push(best.cand); inputs.sort((p, q) => p.a - q.a);
      cps = cps.filter(c => c.s.tick <= best.cand.a);
      if (o.verbose) log.push(`  ${mode} ${best.cand.b - best.cand.a > 1 ? "hold " + (best.cand.b - best.cand.a) : "tap"} at ${(best.cand.a / 240).toFixed(3)} s (x ${(s0.x + vt * best.cand.a).toFixed(0)}): ${r.why} at x ${r.s.x.toFixed(0)}`);
    }
    // the final run, and how far it keeps from the drawn path
    const events = [];
    for (const i of all()) events.push({ tick: i.a, type: "press" }, { tick: i.b, type: "release" });
    events.sort((p, q) => p.tick - q.tick || (p.type === "release" ? -1 : 1));
    const fin = GD.run(w, events);
    let sum = 0, nn = 0, mx = 0, mxAt = 0;
    for (const s of fin.path) { const y = o.exp ? o.exp(s) : null; if (y == null) continue; const d = Math.abs(s.y - y); sum += d; nn++; if (d > mx) { mx = d; mxAt = s.x; } }
    return { events, inputs: inputs.length, ok: !fin.dead, dead: fin.dead, why: fin.why, x: fin.end.x, path: fin.path, stuck, dev: { mean: nn ? +(sum / nn).toFixed(1) : 0, max: Math.round(mx), at: Math.round(mxAt) }, log };
  }
  OUT.FOLLOWPLAN = { follow, HOLDS };
})(typeof module !== "undefined" ? module.exports : (window.FOLLOWPLAN = window.FOLLOWPLAN || {}));
