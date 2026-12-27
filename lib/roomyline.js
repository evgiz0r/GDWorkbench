// lib/roomyline.js -- THE LINE A PERSON WOULD TAKE THROUGH A STRETCH (2026-12-27, Evgeni watching RobTop's main levels: Can't Let Go at
// 58 s "instead of dropping and using an orb, you do some hard timing", at 61.4 s "some crazy jump instead of falling").
// The solver keeps the fewest presses, so it jumps off the last tick of a ledge where falling and jumping a moment later is easy, and
// goes round orbs. lib/difficulty.js easierRoute tries small changes round one press; a line with other presses in it (three easy jumps
// for one hard one) is out of its reach. Here a stretch is played again the way a hand plays it: short taps, only where a tap does something
// (standing on something, or in reach of an orb), every line that is back on the old route where that stands on something. The lines are
// priced by the room round their presses (how many frames earlier and later still live) and the easiest wins.
//   roomy(GD, w, events, {from, to, reach, step, max, ms, price, mend, debug}) -> {events, back, shift, cost, lines} or null (no line gets back to the old route)
//     from = a tick before the hard press, to = the first tick it may be back on the old route; price(room) -> how hard (default below)
//   roomOf(GD, w, events, {from, to, live, cap}) -> [{tick, early, late, mode}]   each press moved alone, the rest as it is; counted to cap (40) ticks
// Cube, ball, robot and spider; a flown stretch is lib/calmfly.js's. Test: node tests/roomyline.js. Used by tools/roomy.js.
(function (root) { "use strict";
  const CAP = 40, TAP = 14, APART = 20, ROBOT = [14, 40, 64], SAME = 3, ORBS = new Set([36, 84, 141, 1022, 1330, 1333, 1594, 1704, 1751]);
  const hardOf = room => room.reduce((m, x) => { const k = Math.min(x.early, x.late); return m + 0.4 + (k >= 16 ? 0 : 12 * Math.pow(1 - k / 16, 3)); }, 0);
  // stands (or hangs) on something at tick t: the height does not change
  const stands = (p, t) => p[t - 1] && p[t + 1] && Math.abs(p[t].y - p[t - 1].y) < 1e-6 && Math.abs(p[t + 1].y - p[t].y) < 1e-6 && !p[t].dashing;

  function roomy(GD, w, events, o) {
    const base = GD.run(w, events), path = base.path, debug = o.debug || (() => {}), max = o.max || 7, price = o.price || hardOf;
    if (!base.done) return null;
    const orbs = w._tapOrbs || (w._tapOrbs = w.items.filter(b => b.kind === "orb" && !b.dyn).sort((a, b) => a.o.x - b.o.x));
    // the orbs a trigger moves or hides: where they are at that moment
    const moved = w._tapMoved || (w._tapMoved = { posed: (w.posed || []).filter(q => { const b = w.items.find(it => it.i === q.i); return b ? b.kind === "orb" : ORBS.has(q.o.id); }) });
    if (moved.posed.length && !moved.all) { moved.all = moved.posed; moved.reach = moved.all.map(q => (w.items.find(it => it.i === q.i) || {}).reach || [-Infinity, Infinity]); }
    if (moved.all && !moved.base) for (const k in w) if (k !== "posed" && !(k in moved)) moved[k] = w[k];
    // back on the old route: where that has stood still for a few ticks
    let T = o.to; const last = Math.min(path.length - 4, o.to + (o.reach || 720));
    while (T < last && !(stands(path, T) && stands(path, T - 3)) && path[T].mode === path[T - 1].mode) T++;
    // a portal into another mode comes first: the line may go through it a little higher or lower (the clear check decides)
    const gate = T < last && path[T].mode !== path[T - 1].mode, slack = gate ? (o.mend ? 45 : 12) : 0.1;
    if (T >= last) { debug("the old route never stands on anything again in reach"); return null; }
    const head = events.filter(e => e.tick < o.from), after = events.filter(e => e.tick >= T);
    if (head.length && head[head.length - 1].type === "press") head.push({ tick: o.from, type: "release" });
    if (after.length && after[0].type === "release") after.shift();
    const inputs = taps => { const v = head.slice(); taps.forEach(([t, len], i) => { v.push({ tick: t, type: "press" }, { tick: Math.min(t + len, taps[i + 1] ? taps[i + 1][0] - 4 : T - 1), type: "release" }); }); return v; };
    const by = (s, x, y) => Math.abs(x - s.x) < 36 && Math.abs(y - s.y) < 36;
    const near = s => orbs.some(b => by(s, b.o.x, b.o.y)) || (!!moved.all && (moved.posed = moved.all.filter((q, i) => moved.reach[i][0] < s.x + 40 && moved.reach[i][1] > s.x - 40)).length > 0 && GD.posedObjects(moved, s).some(q => !q.off && by(s, q.o.x, q.o.y)));
    let found = [], tries = 0;
    for (const step of o.step ? [o.step] : [16, 8, 5]) {
      const until = Date.now() + (o.ms || 2500), at = new Map(), met = new Map(), known = found; found = []; let full = true;
      const add = (t, taps) => { if (!at.has(t)) at.set(t, []); at.get(t).push(taps); };
      // a line played to where it dies or joins, and every next tap it could take, kept by moment
      const play = taps => {
        tries++; const p = GD.run(w, inputs(taps), { until: T + 2 }).path;
        if (p.length > T && Math.abs(p[T].y - path[T].y) < slack && Math.abs(p[T].x - path[T].x) < 0.6 && (gate || stands(p, T)) && p[T].grav === path[T].grav && p[T].mode === path[T].mode) found.push(taps);
        if (taps.length >= max) return;
        const from = (taps.length ? taps[taps.length - 1][0] + APART : o.from + 1), end = Math.min(p.length - 1, T - TAP - 2);
        for (let t = Math.ceil(from / step) * step; t < end; t += step) if (stands(p, t) || near(p[t])) {
          // lines that meet (same moment, about the same height and speed) go on as SAME of them
          const s = p[t], key = [t, Math.round(s.y / 5), Math.round((s.vy || 0) / 2), s.grav, s.mode].join("/"), n = met.get(key) || 0;
          if (n >= SAME) continue; met.set(key, n + 1);
          for (const len of s.mode === "robot" ? ROBOT : [TAP]) add(t, taps.concat([[t, len]]));
        }
      };
      play([]);
      for (let t = Math.ceil((o.from + 1) / step) * step; t < T && full; t += step) { for (const taps of at.get(t) || []) { if (Date.now() > until || found.length > 3000) { full = false; break; } play(taps); } at.delete(t); }
      debug(`step ${step}: ${found.length} lines in ${tries} tries${full ? "" : ", cut short"}`);
      found.forEach(x => { x.gap = step; }); const enough = found.length >= 8; found = known.concat(found);   // the few lines of a wider step stay in the choice
      if (enough || !full) break;
    }
    if (!found.length) return null;
    // a line whose taps can each move a step and still get there comes first: 40 of those are priced, and 8 from the rest
    const idOf = taps => taps.map(x => x.join(":")).join(" "), all = new Set(found.map(idOf));
    const free = taps => taps.reduce((n, [t, len], i) => n + [-taps.gap, taps.gap].filter(d => all.has(idOf(taps.map((x, k) => k === i ? [t + d, len] : x)))).length, 0) / Math.max(1, taps.length);
    const order = found.map(taps => ({ taps, free: free(taps) })).sort((a, b) => b.free - a.free).map(x => x.taps), every = Math.max(1, Math.ceil((order.length - 40) / 8));
    const priced = order.filter((_, i) => i < 40 || (i - 40) % every === 0).map(taps => { const ev = inputs(taps).concat(after); return { ev, cost: price(roomOf(GD, w, ev, { from: o.from, to: T, cap: 16, live: 300 })) }; }).sort((a, b) => a.cost - b.cost);
    const good = ev => { const r = GD.run(w, ev); return r.done && !GD.skipCheck(w, r.path, ev); };
// a speed portal met a tick sooner or later leaves the rest of the level that much ahead: the old inputs behind it move along (`shift`)
    for (const c of priced) for (const d of [0, 1, -1, 2, -2]) { const ev = d ? c.ev.map(e => e.tick >= T ? { tick: e.tick + d, type: e.type } : e) : c.ev; if (good(ev)) return { events: ev, back: T, shift: d, cost: c.cost, lines: found.length }; }
    // half a tick's way ahead can kill a one-tick press a minute later: that press moves a tick
    for (const c of priced.slice(0, 3)) { const ev = nudge(GD, w, c.ev, T); if (ev && good(ev)) return { events: ev, back: T, shift: 0, cost: c.cost, lines: found.length }; }
    // through a gate at another height the flight behind it needs a new first turn: o.mend(events) -> events or null
    if (gate && o.mend) for (const c of priced.slice(0, 3)) { const ev = o.mend(c.ev); if (ev && good(ev)) return { events: ev, back: T, shift: 0, cost: price(roomOf(GD, w, ev, { from: o.from, to: T, cap: 16, live: 300 })), lines: found.length }; }
    debug("every line leaves a later press dead"); return null;
  }

  // a route that dies long after a change: one press or release in the last 1.5 s before the death a few ticks sooner or later, 4 deaths at most
  function nudge(GD, w, events, after) {
    let ev = events, r = GD.run(w, ev);
    for (let n = 0; n < 4 && !r.done; n++) {
      const D = r.path.length; let best = null;
      for (let i = ev.length - 1; i >= 0 && ev[i].tick > D - 360 && ev[i].tick > after; i--) if (ev[i].tick < D) for (const d of [-1, 1, -2, 2, -3, 3]) {
        const t = ev[i].tick + d; if ((i && t <= ev[i - 1].tick) || (ev[i + 1] && t >= ev[i + 1].tick)) continue;
        const v = ev.slice(); v[i] = { tick: t, type: ev[i].type }; const q = GD.run(w, v); if (!best || q.done > best.q.done || (q.done === best.q.done && q.path.length > best.q.path.length)) best = { v, q };
        if (q.done) return v;
      }
      if (!best || best.q.path.length < D + 60) return null;
      ev = best.v; r = best.q;
    }
    return r.done ? ev : null;
  }

  function roomOf(GD, w, events, o) {
    o = o || {}; const path = GD.run(w, events).path, out = [], live = o.live || 480, cap = o.cap || CAP;
    events.forEach((e, i) => {
      if (e.type !== "press" || e.tick < (o.from || 0) || e.tick >= (o.to || Infinity)) return;
      const until = Math.min(path.length, e.tick + live), lo = i ? events[i - 1].tick : -1, hi = i + 1 < events.length ? events[i + 1].tick : Infinity;
      const ok = d => { const t = e.tick + d; if (t <= lo || t >= hi) return false; const v = events.slice(); v[i] = { tick: t, type: "press" }; return GD.run(w, v, { until }).path.length >= until - 1; };
      // steps that grow (1 2 3 5 8 12 16 ...), then the ticks between the last that lives and the first that dies
      const free = sign => { let d = 0, up = 1; while (d < cap && ok(sign * Math.min(cap, d + up))) { d = Math.min(cap, d + up); up = d < 3 ? 1 : d < 8 ? d - (d >> 1) : 4; } while (d < cap && up > 1 && ok(sign * (d + 1))) { d++; up--; } return d; };
      const early = free(-1), late = free(1);
      out.push({ tick: e.tick, early, late, mode: path[e.tick].mode });
    });
    return out;
  }
  const API = { roomy, roomOf, nudge, hardOf, CAP };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.RoomyLine = API;
})(typeof window !== "undefined" ? window : globalThis);
