// require("./shipmoves.js").make(o, helpers) -- GEN.shipmoves in tools/sectiongen.js: a SHIP section built from MOVES.
//   Evgeni 2026-12-05: "ship and UFO, they are still somewhat bland path finding corridors ... ship is very very unique gameplay
//   creator as its so dynamic and interacts with everything"; he agreed to try "a ship section made of moves, not one
//   corridor" ("dunno how that exactly will work yet as the ship is pretty free in general but lets see"); and "i also never
//   saw a mini". tools/flymoves.js measured it: our ship was one path with saws round it (saws 34-52% of the flight, no
//   weave, no tunnel shapes, no mini), the mains' 10-star ships use 6-8 kinds of move (GENERATOR_ISSUES.md "Ship and ufo
//   moves").
// PRESSES FIRST, as every generator: the section is a list of moves on its columns, each move gives WAYPOINTS (where the ship
//   should be) and, after the flight, BUILDS around the flown path. A small controller flies the planner's ship (the same
//   step as GEN.fly, with mini and gravity) through the waypoints with real holds and releases (their ends on the beats);
//   the structures are placed only where the flown path clears them by the tier's margin, so the planned presses clear the
//   piece by construction; make() replays them in lib/physics.js and draws again from the next seed if not.
// Moves (o.moves = a list to force them, else 3-5 drawn by tier, neighbours never the same):
//   weave   pillars from the roof and the floor in turn; the ship slips under one and over the next
//   window  a wall across the band with one gap (a saw over the dip before it at hard+): dive, then pull up through it
//   room    an open stretch with saws to steer round, closed by a wall with its one exit at a drawn row
//   tunnel  a tight corridor that bends with the path (2-3 rows round it), spikes on its floor and roof
//   mini    a mini portal in a wall, a tight mini tunnel (the big ship would not fit), a normal-size portal in a wall out
//   flip    a gravity portal in a wall, a stretch flown upside down past pillars, a normal portal in a wall out
// Map letters (lib/planreplay.js, tools/designthemes.js): I mini portal (101), S normal-size portal (99).
"use strict";

const MENU = { weave: 1, window: 0.9, room: 0.8, tunnel: 1, mini: 1.2, flip: 0.9 };
// columns each move wants (min, max)
const SPAN = { weave: [12, 18], window: [8, 11], room: [10, 14], tunnel: [10, 16], mini: [12, 18], flip: [12, 18] };

function make(o, X) {
  const { ctx, clamp } = X, { R, d, mix, W, H, G, style, onBeat, entry } = ctx(o, 10);
  const speed = +o.speed || 1, TPC = 30 / (X.SHIP.X * speed), T = Math.floor(W * TPC), top = H * 30;
  const margin = Math.round(mix(22, 9));             // units of air kept between the flown box and any block / spike
  const b0 = entry(0, Math.min(4, H - 5));           // the entry floor's row (the join ramps to it)
  // the moves: drawn by tier (mini and flip from normal up, never twice in a row), fitted to the width
  const moves = []; let c = 3;
  const want = o.moves ? o.moves.slice() : null;
  while (c < W - 8) { const left = W - 3 - c; let k;
    if (want) { k = want.shift(); if (!k) break; }
    else { const pool = Object.keys(MENU).filter(m => m !== (moves.length ? moves[moves.length - 1].k : "") && SPAN[m][0] <= left
        && !(d < 0.3 && (m === "mini" || m === "flip")) && !(m === "flip" && !(o.gravRate > 0) && d < 0.7));
      if (!pool.length) break; const tot = pool.reduce((s, m) => s + MENU[m], 0); let x = R() * tot; k = pool[pool.length - 1];
      for (const m of pool) { x -= MENU[m]; if (x <= 0) { k = m; break; } } }
    const [a, b] = SPAN[k]; let n = Math.min(left, a + Math.floor(R() * (b - a + 1)));
    if (left - n < SPAN.window[0] && left - n > 0) n = left;   // no scrap at the end: the last move takes it
    moves.push({ k, c0: c, c1: c + n }); c += n; }
  if (!moves.length) return null;
  // with a door out asked, the last move carries no portal: a size or gravity portal 2 columns from the end throws the ship
  // off the door row after the plan has steered it there (seen: mini -> normal at W - 5, the ship rose 3.5 rows)
  if (o.exit != null) { const L = moves[moves.length - 1]; if (L.k === "mini" || L.k === "flip") L.k = moves.length > 1 && moves[moves.length - 2].k === "tunnel" ? "weave" : "tunnel"; }
  // waypoints: [col, row of the centre] per move, drawn inside the band (a row off its floor and roof: no bare-edge riding)
  const lo = 1.5, hi = H - 2.5, pts = [[0, b0 + 0.5]];
  const rowIn = (a, b) => a + R() * (b - a);
  for (const m of moves) { const n = m.c1 - m.c0; m.pts = [];
    if (m.k === "weave") { const legs = Math.max(2, Math.round(n / (mix(5, 3.5)))), amp = mix(3.2, 4.2), mid = rowIn(lo + amp / 2, hi - amp / 2); let up = R() < 0.5;
      for (let i = 0; i < legs; i++) { m.pts.push([m.c0 + (i + 0.5) * n / legs, clamp(mid + (up ? amp : -amp) / 2, lo, hi)]); up = !up; } }
    else if (m.k === "window") { const dip = rowIn(lo, (lo + hi) / 2), win = rowIn(dip + 2, hi); m.dip = dip; m.win = win;
      m.pts.push([m.c0 + n * 0.35, dip], [m.c1 - 1.5, win]); }
    else if (m.k === "room") { const ex = rowIn(lo, hi); m.exit = ex; m.pts.push([m.c0 + n * 0.5, rowIn(lo, hi)], [m.c1 - 1.5, ex]); }
    else if (m.k === "tunnel") { const k = Math.max(2, Math.round(n / mix(6, 4))); for (let i = 1; i <= k; i++) m.pts.push([m.c0 + i * n / k, rowIn(lo + 1, hi - 1)]); }
    else if (m.k === "mini") { const r0 = rowIn(lo + 1, hi - 1); m.row = r0; m.pts.push([m.c0 + 1.5, r0]); const k = Math.max(2, Math.round((n - 4) / 4));
      for (let i = 1; i <= k; i++) m.pts.push([m.c0 + 2 + i * (n - 4) / k, clamp(r0 + (R() - 0.5) * mix(2, 3.5), lo, hi)]); m.pts.push([m.c1 - 1.5, m.pts[m.pts.length - 1][1]]); }
    else if (m.k === "flip") { const r0 = rowIn(lo + 1, hi - 1); m.row = r0; m.pts.push([m.c0 + 1.5, r0]); const legs = Math.max(2, Math.round((n - 4) / mix(5, 3.5)));
      let up = R() < 0.5; for (let i = 0; i < legs; i++) { m.pts.push([m.c0 + 2 + (i + 0.5) * (n - 4) / legs, clamp(r0 + (up ? 1.6 : -1.6), lo, hi)]); up = !up; } m.pts.push([m.c1 - 1.5, m.pts[m.pts.length - 1][1]]); }
    pts.push(...m.pts); }
  // THE DOOR OUT (Evgeni 2026-12-13: "just fix those joins ... if it doesnt lego just fix the generators"): with an exit asked,
  // the last 6 columns fly level at its row, so the flight is there before the section ends (one point at W - 1 only bent
  // the last look-ahead, and the ship left 3-5 rows off)
  if (o.exit != null) { const ex = clamp(o.exit + 0.5 + (o._exitBias || 0), lo, hi); while (pts.length > 1 && pts[pts.length - 1][0] > W - 9) pts.pop(); pts.push([W - 7, ex], [W - 1, ex]); }
  else pts.push([W - 1, pts[pts.length - 1][1]]);
  const tgtAt = cc => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= cc) { const [a, ya] = pts[i - 1], [b, yb] = pts[i]; return ya + (yb - ya) * (cc - a) / Math.max(1e-6, b - a); } return pts[pts.length - 1][1]; };
  const moveAt = cc => moves.find(m => cc >= m.c0 && cc < m.c1);
  // PORTALS: G / N (flip) and I / S (mini) walls at c0 + 1 and c1 - 2; the 25-wide portal meets the ship's box 0.92 columns
  // before the portal's column centre (as GEN.fly), so each takes effect from there
  const ports = []; for (const m of moves) if (m.k === "flip" || m.k === "mini") ports.push({ m, c: m.c0 + 1, ch: m.k === "flip" ? "G" : "I" }, { m, c: m.c1 - 2, ch: m.k === "flip" ? "N" : "S" });
  const on = (m, cc) => cc >= m.c0 + 1 + 0.5 - 0.92 && cc < m.c1 - 2 + 0.5 - 0.92;
  const miniAt = cc => moves.some(m => m.k === "mini" && on(m, cc));
  const gravAt = cc => moves.some(m => m.k === "flip" && on(m, cc)) ? -1 : 1;
  // THE FLIGHT: holds and releases chosen by looking ahead, each lasting until the ship would pass its target (min / max by
  // tier and the generation's style), ending on a beat
  const step = (st, held, g, mini) => shipStepM(X, st, held, g, mini);
  const st = { y: b0 * 30 + 15, vy: 0 }, ys = [], ev = []; let held = false, left = 0, g = 1, mini = false;
  const minD = Math.round(mix(26, 14)), maxD = Math.round(mix(110, 70) * style.hold);
  for (let t = 0; t < T; t++) { const cc = t / TPC;
    const g2 = gravAt(cc); if (g2 !== g) { g = g2; st.vy *= 0.5; } mini = miniAt(cc);
    if (left <= 0) { const ahead = 22, tY = tgtAt(cc + ahead / TPC) * 30;
      const sim = h => { const q = { ...st }; for (let k = 0; k < ahead; k++) step(q, h, g, mini); return Math.abs(q.y - tY); };
      const nh = sim(true) < sim(false); if (nh !== held) { held = nh; ev.push([+cc.toFixed(4), held ? "press" : "release"]); }
      // how long: until the ship crosses its target line (seen ahead), within min / max, on a beat
      const q = { ...st }; let k = 0; const dir = (held ? 1 : -1) * g;
      while (k < maxD) { step(q, held, g, mini); k++; const ty = tgtAt(cc + (k + 18) / TPC) * 30; if (k >= minD && (dir > 0 ? q.y > ty : q.y < ty)) break; }
      const tail = o.exit != null && cc > W - 10, mD = tail ? 6 : minD;   // near the door: short corrections, off the beat if need be
      const want = Math.max(mD, k / (style.pace ? Math.max(0.7, Math.min(1.3, style.pace(cc))) : 1));
      left = tail ? Math.max(6, Math.round(want)) : Math.max(8, Math.round(onBeat(cc + want / TPC, cc + minD / TPC) * TPC) - t); }
    step(st, held, g, mini); left--;
    // the band's floor and roof stop it (the planner never aims there; a ship that reaches one slides)
    const h = mini ? 9 : 15; if (st.y < h) { st.y = h; st.vy = 0; } if (st.y > top - h) { st.y = top - h; st.vy = 0; }
    ys.push(st.y); }
  // presses as [press, release] pairs
  const presses = []; for (let i = 0; i < ev.length; i++) if (ev[i][1] === "press") presses.push([ev[i][0], ev[i + 1] ? ev[i + 1][0] : W]);
  if (!presses.length) return null;
  // each portal at the row the planned flight crosses its column (G / N a 3-row run: one portal over it, its box 90 tall)
  const yAt = cc => ys[clamp(Math.round((cc + 0.5) * TPC), 0, ys.length - 1)];
  for (const p of ports) p.r = clamp(Math.floor(yAt(p.c) / 30), 0, H - 1);
  const putPort = (Gx, p) => { if (p.ch === "G" || p.ch === "N") { const r0 = clamp(p.r - 1, 0, H - 3); for (let r = r0; r < r0 + 3; r++) Gx.put(p.c, r, p.ch); } else Gx.put(p.c, p.r, p.ch); };
  // THE TRUE FLIGHT: the plan replayed in the real physics on a map of only the entry floor and the portals (the page's
  // replayer, layoutcheck in node); the walls are then built round it, so nothing they add can move it. No replayer: the
  // planner's own flight.
  let fl = null;
  if (X.replay) { const P = X.grid(W, H); if (b0 > 0) { P.box(0, 1, 0, b0 - 1); P.put(0, b0 - 1, "/"); } for (const p of ports) putPort(P, p);
    P.put(W - 1, H - 1, "S");   // a harmless object at the far end: the run ends past the last object
    const c = X.replay(P.rows(), presses); if (c && !c.ok) return null; if (c) fl = c.path.map(([x, r]) => [x, (r + 0.5) * 30]);
    // the gravity portals CENTRED ON THE TRUE FLIGHT (Evgeni 2026-12-12 on v9: "these portals in the ship are just off"): the
    // planner's rows drift from the real physics, and the ship took the portal by its edge; place them again where the replay
    // flew and replay once more, kept only when it still clears
    if (fl) { const flyRow = cc => { let best = null; for (const [x, y] of fl) if (best == null || Math.abs(x - (cc + 0.5)) < Math.abs(best[0] - (cc + 0.5))) best = [x, y]; return best ? clamp(Math.floor(best[1] / 30), 0, H - 1) : null; };
      const moved = ports.filter(p => (p.ch === "G" || p.ch === "N") && flyRow(p.c) != null && flyRow(p.c) !== p.r);
      if (moved.length) { const old = moved.map(p => p.r); moved.forEach(p => { p.r = flyRow(p.c); });
        const P2 = X.grid(W, H); if (b0 > 0) { P2.box(0, 1, 0, b0 - 1); P2.put(0, b0 - 1, "/"); } for (const p of ports) putPort(P2, p); P2.put(W - 1, H - 1, "S");
        const c2 = X.replay(P2.rows(), presses);
        if (c2 && c2.ok) fl = c2.path.map(([x, r]) => [x, (r + 0.5) * 30]); else moved.forEach((p, k) => { p.r = old[k]; }); } } }
  if (!fl) fl = ys.map((y, t) => [t / TPC, y]);
  // the door out, closed loop: the planner's ship drifts from the real physics (a flip's tail, the portals), so where the TRUE
  // flight leaves is checked and the plan made again aimed off by the miss (same seed: the same moves), up to 3 times
  let exitErr = null, better = null;
  if (o.exit != null && X.replay) { const end = fl.filter(q => q[0] <= W - 0.5).pop(), er = end ? end[1] / 30 - 0.5 : null, n = o._exitTry || 0;
    exitErr = er == null ? null : Math.abs(er - o.exit);
    if (er != null && exitErr > 0.75 && n < 4) { const again = make(Object.assign({}, o, { _exitBias: (o._exitBias || 0) + 0.6 * (o.exit - er), _exitTry: n + 1 }), X);
      if (again && again.exitErr != null && again.exitErr < exitErr) better = again; } }
  if (better) return better;
  // the flown box per column: lowest bottom and highest top of the ship over the column and its neighbours (x overlap); mini
  // only well inside a mini stretch
  const yb = Array(W).fill(1e9), yt = Array(W).fill(-1e9);
  const small = x => miniAt(x - 0.6) && miniAt(x + 0.6);
  for (const [x, y] of fl) { const h = small(x) ? 9 : 15; for (let cc = Math.floor(x - 0.5); cc <= Math.floor(x + 0.5); cc++) if (cc >= 0 && cc < W) {
    yb[cc] = Math.min(yb[cc], y - h); yt[cc] = Math.max(yt[cc], y + h); } }
  for (let cc = 0; cc < W; cc++) if (yb[cc] > yt[cc]) { yb[cc] = 0; yt[cc] = top; }   // never flown: keep it open
  const at = cc => clamp(cc, 0, W - 1), M = margin;
  const clearCell = (cc, r, m = M) => [cc - 1, cc, cc + 1].every(x => x < 0 || x >= W || (r * 30 >= yt[x] + m) || ((r + 1) * 30 <= yb[x] - m));
  const above = (cc, r, m = M) => [cc - 1, cc, cc + 1].every(x => x < 0 || x >= W || r * 30 >= yt[x] + m);
  const below = (cc, r, m = M) => [cc - 1, cc, cc + 1].every(x => x < 0 || x >= W || (r + 1) * 30 <= yb[x] - m);
  const rowOf = cc => (yb[at(cc)] + yt[at(cc)]) / 60;
  // a column wall with one gap round the path (a portal wall's letters go in after, over it)
  const gapAt = {};
  const wallGap = cc => { const pr = Math.floor(rowOf(cc)); let r0 = pr, r1 = pr;
    while (r0 - 1 >= 0 && !below(cc, r0 - 1, 4)) r0--; while (r1 + 1 < H && !above(cc, r1 + 1, 4)) r1++;
    for (let r = 0; r < r0; r++) G.put(cc, r, "#"); for (let r = r1 + 1; r < H; r++) G.put(cc, r, "#"); return [r0, r1]; };
  // entry: the floor under the first columns (the join comes in on it)
  // (its first column's top a slope, not a step: a ship let go at the portal in front, on a lower floor, rides up instead of
  // flying into the step's face -- RainbowRoad v18 wave -> ship at 53.4 s, tools/transitions.js "no input dies", 2026-12-14)
  if (b0 > 0) { G.box(0, 1, 0, b0 - 1); G.put(0, b0 - 1, "/"); }
  // GRACE AFTER A PORTAL (Evgeni 2026-12-12, his real death at 13% of GDLM 113: "the saw right at the green portal's exit"; tools/
  // transitions.js FAILed 3 of these: "held dies" 0.5 s after a mini / normal-size portal): no wall, pillar, spike or saw in the
  // 5 columns after a portal wall -- the walls take up again past them, so a player who holds or lets go lives 0.5 s
  const grace = cc => ports.some(p => cc > p.c && cc <= p.c + 5);
  const used = [];
  for (const m of moves) {
    if (m.k === "weave" || m.k === "flip") { // pillars: down from the roof over each low point, up from the floor under each high point
      const a0 = m.k === "flip" ? m.c0 + 2 : m.c0, a1 = m.k === "flip" ? m.c1 - 2 : m.c1;
      for (let cc = a0 + 1; cc < a1 - 1; cc++) { if (grace(cc)) continue; const r = rowOf(cc), pv = rowOf(cc - 1), nx = rowOf(cc + 1);
        if (r <= pv && r <= nx) { let rr = H - 1; while (rr > 0 && above(cc, rr - 1)) rr--; if (rr < H - 1) { G.box(cc, cc, rr + 1, H - 1); G.put(cc, rr, above(cc, rr, M + 6) ? "v" : "#"); cc++; } }
        else if (r >= pv && r >= nx) { let rr = 0; while (rr < H - 1 && below(cc, rr + 1)) rr++; if (rr > 0) { G.box(cc, cc, 0, rr - 1); G.put(cc, rr, below(cc, rr, M + 6) ? "^" : "#"); cc++; } } }
      if (m.k === "flip") { gapAt[m.c0 + 1] = wallGap(m.c0 + 1); gapAt[m.c1 - 2] = wallGap(m.c1 - 2); } }
    else if (m.k === "window") { const wc = m.c1 - 2; wallGap(wc);
      if (d >= 0.6) { const dc = Math.round(m.c0 + (m.c1 - m.c0) * 0.35); for (let r = H - 2; r > 0; r--) if (above(dc, r, M + 10) && !above(dc, r - 1, M + 10)) { G.put(dc, r, "o"); break; } } }
    else if (m.k === "room") { wallGap(m.c1 - 2);
      // saws to steer round: off the path, one per ~4 columns, alternating sides
      let side = R() < 0.5; for (let cc = m.c0 + 2; cc < m.c1 - 3; cc += 4) { if (grace(cc)) continue; const cands = []; for (let r = 1; r < H - 1; r++) if (clearCell(cc, r, M + 12) && (side ? above(cc, r, M + 12) : below(cc, r, M + 12))) cands.push(r);
        if (cands.length) { const r = side ? cands[0] : cands[cands.length - 1]; G.put(cc, r, "s"); } side = !side; } }
    else if (m.k === "tunnel" || m.k === "mini") { // walls hugging the path: a floor under it and a roof over it, `room` rows of air
      const a0 = m.k === "mini" ? m.c0 + 2 : m.c0, a1 = m.k === "mini" ? m.c1 - 2 : m.c1;
      for (let cc = a0; cc < a1; cc++) { if (grace(cc)) continue; let f = Math.floor((yb[cc] - M) / 30) - 1; let r = Math.ceil((yt[cc] + M) / 30);
        while (f >= 0 && !below(cc, f)) f--; while (r < H && !above(cc, r)) r++;
        if (f >= 0) { G.box(cc, cc, 0, f); if ((cc - a0) % 3 === 1 && f + 1 < H && below(cc, f + 1, M + 6) && clearCell(cc, f + 1, M + 6)) G.put(cc, f + 1, "^"); }
        if (r < H) { G.box(cc, cc, r, H - 1); if ((cc - a0) % 3 === 2 && r - 1 >= 0 && above(cc, r - 1, M + 6) && clearCell(cc, r - 1, M + 6)) G.put(cc, r - 1, "v"); } }
      if (m.k === "mini") { gapAt[m.c0 + 1] = wallGap(m.c0 + 1); gapAt[m.c1 - 2] = wallGap(m.c1 - 2); } }
    used.push(m.k); }
  // THE CORRIDOR SHELL (Evgeni 2026-12-12 on GDLM 113 v4: "the ships have to be somewhat corridors, even if can die from both
  // sides" -- the moves alone left pillars scattered top and bottom with no way to read the path): every column but the joins'
  // and the grace after a portal gets a floor under the flown box and a roof over it, `air` rows past the margin (easy 2, hard 0),
  // so the moves become a corridor that bends, narrows and opens with them. o.corridor === false: the old open moves.
  if (o.corridor !== false) { const air = Math.round(mix(2, 0));
    for (let cc = 2; cc < W - 2; cc++) { if (grace(cc) || ports.some(p => p.c === cc)) continue;
      const f = Math.floor((yb[cc] - M) / 30) - 1 - air, r = Math.ceil((yt[cc] + M) / 30) + air;
      if (f >= 0 && below(cc, f)) G.box(cc, cc, 0, f); if (r < H && above(cc, r)) G.box(cc, cc, r, H - 1); } }
  // THE GRAVITY PORTAL FILLS ITS GATE (Evgeni 2026-12-12 on RainbowRoad v9's blue portal: "if we have a fixed transition
  // space, lets put a non moving portal there"): 3 rows round the planned flight with open rows beside them, and the joined
  // level's ship, flying lower, took the portal by its bottom edge (tools/portalroom.js OFFPATH)
  // and (Evgeni 2026-12-12, v9's violet ship: "these portals in the ship are just off" -- the two gravity portals floated in
  // the open room, a saw between them) the portal stands in a WALL: the column closed above and below the 3-row gate round
  // the flight, the one portal stretched over the gate, so it reads as a door the ship goes through
  for (const p of ports) { if (!(p.ch === "G" || p.ch === "N")) { putPort(G, p); continue; }
    // the gate = the 3 portal rows the replay flew through (putPort), the rest of the column closed where the flight is not
    const a = clamp(p.r - 1, 0, H - 3), b = a + 2; const rows = G.rows();
    for (let r = 0; r < H; r++) { if (r >= a && r <= b) G.put(p.c, r, p.ch); else if (rows[H - 1 - r][p.c] === "." && clearCell(p.c, r, 4)) G.put(p.c, r, "#"); } }   // never on the true flight
  const path = []; for (let i = 0; i < fl.length; i += 8) path.push([+fl[i][0].toFixed(2), +(fl[i][1] / 30 - 0.5).toFixed(2)]);
  return { map: G.rows(), mode: "ship", presses, path, moves: moves.map(m => ({ k: m.k, c0: m.c0, c1: m.c1 })), ...(exitErr != null ? { exitErr } : {}) };
}

// one tick of the ship, upright or upside down (g -1), big or mini (lib/physics.js: the pull / 0.85, limits 9.412 / -7.529)
function shipStepM(X, st, held, g, mini) { const S = X.SHIP, m = g > 0 ? st : { y: -st.y, vy: -st.vy };
  const falling = m.vy <= 2 * S.g, a = held ? -1 : (falling ? 0.8 : 1.2), bb = held ? (falling ? 0.5 : 0.4) : 0.4;
  m.vy = Math.round((m.vy - a * S.g * S.DTS * bb / (mini ? 0.85 : 1)) * 1000) / 1000;
  m.vy = Math.max(mini ? -7.529 : S.DOWN, Math.min(mini ? 9.412 : S.UP, m.vy)); m.y += m.vy * S.DTS;
  if (g < 0) { st.y = -m.y; st.vy = -m.vy; } }

module.exports = { make, MENU, SPAN, shipStepM };
