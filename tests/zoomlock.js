// node tests/zoomlock.js -- camera-locked deco through a zoom, the viewer (lib/vfx.js via tools/sceneview.js) against GD's
// own numbers from the GDLM 96 zoom lock lab, run 1 (2026-11-30, knowledge/labs/gdlm96_run1.log): group 101's position
// against the view's left edge / bottom, as a change from t = 2.4 s (zoom 1).
const path = require("path"), SV = require("../tools/sceneview.js"), { GD } = require("../tools/io.js");
const GDX = { 2.4: [358.9, 165.0], 3.9: [453.8, 218.3], 5.0: [356.9, 164.2], 6.5: [232.5, 93.9], 8.9: [232.5, 93.9], 11: [358.9, 165.0] };
const P = SV.prepare(path.join(__dirname, "..", "levels/lab/gdlm_96_zoom_lock_lab.gdlvl")), V = P.V;
const at = t => { const st = P.state(t), w = P.view(t, st); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const i of GD.VFX.members(V, 101)) { const q = GD.VFX.pose(V, st, P.objs[i], i) || P.objs[i]; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  return [(x0 + x1) / 2 - w.x0, (y0 + y1) / 2 - w.y0]; };
const b = at(2.4); let bad = 0;
for (const t in GDX) { const v = at(+t), g = GDX[t], dx = (v[0] - b[0]) - (g[0] - GDX[2.4][0]), dy = (v[1] - b[1]) - (g[1] - GDX[2.4][1]);
  const ok = Math.abs(dx) < 2 && Math.abs(dy) < 2; if (!ok) bad++;
  console.log(`${ok ? "ok  " : "BAD "} t ${t}: viewer moved ${(v[0] - b[0]).toFixed(1)}, ${(v[1] - b[1]).toFixed(1)}; GD ${(g[0] - GDX[2.4][0]).toFixed(1)}, ${(g[1] - GDX[2.4][1]).toFixed(1)}`); }
if (bad) { console.log(`${bad} moments off`); process.exit(1); } console.log("ok: camera-locked deco zooms as in GD");
