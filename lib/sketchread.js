// Reading a sketch's DESIGN before it is built (SKETCHBOARD.md "Reading the design"; Evgeni 2026-12-14: "i just dont want
// it to be mega slopy with the placements and deco ... now that you can translate sketches, you should be able to understand
// some of the symetry or thematic patterns that maybe not that easy to do in generations").
//
// A freehand drawing is the intent; its wobble is not. This pass runs on a COPY of the sketch before the layout fitter
// (lib/sketchfit.js fit, `read: false` = off) and turns the wobble into the design it stands for:
//   1. clean placement: stamps on the block grid (blocks / spikes / saws on cell centres, orbs / pads / portals on the
//      column centre and the half-block row), nearly flat platform / spike / deco lines made level, lines that nearly
//      share a height made to share it;
//   2. pieces: play and deco things drawn close together (within 2 blocks) form a piece (an obstacle, a motif);
//   3. REPEATS: pieces with the same make-up and shape (each part within ~0.8 block once lined up) are one motif drawn
//      several times: every copy becomes an exact copy of the best-drawn one (the one nearest the group's mean);
//   4. RHYTHM: three or more copies of a motif spaced nearly evenly get exactly even spacing (whole blocks);
//   5. MIRROR: a piece that is another one turned over (left-right: a ramp up then down; or top-bottom: a corridor's
//      floor and roof) is made an exact mirror; and inside one piece, parts that pair up round one axis are made exact;
//   6. a found list ({kind, text, x, items}) for the board's 🧩 step, so he sees what was read.
// Nothing is invented: only what he drew is made exact. A 📌 pinned item is never moved.
//
//   const R = require("../lib/sketchread.js");   // browser: GD.SKETCHREAD (after sketch.js)
//   const r = R.read(sketch) -> { sketch: cleaned copy, found: [...] }
// Pure JS (node and browser). Test: node tests/sketchread.js.
(function (OUT) {
  "use strict";
  const B = 30, H = 15;
  const clone = o => JSON.parse(JSON.stringify(o));
  const r1 = v => Math.round(v * 10) / 10;
  const GRID_STAMP = /^(spike|small spike|saw|small saw|big saw|block|slab)$/;
  const PLAY_PEN = { platform: 1, spikes: 1, deco: 1 };
  const pinned = it => !!(it && it.pin);
  const blk = x => (x / B).toFixed(1);

  // ---- 1. clean placement ----
  function snapStamp(s) {
    if (pinned(s) || /^prop:/.test(s.what)) return false;
    const x0 = s.x, y0 = s.y;
    s.x = Math.floor(s.x / B) * B + H;
    if (GRID_STAMP.test(s.what)) s.y = Math.floor(s.y / B) * B + H;
    else s.y = Math.round(s.y / H) * H;                     // orbs, pads, portals: the half-block row
    if (s.rot != null) s.rot = Math.round(s.rot / 45) * 45 % 360;
    return Math.abs(s.x - x0) > 0.5 || Math.abs(s.y - y0) > 0.5;
  }
  function levelLine(l) {
    if (pinned(l) || !l.pts || l.pts.length < 2) return null;
    const xs = l.pts.map(p => p[0]), ys = l.pts.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs), hgt = Math.max(...ys) - Math.min(...ys);
    if (w < 45 || hgt > Math.max(18, 0.12 * w)) return null;     // a slanted line is meant slanted
    const y = Math.round(ys.reduce((a, b) => a + b, 0) / ys.length / B) * B;
    l.pts = [[r1(Math.min(...xs)), y], [r1(Math.max(...xs)), y]];
    return y;
  }

  // ---- 2. pieces ----
  function box(it) {
    if (it.k === "stamp") return [it.x - H, it.y - H, it.x + H, it.y + H];
    const xs = it.pts.map(p => p[0]), ys = it.pts.map(p => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  const near = (a, b, d) => a[0] - d <= b[2] && b[0] - d <= a[2] && a[1] - d <= b[3] && b[1] - d <= a[3];
  function pieces(items) {
    const n = items.length, par = items.map((_, i) => i), bx = items.map(box);
    const find = i => par[i] === i ? i : (par[i] = find(par[i]));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++)
      if ((items[i].k === "stamp" && /^prop:/.test(items[i].what)) === (items[j].k === "stamp" && /^prop:/.test(items[j].what)) && near(bx[i], bx[j], 2 * B)) par[find(i)] = find(j);
    const g = new Map();
    items.forEach((it, i) => { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(it); });
    return [...g.values()].map(its => {
      const bs = its.map(box), x0 = Math.min(...bs.map(b => b[0])), y0 = Math.min(...bs.map(b => b[1]));
      const x1 = Math.max(...bs.map(b => b[2])), y1 = Math.max(...bs.map(b => b[3]));
      return { items: its, x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    }).sort((a, b) => a.x0 - b.x0);
  }
  const kindOf = it => it.k === "stamp" ? "s:" + it.what : "l:" + it.pen;
  // a part as points relative to the piece's anchor (stamps: their centre; lines: 6 points along them)
  function shape(it, ax, ay) {
    if (it.k === "stamp") return [[it.x - ax, it.y - ay]];
    const pts = it.pts.slice().sort((a, b) => a[0] - b[0]), out = [];
    for (let i = 0; i < 6; i++) { const t = i / 5 * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k;
      const p = pts[k], q = pts[k + 1] || p; out.push([p[0] + (q[0] - p[0]) * f - ax, p[1] + (q[1] - p[1]) * f - ay]); }
    return out;
  }
  // how far piece B is from piece A moved (and turned: mx / my = -1 mirrors about the piece's box centre); Infinity if
  // their make-up differs
  function diff(A, Bp, mx, my) {
    if (A.items.length !== Bp.items.length) return Infinity;
    const ka = A.items.map(kindOf).sort().join(), kb = Bp.items.map(kindOf).sort().join(); if (ka !== kb) return Infinity;
    if (Math.abs((A.x1 - A.x0) - (Bp.x1 - Bp.x0)) > 1.2 * B || Math.abs((A.y1 - A.y0) - (Bp.y1 - Bp.y0)) > 1.2 * B) return Infinity;
    const used = new Set(); let worst = 0;
    for (const a of A.items) {
      const sa = shape(a, A.cx, A.cy).map(p => [p[0] * mx, p[1] * my]); if (mx < 0 && a.k === "stroke") sa.reverse();
      let best = Infinity, bi = -1;
      Bp.items.forEach((b, i) => { if (used.has(i) || kindOf(b) !== kindOf(a)) return;
        const sb = shape(b, Bp.cx, Bp.cy); let d = 0; for (let k = 0; k < sa.length; k++) d = Math.max(d, Math.hypot(sa[k][0] - sb[k][0], sa[k][1] - sb[k][1]));
        if (d < best) { best = d; bi = i; } });
      if (bi < 0) return Infinity; used.add(bi); worst = Math.max(worst, best);
    }
    return worst;
  }
  // put copy B exactly as A, moved to B's anchor (turned by mx / my); returns false when a part of B is pinned
  function copyOnto(A, Bp, mx, my, ax, ay) {
    if (Bp.items.some(pinned)) return false;
    // move by whole blocks (or mirror about a block line), so parts on the grid stay on it
    const lock = (an, c, m) => m > 0 ? c + Math.round((an - c) / B) * B : Math.round((an + c) / B) * B - c;
    ax = lock(ax, A.cx, mx); ay = lock(ay, A.cy, my);
    const pool = Bp.items.slice(), out = [];
    for (const a of A.items) {
      const i = pool.findIndex(b => kindOf(b) === kindOf(a)); const b = pool.splice(i, 1)[0]; out.push(b);
      if (a.k === "stamp") { b.x = r1(ax + (a.x - A.cx) * mx); b.y = r1(ay + (a.y - A.cy) * my);
        if (mx < 0) b.flipX = !a.flipX; else if (a.flipX != null) b.flipX = a.flipX;
        if (my < 0) b.rot = ((a.rot || 0) + 180) % 360; else if (a.rot != null) b.rot = a.rot; }
      else b.pts = a.pts.map(p => [r1(ax + (p[0] - A.cx) * mx), r1(ay + (p[1] - A.cy) * my)]);
    }
    return true;
  }
  const TOL = 0.8 * B;

  function read(sk0, opts) {
    opts = opts || {};
    const sk = clone(sk0), found = [];
    const its = sk.items;
    // 1. placement
    let snapped = 0; for (const s of its) if (s.k === "stamp" && snapStamp(s)) snapped++;
    if (snapped) found.push({ kind: "grid", x: null, text: `${snapped} placed thing${snapped > 1 ? "s" : ""} put on the block grid` });
    const lines = its.filter(l => l.k === "stroke" && PLAY_PEN[l.pen]);
    let levelled = 0; const ys = [];
    for (const l of lines) { const y = levelLine(l); if (y != null) { levelled++; ys.push({ l, y }); } }
    if (levelled) found.push({ kind: "level", x: null, text: `${levelled} nearly flat line${levelled > 1 ? "s" : ""} made level` });
    // 2-5 on the play and deco things (not the ground line: the fitter reads it; not path / notes / text / presses)
    const parts = its.filter(it => (it.k === "stamp") || (it.k === "stroke" && PLAY_PEN[it.pen] && it.pts && it.pts.length > 1));
    const ps = pieces(parts).filter(p => p.items.length >= 1);
    const done = new Set();
    // 3. repeats (same way round)
    for (let i = 0; i < ps.length; i++) {
      if (done.has(i)) continue;
      const grp = [i];
      for (let j = i + 1; j < ps.length; j++) if (!done.has(j) && diff(ps[i], ps[j], 1, 1) <= TOL) grp.push(j);
      if (grp.length < 2 || ps[i].items.length === 1 && ps[i].items[0].k === "stamp" && grp.length < 3) continue;   // one lone stamp twice is not a motif
      grp.forEach(k => done.add(k));
      // the best-drawn copy: least far from all the others
      let ref = grp[0], bestS = Infinity;
      for (const a of grp) { let s = 0; for (const b of grp) if (a !== b) s += diff(ps[a], ps[b], 1, 1); if (s < bestS) { bestS = s; ref = a; } }
      const A = ps[ref];
      // 4. rhythm: anchors evenly spaced in x when they nearly are; heights: the same when they nearly are
      let xs = grp.map(k => ps[k].cx), even = false, step = 0;
      if (grp.length >= 3) {
        const gaps = xs.slice(1).map((x, k) => x - xs[k]), med = gaps.slice().sort((a, b) => a - b)[gaps.length >> 1];
        if (med > 0 && gaps.every(g => Math.abs(g - med) <= Math.max(0.2 * med, 20))) { step = Math.round(med / B) * B || B; even = true;
          const x0 = xs[0]; xs = xs.map((_, k) => x0 + k * step); }
      }
      const cys = grp.map(k => ps[k].cy), mean = cys.reduce((a, b) => a + b, 0) / cys.length, flat = cys.every(y => Math.abs(y - mean) < 0.6 * B);
      let moved = 0;
      grp.forEach((k, n) => { if (k === ref && !even && !flat) return;
        if (copyOnto(A, ps[k], 1, 1, xs[n], flat ? A.cy : ps[k].cy)) moved++; });
      const what = A.items.length === 1 ? (A.items[0].what || A.items[0].pen) : `a ${A.items.length}-part piece`;
      found.push({ kind: "repeat", x: r1(A.x0), items: grp.length,
        text: `🔁 ${what} drawn ${grp.length} times from block ${blk(ps[grp[0]].x0)}: made exact copies${even ? `, every ${step / B} blocks` : ""}${flat ? ", at one height" : ""}` });
    }
    // 5a. mirror pairs between pieces (left-right, then top-bottom)
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      if (done.has(i) || done.has(j) || ps[i].items.length < 2 && ps[i].items[0].k === "stamp") continue;
      for (const [mx, my, name] of [[-1, 1, "left-right"], [1, -1, "top-bottom"]]) {
        if (diff(ps[i], ps[j], mx, my) > TOL || diff(ps[i], ps[j], 1, 1) <= TOL) continue;
        if (my < 0 && Math.abs(ps[i].cx - ps[j].cx) > 3 * B) continue;            // a floor / roof pair stands over itself
        const ax = my < 0 ? ps[i].cx : ps[j].cx, ay = my < 0 ? ps[j].cy : (Math.abs(ps[i].cy - ps[j].cy) < 0.6 * B ? ps[i].cy : ps[j].cy);
        if (copyOnto(ps[i], ps[j], mx, my, ax, ay)) {
          done.add(i); done.add(j);
          found.push({ kind: "mirror", x: r1(ps[i].x0), items: 2, text: `🪞 the piece at block ${blk(ps[j].x0)} mirrors the one at ${blk(ps[i].x0)} (${name}): made exact` });
        }
        break;
      }
    }
    // 5b. symmetry inside one piece: parts pairing up round one vertical axis
    for (let i = 0; i < ps.length; i++) {
      const P = ps[i]; if (done.has(i) || P.items.length < 3 || P.items.some(pinned)) continue;
      const st = P.items.filter(it => it.k === "stamp"); if (st.length < 3) continue;
      const ax = Math.round(P.cx / H) * H; let pairs = 0, lone = 0; const used = new Set();
      for (const a of st) { if (used.has(a)) continue;
        const b = st.find(o => o !== a && !used.has(o) && o.what === a.what && Math.abs((o.x - ax) + (a.x - ax)) < 0.7 * B && Math.abs(o.y - a.y) < 0.7 * B);
        if (b) { used.add(a); used.add(b); pairs++; } else if (Math.abs(a.x - ax) < 0.5 * B) { used.add(a); } else lone++; }
      if (pairs >= 1 && !lone) {
        for (const a of st) { const b = st.find(o => o !== a && o.what === a.what && Math.abs((o.x - ax) + (a.x - ax)) < 0.7 * B && Math.abs(o.y - a.y) < 0.7 * B);
          if (b && a.x < b.x) { const d = r1((b.x - a.x) / 2), y = r1((a.y + b.y) / 2); a.x = ax - d; b.x = ax + d; a.y = b.y = y; }
          else if (!b) a.x = ax; }
        done.add(i);
        found.push({ kind: "symmetric", x: r1(P.x0), items: 1, text: `🪞 the piece at block ${blk(P.x0)} is symmetric round block ${blk(ax)}: made exact` });
      }
    }
    return { sketch: sk, found };
  }

  OUT.SKETCHREAD = { read, pieces, diff };
  if (typeof module !== "undefined" && module.exports === OUT) Object.assign(OUT, OUT.SKETCHREAD);
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
