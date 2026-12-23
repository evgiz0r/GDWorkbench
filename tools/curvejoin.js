// Curved walls that stop short of the structure beside them.  Usage: node tools/curvejoin.js <spec.json> [--route r.json] [--write]
//
// A smooth corridor's wall (tools/smoothfly.js curvedWalls: flat pieces on channels 890-892 over hidden saws) that lost columns to a gate, a pillar
// or an edit ends in a raw vertical cut with sky behind it, or leaves a stub of line in the air (full Hellgate at 53.9, 67.2, 93 and 94 s,
// 2026-12-23; Evgeni: "weird holes when the join / restructuring happens", "do this connection between structures of ship and something
// better"). find(spec, solid) -> {stubs, gaps}: a stub is a run of the wall shorter than two columns; a gap is one to GAP columns of air
// between a wall's end and the next wall or block. Stubs go out, gaps become a pillar level with the end nearer the play; each only while the route clears.
// tools/typebuild.js runs it on the joined level (brief.curveJoin: false = off). Test: node tests/handtools.js.
"use strict";
const GAP = 6, STUB = 6;                 // columns of air closed (3 until 2026-12-23: GDLM 130 had five at a swing's way out, a held button dropped in and skipped 3 clicks); samples (three a column) under which a run is a stub
const X = o => o[1] * 30 + 15 + ((o[3] && o[3].dx) || 0), Y = o => o[2] * 30 + 15 + ((o[3] && o[3].dy) || 0);
const chan = o => Array.isArray(o) && o[0] === 211 && o[3] && o[3].props ? o[3].props["21"] : null, isWall = o => /^89[012]$/.test(chan(o) || "");
const key = (c, r) => c + "," + r;

function find(spec, solid) {
  const all = spec.objects.filter(isWall), body = all.filter(o => chan(o) === "890").map(o => [X(o), Y(o)]), byC = new Map();
  for (const o of all) { const c = Math.floor(X(o) / 30); if (!byC.has(c)) byC.set(c, []); byC.get(c).push(o); }
  const edge = all.filter(o => chan(o) === "891").map(o => ({ x: X(o), y: Y(o) })).sort((a, b) => a.x - b.x);
  const bodyC = new Map(); for (const b of body) { const c = Math.floor(b[0] / 30); if (!bodyC.has(c)) bodyC.set(c, []); bodyC.get(c).push(b); }
  for (const p of edge) { const c = Math.floor(p.x / 30), b = [c - 1, c, c + 1].flatMap(q => bodyC.get(q) || []).filter(q => Math.abs(q[0] - p.x) < 8 && Math.abs(q[1] - p.y) < 30); p.v = !b.length ? 0 : b.reduce((s, q) => s + q[1], 0) / b.length > p.y ? 1 : -1; }
  const inside = p => { const c = Math.floor(p.x / 30), r = Math.floor((p.y + p.v * 14) / 30); return solid.has(key(c, r)); };
  const stubs = [], gaps = [], runs = [];
  for (const v of [1, -1]) { const R = [];
    for (const p of edge) { if (p.v !== v || inside(p)) continue; const r = R.find(q => { const e = q[q.length - 1]; return p.x - e.x <= 16 && Math.abs(p.y - e.y) < 24; }); r ? r.push(p) : R.push([p]); }
    for (const r of R) (r.length < STUB ? stubs : runs).push({ v, a: r[0], e: r[r.length - 1], n: r.length }); }
  const topOf = (c, v) => { let t = null; for (const o of byC.get(c) || []) { const y = Y(o) + v * (+o[3].props["129"] || 1) * 13; if (t == null || (y - t) * v > 0) t = y; } return t; };
  for (const w of runs) for (const d of [1, -1]) {
    const p = d > 0 ? w.e : w.a, c0 = Math.floor(p.x / 30), r0 = Math.floor(p.y / 30); let end = null, y2 = p.y;
    for (let g = 1; g <= GAP + 1 && end == null; g++) { const c = c0 + d * g;
      const o = runs.find(q => q !== w && q.v === w.v && Math.floor((d > 0 ? q.a : q.e).x / 30) === c); if (o) { end = g; y2 = (d > 0 ? o.a : o.e).y; break; }
      for (let r = r0 - 4; r <= r0 + 4; r++) if (solid.has(key(c, r)) && solid.has(key(c, r + w.v))) { end = g; break; } }
    const part = d > 0 ? p.x < c0 * 30 + 21 : p.x > c0 * 30 + 9;           // the wall covers only a part of its last column: that column goes to the pillar
    if (end == null || (end < 2 && !part)) continue; const cols = part ? [c0] : []; for (let g = 1; g < end; g++) cols.push(c0 + d * g);
    if (gaps.some(q => q.v === w.v && q.cols.some(c => cols.includes(c)))) continue;
    const near = w.v > 0 ? Math.min(p.y, y2) : Math.max(p.y, y2), far = w.v > 0 ? Math.max(p.y, y2) : Math.min(p.y, y2), top = topOf(c0, w.v);
    gaps.push({ v: w.v, cols, cut: part ? { v: w.v, a: { x: c0 * 30 + 5, y: p.y }, e: { x: c0 * 30 + 25, y: p.y } } : null, rows: [Math.floor(near / 30), Math.floor(far / 30)], top: Math.floor((top == null ? p.y + w.v * 120 : top) / 30) }); }
  return { stubs, gaps };
}
// the edits. A stub's own pieces (its hidden saws too) go out, never those of a wall behind it (lim: halfway to the next edge over it)
function dropStub(objects, s) {
  const e0 = s.v > 0 ? Math.min(s.a.y, s.e.y) : Math.max(s.a.y, s.e.y), mine = x => x >= s.a.x - 6 && x <= s.e.x + 6; let lim = 80;
  for (const o of objects) if (chan(o) === "891" && mine(X(o))) { const d = (Y(o) - e0) * s.v; if (d > 26) lim = Math.min(lim, d - 12); }
  return objects.filter(o => { if (!(isWall(o) || (Array.isArray(o) && o[0] === 1705 && o[3] && o[3].props && o[3].props["135"])) || !mine(X(o))) return true; const d = (Y(o) - e0) * s.v; return d <= -14 || d >= lim; });
}
// a gap's columns as blocks from row r to the wall's top; a block already hanging there is built on, and a slot left beside the pillar goes too
const under = (c, row, v, solid) => { for (let i = 1; i <= 4; i++) if (solid.has(key(c, row - i * v))) return row - i * v; return null; };
function fillGap(g, row, solid, walled) {
  const S = new Set(solid), out = [], put = (c, r) => { if (!S.has(key(c, r))) { S.add(key(c, r)); out.push(["block", c, r]); } };
  for (const c of g.cols) { const u = under(c, row, g.v, solid); for (let r = u == null ? row : u + g.v; (g.top - r) * g.v >= 0; r += g.v) put(c, r); }
  const lo = Math.min(...g.cols), hi = Math.max(...g.cols);
  for (const [c, n] of [[lo - 1, lo - 2], [hi + 1, hi + 2]]) { if (walled(c)) continue; for (let r = row; (g.top - r) * g.v >= 0; r += g.v) if (!S.has(key(c, r)) && S.has(key(n, r)) && S.has(key(c, r - g.v))) put(c, r); }
  return out;
}

// repair(spec, clears, solidOf, at): changes spec.objects; clears() plays the route on the spec as it stands; at(c) = [lowest y, highest y]
// of the route over column c, null = not there: a pillar keeps ROOM units of air beyond the player's own half
const ROOM = 30;
function repair(spec, clears, solidOf, at = () => null) {
  const res = { stubs: 0, gaps: 0, left: 0 };
  for (const s of find(spec, solidOf()).stubs) { const keep = spec.objects; spec.objects = dropStub(keep, s); if (clears()) res.stubs++; else { spec.objects = keep; res.left++; } }
  for (const g of find(spec, solidOf()).gaps) { const keep = spec.objects, now = solidOf(), cw = new Set(keep.filter(isWall).map(o => Math.floor(X(o) / 30))); let ok = false;
    const open = row => [g.cols[0] - 1, ...g.cols, g.cols[g.cols.length - 1] + 1].every(c => { const y = at(c); return !y || under(c, row, g.v, now) != null || (g.v > 0 ? row * 30 - y[1] : y[0] - (row + 1) * 30) >= 15 + ROOM; });
    for (const row of [0, 1, 2, 3].map(i => g.rows[0] + i * g.v).filter(open)) { spec.objects = [...(g.cut ? dropStub(keep, g.cut) : keep), ...fillGap(g, row, now, c => cw.has(c))]; if (clears()) { ok = true; break; } spec.objects = keep; }
    ok ? res.gaps++ : res.left++; }
  return res;
}
const routeAt = (GD, path) => { const m = new Map(); for (const s of path) { const c = Math.floor(GD.progressX(s) / 30), y = GD.worldXY(s)[1], q = m.get(c); q ? (q[0] = Math.min(q[0], y), q[1] = Math.max(q[1], y)) : m.set(c, [y, y]); } return c => m.get(c) || null; };
const solidOfWorld = (GD, w) => { const S = new Set(); for (const o of w.objects) { const d = GD.objInfo(o.id, o); if (d && (d.kind === "solid" || d.kind === "slope")) S.add(key(Math.floor(o.x / 30), Math.floor(o.y / 30))); } return S; };
module.exports = { find, repair, solidOfWorld, routeAt };

if (require.main === module) {
  const fs = require("fs"), { GD } = require("./io.js"), SW = require("./swapsection.js"), a = process.argv.slice(2), f = a[0], ri = a.indexOf("--route");
  if (!f || !/\.json$/.test(f)) { console.log("node tools/curvejoin.js <spec.json> [--route r.json] [--write]"); process.exit(1); }
  const rf = ri >= 0 ? a[ri + 1] : undefined, spec = JSON.parse(fs.readFileSync(f, "utf8")), L0 = SW.load(f, rf), F = find(spec, solidOfWorld(GD, L0.w));
  for (const s of F.stubs) console.log(`STUB ${s.v > 0 ? "roof" : "floor"} at column ${(s.a.x / 30).toFixed(1)} row ${(s.a.y / 30).toFixed(1)}, ${s.n} piece(s)`);
  for (const g of F.gaps) console.log(`GAP ${g.v > 0 ? "roof" : "floor"} at column(s) ${g.cols.join(" ")} rows ${g.rows.join(" / ")} up to ${g.top}`);
  if (a.includes("--write") && (F.stubs.length || F.gaps.length)) {
    const old = fs.readFileSync(f); let L = null; const load = () => { fs.writeFileSync(f, JSON.stringify(spec)); return L = SW.load(f, rf); };
    let r; try { r = repair(spec, () => load().run.done, () => solidOfWorld(GD, (L || load()).w), routeAt(GD, L0.run.path)); fs.writeFileSync(f, JSON.stringify(spec)); } catch (e) { fs.writeFileSync(f, old); throw e; }
    console.log(`${r.stubs} stub(s) out, ${r.gaps} gap(s) closed, ${r.left} left`);
  } else { console.log(`${F.stubs.length} stub(s), ${F.gaps.length} gap(s)`); process.exit(F.stubs.length || F.gaps.length ? 1 : 0); }
}
