#!/usr/bin/env node
// Usage: node tools/camzoom.js <level.gdlvl> [...]   -- camera-locked deco that a zoom pushes off its spot (or off screen)
//
// GD's camera keeps the player 0.36 of the view's width from its left edge, and the view is 569 / zoom units wide, so a
// zoom moves the camera's position against the player: cam.x - player.x = -0.36 * 569 / zoom (measured on HouseAdventure r8's
// probe log, 2026-11-30: zoom 0.75 -> 1.8 took it from -276.7 to -113.8). Anything locked to the camera's x (move 901 key
// 141) rides that position, so it slides by 0.36 * 569 * (1/z0 - 1/z1) during the zoom -- the computer at the end of
// HouseAdventure went off the right edge (Evgeni: "the computer goes off screen ... cant see the gameplay").
//
// hold(T, X, groups, z0, z1, t, dur, ease) = move triggers that cancel that slide for the given groups, in n linear steps
// along GD's own curve (the zoom eases z, the slide goes with 1/z). The check: each camera-locked group of 8+ objects that
// is in view before a zoom and out of view (its centre off the window) after, unless something else moved it there.
const CAM_LEFT = 0.36 * 569;
const shift = (z0, z1) => CAM_LEFT * (1 / z0 - 1 / z1);

function easeIn(type, r, u) { if (u <= 0) return 0; if (u >= 1) return 1;
  if (type === 2) return Math.pow(u, r); if (type === 3) return Math.pow(u, 1 / r);
  if (type === 1) { const v = u * 2; return v < 1 ? 0.5 * Math.pow(v, r) : 1 - 0.5 * Math.pow(2 - v, r); } return u; }

function hold(T, X, groups, z0, z1, t, dur, ease = 0, n = 8) {
  const out = [], zAt = u => z0 + (z1 - z0) * easeIn(ease, 2, u);
  if (!(dur > 0)) { for (const g of groups) out.push(T.move(X(t), g, -shift(z0, z1), 0, 0, 0)); return out; }
  for (let i = 0; i < n; i++) { const a = zAt(i / n), b = zAt((i + 1) / n), d = -shift(a, b);
    for (const g of groups) out.push(T.move(X(t + dur * i / n), g, d, 0, dur / n, 0)); }
  return out;
}

module.exports = { CAM_LEFT, shift, hold };

if (require.main === module) {
  const SV = require("./sceneview.js"), { GD } = require("./io.js");
  const files = process.argv.slice(2).filter(a => !a.startsWith("--"));
  if (!files.length) { console.log("usage: node tools/camzoom.js <level.gdlvl> [...]"); process.exit(1); }
  let bad = 0;
  for (const f of files) {
    const P = SV.prepare(f), V = P.V, flags = [];
    const box = (g, t, st) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0, a = 0;
      for (const i of GD.VFX.members(V, g)) { const q = GD.VFX.pose(V, st, P.objs[i], i) || P.objs[i]; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); n++; a = Math.max(a, P.alphaOf(i, st)); }
      return n ? { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, n, a } : null; };
    const locked = []; for (const g in V.move) if (V.move[g].some(e => e.camX)) locked.push(+g);
    for (const z of V.zoom) { const t0 = Math.max(0, z.t - 0.05), t1 = Math.min(P.endT, z.t + z.dur + 0.1); if (t1 <= t0) continue;
      const s0 = P.state(t0), s1 = P.state(t1), w0 = P.view(t0, s0), w1 = P.view(t1, s1);
      const inside = (b, w) => b.cx > w.x0 && b.cx < w.x1 && b.cy > w.y0 && b.cy < w.y1;
      for (const g of locked) { const b0 = box(g, t0, s0), b1 = box(g, t1, s1); if (!b0 || !b1 || b0.n < 8 || b0.a < 0.05 || b1.a < 0.05) continue;
        if (inside(b0, w0) && !inside(b1, w1)) flags.push(`OFF  group ${g} (${b0.n} objects) leaves the view in the zoom to ${z.to} at ${z.t.toFixed(2)} s (centre ${b1.cx.toFixed(0)}, view ${w1.x0.toFixed(0)}..${w1.x1.toFixed(0)})`); } }
    // and anything camera-locked that is drawn with its centre off the view while a zoom holds (it rides the view, so it was
    // meant to be seen): sampled every 0.25 s from the first zoom on, one line per group (its first moment)
    if (V.zoom.length) { const seen = new Set(flags.map(l => +l.split(" ")[3]));
      for (let t = V.zoom[0].t; t <= P.endT; t += 0.25) { const st = P.state(t); if (Math.abs((st.zoom || 1) - 1) < 0.02) continue; const w = P.view(t, st);
        for (const g of locked) { if (seen.has(g)) continue; const b = box(g, t, st); if (!b || b.n < 3 || b.a < 0.05) continue;
          const lk = V.move[g].some(e => e.camX && e.t <= t && (e.dur < 0 || e.t + e.dur >= t)); if (!lk) continue;
          if (!(b.cx > w.x0 && b.cx < w.x1 && b.cy > w.y0 && b.cy < w.y1)) { seen.add(g); flags.push(`OFF  group ${g} (${b.n} objects) drawn off the view at ${t.toFixed(2)} s, zoom ${(+st.zoom).toFixed(2)} (centre ${b.cx.toFixed(0)},${b.cy.toFixed(0)}, view ${w.x0.toFixed(0)}..${w.x1.toFixed(0)} x ${w.y0.toFixed(0)}..${w.y1.toFixed(0)})`); } } } }
    console.log(`${f}: ${flags.length ? flags.length + " camera-locked groups pushed off screen by a zoom" : "ok, no camera-locked deco leaves the view in a zoom"}`);
    for (const l of flags) console.log("  " + l); bad += flags.length;
  }
  process.exitCode = bad ? 1 : 0;
}
