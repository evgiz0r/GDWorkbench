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

function cracks(cells, o = {}) {
  const R = K.rng(o.seed || 11), out = [], has = new Set(cells.map(b => Math.floor(b.x / 30) + "," + Math.floor(b.y / 30)));
  const H = (c, r) => has.has(c + "," + r), z = o.z || "T1";
  let n = 0;
  for (const k of has) { const [c0, r0] = k.split(",").map(Number);
    if (H(c0, r0 + 1) || !H(c0, r0 - 1) || R() > (o.share ?? 0.28)) continue;
    let c = c0, r = r0, px = c * 30 + 15 + (R() - 0.5) * 14, py = r * 30 + 22; n++;
    for (let step = 0; step < 5; step++) {
      const moves = [[0, -1], [0, -1], [-1, -1], [1, -1], [1, 0], [-1, 0]].filter(([dc, dr]) => H(c + dc, r + dr));
      if (!moves.length) break;
      const [dc, dr] = moves[Math.floor(R() * moves.length)]; c += dc; r += dr;
      const nx = c * 30 + 15 + (R() - 0.5) * 16, ny = r * 30 + 15 + (R() - 0.5) * 12, len = Math.hypot(nx - px, ny - py), ang = -Math.atan2(ny - py, nx - px) * 180 / Math.PI;
      const w = Math.max(0.6, 2.6 - step * 0.3);   // tapering as it goes down
      out.push(K.obj(211, (px + nx) / 2, (py + ny) / 2, { ch: o.ch.glow, z, zo: 12, sx: (len + 5) / 30, sy: (w + 5) / 30, rot: ang, groups: o.group ? [o.group] : [] }));
      out.push(K.obj(211, (px + nx) / 2, (py + ny) / 2, { ch: o.ch.core, z, zo: 13, sx: (len + 1.5) / 30, sy: w / 30, rot: ang, groups: o.group ? [o.group] : [] }));
      px = nx; py = ny;
      if (step > 1 && R() < 0.25) break;
    }
  }
  return { objects: out, notes: [`cracks: ${n} glowing cracks, ${out.length} pieces`] };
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
    out.push(K.obj(1764, x, f.yBot + 2, { ch: o.ch.splash, z: "B2", zo: 23, sx: (w * 3) / 30, sy: (w * 1.2) / 30 }));
    if (f.fromRock) out.push(K.obj(1764, x, f.yTop - 2, { ch: o.ch.splash, z: "B2", zo: 23, sx: (w * 2) / 30, sy: (w * 0.8) / 30 })); }
  // the flow: FLOW groups at a dim rest, a bright band running down every `step` seconds (group k lights at k * step / FLOW)
  if ((list.length || streams.length) && o.times && o.xOfT) { const step = o.step || 0.6;
    for (let k = 0; k < FLOW; k++) out.push(K.alpha(-30, g0 + k, 0.55, 0));
    for (let t = 0; t < o.times[1]; t += step) for (let k = 0; k < FLOW; k++) {
      const tk = t + k * step / FLOW;   // k = 0 is the top segment: it lights first, so the bright band runs down
      if (o.xOfT(tk + step / FLOW) > xEnd + 240) continue;   // triggers count as objects too: past the rock they would push the level's end out
      out.push(K.alpha(o.xOfT(tk), g0 + k, 1, step / FLOW * 0.6), K.alpha(o.xOfT(tk + step / FLOW), g0 + k, 0.55, step / FLOW * 1.4)); } }
  notes.push(`lava: ${list.length} falls in empty sky (${list.filter(f => f.fromRock).length} from rock), ${streams.length} streams down the rock, flowing in ${FLOW} groups`);
  return { objects: out, notes, falls: list, streams };
}

module.exports = { cracks, falls };
