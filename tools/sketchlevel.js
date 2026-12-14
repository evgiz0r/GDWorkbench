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
  const SPAWN = o.spawnGroup || 60;
  // components of the blocks (4-connected), and each spike on the block it stands on / hangs from
  const key = (c, r) => c + "," + r, at = new Map(L.cells.map(([c, r], i) => [key(c, r), i])), comp = new Array(L.cells.length).fill(-1);
  let nc = 0;
  for (let i = 0; i < L.cells.length; i++) if (comp[i] < 0) { const q = [i]; comp[i] = nc;
    while (q.length) { const k = q.pop(), [c, r] = L.cells[k]; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = at.get(key(c + u, r + v)); if (j != null && comp[j] < 0) { comp[j] = nc; q.push(j); } } }
    nc++; }
  const spikeComp = L.spikes.map(s => { const c = Math.floor(s.x / B), r = s.rot ? Math.round((s.y + 15) / B) : Math.round((s.y - 15) / B) - 1; const j = at.get(key(c, r)); return j == null ? -1 : comp[j]; });
  const shift = new Array(nc).fill(0);
  const smove = {};   // orbs / pads moved by the fit: index -> [dx, dy]
  const stampObjs = SK.convert({ ...L.sketch, items: L.stamps }).play;
  const first = L.path.length ? L.path[0] : [15, 0];
  const startTop = (() => { const c = Math.floor(Math.max(first[0], 15) / B); const rs = L.cells.filter(([cc]) => cc === c).map(([, r]) => r + 1).filter(r => r * B <= first[1] + 10); return rs.length ? Math.max(...rs) * B : 0; })();
  const objects = () => {
    const out = [];
    L.cells.forEach(([c, r], i) => out.push({ id: 1, x: c * B + 15, y: (r + shift[comp[i]]) * B + 15, props: {} }));
    L.spikes.forEach((s, i) => out.push({ id: 8, x: s.x, y: s.y + (spikeComp[i] >= 0 ? shift[spikeComp[i]] * B : 0), rot: s.rot, props: {} }));
    stampObjs.forEach((st, i) => out.push(Object.assign({}, st, { x: st.x + (smove[i] ? smove[i][0] : 0), y: st.y + (smove[i] ? smove[i][1] : 0) })));
    // the runway: his last box runs on RW blocks, so the run reaches the level's end on a floor, not into the pit (his drawings
    // stop at his last box; GD ends the level 90 units past the last object)
    const lastC = Math.max(...L.cells.map(c => c[0])), RW = o.runway == null ? 12 : o.runway;
    if (RW > 0) { const idx = L.cells.map((c, i) => i).filter(i => L.cells[i][0] === lastC), top = Math.max(...idx.map(i => L.cells[i][1] + shift[comp[i]]));
      for (let c = lastC + 1; c <= lastC + RW; c++) out.push({ id: 1, x: c * B + 15, y: top * B + 15, props: {}, runway: true }); }
    if (o.pit !== false) { const xEnd = lastC * B + 30; for (let x = -45; x < xEnd; x += B) out.push({ id: 8, x, y: 15, props: { 57: String(o.pitGroup || 61) } }); }
    out.push({ id: 3802, x: 15, y: startTop + 15 + (L.cells.length ? 0 : 0), props: { 57: String(SPAWN) } });
    return out.map(q => ({ id: q.id, x: q.x, y: q.y, rot: q.rot || 0, flipX: !!q.flipX, flipY: !!q.flipY, props: q.props || {}, ...(q.runway ? { runway: true } : {}) }));
  };
  const header = SK.convert({ ...L.sketch, items: [] }).header.replace(/kA36,\d+/, "kA36," + SPAWN);
  const world = () => GD.makeWorld(objects().concat(o.extra || []), header);   // o.extra: the level's own camera (a zoom sets the ball / spider band)
  const pathOf = L.path;
  const go = (until) => PR.follow(GD, world(), pathOf, { beam: o.beam || 200, until, pressCost: o.pressCost });
  const changes = [], compX = []; for (let i = 0; i < L.cells.length; i++) { const k = comp[i], x = L.cells[i][0] * B; if (!compX[k]) compX[k] = [x, x + B]; else { compX[k][0] = Math.min(compX[k][0], x); compX[k][1] = Math.max(compX[k][1], x + B); } }
  let r = go(Infinity), rounds = 0; const tried = new Set();
  while (!r.ok && rounds++ < (o.maxRounds || 40)) {
    const dx = r.dieX; log(`round ${rounds}: no input gets past x ${Math.round(dx)} (block ${(dx / B).toFixed(1)})`);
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
    if (!best) { log("  nothing a row or two of any box (or a block of an orb) near it fixes: left for a look"); break; }
    if (best.s != null) { const was = smove[best.s] || [0, 0]; smove[best.s] = [was[0] + best.mx, was[1] + best.my]; const st = stampObjs[best.s];
      changes.push({ x: st.x, stamp: L.stamps[best.s] && L.stamps[best.s].what, dx: best.mx, dy: best.my, text: `the ${L.stamps[best.s] ? L.stamps[best.s].what : "orb"} at block ${((st.x - LEAD) / B).toFixed(1)} moved ${[best.mx ? `${-best.mx / B} block left` : "", best.my ? `${Math.abs(best.my / B)} block ${best.my > 0 ? "up" : "down"}` : ""].filter(Boolean).join(", ")} (the jump before it did not reach it)` });
      log("  " + changes[changes.length - 1].text); r = go(Infinity); continue; }
    shift[best.k] += best.d;
    changes.push({ x: compX[best.k][0], x1: compX[best.k][1], rows: best.d, text: `the box at blocks ${((compX[best.k][0] - LEAD) / B).toFixed(0)}-${((compX[best.k][1] - LEAD) / B).toFixed(0)} moved ${Math.abs(best.d)} row${Math.abs(best.d) > 1 ? "s" : ""} ${best.d > 0 ? "up" : "down"} (no jump reached it as drawn)` });
    log("  " + changes[changes.length - 1].text);
    r = go(Infinity);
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
