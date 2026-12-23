#!/usr/bin/env node
// node tools/overplayer.js <level.gdlvl> [--route r.json] [--top N]
//   -> DECO OVER THE PLAYER: decoration drawn on a front layer (T1-T4: GD draws them over the player) that the player's box
//      passes through along the saved route. Evgeni 2026-12-12 on GDLM 113 v3 ("this outline ... hides the player as well"):
//      a glow band laid half outside a structure's open top tinted the cube wherever it ran on it. Glows, outlines and lit
//      edges belong inside the structure (or on a back layer). Reports OVER x ... (object id, channel, how long it covers).
//   Exit 1 when anything covers the player for 0.1 s or more. rules.js "deco over player".
"use strict";
const path = require("path"), fs = require("fs");
const io = require("./io.js"), GD = io.GD;
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const sceneOf = (level, events) => require("../lib/scene.js").prepare(GD.serializeLevel(level), events);
function check(level, events) {
  const run = GD.run(GD.makeWorld(level.objects, level.header), events || []), p = run.path || run;
  const info = q => GD.objInfo(q.id) || {};
  const deco = level.objects.filter(q => { const k = info(q).kind; const z = +(q.props && q.props[24]);
    return (!k || k === "decoration" || k === "deco") && z >= 5 && !(q.props && q.props[57]) ; });   // static front deco (moving groups: not judged)
  // boxes: 211 / 1293 by scale (30 x 30 / 15 x 30 at scale 1), others by a 30-unit box x scale; rotation 90 swaps
  const box = q => { const P = q.props || {}, s = +P[32] || 1, sx = (+P[128] || 1) * s, sy = (+P[129] || 1) * s;
    const d8 = q.id === 1764 || q.id === 1765; let w = (q.id === 1293 ? 15 : d8 ? 8 : 30) * sx, h = (d8 ? 8 : 30) * sy; const r = Math.abs(((q.rot || 0) % 180)); if (r > 45 && r < 135) [w, h] = [h, w];
    return [q.x - w / 2, q.y - h / 2, q.x + w / 2, q.y + h / 2]; };
  const cells = new Map(); for (const q of deco) { const b = box(q); for (let c = Math.floor(b[0] / 60); c <= Math.floor(b[2] / 60); c++) { if (!cells.has(c)) cells.set(c, []); cells.get(c).push([q, b]); } }
  // the overlap must lie OUTSIDE the play's solid cells (a fill or lit edge the cube rests against is the structure itself)
  const solid = new Set(); for (const q of level.objects) { const k = info(q).kind; if (k === "solid" || k === "slope") solid.add(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30)); }
  const outside = (x, y) => !solid.has(Math.floor(x / 30) + "," + Math.floor(y / 30)) && y > 0;
  const hits = new Map();
  for (let t = 0; t < p.length; t += 2) { if (!io.ONE.inTick(t)) continue; const s = p[t], [x, y] = GD.worldXY ? GD.worldXY(s) : [s.x, s.y], half = 15;   // the drawn icon (30 x 30), not the hitbox
    for (const [q, b] of cells.get(Math.floor(x / 60)) || []) if (x + half > b[0] && x - half < b[2] && y + half > b[1] && y - half < b[3]) {
      const ox0 = Math.max(x - half, b[0]), ox1 = Math.min(x + half, b[2]), oy0 = Math.max(y - half, b[1]), oy1 = Math.min(y + half, b[3]);
      if ((ox1 - ox0) * (oy1 - oy0) < 20 || !outside((ox0 + ox1) / 2, (oy0 + oy1) / 2)) continue;
      const h = hits.get(q) || { q, ticks: 0, x }; h.ticks += 2; hits.set(q, h); } }
  // deco a trigger moves, shows or fades, where and as strong as it is at that moment (Canvas Run, 2026-12-23: a cap that lit up on landing hung
  // over half the cube; this check had skipped every piece with a group). Groups locked to the player are his own light: not judged.
  { const VFX = require("../lib/vfx.js").VFX, LOOK = require("../lib/look.js").LOOK; try {
    const w = events && events.length ? p : null, L = w && sceneOf(level, events);
    if (L && L.vfx) { const V = L.vfx, objs = L.level.objects, front = [], STEP = 6; let LS = null;
      for (const i of L.dyn) { const o = objs[i], z = +(o.props && o.props[24]), k = info(o).kind; if (z >= 5 && (!k || k === "decoration" || k === "deco")) front.push(i); }
      const near = new Map(); for (const i of front) { const o = objs[i], c = Math.floor(o.x / 300); if (!near.has(c)) near.set(c, []); near.get(c).push(i); }
      // counted as a share of him: half a gate's thin ring in front of him is meant, over a third of his icon for 0.1 s is not.
      // The first second is left out (the cover that fades off the start).
      for (let t = 240; t < L.path.length; t += STEP) { const s = L.path[t], c = Math.floor(s.x / 300), list = [...(near.get(c - 1) || []), ...(near.get(c) || []), ...(near.get(c + 1) || [])]; if (!list.length) continue;
        if (!io.ONE.inTick(t)) continue; LS = VFX.poseAt(V, t / 240); const N = 10, grid = new Uint8Array(N * N), who = new Map();
        for (const i of list) { const o = VFX.pose(V, LS, objs[i], i); if (!o || LOOK.objAlpha(o, LS.alpha) < 0.3) continue; const b = box(o); if (s.x + 15 <= b[0] || s.x - 15 >= b[2] || s.y + 15 <= b[1] || s.y - 15 >= b[3]) continue;
          const P = o.props || {}, m = (+P[32] || 1), hx = 15 * m * (+P[128] || 1), hy = 15 * m * (+P[129] || 1), r = (o.rot || 0) * Math.PI / 180, co = Math.cos(r), sn = Math.sin(r), disk = o.id === 1764;
          for (let k = 0; k < N * N; k++) { const x = s.x - 15 + 30 * ((k % N) + 0.5) / N, y = s.y - 15 + 30 * (Math.floor(k / N) + 0.5) / N; if (!outside(x, y)) continue;
            const dx = x - o.x, dy = y - o.y, u = dx * co - dy * sn, v = dx * sn + dy * co; let inn;
            if (disk) inn = (u / (hx * 0.27)) ** 2 + (v / (hy * 0.27)) ** 2 < 1; else if (o.id === 693) inn = Math.abs(u) < hx && Math.abs(v) < hy && (o.flipX ? -u : u) / hx + (o.flipY ? v : -v) / hy > 0; else inn = Math.abs(u) < hx && Math.abs(v) < hy;
            if (inn) { grid[k] = 1; who.set(i, (who.get(i) || 0) + 1); } } }
        let n = 0; for (const q of grid) n += q; if (n < 0.35 * N * N) continue;
        const top = [...who].sort((u, v) => v[1] - u[1])[0][0], h = hits.get(objs[top]) || { q: objs[top], ticks: 0, x: s.x }; h.ticks += STEP; hits.set(objs[top], h); } }
  } catch (e) { if (process.env.GDLM_DEBUG) throw e; } }
  return [...hits.values()].map(h => ({ x: Math.round(h.x), id: h.q.id, ch: h.q.props && h.q.props[21], secs: +(h.ticks / 240).toFixed(2) })).filter(h => h.secs >= 0.1).sort((u, v) => u.x - v.x);
}
module.exports = { check };
if (require.main === module) {
  const f = a[0]; if (!f) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 7).join("\n")); process.exit(1); }
  const L = io.readGdlvl(f), level = GD.parseLevel(L.levelStr);
  let ev = null; const rf = opt("--route");
  if (rf) ev = JSON.parse(fs.readFileSync(rf, "utf8")).events; else { const S = require("./solutions.js"), sol = S.get(L.levelStr, true); ev = sol && sol.events; if (!ev) { const side = f.replace(/\.gdlvl$/, ".planned.json"); if (fs.existsSync(side)) ev = JSON.parse(fs.readFileSync(side, "utf8")).events; } }
  if (!ev) { console.log("no saved route: run with --route"); process.exit(2); }
  const r = check(level, ev), top = +opt("--top") || 15;
  console.log(`${path.basename(f)}: ${r.length} deco piece(s) over the player`);
  for (const h of r.slice(0, top)) console.log(`   OVER x ${h.x} (block ${Math.round(h.x / 30)}): id ${h.id} ch ${h.ch}, ${h.secs} s`);
  process.exit(r.length ? 1 : 0);
}
