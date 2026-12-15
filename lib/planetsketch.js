// Reading a sketch drawn over a PLANET strip (Rainbow Road, Evgeni 2026-12-15: he drew the layout on the sketch board doc
// rainbowroad_even, specs/rainbowroad_even.sketch.json) into items on the planet line of tools/planetlab.js. LOOP.md
// "Rainbow Road from his layout".
//   const PS = require("../lib/planetsketch.js");
//   const L = PS.read(sketch, { shift, k: 0.4, base: 5 })
//     -> { planets: [{ S, E, label }], fin: { S, E }, items: [...], path: [[x, h]...], pathAt(x) }
// Coordinates out: x on the line (sketch x - shift: x is time, 1 sketch unit = 1 GD unit at 1x), heights in units over the line's
// floor top (sketch y - base) * k. His freehand (the note pen, read like lib/sketchink.js: white = structure, a dashed coloured
// trail = the path) is turned into:
//   { k: "block", x, h }       a floor column (x = its centre on the 30-grid) h rows high (a box or step he drew on the floor)
//   { k: "spike", x, h }       a spike standing on the floor (h 0) or on a block top (h rows)
//   { k: "ceil", x, r }        a ceiling column whose underside is r rows over the floor (a box he drew up in the air)
//   { k: "hang", x, r }        a spike hanging from the ceiling at row r
//   { k: "orb", x, y } / { k: "grav", id, x, y } / { k: "portal", id, mode, x, y }   his stamps
// Shapes: strokes touching each other are one cluster; a cluster that reaches the floor (its lowest point under FLOOR_Y) is read
// by its TOP profile (pointed peaks = spikes, flat stretches = blocks), any other by its BOTTOM profile (pointed dips = hanging
// spikes, flat stretches = a ceiling). Pure JS (node and browser).
(function (OUT) {
  "use strict";
  const B = 30;
  const MODES = { spider: 1331, robot: 745, ship: 13, ufo: 111, ball: 47, cube: 12, wave: 660, swing: 1933 };
  const STRUCT = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ""); if (!m) return false; const v = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)), mx = Math.max(...v), mn = Math.min(...v); return mx > 200 && (mx - mn) / mx < 0.15; };
  function clusters(strokes) {
    const bb = strokes.map(s => { const xs = s.pts.map(p => p[0]), ys = s.pts.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
    const par = strokes.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i]));
    const near = (a, b, m) => a.x0 - m <= b.x1 && b.x0 - m <= a.x1 && a.y0 - m <= b.y1 && b.y0 - m <= a.y1;
    // touching = a point of one within 14 units of a segment of the other (bounding boxes alone glue a hanging spike to the floor)
    const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const touch = (s, t) => s.pts.some(p => { for (let j = 1; j < t.pts.length; j++) if (segD(p, t.pts[j - 1], t.pts[j]) < 14) return true; return t.pts.length === 1 && Math.hypot(p[0] - t.pts[0][0], p[1] - t.pts[0][1]) < 14; });
    for (let i = 0; i < strokes.length; i++) for (let j = i + 1; j < strokes.length; j++)
      if (near(bb[i], bb[j], 14) && (touch(strokes[i], strokes[j]) || touch(strokes[j], strokes[i]))) par[f(i)] = f(j);
    const g = {}; strokes.forEach((s, i) => (g[f(i)] = g[f(i)] || []).push(s));
    return Object.values(g);
  }
  // the profile of a cluster: for every x (step 4) the highest (top) / lowest (bottom) y its segments cross there
  function profile(cl, top) {
    const xs = cl.flatMap(s => s.pts.map(p => p[0])), x0 = Math.min(...xs), x1 = Math.max(...xs), out = [];
    for (let x = x0; x <= x1; x += 4) {
      let v = null;
      for (const s of cl) for (let j = 0; j < s.pts.length; j++) {
        const a = s.pts[j], b = s.pts[j + 1] || a;
        const lo = Math.min(a[0], b[0]) - 2, hi = Math.max(a[0], b[0]) + 2; if (x < lo || x > hi) continue;
        const y = b[0] === a[0] ? (top ? Math.max(a[1], b[1]) : Math.min(a[1], b[1])) : a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0])));
        if (v == null || (top ? y > v : y < v)) v = y;
      }
      if (v != null) out.push([x, v]);
    }
    return out;
  }
  // pointed extremes: a sample higher (top) / lower than everything within +-W, with the profile falling away by DEPTH both sides
  function points(pr, top, W, depth) {
    const sg = top ? 1 : -1, out = [];
    for (let i = 0; i < pr.length; i++) {
      const [x, y] = pr[i]; let ok = true, l = null, r = null;
      for (let j = 0; j < pr.length && ok; j++) { const d = pr[j][0] - x; if (Math.abs(d) <= W && sg * (pr[j][1] - y) > 0) ok = false;
        if (d < -W * 0.4 && d >= -W) l = l == null ? pr[j][1] : (top ? Math.min(l, pr[j][1]) : Math.max(l, pr[j][1]));
        if (d > W * 0.4 && d <= W) r = r == null ? pr[j][1] : (top ? Math.min(r, pr[j][1]) : Math.max(r, pr[j][1])); }
      if (!ok) continue;
      const fallL = l == null ? depth : sg * (y - l), fallR = r == null ? depth : sg * (y - r);
      if (fallL >= depth * 0.6 && fallR >= depth * 0.6 && (fallL >= depth || fallR >= depth) && !out.some(p => Math.abs(p[0] - x) < W)) out.push([x, y]);
    }
    return out;
  }
  // where a drawn spike's base ends on each side (sketch x): the cluster's ends, or halfway to the next point in its cluster
  function feetOf(sp, x, x0, x1) {
    const xs = sp.map(p => p[0]).sort((p, q) => p - q), i = xs.indexOf(x);
    return [i > 0 ? (xs[i - 1] + x) / 2 : x0, i < xs.length - 1 ? (xs[i + 1] + x) / 2 : x1];
  }
  // 12-15 his "when i draw 2 spikes together, they are together not apart like placed ... its a single hazard not something to
  // jump in the middle": spikes he draws side by side (feet within JOIN of each other, nothing he drew between them, the same
  // base) are ONE hazard: that many spikes touching, round the middle of the row he drew; a lone spike stays one spike
  const JOIN = 45;
  function rows(items, kind, base) {
    const sp = items.filter(it => it.k === kind).sort((p, q) => p.x - q.x), out = [];
    let run = [];
    const flush = () => {
      if (run.length < 2) { out.push(...run.map(q => ({ k: kind, x: q.x, [base]: q[base] }))); run = []; return; }
      // as many spikes as he drew, side by side, round the middle of what he drew (his spikes are ~3 blocks wide on the board:
      // filling every column he covered made rows no jump or orb can cross)
      const mid = (run[0].x + run[run.length - 1].x) / 2, c0 = Math.round((mid - (run.length - 1) * B / 2 - 15) / B) * B + 15;
      run.forEach((q, i) => out.push({ k: kind, x: c0 + i * B, [base]: q[base], row: run.length }));
      run = [];
    };
    for (const q of sp) {
      const p = run[run.length - 1];
      const between = p && items.some(it => (it.k === "block" || it.k === "ceil") && !it.under && it.x > p.x + 15 && it.x < q.x - 15 &&
        (kind === "spike" ? it.k === "block" && it.h > p.h : false));
      if (p && q.feet[0] - p.feet[1] < JOIN && q[base] === p[base] && !between) run.push(q); else { flush(); run.push(q); }
    }
    flush();
    return out;
  }
  function read(sk, o) {
    o = o || {};
    const k = o.k || 0.4, base = o.base == null ? 5 : o.base, shift = o.shift || 0, STRIP = o.strip || 380, FLOOR_Y = o.floorY || 45;
    const X = sx => sx - shift, H = sy => (sy - base) * k;
    const items = [], notes = [];
    // the strip: coloured bars at y 400 with their labels (planets, dashes, the final dash)
    const labels = sk.items.filter(it => it.k === "text" && Math.abs(it.y - 418) < 4);
    const bars = sk.items.filter(it => it.k === "stroke" && Math.abs(it.pts[0][1] - 400) < 2 && it.pts.length === 2);
    const barAt = lb => bars.find(b => Math.abs(b.pts[0][0] - lb.x + 4) < 8);
    const planets = [], dashes = []; let fin = null, glide = null;
    for (const lb of labels) { const b = barAt(lb); if (!b) continue; const S = b.pts[0][0], E = b.pts[1][0];
      if (/planet/i.test(lb.text)) planets.push({ S, E, label: lb.text }); else if (/final/i.test(lb.text)) fin = { S, E, label: lb.text };
      else if (/dash/i.test(lb.text)) dashes.push({ S, E, label: lb.text }); else if (/glide/i.test(lb.text)) glide = { S, E }; }
    planets.sort((p, q) => p.S - q.S);
    // structures
    const white = sk.items.filter(it => it.k === "stroke" && STRUCT(it.col) && it.pts.some(p => p[1] < STRIP - 10) && Math.max(...it.pts.map(p => p[1])) < STRIP + 30);
    for (const cl of clusters(white)) {
      const ys = cl.flatMap(s => s.pts.map(p => p[1])), xs = cl.flatMap(s => s.pts.map(p => p[0]));
      const cx0 = Math.min(...xs), cx1 = Math.max(...xs);
      if (Math.min(...ys) < FLOOR_Y) {
        const pr = profile(cl, true), sp = points(pr, true, 36, 30 / k * 0.6);
        // flat stretches: a column (30 units on the line) whose top samples stay within 22 sketch units, 40+ over the floor,
        // and away from a spike's flanks
        const cols = {};
        for (const [x, y] of pr) { if (sp.some(p => Math.abs(p[0] - x) < 30)) continue; const c = Math.floor(X(x) / B); (cols[c] = cols[c] || []).push(y); }
        for (const c in cols) { const v = cols[c]; if (v.length < 4) continue; const mx = Math.max(...v), mn = Math.min(...v);
          if (mn < base + 34 || mx - mn > 22) continue;
          const h = Math.max(1, Math.round(H((mx + mn) / 2) / B)); items.push({ k: "block", x: +c * B + 15, h }); }
        for (const [x, y] of sp) {
          // its base: the lowest top within its flanks (a spike on a step stands on the step)
          let b0 = Infinity; for (const [x2, y2] of pr) if (Math.abs(x2 - x) <= 40) b0 = Math.min(b0, y2);
          const hb = Math.max(0, Math.round(H(b0) / B)), cx = Math.floor(X(x) / B) * B + 15;
          items.push({ k: "spike", x: cx, h: hb, feet: feetOf(sp, x, cx0, cx1).map(X) });
          if (hb > 0) items.push({ k: "block", x: cx, h: hb, under: true });
        }
      } else {
        const pr = profile(cl, false), sp = points(pr, false, 36, 30 / k * 0.6), cols = {};
        for (const [x, y] of pr) { if (sp.some(p => Math.abs(p[0] - x) < 24)) continue; const c = Math.floor(X(x) / B); (cols[c] = cols[c] || []).push(y); }
        const ceil = {};
        for (const c in cols) { const v = cols[c]; if (v.length < 3) continue; const mn = Math.min(...v);
          ceil[c] = Math.max(2, Math.round(H(mn) / B)); }
        // the ceiling's underside: one row per run of columns (his boxes are hand drawn: the median of the run), a narrow
        // lower part (a pillar hanging from it) keeps its own
        const cs = Object.keys(ceil).map(Number).sort((p, q) => p - q);
        const runs = []; for (const c of cs) { const r = runs[runs.length - 1]; if (r && c === r[r.length - 1] + 1) r.push(c); else runs.push([c]); }
        for (const run of runs) { const med = run.map(c => ceil[c]).sort((p, q) => p - q)[run.length >> 1];
          for (const c of run) items.push({ k: "ceil", x: c * B + 15, r: ceil[c] < med - 1 ? ceil[c] : med }); }
        for (const [x] of sp) { const cx = Math.floor(X(x) / B) * B + 15, feet = feetOf(sp, x, cx0, cx1).map(X);
          // the ceiling it hangs from: the nearest ceiling column's row
          let best = null; for (const it of items) if (it.k === "ceil" && Math.abs(it.x - cx) < 150 && (!best || Math.abs(it.x - cx) < Math.abs(best.x - cx))) best = it;
          if (best) { items.push({ k: "hang", x: cx, r: best.r, feet }); if (!items.some(it => it.k === "ceil" && it.x === cx)) items.push({ k: "ceil", x: cx, r: best.r }); }
          else notes.push(`a hanging point at ${Math.round(X(x))} with no ceiling: left out`); }
        if (!runs.length) notes.push(`a shape at ${Math.round(X(cx0))}-${Math.round(X(cx1))} read as nothing`);
      }
    }
    // one column = one thing: the highest block wins; spikes and ceilings sorted by x
    const blk = {}; for (const it of items.filter(it => it.k === "block")) blk[it.x] = Math.max(blk[it.x] || 0, it.h);
    const cel = {}; for (const it of items.filter(it => it.k === "ceil")) cel[it.x] = Math.min(cel[it.x] || 99, it.r);
    const out = [];
    for (const x in blk) out.push({ k: "block", x: +x, h: blk[x] });
    for (const x in cel) out.push({ k: "ceil", x: +x, r: cel[x] });
    const seen = {}; for (const it of [...rows(items, "spike", "h"), ...rows(items, "hang", "r")]) { const key = it.k + it.x; if (!seen[key]) { seen[key] = 1; out.push(it); } }
    // the path: the dashed coloured trail (every stroke of the trail colour over the strip)
    const trailCol = o.trail || "#6ad1ff";
    const pts = sk.items.filter(it => it.k === "stroke" && it.col === trailCol && it.pts.every(p => p[1] < STRIP)).flatMap(s => s.pts).map(p => [X(p[0]), H(p[1])]).sort((p, q) => p[0] - q[0]);
    const path = []; for (const p of pts) { const q = path[path.length - 1]; if (q && p[0] - q[0] < 6) { q[1] = (q[1] + p[1]) / 2; q.n = (q.n || 1) + 1; } else path.push([p[0], p[1]]); }
    const pathAt = x => { if (!path.length || x < path[0][0] || x > path[path.length - 1][0]) return null;
      let lo = 0, hi = path.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m][0] <= x) lo = m; else hi = m; }
      const a = path[lo], b = path[hi]; return b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
    // stamps
    for (const it of sk.items.filter(it => it.k === "stamp")) {
      const [kind, what] = String(it.what).split(":"), x = X(it.x), y = Math.max(15, H(it.y));
      if (kind === "orb") out.push({ k: "orb", x: Math.round(x), y: Math.round(y), what });
      else if (kind === "grav") out.push({ k: "grav", id: what === "up" ? 11 : 10, x: Math.round(x), y: Math.round(y) });
      else if (kind === "portal" && MODES[what]) out.push({ k: "portal", id: MODES[what], mode: what, x: Math.round(x), y: Math.round(y) });
      else notes.push("stamp " + it.what + " not read");
    }
    out.sort((p, q) => p.x - q.x);
    // a gravity portal up (to the clouds) that his ceiling starts a little after: the ceiling reaches back over the portal, so
    // the flipped player meets it instead of flying up past its front (his drawing is loose by a block or few; the sim found
    // a flip at 5170 under a ceiling from 5265 hits the ceiling's front face)
    for (const g of out.filter(q => q.k === "grav" && q.id === 11)) {
      const cs = out.filter(q => q.k === "ceil" && q.x > g.x - 15 && q.x < g.x + 180).sort((p, q) => p.x - q.x);
      if (!cs.length) continue;
      for (let x = cs[0].x - B; x >= Math.round((g.x - 30) / B) * B + 15; x -= B) out.push({ k: "ceil", x, r: cs[0].r, added: "over the gravity portal" });
    }
    return { planets: planets.map(p => ({ ...p, O: X(p.S), end: X(p.E) })), dashes, fin: fin && { ...fin, O: X(fin.S), end: X(fin.E) }, glide, items: out, path, pathAt, notes, k, base, shift };
  }
  OUT.PLANETSKETCH = { read, clusters, profile, points, MODES };
})(typeof module !== "undefined" && module.exports ? module.exports : (typeof window !== "undefined" ? (window.GD = window.GD || {}) : this));
