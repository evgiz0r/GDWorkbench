// Two generated sections joined into one playable level, in node AND in the browser (the layout lab page, tools/genlab.js).
// Evgeni 2026-12-01: "a workbook specific about the layout generation ... 2 sections combined, i would be able to select two
// sides and generate a 2 section. then we will see some stats - how long, how long without skips, how to add blockers, how to
// make them balanced, which layouts are not working properly today".
//
// The level is the one lib/planreplay.js builds for a single piece (the run-up, a join in front, the map, a join after), with
// a second piece and the join between them (lib/scenejoin.js, the same join typebuild and the theme board use):
//   run-up | join0 | A | join1 (mode portal when the mode changes) | B | join2
// Both pieces' planned presses are placed by x (1x speed: x per tick is fixed), so the combo plays at once with no solve.
// A plan that dies in join1 gets a JOIN FIX: one tap or hold searched in the join (what seedsolve does for typebuild's joins).
//   Combo.build(zA, zB, {GD, SJ, PR}) -> {objects, header, levelStr, x0A, x0B, xEnd, events, tickB, ...}
//   Combo.play(C, GD) -> {ok, dieX, where: "A" | "join" | "B" | "end", path}
//   Combo.fixJoin(C, GD) -> events that clear the join, or null
//   Combo.skips(C, GD) -> presses that can be left out (tools/skippress.js's rule: the level still clears without it)
//   Combo.balance(C, GD) -> per side: difficulty v2 cost a second (tools/secbalance.js's measure), ratio, verdict
// Test: node tests/combo.js.
(function (root) {
  "use strict";
  const RUN = 8, TPS = 240, RATIO = 2.5;
  const PORTAL = { cube: 12, ship: 13, wave: 660, ufo: 111, ball: 47, robot: 745, spider: 1331, swing: 1933 };

  function tilesOf(z) { const h = z.map.length, T = [];
    z.map.forEach((l, i) => [...l].forEach((t, c) => { if (t !== ".") T.push({ t, c, r: h - 1 - i }); }));
    return { T, w: z.map[0].length, h, mode: z.mode }; }

  function build(zA, zB, deps) {
    const GD = deps.GD, SJ = deps.SJ, PR = deps.PR;
    // zB null: one piece alone (the lab's live check), the same level planreplay builds
    const A = tilesOf(zA), B = zB ? tilesOf(zB) : { T: [], w: 0, h: A.h, mode: null }, hA = A.h, hB = B.h;
    const j0 = SJ.join({ mode: "cube", T: [], w: 1, h: hA }, A), j1 = SJ.join(A, zB ? B : { T: [], w: 1, h: hA }), j2 = zB ? SJ.join({ T: B.T, w: B.w, h: hB }, { T: [], w: 1, h: hB }) : { n: 0, tiles: [] };
    const x0A = RUN + j0.n, xJ1 = x0A + A.w, x0B = xJ1 + j1.n, xJ2 = x0B + B.w, xEnd = xJ2 + j2.n;
    const list = [];
    const mapOf = (tiles, n, h) => { const g = Array.from({ length: h }, () => Array(n).fill(".")); for (const q of tiles) if (q.r < h && q.r >= 0 && q.c >= 0 && q.c < n) g[h - 1 - q.r][q.c] = q.t; return g.map(l => l.join("")); };
    const put = (map, dc, offs) => { let cs = PR.cells(map); if (offs && Object.keys(offs).length) cs = offsets(cs, offs, PR); for (const q of cs) list.push([q[0], q[1] + dc, q[2], q[3]]); };
    // a join's tiles inside its own columns, and the ones that spill onto the section beside it (D cells only: the wave's
    // slide-safe cells; everything else there would overwrite the piece)
    const joinPut = (j, h, dc, left, right) => { put(mapOf(j.tiles, j.n, h), dc);
      for (const [side, z, x0] of [[left, 0, 0], [right, 1, 0]]) { if (!side) continue;
        const on = j.tiles.filter(q => z ? q.c >= j.n : q.c < 0).map(q => ({ t: q.t, c: z ? q.c - j.n : side.w + q.c, r: q.r }))
          .filter(q => q.c >= 0 && q.c < side.w && q.r < side.h && side.map[side.h - 1 - q.r][q.c] === "." && q.t === "D");
        if (on.length) put(mapOf(on, side.w, side.h), z ? dc + j.n : dc - side.w); } };
    const sA = { w: A.w, h: hA, map: zA.map }, sB = zB ? { w: B.w, h: hB, map: zB.map } : null;
    joinPut(j0, hA, RUN, null, sA); put(zA.map, x0A, zA.offsets);
    joinPut(j1, Math.max(hA, hB), xJ1, sA, sB); if (zB) { put(zB.map, x0B, zB.offsets); joinPut(j2, hB, xJ2, sB, null); }
    if (zA.mode !== "cube") list.unshift(j0.portal ? [PORTAL[zA.mode], RUN + j0.portal.c, j0.portal.r] : [PORTAL[zA.mode], RUN - 3, 1]);
    if (!zB) {}
    else if (zB.mode !== zA.mode && j1.portal) list.push([PORTAL[zB.mode], xJ1 + j1.portal.c, j1.portal.r]);
    else if (zB.mode !== zA.mode) list.push([PORTAL[zB.mode], xJ1 + Math.max(0, j1.n - 1), (j1.floor || 0) + 1]);
    const objects = list.map(([id, col, row, e]) => { e = e || {}; return { id, x: +(col * 30 + 15 + (e.dx || 0)).toFixed(3), y: row * 30 + 15 + (e.dy || 0), rot: e.rot || 0, flipX: !!e.flipX, flipY: !!e.flipY, props: Object.assign({}, e.props || {}) }; });
    const header = GD.DEFAULT_HEADER;
    const w = GD.makeWorld(objects, header), p0 = GD.run(GD.makeWorld([], header), []).path, dx = p0[1].x - p0[0].x;
    const tickAt = col => Math.ceil((col * 30 - p0[0].x) / dx - 1e-9);
    const evOf = (z, x0) => { const tk = c => tickAt(x0) + Math.round(c * 30 / dx), ev = [];
      for (const q of z.presses || []) if (Array.isArray(q)) { const a = tk(q[0]); ev.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, tk(q[1])), type: "release" }); }
        else { const a = tk(q); ev.push({ tick: a, type: "press" }, { tick: a + 1, type: "release" }); }
      return ev; };
    const evA = evOf(zA, x0A), evB = zB ? evOf(zB, x0B) : [];
    return { objects, header, world: w, x0A, xJ1, x0B, xJ2, xEnd, wA: A.w, wB: B.w, hA, hB, modeA: zA.mode, modeB: zB ? zB.mode : null, dx,
      tickAt, evA, evB, evJ: [], events: evA.concat(evB).sort((p, q) => p.tick - q.tick) };
  }
  // sectiongen's z.offsets {"c,r": [dx, dy, s]}: the timing knob's nudges and the small third spikes (as planreplay offs())
  function offsets(cs, o, PR) { return cs.map(q => { const d = o[Math.floor(q[1]) + "," + Math.floor(q[2])]; if (!d) return q;
    let ex = Object.assign({}, q[3] || {}); if (ex.small && d[2]) ex = Object.assign(ex, PR.smallGeom(ex.small, d[2]));
    ex.dx = (ex.dx || 0) + (d[0] || 0); ex.dy = (ex.dy || 0) + (d[1] || 0); return [q[0], q[1], q[2], ex]; }); }

  const levelStr = (C, GD) => GD.serializeLevel ? GD.serializeLevel({ header: C.header, objects: C.objects }) : null;
  function where(C, x) { const c = x / 30; return c < C.x0A ? "start" : c < C.xJ1 ? "A" : c < C.x0B ? "join" : c < C.xJ2 ? "B" : "end"; }
  function play(C, GD, events) { const r = GD.run(C.world, (events || C.events).slice().sort((p, q) => p.tick - q.tick)), end = r.path[r.path.length - 1];
    const x = GD.worldXY ? GD.worldXY(end)[0] : end.x;
    return { ok: !r.dead && (!!r.done || x >= C.xEnd * 30 - 60), dead: !!r.dead, dieX: x, dieCol: +(x / 30).toFixed(1), where: r.dead ? where(C, x) : "end", why: r.why, path: r.path, seconds: r.path.length / TPS }; }
  // THE JOIN FIX: the plans of A and B each clear their own piece, but the way from A's exit to B's entry is nobody's plan
  // (a ship leaving low into a high cube floor, a cube needing a jump onto the ramp). One input is searched in the join: a tap
  // or a hold from the last columns of A to the first of B; the first that clears the whole combo wins.
  function fixJoin(C, GD, o) { o = o || {}; const a = C.tickAt(C.xJ1 - 3), b = C.tickAt(C.x0B + 2), holds = o.holds || [1, 12, 30, 60, 110], step = o.step || 3;
    let tries = 0;
    for (let s = a; s <= b; s += step) for (const h of holds) { const ev = [{ tick: s, type: "press" }, { tick: s + h, type: "release" }];
      // a press the plans already hold over the same ticks changes nothing: skip it
      tries++; const r = play(C, GD, C.events.concat(ev)); if (r.ok) return { events: ev, tries }; }
    return { events: null, tries }; }
  // presses that can be left out: drop each (its press + release) and replay; the level still clears = a skip
  function skips(C, GD, events) { events = (events || C.events).slice().sort((p, q) => p.tick - q.tick); const out = [];
    events.forEach((e, i) => { if (e.type !== "press") return; const rel = events.findIndex((q, k) => k > i && q.type === "release");
      const left = events.filter((q, k) => k !== i && k !== rel), r = play(C, GD, left);
      if (r.ok) out.push({ tick: e.tick, t: +(e.tick / TPS).toFixed(2), col: +(e.tick * C.dx / 30).toFixed(1), side: where(C, e.tick * C.dx + 15) }); });
    return out; }
  // DIFFICULTY PER SIDE (tools/secbalance.js's measure, tools/mainhard.js itemsOf): lib/difficulty.js's human route and v2
  // costs (every press, every flown second), summed over each piece's ticks and divided by its seconds. RATIO apart = unbalanced.
  function balance(C, GD, events) { events = (events || C.events).slice().sort((p, q) => p.tick - q.tick);
    if (typeof GD.difficulty !== "function" || typeof GD.scoreV2 !== "function") return null;
    const d = GD.difficulty(C.world, { events }, {}), pth = GD.run(C.world, d.events).path, v = GD.scoreV2(C.world, pth, d.actions, GD.flyRoom(C.world, pth), {});
    const items = [];
    for (const q of d.actions) if (q.v2) items.push({ t: q.tick, cost: q.v2 });
    for (const f of v.fly || []) if (f.v2) items.push({ t: (f.t + 0.5) * TPS, cost: f.v2 });
    const side = (c0, c1) => { const t0 = C.tickAt(c0), t1 = C.tickAt(c1), cost = items.filter(q => q.t >= t0 && q.t < t1).reduce((s, q) => s + q.cost, 0);
      return { cost: +cost.toFixed(3), seconds: +((t1 - t0) / TPS).toFixed(2), rate: +(cost / Math.max(0.5, (t1 - t0) / TPS)).toFixed(3) }; };
    const a = side(C.x0A, C.xJ1), b = C.xJ2 > C.x0B ? side(C.x0B, C.xJ2) : { cost: 0, seconds: 0, rate: a.rate }, lo = Math.min(a.rate, b.rate), hi = Math.max(a.rate, b.rate);
    // a floor under the easier side (an empty stretch costs ~0: any cost over it would read as "100x harder")
    const ratio = +(Math.max(hi, 0.005) / Math.max(lo, 0.005)).toFixed(2);
    return { A: a, B: b, ratio, harder: a.rate > b.rate ? "A" : "B", ok: ratio <= RATIO, stars: v.stars != null ? +(+v.stars).toFixed(1) : null, label: v.label, score: v.score != null ? +(+v.score).toFixed(3) : null }; }
  // presses a second on each side, and the longest gap with no press inside a side (dead time)
  function pace(C, events) { events = (events || C.events).filter(e => e.type === "press").map(e => e.tick).sort((p, q) => p - q);
    const side = (c0, c1) => { const t0 = C.tickAt(c0), t1 = C.tickAt(c1), p = events.filter(t => t >= t0 && t < t1);
      let gap = 0, last = t0; for (const t of p) { gap = Math.max(gap, t - last); last = t; } gap = Math.max(gap, t1 - last);
      return { presses: p.length, pps: +(p.length / ((t1 - t0) / TPS)).toFixed(2), maxGap: +(gap / TPS).toFixed(2), seconds: +((t1 - t0) / TPS).toFixed(2) }; };
    const jt0 = C.tickAt(C.xJ1 - 2), jt1 = C.tickAt(C.x0B + 2);
    return { A: side(C.x0A, C.xJ1), B: side(C.x0B, C.xJ2), joinPresses: events.filter(t => t >= jt0 && t < jt1).length }; }
  // LAZY: the level clears with no press at all, or with the button held from the first piece to the end (gencheck's rule)
  function lazy(C, GD) { const a = C.tickAt(C.x0A - 1), b = C.tickAt(C.xEnd);
    return { noPress: play(C, GD, []).ok, held: play(C, GD, [{ tick: a, type: "press" }, { tick: b, type: "release" }]).ok }; }
  const Combo = { build, play, fixJoin, skips, balance, pace, lazy, where, levelStr, RATIO, RUN, TPS };
  if (typeof module !== "undefined" && module.exports) module.exports = Combo; else root.Combo = Combo;
})(typeof window !== "undefined" ? window : this);
