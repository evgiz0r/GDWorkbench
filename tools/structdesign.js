// node tools/structdesign.js list                    the structure designs and the 3D effects
// node tools/structdesign.js spec [--out specs/lab_struct_designs.json]   the gallery (then: node tools/make.js <it>)
// node tools/structdesign.js sheet                   print the connector sheet (every join a structure can have)
// interior(st, p, C, o): the inside of big structures (panels, rivets, lamps), on in dress() unless o.interior === false
//
// BLOCK DESIGNS ON WHOLE STRUCTURES (DECOART.md "Structure designs"; Evgeni 2026-11-26: "extending to bigger structures. i
// think in GD they make some 1 mega structure that contains all possible connectors corners and 3 in a row [...] the point
// of it is to have that second layering proper on any connection of any structure", "and ability to extend structures",
// "3d effects for the blocks").
// A single-block design (tools/blockdesigns.js) frames every block; on a row of three that is three boxes. Here a design is
// a stack of layers that follow the STRUCTURE's outline: each layer is the structure's shape inset by d units, so the
// outline, the inline and the inner base run round the outside of the whole shape, turn at its outer corners and notch
// at its inner (concave) corners; nothing is drawn where two blocks meet. A cell is cut 3 x 3 at d and 30 - d: the middle
// is always in, a side piece is in when the neighbour on that side is a block, a corner piece when both sides and the
// diagonal are; the pieces are merged into as few stretched squares (211) as possible.
//   dress(blocks, design, C, o)  -> deco objects for every structure among `blocks` ({x, y} block centres, any grid offset)
//   region(S, d)                 -> the shape inset by d as rectangles; edges(S, side) the open sides; corners(S)
//   extend(rows, w, h)           -> a structure map stretched to w x h: its repeated lines grow, corners, caps and
//                                   single features keep their size: "the ability to extend structures"
//   SHEET                        -> the connector sheet: single, row of 3, column, L, T, plus, 2x2, 3x3, ring with a hole,
//                                   U, stairs (diagonal touches), a bridge: a design that looks right on it looks right anywhere
//   EFFECTS                      -> 3D for the blocks: depth (pushed back up-right), bevel (lit top-left, dark bottom-right
//                                   inside the edge), long depth, depth + bevel
// SLOPES (Evgeni: "you have also triangle shape ( half of the block , 2 ways )?"): a 1338 half block is a cell of kind
// br (as placed: rising to the right), bl (flipX: rising to the left), tr / tl (flipY: hanging from a ceiling); the name is
// the corner of its right angle. It joins its neighbours only along its two legs; every layer insets its slanted side
// by d too (a smaller 693 triangle), so outline, inline and base turn up the slope; glow and bevel follow the slant.
// Map letters: '/' br, '\\' bl, '7' tr, 'r' tl.
// Layers: like the single designs (base T1 zo 4, inside 5-6, inline 7, outline 8); depth and shadow behind on B1.
"use strict";
const K = require("./scenekit.js"), B = require("./blockdesigns.js");
const LW = 2.4, IW = 1.8;

// ---- the shape ----
const key = (c, r) => c + "," + r;
// slope kinds: the right angle's corner. GD flips first, then turns clockwise by rot
const ROTCW = { br: "bl", bl: "tl", tl: "tr", tr: "br" }, CHAR = { "/": "br", "\\": "bl", "7": "tr", "r": "tl" };
function slopeKind(b) { let k = (b.flipY ? "t" : "b") + (b.flipX ? "l" : "r"); for (let n = Math.round((((b.rot || 0) % 360) + 360) % 360 / 90); n > 0; n--) k = ROTCW[k]; return k; }
const kindOf = (S, c, r) => (S.kind && S.kind.get(key(c, r))) || "#";
const OPP = { N: "S", S: "N", E: "W", W: "E" };
// does cell (c, r) close its `side` with a full edge? a square always, a slope along its two legs
const presents = (S, c, r, side) => { if (!S.has(key(c, r))) return false; const k = kindOf(S, c, r);
  return k === "#" || side === (k[0] === "b" ? "S" : "N") || side === (k[1] === "r" ? "E" : "W"); };
// does cell (c, r) fill the area at its corner `corner` (br, bl, tr, tl)? a square, or a slope's right angle
const covers = (S, c, r, corner) => S.has(key(c, r)) && (kindOf(S, c, r) === "#" || kindOf(S, c, r) === corner);
const isSq = (S, c, r) => S.has(key(c, r)) && kindOf(S, c, r) === "#";
// blocks (centres) -> structures: cells on the blocks' own grid, joined when they share a side or a corner
function structures(blocks) {
  if (!blocks.length) return [];
  const ox = ((blocks[0].x - 15) % 30 + 30) % 30, oy = ((blocks[0].y - 15) % 30 + 30) % 30, all = new Map();
  const kinds = new Map();
  for (const b of blocks) { const c = Math.round((b.x - 15 - ox) / 30), r = Math.round((b.y - 15 - oy) / 30); all.set(key(c, r), [c, r]); if (b.id === 1338) kinds.set(key(c, r), slopeKind(b)); }
  const seen = new Set(), out = [];
  for (const [k0] of all) {
    if (seen.has(k0)) continue;
    const S = new Set(), st = [k0]; seen.add(k0);
    while (st.length) { const k = st.pop(); S.add(k); const [c, r] = all.get(k);
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { const n = key(c + dc, r + dr); if (all.has(n) && !seen.has(n)) { seen.add(n); st.push(n); } } }
    S.kind = new Map([...kinds].filter(([k]) => S.has(k)));
    out.push({ S, ox, oy });
  }
  return out;
}
const has = (S, c, r) => S.has(key(c, r));
const cellsOf = S => [...S].map(k => k.split(",").map(Number));
// merge rectangles [x0, y0, x1, y1]: along rows, then along columns
function merge(R) {
  const eq = (a, b) => Math.abs(a - b) < 1e-6;
  const pass = (list, h) => {
    list.sort(h ? (a, b) => a[1] - b[1] || a[3] - b[3] || a[0] - b[0] : (a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
    const out = [];
    for (const r of list) { const p = out[out.length - 1];
      if (p && (h ? eq(p[1], r[1]) && eq(p[3], r[3]) && eq(p[2], r[0]) : eq(p[0], r[0]) && eq(p[2], r[2]) && eq(p[3], r[1]))) { if (h) p[2] = r[2]; else p[3] = r[3]; }
      else out.push(r.slice()); }
    return out;
  };
  return pass(pass(R, true), false);
}
// the shape inset by d (0 <= d < 15), in units relative to cell (0,0)'s bottom-left corner
function region(S, d) {
  const R = [];
  for (const [c, r] of cellsOf(S)) {
    if (kindOf(S, c, r) !== "#") continue;   // slopes: tris()
    const n = presents(S, c, r + 1, "S"), s = presents(S, c, r - 1, "N"), e = presents(S, c + 1, r, "W"), w = presents(S, c - 1, r, "E");
    const X = [0, d, 30 - d, 30];
    // a corner piece: both sides and the diagonal fill the area round that corner point
    const cor = (dx, dy) => { const h = dy > 0 ? "b" : "t", v = dx > 0 ? "l" : "r";   // the corner of each neighbour that touches ours
      return covers(S, c + dx, r + dy, h + v) && covers(S, c + dx, r, (dy > 0 ? "t" : "b") + v) && covers(S, c, r + dy, h + (dx > 0 ? "r" : "l")); };
    // sub-cell (i, j): i 0 left .. 2 right, j 0 bottom .. 2 top
    const inc = [[w && s && cor(-1, -1), s, e && s && cor(1, -1)], [w, true, e], [w && n && cor(-1, 1), n, e && n && cor(1, 1)]];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++)
      if (inc[j][i] && X[i + 1] > X[i] && X[j + 1] > X[j]) R.push([c * 30 + X[i], r * 30 + X[j], c * 30 + X[i + 1], r * 30 + X[j + 1]]);
  }
  return merge(R);
}
// the slopes inset by d: one right triangle per slope cell {x, y (centre), L (leg), flipX, flipY, kind}; a leg that
// meets a neighbour is not inset (the layer runs on into the neighbour), the slanted side always is
function tris(S, d) {
  const out = [];
  for (const [c, r] of cellsOf(S)) {
    const k = kindOf(S, c, r); if (k === "#") continue;
    const H = k[0] === "b" ? "S" : "N", V = k[1] === "r" ? "E" : "W";
    const dH = presents(S, c, r + (H === "N" ? 1 : -1), OPP[H]) ? 0 : d, dV = presents(S, c + (V === "E" ? 1 : -1), r, OPP[V]) ? 0 : d;
    const L = 30 - dH - dV - d * Math.SQRT2; if (L < 0.6) continue;
    let cx = 30 - dV - L / 2, cy = dH + L / 2;   // worked out for br, then mirrored
    if (k[1] === "l") cx = 30 - cx; if (k[0] === "t") cy = 30 - cy;
    out.push({ x: c * 30 + cx, y: r * 30 + cy, L, flipX: k[1] === "l", flipY: k[0] === "t", kind: k });
  }
  // where a slant runs on past a square's corner (a ramp's slope meeting the block under the next slope), the square's
  // corner piece is out (region) but the part of it under the slant is in: a small triangle there, so no step shows
  if (d > 0) for (const [c, r] of cellsOf(S)) {
    if (kindOf(S, c, r) !== "#") continue;
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const ex = presents(S, c + sx, r, sx > 0 ? "W" : "E"), ey = presents(S, c, r + sy, sy > 0 ? "S" : "N");
      const tx = (sy > 0 ? "b" : "t") + (sx > 0 ? "l" : "r");   // the diagonal's corner that touches ours
      if (!ex || !ey || covers(S, c + sx, r + sy, tx)) continue;
      const slantX = kindOf(S, c + sx, r) !== "#" && !covers(S, c + sx, r, (sy > 0 ? "t" : "b") + (sx > 0 ? "l" : "r"));
      const slantY = kindOf(S, c, r + sy) !== "#" && !covers(S, c, r + sy, (sy > 0 ? "b" : "t") + (sx > 0 ? "r" : "l"));
      if (!slantX && !slantY) continue;
      const X = c * 30 + (sx > 0 ? 30 : 0), Y = r * 30 + (sy > 0 ? 30 : 0), L = d * (2 - Math.SQRT2), k = (sy > 0 ? "b" : "t") + (sx > 0 ? "l" : "r");
      out.push({ x: X - sx * d + sx * L / 2, y: Y - sy * d + sy * L / 2, L, flipX: k[1] === "l", flipY: k[0] === "t", kind: k });
    }
  }
  return out;
}
// the slanted sides: per slope its middle point, the inward normal, the turn of a strip along it and where it faces
function hyps(S) {
  return cellsOf(S).filter(([c, r]) => kindOf(S, c, r) !== "#").map(([c, r]) => { const k = kindOf(S, c, r);
    const nx = (k[1] === "r" ? 1 : -1) / Math.SQRT2, ny = (k[0] === "b" ? -1 : 1) / Math.SQRT2;
    return { c, r, kind: k, mx: c * 30 + 15, my: r * 30 + 15, nx, ny, rot: k === "br" || k === "tl" ? -45 : 45, up: k[0] === "b", left: k[1] === "r" }; });
}
// the open sides as strips w wide inside the edge (side: "N" "S" "E" "W"); a slope's open legs count, its slant does not (hyps)
function edges(S, side, w) {
  const R = [];
  for (const [c, r] of cellsOf(S)) {
    const x = c * 30, y = r * 30, k = kindOf(S, c, r);
    const mine = sd => k === "#" || sd === (k[0] === "b" ? "S" : "N") || sd === (k[1] === "r" ? "E" : "W");
    if (side === "N" && mine("N") && !presents(S, c, r + 1, "S")) R.push([x, y + 30 - w, x + 30, y + 30]);
    if (side === "S" && mine("S") && !presents(S, c, r - 1, "N")) R.push([x, y, x + 30, y + w]);
    if (side === "E" && mine("E") && !presents(S, c + 1, r, "W")) R.push([x + 30 - w, y, x + 30, y + 30]);
    if (side === "W" && mine("W") && !presents(S, c - 1, r, "E")) R.push([x, y, x + w, y + 30]);
  }
  return merge(R);
}
// outer and inner corners: {x, y (the corner point), dx, dy (towards the inside along x and y), inner}
function corners(S) {
  const out = [];
  for (const [c, r] of cellsOf(S)) for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    if (kindOf(S, c, r) !== "#") continue;
    const hx = presents(S, c + sx, r, sx > 0 ? "W" : "E"), hy = presents(S, c, r + sy, sy > 0 ? "S" : "N");
    const hd = covers(S, c + sx, r + sy, (sy > 0 ? "b" : "t") + (sx > 0 ? "l" : "r"));
    const x = c * 30 + (sx > 0 ? 30 : 0), y = r * 30 + (sy > 0 ? 30 : 0);
    if (!hx && !hy) out.push({ x, y, dx: -sx, dy: -sy, inner: false });
    else if (hx && hy && !hd) out.push({ x, y, dx: sx, dy: sy, inner: true });   // a notch: the open quarter is diagonal
  }
  return out;
}

// ---- drawing ----
function painter(st, C, o = {}) {
  const out = [], X0 = st.ox, Y0 = st.oy;
  // every piece grows by a hair (0.3 units) so pieces that meet overlap: abutting squares show a seam in the game's render
  const rect = (q, role, zo, extra = {}) => out.push(K.obj(211, X0 + (q[0] + q[2]) / 2, Y0 + (q[1] + q[3]) / 2,
    Object.assign({ ch: C[role], z: "T1", zo, sx: (q[2] - q[0] + 0.3) / 30, sy: (q[3] - q[1] + 0.3) / 30, groups: o.groups }, extra)));
  // a slope's layer: the 693 right triangle (its right angle at the bottom right as placed), mirrored like the slope
  const tri = (t, role, zo, extra = {}, dx = 0, dy = 0) => out.push(K.obj(693, X0 + t.x + dx, Y0 + t.y + dy,
    Object.assign({ ch: C[role], z: "T1", zo, s: (t.L + 0.3) / 30, flipX: t.flipX, flipY: t.flipY, groups: o.groups }, extra)));
  const fill = (d, role, zo, extra) => { region(st.S, d).forEach(q => rect(q, role, zo, extra)); tris(st.S, d).forEach(t => tri(t, role, zo, extra)); };
  // a strip along a slope's slant, from inset a to inset b
  // a slope of several cells is ONE run: the strip runs on to the next slant where the slope goes on, and is cut short
  // (for the corner) only at the run's ends (Evgeni 2026-11-30, ash wastes: "not all structure is covered. slopes are always
  // problematic" -- each cell's strip stopped short, so every joint along the slope showed a dark notch)
  const HY = hyps(st.S), onAt = (h, sg) => { const tx = -h.ny * sg, ty = h.nx * sg;
    return HY.some(g => g !== h && Math.abs(g.rot - h.rot) < 1 && Math.abs(g.mx - (h.mx + tx * 30 * Math.SQRT2)) < 2 && Math.abs(g.my - (h.my + ty * 30 * Math.SQRT2)) < 2); };
  // a slant's end meets a flat edge when the cell past its corner (along the slant, a little in) is body: then the line runs
// to the corner and meets the flat line ("a gap in the white and brown lines" at both ends of a ramp, Evgeni 2026-11-30)
const flatAt = (h, sg) => { const tx = -h.ny * sg, ty = h.nx * sg, d = 15 * Math.SQRT2 + 4; return st.S.has(key(Math.floor((h.mx + tx * d - h.nx * 6) / 30), Math.floor((h.my + ty * d - h.ny * 6) / 30))); };
const slant = (h, a, b, role, zo, extra = {}) => { const m = (a + b) / 2, cut = b + LW, end = sg => onAt(h, sg) ? 0 : flatAt(h, sg) ? -(b - a) * 0.4 : cut, c0 = end(-1), c1 = end(1);
    const len = Math.max(0.1, 30 * Math.SQRT2 - c0 - c1), sh = (c0 - c1) / 2, tx = -h.ny, ty = h.nx;
    out.push(K.obj(211, X0 + h.mx + h.nx * m + tx * sh, Y0 + h.my + h.ny * m + ty * sh, Object.assign({ ch: C[role], z: "T1", zo, sx: len / 30, sy: (b - a) / 30, rot: h.rot, groups: o.groups }, extra))); };
  return { out, rect, tri, fill, slant, X0, Y0, groups: o.groups, opts: o };
}
// cells for a motif: the inside cells (blocks on all four sides), else the square blocks of a thin shape; placed SYMMETRICALLY
// along each run (Evgeni 2026-11-30, a bone slab with its one skull at the left end: "if we have a pattern put it symmetrically
// in the middle or spread (all blocks / some (on bigger structures))"): a short run gets one motif in its middle (between two
// blocks when it is even), a longer one an evenly spread set mirrored about its middle. Cells may be half cells ([c + 0.5, r]).
function spread(n, gap) {
  const m = Math.max(1, Math.round(n / gap)), out = [];
  for (let i = 0; i < m; i++) { const mid = (n - 1) / 2;
    if (m % 2 && i === (m - 1) / 2) { out.push(mid); continue; }
    const x = (i + 0.5) * n / m - 0.5, j = i < m / 2 ? Math.round(x) : n - 1 - Math.round((m - 1 - i + 0.5) * n / m - 0.5);
    out.push(j); }
  return [...new Set(out)];
}
function runsOf(cells) {   // maximal horizontal runs, then the single cells joined into vertical runs
  const key = (c, r) => c + "," + r, has = new Set(cells.map(([c, r]) => key(c, r))), runs = [], single = [];
  for (const [c, r] of cells) { if (has.has(key(c - 1, r))) continue; let n = 1; while (has.has(key(c + n, r))) n++;
    if (n > 1) runs.push({ c, r, n, dir: 0 }); else single.push([c, r]); }
  const sh = new Set(single.map(([c, r]) => key(c, r)));
  for (const [c, r] of single) { if (sh.has(key(c, r + 1))) continue; let n = 1; while (sh.has(key(c, r - n))) n++; runs.push({ c, r: r - n + 1, n, dir: 1 }); }
  return runs;
}
function motifCells(S) {
  const cs = cellsOf(S).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const inside = cs.filter(([c, r]) => isSq(S, c, r) && isSq(S, c + 1, r) && isSq(S, c - 1, r) && isSq(S, c, r + 1) && isSq(S, c, r - 1));
  const base = inside.length ? inside : cs.filter(([c, r]) => isSq(S, c, r)), gap = inside.length ? 2 : 3, out = [];
  for (const q of runsOf(base)) for (const k of spread(q.n, gap)) out.push(q.dir ? [q.c, q.r + k] : [q.c + k, q.r]);
  return out;
}
const topGlow = (st, p, C, h = 12) => {
  edges(st.S, "N", h).forEach(q => p.out.push(K.obj(1293, p.X0 + (q[0] + q[2]) / 2, p.Y0 + (q[1] + q[3]) / 2,
    { ch: C.glow, z: "T1", zo: 6, sx: (q[2] - q[0]) / 15, sy: h / 30, flipY: true })));
  // up a floor slope: the glow turned with the slant, bright side out
  for (const s of hyps(st.S)) if (s.up) p.out.push(K.obj(1293, p.X0 + s.mx + s.nx * h / 2, p.Y0 + s.my + s.ny * h / 2,
    { ch: C.glow, z: "T1", zo: 6, sx: (30 * Math.SQRT2 - h) / 15, sy: h / 30, flipY: true, rot: s.rot }));
};
const MOTIFS = {
  // above every body layer (the fills go up to zo 8)
  diamond: (k, cx, cy) => { k.put(211, cx, cy, "deep", 9, { s: 0.55, rot: 45 }); k.put(211, cx, cy, "hi", 10, { s: 0.3, rot: 45 }); },
  eye: (k, cx, cy) => B.pixels(k, cx, cy, B.DRAWN.eye, 9, 20), flame: (k, cx, cy) => B.pixels(k, cx, cy, B.DRAWN.flame, 9, 20),
  skull: (k, cx, cy) => B.pixels(k, cx, cy, B.DRAWN.skull, 9, 20), key: (k, cx, cy) => B.pixels(k, cx, cy, B.DRAWN.key, 9, 20),
};
// the pattern's pieces join the texture's motion groups (o.texGroup: x -> group; structdeco's one per block column), so a
// scene can move the whole pattern -- the texture AND a design's drawn motifs (Evgeni 2026-11-30 on the bone crypt: "no
// movement on ground": its floor is mostly skulls / flames / eyes, which were left out of the groups)
function texTag(objs, o) { if (!o || !o.texGroup) return;
  for (const q of objs) { const g = o.texGroup(q); if (g == null) continue; const P = q.props || (q.props = {}); const add = [].concat(g).join(".");
    P[57] = P[57] ? P[57] + "." + add : add; } }
// ONE motif for every structure of a section (Evgeni 2026-12-02, deco workbook: "there is that one odd one with an eye.
// sections should be somewhat consistent without odd ones"; "all/most strucurtes have to be similar"): the cells used to cycle
// eye / flame / skull / key, so a small structure showed one lone eye. opts.motif = a name or an index (structdeco passes the
// section's index), the same for every structure dressed in that section.
function motifs(st, p, C, names) {
  const m = (p.opts || {}).motif, nm = typeof m === "string" && MOTIFS[m] ? m : names[(((m | 0) % names.length) + names.length) % names.length];
  motifCells(st.S).forEach(([c, r]) => { const cx = p.X0 + c * 30 + 15, cy = p.Y0 + r * 30 + 15, k = B.kit(cx, cy, C);
    MOTIFS[nm](k, cx, cy); texTag(k.out, p.opts); p.out.push(...k.out); });
}

// the designs Evgeni liked as single blocks (knowledge/design_votes.json), rebuilt to follow the structure
const DESIGNS = {
  outline: { note: "a body and a bright edge round the whole shape", draw(st, p, C) { p.fill(0, "line", 8); p.fill(LW, "base", 8); } },
  layered: { note: "outline, a dark inline under it, a glow inside the top edges", draw(st, p, C) {
    p.fill(0, "line", 4); p.fill(LW, "base", 4); topGlow(st, p, C); p.fill(6, "inline", 7); p.fill(6 + IW, "base", 7); } },
  "inner base": { note: "a second base, colours swapped, inset all round the shape", draw(st, p, C) {
    p.fill(0, "line", 4); p.fill(LW, "deep", 4); p.fill(7, "inline", 7); p.fill(7 + 1.2, "inner", 7); } },
  "nested frames": { note: "rings stepping inward, each dimmer, following every corner", draw(st, p, C) {
    p.fill(0, "line", 4); p.fill(LW, "deep", 4); p.fill(6, "line", 6, { hsv: "0a1a0.6a0a0" }); p.fill(7.6, "deep", 6);
    p.fill(11, "line", 7, { hsv: "0a1a0.35a0a0" }); p.fill(12.4, "deep", 7); } },
  "corner brackets": { note: "bright L pieces on every outer corner, small ones in the inner corners", draw(st, p, C) {
    p.fill(0, "base", 4); p.fill(5, "inline", 7); p.fill(5 + IW, "base", 7);
    for (const k of corners(st.S)) { const L = k.inner ? 6 : 9, w = 2.4;
      // outer: the L lies inside along both edges; inner (a notch): along the two edges that meet there, on their inside
      const a = k.inner ? [k.x, k.y, k.x + k.dx * L, k.y - k.dy * w] : [k.x, k.y, k.x + k.dx * L, k.y + k.dy * w];
      const b = k.inner ? [k.x, k.y, k.x - k.dx * w, k.y + k.dy * L] : [k.x, k.y, k.x + k.dx * w, k.y + k.dy * L];
      for (const q of [a, b]) p.rect([Math.min(q[0], q[2]), Math.min(q[1], q[3]), Math.max(q[0], q[2]), Math.max(q[1], q[3])], k.inner ? "hi" : "line", 8); } } },
  "inner diamond": { free: true, note: "the layered body with a turned square in the inside blocks", draw(st, p, C) {
    DESIGNS.layered.draw(st, p, C); motifs(st, p, C, ["diamond"]); } },
  // free: its motifs want the block's face to themselves (Evgeni 2026-11-30: "such patterns usually want to be on a free
  // space without other things running over them"), so dress() leaves out the bevel's light / dark bands on it
  drawn: { free: true, note: "the inner base with little drawings in the inside blocks: eye, flame, skull, key", draw(st, p, C) {
    p.fill(0, "line", 4); p.fill(LW, "deep", 4); motifs(st, p, C, ["flame", "skull", "key", "eye"]); } },
};
// 3D for the blocks (an effect on top of any design)
// the side face is the body darkened (the palette's shadow role nearly vanishes on a dark sky), with a dim rim on its
// outer edge so it reads as a face, not a smudge; the diagonal joins at the two outer corners are right triangles (693)
// Evgeni 2026-11-27 (hellgate): "the 3d effect seems a bit off, like we dont have a side, but rather just the opposite and
// we see a hollow object, the 3d side should also have our theming": the back copy's dim rim read as a second outline
// floating behind, not as a side. Now the far edge carries the theme's own edge line (the line colour, as wide as the
// front's, a little dimmer), and at every corner where the side turns, the edge that joins front to back is drawn in the
// same line colour, so the side reads as a solid face of the same material
// HANGING LEGS GET NO 3D (Evgeni 2026-11-27, hellgate kit col 24: "no 3d for hanging from bottom piece"): a narrow part
// (rows 1-2 cells wide) hanging below the structure's lowest wide row is drawn flat; the body keeps its side face
// ... REVERSED as the default (Evgeni 2026-11-28, hellgate theme mark: "some blocks miss the 3d effect. its wierd if its for
// just some and not for all. but need to be careul not to show 'wrong views'"): a leg is swept like the body, so it shows only
// the faces a real block there would show (its right side; its top is under the body); st.flatLegs = the old flat legs
function bodyOf(S) {
  const rows = new Map(); for (const k of S) { const r = +k.split(",")[1]; rows.set(r, (rows.get(r) || 0) + 1); }
  const wide = [...rows].filter(([, n]) => n >= 3).map(([r]) => r); if (!wide.length) return S;
  const low = Math.min(...wide), legRows = [...rows.keys()].filter(r => r < low);
  if (!legRows.length || legRows.some(r => rows.get(r) > 2)) return S;
  const B = new Set([...S].filter(k => +k.split(",")[1] >= low)); B.kind = S.kind; return B;
}
function depth(st, p, C, d, v) {
  if (st.flatLegs) st = Object.assign({}, st, { S: bodyOf(st.S) });
  const face = { z: "B1", hsv: `0a1a${v}a0a0` }, rim = { z: "B1", hsv: "0a1a0.8a0a0" };
  // SOLID SIDE (Evgeni 2026-11-27: "3d of the block itself feels hollow, like the front side is missing"): the back copy
  // with its own full outline read as an empty frame behind. Now the side is a sweep of the body (copies at a third, two
  // thirds and the full depth, no outline of their own), and the theme's line runs only along the far top and right
  // edges, where the side ends
  // DETAIL LEVEL (o.lod, structdeco's object budget; Evgeni 2026-12-09, GDLM 111 at 87.9k objects against GD's 40k): from lod 1
  // the side is ONE copy at the full depth and each lit face ONE strip as deep as the side, not three of each -- the faces
  // and the corner wedges cover the same ground, a third of the objects
  // From lod 5 the swept body is left out (behind the body and under the lit faces it shows only at inner corners opening up-right
  // and along slopes): a square at each such corner, the slopes' triangles kept
  const LOD = (p.opts && p.opts.lod) || 0, lite = LOD >= 1, sweep = lite ? [d] : [d / 3, (2 * d) / 3, d];
  for (const k of sweep) {
    if (LOD < 5) region(st.S, 0).forEach(q => p.rect([q[0] + k, q[1] + k, q[2] + k, q[3] + k], "base", 1, face));
    tris(st.S, 0).forEach(t => p.tri(t, "base", 1, face, k, k)); }
  if (LOD >= 5) for (const k of corners(st.S)) if (k.inner && k.dx > 0 && k.dy > 0) p.rect([k.x, k.y, k.x + d, k.y + d], "inner", 1, { z: "B1", hsv: `0a1a${(0.55 + 0.1 * v).toFixed(2)}a0a0` });
  // LIT SIDES (Evgeni 2026-11-27 23:48: "the 3d feels like it has the front and back, but not the sides"): the sweep alone
  // came out nearly as dark as the body, so the top and right faces read as a gap between two outlines. Now the top face is
  // lit (brighter than the body) and the right face is a mid shade, strips stacked along each edge
  // LIT IN THE ACCENT, NOT THE BODY (Evgeni 2026-11-28, hellgate: "some objects dont have the 3d", "missing 3d ... looks like
  // a hole"): the faces were the body's own colour a little brighter (fire: 92,24,22 -> ~97,25,23), so against a dark sky
  // they vanished and only the far rim line showed, floating. Now they take the palette's light accent ("inner") dimmed:
  // the top face clearly lit, the right face a darker step of it -- a warm 3D in fire, a cold one in ice. The bigger cause
  // was the viewer's no-art renderer drawing back deco in file order (a B5 backdrop over these B1 faces): fixed, and
  // tests/zorder_deco.js catches it
  const top = { z: "B1", hsv: `0a1a${(0.55 + 0.1 * v).toFixed(2)}a0a0` }, side = { z: "B1", hsv: `0a1a${(0.3 + 0.1 * v).toFixed(2)}a0a0` };
  for (const k of sweep) { const w = lite ? d + 0.5 : d / 3 + 0.5;
    edges(st.S, "E", w).forEach(q => p.rect([q[0] + k, q[1] + k, q[2] + k, q[3] + k], "inner", 1, side));
    edges(st.S, "N", w).forEach(q => p.rect([q[0] + k, q[1] + k, q[2] + k, q[3] + k], "inner", 1, top)); }
  // THE SIDES CARRY THE DESIGN (Evgeni 2026-11-28, Two Moons 46 s: "the 3d looks hollow again, with the sides not having
  // the pattern"): the lit faces were flat fills, so only the front had the theme's inline. Now each face has the inline
  // as a groove down its middle, the same dark line the front runs inside its edge; the groove of the right face and the
  // top face meet at the far corner, so it turns round the structure like the front's does. decogeom.js PLAIN3D flags a
  // lit face without one
  // detail level 7+ (structdeco's object budget): the lit faces alone -- no groove, no far rim, no joining edge at the corners
  const g = d / 2 + IW / 2, bare = LOD >= 7;
  if (!bare) {
  edges(st.S, "E", IW).forEach(q => p.rect([q[0] + g, q[1] + g, q[2] + g, q[3] + g], "inline", 3, { z: "B1", hsv: "0a1a0.9a0a0" }));
  edges(st.S, "N", IW).forEach(q => p.rect([q[0] + g, q[1] + g, q[2] + g, q[3] + g], "inline", 3, { z: "B1", hsv: "0a1a0.9a0a0" }));
  // the far rim ABOVE the lit faces and their groove (Evgeni 2026-11-30, a bone block: "the outline on the 3d is not
  // complete": on zo 0 the faces' outer strips covered most of it, so only the corner joins showed)
  edges(st.S, "N", LW).forEach(q => p.rect([q[0] + d, q[1] + d, q[2] + d, q[3] + d], "line", 4, rim));
  edges(st.S, "E", LW).forEach(q => p.rect([q[0] + d, q[1] + d, q[2] + d, q[3] + d], "line", 4, rim)); }
  for (const k of corners(st.S)) if (!k.inner && ((k.dx > 0 && k.dy < 0) || (k.dx < 0 && k.dy > 0))) {
    // the corner wedge in the colour of the lit face it ends (the right face at the bottom-right, the top face at the
    // top-left): in the body's dark shade it read as a dark notch under the side face, the bevel line hanging past it
    // (the joint sheet, theme hellgate cols 62 / 145 / 174 / 294 / 409, 2026-11-28)
    const wedge = k.dx > 0 ? side : top;
    p.out.push(K.obj(693, p.X0 + k.x + d / 2, p.Y0 + k.y + d / 2, { ch: C.inner, z: "B1", zo: 1, sx: d / 30, sy: d / 30, rot: k.dx > 0 ? 0 : 180, hsv: wedge.hsv }));
    // the joining edge, front corner to back corner (up-right: turned -45 degrees, GD turns clockwise)
    if (!bare) p.out.push(K.obj(211, p.X0 + k.x + d / 2, p.Y0 + k.y + d / 2, { ch: C.line, z: "B1", zo: 2, sx: (d * Math.SQRT2) / 30, sy: LW / 30, rot: 315, hsv: "0a1a0.8a0a0" }));
  }
}
const EFFECTS = {
  depth: { note: "the shape pushed back up-right: a darker side face with a dim rim, joined at the corners", draw(st, p, C) { depth(st, p, C, 7, 0.5); } },
  bevel: { note: "lit along the top and left edges, dark along the bottom and right, inside the outline", draw(st, p, C, w = 4) {
    edges(st.S, "N", LW + w).forEach(q => p.rect([q[0], q[1], q[2], q[3] - LW], "hi", 7, { hsv: "0a1a0.8a0a0" }));
    if (((p.opts && p.opts.lod) || 0) >= 7) return;   // detail level 7+: the lit top edge alone
    edges(st.S, "W", LW + w).forEach(q => p.rect([q[0] + LW, q[1], q[2], q[3]], "hi", 7, { hsv: "0a1a0.6a0a0" }));
    edges(st.S, "S", LW + w).forEach(q => p.rect([q[0], q[1] + LW, q[2], q[3]], "shadow", 7));
    edges(st.S, "E", LW + w).forEach(q => p.rect([q[0], q[1], q[2] - LW, q[3]], "shadow", 7));
    // a slant facing up is lit (more when it also faces left), one facing down is in shadow
    for (const h of hyps(st.S)) p.slant(h, LW, LW + w, h.up ? "hi" : "shadow", 7, h.up ? { hsv: h.left ? "0a1a0.8a0a0" : "0a1a0.6a0a0" } : {}); } },
  "long depth": { note: "a deep side face (twice as far back), darker: a heavy, solid look", draw(st, p, C) { depth(st, p, C, 14, 0.35); } },
  "depth + bevel": { note: "both", draw(st, p, C) { EFFECTS.depth.draw(st, p, C); EFFECTS.bevel.draw(st, p, C); } },
};
// ---- the inside of big structures ----
// Evgeni (2026-11-26, Hellgate with holders): "the big ones feel very empty inside". A design's layers sit near the
// edge (the deepest at ~15 units), so a structure 3+ blocks thick kept a flat body in the middle. INTERIOR, on by default
// in dress() for any design (o.interior: false = off), dresses the whole body of a BIG structure (one with a core: 3+
// cells whose 8 neighbours are all blocks, erode()); thin bars and small pieces stay as the design draws them:
//   panels   seams in a brick pattern (plates 3 x 2 blocks, every other row shifted by one), dark with a faint lit lip,
//            over the whole body and stopped 9 units short of an open side (inside the design's own layers); fixed to
//            the level grid, so structures side by side line up. A first try put the panels in a recessed core only:
//            that read as random dark holes in jagged shapes (slopes, steps), so the texture covers the whole body
//   rivets   a small lit dot where a vertical seam meets a horizontal one
//   lamps    a few soft lights deep inside (cells 2+ blocks from every side), one per ~5 plates: a lit slot with light
//            fading up and down from it (two 1293 gradients) on the design's glow channel
const erode = S => { const E = new Set(); for (const [c, r] of cellsOf(S)) { let ok = true;
  for (let dc = -1; dc <= 1 && ok; dc++) for (let dr = -1; dr <= 1; dr++) if (!isSq(S, c + dc, r + dr)) { ok = false; break; }
  if (ok) E.add(key(c, r)); } return E; };
const PW = 3, PH = 2, TRIM = 9, SW = 2.6;   // SW 1.4 -> 2.6 (Evgeni 2026-11-30: "the patterns on the structures are too soft, i dont see them at all")
const plate = (c, r) => { const row = Math.floor(r / PH); return Math.floor((c + (row % 2 ? 1 : 0) + 1000 * PW) / PW) + "," + row; };
// SHADE (Evgeni: "can we have small gradients in colors? or maybe some layers along the structure"), for big structures:
//   a layer      one more thin dim line following the whole outline at inset RING (inside the design's own layers)
//   a gradient   inside that line the body darkens downward, as if lit from above: a cell k cells below the top of its
//                column (the structure's surface above it) runs from SV(k) at its top to SV(k + 1) at its bottom -- a solid
//                fill of SV(k) with a 1293 gradient of SV(k + 1) over it, solid at the bottom -- so the rows join into one
//                smooth ramp, down to SVMIN
// A first try darkened by erosion levels (cells k blocks from every side): in Hellgate's jagged shapes it came out as dark
// blotches, so the ramp follows only the height below the surface.
const RING = 12, SV = k => Math.max(0.45, 1 - 0.13 * k);
function shade(st, p, C, o = {}) {
  const S = st.S, v = x => `0a1a${x.toFixed(3)}a0a0`, I = RING + 1.2;
  region(S, RING).forEach(q => p.rect(q, "line", 8, { hsv: "0a1a0.3a0a0" })); tris(S, RING).forEach(t => p.tri(t, "line", 8, { hsv: "0a1a0.3a0a0" }));
  region(S, I).forEach(q => p.rect(q, "base", 8));
  // a slope takes the ramp's shade at its height like the squares beside it (Evgeni 2026-11-27, hellgate col 122: "the
  // slopes have some different themeing than the blocks near them" -- they were the full base colour, lighter than the
  // shaded squares next to them): the mean of its cell's top and bottom value
  const kOf = (c, r) => { let k = 0; while (S.has(key(c, r + k + 1))) k++; return k; };
  // a slope cell's fill reaches its legs (inset only on the slant): with the legs inset too, the rings under it showed as a
  // dark triangle in every slope cell ("still some black places")
  for (const [c, r] of cellsOf(S)) { const kd = kindOf(S, c, r); if (kd === "#") continue; const L = 30 - 1.5 * Math.SQRT2;
    let cx = 30 - L / 2, cy = L / 2; if (kd[1] === "l") cx = 30 - cx; if (kd[0] === "t") cy = 30 - cy;
    const k = kOf(c, r); p.tri({ x: c * 30 + cx, y: r * 30 + cy, L, flipX: kd[1] === "l", flipY: kd[0] === "t", kind: kd }, "base", 9, { hsv: v((SV(k) + SV(k + 1)) / 2) }); }
  for (const q of region(S, I)) {
    // split the piece into cell rows; each row's k from the column at its middle (pieces are merged along rows first)
    // detail level 2+ (structdeco's budget): the shade steps every BAND rows, not every row (half / a third of the strips)
    const BAND = (o.lod || 0) >= 4 ? 99 : (o.lod || 0) >= 3 ? 4 : (o.lod || 0) >= 2 ? 2 : 1;
    for (let r = Math.floor(q[1] / 30); r * 30 < q[3]; r += BAND) {
      const y0 = Math.max(q[1], r * 30), y1 = Math.min(q[3], r * 30 + 30 * BAND); if (y1 - y0 < 0.5) continue;
      // columns inside the piece with the same k share one strip
      let c = Math.floor(q[0] / 30), x = q[0];
      while (x < q[2] - 0.5) {
        const depth = cc => { let k = 0; while (S.has(key(cc, r + k + 1))) k++; return k; };
        const k = depth(c); let c2 = c; while ((c2 + 1) * 30 < q[2] && depth(c2 + 1) === k) c2++;
        const x1 = Math.min(q[2], (c2 + 1) * 30), seg = [x, y0, x1, y1];
        {
          p.rect(seg, "base", 9, { hsv: v(SV(Math.max(0, k - Math.round((y1 - y0) / 30) + 1))) });   // a band: its top row's shade, the gradient to its bottom's
          p.out.push(K.obj(1293, p.X0 + (x + x1) / 2, p.Y0 + (y0 + y1) / 2, { ch: C.base, z: "T1", zo: 10, sx: (x1 - x) / 15, sy: (y1 - y0) / 30, hsv: v(SV(k + 1)), groups: o.groups }));
        }
        x = x1; c = c2 + 1;
      }
    }
  }
}
// TEXTURES for the inside of big structures, in place of the brick panels (Evgeni 2026-11-30: "all textures on the structure
// below is still simple bricks, i want different ones. radically different. diagonal patterns, smaller squares, outline and
// filled with shapes"). Each covers the cells whose 4 neighbours are body (so the design's own rim stays a frame round it),
// on the level grid so structures side by side line up:
//   tiles     a grid of 15-unit squares, every other one a shade darker (a checker), a lit dot at each crossing
//   diagonal  stripes rising to the right across the whole body, one per cell row, with a lit lip (5.5 wide, 1.5 lip: at 3.2
//             and 0.9 they read as a plain block, tools/blockpattern.js)
//   hatch     diagonal stripes both ways (a diamond lattice)
//   inlay     every other cell an outlined shape (diamond, ring, triangle) inlaid in the body, placed symmetrically
// (a floor's bottom row counts as inside: nothing is below it in view)
const inCells = (S, st) => cellsOf(S).filter(([c, r]) => isSq(S, c, r) && isSq(S, c + 1, r) && isSq(S, c - 1, r) && isSq(S, c, r + 1) && (isSq(S, c, r - 1) || (st && st.oy + r * 30 < -30)));
// the texture covers EVERY body cell (Evgeni 2026-11-30: "the pattern doesnt fully extend everywhere"): a stripe stays inside
// its own square cell (corner to corner), and in a slope cell only the half on the body side of the slant is drawn
function stripes(st, p, C, rot, zo) {
  const up = rot === 315;   // rising to the right
  for (const [c, r] of cellsOf(st.S)) { const k = kindOf(st.S, c, r); if (k === "#") continue;
    const rising = k === "br" || k === "tl"; if (rising === up) continue;   // parallel to the slant: it would lie on it
    const fx = k[1] === "r" ? 1 : -1, fy = k[0] === "b" ? -1 : 1, L = 15 * Math.SQRT2;   // towards the filled corner
    const cx = p.X0 + c * 30 + 15 + fx * 7.5, cy = p.Y0 + r * 30 + 15 + fy * 7.5;
    p.out.push(K.obj(211, cx, cy, { ch: C.inline, z: "T1", zo, sx: (L + 0.3) / 30, sy: 5.5 / 30, rot, groups: p.groups })); }
  for (const [c, r] of cellsOf(st.S).filter(([c, r]) => isSq(st.S, c, r))) { const cx = p.X0 + c * 30 + 15, cy = p.Y0 + r * 30 + 15;
    p.out.push(K.obj(211, cx, cy, { ch: C.inline, z: "T1", zo, sx: (30 * Math.SQRT2 + 0.6) / 30, sy: 5.5 / 30, rot, groups: p.groups }));
    p.out.push(K.obj(211, cx + (rot === 315 ? -2 : 2), cy + 2, { ch: C.hi, z: "T1", zo: zo + 1, sx: (30 * Math.SQRT2 + 0.6) / 30, sy: 1.5 / 30, rot, hsv: "0a1a0.35a0a0", groups: p.groups })); }
}
const TEXTURES = {
  tiles(st, p, C) {
    const cs = cellsOf(st.S).filter(([c, r]) => isSq(st.S, c, r)), H = [], V = [];
    for (const [c, r] of cs) { const x = c * 30, y = r * 30;
      for (const [i, j] of [[0, 0], [1, 1]]) p.rect([x + i * 15, y + j * 15, x + i * 15 + 15, y + j * 15 + 15], "base", 11, { hsv: "0a1a0.78a0a0" });
      for (const k of [0, 15]) { H.push([x, y + k - 0.9, x + 30, y + k + 0.9]); V.push([x + k - 0.9, y, x + k + 0.9, y + 30]); } }
    // slope cells: the checker square in the filled corner, and the grid lines from the cell's legs to its centre
    for (const [c, r] of cellsOf(st.S)) { const kd = kindOf(st.S, c, r); if (kd === "#") continue; const x = c * 30, y = r * 30;
      const i = kd[1] === "r" ? 1 : 0, j = kd[0] === "b" ? 0 : 1;
      if (i === j) p.rect([x + i * 15, y + j * 15, x + i * 15 + 15, y + j * 15 + 15], "base", 11, { hsv: "0a1a0.78a0a0" });
      H.push([x + i * 15, y + j * 30 - 0.9, x + i * 15 + 15, y + j * 30 + 0.9], [x + i * 15, y + 15 - 0.9, x + i * 15 + 15, y + 15 + 0.9]);
      V.push([x + i * 30 - 0.9, y + j * 15, x + i * 30 + 0.9, y + j * 15 + 15], [x + 15 - 0.9, y + j * 15, x + 15 + 0.9, y + j * 15 + 15]); }
    merge(H).forEach(q => p.rect(q, "inline", 12)); merge(V).forEach(q => p.rect(q, "inline", 12));
    for (const [c, r] of cs) p.rect([c * 30 + 15 - 1.4, r * 30 + 15 - 1.4, c * 30 + 15 + 1.4, r * 30 + 15 + 1.4], "hi", 13, { hsv: "0a1a0.6a0a0" });
  },
  diagonal(st, p, C) { stripes(st, p, C, 315, 11); },
  hatch(st, p, C) { stripes(st, p, C, 315, 11); stripes(st, p, C, 45, 11); },
  inlay(st, p, C, o) {
    const shapes = o.shapes || ["diamond", "ring", "tri"], cs = cellsOf(st.S).filter(([c, r]) => isSq(st.S, c, r) && ((c + r) % 2 + 2) % 2 === 0);
    cs.forEach(([c, r]) => { const cx = p.X0 + c * 30 + 15, cy = p.Y0 + r * 30 + 15, sh = shapes[((Math.abs(c) >> 1) + Math.abs(r)) % shapes.length], g = p.groups;
      if (sh === "diamond") { p.out.push(K.obj(211, cx, cy, { ch: C.inline, z: "T1", zo: 11, sx: 0.52, sy: 0.52, rot: 45, groups: g }), K.obj(211, cx, cy, { ch: C.hi, z: "T1", zo: 12, sx: 0.36, sy: 0.36, rot: 45, hsv: "0a1a0.55a0a0", groups: g }), K.obj(211, cx, cy, { ch: C.base, z: "T1", zo: 13, sx: 0.22, sy: 0.22, rot: 45, groups: g })); }
      else if (sh === "ring") { p.out.push(K.obj(1764, cx, cy, { ch: C.inline, z: "T1", zo: 11, sx: 2.6, sy: 2.6, groups: g }), K.obj(1764, cx, cy, { ch: C.hi, z: "T1", zo: 12, sx: 2.0, sy: 2.0, hsv: "0a1a0.55a0a0", groups: g }), K.obj(1764, cx, cy, { ch: C.base, z: "T1", zo: 13, sx: 1.3, sy: 1.3, groups: g })); }
      else { for (const [s, ch, zo, hsv] of [[0.62, C.inline, 11], [0.44, C.hi, 12, "0a1a0.55a0a0"], [0.26, C.base, 13]]) {
          p.out.push(K.obj(693, cx + 4.5 * s, cy - 4.5 * s, Object.assign({ ch, z: "T1", zo, sx: s, sy: s, rot: 315, groups: g }, hsv ? { hsv } : {}))); } } });
  },
};
function interior(st, p, C, o = {}) {
  const S = st.S, S1 = erode(S); if (S1.size < (o.minCore || 3)) return 0;
  const n0 = p.out.length, sq = (c, r) => isSq(S, c, r), lod = o.lod || 0;
  // detail level 2+ (structdeco's object budget): plates twice as long and tall (a quarter of the seams); 3+: no lit edge beside
  // each seam and no studs where seams meet
  const pw = lod >= 2 ? 2 * PW : PW, ph = lod >= 2 ? 2 * PH : PH, plate = (c, r) => { const row = Math.floor(r / ph); return Math.floor((c + (row % 2 ? Math.ceil(pw / 3) : 0) + 1000 * pw) / pw) + "," + row; };
  // detail level 5+ (structdeco's object budget): the inside is one flat fill in the base colour, a few merged pieces -- it still
  // covers the body, so tools/thin.js can hollow the blocks under it
  if (lod >= 5) { region(S, RING + 1.2).forEach(q => p.rect(q, "base", 8)); return p.out.length - n0; }
  if (o.shade !== false) shade(st, p, C, o);
  if (o.texture && o.texture !== "panels" && TEXTURES[o.texture]) { const n1 = p.out.length; TEXTURES[o.texture](st, p, C, o);
    // o.texGroup(piece) -> the group(s) the texture's pieces join (structdeco: pattern groups by cell), so a scene can move the pattern
    // itself (Evgeni 2026-11-30: "an effect on the structures as well (dancing / moving / updown / pulsing / textures moving)")
    texTag(p.out.slice(n1), o);
    return p.out.length - n0; }
  if (lod >= 4) return p.out.length - n0;   // detail level 4+: the shade alone (one band a piece), no seams or lamps
  // a seam end: runs on when the cells past it on both sides are body, else stops TRIM short of the side
  const H = [], V = [], ends = [];
  for (const [c, r] of cellsOf(S)) {
    if (!sq(c, r)) continue;
    if (sq(c, r + 1) && plate(c, r) !== plate(c, r + 1)) { const y = r * 30 + 30;
      H.push([c * 30 + (sq(c - 1, r) && sq(c - 1, r + 1) ? 0 : TRIM), y - SW / 2, c * 30 + 30 - (sq(c + 1, r) && sq(c + 1, r + 1) ? 0 : TRIM), y + SW / 2]); }
    if (sq(c + 1, r) && plate(c, r) !== plate(c + 1, r)) { const x = c * 30 + 30;
      V.push([x - SW / 2, r * 30 + (sq(c, r - 1) && sq(c + 1, r - 1) ? 0 : TRIM), x + SW / 2, r * 30 + 30 - (sq(c, r + 1) && sq(c + 1, r + 1) ? 0 : TRIM)]);
      ends.push([x, r * 30], [x, r * 30 + 30]); }
  }
  const HM = merge(H), VM = merge(V);
  HM.forEach(q => { p.rect(q, "inline", 11, { hsv: "0a1a1a0a0" }); if (lod < 3) p.rect([q[0], q[1] - 1, q[2], q[1]], "hi", 11, { hsv: "0a1a0.3a0a0" }); });
  VM.forEach(q => { p.rect(q, "inline", 11); if (lod < 3) p.rect([q[2], q[1], q[2] + 1, q[3]], "hi", 11, { hsv: "0a1a0.22a0a0" }); });
  const onH = (x, y) => HM.some(q => Math.abs(y - (q[1] + q[3]) / 2) < 0.1 && x > q[0] + 1 && x < q[2] - 1);
  const done = new Set();
  for (const [x, y] of lod >= 3 ? [] : ends) { const k = x + "," + y; if (done.has(k) || !onH(x, y)) continue; done.add(k);
    p.rect([x - 1.7, y - 1.7, x + 1.7, y + 1.7], "hi", 12, { hsv: "0a1a0.65a0a0" }); }
  // lamps: one cell per plate deep inside, every 5th plate
  const S2 = erode(S1), seen = new Map();
  for (const [c, r] of cellsOf(S2).sort((a, b) => a[0] - b[0] || a[1] - b[1])) { const pl = plate(c, r); if (!seen.has(pl)) seen.set(pl, [c, r]); }
  let i = 0;
  for (const [c, r] of seen.values()) {
    if ((i++ + (o.seed || 0)) % 5) continue;
    const cx = c * 30 + 15, cy = r * 30 + 15;
    for (const up of [true, false]) p.out.push(K.obj(1293, p.X0 + cx, p.Y0 + cy + (up ? 5 : -5), { ch: C.glow, z: "T1", zo: 12, sx: 0.6, sy: 8 / 30, flipY: !up, groups: o.groups }));
    p.rect([cx - 8, cy - 1.2, cx + 8, cy + 1.2], "core", 13);
  }
  return p.out.length - n0;
}

// BARS: a long thin structure (no core, so interior() leaves it) read as "a bland rectangle, not much happening in the
// middle" (Evgeni, 2026-11-27, hellgate's hanging slab). Every run of 5+ squares along a structure's top row gets plates
// (a seam every 3 cells on the level grid, the same as the panels, with a rivet top and bottom) and a lit vein along its
// middle, broken at each seam, with a soft glow over it. Pieces and short bars stay as the design draws them.
function bars(st, p, C, o = {}) {
  const S = st.S, n0 = p.out.length, sq = (c, r) => isSq(S, c, r);
  const rows = new Map(); for (const [c, r] of cellsOf(S)) if (sq(c, r) && !sq(c, r + 1)) (rows.get(r) || rows.set(r, []).get(r)).push(c);
  for (const [r, cs] of rows) { cs.sort((a, b) => a - b);
    for (let i = 0; i < cs.length;) { let j = i; while (j + 1 < cs.length && cs[j + 1] === cs[j] + 1) j++;
      const c0 = cs[i], c1 = cs[j]; i = j + 1; if (c1 - c0 + 1 < (o.minBar || 5)) continue;
      // the bar's whole height under this run (a 2-row slab gets its seams through both rows and the vein in the middle)
      let hgt = 1; while (hgt < 3 && [...Array(c1 - c0 + 1)].every((_, k) => sq(c0 + k, r - hgt))) hgt++;
      const y0 = (r - hgt + 1) * 30, Hh = hgt * 30, ym = y0 + Hh / 2, cuts = [];
      for (let c = c0 + 1; c <= c1; c++) if (((c % PW) + PW) % PW === 0) cuts.push(c * 30);
      for (const x of cuts) { p.rect([x - SW / 2, y0 + TRIM, x + SW / 2, y0 + Hh - TRIM], "inline", 11);
        p.rect([x + SW / 2, y0 + TRIM, x + SW / 2 + 1, y0 + Hh - TRIM], "hi", 11, { hsv: "0a1a0.22a0a0" });
        for (const y of [y0 + TRIM + 2.5, y0 + Hh - TRIM - 2.5]) for (const dx of [-4, 4]) p.rect([x + dx - 1.5, y - 1.5, x + dx + 1.5, y + 1.5], "hi", 12, { hsv: "0a1a0.65a0a0" }); }
      const xs = [c0 * 30 + TRIM + 3, ...cuts.flatMap(x => [x - 7, x + 7]), c1 * 30 + 30 - TRIM - 3];
      for (let k = 0; k + 1 < xs.length; k += 2) { const a = xs[k], b = xs[k + 1]; if (b - a < 6) continue;
        if (o.vein === false) continue;
        p.rect([a, ym - 1.6, b, ym + 1.6], "core", 13);
        for (const up of [true, false]) p.out.push(K.obj(1293, p.X0 + (a + b) / 2, p.Y0 + ym + (up ? 4 : -4), { ch: C.glow, z: "T1", zo: 12, sx: (b - a) / 15, sy: 7 / 30, flipY: !up, groups: o.groups })); }
    } }
  return p.out.length - n0;
}

// PILLARS: a tall thin structure (flappy's hanging columns, a wall) is bars() turned up: a seam every 3 rows on the level grid
// with rivets, and the vein up its middle -- Evgeni on Hellgate v13 at 23.6 s: "style too bland" (2-wide pillars had no core
// and no 5-long top row, so they stayed a flat body)
function pillars(st, p, C, o = {}) {
  const S = st.S, n0 = p.out.length, sq = (c, r) => isSq(S, c, r);
  const cols = new Map(); for (const [c, r] of cellsOf(S)) if (sq(c, r) && !sq(c - 1, r)) (cols.get(c) || cols.set(c, []).get(c)).push(r);
  for (const [c, rs] of cols) { rs.sort((a, b) => a - b);
    for (let i = 0; i < rs.length;) { let j = i; while (j + 1 < rs.length && rs[j + 1] === rs[j] + 1) j++;
      const r0 = rs[i], r1 = rs[j]; i = j + 1; if (r1 - r0 + 1 < (o.minPillar || 4)) continue;
      let wd = 1; while (wd < 3 && [...Array(r1 - r0 + 1)].every((_, k) => sq(c + wd, r0 + k))) wd++;
      if (wd > 3 || r1 - r0 + 1 < wd * 2) continue;
      const x0 = c * 30, W = wd * 30, xm = x0 + W / 2, cuts = [];
      for (let r = r0 + 1; r <= r1; r++) if (((r % PW) + PW) % PW === 0) cuts.push(r * 30);
      for (const y of cuts) { p.rect([x0 + TRIM, y - SW / 2, x0 + W - TRIM, y + SW / 2], "inline", 11);
        p.rect([x0 + TRIM, y - SW / 2 - 1, x0 + W - TRIM, y - SW / 2], "hi", 11, { hsv: "0a1a0.3a0a0" });
        for (const x of [x0 + TRIM + 2.5, x0 + W - TRIM - 2.5]) for (const dy of [-4, 4]) p.rect([x - 1.5, y + dy - 1.5, x + 1.5, y + dy + 1.5], "hi", 12, { hsv: "0a1a0.65a0a0" }); }
      if (o.vein === false) continue;
      const ys = [r0 * 30 + TRIM + 3, ...cuts.flatMap(y => [y - 7, y + 7]), r1 * 30 + 30 - TRIM - 3];
      for (let k = 0; k + 1 < ys.length; k += 2) { const a = ys[k], b = ys[k + 1]; if (b - a < 6) continue;
        p.rect([xm - 1.6, a, xm + 1.6, b], "core", 13); }
    } }
  return p.out.length - n0;
}

// NO 3D INTO A NEIGHBOUR (Evgeni 2026-11-28: "a lot of structures have 3d or merging issues"; the visual judge's sweep:
// theme hellgate 17 s / 29 s): a block that meets a structure only at a corner (a step up-right of it), or another
// structure closer than the depth -- the side face (B1, shaded) swept into its blocks, so they read as merged. Cells are
// grouped by EDGES here; a face is owned by the group it was swept from (the most overlap 3-14 units down-left) and is
// left out when it overlaps another group's cell by over 3 units both ways. tools/decogeom.js MERGE3D flags any left.
function edgeGroups(sts) {
  const all = new Map(); sts.forEach(st => { for (const k of st.S) all.set(k, null); });
  let g = 0;
  for (const k0 of all.keys()) { if (all.get(k0) != null) continue; const stack = [k0]; all.set(k0, g);
    while (stack.length) { const [c, r] = stack.pop().split(",").map(Number);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = key(c + dc, r + dr); if (all.has(n) && all.get(n) == null) { all.set(n, g); stack.push(n); } } }
    g++; }
  return all;
}
function foreignFace(q, cellOf, ox, oy) {
  const p = q.props || {};
  if ((q.id !== 211 && q.id !== 693) || p[24] !== "3" || !p[43]) return false;
  const k = +p[32] || 1, w = (+p[128] || k) * 30, h = (+p[129] || k) * 30;
  const hits = (x0, x1, y0, y1, f) => { for (let c = Math.floor((x0 - ox) / 30); c <= Math.floor((x1 - ox - 1e-6) / 30); c++) for (let r = Math.floor((y0 - oy) / 30); r <= Math.floor((y1 - oy - 1e-6) / 30); r++) {
    const g = cellOf.get(key(c, r)); if (g == null) continue; const cx0 = ox + 30 * c, cy0 = oy + 30 * r;
    const ex = Math.min(x1, cx0 + 30) - Math.max(x0, cx0), ey = Math.min(y1, cy0 + 30) - Math.max(y0, cy0); if (ex > 0 && ey > 0) f(g, ex, ey); } };
  const X0 = q.x - w / 2, X1 = q.x + w / 2, Y0 = q.y - h / 2, Y1 = q.y + h / 2, own = new Map();
  for (const d of [14, 7, 3]) hits(X0 - d, X1 - d, Y0 - d, Y1 - d, (g, ex, ey) => own.set(g, (own.get(g) || 0) + ex * ey));
  if (!own.size) return false;
  const owner = [...own].sort((a, b) => b[1] - a[1])[0][0];
  let bad = false; hits(X0, X1, Y0, Y1, (g, ex, ey) => { if (g !== owner && ex > 3 && ey > 3) bad = true; });
  return bad;
}
// OFF-GRID BLOCKS (Thumper jumper, Evgeni 2026-11-30: "some black squares in the deco"): the timing knob (sectiongen
// tuneWindows) moves a block half a cell off the grid; rounded into its structure's grid it shared a cell with a dressed
// block and its other half stayed GD's bare block -- a black slot at the foot of step faces. So blocks are dressed per grid
// offset: the main grid as one pass; a minor block touching it is a lip of that body (zo 1-2: above GD's own block, which
// draws at T1 order 0 -- the old zo - 40 put it UNDER GD's black block, Thumper v3.3's black slots), one apart is dressed alone. tools/decogeom.js HALF flags a block under 85% covered.
function dress(blocks, design, C, o = {}) {
  if (!o._grid && blocks.length) {
    const off = b => (((b.x - 15) % 30 + 30) % 30) + "," + (((b.y - 15) % 30 + 30) % 30), by = new Map();
    for (const b of blocks) { const k = off(b); if (!by.has(k)) by.set(k, []); by.get(k).push(b); }
    if (by.size > 1) { const cls = [...by.values()].sort((a, b) => b.length - a.length), out = dress(cls[0], design, C, { ...o, _grid: true });
      // a minor block that half-overlaps the main grid shows only a strip; dressed as its own 1-block structure that strip was its
      // frame round a dark inline -- still a black slot (Thumper v3.3 at 3%, Evgeni 2026-12-01: "those black wierd bricks"). So
      // a block touching the main body is drawn as a LIP of that body: its body colour, the inline grain and the lit rim on the
      // sides that face the open air; only a block standing apart is dressed as its own structure
      const main = cls[0], mk = new Set(main.map(b => Math.round((b.x - 15) / 30) + "," + Math.round((b.y - 15) / 30)));
      const solidAt = (x, y) => blocks.some(b => Math.abs(b.x - x) < 15 && Math.abs(b.y - y) < 15);
      const touches = b => main.some(m => Math.abs(m.x - b.x) <= 31 && Math.abs(m.y - b.y) <= 31 && (Math.abs(m.x - b.x) < 30 || Math.abs(m.y - b.y) < 30));
      for (const minor of cls.slice(1)) {
        const apart = minor.filter(b => !touches(b)), lips = minor.filter(b => touches(b));
        if (apart.length) out.unshift(...dress(apart, design, C, { ...o, _grid: true }));   // apart: nothing to sit under, its own order
        for (const b of lips) { const r = (x, y, w, h, ch, zo) => out.unshift(K.obj(211, x, y, { ch, z: "T1", zo, sx: w / 30, sy: h / 30, groups: o.groups }));
          r(b.x, b.y, 30, 30, C.base, 1); r(b.x, b.y, 30, 1.6, C.inline || C.deep || C.base, 2);
          if (!solidAt(b.x, b.y + 30)) r(b.x, b.y + 14, 30, 2.4, C.line || C.hi, 2);
          if (!solidAt(b.x, b.y - 30)) r(b.x, b.y - 14, 30, 2.4, C.line || C.hi, 2);
          if (!solidAt(b.x - 30, b.y) && !mk.has(Math.round((b.x - 45) / 30) + "," + Math.round((b.y - 15) / 30))) r(b.x - 14, b.y, 2.4, 30, C.line || C.hi, 2);
          if (!solidAt(b.x + 30, b.y)) r(b.x + 14, b.y, 2.4, 30, C.line || C.hi, 2); } }
      return out; }
  }
  const out = [], sts = structures(blocks), cellOf = edgeGroups(sts);
  // ONE BODY PER SECTION (Evgeni on Hellgate v13, 30 s / 37 s: "a section or subsection or a part should have consistent
  // blocks, on both sides"; "different block kinds ... looks random"): a dress() call is one section's look, so its thin
  // structures all take the same body -- plates every 3 cells (rows or columns) with rivets, from 2 cells long, not 5 --
  // and the lit vein only where no big panelled structure shares the section (panels + veins side by side read as two kinds)
  const big = sts.some(st => erode(st.S).size >= (o.minCore || 3)), ob = Object.assign({ minBar: 2, vein: !big }, o);
  for (const st of sts) {
    const p = painter(st, C, o);
    DESIGNS[design].draw(st, p, C);
    if (o.interior !== false && !interior(st, p, C, o)) { const cs = cellsOf(st.S), w = new Set(cs.map(q => q[0])).size, h = new Set(cs.map(q => q[1])).size;
      // a THIN body of 5+ cells (a 1-2 row bar, a ledge) takes the section's texture too: with only bars it read as a flat glow
      // body (ThroughHell v5.13's forge bars at 2-6 s, tools/blockpattern.js "block pattern"). From 2 cells, not 5: a 4-cell
      // platform beside textured structures read as "missing texture, seems out of place" (decobook th-p5, Evgeni 2026-12-03)
      if (o.texture && o.texture !== "panels" && TEXTURES[o.texture] && cs.length >= 2) { const n1 = p.out.length; TEXTURES[o.texture](st, p, C, o); texTag(p.out.slice(n1), o); }
      else if (!(h >= 2 * w && pillars(st, p, C, ob))) bars(st, p, C, ob); }
    for (const e of [].concat(o.effects || [])) { if (DESIGNS[design].free && /bevel/.test(e)) { if (/depth/.test(e)) EFFECTS.depth.draw(st, p, C); continue; }
      EFFECTS[e].draw(st, p, C); }
    out.push(...K.splitLong(p.out.filter(q => !foreignFace(q, cellOf, st.ox, st.oy))));
  }
  return out;
}

// ---- the connector sheet and extending ----
// one map per join; '#' a block, rows top first
const SHEET = [
  ["single", ["#"]], ["row of 3", ["###"]], ["column", ["#", "#", "#"]], ["L", ["#..", "#..", "###"]],
  ["T", ["###", ".#.", ".#."]], ["plus", [".#.", "###", ".#."]], ["2x2", ["##", "##"]], ["3x3", ["###", "###", "###"]],
  ["ring", ["####", "#..#", "#..#", "####"]], ["U", ["#.#", "#.#", "###"]], ["stairs", ["..#", ".##", "##."]],
  ["bridge", ["##...##", "#######", "##...##"]],
  // half blocks (slopes), both ways, on the floor and hanging
  ["slopes alone", ["/.\\"]], ["peak", ["/\\", "##"]], ["ramp up", ["./##", "/###"]], ["ramp down", ["##\\.", "###\\"]],
  ["hill", ["./\\.", "/##\\"]], ["arch", ["####", "r..7"]],
];
// stretch a map to w x h (never smaller), 9-slice style: the first and last line stay (corners, caps, ends); the inside
// lines that repeat (a ring's sides, a frame's gap) share the extra copies evenly, else the middle inside line grows.
// o.cols / o.rows name the lines to grow instead (a T grows its arms: cols [0, 2]). "The ability to extend structures".
function extend(rows, w, h, o = {}) {
  const plan = (lines, n, force) => {
    const N = lines.length, extra = Math.max(0, n - N), groups = {};
    lines.forEach((l, i) => { if (i > 0 && i < N - 1) (groups[l] = groups[l] || []).push(i); });
    const pick = force || Object.values(groups).filter(g => g.length > 1).sort((a, b) => b.length - a.length)[0] || [Math.max(0, Math.min(N - 1, Math.floor(N / 2)))];
    const count = lines.map(() => 1); for (let k = 0; k < extra; k++) count[pick[k % pick.length]]++;
    return count.flatMap((m, i) => Array(m).fill(i));
  };
  const cols = [...rows[0]].map((_, j) => rows.map(r => r[j]).join(""));
  const ci = plan(cols, w, o.cols), ri = plan(rows, h, o.rows);
  return ri.map(i => ci.map(j => rows[i][j]).join(""));
}
// lay maps left to right on a base row, `gap` columns apart -> [[col, row], ...] and each map's span
function lay(maps, c0, r0, gap = 2) {
  const cells = [], spans = []; let c = c0;
  for (const [name, rows] of maps) { const W = rows[0].length;
    rows.forEach((row, i) => [...row].forEach((ch, j) => { if (ch === "#" || CHAR[ch]) cells.push([c + j, r0 + rows.length - 1 - i, CHAR[ch] || "#"]); }));
    spans.push({ name, c0: c, c1: c + W }); c += W + gap; }
  return { cells, spans, end: c };
}

// the gallery: the connector sheet once per design (ice and fire in turn), then the 3D effects, then extending
function spec() {
  const objects = ["// every structure design and 3D effect on the connector sheet; flat run, no click"], copies = [];
  let c = 12;
  const add = (label, design, effects, pal, maps) => { const L = lay(maps || SHEET, c, 2, 1);
    for (const [x, y, k] of L.cells) objects.push(k === "#" ? ["block", x, y] : ["slope", x, y, { flipX: k[1] === "l", flipY: k[0] === "t" }]);
    copies.push({ label, design, effects, pal, c0: c, c1: L.end - 1 }); c = L.end + 5; };
  Object.keys(DESIGNS).forEach((d, i) => add(d, d, [], i % 2 ? "fire" : "ice"));
  Object.keys(EFFECTS).forEach((e, i) => add("3D: " + e, "layered", [e], i % 2 ? "ice" : "fire"));
  const T = ["###", ".#.", ".#."], R = ["####", "#..#", "#..#", "####"], P = ["#####", "#...#", "#####"];
  add("extend", "inner base", ["depth"], "ice", [["T", T], ["T 7x4", extend(T, 7, 4, { cols: [0, 2] })], ["ring", R], ["ring 8x5", extend(R, 8, 5)], ["frame", P], ["frame 11x4", extend(P, 11, 4)]]);
  return {
    name: "GDLM structure designs", desc: "Block designs that follow whole structures, 3D effects, extended structures (tools/structdesign.js).",
    notes: "Evgeni 2026-11-26: 'one mega structure that contains all possible connectors corners and 3 in a row', 'ability to extend structures', '3d effects for the blocks'; DECOART.md 'Structure designs'",
    colours: { bg: [10, 14, 30], ground: [4, 6, 14] }, scene: "tools/scenes/structgallery.js", copies, outro: 76, signature: {}, objects,
  };
}

module.exports = { foreignFace, edgeGroups, DESIGNS, EFFECTS, SHEET, interior, bars, pillars, erode, structures, region, tris, hyps, slopeKind, edges, corners, dress, extend, lay, spec };
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === "list") { for (const [n, d] of Object.entries(DESIGNS)) console.log("design  " + n.padEnd(16) + d.note); for (const [n, d] of Object.entries(EFFECTS)) console.log("3D      " + n.padEnd(16) + d.note); }
  else if (a[0] === "sheet") { const L = lay(SHEET, 0, 0, 1), H = 5; for (let r = H - 1; r >= 0; r--) { let s = ""; for (let x = 0; x < L.end; x++) { const q = L.cells.find(q => q[0] === x && q[1] === r); s += q ? (Object.keys(CHAR).find(k => CHAR[k] === q[2]) || "#") : "."; }; console.log(s); } }
  else if (a[0] === "spec") { const out = a.includes("--out") ? a[a.indexOf("--out") + 1] : "specs/lab_struct_designs.json";
    require("fs").writeFileSync(out, JSON.stringify(spec(), null, 1) + "\n"); console.log("wrote " + out); }
  else console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n"));
}
