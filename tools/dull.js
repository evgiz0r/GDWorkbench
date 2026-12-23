#!/usr/bin/env node
// node tools/dull.js <level.gdlvl | row.json.gz> [--route r.json] [--every 0.75] [--from s --to s] [--json out.json] [--shots dir]
//
// STRUCTURES THAT ARE NEARLY EMPTY OR STAND STILL, as the player sees them (Evgeni 2026-12-23 on the full Hellgate: "a lot of structures
// are almost empty from deco and nothing really moving ... slow relatively to other sections"). structmotion.js and blockpattern.js count
// deco objects and called that level fine, so this one looks at the picture: the workbench viewer's own frame at a moment, then the SAME
// view (camera held) 0.2 and 0.45 s later. Per solid block cell in view:
//   lines    the mean lightness step between neighbouring pixels inside the cell (L*): a flat fill is near 0
//   moving   the share of the cell's pixels that change by more than MOVE L* / colour steps in that time
// A view is EMPTY when over half of its block cells carry under LINES, STILL when under MOVING of its block area moves. Runs of such views
// are printed per mode part with the part's medians against the level's. Needs playwright. Module: measure(row, {every, from, to}).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { loadRow } = require("./wbshots.js"), ROOT = path.join(__dirname, "..");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"];
const LINES = 2.2, MOVING = 0.06, MOVE = 7, TPS = 240;
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };

async function measure(row, o = {}) {
  let chromium; try { ({ chromium } = require("playwright")); } catch (e) { return { skipped: "no playwright" }; }
  const { GD } = require("./io.js"), lv = GD.parseLevel(row.level), p = GD.run(GD.makeWorld(lv.objects, lv.header), row.solution.events).path, W = 640, H = 360, T = (p.length - 1) / TPS;
  const cells = new Map(); for (const h of lv.objects) { const d = GD.objInfo(h.id, h); if (!d || d.kind !== "solid" || (h.props && (+h.props[121] || +h.props[134]))) continue; const c = Math.floor(h.x / 30), r = Math.floor(h.y / 30); if (!cells.has(c)) cells.set(c, new Set()); cells.get(c).add(r); }
  const ks = []; for (let t = Math.max(0.5, o.from || 0); t < Math.min(T - 0.6, o.to || 1e9); t += o.every || 0.75) ks.push(Math.round(t * TPS));
  const b = await chromium.launch(), N = o.pages || 3, out = [];
  await Promise.all(Array.from({ length: N }, async (_, n) => { const pg = await b.newPage({ viewport: { width: W, height: H } }); await pg.setContent(`<canvas id=c width=${W} height=${H}></canvas>`);
    for (const f of LIBS) await pg.addScriptTag({ content: fs.readFileSync(path.join(ROOT, "lib", f), "utf8") });
    await pg.evaluate(row => { window.L = GD.SCENE.prepare(row.level, row.solution.events); }, { level: row.level, solution: row.solution });
    for (let i = Math.floor(n * ks.length / N); i < Math.floor((n + 1) * ks.length / N); i++) { const k = ks[i], q = p[k], near = []; for (let c = Math.floor(q.x / 30) - 14; c < q.x / 30 + 20; c++) for (const r of cells.get(c) || []) near.push([c, r]);
      const f = await pg.evaluate(({ k, W, H, near, MOVE, shot }) => { const S = GD.SCENE, cv = document.getElementById("c"), ctx = cv.getContext("2d", { willReadFrequently: true }), base = Math.min(H / (30 * 10.67), W / (30 * 19)), f = S.follow(L, k, W, H, base), sc = base * (f.z || 1), V = { W, H, scale: sc, cx: f.cx, cy: f.cy };
        const grab = d => { S.draw(ctx, L, V, Math.min(L.path.length - 1, k + d), { route: false }); return ctx.getImageData(0, 0, W, H).data; }, A = grab(0), url = shot ? cv.toDataURL("image/jpeg", 0.8) : null, B = grab(48), C = grab(108), q = L.path[k];
        const lum = (D, o) => { const y = (0.2126 * D[o] + 0.7152 * D[o + 1] + 0.0722 * D[o + 2]) / 255, l = y ** 2.2; return l > 0.008856 ? 116 * Math.cbrt(l) - 16 : 903 * l; };
        const dif = (D, E, o) => Math.max(Math.abs(D[o] - E[o]), Math.abs(D[o + 1] - E[o + 1]), Math.abs(D[o + 2] - E[o + 2])) > MOVE * 2.55, out = [];
        for (const [c, r] of near) { const x0 = Math.round(W / 2 + (c * 30 - f.cx) * sc) + 1, y0 = Math.round(H / 2 - (r * 30 + 30 - f.cy) * sc) + 1, w = Math.round(30 * sc) - 2; if (x0 < 0 || y0 < 0 || x0 + w >= W || y0 + w >= H) continue; if (Math.hypot(c * 30 + 15 - q.x, r * 30 + 15 - q.y) < 45) continue;
          let g = 0, n = 0, m = 0, e = 0, L0 = 0; for (let y = y0; y < y0 + w; y += 2) for (let x = x0; x < x0 + w; x += 2) { const o = (y * W + x) * 4, a = lum(A, o); L0 += a; g += Math.abs(a - lum(A, o + 4)) + Math.abs(a - lum(A, o + W * 4)); n++; if (dif(A, B, o) || dif(A, C, o)) m++; } out.push([g / n, m / n, L0 / n]); }
        return { cells: out, url }; }, { k, W, H, near, MOVE, shot: !!o.shots });
      if (f.cells.length < 8) continue; out.push({ t: +(k / TPS).toFixed(2), mode: q.mode, n: f.cells.length, empty: f.cells.filter(z => z[0] < LINES).length / f.cells.length, lines: med(f.cells.map(z => z[0])), moving: f.cells.reduce((a, z) => a + z[1], 0) / f.cells.length, dark: med(f.cells.map(z => z[2])), url: f.url }); } }));
  await b.close(); out.sort((a, b) => a.t - b.t);
  // parts = mode stretches of the route
  const parts = []; let a = 0; for (let k = 1; k <= p.length; k++) if (k === p.length || p[k].mode !== p[a].mode) { if (k - a > TPS) { const v = out.filter(f => f.t * TPS >= a && f.t * TPS < k); if (v.length) parts.push({ from: +(a / TPS).toFixed(1), to: +(k / TPS).toFixed(1), mode: p[a].mode, lines: med(v.map(f => f.lines)), empty: med(v.map(f => f.empty)), moving: med(v.map(f => f.moving)), dark: med(v.map(f => f.dark)) }); } a = k; }
  const all = { lines: med(out.map(f => f.lines)), empty: med(out.map(f => f.empty)), moving: med(out.map(f => f.moving)) }, bad = out.filter(f => f.empty > 0.5 || f.moving < MOVING);
  return { frames: out, parts, all, bad: bad.length / Math.max(1, out.length) };
}
module.exports = { measure, LINES, MOVING };

if (require.main === module) (async () => { const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a.splice(i, 2)[1] : null; }, route = opt("--route"), json = opt("--json"), shots = opt("--shots"), o = { every: +opt("--every") || 0.75, from: +opt("--from") || 0, to: +opt("--to") || 0, shots };
  const r = await measure(loadRow(a[0], route), o); if (r.skipped) return console.log("dull: skipped, " + r.skipped); const P = v => (100 * v).toFixed(0).padStart(3) + "%";
  for (const q of r.parts) console.log(`${String(q.from).padStart(6)}-${String(q.to).padEnd(6)} ${q.mode.padEnd(6)} lines ${q.lines.toFixed(1).padStart(4)}  empty cells ${P(q.empty)}  moving ${P(q.moving)}  L* ${q.dark.toFixed(0)}${q.empty > 0.5 ? "  EMPTY" : ""}${q.moving < MOVING ? "  STILL" : ""}`);
  console.log(`dull ${path.basename(a[0])}: lines ${r.all.lines.toFixed(1)}, empty cells ${P(r.all.empty)}, moving ${P(r.all.moving)} (medians); ${P(r.bad)} of ${r.frames.length} views have empty or still structures`);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); for (const f of r.frames) fs.writeFileSync(path.join(shots, f.t.toFixed(2).padStart(6, "0") + ".jpg"), Buffer.from(f.url.split(",")[1], "base64")); }
  if (json) fs.writeFileSync(json, JSON.stringify(r, (k, v) => k === "url" ? undefined : v)); })().catch(e => { console.log("dull: failed: " + e.message); process.exit(2); });
