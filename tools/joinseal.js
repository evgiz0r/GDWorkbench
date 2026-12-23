#!/usr/bin/env node
// node tools/joinseal.js <spec.json> [--route r.json] [--at a-b] [--write]   -- holes where structures meet, found and closed
//
// Evgeni 2026-12-23 on the full Hellgate: "there are like weird holes when the join / restructuring happens and it looks bad", "we end
// when the structure is cut off". Two pieces built apart leave a floor that stops before the next one begins, a one block wide post
// between a gate's wall and the next roof, a slot in a ceiling. Along the route, column by column:
//   GAP   no floor under (roof over) the player for up to 12 columns between two structures that have one -> the blocks go on across,
//         at the lower floor (higher roof) of the two, so nothing gets closer to the flight than what already stands there
//   SLOT  a notch up to 5 columns wide, 2+ rows deep between two walls -> filled level with the shallower side
//   NOTCH a dip one block deep, up to 3 columns wide, within 5 columns of a mode portal the route takes -> level with the lower side: a player
//         landing low sinks into it and the next mode starts against the block's front (a wave at 122.9 s of the full Hellgate, GD 2026-12-23)
//   LIP   a block sticking 1-2 columns out of a wall with a slot under it -> the slot filled (GDLM 130 at 31 s, 2026-12-23)
//   (a column whose wall is a drawn curve is left to tools/curvejoin.js)
//   PIT   (--pits, a wave) a valley between two slopes with no floor at its bottom: one block level with the floor beside it, a D tile on
//         it, so the shaft closes and a late press slides instead of falling out of the picture
// Only cells 1.7 blocks clear of the route are filled (a notch right up to it), and a level keeps a fill only while its route still clears (swapsection.js runs it on
// every join it makes). Module: seal(objs, path, a, b, {route}) -> block rows [["block", col, row, {}], ...].
"use strict";
const { GD } = require("./io.js");
const FULL = q => { const d = GD.objInfo(q.id, q); return d && (d.kind === "solid" || d.kind === "slope"); };
function seal(objs, path, a, b, o = {}) {
  const more = b + 6, A = Math.floor(a) - 14, B = Math.ceil(b) + 14,   // an open column (nothing over / under at all) is looked for 6 columns further: a piece's own first wall can start that late
     solid = new Map(), other = new Set(), dt = new Set(), K = (c, r) => c + "," + r;
  for (const q of objs) { const c = Math.floor(q.x / 30), r = Math.floor(q.y / 30); if (c < A || c > B) continue; const hidden = q.props && q.props[135];
    if (FULL(q) || (q.id === 1705 && hidden)) { if (q.id === 1705) { const R = 32.3 * +(q.props[128] || 1); for (let x = Math.floor((q.x - R * .7) / 30); x <= (q.x + R * .7) / 30; x++) for (let y = Math.floor((q.y - R * .7) / 30); y <= (q.y + R * .7) / 30; y++) solid.set(K(x, y), 2); } else solid.set(K(c, r), 1); }
    else if (q.id === 1755) { dt.add(K(c, r)); other.add(K(c, r)); }
    else if ((GD.objInfo(q.id, q) || {}).kind && !/deco|trigger/.test(GD.objInfo(q.id, q).kind)) other.add(K(c, r)); }
  const lo = {}, hi = {}; for (const p of path) { const c = Math.floor(p.x / 30); if (c < A || c > B) continue; for (const e of [Math.floor((p.x - 16) / 30), c, Math.floor((p.x + 16) / 30)]) { lo[e] = Math.min(lo[e] ?? 1e9, p.y); hi[e] = Math.max(hi[e] ?? -1e9, p.y); } }
  const TOP = 40, add = [], put = (c, r) => { if (r < 0 || solid.get(K(c, r)) === 1 || other.has(K(c, r))) return; solid.set(K(c, r), 1); add.push(["block", c, r, {}]); };
  const gates = objs.filter(q => (GD.objInfo(q.id, q) || {}).kind === "mode" && lo[Math.floor(q.x / 30)] != null && q.y + 60 > lo[Math.floor(q.x / 30)] && q.y - 60 < hi[Math.floor(q.x / 30)]).map(q => Math.floor(q.x / 30));
  for (const side of ["floor", "roof"]) {
    const up0 = side === "roof", eb = c => { const y = up0 ? hi[c] : lo[c]; if (y == null) return null; let r = Math.floor((up0 ? y + 14 : y - 14) / 30); for (let k = 0; k < 14; k++, r += up0 ? 1 : -1) { if (r < 0 || r > TOP) return null; if (solid.get(K(c, r)) === 1) return r; } return null; };
    const drawn = c => { const y = up0 ? hi[c] : lo[c]; if (y == null) return false; for (let r = Math.floor((up0 ? y + 14 : y - 14) / 30), k = 0; k < 14; k++, r += up0 ? 1 : -1) if (solid.has(K(c, r))) return true; return false; };   // a curve closes it
    // a curved wall's end over a post of blocks: up to 3 columns with no block of their own between two that have one
    for (let c = Math.floor(a); c <= more; c++) { if (eb(c) != null || (c > b && drawn(c))) continue; let l = c - 1, r = c + 1; while (c - l < 4 && eb(l) == null) l--; while (r - c < 4 && eb(r) == null) r++; const L = eb(l), R = eb(r); if (L == null || R == null || r - l > 4) continue;
      const n0 = up0 ? Math.max(L, R) : Math.min(L, R), one = r - l === 2 && (up0 ? n0 * 30 - hi[c] : lo[c] - (n0 + 1) * 30) >= 30;   // one open column: level with its neighbour, a block clear of the flight is enough
      const lv = one ? n0 : up0 ? Math.max(n0, Math.ceil((hi[c] + 50) / 30)) : Math.min(n0, Math.floor((lo[c] - 50) / 30) - 1); let e = up0 ? lv : 0; if (up0) { while (solid.get(K(l, e + 1)) === 1 || solid.get(K(r, e + 1)) === 1) e++; } for (let q = lv; up0 ? q <= e : q >= e; q += up0 ? 1 : -1) put(c, q); }
    const up = side === "roof", edge = c => { const y = up ? hi[c] : lo[c]; if (y == null) return null; let r = Math.floor((up ? y + 14 : y - 14) / 30); for (let k = 0; k < 14; k++, r += up ? 1 : -1) { if (r < 0 || r > TOP) return null; if (solid.has(K(c, r))) return r; } return null; };
    const ends = c => { let r = edge(c); if (r == null) return null; while (solid.has(K(c, r + (up ? 1 : -1))) && r > 0 && r < TOP) r += up ? 1 : -1; return r; };
    const room = c => up ? Math.ceil((hi[c] + 51 - 1) / 30) : Math.floor((lo[c] - 51 + 1) / 30) - 1;   // the first row a block may stand in
    const E = {}; for (let c = A; c <= B; c++) E[c] = edge(c);
    const saw = c => E[c] != null && solid.get(K(c, E[c])) === 2;   // a curved wall there (its hidden saws): blocks beside it are tools/curvejoin.js's, here they hung loose under the drawn curve (GDLM 130 at 20 s, 2026-12-23)
    for (let c = Math.floor(a); c <= more; c++) {
      let l = c - 1, r = c + 1; if (saw(c) || (c > b && E[c] != null)) continue;
      // a LIP: a block sticking 1-2 columns out of a wall with a slot under (over) it -> the slot filled, a clean step
      const w = up ? 1 : -1, full = (x, q) => solid.has(K(x, q));
      if (E[c] != null && !full(c, E[c] + w)) for (const d of [-1, 1]) { const k = [1, 2].find(k => full(c + d * k, E[c]) && full(c + d * k, E[c] + w)); if (!k || full(c - d, E[c])) continue;
        const fl = E[c - d], q0 = []; for (let q = E[c] + w; q0.length < 7 && q >= 0 && q <= TOP && !full(c, q); q += w) q0.push(q);
        if (fl != null && Math.abs(fl - E[c]) <= 6) for (const q of q0) { if (dt.has(K(c, q))) other.delete(K(c, q)); put(c, q); } break; }
      if (E[c] == null) { while (l >= A && E[l] == null) l--; while (r <= B && E[r] == null) r++; if (r - l > 13 || E[l] == null || E[r] == null || saw(l) || saw(r)) continue;
        const near1 = up ? Math.max(E[l], E[r]) : Math.min(E[l], E[r]), free = up ? near1 * 30 - hi[c] >= 30 && r - l === 2 : lo[c] - (near1 + 1) * 30 >= 30 && r - l === 2;   // one open column between two: level with the neighbour, a block clear of the flight is enough
        const lv = free ? near1 : up ? Math.max(E[l], E[r], room(c)) : Math.min(E[l], E[r], room(c)), nl = ends(l), nr = ends(r), to = up ? Math.max(lv, Math.min(nl, nr)) : 0; for (let q = lv; up ? q <= to : q >= to; q += up ? 1 : -1) put(c, q); continue; }
      // a slot: walls within 5 columns on both sides that come 2+ rows nearer the route
      const at = gates.some(g => Math.abs(g - c) <= 5), nn = x => E[x] != null && (up ? E[c] - E[x] >= 1 : E[x] - E[c] >= 1); let u = 1, v = 1; while (u < 3 && !nn(c - u)) u++; while (v < 3 && !nn(c + v)) v++;
      if (at && nn(c - u) && nn(c + v) && u + v <= 4) { const lv = up ? Math.max(E[c - u], E[c + v]) : Math.min(E[c - u], E[c + v]); if (up ? (lv + 1) * 30 >= hi[c] : lv * 30 <= lo[c]) { for (let q = E[c] + (up ? -1 : 1); up ? q >= lv : q <= lv; q += up ? -1 : 1) { const D = dt.has(K(c, q)); if (D) other.delete(K(c, q)); put(c, q); if (D && q === lv) add.push([1755, c, q + (up ? -1 : 1), {}]); } continue; } }
      const near = x => E[x] != null && (up ? E[c] - E[x] >= 2 : E[x] - E[c] >= 2); let i = 1, j = 1; while (i < 5 && !near(c - i)) i++; while (j < 5 && !near(c + j)) j++;
      if (near(c - i) && near(c + j) && i + j <= 6) { const lv = up ? Math.max(E[c - i], E[c + j], room(c)) : Math.min(E[c - i], E[c + j], room(c)); for (let q = E[c] + (up ? -1 : 1); up ? q >= lv : q <= lv; q += up ? -1 : 1) put(c, q); } } }
  return add; }
const WAVE = new Set(["wave"]);
function pits(objs, path) { const top = new Map(), under = new Map(), lo = new Map(), add = [];
  for (const q of objs) if (FULL(q)) { const c = Math.floor(q.x / 30), r = Math.floor(q.y / 30); (top.get(c) || top.set(c, new Set()).get(c)).add(r); }
  for (const p of path) if (WAVE.has(p.mode)) for (const x of [p.x - 6, p.x + 6]) { const c = Math.floor(x / 30); lo.set(c, Math.min(lo.get(c) ?? 1e9, p.y)); }
  const base = c => { const s = top.get(c), y = lo.get(c); if (!s || y == null) return null; const v = [...s].filter(r => r * 30 < y); return v.length ? Math.min(...v) : null; };
  for (const c of [...lo.keys()].sort((a, b) => a - b)) { if (base(c) != null) continue; let l = c - 1, r = c + 1; while (c - l < 8 && base(l) == null) l--; while (r - c < 8 && base(r) == null) r++;
    const L = base(l), R = base(r); if (L == null || R == null) continue; const f = Math.min(L, R), room = lo.get(c) - (f + 1) * 30; if (room < 6) continue;
    for (let q = f; q >= Math.max(0, f - 1); q--) add.push(["block", c, q, {}]); if (room < 75) add.push([1755, c, f + 1, { props: { 129: "3" } }]); under.set(c, f); }
  return add; }
module.exports = { seal, pits };
if (require.main === module) { require("./heavy.js").claim(); const fs = require("fs"), M = require("./make.js"), a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, L = require("./swapsection.js").load(a[0], arg("--route"));
  const [x, y] = arg("--at") ? arg("--at").split("-").map(Number) : [0, Math.max(...L.run.path.map(p => p.x)) / 30], S = L.spec.sectionsInfo.slice(1).map(s => [Math.max(x, s.from - 8), Math.min(y, s.to - ((s.gen || {}).W || 0) + 4)]).filter(q => q[1] > q[0]); let n = 0, objs = L.objs;
  for (const [c, d] of S) { const add = seal(objs, L.run.path, c, d); if (!add.length) continue; const o2 = objs.concat(add.map(e => M.toObj(e))), r = GD.run(GD.makeWorld(o2, L.header), L.ev); console.log(`columns ${c}-${d}: ${add.length} blocks (${[...new Set(add.map(e => e[1]))].join(" ")})${r.done ? "" : " -- the route dies with them, left out"}`); if (r.done) { objs = o2; L.spec.objects.push(...add); n += add.length; } }
  if (a.includes("--pits")) for (const [c, d] of L.spec.sectionsInfo.map(s => [Math.max(x, s.from), Math.min(y, s.to)]).filter(q => q[1] > q[0])) { const add = pits(objs, L.run.path.filter(p => p.x >= c * 30 && p.x <= d * 30)); if (!add.length) continue; const o2 = objs.concat(add.map(e => M.toObj(e))), r = GD.run(GD.makeWorld(o2, L.header), L.ev);
    console.log(`pits, columns ${c}-${d}: ${add.filter(e => e[0] === "block").length} blocks: ${r.done ? "kept" : "the route dies at " + (r.path[r.path.length - 1].x / 30).toFixed(1) + ", left"}`); if (r.done) { objs = o2; L.spec.objects.push("// joinseal --pits: valley floors " + c + "-" + d, ...add); n += add.length; } }
  console.log(n + " blocks close holes at joins"); if (a.includes("--write")) fs.writeFileSync(a[0], JSON.stringify(L.spec)); }
