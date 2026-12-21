// Reading his FREEHAND pen: a sketch drawn only with the note pen (boxes, lines, red marks, dashed coloured trails), as
// Evgeni draws them (SKETCHBOARD.md "Reading the freehand pen"; his 2026-12-14 rule: "complete the whole scene coherently ...
// considering the paths, difficulty ... not sloping, keeping symmetry and thematic stuff"). Runs on a COPY before
// lib/sketchread.js tidies it and lib/sketchfit.js builds it (fit opts.ink: false = off). Only when the sketch has no play
// pens of its own (a sketch drawn with ground / blocks / spikes / path keeps its notes as notes).
//   white / grey strokes   structure: a closed box = a block area, an open line = a platform line (floor, roof, wall)
//   red strokes            hazard: spikes along the line (a red mark on a floor = spikes on it; a red bar between boxes = a gate)
//   a dashed trail         3+ short strokes of one other colour in a row = the path he means the player to take (the 〰 pen)
//   anything else          stays a note (written text always does)
// SCALE: his boxes are blocks. The median height of the small closed boxes is one block, so the whole sketch is scaled
// to it (clamped 1x-3x); with no boxes, 1x. Then the drawing is lifted so its lowest structure stands 2 blocks over GD's
// ground (his rule: no ground blocks, floating structures) and the trail's start is moved to x 90.
//
//   const I = require("../lib/sketchink.js");   // browser: GD.SKETCHINK (after sketch.js)
//   const r = I.read(sketch) -> { sketch: copy with real pens, found: [{kind, text, x}], scale }
//   doors: it.door = true / "open" (his trail runs through it) or "locked" (a red upright between two boxes of a column),
//   with it.doorCol / it.doorIdx for the column ones; and frame / shapes / columns / pathY below
// Pure JS (node and browser). Test: node tests/sketchink.js.
(function (OUT) {
  "use strict";
  const B = 30;
  const clone = o => JSON.parse(JSON.stringify(o));
  const PLAY = { ground: 1, platform: 1, spikes: 1, path: 1, auto: 1 };
  const len = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  const box = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  function rgb(c) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || "#fff")); if (!m) return [255, 255, 255];
    const h = m[1].length === 3 ? m[1].split("").map(d => d + d).join("") : m[1];
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  // white / grey / black = structure; a red hue = hazard; any other saturated colour = a trail colour
  function kindOf(c) {
    const [r, g, b] = rgb(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.25) return "white";
    let h = 0; const d = mx - mn;
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    return h < 18 || h > 335 ? "red" : "trail";
  }
  function isLoop(pts) {
    if (pts.length < 4) return false;
    const L = len(pts), a = pts[0], b = pts[pts.length - 1];
    return L > 40 && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(14, L * 0.15);
  }

  // ---- his freehand SHAPES on the block grid (folded in from the prison escape v4 build, PRISON.md "v4"):
  //   const F = frame({ x0, y0, k })            sketch -> GD units: gx = (sx - x0) * k, gy = (sy - y0) * k (the board's y points UP: its page draws
  //                                            sy = H/2 - (y - cy) * scale; until 2026-12-14 this read it as y-down, which built prison v4
  //                                            upside down; { down: true } keeps that old mirror)
  //   const R = shapes(sketch, F, { from, to })  R.boxes [{x0,x1,y0,y1,c0,c1,r0,r1,idx}] (a stroke run round its bounds),
  //     R.lines / R.reds [{dir: "h"|"v", a, b, at, idx}], R.paths {colour: [[gx, gy]...]} (dashes joined in x order),
  //     R.stamps [{what, x, y, c, r}], R.texts; idx = the item's index in sketch.items
  //   columns(boxes, reds)  boxes stacked in columns -> [{x0, x1, boxes (top first), doors: [{y0, y1, mid, x, idx}]}]: a door
  //                         = the span between two boxes of a column that a red upright crosses (a locked cell door)
  //   pathY(path, x)        the drawn path's height at x
  function frame(o) { const k = o.k || 3; return { k, x0: o.x0 || 0, y0: o.y0 || 0, gx: sx => (sx - (o.x0 || 0)) * k, gy: o.down ? sy => ((o.y0 || 0) - sy) * k : sy => (sy - (o.y0 || 0)) * k }; }
  const snapC = x => Math.round(x / B), cellOf = v => Math.floor(v / B);
  // corners: direction changes of 50+ degrees between segments longer than 3 units
  function corners(pts) {
    const seg = []; for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1]; if (Math.hypot(dx, dy) > 3) seg.push(Math.atan2(dy, dx)); }
    let n = 0; for (let i = 1; i < seg.length; i++) { let d = Math.abs(seg[i] - seg[i - 1]); if (d > Math.PI) d = 2 * Math.PI - d; if (d > 0.87) n++; }
    return n;
  }
  function shapes(sk, F, o = {}) {
    const from = o.from == null ? -Infinity : o.from, to = o.to == null ? Infinity : o.to;
    const R = { boxes: [], lines: [], reds: [], paths: {}, stamps: [], texts: [] };
    const dash = {};
    (sk.items || []).forEach((it, idx) => { (() => {
      const xs = it.pts ? it.pts.map(p => p[0]) : [it.x], cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      if (cx < from || cx > to) return;
      if (it.k === "stamp") { const x = F.gx(it.x), y = F.gy(it.y); R.stamps.push({ what: it.what, x, y, c: cellOf(x), r: cellOf(y) }); return; }
      if (it.k === "text") { R.texts.push({ text: it.text, x: F.gx(it.x), y: F.gy(it.y), col: it.col }); return; }
      if (it.k !== "stroke" || !it.pts || it.pts.length < 2) return;
      const g = it.pts.map(p => [F.gx(p[0]), F.gy(p[1])]);
      const gxs = g.map(p => p[0]), gys = g.map(p => p[1]);
      const x0 = Math.min(...gxs), x1 = Math.max(...gxs), y0 = Math.min(...gys), y1 = Math.max(...gys), w = x1 - x0, h = y1 - y0;
      const col = String(it.col || "#fff"), kind = kindOf(col), red = kind === "red", white = kind === "white";
      if (!red && !white) {   // a path dash
        (dash[col] = dash[col] || []).push(...g); return;
      }
      let len = 0; for (let i = 1; i < g.length; i++) len += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]);
      // a box (even one left open on a side): the stroke runs round its bounds, so it is longer than the bounds' width + height
      // (a slope or curve is shorter: about the diagonal)
      if (white && w > 0.6 * B && h > 0.6 * B && len > 1.15 * (w + h)) {
        const c0 = snapC(x0), c1 = snapC(x1) - 1, r0 = snapC(y0), r1 = snapC(y1) - 1;
        R.boxes.push({ x0, x1, y0, y1, c0, c1, r0, r1, pts: g, idx });
        return;
      }
      const L = h <= w ? { dir: "h", a: x0, b: x1, at: gys.reduce((s, v) => s + v, 0) / gys.length } : { dir: "v", a: y0, b: y1, at: gxs.reduce((s, v) => s + v, 0) / gxs.length };
      L.col = col; L.pts = g; L.idx = idx; (red ? R.reds : R.lines).push(L);
    })(); });
    for (const [col, pts] of Object.entries(dash)) R.paths[col] = pts.sort((a, b) => a[0] - b[0]);
    R.boxes.sort((a, b) => a.x0 - b.x0);
    return R;
  }
  function pathY(path, x) {
    if (!path || !path.length) return NaN;
    if (x <= path[0][0]) return path[0][1];
    for (let i = 1; i < path.length; i++) if (x <= path[i][0]) { const [ax, ay] = path[i - 1], [bx, by] = path[i]; return bx === ax ? by : ay + (by - ay) * (x - ax) / (bx - ax); }
    return path[path.length - 1][1];
  }
  // regions(lines, seeds, o): his freehand CORRIDOR strokes read as walls (prison escape v4's ship corridor, PRISON.md). The
  // strokes (GD units, [[x, y]...]) are drawn on a cell grid as walls (o.r: their half width, default 18: small gaps between his
  // strokes close); the air is what is reached from the seeds (his path) inside o.box {x0, x1, y0, y1}; everything else within
  // o.thick cells of the air is solid. Returns { air: Set("c,r"), solid: Map("c,r" -> depth 1..thick), runs(c) -> air rows
  // [[r0, r1]...] of a column, cell }. o.open: [[c, r0, r1]...] cells kept open in the box's edge columns (where it joins on).
  function regions(lines, seeds, o = {}) {
    const C = o.cell || B, R = o.r ?? 18, TH = o.thick ?? 4, bx = o.box;
    const c0 = Math.floor(bx.x0 / C), c1 = Math.floor(bx.x1 / C), r0 = Math.floor(bx.y0 / C), r1 = Math.floor(bx.y1 / C);
    const key = (c, r) => c + "," + r, wall = new Set();
    const segD = (px, py, ax, ay, bx2, by) => { const dx = bx2 - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0; return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
    // his strokes stop short of each other: each end is bridged to the nearest point of another stroke within o.bridge units
    const BR = o.bridge ?? 60, all = lines.map(p => p.slice());
    lines.forEach((pts, li) => [pts[0], pts[pts.length - 1]].forEach(e => { let best = null, bd = BR;
      lines.forEach((q, lj) => { if (lj === li) return; for (const p of q) { const d = Math.hypot(p[0] - e[0], p[1] - e[1]); if (d < bd) { bd = d; best = p; } } });
      if (best && bd > R) all.push([e, best]); }));
    for (const pts of all) for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx2, by] = pts[i];
      for (let c = Math.floor((Math.min(ax, bx2) - R) / C); c <= Math.floor((Math.max(ax, bx2) + R) / C); c++)
        for (let r = Math.floor((Math.min(ay, by) - R) / C); r <= Math.floor((Math.max(ay, by) + R) / C); r++)
          if (segD(C * c + C / 2, C * r + C / 2, ax, ay, bx2, by) <= R) wall.add(key(c, r)); }
    const openSet = new Set(); for (const [c, a, b] of o.open || []) for (let r = a; r <= b; r++) openSet.add(key(c, r));
    const inBox = (c, r) => c >= c0 && c <= c1 && r >= r0 && r <= r1;
    const blocked = (c, r) => !inBox(c, r) || (wall.has(key(c, r)) && !openSet.has(key(c, r))) || ((c === c0 || c === c1) && !openSet.has(key(c, r)) && !(o.openEnds));
    const air = new Set(), q = [];
    for (const [x, y] of seeds) { const c = Math.floor(x / C), r = Math.floor(y / C); if (!blocked(c, r) && !air.has(key(c, r))) { air.add(key(c, r)); q.push([c, r]); } }
    while (q.length) { const [c, r] = q.pop(); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = c + dc, b = r + dr, k = key(a, b); if (!air.has(k) && !blocked(a, b)) { air.add(k); q.push([a, b]); } } }
    const solid = new Map(); let front = [...air].map(k => k.split(",").map(Number));
    for (let d = 1; d <= TH; d++) { const nx = [];
      for (const [c, r] of front) for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { const a = c + dc, b = r + dr, k = key(a, b);
        if (a < c0 || a > c1 || air.has(k) || solid.has(k)) continue; solid.set(k, d); nx.push([a, b]); }
      front = nx; }
    const runs = c => { const out = []; let s = null; for (let r = r0; r <= r1 + 1; r++) { const a = air.has(key(c, r)); if (a && s == null) s = r; if (!a && s != null) { out.push([s, r - 1]); s = null; } } return out; };
    return { air, solid, runs, cell: C, c0, c1, r0, r1 };
  }
  // airPath(reg, from, to): the middle way through a regions() corridor from cell [c, r] to cell [c, r] -- Dijkstra over the air
  // cells, each step dearer the closer it runs to a wall (clearance from a BFS off the solid cells), so it keeps to the middle of
  // wide rooms and threads narrow ones; -> [[x, y]...] cell centres in GD units, smoothed. For a planner's aim line (prison v4's
  // ship lanes: one call per lane, through that lane's gate cell).
  function airPath(reg, from, to, o = {}) {
    const C = reg.cell, blk = o.block || new Set(), key = (c, r) => c + "," + r, N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (!reg.clear) {                                  // clearance: steps from the nearest non-air cell
      const cl = new Map(), q = [];
      for (const k of reg.air) { const [c, r] = k.split(",").map(Number); if (N8.some(([dc, dr]) => !reg.air.has(key(c + dc, r + dr)))) { cl.set(k, 1); q.push([c, r]); } }
      for (let i = 0; i < q.length; i++) { const [c, r] = q[i], d = cl.get(key(c, r)); for (const [dc, dr] of N8) { const k2 = key(c + dc, r + dr); if (reg.air.has(k2) && !cl.has(k2)) { cl.set(k2, d + 1); q.push([c + dc, r + dr]); } } }
      reg.clear = cl;
    }
    const W = o.wall == null ? 6 : o.wall, dist = new Map(), prev = new Map(), heap = [[0, from[0], from[1]]];
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a2 = 2 * i + 1, b2 = a2 + 1; if (a2 < heap.length && heap[a2][0] < heap[m][0]) m = a2; if (b2 < heap.length && heap[b2][0] < heap[m][0]) m = b2; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    dist.set(key(...from), 0);
    while (heap.length) {
      const [d, c, r] = pop(); if (d > dist.get(key(c, r))) continue;
      if (c === to[0] && r === to[1]) break;
      for (const [dc, dr] of N8) { const k2 = key(c + dc, r + dr); if (!reg.air.has(k2) || blk.has(k2)) continue;
        const cl = reg.clear.get(k2) || 1, nd = d + Math.hypot(dc, dr) * (1 + W / (cl * cl)) + (dc < 0 ? 2 : 0);   // back steps dear: forward only
        if (nd < (dist.get(k2) ?? Infinity)) { dist.set(k2, nd); prev.set(k2, key(c, r)); push([nd, c + dc, r + dr]); } }
    }
    const out = []; let k = key(...to);
    if (!dist.has(k)) return null;
    while (k) { const [c, r] = k.split(",").map(Number); out.push([c * C + C / 2, r * C + C / 2]); k = prev.get(k); }
    out.reverse();
    const sm = out.map((p, i) => { let sx = 0, sy = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(out.length - 1, i + 3); j++) { sx += out[j][0]; sy += out[j][1]; n++; } return [sx / n, sy / n]; });
    return sm;
  }
  // trailPath(reg, trail, o): his drawn trail made flyable -- his points every o.step (6) columns that lie in the air off the
  // o.block cells (his hazards, with a margin) are kept, airPath joins them; where his trail runs through a hazard (a quick
  // stroke drawn across his own live wire) the way goes round it the shortest way. -> [[x, y]...] or null.
  function trailPath(reg, trail, o = {}) {
    if (!reg.clear) airPath(reg, [reg.c0 - 9, reg.r0 - 9], [reg.c0 - 9, reg.r0 - 9]);   // computes the clearance
    const C = reg.cell, blk = o.block || new Set(), step = o.step || 6, key = (c, r) => c + "," + r, via = [];
    const ok = (c, r) => reg.air.has(key(c, r)) && !blk.has(key(c, r)) && (!reg.clear || (reg.clear.get(key(c, r)) || 0) >= 2);
    for (let c = reg.c0 + 1; c < reg.c1; c += step) { const r = Math.floor(pathY(trail, c * C + C / 2) / C); if (ok(c, r)) via.push([c, r]); }
    if (o.from) via.unshift(o.from); if (o.to) via.push(o.to);
    let out = [];
    for (let i = 1; i < via.length; i++) { const p = airPath(reg, via[i - 1], via[i], o); if (!p) return null; out = out.concat(i > 1 ? p.slice(1) : p); }
    return out;
  }
  // boxes stacked in columns (overlapping in x by half their width), top to bottom; a door is the span between two boxes
  // of a column that a red vertical stroke runs through (his "locked door" between two cells)
  function columns(boxes, reds) {
    const cols = [];
    for (const b of boxes) {
      const c = cols.find(q => Math.min(q.x1, b.x1) - Math.max(q.x0, b.x0) > 0.4 * Math.min(q.x1 - q.x0, b.x1 - b.x0));
      if (c) { c.boxes.push(b); c.x0 = Math.min(c.x0, b.x0); c.x1 = Math.max(c.x1, b.x1); } else cols.push({ x0: b.x0, x1: b.x1, boxes: [b] });
    }
    for (const c of cols) {
      c.boxes.sort((a, b) => b.y1 - a.y1);
      c.doors = [];
      for (let i = 0; i + 1 < c.boxes.length; i++) {
        const hi = c.boxes[i], lo = c.boxes[i + 1], y1 = hi.y0, y0 = lo.y1, mid = (y0 + y1) / 2;
        const red = reds.find(r => r.dir === "v" && r.at > c.x0 - B && r.at < c.x1 + B && r.a < y1 && r.b > y0 && Math.abs((r.a + r.b) / 2 - mid) < (y1 - y0));
        if (red) c.doors.push({ y0, y1, mid, x: red.at, idx: red.idx });
      }
    }
    return cols.sort((a, b) => a.x0 - b.x0);
  }

  function read(sk0) {
    const sk = clone(sk0), found = [];
    const items = sk.items || [];
    if (items.some(it => it.k === "press" || it.k === "stroke" && PLAY[it.pen])) return { sketch: sk, found, scale: 1 };
    const notes = items.filter(it => it.k === "stroke" && it.pen === "note" && it.pts && it.pts.length >= 2);
    if (!notes.length) return { sketch: sk, found, scale: 1 };

    // 1. trails: short strokes of one trail colour, each starting near where the last ended
    const used = new Set(), trails = [];
    const byCol = {};
    for (const it of notes) if (kindOf(it.col) === "trail" && len(it.pts) < 70) (byCol[it.col] = byCol[it.col] || []).push(it);
    for (const col of Object.keys(byCol)) {
      const ds = byCol[col].map(it => { const p = it.pts[0][0] <= it.pts[it.pts.length - 1][0] ? it.pts : it.pts.slice().reverse(); return { it, p }; })
        .sort((a, b) => a.p[0][0] - b.p[0][0]);
      let run = [];
      const flush = () => { if (run.length >= 3) { trails.push({ col, pts: [].concat(...run.map(d => d.p)), n: run.length }); run.forEach(d => used.add(d.it)); } run = []; };
      for (const d of ds) {
        const last = run[run.length - 1];
        if (last) { const e = last.p[last.p.length - 1], s = d.p[0]; if (Math.hypot(s[0] - e[0], s[1] - e[1]) > 90 || s[0] < e[0] - 30) flush(); }
        run.push(d);
      }
      flush();
    }
    // 2. structure and hazards
    const loops = notes.filter(it => !used.has(it) && kindOf(it.col) === "white" && isLoop(it.pts));
    const hs = loops.map(it => box(it.pts)).filter(b => b.y1 - b.y0 >= 8 && b.y1 - b.y0 <= 60 && b.x1 - b.x0 <= 200).map(b => b.y1 - b.y0).sort((a, b) => a - b);
    let scale = hs.length >= 3 ? Math.max(1, Math.min(3, B / hs[hs.length >> 1])) : 1;
    // room to play: along his trail, the narrowest gap between what is drawn under it and over it (the 20th percentile,
    // so one sloppy stroke does not decide) must come out at 3 blocks where a red mark lines it (player + spike + room),
    // 2 where none does; the whole sketch is scaled up to give it (his prison corridor drawn 2 blocks high with spikes
    // hanging in it: the cube could not pass). Proportions stay his.
    { const segsOf = it => { const out = []; for (let i = 1; i < it.pts.length; i++) out.push([it.pts[i - 1], it.pts[i], kindOf(it.col) === "red"]); return out; };
      const segs = [].concat(...notes.filter(it => !used.has(it) && kindOf(it.col) !== "trail").map(segsOf));
      const need = [];
      for (const t of trails) for (let i = 0; i < t.pts.length; i++) {
        const [x, y] = t.pts[i]; let lo = null, hi = null, red = false;
        for (const [a, b, r] of segs) { if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
          const sy = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
          if (sy <= y && (lo == null || sy > lo.y)) lo = { y: sy, r }; if (sy > y && (hi == null || sy < hi.y)) hi = { y: sy, r }; }
        if (!lo || !hi) continue; red = lo.r || hi.r;
        need.push((red ? 3 : 2) * B / Math.max(1, hi.y - lo.y));
      }
      need.sort((a, b) => b - a);
      const want = need.length >= 3 ? need[Math.floor(need.length * 0.2)] : 0;
      if (want > scale) { found.push({ kind: "ink", x: 0, text: `✍ your corridors scaled up ${(want / scale).toFixed(2)}x so the player fits between what you drew (3 blocks where hazards line it)` }); scale = Math.min(3, want); } }
    let nBox = 0, nLine = 0, nRed = 0;
    for (const it of notes) {
      if (used.has(it)) { it.drop = true; continue; }
      const k = kindOf(it.col);
      if (k === "white") { it.pen = "platform"; if (isLoop(it.pts)) nBox++; else nLine++; }
      else if (k === "red") { it.pen = "spikes"; nRed++; }
    }
    sk.items = items.filter(it => !it.drop);
    for (const t of trails) sk.items.push({ k: "stroke", pen: "path", col: t.col, pts: t.pts, ink: true });
    // 3. scale to blocks, lift off GD's ground, start at the trail
    const play = sk.items.filter(it => it.k === "stroke" && (it.pen === "platform" || it.pen === "spikes"));
    const pys = [].concat(...play.map(it => it.pts.map(p => p[1])));
    const firstX = trails.length ? Math.min(...trails.map(t => t.pts[0][0])) : Math.min(...[].concat(...play.map(it => it.pts.map(p => p[0])), [0]));
    const y0 = pys.length ? Math.min(...pys) : 0;
    const X = x => Math.round((90 + (x - firstX) * scale) * 10) / 10, Y = y => Math.round((60 + (y - y0) * scale) * 10) / 10;
    for (const it of sk.items) {
      if (it.pts) it.pts = it.pts.map(p => [X(p[0]), Y(p[1])]);
      if (it.x != null) { it.x = X(it.x); if (it.y != null) it.y = Y(it.y); }
      if (it.x1 != null) it.x1 = X(it.x1);
    }
    // the way in: the player starts on GD's ground, so the floor under the trail's start gets a 45-degree ramp up to it
    // (as tools/startramp.js does for built levels), and everything moves right to make room for the ramp
    let ramp = null;
    if (trails.length) {
      const t0 = sk.items.filter(it => it.ink).map(it => it.pts[0]).sort((a, b) => a[0] - b[0])[0];
      const under = sk.items.filter(it => it.k === "stroke" && it.pen === "platform" && !isLoop(it.pts)).map(it => {
        const b = box(it.pts); return { it, b }; })
        .filter(o => o.b.x0 - 40 <= t0[0] && o.b.x1 >= t0[0] && o.b.y1 <= t0[1] + 10 && o.b.y1 - o.b.y0 < 20)
        .sort((a, b) => b.b.y1 - a.b.y1)[0];
      if (under && under.b.y1 > 40) {
        const h = Math.round(under.b.y1 / B) * B, x0 = Math.round(under.b.x0 / B) * B, dx = Math.max(0, h + 240 - x0);
        if (dx) for (const it of sk.items) { if (it.pts) it.pts = it.pts.map(p => [p[0] + dx, p[1]]); if (it.x != null) it.x += dx; if (it.x1 != null) it.x1 += dx; }
        sk.items.push({ k: "stroke", pen: "ground", col: "#ffffff", pts: [[x0 + dx - h - 210, 0], [x0 + dx - h - 150, 0], [x0 + dx - 150, h], [x0 + dx, h]], ink: "ramp" });   // 5 flat blocks on top: a slope's top launches the cube (7.4 on 45 degrees) into a low roof
        ramp = { x: x0 + dx, h };
      }
    }
    // roofs: an open white line his trail runs UNDER (the trail is below it, within 3 blocks, along most of the line's
    // length that the trail covers) is a ceiling: its blocks hang above the line, so the corridor keeps the height he drew
    // (his prison corridor: floor line under the trail, roof line over it, cells above and below)
    { const tr = sk.items.filter(it => it.k === "stroke" && it.pen === "path" && it.ink).map(it => it.pts.slice().sort((a, b) => a[0] - b[0]));
      const tY = (pts, x) => { if (x < pts[0][0] - 90 || x > pts[pts.length - 1][0] + 90) return null; if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1]; for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-6, b[0] - a[0]); } return null; };
      for (const it of sk.items) {
        if (it.k !== "stroke" || it.pen !== "platform" || isLoop(it.pts) || it.ink) continue;
        const b = box(it.pts); if (b.y1 - b.y0 > (b.x1 - b.x0) * 0.5) continue;   // a wall, not a ceiling
        let under = 0, over = 0;
        for (let x = b.x0; x <= b.x1; x += 10) for (const pts of tr) { const y = tY(pts, x); if (y == null) continue; const ly = b.y0 + (b.y1 - b.y0) / 2;
          if (y < ly && ly - y < 3 * B) under++; else if (y >= ly && y - ly < 3 * B) over++; }
        if (under > over && under >= 2) it.roof = true;
      } }
    // the mode per trail: a trail that climbs or drops 2+ blocks with no floor of its own under most of it (it weaves
    // through the structures, as his prison maze does) cannot be a cube's run: it becomes a UFO stretch (a portal where it
    // starts, back to the cube where it ends unless he drew a portal there), and fit() flies it along his trail (followFly)
    const modes = [], solids = sk.items.filter(it => it.k === "stroke" && (it.pen === "platform" || it.pen === "ground")).map(it => box(it.pts));
    for (const it of sk.items.filter(it => it.k === "stroke" && it.pen === "path" && it.ink === true)) {
      const pts = it.pts.slice().sort((a, b) => a[0] - b[0]), ys = pts.map(p => p[1]);
      const onFloor = pts.filter(([x, y]) => solids.some(b => b.x0 - 10 <= x && b.x1 + 10 >= x && b.y1 <= y + 5 && b.y1 >= y - 45)).length / pts.length;
      const range = Math.max(...ys) - Math.min(...ys);
      if (range < 60 || onFloor > 0.6) continue;
      // orbs or pads on the trail: he climbs it by them (a cube's path), not by flying
      if (sk.items.some(o => o.k === "stamp" && /^(orb|pad):/.test(o.what) && pts.some(p => Math.hypot(p[0] - o.x, p[1] - o.y) < 75))) continue;
      const swings = Math.round(range / B);
      const a = pts[0], b = pts[pts.length - 1];
      const drawn = sk.items.find(s => s.k === "stamp" && /^portal:/.test(s.what) && Math.abs(s.x - a[0]) < 90);
      it.mode = drawn && /^portal:(ufo|ship|wave)$/.test(drawn.what) ? drawn.what.slice(7) : "ufo";   // his own portal there wins
      if (!drawn) sk.items.push({ k: "stamp", what: "portal:ufo", x: Math.round(a[0] - 15), y: Math.round(a[1]), ink: true });
      else if (!/^portal:(ufo|ship|wave)$/.test(drawn.what)) { delete it.mode; continue; }
      if (!sk.items.some(s => s.k === "stamp" && /^portal:/.test(s.what) && s.x > b[0] - 30 && s.x < b[0] + 240))
        sk.items.push({ k: "stamp", what: "portal:cube", x: Math.round(b[0] + 15), y: Math.round(b[1]), ink: true });
      modes.push({ x: a[0], x1: b[0], swings, mode: it.mode });
    }
    // a flown stretch is closed above and below: a floor under the lowest structure he drew along it and a roof over the
    // highest, from where the flight starts to where it ends, so the way he drew (his doors) is the only way through and
    // nobody flies round the maze (his rule 2026-12-14: complete the scene coherently, the paths and difficulty kept;
    // tools/towerseal.js does the same for the towers). Left out when he drew no structure along the flight.
    let nSeal = 0;
    for (const m of modes) {
      const bs = sk.items.filter(it => it.k === "stroke" && (it.pen === "platform" || it.pen === "spikes") && !it.ink && it.pts).map(it => box(it.pts))
        .filter(b => b.x1 > m.x && b.x0 < m.x1);
      if (bs.length < 3) continue;
      const lo = Math.floor(Math.min(...bs.map(b => b.y0)) / B) * B, hi = Math.ceil(Math.max(...bs.map(b => b.y1)) / B) * B;
      const x0 = Math.round((m.x - 60) / B) * B, x1 = Math.round((m.x1 + 60) / B) * B;
      sk.items.push({ k: "stroke", pen: "platform", col: "#ffffff", pts: [[x0, lo], [x1, lo]], ink: "seal" },
        { k: "stroke", pen: "platform", col: "#ffffff", pts: [[x0, hi], [x1, hi]], ink: "seal", roof: true });
      m.sealed = [lo, hi]; nSeal++;
    }
    // doors: a red upright line his trail runs through is a locked cell door that slides up as the player comes
    // (PRISON.md "door maze": "the doors on his path open, and nothing pops: they slide"); convert() gives it a group and
    // a move trigger ahead of it. Red lines the trail passes by stay hazards.
    let nDoor = 0;
    const flown = sk.items.filter(it => it.k === "stroke" && it.pen === "path" && it.ink === true).map(it => it.pts.slice().sort((a, b) => a[0] - b[0]));
    const yOn = (pts, x) => { for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x && pts[i - 1][0] <= x) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-6, b[0] - a[0]); } return null; };
    for (const it of sk.items.filter(it => it.k === "stroke" && it.pen === "spikes" && !isLoop(it.pts))) {
      const b = box(it.pts); if (b.y1 - b.y0 < 2 * (b.x1 - b.x0) || b.y1 - b.y0 < 25) continue;
      const cx = (b.x0 + b.x1) / 2;
      if (flown.some(pts => { const y = yOn(pts, cx); return y != null && y >= b.y0 - 12 && y <= b.y1 + 12; })) { it.door = true; nDoor++; }
    }
    // locked doors: a red upright between two boxes of a stacked column (his door maze); the trail's own is "open"
    { const S = shapes(sk0, frame({ k: 3 }), {});   // at the board's usual 3 GD units a sketch unit (the box test is in blocks)
      columns(S.boxes, S.reds).forEach((c, j) => c.doors.forEach((d, k) => { const it = items[d.idx]; if (!it) return;
        if (!it.door) nDoor++; it.door = it.door ? "open" : "locked"; it.doorCol = j; it.doorIdx = k; })); }
    sk.inkScale = scale;
    const at = ramp ? ramp.x : trails.length ? X(firstX) : 90;
    found.push({ kind: "ink", x: at, text: `✍ read your pen: ${nBox} boxes and ${nLine} lines as blocks, ${nRed} red marks as hazards${nDoor ? ` (${nDoor} of them doors your trail runs through: they slide open as you come)` : ""}, ${trails.length} dashed trail${trails.length === 1 ? "" : "s"} as the path${ramp ? `; a ramp up to your first floor (${(ramp.h / B).toFixed(0)} blocks up)` : ""}; scaled ${scale.toFixed(2)}x` });
    for (const m of modes) found.push({ kind: "ink", x: m.x, text: `✍ your trail climbs and drops ${m.swings} blocks through the structures, from block ${(m.x / B).toFixed(0)} to ${(m.x1 / B).toFixed(0)}: flown as a ${m.mode === "ufo" ? "UFO" : m.mode} along it${m.sealed ? `; closed with a floor and a roof (${((m.sealed[1] - m.sealed[0]) / B).toFixed(0)} blocks apart) so your doors are the only way through` : ""}` });
    return { sketch: sk, found, scale };
  }

  // ---- readLayout: a WHOLE LEVEL drawn 1:1 in GD units (the RGB dream sketch, Evgeni 2026-12-14: "all are floating
  // structures, 1 block gaps. only spikes"). Unlike read(): no scaling, no lift, no ramp; the board's x / y ARE the level's.
  //   white boxes (one or several strokes round a box)  -> solid blocks on the 30-unit grid (a column of a box = its rows)
  //   a white V / Λ (open, <= 90 wide, apex mid-stroke)  -> spikes standing on / hanging under the nearest box edge
  //   a small loop round an orb stamp                    -> nothing (he circles orbs)
  //   an open white line that closes nothing              -> nothing (reported in found)
  //   a cyan / any trail-coloured stroke marked path, or every trail stroke joined -> the path, sorted by x
  //   stamps (portals, gravity, orbs, pads)               -> kept as they are
  // Only strokes whose colour passes opts.white (default: every channel >= 235, so the board's grey bar lines and coloured
  // section marks stay notes).
  //   const L = readLayout(sketch, { white }) -> { cells: [[c, r]], spikes: [{x, y, rot}], path: [[x, y]], stamps,
  //     objects (id 1 / 8), sketch (play pens: built blocks + spikes + the path), found }
  function readLayout(sk0, o = {}) {
    const isWhite = o.white || (c => rgb(c).every(v => v >= 235));
    const items = sk0.items || [], found = [];
    const stamps = items.filter(it => it.k === "stamp" && !it.off).map(clone);
    const orbs = stamps.filter(s => /^orb:/.test(s.what));
    const whites = items.filter(it => it.k === "stroke" && it.pts && it.pts.length > 1 && !it.path && isWhite(it.col) && len(it.pts) >= 15);
    const spikeOf = it => {
      if (isLoop(it.pts)) return null;
      const b = box(it.pts), w = b.x1 - b.x0, h = b.y1 - b.y0; if (w > 90 || w < 10 || h < 12 || h > 70) return null;
      const a = it.pts[0], z = it.pts[it.pts.length - 1], n = it.pts.length;
      let iMax = 0, iMin = 0; it.pts.forEach((p, i) => { if (p[1] > it.pts[iMax][1]) iMax = i; if (p[1] < it.pts[iMin][1]) iMin = i; });
      const mid = i => i > 0 && i < n - 1 && Math.min(it.pts[i][0] - b.x0, b.x1 - it.pts[i][0]) > w * 0.15;
      const ends = (a[1] + z[1]) / 2;
      if (mid(iMax) && b.y1 - ends > h * 0.6) return { up: true, x0: b.x0, x1: b.x1, base: ends, tip: b.y1 };
      if (mid(iMin) && ends - b.y0 > h * 0.6) return { up: false, x0: b.x0, x1: b.x1, base: ends, tip: b.y0 };
      return null;
    };
    const spk = [], walls = [];
    for (const it of whites) { const s = spikeOf(it); if (s) spk.push(s); else {
      const b = box(it.pts);
      if (isLoop(it.pts) && b.x1 - b.x0 < 70 && b.y1 - b.y0 < 70 && orbs.some(q => q.x > b.x0 && q.x < b.x1 && q.y > b.y0 && q.y < b.y1)) continue;   // a ring round an orb
      walls.push(it); } }
    // raster the box strokes (5 units), close small gaps, flood the outside: what the outside can't reach is a box
    const R = 5, D = o.close || 8, all = walls.flatMap(it => it.pts);
    const cells = [], spikes = [], objects = [];
    if (all.length) {
      const X0 = Math.min(...all.map(p => p[0])) - 30, Y0 = Math.min(...all.map(p => p[1])) - 30;
      const NX = Math.ceil((Math.max(...all.map(p => p[0])) + 30 - X0) / R), NY = Math.ceil((Math.max(...all.map(p => p[1])) + 30 - Y0) / R);
      const ink = new Uint8Array(NX * NY), d = Math.ceil(D / R);
      const dot = (x, y) => { const i = Math.round((x - X0) / R), j = Math.round((y - Y0) / R);
        for (let u = -d; u <= d; u++) for (let v = -d; v <= d; v++) { if (u * u + v * v > d * d) continue; const a = i + u, b = j + v; if (a >= 0 && b >= 0 && a < NX && b < NY) ink[b * NX + a] = 1; } };
      // a box left open at a corner: an end of a stroke within 45 of an end of another (or its own other end) is joined
      const ends = []; walls.forEach((it, w) => { ends.push([it.pts[0], w]); ends.push([it.pts[it.pts.length - 1], w]); });
      const seg = (p, q) => { const m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2)); for (let t = 0; t <= m; t++) dot(p[0] + (q[0] - p[0]) * t / m, p[1] + (q[1] - p[1]) * t / m); };
      ends.forEach(([p, w], i) => { let best = null, bd = o.bridge || 45;
        ends.forEach(([q, v], j) => { if (j === i || (v === w && (j ^ 1) !== i)) return; const dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd > 0.5 && dd < bd) { bd = dd; best = q; } });
        if (best) seg(p, best); });
      for (const it of walls) for (let k = 1; k < it.pts.length; k++) { const [ax, ay] = it.pts[k - 1], [bx, by] = it.pts[k], m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2));
        for (let t = 0; t <= m; t++) dot(ax + (bx - ax) * t / m, ay + (by - ay) * t / m); }
      const out = new Uint8Array(NX * NY), st = [0]; out[0] = 1;
      while (st.length) { const i = st.pop(), x = i % NX, y = (i - x) / NX;
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + u, b = y + v; if (a < 0 || b < 0 || a >= NX || b >= NY) continue; const q = b * NX + a; if (!out[q] && !ink[q]) { out[q] = 1; st.push(q); } } }
      // a closed shape = ink + the hole it closes; an open line has no hole and stays out. The ink is D wide, so pull
      // each edge back in by D (the drawn line is the box's edge)
      const hole = i => !out[i] && !ink[i];
      const solid = new Uint8Array(NX * NY);
      for (let i = 0; i < NX * NY; i++) if (!out[i]) solid[i] = 1;
      // drop ink blobs with no hole of their own (open lines): label solid components, keep those holding a hole
      const lab = new Int32Array(NX * NY).fill(-1); let nc = 0; const keep = [];
      for (let i = 0; i < NX * NY; i++) if (solid[i] && lab[i] < 0) { let has = false; const q = [i]; lab[i] = nc;
        while (q.length) { const k = q.pop(); if (hole(k)) has = true; const x = k % NX, y = (k - x) / NX;
          for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + u, b = y + v; if (a < 0 || b < 0 || a >= NX || b >= NY) continue; const r = b * NX + a; if (solid[r] && lab[r] < 0) { lab[r] = nc; q.push(r); } } }
        keep.push(has); if (!has) found.push({ kind: "open line", x: X0 + (i % NX) * R }); nc++; }
      const seen = new Set(), runs = [];
      const c0 = Math.floor((X0 + D) / B), c1 = Math.ceil((X0 + NX * R) / B);
      for (let c = c0; c <= c1; c++) {
        const i = Math.round((c * B + 15 - X0) / R); if (i < 0 || i >= NX) continue;
        let j = 0;
        while (j < NY) {
          const l = lab[j * NX + i]; if (l < 0 || !keep[l]) { j++; continue; }
          let k = j; while (k + 1 < NY && lab[(k + 1) * NX + i] === l) k++;
          runs.push({ c, l, lo: Y0 + j * R + D, hi: Y0 + k * R - D });   // the drawn edges
          j = k + 1;
        }
      }
      // one drawn box is one band of rows: a box drawn a little tilted (his RGB dream box at sketch x 13090-13337, its middle
      // 1 unit lower on the left, right on a half-row line) read column by column split into two rows touching only at a
      // corner, a "diagonal step" he never drew. Where the column middles of one shape spread under half a block, every
      // column takes the shape's median middle and height; a shape whose middles step by more (a drawn staircase) stays per column
      const med = v => { const s = v.slice().sort((p, q) => p - q); return s[s.length >> 1]; }, byL = new Map();
      for (const u of runs) { if (!byL.has(u.l)) byL.set(u.l, []); byL.get(u.l).push(u); }
      for (const us of byL.values()) { const mids = us.map(u => (u.lo + u.hi) / 2);
        if (Math.max(...mids) - Math.min(...mids) >= B / 2) continue;
        const m = med(mids), h = med(us.map(u => u.hi - u.lo)); for (const u of us) { u.lo = m - h / 2; u.hi = m + h / 2; } }
      for (const { c, lo, hi } of runs) {
        // he draws a 1-block box 35-60 tall: rows by the drawn height less a half block, placed round its middle
        const rows = Math.max(1, Math.round((hi - lo - 15) / B)), r0 = Math.round((lo + hi) / 2 / B - rows / 2), r1 = r0 + rows;
        for (let r = r0; r < r1; r++) { const key = c + "," + r; if (!seen.has(key)) { seen.add(key); cells.push([c, r]); } }
      }
    }
    const solidAt = new Set(cells.map(([c, r]) => c + "," + r));
    // spikes: n = his width / 40, on the column under each, standing on the top (hanging under the bottom) nearest his base
    for (const s of spk) {
      const n = Math.max(1, Math.round((s.x1 - s.x0) / 40)), xm = (s.x0 + s.x1) / 2;
      for (let k = 0; k < n; k++) {
        const c = Math.floor((xm + (k - (n - 1) / 2) * B) / B);
        let best = null;
        for (const [cc, r] of cells) if (cc === c) { const edge = s.up ? (r + 1) * B : r * B;
          if (s.up ? solidAt.has(c + "," + (r + 1)) : solidAt.has(c + "," + (r - 1))) continue;
          if (Math.abs(edge - s.base) < 40 && (!best || Math.abs(edge - s.base) < Math.abs(best - s.base))) best = edge; }
        if (best == null) { best = Math.round(s.base / B) * B; found.push({ kind: "spike on nothing", x: c * B + 15 }); }
        const sp = { x: c * B + 15, y: s.up ? best + 15 : best - 15, rot: s.up ? 0 : 180 };
        if (!spikes.some(q => q.x === sp.x && q.y === sp.y)) spikes.push(sp);
      }
    }
    // spikes drawn as separate V's one block apart read as spike, gap, spike: he means them side by side (Evgeni
    // 2026-12-14: "a triple spike jump ( with just 2 spikes and 1 missing in the middle ), i dont want it"), so a row's
    // spikes with one-block gaps are packed together round their middle, where every one still stands on a block
    { const rowsOf = new Map(); for (const q of spikes) { const k = q.y + "|" + q.rot; if (!rowsOf.has(k)) rowsOf.set(k, []); rowsOf.get(k).push(q); }
      for (const row of rowsOf.values()) { row.sort((p, q) => p.x - q.x);
        for (let i = 0; i < row.length;) { let j = i; while (j + 1 < row.length && row[j + 1].x - row[j].x <= 2 * B) j++;
          const g = row.slice(i, j + 1); i = j + 1; if (g.length < 2 || g[g.length - 1].x - g[0].x === (g.length - 1) * B) continue;
          const m = g.reduce((u, q) => u + q.x, 0) / g.length, c0 = Math.round((m - 15) / B - (g.length - 1) / 2), q0 = g[0];
          const under = q0.rot ? (q0.y + 15) / B : (q0.y - 15) / B - 1;
          if (!g.every((_, k) => solidAt.has((c0 + k) + "," + under))) continue;
          g.forEach((q, k) => { q.x = (c0 + k) * B + 15; });
          found.push({ kind: "spikes packed", x: g[0].x, n: g.length }); } } }
    // the path: strokes he marked path, else every trail-coloured stroke, joined and sorted by x
    const trail = items.filter(it => it.k === "stroke" && it.pts && (it.path || it.pen === "path" || (!isWhite(it.col) && it.pen === "note" && kindOf(it.col) === "trail" && o.trailCol && it.col === o.trailCol)));
    const path = trail.flatMap(it => it.pts).map(p => [p[0], p[1]]).sort((a, b) => a[0] - b[0]);
    for (const [c, r] of cells) objects.push({ id: 1, x: c * B + 15, y: r * B + 15 });
    for (const s of spikes) objects.push({ id: 8, x: s.x, y: s.y, rot: s.rot });
    const sketch = { v: sk0.v || 1, name: sk0.name, speed: sk0.speed, song: sk0.song, items: [
      ...stamps,
      { k: "stroke", pen: "platform", pts: [[0, 0], [1, 0]], built: objects.filter(b => b.id === 1) },
      { k: "stroke", pen: "spikes", pts: [[0, 0], [1, 0]], built: objects.filter(b => b.id === 8) },
      ...(path.length > 1 ? [{ k: "stroke", pen: "path", pts: path, layout: true }] : [])] };
    return { cells, spikes, path, stamps, objects, sketch, found };
  }
  // ---- pieces from the prison ship re-sketch (Evgeni 2026-12-15: a cave with red gate columns, islands, sleeping guards):
  // clipX(pts, x0, x1)  a polyline cut to x0..x1, the cut points interpolated (null when nothing is left)
  function clipX(pts, x0, x1) {
    const out = [], at = (a, b, x) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / ((b[0] - a[0]) || 1e-9)], inside = p => p[0] >= x0 && p[0] <= x1;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[i - 1];
      if (q && inside(p) !== inside(q)) out.push(at(q, p, inside(p) ? (q[0] < x0 ? x0 : x1) : (p[0] < x0 ? x0 : x1)));
      if (inside(p)) out.push(p.slice()); }
    return out.length > 1 ? out : null;
  }
  // trimGates(gates, blockers, need): his gate strokes (red uprights between islands) pulled back at their ends until each end
  // has `need` units of clear room to the nearest other thing beyond it (blockers: [{x, y, r}] points / circles, white strokes
  // densified; other gates count too) -- his gaps are drawn a block or two wide, a ship needs ~4. Gates shorter than o.min
  // (60) after trimming stay that short. Returns new polylines (GD units).
  function trimGates(gates, blockers, need, o = {}) {
    const G = gates.map(g => g.map(p => p.slice())), MIN = o.min || 60;
    const pts = gi => { const out = []; G.forEach((g, j) => { if (j === gi) return; for (let i = 1; i < g.length; i++) { const [ax, ay] = g[i - 1], [bx, by] = g[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 8)); for (let k = 0; k <= n; k++) out.push({ x: ax + (bx - ax) * k / n, y: ay + (by - ay) * k / n, r: 0 }); } }); return out; };
    const shorten = (g, end, d) => { const p = end ? g.slice().reverse() : g.slice(); let left = d;
      while (p.length > 1 && left > 0) { const [ax, ay] = p[0], [bx, by] = p[1], L = Math.hypot(bx - ax, by - ay); if (L <= left) { p.shift(); left -= L; continue; } p[0] = [ax + (bx - ax) * left / L, ay + (by - ay) * left / L]; left = 0; }
      return end ? p.reverse() : p; };
    const glen = g => len(g);
    for (let pass = 0; pass < 12; pass++) { let moved = false;
      G.forEach((g, gi) => [0, 1].forEach(end => {
        const E = end ? g[g.length - 1] : g[0], P = end ? g[g.length - 2] : g[1], dx = E[0] - P[0], dy = E[1] - P[1], dl = Math.hypot(dx, dy) || 1;
        let d = Infinity; for (const b of blockers.concat(pts(gi))) { const vx = b.x - E[0], vy = b.y - E[1]; if ((vx * dx + vy * dy) / dl < -6) continue; d = Math.min(d, Math.hypot(vx, vy) - (b.r || 0)); }
        if (d < need && glen(g) > MIN) { const cut = Math.min(need - d + 2, glen(g) - MIN); if (cut > 0.5) { G[gi] = g = shorten(g, end, cut); moved = true; } }
      }));
      if (!moved) break; }
    return G;
  }
  // ways(reg, from, to, o): up to o.k (3) different ways through a region's air from cell `from` to cell `to` (airPath each),
  // a later way kept off where an earlier one crossed each of o.cuts [[x0, x1]...] (gate columns, GD units): cells within
  // o.apart (3) rows of the earlier crossing are closed there. o.block: cells never used. -> [[[x, y]...]...]
  function ways(reg, from, to, o = {}) {
    const k = o.k || 3, apart = o.apart == null ? 3 : o.apart, C = reg.cell, out = [], blk = new Set(o.block || []);
    for (let n = 0; n < k; n++) {
      const p = airPath(reg, from, to, { block: blk }); if (!p) break; out.push(p);
      for (const [x0, x1] of o.cuts || []) { const ys = p.filter(q => q[0] >= x0 && q[0] <= x1).map(q => q[1]); if (!ys.length) continue;
        const r0 = Math.floor(Math.min(...ys) / C) - apart, r1 = Math.floor(Math.max(...ys) / C) + apart;
        for (let c = Math.floor(x0 / C) - 1; c <= Math.floor(x1 / C) + 1; c++) for (let r = r0; r <= r1; r++) blk.add(c + "," + r); }
    }
    return out;
  }

  // gateTunnel(o)  a low flying tunnel with gates you fly THROUGH (Evgeni 2026-12-16 on the prison ship cave: "we need to fly way
  // too much up, and I can't see anything ... go back to some other tunnels that you don't need to fly that much higher. And
  // let's not block exactly the path ... block something more soft, like some gates that we pass during the flights"). The air
  // is a band o.band rows tall (fits GD's view at zoom 0.7 with its walls) whose floor steps at most one row between gates and
  // stays within o.wander rows of the entry; every o.every columns a gate column crosses the band with o.lanes windows; each
  // lane (a way the roommate may fly, rolled per attempt) passes one window of every gate, the lanes swap windows gate by gate
  // so each way weaves. o: {c0, c1, cell (30), entry: [r0, r1], exit: [r0, r1], band (11), lanes (3), every (16), wander (2),
  // keep: [cols with no gate near], at: [gate columns, in place of every], seed}. -> {air, solid, runs, cell, c0, c1, r0, r1, floorOf(c), gates: [{x, y0, y1,
  // win: [[lo, hi]...], slot: [window per lane]}], ways: [[[x, y]...] per lane]} (GD units; same shape as regions() + ways())
  function gateTunnel(o) {
    const C = o.cell || 30, c0 = o.c0, c1 = o.c1, band = o.band || 11, nl = o.lanes || 3, every = o.every || 16, wander = o.wander == null ? 2 : o.wander;
    let s = (o.seed || 1) >>> 0; const rnd = () => (s = Math.imul(s ^ (s >>> 15), 0x2C1B3C6D) + 0x9E3779B9 >>> 0, (s >>> 8) / 16777216);
    const key = (c, r) => c + "," + r, keep = o.keep || [];
    // gate columns, none within 5 columns of a kept column (portals) or the ends
    const gx = o.at ? o.at.slice() : []; if (!o.at) for (let c = c0 + 10; c < c1 - 8; c += every) { const k = keep.find(q => Math.abs(q - c) < 6); if (k != null) { c = k + 6 - every; continue; } gx.push(c); }
    // the floor per stretch between gates: the entry's floor minus the slack, then steps of at most one row
    const eMid = (o.entry[0] + o.entry[1]) / 2, xMid = (o.exit[0] + o.exit[1]) / 2, base = Math.round(eMid - band / 2 + 0.5);
    const lo = Math.max(o.exit[1] + 1, o.entry[1] + 1) - band, hi = Math.min(o.exit[0], o.entry[0]);   // a floor every mouth fits in
    const stops = [c0].concat(gx.map((g, i) => i + 1 < gx.length ? Math.round((g + gx[i + 1]) / 2) : g + 6), [c1 + 1]);
    const F = [Math.max(lo, Math.min(hi, base))];
    for (let i = 1; i < stops.length - 1; i++) { const p = F[i - 1], d = rnd() < 0.4 ? 0 : rnd() < 0.5 ? 1 : -1, last = i >= stops.length - 3;
      F.push(Math.max(last ? lo : base - wander, Math.min(last ? hi : base + wander, p + d))); }
    const floorOf = c => { for (let i = 0; i < stops.length - 1; i++) if (c < stops[i + 1]) return F[i]; return F[F.length - 1]; };
    const air = new Set();
    for (let c = c0; c <= c1; c++) { const f = floorOf(c);
      const [a, b] = c === c0 ? o.entry : c === c1 ? o.exit : [f, f + band - 1];
      for (let r = a; r <= b; r++) air.add(key(c, r)); }
    let r0 = 1e9, r1 = -1e9; for (const k of air) { const r = +k.split(",")[1]; r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
    r0 -= 6; r1 += 6;
    const solid = new Map();
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) { if (air.has(key(c, r))) continue;
      let d = 9; for (let dc = -2; dc <= 2; dc++) for (let dr = -2; dr <= 2; dr++) if (air.has(key(c + dc, r + dr))) d = Math.min(d, Math.max(Math.abs(dc), Math.abs(dr)));
      if (d <= 2) solid.set(key(c, r), d); }
    const runs = c => { const out = []; let st = null; for (let r = r0; r <= r1 + 1; r++) { const a = air.has(key(c, r)); if (a && st == null) st = r; if (!a && st != null) { out.push([st, r - 1]); st = null; } } return out; };
    // the gates: windows of equal height with a bar between, a short post at floor and roof
    const gates = gx.map((c, gi) => { const y0 = floorOf(c) * C, y1 = y0 + band * C, post = 12, bar = 25, h = (y1 - y0 - 2 * post - (nl - 1) * bar) / nl;
      const win = []; for (let k = 0; k < nl; k++) { const a = y0 + post + k * (h + bar); win.push([a, a + h]); }
      return { c, x: c * C + 15, y0, y1, win }; });
    // each lane's window per gate: a permutation per gate, so the lanes never share a window; a lane moves at most two windows
    let perm = [...Array(nl).keys()];
    gates.forEach((g, i) => { if (i) { for (let t = 0; t < 6; t++) { const q = perm.slice(); for (let k = q.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [q[k], q[j]] = [q[j], q[k]]; }
      if (q.some((v, l) => v !== perm[l])) { perm = q; break; } } } g.slot = perm.slice(); });
    const ways = [];
    for (let l = 0; l < nl; l++) { const P = [[c0 * C, eMid * C + C / 2]];
      for (const g of gates) { const [a, b] = g.win[g.slot[l]], m = (a + b) / 2; P.push([g.x - 75, m], [g.x + 75, m]); }
      P.push([(c1 + 1) * C, xMid * C + C / 2]); ways.push(P); }
    return { air, solid, runs, cell: C, c0, c1, r0, r1, floorOf, band, gates, ways };
  }
  OUT.SKETCHINK = { gateTunnel, readLayout, clipX, trimGates, ways, read, kindOf, isLoop, frame, shapes, columns, pathY, corners, regions, airPath, trailPath };
  if (typeof module !== "undefined" && module.exports === OUT) Object.assign(module.exports, OUT.SKETCHINK);
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
