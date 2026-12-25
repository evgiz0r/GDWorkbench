// lib/flyhand.js -- A HAND THAT FLIES IMPERFECTLY (Evgeni 2026-12-23: "swing easier", "play and judge them yourself"). A planned flight clears by
// definition, so its walls say nothing about how hard it is to fly. Here a player who knows where the route goes, but sees it LAG_MS
// late and aims NOISE units off, takes over from the route every half second for 0.75 s: the share that dies is how hard that spot is.
// The model is the one of tools/awkward.js (the "Catch awkward gameplay" check), which calls the spots that stand out; here the number
// itself is used, so a generator can give a corridor the air its tier asks for (tools/smoothfly.js, tools/smoothship.js).
//   rate(GD, w, run, {mode, events, a, b, trials, every, seed, noise}) -> {mean, worst, at: [{t, v}]}   run = GD.run(w, events); a..b = ticks
// Pure; works in node and the browser.
(function (root) { "use strict";
  const LAG_MS = 60, NOISE = 7, TPS = 240, SWING_AHEAD = 40, SWING_G = 0.086, SWING_SLACK = 20;
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  // the route's full states every `every` ticks from a to b
  function states(GD, w, events, ticks) { const want = new Set(ticks), out = new Map(), last = Math.max(...ticks), P = []; for (const e of events.slice().sort((x, y) => x.tick - y.tick)) if (e.type === "press") P.push([e.tick, e.tick + 1]); else if (P.length) P[P.length - 1][1] = Math.max(P[P.length - 1][0] + 1, e.tick);
    const s = GD.startState(w); let k = 0; while (!s.dead && !s.done && s.tick <= last) { const t = s.tick; if (want.has(t)) out.set(t, GD.cloneState(s)); while (k < P.length && P[k][1] <= t) k++; const p = P[k], h = !!p && t >= p[0] && t < p[1]; GD.step(w, s, { press: h && t === p[0], held: h }); }
    return out; }
  // A ufo is flown by its clicks: the route's own, each one a little early or late (SLIP ticks), and later when he is above the route, sooner when
  // under it. (Until 2026-12-23 it was steered like a ship, by looking 20 ticks of full speed ahead: that hand clicked far too much and died in
  // every room, whatever its walls.) -> pressNow(s), asked once a tick
  const SLIP = 8;
  function clicks(path, s, R) { let t = s.tick, at = null; const kick = t => { const a = path[t], b = path[t + 1]; return a && b && (b.vy - a.vy) * (s.grav < 0 ? -1 : 1) > 2; };
    const arm = () => { while (t + 1 < path.length && !kick(t)) t++; at = t + 1 < path.length ? t + gauss(R) * SLIP : Infinity; t++; }; arm();
    return z => { const p = path[Math.min(path.length - 1, z.tick)], over = (z.y - p.y) * (z.grav < 0 ? -1 : 1); if (z.tick < at + Math.max(-14, Math.min(14, over * 0.6))) return false; arm(); return true; }; }
  function fly(GD, w, path, mode, s, end, R, noise) { if (noise == null) noise = NOISE; const click = mode === "ufo" ? clicks(path, s, R) : null; let down = 0; const lag = Math.round(LAG_MS * TPS / 1000), yAt = t => path[Math.max(0, Math.min(path.length - 1, t))].y, hist = []; let held = false, off = gauss(R) * noise, seenY = s.y, seenV = s.vy, press = false, cool = 0;
    while (!s.dead && !s.done && s.tick < end) { if (s.tick % 24 === 0) off = off * 0.6 + gauss(R) * noise * 0.8; hist.push([s.y, s.vy]); if (hist.length > lag) [seenY, seenV] = hist.shift();
      const e = yAt(s.tick + 9) + off - s.y; press = false; cool--;
      if (mode === "wave") { const u = s.grav < 0 ? -e : e, want = held ? u > -3 : u > 3; press = want && !held; held = want; }
      else if (mode === "ship") { const pr = s.y + s.vy * 12 * 0.9, want = yAt(s.tick + 23) + off > pr, z = s.grav < 0 ? !want : want; press = z && !held; held = z; }
      // a swing: where does this fall take me in SWING_AHEAD ticks, gravity and all (a fall the route shares needs no click), against the route there
      else if (mode === "swing") { const n = SWING_AHEAD, g = -Math.sign(s.grav) * SWING_G, pr = s.y + 0.225 * (s.vy * n + g * n * n / 2), miss = yAt(s.tick + n) + off - pr; held = false;
        if (cool <= 0 && (s.grav > 0 ? miss > SWING_SLACK : miss < -SWING_SLACK)) { press = held = true; cool = 30; } }
      else if (click) { press = click(s); if (press) down = 10; held = down-- > 0; }
      else { const pr = s.y + s.vy * 20, tgt = yAt(s.tick + 23) + off; held = false; if (cool <= 0 && (s.grav > 0 ? pr < tgt - 14 : pr > tgt + 14)) { press = held = true; cool = 24; } }
      GD.step(w, s, { press, held }); }
    return s; }
  function rate(GD, w, run, o) { const n = o.trials || 16, R = rng(o.seed || 7), ticks = []; for (let t = o.a + 2; t < o.b - 60; t += o.every || 120) ticks.push(t); if (!ticks.length) return { mean: 0, worst: 0, at: [] };
    const S = states(GD, w, o.events, ticks), at = []; for (const t of ticks) { const s0 = S.get(t); if (!s0) continue; let dead = 0; for (let j = 0; j < n; j++) { const s = GD.cloneState(s0); if (fly(GD, w, run.path, o.mode, s, Math.min(o.b - 2, t + 180), R, o.noise).dead) dead++; } at.push({ t, v: dead / n }); }
    return { mean: at.reduce((x, q) => x + q.v, 0) / (at.length || 1), worst: Math.max(0, ...at.map(q => q.v)), at }; }
  const api = { rate, fly, clicks, LAG_MS, NOISE }; if (typeof module !== "undefined" && module.exports) module.exports = api; else root.GDFLYHAND = api;
})(typeof self !== "undefined" ? self : this);
