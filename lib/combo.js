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
//   Combo.buildN([z0, z1, ...], {GD, SJ, PR}) -> {secs: [{id A.., x0, x1, mode, ev}], joins, events, ...} (any number of pieces)
//   Combo.build(zA, zB, {GD, SJ, PR}) -> {objects, header, levelStr, x0A, x0B, xEnd, events, tickB, ...}
//   Combo.play(C, GD) -> {ok, dieX, where: "A" | "join" | "B" | "end", path}
//   Combo.fixJoin(C, GD) -> events that clear the join, or null
//   Combo.skips(C, GD) -> presses that can be left out (tools/skippress.js's rule: the level still clears without it)
//   Combo.balance(C, GD) -> per side: difficulty v2 cost a second (tools/secbalance.js's measure), ratio, verdict
// Test: node tests/combo.js.
(function (root) {
  "use strict";
  const RUN = 8, TPS = 240, RATIO = 2.5;
  // speed portals by ratio of 1x's blocks a second (typebuild BPS): 0.5x 200, 1x 201, 2x 202, 3x 203, 4x 1334
  const SPEEDS = [[0.806, 200], [1, 201], [1.243, 202], [1.502, 203], [1.849, 1334]], speedId = r => (SPEEDS.find(q => Math.abs(q[0] - r) < 0.05) || [r, 201])[1];
  const PORTAL = { cube: 12, ship: 13, wave: 660, ufo: 111, ball: 47, robot: 745, spider: 1331, swing: 1933 };

  function tilesOf(z, SJ) { const h = z.map.length, T = [];
    z.map.forEach((l, i) => [...l].forEach((t, c) => { if (t !== ".") T.push({ t, c, r: h - 1 - i }); }));
    // where the plan puts the player at the piece's ends (lib/scenejoin.js edgesOf): the join builds from there
    const e = SJ && SJ.edgesOf ? SJ.edgesOf(z) : {};
    return { T, w: z.map[0].length, h, mode: z.mode, tier: z.tier, exit: e.exit, entry: e.entry }; }

  const LET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  // ANY NUMBER OF PIECES (Evgeni 2026-12-01: "I want to be able and do also more sections"):
  //   run-up | join0 | S0 | join1 | S1 | ... | S(n-1) | trailing join
  // C.secs[k] = {k, id: "A".., x0, x1, w, h, mode}; C.joins[k] = the join in front of section k (k >= 1: between k-1 and k).
  function buildN(zs, deps) {
    const GD = deps.GD, SJ = deps.SJ, PR = deps.PR, n = zs.length, S = zs.map(z => tilesOf(z, SJ));
    const empty = h => ({ T: [], w: 1, h });
    // the level start walks into the first section's portal at any tier (no planned press before the first section)
    const J = [SJ.join({ mode: "cube", T: [], w: 1, h: S[0].h }, Object.assign({}, S[0], { tier: null }))];
    for (let k = 1; k < n; k++) J.push(SJ.join(S[k - 1], S[k]));
    const last = S[n - 1], jEnd = n === 1 ? SJ.join(last, empty(last.h)) : SJ.join({ T: last.T, w: last.w, h: last.h }, empty(last.h));
    const secs = [], joins = []; let x = RUN;
    for (let k = 0; k < n; k++) { joins.push({ k, x0: x, x1: x + J[k].n, n: J[k].n, ...(J[k].beat ? { beat: x + J[k].beat.c } : {}) }); x += J[k].n; secs.push({ k, id: LET[k] || "S" + k, x0: x, x1: x + S[k].w, w: S[k].w, h: S[k].h, mode: zs[k].mode }); x += S[k].w; }
    const xEnd = x + jEnd.n, list = [];
    const mapOf = (tiles, w, h) => { const g = Array.from({ length: h }, () => Array(w).fill(".")); for (const q of tiles) if (q.r < h && q.r >= 0 && q.c >= 0 && q.c < w) g[h - 1 - q.r][q.c] = q.t; return g.map(l => l.join("")); };
    const put = (map, dc, offs, path) => { let cs = PR.cells(map, path); if (offs && Object.keys(offs).length) cs = offsets(cs, offs, PR); for (const q of cs) list.push([q[0], q[1] + dc, q[2], q[3]]); };
    // a join's tiles inside its own columns, and the ones that spill onto the section beside it (D cells only: the wave's
    // slide-safe cells; everything else there would overwrite the piece)
    const joinPut = (j, h, dc, left, right) => { put(mapOf(j.tiles, j.n, h), dc);
      for (const [side, z] of [[left, 0], [right, 1]]) { if (!side) continue;
        const on = j.tiles.filter(q => z ? q.c >= j.n : q.c < 0).map(q => ({ t: q.t, c: z ? q.c - j.n : side.w + q.c, r: q.r }))
          .filter(q => q.c >= 0 && q.c < side.w && q.r < side.h && side.map[side.h - 1 - q.r][q.c] === "." && q.t === "D");
        if (on.length) put(mapOf(on, side.w, side.h), z ? dc + j.n : dc - side.w); } };
    const sd = k => k >= 0 && k < n ? { w: S[k].w, h: S[k].h, map: zs[k].map } : null;
    joinPut(J[0], S[0].h, RUN, null, sd(0));
    for (let k = 0; k < n; k++) { put(zs[k].map, secs[k].x0, zs[k].offsets, zs[k].path);
      if (k + 1 < n) joinPut(J[k + 1], Math.max(S[k].h, S[k + 1].h), secs[k].x1, sd(k), sd(k + 1)); }
    joinPut(jEnd, last.h, secs[n - 1].x1, n === 1 ? sd(0) : sd(n - 1), null);
    if (zs[0].mode !== "cube") list.unshift(J[0].portal ? [PORTAL[zs[0].mode], RUN + J[0].portal.c, J[0].portal.r] : [PORTAL[zs[0].mode], RUN - 3, 1]);
    for (let k = 1; k < n; k++) { if (zs[k].mode === zs[k - 1].mode) continue; const j = J[k];
      list.push(j.portal ? [PORTAL[zs[k].mode], secs[k - 1].x1 + j.portal.c, j.portal.r] : [PORTAL[zs[k].mode], secs[k - 1].x1 + Math.max(0, j.n - 1), (j.floor || 0) + 1]);
      if (j.portal2) list.push([PORTAL[zs[k].mode], secs[k - 1].x1 + j.portal2.c, j.portal2.r]); }
    // z.speed (a ratio of 1x, what sectiongen was made with): a speed portal column one column before the section, where it changes
    const spd = zs.map(z => +z.speed || 1);
    for (let k = 0; k < n; k++) { const prev = k ? spd[k - 1] : 1; if (Math.abs(spd[k] - prev) < 0.01) continue; const h = Math.max(S[k].h, k ? S[k - 1].h : 0);
      for (let r = 1; r < h; r += 2) list.push([speedId(spd[k]), secs[k].x0 - 1, r]); secs[k].speedAt = secs[k].x0 - 1; }
    secs.forEach((q, k) => { q.speed = spd[k]; });
    const objects = list.map(([id, col, row, e]) => { e = e || {}; return { id, x: +(col * 30 + 15 + (e.dx || 0)).toFixed(3), y: row * 30 + 15 + (e.dy || 0), rot: e.rot || 0, flipX: !!e.flipX, flipY: !!e.flipY, props: Object.assign({}, e.props || {}) }; });
    const header = GD.DEFAULT_HEADER;
    const w = GD.makeWorld(objects, header), p0 = GD.run(GD.makeWorld([], header), []).path, dx = p0[1].x - p0[0].x;
    // ticks to a column through the speed changes (each section's speed from the column of its portal; 1x before the first)
    // the speed changes when the player's box (30 wide) touches the portal's box, not at the column
    const cuts = secs.filter(q => q.speedAt != null).map(q => { const d = GD.objInfo ? GD.objInfo(speedId(q.speed)) : null, hw = d && d.hit ? d.hit.w / 2 : 25;
      return [q.speedAt * 30 + 15 - hw - 15, q.speed]; });
    const tickF = col => { let x = p0[0].x, t = 0, r = 1; const X = col * 30;
      for (const [cx, cr] of cuts) { if (cx >= X) break; if (cx > x) { t += (cx - x) / (dx * r); x = cx; } r = cr; }
      return t + (X - x) / (dx * r); };
    const tickAt = col => Math.ceil(tickF(col) - 1e-9);
    const evOf = (z, x0, r) => { const tk = c => tickAt(x0) + Math.round(c * 30 / (dx * r)), ev = [];
      for (const q of z.presses || []) if (Array.isArray(q)) { const a = tk(q[0]); ev.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, tk(q[1])), type: "release" }); }
        else { const a = tk(q); ev.push({ tick: a, type: "press" }, { tick: a + 1, type: "release" }); }
      return ev; };
    secs.forEach((q, k) => { q.ev = evOf(zs[k], q.x0, spd[k]); });
    // THE JUMP INTO A PORTAL IS PLANNED (Evgeni 2026-12-09, "Mix by tier": a join into a Hard+ section has a small spike 2
    // columns before the portal, lib/scenejoin.js jumpsIn): one tap SJ.jumpLead units before the spike, at the speed of the
    // piece before; the join's own press, placed with it, not searched after (fixJoin only repairs)
    const evJ = [];
    for (let k = 1; k < n; k++) { const j = J[k]; if (!j.jump) continue; const xs = secs[k - 1].x1 + j.jump.c + 0.5 - (SJ.jumpLead ? SJ.jumpLead(spd[k - 1]) : 60) / 30, a = tickAt(xs);
      if (secs[k - 1].ev.some(e => e.type === "press" && Math.abs(e.tick - a) < 30)) continue;
      evJ.push({ tick: a, type: "press" }, { tick: a + 3, type: "release" }); joins[k].jump = secs[k - 1].x1 + j.jump.c; joins[k].jumpTick = a; }
    const C = { objects, header, world: w, secs, joins, xEnd, dx, tickAt, evJ, events: [].concat(...secs.map(q => q.ev), evJ).sort((p, q) => p.tick - q.tick) };
    // the two-piece names (lib/combo.js's first form; the lab's live check and tests use them)
    const a = secs[0], b = secs[1];
    Object.assign(C, { x0A: a.x0, xJ1: a.x1, x0B: b ? b.x0 : a.x1 + jEnd.n, xJ2: b ? b.x1 : a.x1 + jEnd.n, wA: a.w, wB: b ? b.w : 0, hA: a.h, hB: b ? b.h : a.h,
      modeA: a.mode, modeB: b ? b.mode : null, evA: a.ev, evB: b ? b.ev : [] });
    if (deps.sync !== false && PR.replay) syncEntry(C, GD, zs, deps);
    return C;
  }
  // FLYING ENTRIES ARRIVE ON THE PLAN'S HEIGHT (2026-12-05, layout stats: a wave piece checked alone from its own run-up came
  // into the combo 1 row higher after a ball and flew the whole piece a row off its plan -- open-loop flying keeps an entry
  // offset to the end -- so 3 of its presses could be left out (its blockers sat a row off), and an extreme ship came in 0.2
  // rows low, missed the roof touch that reset it alone and drifted into a saw). The door contract of a flying piece is a
  // HEIGHT (and for a ship a vertical speed), not a floor: the plan's own state at its first column, from its alone replay
  // (lib/planreplay.js replay, the run it was checked on). One input in the join -- a tap or a hold after the mode portal,
  // released before the piece's first planned press -- is picked to bring the player there; none is added when the plain
  // join already arrives within SYNC_ROWS, or when no input gets closer. Not a fix after the fact: the join's input is the
  // join's own press, planned with it.
  const SYNC_ROWS = 0.12, FLY_SYNC = /^(ship|wave|ufo|swing)$/;
  function syncEntry(C, GD, zs, deps) {
    const SJ = deps.SJ, PR = deps.PR;
    for (let k = 1; k < zs.length; k++) { const z = zs[k], R = C.secs[k], L = C.secs[k - 1];
      if (!FLY_SYNC.test(z.mode || "") || z.dual || !z.presses) continue;
      let want; try { want = PR.replay(z, { GD, SJ }, { raw: true, every: 1 }); } catch (e) { continue; }
      if (!want || !want.ok || !want.world) { (C.synced = C.synced || []).push({ k, skipped: want && !want.ok ? "plan dies alone" : "no replay" }); continue; }
      const firstCol = Math.min(...z.presses.map(q => Array.isArray(q) ? q[0] : q), z.map[0].length);
      const c0 = Math.max(0, Math.min(0.5, firstCol));   // where the two runs are compared: before the plan's first input
      const L1 = PR.level(z, SJ), wr = GD.run(want.world, want.events).path;
      const stAt = (path, X) => { for (const s of path) { const XY = GD.worldXY ? GD.worldXY(s) : [s.x, s.y]; if (XY[0] >= X) return { y: XY[1], vy: s.vy, mode: s.mode, dead: s.dead }; } return null; };
      const tgt = stAt(wr, (L1.x0 + c0) * 30); if (!tgt) continue;
      const dist = st => !st || st.dead ? Infinity : Math.abs(st.y - tgt.y) / 30 + (z.mode === "ship" || z.mode === "ufo" ? Math.abs(st.vy - tgt.vy) / 8 : (Math.sign(st.vy) !== Math.sign(tgt.vy) ? 0.5 : 0));
      // (on the level cut a little past the compared column: a run ends there, not at the level's end)
      const X0 = (R.x0 + c0) * 30, Wk = GD.makeWorld(C.objects.filter(o => o.x <= X0 + 120), C.header), at = ev => stAt(GD.run(Wk, ev.slice().sort((p, q) => p.tick - q.tick)).path, X0);
      const base = C.events.slice(), s0 = at(base), d0 = dist(s0); if (d0 <= SYNC_ROWS) continue;
      // from the mode portal (the join's last columns) to the plan's first input
      // (from the last 3 columns of the piece before, as fixJoin: a ball's last flip can decide how high it meets the portal)
      // (a join that jumps into its portal, Hard+: the planned jump-in tap stays the join's press, so the search starts after
      // it -- a hold then lifts the new flying mode after the portal; an earlier tap put the cube in the air over the jump-in
      // spike and it landed back on the floor right before the portal, walking into it)
      // The jump-in tap itself may move inside its window too (1x: presses 24-98 units before the spike clear it and are in the
      // air at the portal): an earlier tap meets the portal coming down, a later one going up -- the flying mode's entry height
      // and speed. Each shifted tap alone, and with a hold after it, is a candidate; the shifted tap replaces the planned one.
      const jT = C.joins[k] && C.joins[k].jumpTick, b = C.tickAt(R.x0 + firstCol) - 2, cands = [];
      const noJ = jT == null ? base : base.filter(e => !((e.type === "press" && e.tick === jT) || (e.type === "release" && e.tick === jT + 3)));
      const shifts = jT == null ? [null] : [0, -4, 4, -8, 8, -12, 12, -16, -20, -26, -32].map(dj => jT + dj).filter(t => t > 0);
      for (const t of shifts) { const tap = t == null ? [] : [{ tick: t, type: "press" }, { tick: t + 3, type: "release" }], pre = noJ.concat(tap);
        if (t != null && t !== jT) { const d = dist(at(pre)); if (d < d0 - 0.02) cands.push({ d, ev: tap, swap: true }); }
        const a = t != null ? t + 4 : C.tickAt(L.x1 - 3), step = t != null && t !== jT ? 4 : 2;
        for (let s = a; s < b; s += step) for (const h of [1, 4, 8, 14, 22, 32, 46, 64]) { const e = Math.min(s + h, b); if (e <= s) continue;
          // (an input in the piece before costs a little: it can stand in for that piece's own last press)
          const ev = [{ tick: s, type: "press" }, { tick: e, type: "release" }], d = dist(at(pre.concat(ev))) + (s < C.tickAt(L.x1) ? 0.15 : 0);
          if (d < d0 - 0.02) cands.push(t != null && t !== jT ? { d, ev: tap.concat(ev), swap: true } : { d, ev }); } }
      cands.sort((p, q) => p.d - q.d);
      // the closest that does not make the combo die sooner than without it
      // the closest that clears the whole combo; else the one that gets furthest (never less far than without it)
      const r0 = play(C, GD, base), reach = r => r.ok ? Infinity : r.dieX; let best = null, far = null;
      for (const c of cands.slice(0, 16)) { const x = reach(play(C, GD, (c.swap ? noJ : base).concat(c.ev))); if (x === Infinity) { best = c; break; } if (x >= reach(r0) && (!far || x > far.x)) far = Object.assign({ x }, c); }
      if (!best && far) best = far;
      if (best && best.swap) { C.events = noJ.concat(best.ev).sort((p, q) => p.tick - q.tick); C.joins[k].jumpTick = best.ev[0].tick; C.evJ = (C.evJ || []).filter(e => !(e.tick === jT || e.tick === jT + 3)).concat(best.ev.slice(0, 2)); }
      else if (best) C.events = C.events.concat(best.ev).sort((p, q) => p.tick - q.tick);
      if (best) (C.synced = C.synced || []).push({ k, before: +d0.toFixed(2), after: +best.d.toFixed(2), ...(best.swap ? { jumpMoved: best.ev[0].tick - jT } : {}) });
      else (C.synced = C.synced || []).push({ k, before: +d0.toFixed(2), after: null }); }
  }
  function build(zA, zB, deps) { return buildN(zB ? [zA, zB] : [zA], deps); }
  // sectiongen's z.offsets {"c,r": [dx, dy, s]}: the timing knob's nudges and the small third spikes (as planreplay offs())
  function offsets(cs, o, PR) { return cs.map(q => { const d = o[Math.floor(q[1]) + "," + Math.floor(q[2])]; if (!d) return q;
    let ex = Object.assign({}, q[3] || {}); if (ex.small && d[2]) ex = Object.assign(ex, PR.smallGeom(ex.small, d[2]));
    ex.dx = (ex.dx || 0) + (d[0] || 0); ex.dy = (ex.dy || 0) + (d[1] || 0); return [q[0], q[1], q[2], ex]; }); }

  const levelStr = (C, GD) => GD.serializeLevel ? GD.serializeLevel({ header: C.header, objects: C.objects }) : null;
  // which part an x lies in: "start", a section's letter, "join" (C.joinOf gives which), "end"
  function where(C, x) { const c = x / 30; if (c < C.secs[0].x0) return "start";
    for (const q of C.secs) { if (c < q.x0) return "join"; if (c < q.x1) return q.id; } return "end"; }
  function joinOf(C, x) { const c = x / 30; for (let k = 1; k < C.secs.length; k++) if (c >= C.secs[k - 1].x1 && c < C.secs[k].x0) return k; return null; }
  function play(C, GD, events) { const r = GD.run(C.world, (events || C.events).slice().sort((p, q) => p.tick - q.tick)), end = r.path[r.path.length - 1];
    const x = GD.worldXY ? GD.worldXY(end)[0] : end.x;
    return { ok: !r.dead && (!!r.done || x >= C.xEnd * 30 - 60), dead: !!r.dead, dieX: x, dieCol: +(x / 30).toFixed(1), where: r.dead ? where(C, x) : "end", join: r.dead ? joinOf(C, x) : null, why: r.why, path: r.path, seconds: r.path.length / TPS }; }
  // THE JOIN FIX: the plans of A and B each clear their own piece, but the way from A's exit to B's entry is nobody's plan
  // (a ship leaving low into a high cube floor, a cube needing a jump onto the ramp). One input is searched in the join: a tap
  // or a hold from the last columns of A to the first of B; the first that clears the whole combo wins.
  function fixJoin(C, GD, o) { o = o || {}; const k = o.join || 1, L = C.secs[k - 1], R = C.secs[k];
    const a = C.tickAt(L.x1 - 3), b = C.tickAt(R ? R.x0 + 2 : C.x0B + 2), holds = o.holds || [1, 12, 30, 60, 110], step = o.step || 3;
    let tries = 0, part = null; const ss = []; for (let s = a; s <= b; s += step) ss.push(s);
    // a beat in the join (its spike's column): the takeoffs nearest 1.5 columns before it first, so the press splits the gap
    const jb = C.joins && C.joins[k] && C.joins[k].beat; if (jb != null) { const t0 = C.tickAt(jb - 1.5); ss.sort((p, q) => Math.abs(p - t0) - Math.abs(q - t0)); }
    for (const s of ss) for (const h of holds) { const ev = [{ tick: s, type: "press" }, { tick: s + h, type: "release" }];
      // a press the plans already hold over the same ticks changes nothing: skip it
      tries++; const r = play(C, GD, C.events.concat(ev)); if (r.ok) return { events: ev, tries };
      // no fix clears the whole combo yet: keep the first that gets through this join and its section (a later join, e.g. a
      // planned jump into a portal, may need its own fix once the run gets there: callers loop over r.join)
      if (!part && R && r.dieX > R.x1 * 30) part = ev; }
    return part ? { events: part, tries, partial: true } : { events: null, tries }; }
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
    const secs = C.secs.map(q => Object.assign({ id: q.id }, side(q.x0, q.x1))), rs = secs.map(q => q.rate);
    // a floor under the easier side (an empty stretch costs ~0: any cost over it would read as "100x harder")
    const fl = r => Math.max(r, 0.005), hi = Math.max(...rs), lo = Math.min(...rs), ratio = +(fl(hi) / fl(lo)).toFixed(2);
    // neighbours: tools/secbalance.js compares each stretch with the level; the lab also shows each join's step
    const steps = secs.slice(1).map((q, i) => +(Math.max(fl(q.rate), fl(secs[i].rate)) / Math.min(fl(q.rate), fl(secs[i].rate))).toFixed(2));
    const harder = secs[rs.indexOf(hi)].id, easier = secs[rs.indexOf(lo)].id;
    return { secs, steps, A: secs[0], B: secs[1] || { cost: 0, seconds: 0, rate: secs[0].rate }, ratio, harder, easier, ok: ratio <= RATIO,
      stars: v.stars != null ? +(+v.stars).toFixed(1) : null, label: v.label, score: v.score != null ? +(+v.score).toFixed(3) : null }; }
  // presses a second in each section, the longest gap with no press inside it (dead time), and per join: presses in it and
  // the no-click gap across it (last press of the section before -> first of the one after; DESIGN_RULES "joins" <= 1.4 s)
  function pace(C, events) { events = (events || C.events).filter(e => e.type === "press").map(e => e.tick).sort((p, q) => p - q);
    const side = (c0, c1) => { const t0 = C.tickAt(c0), t1 = C.tickAt(c1), p = events.filter(t => t >= t0 && t < t1);
      let gap = 0, last = t0; for (const t of p) { gap = Math.max(gap, t - last); last = t; } gap = Math.max(gap, t1 - last);
      return { presses: p.length, pps: +(p.length / ((t1 - t0) / TPS)).toFixed(2), maxGap: +(gap / TPS).toFixed(2), seconds: +((t1 - t0) / TPS).toFixed(2) }; };
    const secs = C.secs.map(q => Object.assign({ id: q.id }, side(q.x0, q.x1)));
    const joins = C.secs.slice(1).map((R, i) => { const L = C.secs[i], jt0 = C.tickAt(L.x1 - 2), jt1 = C.tickAt(R.x0 + 2);
      const before = events.filter(t => t < C.tickAt(L.x1)).pop(), after = events.find(t => t >= C.tickAt(R.x0));
      return { k: i + 1, between: L.id + "-" + R.id, presses: events.filter(t => t >= jt0 && t < jt1).length, cols: R.x0 - L.x1,
        // the longest no-click stretch from the last press before the join to the first after it, through the join's own
        // presses (a beat in the join, lib/scenejoin.js, or the join fix's) -- they break the gap
        across: before != null && after != null ? +(Math.max(...[before, ...events.filter(t => t >= C.tickAt(L.x1) && t < C.tickAt(R.x0)), after].map((t, i, a) => i ? t - a[i - 1] : 0)) / TPS).toFixed(2) : null }; });
    return { secs, joins, A: secs[0], B: secs[1] || side(C.x0B, C.xJ2), joinPresses: joins.length ? joins[0].presses : 0 }; }
  // LAZY: the level clears with no press at all, or with the button held from the first piece to the end (gencheck's rule)
  function lazy(C, GD) { const a = C.tickAt(C.secs[0].x0 - 1), b = C.tickAt(C.xEnd);
    return { noPress: play(C, GD, []).ok, held: play(C, GD, [{ tick: a, type: "press" }, { tick: b, type: "release" }]).ok }; }
  // LEGO DOORS (Evgeni 2026-12-04, his sketch of two boxes, each with a doorway on its left and right at the same height: "how
  // are we not just connecting two sections like legos"): the sections are made IN ORDER, each asked to come in where the one
  // before leaves (its door row: the player's row at the exit -- the floor it stands on, or the row it flies at), so the join
  // between them is the mode portal in the doorway with no climb or drop to bridge. One unit for every mode: the player's row
  // (lib/scenejoin.js edgesOf). The generators' o.entry means different rows by type (a floor's top, the corridor's floor ...)
  // and is clamped to each type's range, so the row a piece really comes in at is measured and the entry asked moved by the
  // miss (up to 2 redos, the offset learned per type, as typebuild's MATCHED SEAMS); a type whose range can't reach the door
  // keeps its nearest entry and the join ramps the rest.
  //   Combo.chain(specs, make, deps) -> zs: specs = [{...}], make(spec, entry | null) -> z (a sectiongen piece), deps {SJ}
  //   Combo.doorOf(z, SJ, side) -> the player's row at the piece's exit ("exit") or entry ("entry"), or null
  function doorOf(z, SJ, side) { if (!z || !z.path || !z.path.length) return null; const W = z.map[0].length;
    const inS = z.path.filter(p => p[0] >= 0 && p[0] <= W); if (!inS.length) return null;
    const e = SJ && SJ.edgesOf ? SJ.edgesOf(z) : {}, ed = e[side];
    if (ed && ed.floor != null) return ed.floor;
    if (ed && ed.air != null) return ed.air;   // a ground mode leaving in the air: the row it lands on (scenejoin's join floor)
    const p = side === "exit" ? inS[inS.length - 1] : (inS.find(q => q[0] >= 1) || inS[0]); return Math.round(p[1]); }
  // a piece made to come in at the door row: make(entry) -> z; off = per-key learned offset (got - asked)
  function aim(make, door, key, SJ, off) { off = off || {};
    let e = door - (off[key] || 0), z = make(e), got = doorOf(z, SJ, "entry"), best = { z, miss: got == null ? 99 : Math.abs(got - door), e, got };
    for (let t = 0; t < 2 && best.miss > 0 && got != null; t++) { off[key] = got - e; const e2 = e + door - got; if (e2 === e) break; e = e2;
      const z2 = make(e), g2 = doorOf(z2, SJ, "entry"), m2 = g2 == null ? 99 : Math.abs(g2 - door); got = g2;
      if (z2 && m2 < best.miss) best = { z: z2, miss: m2, e, got: g2 }; }
    return { z: best.z, door, entry: best.e, got: best.got, miss: best.miss }; }
  // THE BOX RAISED (the other half of the lego door): a piece whose type can't come in as high as the door (most types come in
  // at rows 0-6, flying ones leave at 6-9) is lifted whole by dy rows onto a solid base -- its own ground moved up with it --
  // so its doorway meets the one before. Rows from the bottom: the map gets dy rows of "#" under it, its path and the timing
  // knob's offsets move up with it; presses are by column and stay. MAX_RAISE caps the climb of a level over many sections
  // (past it the join ramps the rest, as before).
  const MAX_RAISE = 6;
  function raise(z, dy) { if (!z || !dy || dy < 0) return z; const W = z.map[0].length, z2 = Object.assign({}, z);
    z2.map = z.map.concat(Array.from({ length: dy }, () => "#".repeat(W)));
    if (Array.isArray(z.path)) z2.path = z.path.map(p => [p[0], p[1] + dy].concat(p.slice(2)));
    if (z.offsets) { z2.offsets = {}; for (const [k, v] of Object.entries(z.offsets)) { const [c, r] = k.split(","); z2.offsets[c + "," + (+r + dy)] = v; } }
    z2.raised = (z.raised || 0) + dy; return z2; }
  // a door aimed at (entry), then the box raised by what the entry could not reach
  function door(make, at, key, SJ, off, o) { o = o || {}; const a = aim(make, at, key, SJ, off);
    // only a GROUND box is raised (2026-12-04: raised ship / ufo / wave pieces died in their own plan, 6 of 9 by 3-6 rows: the
    // flying band follows the portal, not the floor); a flying piece made lower than the door is met by the join's descent.
    // Ball and spider have a band too (2026-12-04, layout stats extreme run 5: a raised ball box rode its band's roof a row
    // lower than checked and died on a spike); since 2026-12-05 sectiongen's coverRides puts blocks where a ball / spider plan
    // rolls on its band, so the box carries its own surfaces up with it and is raised again (ship -> ball joins had grown to
    // 1.4-2.2 s with no click: the ball met the ship's high exit by a long drop)
    if (a.z && a.got != null && a.got < at && o.raise !== false && /^(cube|robot|ball|spider)$/.test(a.z.mode || "")) { const dy = Math.min(o.maxRaise ?? MAX_RAISE, at - a.got); a.z = raise(a.z, dy); a.raised = dy; a.got += dy; a.miss = Math.abs(at - a.got); }
    return a; }
  // CLICKS UP TO THE DOOR (the third half: a matched join was still 1.1-1.5 s with no click, 3-6 columns of it in each piece's
  // own run-up and run-out): the plain columns at a piece's ends -- the same as its first (last) column, all the way -- are cut
  // down to HEAD (TAIL) columns before its first press (after its last), so its play starts right behind the doorway.
  // HEAD 3 columns ~0.29 s at 1x: over joinarrival's 0.2 s RUSHED. Presses, path and offsets move with the cut.
  const HEAD = 3, TAIL = 2;
  function trim(z, o) { o = o || {}; if (!z || !z.map || !(z.presses || []).length) return z; const H = z.map.length, W = z.map[0].length;
    const col = c => z.map.map(l => l[c]).join(""), ps = z.presses.map(q => Array.isArray(q) ? q : [q, q]);
    const first = Math.min(...ps.map(q => q[0])), last = Math.max(...ps.map(q => q[1]));
    // only where the plan rolls level over the cut (2026-12-04: a cube-ud piece that starts falling onto its floor died with a
    // column cut from under its fall, its first press now came early): the path's height over the cut columns is one value
    const level0 = (c0, c1) => { const ys = (z.path || []).filter(p => p[0] >= c0 - 0.5 && p[0] <= c1 + 0.5).map(p => p[1]); return ys.length > 0 && Math.max(...ys) - Math.min(...ys) < 0.05; };
    let a = 0; while (a + 1 < W && col(a + 1) === col(0) && a + 1 <= first - (o.head ?? HEAD) && level0(0, a + 2)) a++;
    let b = 0; while (W - 2 - b > a && col(W - 2 - b) === col(W - 1) && W - 1 - b >= last + (o.tail ?? TAIL) + 1 && level0(W - 3 - b, W - 1)) b++;
    if (!a && !b) return z; const z2 = Object.assign({}, z), W2 = W - a - b;
    z2.map = z.map.map(l => l.slice(0, 1) + l.slice(1 + a, W - b));
    z2.presses = z.presses.map(q => Array.isArray(q) ? [q[0] - a, q[1] - a] : q - a);
    if (Array.isArray(z.path)) z2.path = z.path.filter(p => p[0] < 1 || p[0] >= 1 + a).map(p => [p[0] >= 1 + a ? p[0] - a : p[0]].concat(p.slice(1))).filter(p => p[0] <= W2 + 1);
    if (z.offsets) { z2.offsets = {}; for (const [k, v] of Object.entries(z.offsets)) { const [c, r] = k.split(",").map(Number); if (c >= 1 + a && c < W - b) z2.offsets[(c - a) + "," + r] = v; else if (c < 1) z2.offsets[k] = v; } }
    if (Array.isArray(z.beats)) z2.beats = z.beats.map(q => q && q.c != null ? Object.assign({}, q, { c: q.c - a }) : q);
    z2.trimmed = [a, b]; return z2; }
  // THE OTHER WAY ROUND: a box that comes in HIGHER than the door before it (a robot can't come in under row 2, a wave leaves on
  // the ground) can't be lowered, so every box before it is raised by the miss instead -- all of them, so the doors already
  // matched stay matched (2026-12-04, layout stats: 6 of the 10 joins still over 1.4 s were wave -> robot, a ramp of 7-8
  // columns up from the wave's ground exit). Up to MAX_RAISE rows a join; past it the join ramps.
  function level(zs, SJ, o) { o = o || {}; const out = zs.slice();
    for (let k = 1; k < out.length; k++) { if (!out[k - 1] || !out[k]) continue; const ex = doorOf(out[k - 1], SJ, "exit"), en = doorOf(out[k], SJ, "entry");
      if (ex == null || en == null || en <= ex) continue; const dy = Math.min(o.maxRaise ?? MAX_RAISE, en - ex);
      // back to the first flying box only (a raised flying box died in its own plan, see door); the join before it meets the step
      // (ball / spider ride a band too: only cube and robot boxes, as door)
      for (let i = k - 1; i >= 0 && /^(cube|robot)$/.test(out[i].mode || ""); i--) out[i] = raise(out[i], dy); }
    return out; }
  function chain(specs, make, deps, o) { o = o || {}; const SJ = deps.SJ, off = o.off || {}, zs = [], log = [];
    for (let k = 0; k < specs.length; k++) { const sp = specs[k], key = sp.type || sp.key || "?";
      const at = k && zs[k - 1] ? doorOf(zs[k - 1], SJ, "exit") : null;
      if (at == null || o.doors === false) { zs.push(o.doors === false ? make(sp, null) : trim(make(sp, null))); log.push({ k, door: null }); continue; }
      const a = door(e => make(sp, e), at, key, SJ, off, o); zs.push(trim(a.z)); log.push({ k, door: at, entry: a.entry, got: a.got, miss: a.miss, raised: a.raised || 0 }); }
    const zl = level(zs, SJ, o); zl.doors = log; return zl; }
  const Combo = { syncEntry, SYNC_ROWS, chain, aim, door, raise, trim, level, doorOf, MAX_RAISE, build, buildN, joinOf, play, fixJoin, skips, balance, pace, lazy, where, levelStr, RATIO, RUN, TPS };
  if (typeof module !== "undefined" && module.exports) module.exports = Combo; else root.Combo = Combo;
})(typeof window !== "undefined" ? window : this);
