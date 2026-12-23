// node tools/blockpattern.js <level.gdlvl ...> [--json] [--win 10]  -- play blocks whose dressing reads as no dressing
//
// Evgeni 2026-12-01 on ThumperJumper v3 (the wave part's dark rock with thin diagonal lines): "many blocks with no deco".
// bareblocks.js counts deco OBJECTS on a block; a design can cover every block and still read as bare when its pattern is
// thin and close to the body's colour. This one looks at what is DRAWN: each solid block cell is sampled on a 10 x 10 grid (off the half-cell lines, so thin seams are hit),
// every sample takes the topmost plain piece over it (turned pieces by their turned box, colours (with the piece's HSV), alpha and channel opacity as lib/vfx.js has
// them when the player passes, local blending glow added on at half strength (a glowing inlay is a pattern; a wide wash is left out, it lights every block alike)), and the cell's PATTERN is the spread of
// lightness (CIE L*, 0..100) over its samples. A block left as GD draws it scores 0; a good texture 8+.
// WEAK = a 10-block window (--win) whose structure cells have a median pattern under WEAK_L (default 4) -- reads undressed.
// Shares its "what is drawn over a block" idea with dressblock.js's dressLike (the tower's ending blocks): that one COPIES the
// richest neighbour's dressing onto bare blocks; this one says when a dressing is too faint to count. rules.js "block pattern".
//   weak(file, o) -> {cells, windows: [{b0, b1, median, n}], weak: [...]};  --seams: raw material seams (seams() below)
"use strict";
const Lab = c => { const f = v => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; }, [r, g, b] = c.map(f);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089;
  const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; return [116 * h(Y) - 16, 500 * (h(X) - h(Y)), 200 * (h(Y) - h(Z))]; };
const SV = require("./sceneview.js"), { GD, ONE } = require("./io.js");
const WEAK_L = +(process.env.GDLM_PATTERN_WEAK || 6), N = 10;
const VFX = GD.VFX || require("../lib/vfx.js").VFX;
const SOLID = q => (GD.objInfo(q.id) || {}).kind === "solid" && q.id !== 1338;
const Lstar = c => { const y = SV.lum(c); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };

function weak(file, o = {}) {
  const P = SV.prepare(file), win = (o.win || 10) * 30, objs = P.objs;
  const solid = objs.filter(q => (GD.objInfo(q.id) || {}).kind === "solid" && !((q.props || {})[121] === "1"));
  // pieces by 60-unit column (static pose: structure dressing does not move; a moving one is judged where it is built)
  const cols = new Map(), key = x => Math.floor(x / 60);
  let BL = {}; try { const tl = GD.LOOK.timeline({ header: P.level.header, objects: objs }, x => x); BL = (tl.flags && tl.flags.blend) || {}; } catch (e) {}
  const gcols = new Map();
  P.drawn.forEach(i => { const q = objs[i], p = q.props || {}, gl = p[174] === "1" || BL[+(p[21] || 0)], M = gl ? gcols : cols;
    const [w, h] = SV.sizeOf(q), r = Math.hypot(w, h); if (gl && w * h > 300 * 300) return;   // a wide wash lights everything alike: no pattern
    for (let c = key(q.x - r); c <= key(q.x + r); c++) { if (!M.has(c)) M.set(c, []); M.get(c).push({ i, q, w, h, z: SV.zOf(q), zo: +(p[25] || 0) }); } });
  for (const l of cols.values()) l.sort((a, b) => b.z - a.z || b.zo - a.zo);   // topmost first
  const stateAt = new Map(), stK = k => { if (!stateAt.has(k)) stateAt.set(k, P.state(k)); return stateAt.get(k); };
  const kOf = x => Math.round(Math.min(P.endT, Math.max(0, P.tOfX(x)) || 0)), st = x => stK(kOf(x));
  const inside = (e, x, y) => { const a = -(+(e.q.rot || 0)) * Math.PI / 180, dx = x - e.q.x, dy = y - e.q.y;
    const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(u) <= e.w && Math.abs(v) <= e.h; };
  // GD's gradient strips (1293 and the hazard gradients 503 / 504 / 1011 / 1012) are solid at the bottom and fade to nothing at the
  // top (flipY: the other way): read as flat squares they laid a grey sheet over lit panels (ThroughHell v5.14's raw seams at 12.8 s
  // were a stack of 1293 veins ending mid lamp box)
  const GRAD = new Set([1293, 503, 504, 1011, 1012]);
  const fade = (e, x, y) => { if (!GRAD.has(e.q.id)) return 1; const a = -(+(e.q.rot || 0)) * Math.PI / 180, dx = x - e.q.x, dy = y - e.q.y;
    let v = dx * Math.sin(a) + dy * Math.cos(a); const p = e.q.props || {}; if (p[5] === "1" || e.q.flipY) v = -v;
    return Math.max(0, Math.min(1, (e.h - v) / (2 * e.h))); };
  const cells = [];
  const sample = (b, S) => {
    const L = [], G = [], rgb = [], chw = {}; let bareN = 0;
    for (let a = 0; a < N; a++) for (let c = 0; c < N; c++) { const x = b.x - 15 + (a + 0.37) * 30 / N, y = b.y - 15 + (c + 0.37) * 30 / N;
      let col = null, alpha = 0, acc = [0, 0, 0], first = true;
      for (const e of cols.get(key(x)) || []) { if (!inside(e, x, y)) continue; const pp = e.q.props || {}, ch = +(pp[21] || 0) || 1004; if (S.blend && S.blend[ch]) continue;   // a blending channel: light, added below
        const al = P.alphaOf(e.i, S) * (S.opacity && S.opacity[ch] != null ? S.opacity[ch] : 1) * fade(e, x, y); if (al < 0.05) continue;
        // GD's own block draws its body BLACK at its layer (T1, order 0): deco ordered under it is hidden (the GD-verified draw
        // order: layer, then order; Thumper v3.3's black slots were deco at order -37 under the block)
        let cc = SOLID(e.q) ? [10, 10, 10] : P.colourOf(e.q, S); if (pp[41] === "1" && pp[43]) cc = VFX.hsvApply(cc, VFX.hsvParse(pp[43]));
        if (first) { first = false; if (SOLID(e.q)) bareN++; }
        const wgt = (1 - alpha) * al; chw[ch] = (chw[ch] || 0) + wgt; acc = acc.map((v, k) => v + cc[k] * wgt); alpha += wgt; if (alpha > 0.95) break; }
      const sky = S.col[1000] || P.start[1000] || [0, 0, 0]; col = acc.map((v, k) => v + sky[k] * (1 - alpha));
      // a local glow (a lit inlay, a glowing core: smaller than 10 x 10 blocks) is dressing too: its own light pattern, apart from the
      // plain pieces (added onto them it washed every block to white); the cell's pattern is the larger of the two
      let gsum = 0, g = [0, 0, 0]; for (const e of gcols.get(key(x)) || []) { if (!inside(e, x, y)) continue; const pp = e.q.props || {}, ch = +(pp[21] || 0) || 1004;
        const al = P.alphaOf(e.i, S) * (S.opacity && S.opacity[ch] != null ? S.opacity[ch] : 1); if (al < 0.05) continue;
        let cc = P.colourOf(e.q, S); if (pp[41] === "1" && pp[43]) cc = VFX.hsvApply(cc, VFX.hsvParse(pp[43]));
        g = g.map((v, k) => Math.min(255, v + cc[k] * al)); if (++gsum > 4) break; }
      L.push(Lstar(col)); G.push(Lstar(g)); rgb.push(col); }
    return { L, G, rgb, bareN, chs: new Set(Object.keys(chw).filter(k => chw[k] > 0.1 * N * N)) }; };
  const labOf = rgb => Lab([0, 1, 2].map(k => rgb.reduce((s, c) => s + c[k], 0) / rgb.length));
  for (const b of solid) { if (!ONE.inX(b.x)) continue;
    const { L, G, rgb, bareN, chs } = sample(b, st(b.x));
    const sdOf = A => { const m = A.reduce((s, v) => s + v, 0) / A.length; return [m, Math.sqrt(A.reduce((s, v) => s + (v - m) * (v - m), 0) / A.length)]; };
    const [m, sdp] = sdOf(L), sd = Math.max(sdp, sdOf(G)[1] * 0.5);
    cells.push({ x: b.x, y: b.y, b, k: kOf(b.x), chs, bare: bareN / (N * N), sd: +sd.toFixed(1), L: +m.toFixed(0), lab: labOf(rgb) });
  }
  // a small island (4 cells or fewer: a floating block, a 2 x 2) is read by its outline and glow, not a texture inside it
  // (ThroughHell v5.13's lit forge blocks at 2-6 s scored 0 and read dressed); only bigger bodies count
  const idx = new Map(cells.map((c, i) => [Math.round(c.x / 30) + "," + Math.round(c.y / 30), i])), seen = new Set();
  for (const [k0] of idx) { if (seen.has(k0)) continue; const comp = [k0], q = [k0]; seen.add(k0);
    while (q.length) { const [c, r] = q.pop().split(",").map(Number); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (c + dc) + "," + (r + dr); if (idx.has(k) && !seen.has(k)) { seen.add(k); comp.push(k); q.push(k); } } }
    if (comp.length <= 4) for (const k of comp) cells[idx.get(k)].small = true; }
  const big = cells.filter(c => !c.small);
  big.sort((a, b) => a.x - b.x);
  const windows = [];
  for (let i = 0; i < big.length;) { const x0 = Math.floor(big[i].x / win) * win; const ws = []; while (i < big.length && big[i].x < x0 + win) ws.push(big[i++]);
    if (ws.length < 6) continue; const s = ws.map(c => c.sd).sort((a, b) => a - b), med = s[s.length >> 1];
    windows.push({ b0: x0 / 30, b1: (x0 + win) / 30, median: med, n: ws.length, t: +(Math.max(0, P.tOfX(x0)) || 0).toFixed(1) }); }
  // _labAt(cell, k): a cell's mean colour at second k (cells are sampled at their own second; a seam compares both sides at one)
  return { cells: cells.length, windows, weak: windows.filter(w => w.median < WEAK_L), _cells: cells, _P: P, _labAt: (c, k) => labOf(sample(c.b, stK(k)).rgb) };
}
// RAW SEAMS (Evgeni 2026-12-01, grey lattice glued to red panels: "Pillar or trim", "something fittin the deco"): two touching
// block cells of one row whose dressing differs (mean colour 30+ apart in CIE Lab) with no joint over their shared edge -- a narrow
// piece (16 units or less) standing on the edge, as structdeco's seam pillar. A structure keeps one look end to end, or changes it
// at a designed joint. seams(file) -> {raw: [{x, y, t, dE}], edges}
const SEAM_DE = +(process.env.GDLM_SEAM_DE || 30);
function seams(file, o = {}) {
  const r = o.pre || weak(file, o), P = r._P, at = new Map(r._cells.map(c => [Math.round(c.x) + "," + Math.round(c.y), c]));
  const thin = P.objs.map(q => { const [w, h] = SV.sizeOf(q); return { q, w, h }; }).filter(e => e.w <= 8.5 && e.h >= 10);
  const joint = (x, y) => thin.some(e => Math.abs(e.q.x - x) <= 4 && Math.abs(e.q.y - y) <= e.h + 5);
  const raw = []; let edges = 0;
  // the look on each side = the mean of up to 4 cells of the row (a chess or striped texture averages out; a material change does not)
  const run = (c, d) => { const out = []; for (let k = 0; k < 4; k++) { const q = at.get(Math.round(c.x + d * 30 * k) + "," + Math.round(c.y)); if (!q) break; out.push(q); } return out; };
  const mean = l => [0, 1, 2].map(k => l.reduce((s, c) => s + c.lab[k], 0) / l.length);
  for (const c of r._cells) { const n = at.get(Math.round(c.x + 30) + "," + Math.round(c.y)); if (!n) continue; edges++;
    const A = run(c, -1), B = run(n, 1); if (A.length < 3 || B.length < 3) continue;
    let a = mean(A), b = mean(B), dE = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (dE < SEAM_DE) continue;
    // a seam is two LOOKS, and a look is its channels: the same channels on both sides (a lit panel in its dark frame, a 3D face,
    // the texture's lines running across: ThroughHell v5.14 at 27.3 s) is one look's own geometry -- at one moment a channel has
    // one colour everywhere, so only different channels make a different look
    const chA = new Set(A.flatMap(q => [...q.chs])), chB = new Set(B.flatMap(q => [...q.chs]));
    const inter = [...chA].filter(k => chB.has(k)).length; if (inter / Math.max(1, new Set([...chA, ...chB]).size) >= 0.6) continue;
    // a seam holds over time: both sides at ONE moment, and still there a second before and after (cells are sampled at their own
    // second; a texture motion sweeping over a structure -- ThroughHell v5.14's 6 at 12.8 and 27.4 s: the same chess tile on both
    // sides, its pulse groups a beat apart -- reads as a jump at one moment only)
    let held = true;
    for (const k of [c.k - 1, c.k, c.k + 1]) { const re = l => l.map(q => q.k === k ? q : { ...q, lab: r._labAt(q, k) }), a2 = mean(re(A)), b2 = mean(re(B));
      if (Math.hypot(a2[0] - b2[0], a2[1] - b2[1], a2[2] - b2[2]) < SEAM_DE) { held = false; break; } }
    if (!held) continue;
    // and each side is one look: its own cells closer to their mean than the jump
    const spread = (l, m) => Math.max(...l.map(q => Math.hypot(q.lab[0] - m[0], q.lab[1] - m[1], q.lab[2] - m[2])));
    if (spread(A, a) > dE / 2 || spread(B, b) > dE / 2) continue;
    if (!joint(c.x + 15, c.y)) raw.push({ x: c.x + 15, y: c.y, t: +(Math.max(0, P.tOfX(c.x)) || 0).toFixed(1), dE: Math.round(dE) }); }
  // one seam = one column of raw edges; count columns
  const cols = [...new Set(raw.map(e => Math.round(e.x)))].sort((a, b) => a - b);
  return { raw, edges, cols };
}
// DARK SLOTS (Thumper v3.3 at 3%, Evgeni 2026-12-01: "those black wierd bricks ... on the structure"): in a dressed level, a block
// cell where GD's OWN black block is the topmost piece over 15% of it -- deco ordered under the block (layer, then order,
// as GD draws), or none there. slots(file) -> [{x, y, t, bare (%)}]
function slots(file, o = {}) {
  const r = o.pre || weak(file, o), P = r._P, cs = r._cells;
  // a dressed level (most cells covered); then a cell where GD's own black block is on top over 15% of it is a slot
  const dressed = cs.filter(c => c.bare < 0.05).length / Math.max(1, cs.length); if (dressed < 0.6) return [];
  return cs.filter(c => c.bare >= 0.15).map(c => ({ x: c.x, y: c.y, t: +(Math.max(0, P.tOfX(c.x)) || 0).toFixed(1), bare: Math.round(c.bare * 100) }));
}
module.exports = { weak, seams, slots, WEAK_L, SEAM_DE };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--") && !/^\d+$/.test(x)), wi = a.indexOf("--win");
  let bad = 0;
  for (const f of files) { const r = weak(f, { win: wi >= 0 ? +a[wi + 1] : 10 }); if (r.weak.length) bad++;
    if (a.includes("--slots")) { const z = slots(f, { pre: r }); console.log(`${z.length ? "SLOT" : "ok  "} ${f}: ${z.length} dark slot(s)`); for (const e of z.slice(0, 10)) console.log(`   x ${e.x} y ${e.y} (${e.t} s): GD's black block shows over ${e.bare}% of it`); continue; }
    if (a.includes("--seams")) { const z = seams(f, { pre: r }); console.log(`${z.cols.length ? "RAW " : "ok  "} ${f}: ${z.cols.length} raw material seam(s) (${z.raw.length} of ${z.edges} edges)`); for (const e of z.raw.slice(0, 8)) console.log(`   x ${e.x} y ${e.y} (${e.t} s): dE ${e.dE}, no joint`); continue; }
    if (a.includes("--json")) { console.log(JSON.stringify({ file: f, ...r })); continue; }
    console.log(`${r.weak.length ? "WEAK" : "ok  "} ${f}: ${r.cells} block cells, ${r.weak.length} of ${r.windows.length} windows read undressed (pattern < ${WEAK_L} L*)`);
    if (a.includes("--all")) for (const w of r.windows) console.log(`   blocks ${w.b0}-${w.b1} (${w.t} s): pattern ${w.median}  n ${w.n}${w.median < WEAK_L ? "  WEAK" : ""}`);
    else for (const w of r.weak.slice(0, 10)) console.log(`   blocks ${w.b0}-${w.b1} (${w.t} s): pattern ${w.median}`); }
  process.exit(bad ? 1 : 0);
}
