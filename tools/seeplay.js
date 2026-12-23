// node tools/seeplay.js <level.gdlvl | row.json.gz> [...] [--route r.json] [--every 1.5]
// Can the play be SEEN, frame by frame as the workbench viewer draws it. Evgeni 2026-12-23 on Night Slalom v3, which had cleared in GD:
// "the lights are way too strong. It bothers with the gameplay", "I can't see the red pillars properly", "the gameplay is just too little
// of the screen", "the deco is just the same across everything". Along the route, every 1.5 s:
//   SMALL   GD's zoom under 0.8: the player is under 7.5% of the view's height (one zoom-out for a set piece is fine: up to 15% of the time)
//   WASHED  the strongest line at a hazard's edge (hitbox edge +10 .. -26 units) differs from the ground beside it by under 30 (CIE Lab
//           distance): median over the hazards near the route, per frame
//   GLARE   over 8% of the picture round the player (+-5 blocks) is nearly white (L* over 93)
//   LIGHTS  blending (added) light visibly changes over 25% of the picture round the play (drawn with and without it)
//   SAME    the view's mean colour stays within 14 (Lab) of the level's own middle for over 85% of the level: one look from start to end
// Needs playwright (skips without it). A warning, not a gate: tools/wbshots.js runs it, so every `wip.js put` prints its lines. Exit 1 on findings.
// Test: node tests/seeplay.js. Reference (2026-12-23): Night Slalom v3 = SMALL, LIGHTS (16 of 16 frames), SAME; v4 = clean.
"use strict";
const fs = require("fs"), path = require("path"), { loadRow } = require("./wbshots.js"), ROOT = path.join(__dirname, "..");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"];
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };

async function measure(row, o = {}) {
  let chromium; try { ({ chromium } = require("playwright")); } catch (e) { return { skipped: "no playwright" }; }
  const { GD } = require("./io.js"), lv = GD.parseLevel(row.level), w = GD.makeWorld(lv.objects, lv.header), p = GD.run(w, row.solution.events).path;
  // the hazards the route comes near: the point of each hitbox nearest to the route, and the way from there to the player
  const haz = []; for (const h of lv.objects) { const d = GD.objInfo(h.id); if (!d || d.kind !== "hazard" || (h.props && h.props[121] === "1")) continue; const s = Math.max(+(h.props && (h.props[128] || h.props[32])) || 1, 0.05); haz.push({ x: h.x, y: h.y, r: (d.r || Math.min(d.hit ? d.hit.w : 12, d.hit ? d.hit.h : 12) / 2) * s }); }
  haz.sort((a, b) => a.x - b.x);
  const every = o.every || 1.5, W = 640, H = 360, T = (p.length - 1) / 240, frames = [];
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: W, height: H } }); await pg.setContent(`<canvas id=c width=${W} height=${H}></canvas>`);
  for (const f of LIBS) await pg.addScriptTag({ content: fs.readFileSync(path.join(ROOT, "lib", f), "utf8") });
  await pg.evaluate(row => { window.L = GD.SCENE.prepare(row.level, row.solution.events); const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalCompositeOperation'); Object.defineProperty(CanvasRenderingContext2D.prototype, 'globalCompositeOperation', { get() { return d.get.call(this); }, set(v) { d.set.call(this, v === 'lighter' && window.NOLIGHT ? 'destination-over' : v); } }); }, row);
  for (let t = 1.5; t < T - 3; t += every) {
    const k = Math.round(t * 240), q = p[k], near = [];
    for (const h of haz) { if (h.x < q.x - 90 || h.x > q.x + 330) continue; let bd = 1e9, bq = null; for (let j = Math.max(0, k - 80); j < Math.min(p.length, k + 330); j += 6) { const D = Math.hypot(p[j].x - h.x, p[j].y - h.y); if (D < bd) { bd = D; bq = p[j]; } } if (bd - h.r < 110 && bd > h.r) { const ux = (bq.x - h.x) / bd, uy = (bq.y - h.y) / bd, ox = h.x + ux * (h.r + 6), oy = h.y + uy * (h.r + 6); if (haz.some(e => e !== h && Math.abs(e.x - ox) < 80 && Math.hypot(e.x - ox, e.y - oy) < e.r)) continue; near.push([h.x, h.y, ux, uy, h.r]); } }
    frames.push(await pg.evaluate(({ k, W, H, near }) => {
      const S = GD.SCENE, ctx = document.getElementById("c").getContext("2d", { willReadFrequently: true }), base = Math.min(H / (30 * 10.67), W / (30 * 19)), f = S.follow(L, k, W, H, base), sc = base * (f.z || 1);
      S.draw(ctx, L, { W, H, scale: sc, cx: f.cx, cy: f.cy }, k, { route: false }); D = ctx.getImageData(0, 0, W, H).data, q = L.path[k];
      const lab = (r, g, b) => { const l = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, F = v => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; r = l(r); g = l(g); b = l(b); const x = F((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = F(0.2126 * r + 0.7152 * g + 0.0722 * b), z = F((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
      const st = GD.LOOK.stateAt(L.look, k / 240), tilt = ((st && st.camRot) || 0) * Math.PI / 180, P = (x, y) => { let dx = (x - f.cx) * sc, dy = -(y - f.cy) * sc; if (tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); [dx, dy] = [dx * c - dy * s, dx * s + dy * c]; } return [W / 2 + dx, H / 2 + dy]; };
      const px = (X, Y) => { let r = 0, g = 0, b = 0, n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = Math.round(X) + i, y = Math.round(Y) + j; if (x < 0 || y < 0 || x >= W || y >= H) return null; const o = (y * W + x) * 4; r += D[o]; g += D[o + 1]; b += D[o + 2]; n++; } return lab(r / n, g / n, b / n); };
      const de = near.map(([x, y, ux, uy, r]) => { const at = d => px(...P(x + ux * d, y + uy * d)), g = at(r + 22); if (!g) return null; let best = 0; for (let d = r + 10; d >= Math.max(0, r - 26); d -= 2) { const c = at(d); if (!c) return null; best = Math.max(best, Math.hypot(c[0] - g[0], c[1] - g[1], c[2] - g[2])); } return best; }).filter(v => v != null);
      const [X, Y] = P(q.x, q.y), R = 150 * sc; let lit = 0, litN = 0, hot = 0, n = 0, mean = [0, 0, 0]; for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) { const o = (y * W + x) * 4, c = lab(D[o], D[o + 1], D[o + 2]); mean[0] += c[0]; mean[1] += c[1]; mean[2] += c[2]; if (Math.abs(x - X) < R && Math.abs(y - Y) < R && Math.hypot(x - X, y - Y) > 26 * sc) { n++; if (c[0] > 93) hot++; } }
      window.NOLIGHT = true; S.draw(ctx, L, { W, H, scale: sc, cx: f.cx, cy: f.cy }, k, { route: false }); window.NOLIGHT = false; const E = ctx.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) if (Math.abs(x - X) < 2 * R && Math.abs(y - Y) < R && Math.hypot(x - X, y - Y) > 40 * sc) { const o = (y * W + x) * 4, a = lab(D[o], D[o + 1], D[o + 2]), b = lab(E[o], E[o + 1], E[o + 2]); litN++; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 8) lit++; }
      const N = Math.ceil(H / 3) * Math.ceil(W / 3); return { z: f.z || 1, de, hot: hot / Math.max(1, n), lit: lit / Math.max(1, litN), mean: mean.map(v => v / N) };
    }, { k, W, H, near }));
    const F = frames[frames.length - 1]; F.near = near; F.q = [q.x, q.y]; F.t = t; F.edge = F.de.length > 3 ? med(F.de) : null;
  }
  await b.close();
  const found = [], n = frames.length, small = frames.filter(f => f.z < 0.795), washed = frames.filter(f => f.edge != null && f.edge < 30), glare = frames.filter(f => f.hot > 0.08), edged = frames.filter(f => f.edge != null), at = a => a.slice(0, 8).map(f => f.t.toFixed(1)).join(" ");
  if (small.length > 0.15 * n) found.push(`SMALL: zoom under 0.8 for ${Math.round(100 * small.length / n)}% of the level (at ${at(small)} s)`);
  if (washed.length > 0.1 * Math.max(1, edged.length)) found.push(`WASHED: hazard edges hard to tell from the ground beside them in ${washed.length} of ${edged.length} frames (at ${at(washed)} s)`);
  if (glare.length > 0.05 * n) found.push(`GLARE: near-white light round the player in ${glare.length} of ${n} frames (at ${at(glare)} s)`);
  const lights = frames.filter(f => f.lit > 0.25); if (lights.length > 0.1 * n) found.push(`LIGHTS: added light changes over a quarter of the picture round the play in ${lights.length} of ${n} frames (at ${at(lights)} s)`);
  const c = [0, 1, 2].map(i => med(frames.map(f => f.mean[i]))), far = f => Math.hypot(...f.mean.map((v, i) => v - c[i])), same = frames.filter(f => far(f) < 14).length / n;
  if (same > 0.85 && T > 25) found.push(`SAME: ${Math.round(100 * same)}% of the views have the same mean colour: one look from start to end`);
  return { frames, found, zoom: med(frames.map(f => f.z)), edge: med(edged.map(f => f.edge)), hot: Math.max(...frames.map(f => f.hot)), lit: med(frames.map(f => f.lit)), same };
}
module.exports = { measure };

if (require.main === module) (async () => {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : null; }, every = +opt("--every") || 1.5, route = opt("--route"); let bad = 0;
  for (const f of a) { const r = await measure(loadRow(f, route), { every }); if (r.skipped) { console.log("seeplay: skipped, " + r.skipped); continue; }
    console.log(`seeplay ${path.basename(f)}: zoom ${r.zoom.toFixed(2)}, hazard edge contrast ${r.edge.toFixed(0)}, most glare ${(100 * r.hot).toFixed(0)}%, lights over ${(100 * r.lit).toFixed(0)}% of the play, same look ${(100 * r.same).toFixed(0)}%`); for (const m of r.found) { console.log("  !! " + m); bad = 1; } }
  process.exit(bad);
})().catch(e => { console.log("seeplay: failed: " + e.message); process.exit(2); });
