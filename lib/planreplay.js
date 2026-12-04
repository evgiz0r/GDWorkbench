// A generated section's planned presses replayed in the real physics, in node AND in the browser (the catalogue's 🎲
// generator). Evgeni 2026-11-28: "i did get some deaths in cube ( on the top ), and some in the stairpath" -- the page had no
// physics and drew each type's own planner path, which can leave the real one (a fake death on the picture, or a real one
// hidden). This builds the same level tools/layoutcheck.js specOf + make.js build make for the gameplay (the run-up, the
// join in front, the map, the join after; no deco) and runs it with lib/physics.js. tests/planreplay.js checks it against
// layoutcheck.planCheck on many pieces.
//   PR.replay(z, {GD, SJ}) -> {ok, path: [[col, row], ...], dieCol, dieRow, why}
(function (root) {
  "use strict";
  const RUN = 8;   // as tools/layoutcheck.js
  const SMALL_SPIKE = 0.5, MEDIUM_SPIKE = 0.75;   // a small spike's default size (Stereo Madness's half spike); sectiongen's squish sets it by tier
  const PORTAL = { cube: 12, ship: 13, wave: 660, ufo: 111, ball: 47, robot: 745, spider: 1331, swing: 1933 };
  const SPEED = { "0.5x": 1, "1x": 0, "2x": 2, "3x": 3, "4x": 4 };
  // a section map -> [kind, col, row, extra] (the same table as tools/designthemes.js sampleOf; kinds as GD ids)
// TOWER letters (tools/towergen.js, knowledge/section_types.md "Tower climb"): T red pad (on the cell's floor), < > a rotate-
  // gameplay turn (2900) to travel left / right. The turns chain through GD's trigger channels, bottom row first: the k-th
  // sits in channel 40+k (the first in 0) and switches to the next; the last switches back to 0 (the rest of the level).
  function towerTurns(MAP) { const H = MAP.length, L = [];
    MAP.forEach((line, i) => [...line].forEach((ch, c) => { if (ch === "<" || ch === ">") L.push({ c, r: H - 1 - i }); }));
    L.sort((a, b) => a.r - b.r || a.c - b.c); const m = new Map(), chan = k => k === 0 ? 0 : 40 + k;
    L.forEach((q, k) => m.set(q.c + "," + q.r, { "170": String(chan(k)), "171": "1", "173": String(k + 1 === L.length ? 0 : chan(k + 1)) }));
    return m; }
  // path: the piece's planned path ([col, row] points), optional: a long gravity run's portal goes where the path crosses it
  function cells(MAP, path) { const out = [], TURNS = towerTurns(MAP);
    MAP.forEach((line, i) => { const r = MAP.length - 1 - i;
      [...line].forEach((ch, c) => {
        if (ch === "#" || ch === ":") out.push([1, c, r]);
        else if ("/\\7r".includes(ch)) out.push([1338, c, r, { flipX: ch === "\\" || ch === "r", flipY: ch === "7" || ch === "r" }]);
        else if (ch === "^") out.push([8, c, r]);
        else if (ch === "v") out.push([8, c, r, { rot: 180 }]);
        // the third of a squished triple, on its floor and against the spike beside it (Evgeni 2026-11-29: "the 3d spike is in
        // the air", "3rd spike has to be smaller, on the floor, tight to the other spike"): spike 8 scaled by key 32 -- i / j
        // small (j hanging), m / n medium; the size per cell from z.offsets (sectiongen's squish, by tier)
        else if ("ijmn".includes(ch)) out.push([8, c, r, smallSpike(MAP, c, r, ch === "j" || ch === "n", "mn".includes(ch) ? MEDIUM_SPIKE : null)]);
        else if (ch === "o") out.push([1706, c, r, { dy: -15 }]);
        else if (ch === "q") out.push([1707, c, r, { dy: -15 }]);
        else if (ch === "s") out.push([1707, c, r, { dy: -8 }]);
        else if (ch === "G" || ch === "N") { const at = q => q < 0 || q >= MAP.length ? "" : MAP[MAP.length - 1 - q][c];   // a run up the column = one stretched portal (as sampleOf)
          if (at(r - 1) !== ch) { let k = 1; while (at(r + k) === ch) k++; const id = ch === "G" ? 11 : 10, sc = k * 30 / 85;
            // PORTALS NORMAL SIZE (Evgeni 2026-12-04, g091: a gate portal stretched 3.2x hung over the path in the layout lab;
            // DESIGN_RULES "portals normal size"): a run up to 1.3x is one portal over it, a longer one is ONE plain portal at the
            // row the plan crosses the column (the run's middle with no path), as typebuild does it in a level (there it also
            // follows the player)
            if (k === 1) out.push([id, c, r]); else if (sc <= 1.3) out.push([id, c, r, { dy: (k - 1) * 15, props: { "129": String(+sc.toFixed(3)) } }]);
            else { let rr = null; if (path && path.length) { const near = path.reduce((b, p) => Math.abs(p[0] - c - 0.5) < Math.abs(b[0] - c - 0.5) ? p : b, path[0]); if (Math.abs(near[0] - c - 0.5) < 2) rr = near[1]; }
              // no path there: a run standing on the floor gets typebuild's static gate (1.3x on its foot), else its middle
              if (rr == null && r <= 1) out.push([id, c, r, { dy: +(85 * 1.3 / 2 - 15).toFixed(1), props: { "129": "1.3" } }]);
              else out.push([id, c, Math.max(r, Math.min(r + k - 1, Math.round(rr == null ? r + (k - 1) / 2 : rr)))]); } } }
        else if (ch === "D") out.push([1755, c, r, { props: { "129": "3" } }]);
        else if ("WHUALPC".includes(ch)) out.push([{ W: 1933, H: 13, U: 111, A: 660, L: 47, P: 1331, C: 12 }[ch], c, r]);
        else if (ch === "X") out.push([286, c, r]);
        else if (ch === "Z") out.push([287, c, r]);
        else if (ch === "Y") out.push([36, c, r]);
        else if (ch === "B") out.push([84, c, r]);
        else if (ch === "E") out.push([1022, c, r]);
        else if (ch === "O") out.push([1333, c, r]); else if (ch === "F") out.push([1330, c, r]);
        else if (ch === "Q") out.push([1704, c, r]); else if (ch === "M") out.push([1751, c, r]);
        else if (ch === "J") out.push([35, c, r, { dy: -13 }]);
        else if (ch === "K") out.push([67, c, r, { dy: -13 }]);
        else if (ch === "T") out.push([1332, c, r, { dy: -13 }]);
        else if (ch === "<" || ch === ">") out.push([2900, c, r, { props: Object.assign({ "166": "2", "167": ch === "<" ? "3" : "4" }, TURNS.get(c + "," + r)) }]);
        else if (ch === "R") { out.push([13, c - 0.25, r]); out.push([1933, c + 0.25, r]); }
      }); });
    return out; }
  // A SMALL SPIKE (the third of a squished triple; Evgeni 2026-11-29: "3rd spike has to be smaller, on the floor, tight to
  // the other spike", "the bigger the 3rd spike the harder it is, but always on the ground and adjustent to the other
  // spikes"): a full spike (8) scaled by s (key 32), its base on the floor (or the roof, hanging) and pushed against the
  // spike beside it. s is the difficulty knob: the piece's z.offsets {"c,r": [dx, dy, s]} sets it, SMALL_SPIKE the default.
  // tools/designthemes.js sampleOf does the same; tests/smallspike.js checks both
  function smallSpike(MAP, c, r, hang, s) { const H = MAP.length, at = cc => cc < 0 || cc >= MAP[0].length ? "." : MAP[H - 1 - r][cc],
      big = hang ? "vjn" : "^im", side = big.includes(at(c - 1)) && !big.includes(at(c + 1)) ? -1 : big.includes(at(c + 1)) && !big.includes(at(c - 1)) ? 1 : 0;
    return smallGeom({ side, hang }, s == null ? SMALL_SPIKE : s); }
  function smallGeom(sm, s) { const k = 15 * (1 - s);
    return { small: sm, rot: sm.hang ? 180 : 0, dx: sm.side * k, dy: sm.hang ? k : -k, props: { "32": String(s) } }; }
  function offs(list, o) { if (!o || !Object.keys(o).length) return list;
    return list.map(q => { const d = o[Math.floor(q[1]) + "," + Math.floor(q[2])]; if (!d) return q;
      let ex = Object.assign({}, q[3] || {}); if (ex.small && d[2]) ex = Object.assign(ex, smallGeom(ex.small, d[2]));
      ex.dx = (ex.dx || 0) + (d[0] || 0); ex.dy = (ex.dy || 0) + (d[1] || 0); return [q[0], q[1], q[2], ex]; }); }
  const obj = ([id, col, row, e]) => { e = e || {}; const props = {}; if (e.props) Object.assign(props, e.props);
    return { id, x: +(col * 30 + 15 + (e.dx || 0)).toFixed(3), y: row * 30 + 15 + (e.dy || 0), rot: e.rot || 0, flipX: !!e.flipX, flipY: !!e.flipY, props }; };
  function level(z, SJ) {
    const w = z.map[0].length, h = z.map.length, flat = { T: [], w: 1, h }, T = [];
    z.map.forEach((l, i) => [...l].forEach((t, c) => { if (t !== ".") T.push({ t, c, r: h - 1 - i }); }));
    const a = SJ.join(Object.assign({ mode: "cube" }, flat), { T, w, h, mode: z.mode }), b = SJ.join({ T, w, h }, flat), x0 = RUN + a.n;
    const mapOf = (tiles, n) => { const g = Array.from({ length: h }, () => Array(n).fill(".")); for (const q of tiles) if (q.r < h && q.c >= 0 && q.c < n) g[h - 1 - q.r][q.c] = q.t; return g.map(l => l.join("")); };
    const list = [], put = (map, dc, o, p) => { for (const q of offs(cells(map, p), o)) list.push([q[0], q[1] + dc, q[2], q[3]]); };
    put(mapOf(a.tiles, a.n), RUN); put(z.map, x0, z.offsets, z.path); put(mapOf(b.tiles, b.n), x0 + w);
    const on = [...a.tiles.filter(q => q.c >= a.n).map(q => ({ t: q.t, c: q.c - a.n, r: q.r })), ...b.tiles.filter(q => q.c < 0).map(q => ({ t: q.t, c: w + q.c, r: q.r }))]
      .filter(q => q.c >= 0 && q.c < w && q.r < h && z.map[h - 1 - q.r][q.c] === ".");
    if (on.length) put(mapOf(on, w).map(l => l.replace(/[^D]/g, ".")), x0);
    if (z.mode !== "cube") list.unshift(a.portal ? [PORTAL[z.mode], RUN + a.portal.c, a.portal.r] : [PORTAL[z.mode], RUN - 3, 1]);
    return { objects: list.map(obj), x0, end: x0 + w + b.n };
  }
  // o.hold: the button held from the piece's start to past its end instead of the plan; o.every: the path's step in ticks
  // (as tools/layoutcheck.js planCheck, so sectiongen's forced-click passes run on it in the page)
  function replay(z, deps, o) { o = o || {};
    const GD = deps.GD, SJ = deps.SJ, L = level(z, SJ), kA4 = SPEED[z.speedName || "1x"] || 0;
    let header = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + kA4);
    if (deps.header) header = deps.header(header);
    const w = GD.makeWorld(L.objects, header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
    const T0 = Math.ceil((L.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
    if (o.hold) ev.push({ tick: T0, type: "press" }, { tick: tk(z.map[0].length + 2), type: "release" });
    else if (z.ticks) for (const t of z.ticks) ev.push(T0 + t);   // a tower (tools/towergen.js): presses in ticks after the section's start (its travel reverses)
    else for (const q of z.presses || []) if (Array.isArray(q)) { const a = tk(q[0]); ev.push({ tick: a, type: "press" }, { tick: Math.max(a + 1, tk(q[1])), type: "release" }); } else ev.push(tk(q));
    const r = GD.run(w, ev), end = r.path[r.path.length - 1], W = z.map[0].length, path = [];
    for (let t = 0, st = o.every || 8; t < r.path.length; t += st) { const XY = GD.worldXY ? GD.worldXY(r.path[t]) : [r.path[t].x, r.path[t].y], c = XY[0] / 30 - L.x0; if (c >= -0.5 && c <= W + 0.5) { path.push([+c.toFixed(2), +(XY[1] / 30 - 0.5).toFixed(2)]); if (r.path[t].p2) (path.p2 = path.p2 || []).push([+c.toFixed(2), +(r.path[t].p2.y / 30 - 0.5).toFixed(2)]); } }
    return { ok: !!r.done && !r.dead, path, path2: path.p2, dieCol: r.dead ? +((GD.worldXY ? GD.worldXY(end)[0] : end.x) / 30 - L.x0).toFixed(1) : undefined, dieRow: r.dead ? +((GD.worldXY ? GD.worldXY(end)[1] : end.y) / 30).toFixed(1) : undefined, why: r.dead ? r.why : undefined, world: o.raw ? w : undefined, events: o.raw ? ev : undefined };
  }
  // THE SOLVER IN THE PAGE (2026-12-03, Evgeni on layout lab 1's robot: "Skippable orb", twice; g077): sectiongen's orb test
  // ("does any way clear this piece without the orb?") needs a solver, and the page had only this replayer, so every orb counted
  // as needed. lib/physics.js's coarse sweep runs in the browser too: solve(z, deps) -> {ok, route: [[col, row], ...], events}
  // on the same level replay() builds (no press plan: the solver finds its own).
  function solve(z, deps, o) { o = o || {};
    const GD = deps.GD, SJ = deps.SJ, L = level(z, SJ), kA4 = SPEED[z.speedName || "1x"] || 0;
    const w = GD.makeWorld(L.objects, GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + kA4));
    let s; try { s = GD.solveAny(w, { coarse: true, maxStates: o.maxStates || 400000, deadline: Date.now() + (o.ms || 1500) }); } catch (e) { return { ok: false }; }   // a search past o.ms (1.5 s) stops: no way found
    if (!s || !s.ok) return { ok: false, timeout: !!(s && s.timeout) };   // timeout: no answer (the caller must not read it as "no way")
    const r = GD.run(w, s.events), W = z.map[0].length, route = [];
    for (let t = 0, st = o.every || 8; t < r.path.length; t += st) { const XY = GD.worldXY ? GD.worldXY(r.path[t]) : [r.path[t].x, r.path[t].y], c = XY[0] / 30 - L.x0; if (c >= -0.5 && c <= W + 0.5) route.push([+c.toFixed(2), +(XY[1] / 30 - 0.5).toFixed(2)]); }
    return { ok: !!r.done && !r.dead, route, events: s.events };
  }
  const PR = { replay, solve, level, cells, smallSpike, smallGeom, SMALL_SPIKE, MEDIUM_SPIKE };
  if (typeof module !== "undefined" && module.exports) module.exports = PR; else root.PlanReplay = PR;
})(typeof window !== "undefined" ? window : this);
