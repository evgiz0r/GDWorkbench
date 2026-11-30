// tools/bgfill.js -- fill empty views with background structures (a library for scene scripts; no CLI)
//
// Evgeni 2026-11-30 on the Hellgate deco chunk: "some very empty sections - as a rule we need to check for such, and think how
// to add more deco or structures". tools/emptyview.js finds them on a built level; this fills them while it is built: it walks
// the route with GD's follow camera (lib/camera.js, cube rule: the window's bottom at y - 205 + 90, eased), rasters the view in
// 30-unit cells against the play objects (solid blocks and hazards, a cell of margin round them), and wherever the view holds a
// hole of HOLE blocks or more it stands a background tower there: a dark silhouette of the level's own rock rising from the
// floor (or hanging from above the view when the hole is high), a lit outline, a cap and a few glowing windows. On B2, behind
// every play object and its deco, darker than the structures, so it reads as depth and never as something to land on.
//   const BF = require("./bgfill.js");
//   const r = BF.fill({ route, objects, ch: {body, edge, win}, seed, endX })   // -> {objects, towers, notes}
// route = [{x, y}] per 240 Hz tick (the scene's spec.decochunk.route); objects = the level's play objects; endX = where the
// level's run-out ends (towers stop there, so they never lengthen the level).
"use strict";
const K = require("./scenekit.js");
const CAM = require("../lib/camera.js");
const { GD } = require("./io.js");
const HOLE = 5, CELL = 30, STEP = 30 * 2;

const SOLID = id => (id >= 1 && id <= 7) || id === 1338;
function isHaz(id) { const i = GD.objInfo(id) || {}; return i.kind === "hazard"; }

// the view window per x (level units): bottom y0 and top y1, from the route with the follow camera
function views(route) {
  const out = []; let cam = null;
  for (let k = 0; k < route.length; k++) { const s = route[k], w = Math.max(0, s.y - CAM.FOLLOW + 90);
    cam = cam == null ? w : cam + (w - cam) * (1 - Math.exp(-(w > cam ? CAM.UP : CAM.DOWN) / 240));
    if (k % 12 === 0) out.push({ x: s.x, y0: cam - CAM.BELOW, y1: cam - CAM.BELOW + CAM.VIEW_H }); }
  return out;
}

function fill(o) {
  const route = o.route || [], objs = o.objects || [], ch = o.ch, R = K.rng(o.seed || 7), out = [], towers = [];
  if (!route.length) return { objects: out, towers, notes: ["bgfill: no route"] };
  const occ = new Set(), mark = (x, y) => { const c = Math.floor(x / CELL), r = Math.floor(y / CELL); for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) occ.add((c + dc) + "," + (r + dr)); };
  for (const q of objs) if (SOLID(q.id) || isHaz(q.id)) mark(q.x, q.y);
  const V = views(route), endX = o.endX || route[route.length - 1].x + 600, VW = 18;   // the view is ~18.5 blocks wide
  const behind = 6.5;   // the player sits ~6.5 blocks from the view's left edge
  let lastX = -1e9;
  for (let x = route[0].x; x < endX; x += STEP) {
    const v = V.find(p => p.x >= x) || V[V.length - 1], c0 = Math.floor((x - behind * 30) / CELL), r0 = Math.max(0, Math.floor(v.y0 / CELL)), r1 = Math.floor(v.y1 / CELL);
    // the biggest empty square in this view (cells free of play objects), its column and row
    const nx = VW, ny = r1 - r0 + 1, dp = new Uint16Array(nx * ny); let best = { s: 0 };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (occ.has((c0 + i) + "," + (r0 + j))) continue;
      dp[k] = (i && j) ? 1 + Math.min(dp[k - 1], dp[k - nx], dp[k - nx - 1]) : 1; if (dp[k] > best.s) best = { s: dp[k], i, j }; }
    if (best.s < HOLE) continue;
    // the hole's centre column in the world, kept 5+ blocks from the last tower and inside the run-out
    const hc = c0 + best.i - Math.floor(best.s / 2), cx = hc * CELL + 15;
    if (cx - lastX < 30 * 4 || cx > endX) continue;
    const top = (r0 + best.j + 1) * CELL, bottom = top - best.s * CELL, w = 2 + Math.floor(R() * 3);   // 2-4 blocks wide
    // from the floor when the hole reaches down near it, else hanging from above the view
    const fromFloor = bottom <= 4 * CELL || R() < 0.5;
    const y0 = fromFloor ? -90 : bottom + best.s * CELL * (0.35 + 0.25 * R()), y1 = fromFloor ? bottom + best.s * CELL * (0.65 + 0.25 * R()) : v.y1 + 300;
    tower(out, cx, w * CELL, y0, y1, fromFloor, ch, R);
    towers.push({ x: cx, w, y0: Math.round(y0), y1: Math.round(y1), hole: best.s, floor: fromFloor }); lastX = cx;
  }
  return { objects: out, towers, notes: [`bgfill: ${towers.length} background towers in empty views (holes of ${HOLE}+ blocks)`] };
}

// one silhouette: body, a lit outline 3 units wide on the sides and the open end, a cap 1 block wider, windows
function tower(out, cx, W, y0, y1, fromFloor, ch, R) {
  const H = y1 - y0, cy = (y0 + y1) / 2, z = "B2";
  out.push(K.obj(211, cx, cy, { ch: ch.body, z, zo: 2, sx: W / 30, sy: H / 30 }));
  for (const s of [-1, 1]) out.push(K.obj(211, cx + s * (W / 2 - 1.5), cy, { ch: ch.edge, z, zo: 3, sx: 3 / 30, sy: H / 30 }));
  const capY = fromFloor ? y1 : y0, capS = fromFloor ? 1 : -1;
  out.push(K.obj(211, cx, capY + capS * 6, { ch: ch.body, z, zo: 2, sx: (W + 18) / 30, sy: 12 / 30 }));
  out.push(K.obj(211, cx, capY + capS * 12, { ch: ch.edge, z, zo: 3, sx: (W + 18) / 30, sy: 3 / 30 }));
  // windows: small glowing slits up the tower, never more than one per block of height
  for (let y = y0 + 30; y < y1 - 30; y += 30 * (1.5 + R() * 1.5)) {
    const n = W >= 90 ? 2 : 1;
    for (let k = 0; k < n; k++) out.push(K.obj(211, cx + (n === 1 ? 0 : (k ? 1 : -1) * W / 5), y, { ch: ch.win, z, zo: 4, sx: 6 / 30, sy: 12 / 30 }));
  }
}

module.exports = { fill, views, HOLE };
