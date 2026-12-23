// node tools/depthflip.js [level.gdlvl ...] [--json]   (no args: every levels/*.gdlvl)   -- background pieces whose depth order can flip
//
// Evgeni 2026-11-30 on GDLM 95 v3: "the moon is also a bit glitchy with the deco there, sometimes its hidden sometimes it
// hides". The moon rode with the view on layer B4 and passed over the dead trees on B4: two objects on ONE z layer are kept
// in order only by their z order (key 25), and GD keeps that only inside one sprite-sheet / blending batch, so a moving piece
// sliding over static deco of its own layer comes out sometimes in front, sometimes behind. The rule: a background piece
// that MOVES (a lock to the player or camera, a move trigger) over static deco gets a z layer of its own -- the moon on B5
// with nothing else there, the far scenery on B4.
//   SHARED  a moved group (8+ objects on that layer: a moon, a creature, a set piece -- not a single mote) on a background layer (B5-B2) overlaps static drawn deco of the same layer in view (at 2+
//           samples). Reported once per group and layer, with the first time and the static ids it crosses.
// Times from tools/sceneview.js (the saved / viewer / planned route, GD's camera, lib/vfx.js poses). In tools/rules.js
// ("depth flip"). check(file) -> {name, issues, rows}.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), SV = require("./sceneview.js"), { GD, ONE } = require("./io.js");
const MIN_OBJS = 8, BG = new Set([-5, -3, -1, 1]), NAME = { "-5": "B5", "-3": "B4", "-1": "B3", "1": "B2" }, STEP = 0.25, BUCKET = 120;

function zOf(o) { return +((o.props || {})[24] || 0); }
function half(o) { const p = o.props || {}, s = +(p[32] || 1); return [15 * Math.abs(+(p[128] || 1) * s), 15 * Math.abs(+(p[129] || 1) * s)]; }

function check(file, o = {}) {
  const P = SV.prepare(file, o), V = P.V, objs = P.objs, out = { name: P.R.name, file, issues: [], rows: [] };
  if (!V) return out;
  const moved = g => V.move[g] && V.move[g].length;
  const movers = new Map(), statics = new Map();   // layer -> bucket -> [i]
  for (const i of P.drawn) { const q = objs[i], z = zOf(q); if (!BG.has(z)) continue;
    const gs = (V.groups[i] || []).filter(moved);
    if (gs.length) { const k = gs[0] + ":" + z; if (!movers.has(k)) movers.set(k, { g: gs[0], z, idx: [] }); movers.get(k).idx.push(i); continue; }
    if ((V.groups[i] || []).length) continue;   // toggled / faded but never moved: leave out, it may be hidden
    let L = statics.get(z); if (!L) statics.set(z, L = new Map());
    const b = Math.floor(q.x / BUCKET); if (!L.has(b)) L.set(b, []); L.get(b).push(i); }
  if (!movers.size) return out;
  const hits = new Map();
  for (let t = 0; t <= P.endT; t += STEP) { if (!ONE.inSec(t)) continue;
    const st = P.state(t), v = P.view(t, st);
    for (const [k, m] of movers) { const L = statics.get(m.z); if (!L) continue;
      for (const i of m.idx) { if (P.alphaOf(i, st) < 0.3) continue;
        const q = GD.VFX.pose(V, st, objs[i], i) || objs[i], [hw, hh] = half(objs[i]);
        if (q.x + hw < v.x0 || q.x - hw > v.x1 || q.y + hh < v.y0 || q.y - hh > v.y1) continue;
        let found = null;
        for (let b = Math.floor((q.x - hw - 300) / BUCKET); b <= Math.floor((q.x + hw + 300) / BUCKET) && !found; b++)
          for (const j of L.get(b) || []) { const r = objs[j], [rw, rh] = half(r);
            if (Math.abs(r.x - q.x) < hw + rw && Math.abs(r.y - q.y) < hh + rh && P.alphaOf(j, st) >= 0.3) { found = j; break; } }
        if (found != null) { let h = hits.get(k); if (!h) hits.set(k, h = { n: 0, t, ids: new Set() }); h.n++; h.ids.add(objs[found].id); break; } } }
  }
  for (const [k, h] of hits) { const m = movers.get(k); if (h.n < 2 || m.idx.length < MIN_OBJS) continue;
    const row = { group: m.g, layer: NAME[m.z], objects: m.idx.length, t: +h.t.toFixed(2), samples: h.n, crosses: [...h.ids] };
    out.rows.push(row);
    out.issues.push(`SHARED: moved group ${m.g} (${m.idx.length} objects on ${row.layer}) passes over static deco of its own layer from ${row.t} s (ids ${row.crosses.join(", ")}): its order can flip in GD -- give it a layer of its own`); }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json"); let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { const d = path.join(__dirname, "..", "levels"); files = fs.readdirSync(d).filter(f => f.endsWith(".gdlvl")).map(f => path.join(d, f)); }
  let bad = 0;
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log("?? " + path.basename(f) + ": " + e.message); continue; }
    if (json) { console.log(JSON.stringify(r)); continue; }
    if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}`); for (const s of r.issues) console.log("   " + s); }
  if (!json) console.log(`${bad} of ${files.length} with a moving background piece on a shared layer`);
}
