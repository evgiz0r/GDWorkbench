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
  // the lines shake on the beat (Evgeni 2026-12-02, deco workbook: "the patterns shaking (like some lines might shake at times),
  // the lines might move to the beat, doesnt have to all together ... just needs to be somewhat consistent"): o.shake =
  // {at: [times], amp: units, mode: "turns" (one flow group of the cracks jolts per beat, the next on the next: never all
  // together) | "all"}. A jolt moves the group by (amp, -amp/2) in 0.05 s and back over 0.2 s, so nothing drifts.
  let nShake = 0;
  if (g0 && o.shake && o.xOfT && out.length) { const S = o.shake, amp = S.amp || 2.5;
    (S.at || []).forEach((t, i) => { const ks = S.mode === "all" ? [...Array(FLOW).keys()] : [i % FLOW], sx = i % 2 ? -1 : 1;
      for (const k of ks) { out.push(K.move(o.xOfT(t), g0 + k, sx * amp, -amp / 2, 0.05, 0), K.move(o.xOfT(t + 0.06), g0 + k, -sx * amp, amp / 2, 0.2, 2)); nShake++; } }); }
  return { objects: out, notes: [`cracks: ${n} glowing cracks${nShake ? ", " + nShake + " beat jolts" : ""}, ${out.length} pieces${g0 && o.times ? ", a hot band running down them every " + (o.step || 0.6).toFixed(2) + " s" : ""}`] };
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
    let h = best.room * (0.55 + R() * 0.3);
    // CLEAR OF THE PLAY (Evgeni 2026-11-30 in GD: "a big mess in that area"): no block, slope or hazard within 1.5 blocks of
    // the column, nor within the crown's spread (2.5 blocks) of its top: the jet stops a block under the lowest one in the way
    // CLEAR OF THE PLAY (Evgeni 2026-11-30 in GD: "like a big mess in that area", a fountain's crown over a floating block):
    // the jet stops 1.5 blocks under any block, slope or hazard over its column, and the crown spreads only as far as the
    // nearest one beside its top leaves room (none: no crown, just the glow)
    let clear = 1e9;
    if (o.play) { for (let k = 0; k < 2; k++) { const top = best.yb + h; clear = 1e9;
        for (const q of o.play) { if (q.y <= best.yb + 40) continue; const dx = Math.abs(q.x - best.x);
          if (dx < 55 && q.y < top + 40) h = Math.min(h, q.y - best.yb - 45);   // a block beside the jet (within ~2 blocks) as well as over it
          else if (q.y > top - 90 && q.y < top + 40) clear = Math.min(clear, dx); } }
      if (o.play.some(q => Math.abs(q.x - best.x) < 20 && Math.abs(q.y - best.yb) < 25 && q.y > best.yb)) continue; }
    if (h < 75) continue;
    list.push({ x: best.x, yb: best.yb, yt: best.yb + h, clear });
  }
  // ONE KIND OF FOUNTAIN NEVER TWICE IN A ROW (Evgeni 2026-11-30 on v5.4 in GD: "Those lava foutians look the same
  // everywhere"; tools/decorepeat.js): each fountain gets its own kind -- a jet, twin jets, a squat geyser with a boiling dome,
  // a leaning jet, a spurting broken column --, its own width, crown spread and beat phase (the bright band is at another
  // height in each at one moment)
  const KINDS = o.kinds || ["jet", "twin", "geyser", "lean", "fan"];   // "spurt" (a broken column) read as a stack of blocks in GD: out
  let prev = null;
  for (const f of list) {
    // the leaning kinds (twin, lean, fan) need room either side: 100+ units to the nearest block by the top
    const kind = (() => { const c = KINDS.filter(k => k !== prev && (f.clear >= 100 || !/twin|lean|fan/.test(k))); return c[Math.floor(R() * c.length)]; })(); prev = kind; f.kind = kind;
    const ph = Math.floor(R() * FLOW), ws = 0.75 + R() * 0.55, spread = 0.7 + R() * 0.6, cg = Math.floor(R() * 2);
    if (kind === "geyser") f.yt = f.yb + (f.yt - f.yb) * 0.55;
    const H = f.yt - f.yb, N = Math.max(4, Math.round(H / SEG / 2)), seg = H / N, grp = k => [g0 + ((k + ph) % FLOW)];
    // NO GAPS IN A COLUMN (Evgeni 2026-11-30, ThroughHell in GD: "the lava pole has hole", "missing structure in the pole"):
    // the spurt's broken column read as a pole with pieces missing, not as spurts; every stem is whole now, the spurt is the
    // drops flung over it
    const stem = (x0, lean, wmul) => { const gaps = false; for (let k = 0; k < N; k++) {
      const u = k / N, y = f.yb + seg * (k + 0.5), x = x0 + lean * seg * (k + 0.5), w = (26 - 14 * u) * ws * wmul, rot = Math.atan(lean) * 180 / Math.PI;   // GD turns clockwise: a bar leaning right turns +
      const sy = (gaps ? seg * 0.7 : seg) / 30, opt = (ch, zo, ww) => ({ ch, z: "B3", zo, sx: ww / 30, sy, ...(lean ? { rot } : {}), groups: grp(k) });
      out.push(K.obj(211, x, y, opt(o.ch.dark, -4, w)), K.obj(211, x, y, opt(o.ch.hot, -3, w * 0.6)),
        K.obj(211, x, y, opt(o.ch.white || o.ch.hot, -2, Math.max(2, w * 0.18)))); } return x0 + lean * H; };
    // the crown: curtains of drops on parabolas (sides = which way they fall)
    const fit = Math.max(0, (f.clear - 25) / 72);   // the crown's widest drop is 72 x reach units out
    const crown = (xt, sides, reach) => { reach = Math.min(reach, fit); if (reach < 0.35) return; for (const sd of sides) for (const lane of [0.7, 1]) for (let j = 1; j <= 12; j++) {
      const dx = sd * j * 6 * lane * reach, dy = 10 - (j * j) * 2.4 * lane / reach, sz = Math.max(4, 12 - j) * ws;
      if (f.yt + dy < f.yb + 20) break;
      out.push(K.obj(211, xt + dx, f.yt + dy, { ch: o.ch.dark, z: "B3", zo: -4, sx: (sz + 5) / 30, sy: (sz + 5) / 30, rot: 45, groups: [g0 + FLOW + ((j + cg) % 2)] }));
      out.push(K.obj(211, xt + dx, f.yt + dy, { ch: o.ch.hot, z: "B3", zo: -3, sx: sz / 30, sy: sz / 30, rot: 45, groups: [g0 + FLOW + ((j + cg) % 2)] })); } };
    let xt = f.x;
    if (kind === "jet") { stem(f.x, 0, 1); crown(f.x, [-1, 1], spread); }
    else if (kind === "twin") { const l = 0.08 + R() * 0.06, a = stem(f.x - 5, -l, 0.6), b = stem(f.x + 5, l, 0.6); crown(a, [-1], spread * 0.8); crown(b, [1], spread * 0.8); xt = f.x; }
    else if (kind === "geyser") { stem(f.x, 0, 1.6);
      // a boiling dome: discs heaped over the mouth, the biggest in the middle
      for (let j = 0; j < 9; j++) { const ang = Math.PI * (j + 0.5) / 9, rr = Math.max(8, Math.min(22 * ws * spread, f.clear - 30)), d = (14 + R() * 10) * ws;
        out.push(K.obj(1764, f.x + Math.cos(ang) * rr, f.yt + Math.sin(ang) * rr * 0.7, { ch: o.ch.hot, z: "B3", zo: -3, sx: d / DISC, sy: d / DISC, groups: [g0 + FLOW + ((j + cg) % 2)] })); }
      crown(f.x, [-1, 1], spread * 0.6); }
    else if (kind === "lean") { const sd = R() < 0.5 ? -1 : 1, l = sd * (0.12 + R() * 0.1); xt = stem(f.x, l, 0.9); crown(xt, [sd], spread * 1.4); crown(xt, [-sd], spread * 0.5); }
    else { // a fan: three thin jets from one mouth, the outer ones leaning out, each with a small crown on its outer side
      const l = 0.1 + R() * 0.06, a = stem(f.x - 4, -l, 0.45), m = stem(f.x, 0, 0.5), b = stem(f.x + 4, l, 0.45);
      crown(a, [-1], spread * 0.6); crown(m, [-1, 1], spread * 0.4); crown(b, [1], spread * 0.6); }
    // the crown's and the base's glow (1764 is 8.1 units)
    // a solid yellow blob in GD at 46 x 30 on the hot channel (Evgeni 2026-11-30): smaller, on the softer white-hot channel
    out.push(K.obj(1764, xt, f.yt + 6, { ch: o.ch.white || o.ch.hot, z: "B3", zo: -2, sx: 28 * ws / DISC, sy: 16 * ws / DISC }));
    if (!(o.play || []).some(q => Math.abs(q.x - f.x) < 70 && q.y > f.yb && q.y < f.yb + 40))   // no pool glow over a spike beside the mouth
    out.push(K.obj(1764, f.x, f.yb + 4, { ch: o.ch.white || o.ch.hot, z: "B3", zo: -2, sx: 36 * ws / DISC, sy: 10 / DISC })); }
  if (list.length && o.times && o.xOfT) { const step = o.step || 0.6;
    const rest = o.rest ?? 0.6; for (let k = 0; k < FLOW + 2; k++) out.push(K.alpha(-30, g0 + k, rest, 0));
    for (let t = 0; t < o.times[1]; t += step) {
      for (let k = 0; k < FLOW; k++) { const tk = t + k * step / FLOW;   // k = 0 is the base: the bright band runs up
        if (o.xOfT(tk + step / FLOW) > xEnd + 240) continue;
        out.push(K.alpha(o.xOfT(tk), g0 + k, 1, step / FLOW * 0.6), K.alpha(o.xOfT(tk + step / FLOW), g0 + k, rest, step / FLOW * 1.4)); }
      const j = Math.round(t / step) % 2; if (o.xOfT(t + step) > xEnd + 240) continue;
      out.push(K.alpha(o.xOfT(t), g0 + FLOW + j, 1, step * 0.3), K.alpha(o.xOfT(t + step * 0.5), g0 + FLOW + j, 0.25, step * 0.5)); } }
  return { objects: out, notes: [`fountains: ${list.length} soft lava fountains behind the gameplay (${KINDS.map(k => k + " " + list.filter(f => f.kind === k).length).join(", ")}), ${out.length} pieces`], fountains: list };
}

module.exports = { cracks, falls, fountains };
