// tools/lavafall.js -- glowing cracks in the rock and lava falls behind the gameplay (a library for scene scripts; no CLI)
//
// Evgeni 2026-11-30 on the Hellgate deco chunk round 6: "i still dont see any clear patterns, its too soft" (the panels were
// flat fills with thin seams) and "some lava things flowing from top to bottom here and there in the structures especially
// where its empty, behind the gameplay".
//   cracks(cells, o)  glowing cracks: from cells with open rock above them, a crooked walk down and sideways through the mass
//                     (blockart.js veins), a wide soft glow under a thin hot core, both turned along the step. On T1 above the
//                     panel seams (zo 12-13), so they read on top of the design. cells = [{x, y}] block centres (structures and
//                     the designed floor rows); o = {ch: {core, glow}, seed, share (of open-top cells, 0.28), z}
//   falls(o)          lava falls: a column of lava from the underside of a block (or from above the view) down to the next
//                     rock or the floor, wherever the view has a hole (tools/bgfill.js's camera and raster), never across the
//                     player's band (60 units round the route: lava there would read as a hazard). On B2 behind every play
//                     object. Flowing: the column is cut in 15-unit segments in FLOW groups by height, and each beat-cycle the
//                     groups light one after another downwards (alpha triggers), so bright bands run down it; a splash glow
//                     where it lands. o = {route, objects, cells, ch: {lava, hot, splash}, group, times: [s], xOfT, seed}
//   -> {objects, notes}
"use strict";
const K = require("./scenekit.js");
const BF = require("./bgfill.js");
const FLOW = 4, SEG = 15;

// a joint between two pieces of a line: a round disc as wide as the line (1764 is 0.27 blocks: 8.1 units)
const DISC = 8.1, disc = (x, y, d, opt) => K.obj(1764, x, y, Object.assign({}, opt, { sx: d / DISC, sy: d / DISC }));
function cracks(cells, o = {}) {
  const R = K.rng(o.seed || 11), out = [], has = new Set(cells.map(b => Math.floor(b.x / 30) + "," + Math.floor(b.y / 30)));
  const H = (c, r) => has.has(c + "," + r), z = o.z || "T1", g0 = o.group;
  let n = 0; const taken = new Set();   // cells a crack already runs through: two cracks never cross (glowjoints FOLD)
  for (const k of has) { const [c0, r0] = k.split(",").map(Number);
    if (H(c0, r0 + 1) || !H(c0, r0 - 1) || taken.has(k) || taken.has((c0 - 1) + "," + r0) || taken.has((c0 + 1) + "," + r0) || R() > (o.share ?? 0.28)) continue;
    let c = c0, r = r0, px = c * 30 + 15 + (R() - 0.5) * 14, py = r * 30 + 22, last = null, dir = null, w0 = 2.6; n++;
    const seen = new Set([c + "," + r]); taken.add(c + "," + r);
    // Evgeni 2026-11-30 on v5.3 in GD: "the connetions are unsmooth": a walk never turns back on itself (a sideways step
    // undone by the next one drew a bar over a bar) nor into a cell it crossed, and every joint gets a round disc as wide as
    // the line, so the bars read as one bent line
    const piece = (x, y, d, ch, zo, k) => disc(x, y, d, { ch, z, zo, groups: g0 ? [g0 + (k % FLOW)] : [] });
    piece(px, py, w0 + 5, o.ch.glow, 12, 0); piece(px, py, w0, o.ch.core, 13, 0);
    for (let step = 0; step < 5; step++) {
      const moves = [[0, -1], [0, -1], [-1, -1], [1, -1], [1, 0], [-1, 0]].filter(([dc, dr]) => H(c + dc, r + dr) && !seen.has((c + dc) + "," + (r + dr)) && !taken.has((c + dc) + "," + (r + dr))
        && !(last && dc !== 0 && dc === -last[0]) && !(last && last[1] === 0 && dr === 0));   // never back the way it came sideways, no two sideways steps in a row
      if (!moves.length) break;
      const [dc, dr] = moves[Math.floor(R() * moves.length)]; c += dc; r += dr; last = [dc, dr]; seen.add(c + "," + r); taken.add(c + "," + r);
      let nx = c * 30 + 15 + (R() - 0.5) * 16, ny = r * 30 + 15 + (R() - 0.5) * 12;
      // the jitter alone could still fold a line back on itself (glowjoints FOLD, 8 of 1220 joints on v5.4): a sharp turn
      // (over 110 degrees) drops the jitter, and a turn still sharp ends the crack there
      const turn = (ax, ay) => { if (!dir) return 0; const d = Math.hypot(ax, ay) || 1; return Math.acos(Math.max(-1, Math.min(1, (ax * dir[0] + ay * dir[1]) / d))) * 180 / Math.PI; };
      if (turn(nx - px, ny - py) > 110) { nx = c * 30 + 15; ny = r * 30 + 15; if (turn(nx - px, ny - py) > 110) break; }
      const len = Math.hypot(nx - px, ny - py), ang = -Math.atan2(ny - py, nx - px) * 180 / Math.PI;
      dir = [(nx - px) / (len || 1), (ny - py) / (len || 1)];
      const w = Math.max(0.6, 2.6 - step * 0.3);   // tapering as it goes down
      const gs = g0 ? [g0 + (step % FLOW)] : [];
      out.push(K.obj(211, (px + nx) / 2, (py + ny) / 2, { ch: o.ch.glow, z, zo: 12, sx: len / 30, sy: (w + 5) / 30, rot: ang, groups: gs }));
      out.push(K.obj(211, (px + nx) / 2, (py + ny) / 2, { ch: o.ch.core, z, zo: 13, sx: len / 30, sy: w / 30, rot: ang, groups: gs }));
      out.push(piece(nx, ny, w + 5, o.ch.glow, 12, step), piece(nx, ny, w, o.ch.core, 13, step));
      px = nx; py = ny;
      if (step > 1 && R() < 0.25) break;
    }
  }
  // movement in the rock (Evgeni 2026-11-30: "i still barely see any morement or flashes or pattern doing anything on the
  // structures"): the cracks rest dim and a hot band runs down every crack every `step` seconds, from its mouth to its tip
  if (g0 && o.times && o.xOfT && out.length) { const step = o.step || 0.6, rest = o.rest ?? 0.35, xEnd = o.endX ?? 1e9;
    for (let k = 0; k < FLOW; k++) out.push(K.alpha(-30, g0 + k, rest, 0));
    for (let t = 0; t < o.times[1]; t += step) for (let k = 0; k < FLOW; k++) { const tk = t + k * step / FLOW;
      if (o.xOfT(tk + step / FLOW) > xEnd) continue;
      out.push(K.alpha(o.xOfT(tk), g0 + k, 1, step / FLOW * 0.5), K.alpha(o.xOfT(tk + step / FLOW), g0 + k, rest, step / FLOW * 1.6)); } }
  return { objects: out, notes: [`cracks: ${n} glowing cracks, ${out.length} pieces${g0 && o.times ? ", a hot band running down them every " + (o.step || 0.6).toFixed(2) + " s" : ""}`] };
}

function falls(o) {
  const route = o.route || [], R = K.rng(o.seed || 23), out = [], CELL = 30, notes = [];
  const solid = new Set((o.cells || []).map(b => Math.floor(b.x / 30) + "," + Math.floor(b.y / 30)));
  const S = (c, r) => solid.has(c + "," + r);
  const V = BF.views(route), yAt = x => { let k = route.findIndex(p => p.x >= x); if (k < 0) k = route.length - 1; return route[k].y; };
  // the route's band at a column: the player's lowest and highest y within a block either side
  const band = c => { let lo = 1e9, hi = -1e9; for (const p of route) if (Math.abs(p.x - (c * 30 + 15)) < 45) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); } return lo > hi ? null : [lo - 60, hi + 60]; };
  const xEnd = o.endX || route[route.length - 1].x, list = [];
  let lastX = -1e9;
  for (const v of V) { if (v.x - lastX < 30 * (o.every || 9) || v.x > xEnd) continue;
    // candidate columns in the right part of this view (where the player is heading), a fall per view at most
    const cs = []; for (let c = Math.floor((v.x + 60) / 30); c <= Math.floor((v.x + 330) / 30); c++) cs.push(c);
    let best = null;
    for (const c of cs) { const b = band(c); if (!b) continue;
      // from the underside of the nearest rock above the player's band (or the view's top), down to rock or the floor
      const tryFall = (yTop, fromRock) => { let r = Math.floor((yTop - 1) / 30), r1 = r; while (r1 > -1 && !S(c, r1)) r1--;
        const yBot = (r1 + 1) * 30, len = yTop - yBot;
        if (len < 90 || !(yBot >= b[1] || yTop <= b[0])) return null;   // never across the player's band
        return { c, yTop, yBot, len, fromRock }; };
      let f = null;
      // above the band: the first rock over it
      for (let r = Math.ceil(b[1] / 30); r < Math.floor(v.y1 / 30) + 1; r++) if (S(c, r)) { f = tryFall(r * 30, true); break; }
      if (!f && v.y1 > b[1] + 120) f = tryFall(v.y1 + 30, false);
      if (f && (!best || (f.fromRock && !best.fromRock) || f.len > best.len)) best = f; }
    if (!best) continue;
    list.push(best); lastX = best.c * 30 + 15;
  }
  // streams IN the rock: from an open top down the face of a column of 3+ rock cells (inside the rock the player never is),
  // one every `streamEvery` blocks, drawn over the panel design like the cracks
  const streams = []; let lastS = -1e9;
  const tops = [...solid].map(k => k.split(",").map(Number)).filter(([c, r]) => !S(c, r + 1) && S(c, r - 1) && S(c, r - 2)).sort((a, b) => a[0] - b[0]);
  for (const [c, r] of tops) { const x = c * 30 + 15; if (x - lastS < 30 * (o.streamEvery || 7) || x > xEnd + 240 || R() < 0.3) continue;
    let r1 = r; while (S(c, r1 - 1) && r - r1 < 12) r1--;
    streams.push({ c, yTop: r * 30 + 28, yBot: r1 * 30 + 4, len: (r - r1) * 30 + 24, rock: true }); lastS = x; }
  // draw: a soft wide glow, the lava column in FLOW groups by height, a hot thin core, the splash
  const g0 = o.group;
  for (const f of list.concat(streams)) { const x = f.c * 30 + 15 + (R() - 0.5) * 10, w = (f.rock ? 5 : 7) + R() * 5, z = f.rock ? "T1" : "B2", zb = f.rock ? 14 : 20;
    out.push(K.obj(211, x, (f.yTop + f.yBot) / 2, { ch: o.ch.hot, z, zo: zb, sx: (w + 10) / 30, sy: f.len / 30 }));
    for (let y = f.yTop, k = 0; y > f.yBot; y -= SEG, k++) { const h = Math.min(SEG, y - f.yBot);
      out.push(K.obj(211, x, y - h / 2, { ch: o.ch.lava, z, zo: zb + 1, sx: w / 30, sy: (h + 0.4) / 30, groups: [g0 + (k % FLOW)] })); }
    out.push(K.obj(211, x, (f.yTop + f.yBot) / 2, { ch: o.ch.core, z, zo: zb + 2, sx: 2 / 30, sy: f.len / 30 }));
    if (f.rock) continue;
    out.push(K.obj(1764, x, f.yBot + 2, { ch: o.ch.splash, z: "B2", zo: 23, sx: (w * 3) / DISC, sy: (w * 1.2) / DISC }));
    if (f.fromRock) out.push(K.obj(1764, x, f.yTop - 2, { ch: o.ch.splash, z: "B2", zo: 23, sx: (w * 2) / DISC, sy: (w * 0.8) / DISC })); }
  // the flow: FLOW groups at a dim rest, a bright band running down every `step` seconds (group k lights at k * step / FLOW)
  if ((list.length || streams.length) && o.times && o.xOfT) { const step = o.step || 0.6;
    const rest = o.rest ?? 0.35;   // GDLM 97 motion lab: at 0.55 the bands did not read in GD ("the lava columns stay still")
    for (let k = 0; k < FLOW; k++) out.push(K.alpha(-30, g0 + k, rest, 0));
    for (let t = 0; t < o.times[1]; t += step) for (let k = 0; k < FLOW; k++) {
      const tk = t + k * step / FLOW;   // k = 0 is the top segment: it lights first, so the bright band runs down
      if (o.xOfT(tk + step / FLOW) > xEnd + 240) continue;   // triggers count as objects too: past the rock they would push the level's end out
      out.push(K.alpha(o.xOfT(tk), g0 + k, 1, step / FLOW * 0.6), K.alpha(o.xOfT(tk + step / FLOW), g0 + k, rest, step / FLOW * 1.4)); } }
  notes.push(`lava: ${list.length} falls in empty sky (${list.filter(f => f.fromRock).length} from rock), ${streams.length} streams down the rock, flowing in ${FLOW} groups`);
  return { objects: out, notes, falls: list, streams };
}

// soft lava fountains BEHIND the gameplay (Evgeni 2026-11-30 on round 7: "in the middle of gameplay we need some more deco too
// ... i meant the lava to go behind the game play as a soft fountain"): every ~`every` blocks along the run a jet rises from the
// floor under the route (or from below the view over a pit) through the open middle, its crown falling off in drops either side.
// It sits on B3 behind every play object, the towers and the structures, and is soft: a dark-red sheath (opacity ~0.5) so it
// reads on the bright sky, a hot core in blend, both faded at the top. It may cross the player's band (it is far behind and
// faint, never a hazard look: no outline, no spikes, no white). Flowing: the jet in FLOW groups by height, a bright band running
// UP every `step` s; the drops in 2 groups taking turns. o = {route, cells, ch: {dark, hot}, group (FLOW + 2 groups), times,
// xOfT, step, every (blocks, 7), endX, seed}
function fountains(o) {
  const route = o.route || [], R = K.rng(o.seed || 31), out = [], g0 = o.group, xEnd = o.endX || route[route.length - 1].x;
  const solid = new Set((o.cells || []).map(b => Math.floor(b.x / 30) + "," + Math.floor(b.y / 30)));
  const V = BF.views(route), list = [];
  // at each stop, the column with the most air of a few around it (corridors leave little: there the fountain is short)
  const at = (c, v) => { let r = Math.floor((v.y0 + (v.y1 - v.y0) * 0.45) / 30); while (r > -6 && !solid.has(c + "," + r)) r--;
    const yb = r > -6 ? (r + 1) * 30 : v.y0 - 30;
    let rc = Math.max(r + 1, Math.floor(yb / 30)); while (rc < Math.floor(v.y1 / 30) + 2 && !solid.has(c + "," + rc)) rc++;
    return { x: c * 30 + 15, yb, room: Math.min(rc * 30, v.y1) - yb - 70 }; };
  for (let x = route[0].x + 30 * 4; x < xEnd - 60; x += 30 * ((o.every || 7) + R() * 3)) {
    const v = V.find(p => p.x >= x - 120) || V[V.length - 1];
    let best = null; for (let d = -3; d <= 3; d++) { const f = at(Math.floor(x / 30) + d, v); if (!best || f.room > best.room) best = f; }
    const h = best.room * (0.55 + R() * 0.3);
    if (h < 75) continue;
    list.push({ x: best.x, yb: best.yb, yt: best.yb + h });
  }
  for (const f of list) { const H = f.yt - f.yb, N = Math.max(4, Math.round(H / SEG / 2)), seg = H / N;
    // the sheath and the core, tapering from the base up; each piece in a flow group by height
    for (let k = 0; k < N; k++) { const y = f.yb + seg * (k + 0.5), u = k / N, w = 26 - 14 * u, a = k % FLOW;
      out.push(K.obj(211, f.x, y, { ch: o.ch.dark, z: "B3", zo: -4, sx: w / 30, sy: seg / 30, groups: [g0 + a] }));
      out.push(K.obj(211, f.x, y, { ch: o.ch.hot, z: "B3", zo: -3, sx: (w * 0.6) / 30, sy: seg / 30, groups: [g0 + a] }));
      // a white-hot thread up the middle (Evgeni 2026-11-30 on v5.3 in GD: "our fountian is pretty dim")
      out.push(K.obj(211, f.x, y, { ch: o.ch.white || o.ch.hot, z: "B3", zo: -2, sx: Math.max(2, w * 0.18) / 30, sy: seg / 30, groups: [g0 + a] })); }
    // the crown: the jet opens at the top and falls back on two curtains of drops, each on a parabola out to ~2.5 blocks and down
    // towards the floor (the part of a fountain that says "fountain")
    for (const s of [-1, 1]) for (const lane of [0.7, 1]) for (let j = 1; j <= 12; j++) { const dx = s * j * 6 * lane, dy = 10 - (j * j) * 2.4 * lane, sz = Math.max(4, 12 - j);
      if (f.yt + dy < f.yb + 20) break;
      out.push(K.obj(211, f.x + dx, f.yt + dy, { ch: o.ch.dark, z: "B3", zo: -4, sx: (sz + 5) / 30, sy: (sz + 5) / 30, rot: 45, groups: [g0 + FLOW + (j % 2)] }));
      out.push(K.obj(211, f.x + dx, f.yt + dy, { ch: o.ch.hot, z: "B3", zo: -3, sx: sz / 30, sy: sz / 30, rot: 45, groups: [g0 + FLOW + (j % 2)] })); }
    // the crown's and the base's glow (1764 is 8.1 units: these were a third of the size meant, and read as a dim dot in GD)
    out.push(K.obj(1764, f.x, f.yt + 6, { ch: o.ch.hot, z: "B3", zo: -2, sx: 46 / DISC, sy: 30 / DISC }));
    out.push(K.obj(1764, f.x, f.yb + 4, { ch: o.ch.hot, z: "B3", zo: -2, sx: 70 / DISC, sy: 22 / DISC })); }
  if (list.length && o.times && o.xOfT) { const step = o.step || 0.6;
    const rest = o.rest ?? 0.6; for (let k = 0; k < FLOW + 2; k++) out.push(K.alpha(-30, g0 + k, rest, 0));
    for (let t = 0; t < o.times[1]; t += step) {
      for (let k = 0; k < FLOW; k++) { const tk = t + k * step / FLOW;   // k = 0 is the base: the bright band runs up
        if (o.xOfT(tk + step / FLOW) > xEnd + 240) continue;
        out.push(K.alpha(o.xOfT(tk), g0 + k, 1, step / FLOW * 0.6), K.alpha(o.xOfT(tk + step / FLOW), g0 + k, rest, step / FLOW * 1.4)); }
      const j = Math.round(t / step) % 2; if (o.xOfT(t + step) > xEnd + 240) continue;
      out.push(K.alpha(o.xOfT(t), g0 + FLOW + j, 1, step * 0.3), K.alpha(o.xOfT(t + step * 0.5), g0 + FLOW + j, 0.25, step * 0.5)); } }
  return { objects: out, notes: [`fountains: ${list.length} soft lava fountains behind the gameplay, ${out.length} pieces`], fountains: list };
}

module.exports = { cracks, falls, fountains };
