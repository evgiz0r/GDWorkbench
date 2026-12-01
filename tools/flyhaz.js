// node tools/flyhaz.js <level.gdlvl> --mode ship|wave --nth N [--every 4] [--margin 45] [--out f] [--dry]
//   -- a LOCAL hardening of one ship / wave stretch of a built level: spikes on its corridor walls (floor tops and roof
//   undersides), off the flight path, the rest of the level left byte for byte.
// Evgeni 2026-12-01 on TowerOfSkill v23: "the wave on floor is too easy, if we can close the gap a bit closer or make some
// hazard on the sides here and there ... and the ship on the last floor is too empty again, need to add spikes"; then "i
// wanted the fix local" (no floor regenerated). How:
//   - the stretch: the nth (1-based; negative counts from the end) run of --mode along the level's planned route
//   - candidates: every empty cell on a plain block top (floor spike) or under a plain block (hanging spike) of a column the
//     route crosses in the stretch, not on a cliff edge or by a slope (tools/corridorroom.js edgeOf: rules.js "ship edge"),
//     at least --margin units from the route's centre (45 = the wall margin below extreme, sectiongen WALL_M + the player's
//     and the spike's half sizes), one per --every columns, floor and roof alternating
//   - kept only while the route still clears (the planned route, and the lives start lane with it); each new spike wears the
//     nearest dressed spike's design (tools/barehaz.js dress / redress)
// The generator side (tighter corridors, wall hazards by tier) is sectiongen's; this is for a finished level he is happy with.
"use strict";
const fs = require("fs"), path = require("path");
const io = require("./io.js"), GD = io.GD, O = require("../lib/objects.js");
const kind = id => (O.objInfo(id) || {}).kind;

function stretches(path0, mode) {
  const out = []; let cur = null;
  path0.forEach((s, t) => { const [X, Y] = GD.worldXY(s); if (s.mode === mode) { if (!cur) cur = { t0: t, pts: [] }; cur.pts.push([X, Y]); cur.t1 = t; } else if (cur) { out.push(cur); cur = null; } });
  if (cur) out.push(cur); return out;
}
function harden(level, events, o = {}) {
  const r = GD.run(GD.makeWorld(level.objects, level.header), events); if (r.dead || !r.done) return { error: "the route does not clear before" };
  const all = stretches(r.path, o.mode || "ship"), k = o.nth || 1, st = all[k > 0 ? k - 1 : all.length + k];
  if (!st) return { error: `no ${o.mode} stretch ${k} (${all.length} found)` };
  const CR = require("./corridorroom.js"), edge = CR.edgeOf(level.objects, GD);
  const solid = new Set(), busy = new Set(), slope = new Set(), cell = (x, y) => Math.floor(x / 30) + "," + Math.floor(y / 30);
  for (const q of level.objects) { const kd = kind(q.id); if (kd === "solid") solid.add(cell(q.x, q.y)); else if (kd === "slope") slope.add(cell(q.x, q.y));
    if (kd && kd !== "decoration" && kd !== "trigger") busy.add(cell(q.x, q.y)); }
  const margin = o.margin ?? 45, every = o.every ?? 4, pts = st.pts;
  const xs0 = Math.floor(pts[0][0] / 30) + 2, xs1 = Math.floor(pts[pts.length - 1][0] / 30) - 2;   // not in the portal's first / last 2 columns
  const near = (x, y) => { let d = Infinity; for (const [X, Y] of pts) if (Math.abs(X - x) < 90) d = Math.min(d, Math.hypot(X - x, Y - y)); return d; };
  const yAt = c => { let best = null; for (const [X, Y] of pts) if (Math.floor(X / 30) === c) { best = Y; break; } return best; };
  const cands = [];
  for (let c = xs0; c <= xs1; c++) { const py = yAt(c); if (py == null) continue; const pr = Math.floor(py / 30);
    // the floor under the flight and the roof over it in this column
    let f = null, u = null; for (let r = pr; r > pr - 14; r--) if (solid.has(c + "," + r) || slope.has(c + "," + r)) { f = r; break; }
    for (let r = pr; r < pr + 14; r++) if (solid.has(c + "," + r) || slope.has(c + "," + r)) { u = r; break; }
    for (const [side, rr, up] of [["floor", f != null ? f + 1 : null, true], ["roof", u != null ? u - 1 : null, false]]) {
      const no = w => { if (o.why) o.why[w] = (o.why[w] || 0) + 1; };
      if (rr == null) { no("no wall"); continue; } if (busy.has(c + "," + rr)) { no("busy"); continue; } const hold = up ? rr - 1 : rr + 1;
      if (!solid.has(c + "," + hold)) { no("not on a block"); continue; }   // on a plain block only
      const x = c * 30 + 15, y = rr * 30 + 15; if (edge(x, y, up)) { no("edge"); continue; }
      const d = near(x, y); if (d < margin) { no("near the flight"); continue; }
      cands.push({ c, side, x, y, up, d }); }
    // a small floating saw (1707, r 12) in the open beside the flight, clear of every block (no slide into it), when asked
    if (o.saws) for (const dr of [3, -3, 2, -2]) { const rr = pr + dr; let free = true;
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (busy.has((c + a) + "," + (rr + b))) { free = false; break; }   // touches no block (a slide never meets it)
      for (let k = Math.min(pr, rr); k <= Math.max(pr, rr) && free; k++) if (solid.has(c + "," + k) || slope.has(c + "," + k)) free = false;   // in the corridor, not over its roof
      if (!free) continue; const x = c * 30 + 15, y = rr * 30 + 15, d = near(x, y); if (d < margin + 12) continue;
      cands.push({ c, side: "saw", x, y, saw: true, d }); break; } }
  // one per `every` columns, floor and roof alternating, the closest to the flight first among the allowed (it is felt)
  const picked = []; let lastC = -1e9, want = "floor";
  for (let c = xs0; c <= xs1; c++) { if (c - lastC < every) continue; const here = cands.filter(q => q.c === c); if (!here.length) continue;
    const q = here.find(h => h.side === want) || here.find(h => !h.saw) || here[0]; picked.push(q); lastC = c; want = q.side === "floor" ? "roof" : "floor"; }
  const add = picked.map(q => q.saw ? { id: 1707, x: q.x, y: q.y, rot: 0, flipX: false, flipY: false, props: { 1: "1707" } } : ({ id: 8, x: q.x, y: q.y, rot: q.up ? 0 : 180, flipX: false, flipY: false, props: { 1: "8", 2: String(q.x), 3: String(q.y), ...(q.up ? {} : { 6: "180" }) } }));
  // kept while the route clears: drop the one the route dies by until it does
  let objs = level.objects.concat(add), kept = add.slice(), tries = 0;
  for (;;) { const rr = GD.run(GD.makeWorld(objs, level.header), events); if (rr.done && !rr.dead) break;
    if (++tries > add.length) return { error: "the route dies and no new spike explains it" };
    const last = rr.path[rr.path.length - 1], [X, Y] = GD.worldXY(last); let bi = -1, bd = Infinity; kept.forEach((s, i) => { const d = Math.hypot(s.x - X, s.y - Y); if (d < bd) { bd = d; bi = i; } });
    if (bi < 0 || bd > 120) return { error: `the route dies at x ${Math.round(X)}, not by a new spike` };
    const gone = kept.splice(bi, 1)[0]; objs = objs.filter(q => q !== gone); }
  level.objects = objs;
  const B = require("./barehaz.js"), dressed = B.dress(level.objects, level.header), redressed = B.redress(level.objects);
  return { why: o.why, stretch: { x0: Math.round(pts[0][0]), x1: Math.round(pts[pts.length - 1][0]), t0: +(st.t0 / 240).toFixed(2), t1: +(st.t1 / 240).toFixed(2) }, candidates: cands.length, added: kept.length, dropped: add.length - kept.length, dressed, redressed, spikes: kept.map(s => [Math.round(s.x / 30), s.id === 1707 ? "saw" : s.rot ? "roof" : "floor"]) };
}
// lowerRoof: the roof's bottom (centres in [y0, y1)) moved down a row over [x0, x1), the row above copied into the gap -- a
// tighter corridor (Evgeni: "the wave lower, tighter"); the route then needs re-timing (tools/routefix.js).
function lowerRoof(level, x0, x1, y0, y1, rows = 1) {
  const d = 30 * rows, inX = q => q.x >= x0 && q.x < x1, isTrig = q => kind(q.id) === "trigger";
  let moved = 0, copied = [];
  for (const q of level.objects) { if (!inX(q) || isTrig(q)) continue;
    if (q.y >= y0 && q.y < y1) { q.y -= d; q.props["3"] = String(q.y); moved++; }
    else if (q.y >= y1 && q.y < y1 + d) { const c = { ...q, props: { ...q.props } }; c.y = q.y - d; c.props["3"] = String(c.y); copied.push(c); } }
  level.objects = level.objects.concat(copied); return { moved, copied: copied.length };
}
// triples: each lone floor spike of a cube stretch made two full spikes and a small third on the floor beside them (Evgeni:
// "make the cube slightly more difficult on floor 3 ... maybe some triple spikes"; the tier rule up to hard: 2 full + a small
// 3rd, sectiongen "SQUISHED TRIPLES"), kept only where the route still clears as it is.
function triples(level, events, x0, x1, o = {}) {
  const ss = o.small ?? 0.6, k = 15 * (1 - ss), cell = (x, y) => Math.floor(x / 30) + "," + Math.floor(y / 30);
  const solid = new Set(), busy = new Set();
  for (const q of level.objects) { const kd = kind(q.id); if (kd === "solid") solid.add(cell(q.x, q.y)); if (kd && kd !== "decoration" && kd !== "trigger") busy.add(cell(q.x, q.y)); }
  const lone = level.objects.filter(q => q.id === 8 && !q.rot && !(+(q.props || {})["32"] < 1) && q.x >= x0 && q.x < x1 && solid.has(cell(q.x, q.y - 30))
    && !busy.has(cell(q.x - 30, q.y)) && !busy.has(cell(q.x + 30, q.y)));
  const spike = (x, y, small, side) => ({ id: 8, x: x + (small ? side * k : 0), y: y - (small ? k : 0), rot: 0, flipX: false, flipY: false,
    props: Object.assign({ 1: "8" }, small ? { 32: String(ss) } : {}) });
  const clears = objs => { const r = GD.run(GD.makeWorld(objs, level.header), events); return r.done && !r.dead; };
  const made = [];
  for (const q of lone) {
    // [full at, small at] in columns from the lone spike; the small one leans on its full neighbour
    for (const [f, sm] of [[1, 2], [-1, 1], [-1, -2], [1, -1]]) {
      const cx = [f, sm].map(d => q.x + 30 * d); if (cx.some(x => busy.has(cell(x, q.y)) || !solid.has(cell(x, q.y - 30)))) continue;
      const add = [spike(cx[0], q.y, false), spike(cx[1], q.y, true, sm > Math.max(0, f) ? -1 : 1)];
      for (const a of add) for (const k of ["24", "25"]) if ((q.props || {})[k] != null) a.props[k] = q.props[k];   // its neighbour's layer
      if (!clears(level.objects.concat(add))) continue;
      level.objects = level.objects.concat(add); for (const a of add) busy.add(cell(a.x, q.y)); made.push(Math.round(q.x / 30)); break; } }
  // dressed like their neighbours, the small third scaled down (tools/barehaz.js redress with the scale)
  const B = require("./barehaz.js"), smalls = new Set(level.objects.filter(q => q.id === 8 && +(q.props || {})["32"] < 1 && q.x >= x0 && q.x < x1));
  const dressed = B.dress(level.objects, level.header); B.redress(level.objects, smalls);
  return { lone: lone.length, made, dressed };
}
// marks: his circles on a layout picture (Evgeni 2026-12-01 on v24: "can you add the places i marked in red, additional spike"):
// [{c, side: "floor" | "roof"}] -> a spike on that wall at column c, or the nearest column within 3 where the route still clears;
// among those, the one closest to the flight (he marks where he wants it felt). Dressed like its neighbours.
function marks(level, events, list, o = {}) {
  const r0 = GD.run(GD.makeWorld(level.objects, level.header), events), cell = (x, y) => Math.floor(x / 30) + "," + Math.floor(y / 30);
  const solid = new Set(), busy = new Set();
  for (const q of level.objects) { const kd = kind(q.id); if (kd === "solid" || kd === "slope") solid.add(cell(q.x, q.y)); if (kd && kd !== "decoration" && kd !== "trigger") busy.add(cell(q.x, q.y)); }
  const pts = r0.path.map(s => GD.worldXY(s)), yAt = c => { const p = pts.find(([X]) => Math.floor(X / 30) === c); return p ? p[1] : null; };
  const clears = objs => { const r = GD.run(GD.makeWorld(objs, level.header), events); return r.done && !r.dead; };
  const near = (x, y) => { let d = Infinity; for (const [X, Y] of pts) if (Math.abs(X - x) < 90) d = Math.min(d, Math.hypot(X - x, Y - y)); return d; };
  const out = [];
  for (const m of list) { const tries = [];
    for (let dc = -3; dc <= 3; dc++) { const c = m.c + dc, y = yAt(c); if (y == null) continue; const pr = Math.floor(y / 30), up = m.side === "floor";
      let w = null; if (up) { for (let k = pr; k > pr - 14; k--) if (solid.has(c + "," + k)) { w = k + 1; break; } } else { for (let k = pr; k < pr + 14; k++) if (solid.has(c + "," + k)) { w = k - 1; break; } }
      if (w == null || busy.has(c + "," + w) || !solid.has(c + "," + (up ? w - 1 : w + 1))) continue;
      const x = c * 30 + 15, yy = w * 30 + 15, d = near(x, yy); if (d < (o.min ?? 24)) continue;
      tries.push({ c, x, y: yy, up, d, dc }); }
    tries.sort((a, b) => Math.abs(a.dc) - Math.abs(b.dc) || a.d - b.d);
    let done = null;
    for (const t of tries) { const sp = { id: 8, x: t.x, y: t.y, rot: t.up ? 0 : 180, flipX: false, flipY: false, props: Object.assign({ 1: "8" }, t.up ? {} : { 6: "180" }) };
      if (!clears(level.objects.concat([sp]))) continue; level.objects.push(sp); busy.add(cell(t.x, t.y)); done = { c: t.c, side: m.side, d: Math.round(t.d) }; break; }
    out.push(done || { c: m.c, side: m.side, none: true }); }
  const B = require("./barehaz.js"), dressed = B.dress(level.objects, level.header), redressed = B.redress(level.objects);
  return { placed: out, dressed, redressed };
}
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, f = a.find(x => x.endsWith(".gdlvl"));
  if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(2); }
  const R = io.readGdlvl(f), pf = f.replace(/\.gdlvl$/, ".planned.json"), ev = JSON.parse(fs.readFileSync(pf, "utf8")).events;
  // --ops '[{"op":"lowerRoof","x0":..,"x1":..,"y0":..,"y1":..}, {"op":"harden","mode":"ship","nth":2,"saws":true}, {"op":"triples","x0":..,"x1":..}]'
  if (opt("--ops")) { const out = [];
    for (const s of JSON.parse(opt("--ops"))) { const r = s.op === "marks" ? marks(R.level, ev, s.list, s) : s.op === "lowerRoof" ? lowerRoof(R.level, s.x0, s.x1, s.y0, s.y1, s.rows) : s.op === "triples" ? triples(R.level, ev, s.x0, s.x1, s)
        : harden(R.level, ev, Object.assign({ why: {} }, s)); out.push(Object.assign({ op: s.op }, r)); if (r.error) { console.log(JSON.stringify(out)); process.exit(1); } }
    const r = GD.run(GD.makeWorld(R.level.objects, R.level.header), ev); out.push({ clears: !!r.done && !r.dead });
    console.log(JSON.stringify(out)); if (!out[out.length - 1].clears) process.exit(1);
    if (!a.includes("--dry")) io.writeGdlvl(opt("--out", f), R.rec, R.level); process.exit(0); }
  const res = harden(R.level, ev, { mode: opt("--mode", "ship"), nth: +opt("--nth", 1), every: +opt("--every", 4), margin: +opt("--margin", 45), why: {} });
  console.log(JSON.stringify(res));
  if (!res.error && !a.includes("--dry")) io.writeGdlvl(opt("--out", f), R.rec, R.level);
  process.exit(res.error ? 1 : 0);
}
module.exports = { harden, lowerRoof, triples, marks };
