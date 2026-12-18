// Usage: node tools/sketchlevel.js <sketch.json | db doc .json> [--out level.gdlvl] [--beam 200] [--report out.json]
// A whole level DRAWN 1:1 on the sketch board -> a level that plays along his path (Evgeni 2026-12-14, the RGB dream
// sketch: "all are floating structures, 1 block gaps. only spikes"). Steps:
//   1. lib/sketchink.js readLayout: his white boxes -> blocks, his V / Λ -> spikes, his path, his stamps
//   2. the start at the height of the first box (spawn group kA36 + a 3802 marker: no ground, no ramp, no teleport)
//   3. lib/pathroute.js follow: 60 fps inputs that stay alive and closest to his drawn path
//   (o.extra: objects the final level adds that change the play, e.g. its zoom: GD sets the ball / spider band from the camera)
//   4. where no input gets on: the structures he drew there are moved a row (or two) at a time, the one that lets the
//      player go furthest with the smallest move kept, and said in the report (his sketch is a sketch: a box drawn 3.5 blocks
//      under the one before for an upside-down cube cannot be reached by a jump). Spikes move with their box.
// Writes the level, <level>.planned.json (the route) and the report (every move, what is left). Library: build(sketch, o).
"use strict";
const fs = require("fs"), path = require("path");
const B = 30;
function build(sk, o = {}) {
  const { GD } = o.GD ? { GD: o.GD } : require("./io.js");
  const SK = require("../lib/sketch.js"), I = require("../lib/sketchink.js"), PR = require("../lib/pathroute.js");
  const L = I.readLayout(sk, o.read || {}), log = o.log || (() => {});
  // o.thin (Evgeni 2026-12-14 on v29: "i asked only 1 gap blocks structures"): every structure he drew is ONE block thick; a
  // box his pen drew a little taller (or two strokes overlapping) reads as 2-3 rows, and the fit then moved whole boxes a row to
  // get past it. Each structure becomes the one row most of its cells are on, over its whole width; its spikes sit on it again.
  const yPath = L.path.length ? PR.lineOf(L.path) : null;
  if (o.thin) { const K = (c, r) => c + "," + r, has = new Set(L.cells.map(([c, r]) => K(c, r))), seen = new Set(), out = [], moved = [];
    for (const [c0, r0] of L.cells) { if (seen.has(K(c0, r0))) continue; const cs = [], q = [[c0, r0]]; seen.add(K(c0, r0));
      while (q.length) { const [c, r] = q.pop(); cs.push([c, r]); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(c + u, r + v); if (has.has(k) && !seen.has(k)) { seen.add(k); q.push([c + u, r + v]); } } }
      const rows = {}; for (const [, r] of cs) rows[r] = (rows[r] || 0) + 1; const rs = Object.keys(rows).map(Number);
      if (rs.length === 1) { out.push(...cs); continue; }
      // a staircase (each column one cell, the rows stepping) is his drawing, not a thick box: kept
      const cols = {}; for (const [c] of cs) cols[c] = (cols[c] || 0) + 1; if (Object.values(cols).every(n => n === 1)) { out.push(...cs); continue; }
      // the row on the side his path runs on: his path over it -> its top row (you land on his drawn top edge), under it (upside
      // down, a spider / ball on its underside) -> its bottom row
      const ca = Math.min(...cs.map(q => q[0])), cb = Math.max(...cs.map(q => q[0])), rlo = Math.min(...rs), rhi = Math.max(...rs);
      const py = yPath ? yPath((ca + cb + 1) / 2 * B) : null, r = py != null && py < rlo * B ? rlo : rhi;
      for (let c = ca; c <= cb; c++) out.push([c, r]); moved.push({ c0: ca, c1: cb, rows: rs.length, r });
      for (const sp of L.spikes) { const c = Math.floor(sp.x / B); if (c < ca || c > cb) continue; const sr = sp.rot ? Math.round((sp.y + 15) / B) : Math.round((sp.y - 15) / B) - 1;
        if (rs.includes(sr)) sp.y = sp.rot ? r * B - 15 : (r + 1) * B + 15; } }
    L.cells = out; for (const m of moved) log(`structure at blocks ${m.c0}-${m.c1}: read ${m.rows} rows thick, made one block (row ${m.r}, his path's side)`);
    L.thinned = moved; }
  // NO GROUND (his rule): the whole drawing floats at least o.minRow (2) rows over GD's ground, and a strip of spikes
  // (group o.pitGroup, 61) lies on the ground under it, so a missed jump dies in the pit instead of running on the ground
  const minRow = o.minRow == null ? 2 : o.minRow, lift = Math.max(0, minRow - Math.min(...L.cells.map(c => c[1]))) * B;
  if (lift) { L.cells = L.cells.map(([c, r]) => [c, r + lift / B]); L.spikes.forEach(q => { q.y += lift; }); L.stamps.forEach(q => { q.y += lift; });
    L.path = L.path.map(([x, y]) => [x, y + lift]); log(`lifted ${lift / B} rows (no ground)`); }
  // o.lead (units, whole blocks): his first box starts that much earlier, everything after it moves right (a level that needs
  // a calm run-in before its own play, e.g. the RGB dream's frame locks at x 330); reports still name HIS block numbers
  const LEAD = Math.round((o.lead || 0) / B) * B;
  if (LEAD) { const p0 = L.path.length ? L.path.slice().sort((a, b) => a[0] - b[0])[0] : [15, 0], c0 = Math.floor(Math.max(p0[0], 15) / B);
    const r0 = Math.max(...L.cells.filter(([c, r]) => c === c0 && (r + 1) * B <= p0[1] + 10).map(([, r]) => r));
    L.cells = L.cells.map(([c, r]) => [c + LEAD / B, r]); L.spikes.forEach(q => { q.x += LEAD; }); L.stamps.forEach(q => { q.x += LEAD; });
    const yRun = isFinite(r0) ? (r0 + 1) * B + 15 : p0[1];   // the run-in path: flat on the box (no reason to jump there)
    L.path = [[0, yRun], [LEAD - B, yRun]].concat(L.path.map(([x, y]) => [x + LEAD, y]));
    if (isFinite(r0)) for (let c = 0; c < LEAD / B; c++) L.cells.push([c, r0]);
    log(`a run-in of ${LEAD / B} blocks on his first box`); }
  const SPAWN = o.spawnGroup || 9990;   // a group of its own: GD spawns the player on an object of kA36's group (RGB v38: group 60 was
  // also the outer avatar's, so GD spawned the cube on a spinning avatar piece; tools/startcheck.js SPAWNGROUP)
  // components of the blocks (4-connected), and each spike on the block it stands on / hangs from
  const key = (c, r) => c + "," + r, at = new Map(L.cells.map(([c, r], i) => [key(c, r), i])), comp = new Array(L.cells.length).fill(-1);
  let nc = 0;
  for (let i = 0; i < L.cells.length; i++) if (comp[i] < 0) { const q = [i]; comp[i] = nc;
    while (q.length) { const k = q.pop(), [c, r] = L.cells[k]; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = at.get(key(c + u, r + v)); if (j != null && comp[j] < 0) { comp[j] = nc; q.push(j); } } }
    nc++; }
  const spikeComp = L.spikes.map(s => { const c = Math.floor(s.x / B), r = s.rot ? Math.round((s.y + 15) / B) : Math.round((s.y - 15) / B) - 1; const j = at.get(key(c, r)); return j == null ? -1 : comp[j]; });
  const shift = new Array(nc).fill(0), gone = new Set();   // o.prune: structures the route never touches
  const smove = {};
  let seals = [];   // o.seal: the hidden spike rows over and under the play (below)   // orbs / pads moved by the fit: index -> [dx, dy]
  const stampObjs = SK.convert({ ...L.sketch, items: L.stamps }).play;
  const first = L.path.length ? L.path[0] : [15, 0];
  const startTop = (() => { const c = Math.floor(Math.max(first[0], 15) / B); const rs = L.cells.filter(([cc]) => cc === c).map(([, r]) => r + 1).filter(r => r * B <= first[1] + 10); return rs.length ? Math.max(...rs) * B : 0; })();
  const objects = () => {
    const out = [];
    L.cells.forEach(([c, r], i) => { if (!gone.has(comp[i])) out.push({ id: 1, x: c * B + 15, y: (r + shift[comp[i]]) * B + 15, props: {} }); });
    L.spikes.forEach((s, i) => gone.has(spikeComp[i]) ? 0 : out.push({ id: 8, x: s.x, y: s.y + (spikeComp[i] >= 0 ? shift[spikeComp[i]] * B : 0), rot: s.rot, props: {} }));
    stampObjs.forEach((st, i) => out.push(Object.assign({}, st, { x: st.x + (smove[i] ? smove[i][0] : 0), y: st.y + (smove[i] ? smove[i][1] : 0) })));
    // the runway: his last box runs on RW blocks, so the run reaches the level's end on a floor, not into the pit (his drawings
    // stop at his last box; GD ends the level 90 units past the last object)
    const lastC = Math.max(...L.cells.map(c => c[0])), RW = o.runway == null ? 12 : o.runway;
    if (RW > 0) { const idx = L.cells.map((c, i) => i).filter(i => L.cells[i][0] === lastC), top = Math.max(...idx.map(i => L.cells[i][1] + shift[comp[i]]));
      for (let c = lastC + 1; c <= lastC + RW; c++) out.push({ id: 1, x: c * B + 15, y: top * B + 15, props: {}, runway: true }); }
    for (const q of seals) out.push(q);
    if (o.pit !== false && !seals.length) { const xEnd = lastC * B + 30; for (let x = -45; x < xEnd; x += B) out.push({ id: 8, x, y: 15, props: { 57: String(o.pitGroup || 61) } }); }
    out.push({ id: 3801, x: 15, y: startTop + 15, props: { 57: String(SPAWN), 135: "1" } });   // as make.js spec.spawn (GD-checked: warp lab)
    return out.map(q => ({ id: q.id, x: q.x, y: q.y, rot: q.rot || 0, flipX: !!q.flipX, flipY: !!q.flipY, props: q.props || {}, ...(q.runway ? { runway: true } : {}), ...(q.seal ? { seal: q.seal } : {}) }));
  };
  const header = SK.convert({ ...L.sketch, items: [] }).header.replace(/kA36,\d+/, "kA36," + SPAWN);
  const world = () => GD.makeWorld(objects().concat(o.extra || []), header);   // o.extra: the level's own camera (a zoom sets the ball / spider band)
  const pathOf = L.path;
  // his layout's side (v38): the route may not ride the other side of a structure from his drawn path (pathroute wrongSide)
  const wallsNow = () => PR.wallsOf(objects().filter(q => q.id === 1).map(q => Math.floor(q.x / B) + "," + Math.floor(q.y / B)));
  const go = (until) => PR.follow(GD, world(), pathOf, { beam: o.beam || 200, until, pressCost: o.pressCost, minGap: o.minGap, walls: o.side === false ? null : wallsNow() });
  const changes = [], compX = []; for (let i = 0; i < L.cells.length; i++) { const k = comp[i], x = L.cells[i][0] * B; if (!compX[k]) compX[k] = [x, x + B]; else { compX[k][0] = Math.min(compX[k][0], x); compX[k][1] = Math.max(compX[k][1], x + B); } }
  let r = go(Infinity), rounds = 0; const tried = new Set();
  // where no input gets past dx: the box near it moved a row or two, else an orb a block (the smallest move that goes furthest)
  const tryFix = (dx) => {
    log(`round ${++rounds}: no input gets past x ${Math.round(dx)} (block ${(dx / B).toFixed(1)})`);
    // the boxes round where it stops: the ones starting near it first
    const cand = compX.map((s, k) => ({ k, s })).filter(q => q.s[0] <= dx + 120 && q.s[1] >= dx - 240).sort((a, b) => Math.abs(a.s[0] - dx) - Math.abs(b.s[0] - dx)).slice(0, 4);
    let best = null;
    for (const q of cand) for (const d of [1, -1, 2, -2]) {
      const tag = q.k + ":" + (shift[q.k] + d); if (tried.has(tag)) continue; tried.add(tag);
      shift[q.k] += d; const t = go(dx + 900); shift[q.k] -= d;
      const far = t.ok ? dx + 900 : t.dieX;
      if (far > dx + 20 && (!best || far > best.far + 30 || (Math.abs(far - best.far) <= 30 && Math.abs(d) < Math.abs(best.d)))) best = { k: q.k, d, far };
    }
    // then an orb or pad near it a block closer (his orbs are drawn where the jump goes, not always where a jump reaches)
    if (!best) { const isOrb = id => [36, 84, 141, 1333, 1022, 1330, 1594, 35, 67, 140, 1332].includes(id);
      const oc = stampObjs.map((st, i) => ({ st, i })).filter(q => isOrb(q.st.id) && q.st.x > dx - 200 && q.st.x < dx + 200).sort((a, b) => Math.abs(a.st.x - dx) - Math.abs(b.st.x - dx)).slice(0, 3);
      for (const q of oc) for (const [mx, my] of [[0, -30], [-30, 0], [-30, -30], [0, 30], [-60, -30], [0, -60]]) {
        const tag = "s" + q.i + ":" + mx + ":" + my; if (tried.has(tag)) continue; tried.add(tag);
        const was = smove[q.i]; smove[q.i] = [(was ? was[0] : 0) + mx, (was ? was[1] : 0) + my]; const t = go(dx + 900); if (was) smove[q.i] = was; else delete smove[q.i];
        const far = t.ok ? dx + 900 : t.dieX;
        if (far > dx + 20 && (!best || far > best.far + 30)) best = { s: q.i, mx, my, far };
      } }
    if (!best) { log("  nothing a row or two of any box (or a block of an orb) near it fixes: left for a look"); return false; }
    if (best.s != null) { const was = smove[best.s] || [0, 0]; smove[best.s] = [was[0] + best.mx, was[1] + best.my]; const st = stampObjs[best.s];
      changes.push({ x: st.x, stamp: L.stamps[best.s] && L.stamps[best.s].what, dx: best.mx, dy: best.my, text: `the ${L.stamps[best.s] ? L.stamps[best.s].what : "orb"} at block ${((st.x - LEAD) / B).toFixed(1)} moved ${[best.mx ? `${-best.mx / B} block left` : "", best.my ? `${Math.abs(best.my / B)} block ${best.my > 0 ? "up" : "down"}` : ""].filter(Boolean).join(", ")} (the jump before it did not reach it)` });
      log("  " + changes[changes.length - 1].text); return true; }
    shift[best.k] += best.d;
    changes.push({ x: compX[best.k][0], x1: compX[best.k][1], rows: best.d, text: `the box at blocks ${((compX[best.k][0] - LEAD) / B).toFixed(0)}-${((compX[best.k][1] - LEAD) / B).toFixed(0)} moved ${Math.abs(best.d)} row${Math.abs(best.d) > 1 ? "s" : ""} ${best.d > 0 ? "up" : "down"} (no jump reached it as drawn)` });
    log("  " + changes[changes.length - 1].text);
    return true;
  };
  while (!r.ok && o.fit !== false && rounds < (o.maxRounds || 40)) { if (!tryFix(r.dieX)) break; r = go(Infinity); }
  // o.seal (Evgeni 2026-12-14 on v29: "it should be completely blocked by spikes from top and bottom (if i fall up or down i
  // die) ... cant use the ground or floor, thats the point of this gameplay ... we can even make it hidden"): a row of spikes
  // under the play and one over it in every column, two rows clear of his structures and of the route round there (4 columns
  // each side), never past GD's band floor / roof of the mode played there (a ball or spider band, the cube's view: whoever
  // touches the band's edge dies on a spike instead of rolling along it). Group o.pitGroup (61), so a level can hide them.
  // Checked: the route still clears with them; a seal it touches moves a row away there, and that is reported.
  if (o.seal && r.ok) {
    const run = GD.run(world(), r.events).path, lastC = Math.max(...L.cells.map(c => c[0])) + (o.runway == null ? 12 : o.runway), c0 = -2, NC = lastC - c0 + 1;
    const sLo = new Array(NC).fill(Infinity), sHi = new Array(NC).fill(-Infinity), bLo = new Array(NC).fill(-Infinity), bHi = new Array(NC).fill(Infinity);
    const put = (c, lo, hi) => { const i = c - c0; if (i < 0 || i >= NC) return; sLo[i] = Math.min(sLo[i], lo); sHi[i] = Math.max(sHi[i], hi); };
    L.cells.forEach(([c, rr], i) => put(c, rr + shift[comp[i]], rr + shift[comp[i]]));
    { const lastTop = Math.max(...L.cells.filter(([c]) => c === lastC - (o.runway == null ? 12 : o.runway)).map(([, rr]) => rr)); for (let c = lastC - (o.runway == null ? 12 : o.runway) + 1; c <= lastC; c++) put(c, lastTop, lastTop); }
    // his drawn path (not the route: a route that strayed onto a band roof must not open the seal there)
    for (const [px, py] of L.path) put(Math.floor(px / B), Math.floor(py / B), Math.floor(py / B));
    for (const st of run) { const c = Math.floor(st.x / B), i = c - c0; if (i < 0 || i >= NC) continue;
      if (isFinite(st.floorY) && st.floorY > 0) bLo[i] = Math.max(bLo[i], st.floorY / B); if (isFinite(st.ceilY)) bHi[i] = Math.min(bHi[i], st.ceilY / B - 1); }
    // CO: rows kept clear OVER the play. 2 let a plain cube jump on a flat stretch touch the over seal (RGB dream v40: a button
    // held from the start died on an invisible spike at 0.09 s); 3 clears a full cube jump from the floor
    const W4 = 4, CL = o.sealClear == null ? 2 : o.sealClear, CO = o.sealOver == null ? Math.max(CL, 3) : o.sealOver, lo = [], hi = [];
    for (let i = 0; i < NC; i++) { let a = Infinity, b = -Infinity; for (let j = Math.max(0, i - W4); j <= Math.min(NC - 1, i + W4); j++) { a = Math.min(a, sLo[j]); b = Math.max(b, sHi[j]); }
      if (!isFinite(a)) { a = lo.length ? lo[i - 1] + CL : 0; b = hi.length ? hi[i - 1] - CO : 10; }
      lo.push(Math.max(0, bLo[i], a - CL)); hi.push(Math.min(bHi[i], b + CO)); }
    // a seal is a wall, not a dotted line: where it steps between columns, the step is filled, so nothing slips under a raised
    // seal from the column beside it
    const mk = () => { seals = []; const G61 = String(o.pitGroup || 61);
      for (let i = 0; i < NC; i++) { const x = (c0 + i) * B + 15, nb = [i - 1, i + 1].filter(j => j >= 0 && j < NC);
        const a = Math.min(lo[i], ...nb.map(j => lo[j] + 1)); for (let rr = Math.max(0, a); rr <= lo[i]; rr++) seals.push({ id: 8, x, y: rr * B + 15, props: { 57: G61 }, seal: "under" });
        if (isFinite(hi[i])) { const b = Math.max(hi[i], ...nb.filter(j => isFinite(hi[j])).map(j => hi[j] - 1)); for (let rr = hi[i]; rr <= b; rr++) seals.push({ id: 8, x, y: rr * B + 15, rot: 180, props: { 57: G61 }, seal: "over" }); }
        // v33 (his "the spider is broken again"): a spider TELEPORTS to the next surface and passes the seal's spikes on the
        // way, so it landed on GD's ground (or the band's roof) and flipped back off it 50 ms later: a glitch, and ground play.
        // The surface itself is spiked too: GD's floor / the band floor under every column, the band roof over it
        const fl = Math.max(0, Math.round(isFinite(bLo[i]) ? bLo[i] : 0)); if (fl < a) seals.push({ id: 8, x, y: fl * B + 15, props: { 57: G61 }, seal: "under" });
        if (isFinite(bHi[i]) && isFinite(hi[i]) && Math.round(bHi[i]) > hi[i]) seals.push({ id: 8, x, y: Math.round(bHi[i]) * B + 15, rot: 180, props: { 57: G61 }, seal: "over" }); } };
    mk(); L.sealMoved = [];
    // the route again, now inside the seals: it has to play his structures, not GD's band edges. Where no input gets past, the
    // seal there opens a row (never past the band's own edge: that is reported as a spot his drawing does not play)
    r = go(Infinity);
    for (let k = 0; k < 40 && !r.ok; k++) { const t = GD.run(world(), r.events), e = t.path[t.path.length - 1], c = Math.floor(r.dieX / B), i = c - c0;
      if (o.fit !== false && rounds < (o.maxRounds || 40) && tryFix(r.dieX)) { r = go(Infinity); continue; }
      if (i < 0 || i >= NC) break; const under = e.y < (lo[i] + hi[i]) / 2 * B; let moved = false;
      for (let j = Math.max(0, i - 2); j <= Math.min(NC - 1, i + 2); j++) { if (under && lo[j] > Math.max(0, bLo[j])) { lo[j]--; moved = true; } else if (!under && hi[j] < bHi[j]) { hi[j]++; moved = true; } }
      if (!moved) { L.sealStuck = { x: r.dieX }; log(`  no input plays past x ${Math.round(r.dieX)} inside the band there: left for a look`); break; }
      L.sealMoved.push({ x: r.dieX, under }); mk(); r = go(Infinity); }
    log(`sealed: ${seals.length} hidden spikes over and under the play${L.sealMoved.length ? `, ${L.sealMoved.length} moved a row off the route` : ""}`);
    // v47 face seals (Evgeni 2026-12-18 on the RGB dream: "all the blocks are like single paths, and we die if we fall"; "if we
    // are either on the roof or ground, in the spider or the ball, we should just die"): every top / bottom face of his boxes the
    // route never comes near gets a hidden spike on it, so the other side of a structure is no place to play either (a spider
    // hanging under the box it was meant to walk on, a ball rolling under it). Faces next to his own spikes, orbs and portals
    // are left. A face spike the new route cannot get past is taken out again (reported).
    if (o.faceSeal !== false && r.ok) {
      const used = new Set(), occ = new Set(), FACE = 2;
      for (const st of GD.run(world(), r.events).path) { const c = Math.floor(st.x / B), ry = Math.floor(st.y / B);
        for (let u = -FACE; u <= FACE; u++) for (let v = -1; v <= 1; v++) used.add(key(c + u, ry + v)); }
      for (const q of objects()) if (!q.seal && q.id !== 1) occ.add(key(Math.floor(q.x / B), Math.floor(q.y / B)));
      const solid = new Set(); L.cells.forEach(([c, rr], i) => { if (!gone.has(comp[i])) solid.add(key(c, rr + shift[comp[i]])); });
      const faces = [];
      L.cells.forEach(([c, rr0], i) => { if (gone.has(comp[i])) return; const rr = rr0 + shift[comp[i]];
        for (const [d, rot] of [[1, 0], [-1, 180]]) { const k = key(c, rr + d); if (solid.has(k) || used.has(k) || occ.has(k) || rr + d < 1) continue;
          faces.push({ id: 8, x: c * B + 15, y: (rr + d) * B + 15, rot, props: { 57: String(o.pitGroup || 61) }, seal: "face" }); } });
      const base = seals.slice(); seals = base.concat(faces); let t = go(Infinity), dropped = 0;
      for (let k = 0; k < 30 && !t.ok; k++) { const n = seals.length; seals = seals.filter(q => q.seal !== "face" || Math.abs(q.x - t.dieX) > 4 * B); dropped += n - seals.length;
        if (seals.length === n) break; t = go(Infinity); }
      if (t.ok) { r = t; L.faceSeals = seals.filter(q => q.seal === "face").length; log(`face seals: ${L.faceSeals} hidden spikes on the faces of his boxes the route never uses${dropped ? `, ${dropped} taken out again (the route could not pass)` : ""}`); }
      else { seals = base; L.faceSeals = 0; log("face seals: the route could not pass them, left out"); }
    }
    // the route's own use of a band edge (a roll along GD's floor / roof): his rule says none (on the FINAL route: v46 counted
    // the run before the seal, 87 ticks that the sealed route no longer rides; tools/bandride.js checks a built level)
    const run2 = GD.run(world(), r.events).path;
    L.bandRides = run2.slice(24).filter(st => (isFinite(st.floorY) && st.floorY > 0 && st.y - 15 <= st.floorY + 0.5) || (isFinite(st.ceilY) && st.y + 15 >= st.ceilY - 0.5)).length;
  }
  // spider reach, on the route inside the seals (Evgeni 2026-12-15, RGB dream mark "off" at 45.06 s): a spider press is a teleport to the surface across. Where
  // the box across starts further on than the flip, the spider floats up (down) and catches the box's corner 0.3 s later. Such
  // a box is lengthened back, in its touched row, to the column the spider flips in (kept only if the route still clears).
  if (r.ok && o.spiderReach !== false) {
    for (let pass = 0; pass < 6; pass++) {
      const P = GD.run(world(), r.events).path; let fixed = false;
      for (let i = 1; i < P.length && !fixed; i++) { const a = P[i - 1], b = P[i];
        if (b.mode !== "spider" || (a.grav || 1) === (b.grav || 1)) continue;
        let j = i; while (j < P.length && !P[j].grounded) j++; if (j - i <= 8 || j >= P.length) continue;
        const q = P[j], up = (q.grav || 1) < 0, lc = Math.floor(q.x / B), fc = Math.floor(b.x / B);
        // the cell it landed on / under: the cell of any box at lc nearest the player's side
        let hit = -1, hd = 1e9; L.cells.forEach(([c, rr], k) => { if (gone.has(comp[k]) || Math.abs(c - lc) > 1) return; const cy = (rr + shift[comp[k]]) * B + 15, d = up ? cy - q.y : q.y - cy; if (d > 0 && d < 45 && d < hd) { hd = d; hit = k; } });
        if (process.env.SPDBG) log(`  spdbg flip ${(i / 240).toFixed(2)} air ${j - i} land ${q.x.toFixed(0)},${q.y.toFixed(0)} hit ${hit}${hit >= 0 ? " cell " + L.cells[hit] + " shift " + shift[comp[hit]] : ""}`);
        if (hit < 0) continue; const k = comp[hit], row = L.cells[hit][1];
        const c0k = Math.min(...L.cells.filter((c, m) => comp[m] === k && c[1] === row).map(c => c[0]));
        if (fc >= c0k) continue; const add = []; for (let c = fc - 1; c < c0k; c++) if (!at.has(key(c, row))) add.push(c);
        const n0 = L.cells.length; for (const c of add) { L.cells.push([c, row]); comp.push(k); at.set(key(c, row), L.cells.length - 1); }
        const t = go(Infinity);
        if (t.ok) { r = t; fixed = true; compX[k][0] = Math.min(compX[k][0], (fc - 1) * B);
          changes.push({ x: (fc - 1) * B, x1: c0k * B, rows: 0, text: `the box at blocks ${((c0k * B - LEAD) / B).toFixed(0)}+ lengthened ${add.length} block${add.length > 1 ? "s" : ""} back (the spider flipped before it began and floated ${((j - i) / 240).toFixed(2)} s to its corner)` });
          log("  " + changes[changes.length - 1].text); }
        else { for (const c of add) at.delete(key(c, row)); L.cells.length = n0; comp.length = n0; log(`  spider float at ${(i / 240).toFixed(2)} s (${j - i} ticks): lengthening the box back broke the route, left`); }
      }
      if (!fixed) break;
    }
  }
  // o.prune (Evgeni 2026-12-14 on v30: "some of sttructures ... are redundant anyway"): a structure the route never touches
  // (stands on, hangs from, brushes) on the FINAL route (inside the seals) and whose spikes never come near it is taken out; all
  // kept if the route then no longer clears
  if (o.prune && r.ok) {
    const run = GD.run(world(), r.events).path, near = new Array(nc).fill(false);
    L.cells.forEach(([c, rr], i) => { if (near[comp[i]]) return; const cx = c * B + 15, cy = (rr + shift[comp[i]]) * B + 15;
      for (const st of run) if (Math.abs(st.x - cx) < 32 && Math.abs(st.y - cy) < 32) { near[comp[i]] = true; break; } });
    L.spikes.forEach((sp, i) => { const k = spikeComp[i]; if (k < 0 || near[k]) return; const sy = sp.y + shift[k] * B;
      for (const st of run) if (Math.abs(st.x - sp.x) < 75 && Math.abs(st.y - sy) < 75) { near[k] = true; break; } });
    const lastC = Math.max(...L.cells.map(c => c[0])), cand = [];
    // (Evgeni 2026-12-15 on RGB dream v36: "I had some spikes blocking some of the jumps, but that's [not] happening"): a
    // structure carrying his spikes is a blocker even where the route never comes near it -- never taken out
    const armed = new Set(spikeComp.filter(k => k >= 0));
    for (let k = 0; k < nc; k++) if (!near[k] && !armed.has(k) && compX[k] && compX[k][0] > LEAD && compX[k][1] < lastC * B) cand.push(k);
    for (const k of cand) gone.add(k);
    const r2 = go(Infinity);
    if (r2.ok) { r = r2; L.pruned = cand.map(k => compX[k].map(x => Math.round(x / B)));
      for (const [a0, a1] of L.pruned) log(`structure at blocks ${a0}-${a1 - 1}: the route never touches it, taken out`); }
    else { gone.clear(); log("prune: the route needs them, all kept"); }
  }
  const objs = objects(), lv = GD.serializeLevel ? GD.serializeLevel({ header, objects: objs }) : null;
  return { L, lift, objects: objs, header, levelStr: lv, route: r, changes, shift, comp: nc };
}
module.exports = { build };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0]) { console.log("usage: node tools/sketchlevel.js <sketch.json> [--out level.gdlvl] [--beam 200] [--report r.json]"); process.exit(1); }
  require("./heavy.js").claim();
  let sk = JSON.parse(fs.readFileSync(a[0], "utf8")); if (sk.data && sk.data.items) sk = sk.data;
  const t0 = Date.now(), res = build(sk, { beam: +(opt("--beam") || 200), log: s => console.log(s) });
  console.log(`${res.route.ok ? "CLEARS" : "STOPS at x " + Math.round(res.route.dieX)}: ${res.route.presses} presses, ${res.changes.length} boxes moved, ${res.objects.length} objects, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  // how close the route stays to his path, every ~1000 units: the mode, mean and worst height gap
  { const { GD } = require("./io.js"), PR = require("../lib/pathroute.js"), yAt = PR.lineOf(res.L.path);
    const run = GD.run(GD.makeWorld(res.objects, res.header), res.route.events), bins = {};
    for (const q of run.path) { const b = Math.floor(q.x / 1000); const d = Math.abs(q.y - yAt(q.x)); const z = bins[b] || (bins[b] = { n: 0, sum: 0, max: 0, modes: new Set() }); z.n++; z.sum += d; z.max = Math.max(z.max, d); z.modes.add(q.mode + (q.grav < 0 ? "^" : "")); }
    for (const [b, z] of Object.entries(bins)) console.log(`  x ${b * 1000}-${b * 1000 + 999}: ${[...z.modes].join(" ")}  off his path mean ${(z.sum / z.n).toFixed(0)} worst ${z.max.toFixed(0)}`); }
  const out = opt("--out");
  if (out) { const { GD, writeGdlvl } = require("./io.js"), rec = GD.newRecord ? GD.newRecord(sk.name || "sketch level") : null;
    writeGdlvl(out, rec, { header: res.header, objects: res.objects });
    fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: res.route.events }));
    console.log("level:", out); }
  if (opt("--report")) fs.writeFileSync(opt("--report"), JSON.stringify({ ok: res.route.ok, dieX: res.route.dieX, presses: res.route.presses, changes: res.changes }, null, 1));
}
