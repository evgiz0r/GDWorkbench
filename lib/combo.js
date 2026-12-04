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
    return { T, w: z.map[0].length, h, mode: z.mode, exit: e.exit, entry: e.entry }; }

  const LET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  // ANY NUMBER OF PIECES (Evgeni 2026-12-01: "I want to be able and do also more sections"):
  //   run-up | join0 | S0 | join1 | S1 | ... | S(n-1) | trailing join
  // C.secs[k] = {k, id: "A".., x0, x1, w, h, mode}; C.joins[k] = the join in front of section k (k >= 1: between k-1 and k).
  function buildN(zs, deps) {
    const GD = deps.GD, SJ = deps.SJ, PR = deps.PR, n = zs.length, S = zs.map(z => tilesOf(z, SJ));
    const empty = h => ({ T: [], w: 1, h });
    const J = [SJ.join({ mode: "cube", T: [], w: 1, h: S[0].h }, S[0])];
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
    const C = { objects, header, world: w, secs, joins, xEnd, dx, tickAt, evJ: [], events: [].concat(...secs.map(q => q.ev)).sort((p, q) => p.tick - q.tick) };
    // the two-piece names (lib/combo.js's first form; the lab's live check and tests use them)
    const a = secs[0], b = secs[1];
    Object.assign(C, { x0A: a.x0, xJ1: a.x1, x0B: b ? b.x0 : a.x1 + jEnd.n, xJ2: b ? b.x1 : a.x1 + jEnd.n, wA: a.w, wB: b ? b.w : 0, hA: a.h, hB: b ? b.h : a.h,
      modeA: a.mode, modeB: b ? b.mode : null, evA: a.ev, evB: b ? b.ev : [] });
    return C;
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
    let tries = 0; const ss = []; for (let s = a; s <= b; s += step) ss.push(s);
    // a beat in the join (its spike's column): the takeoffs nearest 1.5 columns before it first, so the press splits the gap
    const jb = C.joins && C.joins[k] && C.joins[k].beat; if (jb != null) { const t0 = C.tickAt(jb - 1.5); ss.sort((p, q) => Math.abs(p - t0) - Math.abs(q - t0)); }
    for (const s of ss) for (const h of holds) { const ev = [{ tick: s, type: "press" }, { tick: s + h, type: "release" }];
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
  const Combo = { build, buildN, joinOf, play, fixJoin, skips, balance, pace, lazy, where, levelStr, RATIO, RUN, TPS };
  if (typeof module !== "undefined" && module.exports) module.exports = Combo; else root.Combo = Combo;
})(typeof window !== "undefined" ? window : this);
