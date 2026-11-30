// node tools/signclear.js <level.gdlvl ...> [--from <s>] [--json]   -- are a level's signs clear and on screen?
//
// Evgeni 2026-11-30 on TowerOfSkill v13's ending: "you defeated the tower is out of the screen" (the sign ran off the view's
// left edge) and "the sign and the tropgy overlap" (the signature drawn over the demon trophy). A sign = the objects sharing a
// group with a text object (914): its plate, frame and words (tools/levelsigns.js, tools/signature.js). Every 0.25 s while a
// sign is shown (from --from, default the whole level), with tools/sceneview.js's camera and poses:
//   OFFVIEW  a fifth of the sign's box or more outside GD's view (the words cut at the edge)
//   OVERLAP  drawn deco that belongs to no sign (a trophy, rays, a creature) covering 15%+ of the sign's box -- not the sky or
//            backdrops (anything 3x+ the sign's area) and not the play (blocks, spikes)
// Each issue once per sign, with its first time. check(file, o) -> {name, signs, issues}; rules.js "sign clear".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const path = require("path");
const SV = require("./sceneview.js");
const { GD } = require("./io.js");

const gsOf = q => String((q.props || {})[57] || "").split(".").filter(Boolean).map(Number);
function check(file, o = {}) {
  const P = SV.prepare(file, o), objs = P.objs, out = { name: P.R.name, file, signs: 0, issues: [] };
  // sign groups: the first group of each text object; the members of that group
  const signG = new Map();
  objs.forEach((q, i) => { if (q.id !== 914) return; const g = gsOf(q)[0]; if (g == null) return; if (!signG.has(g)) signG.set(g, new Set()); });
  objs.forEach((q, i) => { for (const g of gsOf(q)) if (signG.has(g)) signG.get(g).add(i); });
  const inSign = new Set(); for (const s of signG.values()) for (const i of s) inSign.add(i);
  out.signs = signG.size; if (!signG.size) return out;
  const play = i => { const k = (GD.objInfo(objs[i].id) || {}).kind; return k === "solid" || k === "hazard" || k === "slope" || k === "portal" || k === "orb" || k === "pad"; };
  const seen = new Map(), t0 = o.from != null ? +o.from : 0;
  for (let t = t0; t <= P.endT; t += 0.25) {
    const st = P.state(t), view = P.view(t, st), list = P.inView(t, st, view), by = new Map(list.map(e => [e.i, e]));
    for (const [g, mem] of signG) {
      const vis = [...mem].map(i => by.get(i)).filter(e => e && e.a > 0.3); if (!vis.some(e => e.q.id === 914)) continue;
      const bx = { x0: Math.min(...vis.map(e => e.q.x - e.w)), x1: Math.max(...vis.map(e => e.q.x + e.w)), y0: Math.min(...vis.map(e => e.q.y - e.h)), y1: Math.max(...vis.map(e => e.q.y + e.h)) };
      const area = (bx.x1 - bx.x0) * (bx.y1 - bx.y0); if (area <= 0) continue;
      const inter = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
      const offShare = 1 - inter(bx, view) / area;
      const key = (k) => `${k}:${g}`;
      if (offShare >= 0.2 && !seen.has(key("OFF"))) { seen.set(key("OFF"), 1); out.issues.push(`OFFVIEW: sign ${g} at ${t.toFixed(2)} s: ${Math.round(offShare * 100)}% of it outside the view`); }
      // cover: a 10-unit grid over the sign's box, cells under non-sign deco
      const nx = Math.max(1, Math.ceil((bx.x1 - bx.x0) / 10)), ny = Math.max(1, Math.ceil((bx.y1 - bx.y0) / 10)), cov = new Uint8Array(nx * ny);
      let who = null;
      for (const e of list) { if (inSign.has(e.i) || e.a < 0.3 || play(e.i)) continue;
        const ea = 4 * e.w * e.h; if (ea >= 3 * area) continue;
        const b = { x0: e.q.x - e.w, x1: e.q.x + e.w, y0: e.q.y - e.h, y1: e.q.y + e.h }; if (!inter(b, bx)) continue;
        if ((+(e.q.props || {})[24] || 0) && (+(e.q.props || {})[24]) < -1) continue;   // B4 / B5 backdrop layers
        for (let j = Math.max(0, Math.floor((b.y0 - bx.y0) / 10)); j < Math.min(ny, Math.ceil((b.y1 - bx.y0) / 10)); j++)
          for (let ii = Math.max(0, Math.floor((b.x0 - bx.x0) / 10)); ii < Math.min(nx, Math.ceil((b.x1 - bx.x0) / 10)); ii++) cov[j * nx + ii] = 1;
        who = who || e.q.id; }
      let n = 0; for (const c of cov) n += c; const share = n / cov.length;
      if (share >= 0.15 && !seen.has(key("OVER"))) { seen.set(key("OVER"), 1); out.issues.push(`OVERLAP: sign ${g} at ${t.toFixed(2)} s: ${Math.round(share * 100)}% of it under other deco (id ${who})`); }
    }
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const args = process.argv.slice(2), files = args.filter(a => /\.gdlvl$/.test(a)), json = args.includes("--json");
  const fi = args.indexOf("--from"), from = fi >= 0 ? +args[fi + 1] : undefined;
  let bad = 0; for (const f of files) { const r = check(f, { from }); if (json) { console.log(JSON.stringify(r)); continue; }
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name || path.basename(f)}: ${r.signs} sign(s)`); for (const s of r.issues) console.log("   " + s); bad += r.issues.length; }
  process.exitCode = bad ? 1 : 0;
}
