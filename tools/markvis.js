// node tools/markvis.js <level.gdlvl ...> [--json]   -- can the player SEE each checkpoint marker as they pass it?
//
// Evgeni 2026-11-30 on TowerOfSkill v15: "there is nothing where the checkpoint is in the middle. there should be some VERY
// visible. that highlights up or something" (and twice before: "the checkpoint is completely invislbe", "not visible
// checkpoint"). The viewer drew the marker each time; GD did not show it. A marker = the objects of lib/lives.js's marker group
// (the group its load-time alpha trigger 1007 at x 3, y -360 targets), clustered by x. For each, over the last 1.5 s before the
// player reaches it and 0.5 s after (tools/sceneview.js camera, poses, alphas), as GD draws it:
//   OFFVIEW  less than 60% of the marker inside GD's view at its best moment
//   COVERED  40%+ of it under objects GD draws IN FRONT of it (a higher z layer, or the same layer and a higher z order) --
//            blocks and roof rows included: a marker hung into a structure is not seen
//   DIM      its brightest part under luminance 0.35 (dark on a dark room)
//   SMALL    its box under 40 x 40 units on screen
// check(file) -> {name, markers, issues}; rules.js "checkpoint visible".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const path = require("path");
const SV = require("./sceneview.js");

const gsOf = q => String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number);
function markerGroup(objs) { const t = objs.find(q => q.id === 1007 && Math.abs(q.x - 3) < 1 && Math.abs(q.y + 360) < 1); return t ? +t.props[51] : null; }
function check(file, o = {}) {
  const P = SV.prepare(file, o), objs = P.objs, out = { name: P.R.name, file, markers: 0, issues: [] };
  const g = markerGroup(objs); if (g == null) return out;
  const idx = []; objs.forEach((q, i) => { if (gsOf(q).includes(g) && q.id !== 1007 && !(P.V.trigIdx && P.V.trigIdx.has(i))) idx.push(i); });
  if (!idx.length) return out;
  idx.sort((a, b) => objs[a].x - objs[b].x);
  const cl = []; for (const i of idx) { const c = cl[cl.length - 1]; if (c && objs[i].x - c.xe < 200) { c.m.push(i); c.xe = objs[i].x; } else cl.push({ m: [i], x0: objs[i].x, xe: objs[i].x }); }
  out.markers = cl.length;
  const zo = q => +(q.props || {})[25] || 0;
  for (const c of cl) {
    const mset = new Set(c.m), tx = P.tOfX(c.x0 + 45); if (!isFinite(tx)) continue;
    let best = { inShare: 0, cov: 1, lum: 0, w: 0, h: 0, t: tx };
    for (let t = Math.max(0, tx - 1.5); t <= tx + 0.5; t += 0.125) {
      const st = P.state(t), view = P.view(t, st), list = P.inView(t, st, view), by = new Map(list.map(e => [e.i, e]));
      const vis = c.m.map(i => by.get(i)).filter(e => e && e.a > 0.3); if (!vis.length) continue;
      const bx = { x0: Math.min(...vis.map(e => e.q.x - e.w)), x1: Math.max(...vis.map(e => e.q.x + e.w)), y0: Math.min(...vis.map(e => e.q.y - e.h)), y1: Math.max(...vis.map(e => e.q.y + e.h)) };
      const area = (bx.x1 - bx.x0) * (bx.y1 - bx.y0); if (area <= 0) continue;
      const inter = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
      const inShare = inter(bx, view) / area;
      const mz = Math.max(...vis.map(e => e.z)), mzo = Math.max(...vis.map(e => zo(e.q)));
      const nx = Math.max(1, Math.ceil((bx.x1 - bx.x0) / 10)), ny = Math.max(1, Math.ceil((bx.y1 - bx.y0) / 10)), cov = new Uint8Array(nx * ny);
      for (const e of list) { if (mset.has(e.i) || e.a < 0.6) continue; if (!(e.z > mz || (e.z === mz && zo(e.q) > mzo))) continue;
        const b = { x0: e.q.x - e.w, x1: e.q.x + e.w, y0: e.q.y - e.h, y1: e.q.y + e.h }; if (!inter(b, bx)) continue;
        for (let j = Math.max(0, Math.floor((b.y0 - bx.y0) / 10)); j < Math.min(ny, Math.ceil((b.y1 - bx.y0) / 10)); j++)
          for (let ii = Math.max(0, Math.floor((b.x0 - bx.x0) / 10)); ii < Math.min(nx, Math.ceil((b.x1 - bx.x0) / 10)); ii++) cov[j * nx + ii] = 1; }
      let n = 0; for (const v of cov) n += v; const covS = n / cov.length;
      const lum = Math.max(...vis.map(e => SV.lum(P.colourOf(e.q, st)) * e.a)), z = Math.max(0.2, st.zoom || 1);
      const score = inShare * (1 - covS);
      if (score > best.inShare * (1 - best.cov) || (score === best.inShare * (1 - best.cov) && lum > best.lum)) best = { inShare, cov: covS, lum, w: (bx.x1 - bx.x0) * z, h: (bx.y1 - bx.y0) * z, t };
    }
    const at = `marker at x ${Math.round(c.x0)} (${tx.toFixed(1)} s)`;
    if (best.inShare < 0.6) out.issues.push(`OFFVIEW: ${at}: at best ${Math.round(best.inShare * 100)}% of it in GD's view`);
    else if (best.cov >= 0.4) out.issues.push(`COVERED: ${at}: ${Math.round(best.cov * 100)}% of it under objects drawn in front`);
    if (best.lum < 0.35) out.issues.push(`DIM: ${at}: brightest part luminance ${best.lum.toFixed(2)}`);
    if (best.w < 40 || best.h < 40) out.issues.push(`SMALL: ${at}: ${Math.round(best.w)} x ${Math.round(best.h)} on screen`);
  }
  return out;
}
module.exports = { check, markerGroup };

if (require.main === module) {
  const args = process.argv.slice(2), files = args.filter(a => /\.gdlvl$/.test(a)), json = args.includes("--json");
  let bad = 0; for (const f of files) { const r = check(f); if (json) { console.log(JSON.stringify(r)); continue; }
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name || path.basename(f)}: ${r.markers} checkpoint marker(s)`); for (const s of r.issues) console.log("   " + s); bad += r.issues.length; }
  process.exitCode = bad ? 1 : 0;
}
