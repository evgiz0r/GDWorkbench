// node tools/bgseam.js <level.gdlvl ...> [--json]
//
// "Half old half new" and "a cut in the middle" (Evgeni 2026-11-30, the deco chunk round 2: "they all seem like they have a
// cut in the middle it looks bad / ... this half old half new looks ugly"). Along the saved route (or a ghost run on the
// ground with none), with GD's camera (lib/camera.js), every 0.25 s:
//   GROUND  GD's own ground is in the view, not hidden (options 2899 key 161), beside designed structures (deco on the
//           T layers round the blocks): the hexagon tiles read as another level under ours. Fix: structures.floor
//           (tools/structdeco.js) or hide the ground and draw one.
//   SEAM    a wide background piece (B layers, 300+ units wide) has a hard horizontal edge inside the view's middle 80%:
//           a solid piece's top or bottom, or a glow strip (1293) too short to fade out (under half the view tall).
//   END     the wide background pieces stop along x while the level goes on: the sky ends inside the view.
//   CUT     a narrow tall glow strip (1293, B layers, under 150 wide, 90+ tall) in the view: its sides are hard vertical lines
//           in a soft sky (Evgeni 2026-11-30 on round 3: "there are sometimes orthogonal cuts on the background ... if it was
//           smooth it would be nice"; the hell sky's flame tongues). Fix: round glows (1764) or peaks of slopes.
// Stretches of consecutive samples are reported with their time and block. Soft rule (WARN): rules.js "background".
// checkLevel(file) -> {ground: [...], seam: [...], end: [...], cut: [...]}, each {t0, t1, x0, x1, note}.
// Test: node tests/bgseam.js. knowledge/checklist.md "One world from top to bottom".
"use strict";
const path = require("path");
const { GD, readGdlvl } = require("./io.js");
const CAM = require("../lib/camera.js");
const VH = CAM.VIEW_H, BELOW = CAM.BELOW, VW = VH * 16 / 9, LEFT = 0.3 * VW;   // the player sits ~30% in from the left
const num = (v, d) => (v == null || v === "" ? d : +v);
const layer = o => num((o.props || {})[24], 0);
const sxOf = o => num((o.props || {})[128], num((o.props || {})[32], 1)), syOf = o => num((o.props || {})[129], num((o.props || {})[32], 1));
const BASE = { 211: [30, 30], 1293: [15, 30] };   // the flat pieces backgrounds are drawn from (unrotated)

function bigPieces(objs) {
  const out = [];
  for (const o of objs) {
    const b = BASE[o.id]; if (!b || o.rot % 180) continue;
    const lz = layer(o); if (!(lz && lz <= -1)) continue;   // B3-B5 only: the sky layers (B1-B2 hold the blocks' depth and shadows)
    const w = b[0] * sxOf(o), h = b[1] * syOf(o), yb = o.y - h / 2, yt = o.y + h / 2;
    out.push({ x0: o.x - w / 2, x1: o.x + w / 2, yb, yt, h, fade: o.id === 1293, flipY: !!o.flipY, key: [o.id, lz, Math.round(yb), Math.round(yt), !!o.flipY].join() });
  }
  // long strips come cut into pieces (scenekit splitLong, <= 270 wide): join touching pieces of one strip, then keep the wide
  out.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : a.x0 - b.x0);
  const merged = [];
  for (const q of out) { const l = merged[merged.length - 1]; if (l && l.key === q.key && q.x0 <= l.x1 + 2) l.x1 = Math.max(l.x1, q.x1); else merged.push(Object.assign({}, q)); }
  return merged.filter(q => q.x1 - q.x0 >= 300);
}

function route(L, file) {
  const w = GD.makeWorld(L.level.objects, L.level.header);
  let sol = null; try { sol = require("./solutions.js").get(L.levelStr); } catch (e) {}
  if (!sol) { const r = require("./sceneview.js").routeOf(file, L); if (r.events.length) sol = r; } // a level just built has only its planned presses
  if (sol && sol.events) { const p = GD.run(w, sol.events).path; if (p && p.length > 10) return { path: p, ghost: false }; }
  const p = [], v = 311.6 / 240;   // 1x speed per tick (speed portals not followed: a rough ghost)
  for (let x = 0; x <= w.endX; x += v) p.push({ x, y: 15, mode: "cube", grounded: true });
  return { path: p, ghost: true };
}

function checkLevel(file) {
  const L = readGdlvl(file), objs = L.level.objects, R = route(L, file), P = R.path, TPS = 240;
  const hides = objs.filter(o => o.id === 2899 && String((o.props || {})[161]) === "1").map(o => o.x).sort((a, b) => a - b);
  const shows = objs.filter(o => o.id === 2899 && String((o.props || {})[161]) === "0").map(o => o.x);
  const hidden = x => { const h = hides.filter(v => v <= x).pop(), s = shows.filter(v => v <= x).pop(); return h != null && (s == null || h > s); };
  const designed = objs.filter(o => layer(o) >= 5 && !(o.id >= 1 && o.id <= 8) && o.id !== 1338 && o.id < 3000 && ![899, 901, 1007, 1049, 1346, 2067, 1006, 1268, 1595].includes(o.id)).map(o => o.x).sort((a, b) => a - b);
  const countIn = (arr, a, b) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < a) lo = m + 1; else hi = m; } let n = 0; for (let i = lo; i < arr.length && arr[i] <= b; i++) n++; return n; };
  const cuts = objs.filter(o => o.id === 1293 && !(o.rot % 180) && layer(o) <= -1 && 15 * sxOf(o) < 150 && 30 * syOf(o) >= 90).map(o => o.x).sort((a, b) => a - b);
  const big = bigPieces(objs), endX = Math.max(...P.map(s => GD.progressX ? GD.progressX(s) : s.x));
  // the union of the wide pieces along x
  const iv = big.map(b => [b.x0, b.x1]).sort((a, b) => a[0] - b[0]), U = [];
  for (const q of iv) { const l = U[U.length - 1]; if (l && q[0] <= l[1] + 1) l[1] = Math.max(l[1], q[1]); else U.push(q.slice()); }
  const covered = x => U.some(u => x >= u[0] && x <= u[1]);
  const res = { ground: [], seam: [], end: [], cut: [] }, open = {};
  const push = (k, t, x, note) => { const o = open[k]; if (o && t - o.t1 <= 0.3 && o.note === note) { o.t1 = t; o.x1 = x; } else { open[k] = { t0: t, t1: t, x0: x, x1: x, note }; res[k].push(open[k]); } };
  let cam = null;
  for (let k = 0; k < P.length; k++) {
    const s = P[k], st = Object.assign({ mode: "cube" }, s);
    const want = CAM.want(st, { look: true }); cam = cam == null ? want : CAM.ease(cam, want, 1 / TPS, st, true);
    if (k % (TPS / 4)) continue;
    const t = +(k / TPS).toFixed(2), x = GD.worldXY ? GD.worldXY(s)[0] : s.x, wx0 = x - LEFT, wx1 = x - LEFT + VW, wy0 = cam - BELOW, wy1 = wy0 + VH;
    if (wy0 < -10 && !hidden(x) && countIn(designed, wx0, wx1) >= 40) push("ground", t, x, "GD's ground beside designed structures");
    { const n = countIn(cuts, wx0, wx1); if (n) push("cut", t, x, `narrow glow strips with hard vertical sides in the sky`); }
    if (!big.length) continue;
    const m0 = wy0 + 0.1 * VH, m1 = wy1 - 0.1 * VH;
    for (const b of big) {
      if (b.x1 < wx0 || b.x0 > wx1) continue;
      const solidTop = b.fade ? (b.flipY ? b.yt : null) : b.yt, solidBot = b.fade ? (b.flipY ? null : b.yb) : b.yb;
      const shortFade = b.fade && b.h < VH / 2 && (b.flipY ? b.yt < 0 || b.yt > 10 : b.yb > 10) ? (b.flipY ? b.yb : b.yt) : null;   // a glow standing on the ground fades from it: not a seam
      const across = y => big.some(c => c !== b && c.x0 <= x && c.x1 >= x && c.yb < y - 5 && c.yt > y + 5 && !c.fade);
      for (const [y, what] of [[solidTop, "top"], [solidBot, "bottom"], [shortFade, "short glow"]]) {
        if (y == null || y < m0 || y > m1 || y <= 45 || across(y)) continue;   // an edge within 1.5 blocks of the ground hides in the floor line
        push("seam", t, x, `a background layer's ${what} edge at y ${Math.round(y / 30)} blocks`); break;
      }
    }
    // a boundary of the sky inside the view: part of the view covered, part not (a stretch with no custom sky at all is
    // GD's background throughout: not a seam)
    if (x < endX - 30) { const xs = []; for (let v = wx0 + 30; v <= wx1 - 30; v += 60) if (v > 0) xs.push(covered(v));
      if (xs.includes(true) && xs.includes(false)) push("end", t, x, "the background stops inside the view"); }
  }
  res.ghost = R.ghost;
  return res;
}

const fmt = q => `${q.t0}-${q.t1} s (blocks ${Math.round(q.x0 / 30)}-${Math.round(q.x1 / 30)}): ${q.note}`;
// the lines rules.js shows (short stretches under 0.5 s dropped: a sample at a camera swing)
function lines(res) { const out = []; for (const k of ["ground", "seam", "end", "cut"]) for (const q of res[k]) if (q.t1 - q.t0 >= 0.5) out.push(`${k.toUpperCase()} ${fmt(q)}`); return out; }

module.exports = { checkLevel, lines, bigPieces };

if (require.main === module) {
  const files = process.argv.slice(2).filter(a => !a.startsWith("--")), json = process.argv.includes("--json");
  if (!files.length) { console.error("usage: node tools/bgseam.js <level.gdlvl ...> [--json]"); process.exit(1); }
  for (const f of files) {
    const r = checkLevel(f), ls = lines(r);
    if (json) { console.log(JSON.stringify(Object.assign({ file: f }, r))); continue; }
    console.log(`${path.basename(f)}${r.ghost ? " (no saved route: a ghost on the ground)" : ""}: ${ls.length ? ls.length + " issue(s)" : "ok"}`);
    for (const l of ls.slice(0, 12)) console.log("  " + l);
    if (ls.length > 12) console.log(`  ... ${ls.length - 12} more`);
  }
}
