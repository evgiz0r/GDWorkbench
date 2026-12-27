// tools/sceneview.js -- shared by the "what does the player see" checks (endscene, hudcheck, loosetext, deathvis, beatearly)
//
// A level's run as the viewer draws it: the route (saved solution, here or in git -> planned presses -> none, a ghost),
// lib/vfx.js's state at any moment, GD's camera (lib/camera.js), the view window, each drawn object's pose, and a coarse
// raster of the view (15-unit cells, topmost drawn object by z, else the sky) for "how light is the screen".
//   const SV = require("./sceneview.js"), P = SV.prepare("levels/x.gdlvl");
//   const st = P.state(t), view = P.view(t, st), r = P.raster(t, st, view);   // r.light 0..1, r.cover (share of cells drawn)
// Not a CLI; no heavy claim (the tools that use it claim).
"use strict";
const fs = require("fs"), path = require("path");
const { readGdlvl, GD } = require("./io.js");
GD.VFX = GD.VFX || require("../lib/vfx.js").VFX;
GD.LOOK = GD.LOOK || require("../lib/look.js").LOOK;
const CAM = require("../lib/camera.js");
let ART = null; try { global.window = global.window || {}; require("../lib/objects_art.js"); ART = (global.window.GD || GD).ART || GD.ART; } catch (e) {}
const TPS = 240, BACK = 6.5 * 30, AHEAD = 12 * 30, CELL = 15, BLACK_CELL = 0.06;
const FLAT1 = new Set([211, 693, 497, 1764, 1765, 1293]);

function lum(c) { if (!c) return 0; const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
function zOf(o) { const z = +(o.props && o.props[24]) || 0; if (z) return z; const a = ART && ART[o.id]; return a ? a[0] : 5; }
function sizeOf(o) { const p = o.props || {}, s = +(p[32] || 1), sx = +(p[128] || 1) * s, sy = +(p[129] || 1) * s; return [15 * sx, 15 * sy]; }
function textOf(o) { try { return Buffer.from(String((o.props || {})[31] || ""), "base64").toString(); } catch (e) { return ""; } }

// the route a check should use: the saved solution (this computer's, else git's), else the build's planned presses, else none
function routeOf(file, R) {
  if (file) try { const b = require("./solutions.js").clearing(R, file); if (b && b.ok) return { events: b.events, from: b.from === "planned presses" ? "planned" : "saved" }; } catch (e) {}
  try { const S = require("./solutions.js").get(R.levelStr, true); if (S && S.events && S.events.length && S.ok !== false) return { events: S.events, from: "saved" }; } catch (e) {}
  try { const ev = require("./planned.js").plannedEvents(R.name, file); if (ev && ev.length) return { events: ev, from: "planned" }; } catch (e) {}
  return { events: [], from: "none" };
}

// the viewer's ghostExtend (viewer/index.html): past a death, the camera runs on at the level's speed, portals honoured
function ghostExtend(level, world, path, route) {
  let k = path.length - 1; while (k > 0 && path[k].dead) k--;
  if (!path[path.length - 1].dead && path[k].x >= world.endX - 30) return;
  const P = GD.PHYS || {}, SP = GD.SPEEDS || (GD.PHYSICS && GD.PHYSICS.SPEEDS) || null;
  const vOf = sp => SP ? ((SP[sp] || SP[1]).x) * 60 / TPS : 311.58 / TPS;
  const portals = level.objects.filter(o => /^(speed|mode|gravity)$/.test((GD.objInfo(o.id) || {}).kind)).sort((a, b) => a.x - b.x);
  const base = path[k]; let x = base.x, sp = base.sp, mode = base.mode, grav = base.grav, y = base.y, pi = portals.findIndex(o => o.x > x); if (pi < 0) pi = portals.length;
  path.length = k + 1;
  for (let j = k + 1; j < 1e6; j++) { x += vOf(sp);
    while (pi < portals.length && portals[pi].x <= x) { const o = portals[pi], d = GD.objInfo(o.id);
      if (d.kind === "speed") sp = d.speed; else if (d.kind === "mode") { mode = d.mode; y = o.y; } else if (d.kind === "gravity") grav = d.grav === 0 ? -(grav || 1) : d.grav; pi++; }
    if (x > world.endX + 60) break;
    path.push(Object.assign({}, base, { x, y, sp, mode, grav, tick: j, dead: false, ghost: true })); }
  route.ghostAt = +(k / TPS).toFixed(2);
}

// the last few views are kept (a rules run asks for the same one some 15 times): the same file, unchanged, the same inputs
const VIEWS = new Map(), KEEP = 3;
function prepare(file, o = {}) {
  if (o.R) return build(file, o);
  const st = fs.statSync(file), key = JSON.stringify([path.resolve(file), st.mtimeMs, st.size, o.items || null, o.events || null]);
  let P = VIEWS.get(key); VIEWS.delete(key);
  if (!P) P = build(file, o);
  VIEWS.set(key, P); if (VIEWS.size > KEEP) VIEWS.delete(VIEWS.keys().next().value);
  return P;
}
function build(file, o) {
  const R = o.R || readGdlvl(file), level = R.level, world = GD.makeWorld(level.objects, level.header); world.drawRun = true;   // o.R: a level already read (tools/thin.js thins one in memory)
  if (o.items) world.itemStart = Object.assign({}, o.items);   // a later attempt: persistent items carried in (lib/lives.js session)
  const route = o.events ? { events: o.events, from: "given" } : routeOf(file, R);
  const run = GD.run(world, route.events), path = (run.path || run).slice();
  // turned gameplay (2900): the states run in their own frame. The picture tools want places in the level, so the path is given in
  // world coordinates (hd dropped: worldXY / progressX of these states are the place itself) and the triggers are timed by the
  // channel walk (lib/vfx.js chanTimes), as lib/scene.js does; by x, a tower's camera and rooms were all misread
  const raw = path.slice(), turned = path.some(s => s.hd), CT = turned && GD.VFX.chanTimes ? GD.VFX.chanTimes(level, world, raw, GD.worldXY) : null;
  if (turned) for (let k = 0; k < path.length; k++) if (path[k].hd) { const [x, y] = GD.worldXY(path[k]); path[k] = Object.assign({}, path[k], { x, y, hd: 0 }); }
  if (!turned || !path[path.length - 1].done) ghostExtend(level, world, path, route);   // a run that dies early goes on as a ghost to the level's end, as the viewer does
  const tOfX = x => { let lo = 0, hi = path.length - 1; if (path[hi].x < x) return Infinity; while (lo < hi) { const m = (lo + hi) >> 1; if (path[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; };
  let look = null; try { look = GD.LOOK.timeline(level, CT ? ((ix) => (x, o) => o && ix.has(o) && !(o.props && o.props[11] === "1") ? (CT.has(ix.get(o)) ? CT.get(ix.get(o)) : Infinity) : tOfX(x))(new Map(level.objects.map((o, i) => [o, i]))) : tOfX); } catch (e) {}
  const V = GD.VFX.build(level, path, look, CT), objs = level.objects;
  const start = (look && look.start) || GD.LOOK.headerColours(level.header);
  // GD's camera height over the run (the follow camera; static cameras are read per moment from the vfx state)
  // cam[k] = the window's bottom (lib/camera.js want(): the player's y - 205, never under the ground's rest view; flying: the band), eased as lib/vfx.js does
  const cam = V.camY || CAM.track(path, { look: true, GD });
  const isTrig = i => (V.trigIdx && V.trigIdx.has(i)) || (GD.objInfo(objs[i].id) || {}).kind === "trigger";
  const drawn = [], dyn = [], cols = new Map();
  objs.forEach((q, i) => { if (isTrig(i)) return; drawn.push(i);
    const gs = V.groups[i] || []; if (gs.some(g => V.move[g] || V.rot[g])) { dyn.push(i); return; }
    const c = Math.floor(q.x / 120); if (!cols.has(c)) cols.set(c, []); cols.get(c).push(i); });
  const endT = (path.length - 1) / TPS, base = { col: {}, alpha: {}, zoom: 1 };
  const P = { R, level, objs, path, V, route, endT, tOfX, cam, start, drawn, TPS };
  P.state = t => GD.VFX.stateAt(V, t, base);
  // each colour channel's own opacity at t (header field 7, colour triggers' key 35), which alphaOf leaves out: {channel: 0..1}
  P.opacities = t => look ? GD.LOOK.stateAt(look, t).opacity || {} : {};
  // the camera's part of the state alone (zoom, offset, static camera): all P.view needs, a fraction of the work
  P.camera = t => GD.VFX.cameraAt(V, t, base);
  P.tick = t => Math.max(0, Math.min(path.length - 1, Math.round(t * TPS)));
  // the view window at t (level units): BACK behind the player to AHEAD in front, the camera's band, the zoom; a static camera
  // centres it on its target once it has eased there
  P.view = (t, st) => {
    const k = P.tick(t), s = path[k], px = GD.progressX ? GD.progressX(s) : s.x, z = Math.max(0.2, (st && st.zoom) || 1);
    let cx = px + (AHEAD - BACK) / 2, cy = cam[k] - CAM.BELOW + CAM.VIEW_H / 2;   // the view runs from ~3 blocks under the camera value (tools/actorview.js)
    // a static camera (1914) eases from its last aim (or the follow camera) to its aim over its time: in between the view is
    // on the way, not back on the player (GDLM 93's chain of 1 s pans read as the follow camera nearly all the time)
    const held = st && st.static;
    if (held) { const z0 = Math.max(0.2, (st && st.zoom) || 1), fx = px - 0.36 * 569 / z0 + 569 / 2 / z0, fy = cam[k] - CAM.BELOW + CAM.VIEW_H / 2 / z0;
      const kk = Math.max(0, Math.min(1, +st.static.k || 0)), f = st.static.from || [fx, fy], to = st.static.to || [fx, fy];   // to null = exit static
      cx = +f[0] + (+to[0] - +f[0]) * kk; cy = st.static.xOnly ? fy : +f[1] + (+to[1] - +f[1]) * kk; }
    // the follow camera keeps the player 0.36 of the view's width (569 / zoom) from its left edge (tools/camzoom.js, measured on
    // HouseAdventure r8's probe log), so a zoom pivots there, not on the middle
    if (!held) cx = px - 0.36 * 569 / z + 569 / 2 / z;
    const hw = 569 / 2 / z, hh = CAM.VIEW_H / 2 / z, off = (st && st.camOff) || [0, 0];
    // and the view's bottom stays put (the viewer draws the ground at a fixed screen height; GD's cam.y held at 0 through
    // HouseAdventure's zoom), so the zoom shrinks the window from the top
    if (!held) cy = cam[k] - CAM.BELOW + hh;
    cx += +off[0] || 0; cy += +off[1] || 0;
    // GD never takes the camera under its ground floor (cam y 0 = the cube's rest view, CAM.BELOW under the ground): the GDLM 98
    // camera lab (2026-11-30) moved a zoom 0.5 band's camera down only ~70 of a -160 offset, then it stopped at cam y 0
    if (cy - hh < -CAM.BELOW) cy = -CAM.BELOW + hh;
    return { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh, px, py: s.y, cx, cy };
  };
  P.colourOf = (q, st) => { const p = q.props || {}; const ch = +(p[21] || 0) || (FLAT1.has(q.id) ? 1 : 1004); return st.col[ch] || start[ch] || [255, 255, 255]; };
  P.alphaOf = (i, st) => { let a = 1; for (const g of V.groups[i] || []) { if (st.off[g]) return 0; const v = st.alpha[g]; if (v != null) a = Math.min(a, v); } return a; };
  // every drawn object in the view at t: [{i, q (posed), a, z}], the still ones first, column by column, then the moved ones in
  // the level's order. Objects of the same groups share their opacity and their shift, so both are worked out once per set of
  // groups, and a shifted set is searched by x: only what is in the view is posed (the full Hellgate: 138k objects, 90k moved)
  const W = new Float64Array(objs.length), H = new Float64Array(objs.length), sets = new Map(), setOf = new Array(objs.length);
  for (const i of drawn) { [W[i], H[i]] = sizeOf(objs[i]); const gs = V.groups[i] || [], k = gs.join(".");
    let S = sets.get(k); if (!S) sets.set(k, S = { gs, first: i, moved: [], half: 0 }); setOf[i] = S; }
  for (const i of dyn) { const S = setOf[i]; S.moved.push(i); S.half = Math.max(S.half, W[i]); }
  const movedSets = [...sets.values()].filter(S => S.moved.length);
  for (const S of movedSets) { S.moved.sort((a, b) => objs[a].x - objs[b].x); S.xs = Float64Array.from(S.moved, i => objs[i].x); }
  const from = (xs, x) => { let lo = 0, hi = xs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < x) lo = m + 1; else hi = m; } return lo; };
  P.inView = (t, st, view) => {
    const still = [], moved = [], now = new Map();
    // a set of groups at this moment: its opacity, its shift (null when it turns or rides on the player: posed one by one)
    const of = S => { let q = now.get(S); if (q) return q;
      q = { a: P.alphaOf(S.first, st), shift: null };
      if (!S.gs.some(g => (st.rots[g] && st.rots[g].length) || (st.ride && st.ride[g]))) { let dx = 0, dy = 0; for (const g of S.gs) { const v = st.offsets[g]; if (v) { dx += v[0]; dy += v[1]; } } q.shift = [dx, dy]; }
      now.set(S, q); return q; };
    const take = (i, q, out) => { const o = objs[i], w = W[i], h = H[i]; let p = o;
      if (q.shift) { const x = o.x + q.shift[0], y = o.y + q.shift[1]; if (x + w < view.x0 || x - w > view.x1 || y + h < view.y0 || y - h > view.y1) return;
        if (x !== o.x || y !== o.y) p = Object.assign({}, o, { x, y, rot: o.rot || 0 }); }
      else { p = GD.VFX.pose(V, st, o, i) || o; if (p.x + w < view.x0 || p.x - w > view.x1 || p.y + h < view.y0 || p.y - h > view.y1) return; }
      out.push({ i, q: p, a: q.a, z: zOf(o), w, h }); };
    for (let c = Math.floor((view.x0 - 2000) / 120); c <= Math.floor((view.x1 + 2000) / 120); c++) for (const i of cols.get(c) || []) { const q = of(setOf[i]); if (q.a >= 0.05) take(i, q, still); }
    for (const S of movedSets) { const q = of(S); if (q.a < 0.05) continue;
      if (!q.shift) { for (const i of S.moved) take(i, q, moved); continue; }
      const x1 = view.x1 + S.half + 1; for (let k = from(S.xs, view.x0 - q.shift[0] - S.half - 1); k < S.moved.length && S.xs[k] + q.shift[0] <= x1; k++) take(S.moved[k], q, moved); }
    return still.concat(moved.sort((a, b) => a.i - b.i));
  };
  // r.black = share of cells near black (luminance under BLACK_CELL): a dark cover round one lit thing (tools/endscene.js)
  // a coarse raster: each 15-unit cell's colour = the topmost drawn object over it (alpha-mixed), else the sky (1000)
  P.raster = (t, st, view, list) => {
    list = list || P.inView(t, st, view);
    const nx = Math.max(1, Math.round((view.x1 - view.x0) / CELL)), ny = Math.max(1, Math.round((view.y1 - view.y0) / CELL));
    const sky = lum(st.col[1000] || start[1000]), L = new Float32Array(nx * ny).fill(sky), cov = new Uint8Array(nx * ny);
    list.slice().sort((a, b) => a.z - b.z || GD.LOOK.zOrder(a.q) - GD.LOOK.zOrder(b.q)).forEach(e => {
      const l = lum(P.colourOf(e.q, st)), i0 = Math.max(0, Math.floor((e.q.x - e.w - view.x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((e.q.x + e.w - view.x0) / CELL));
      const j0 = Math.max(0, Math.floor((e.q.y - e.h - view.y0) / CELL)), j1 = Math.min(ny - 1, Math.floor((e.q.y + e.h - view.y0) / CELL));
      for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) { const c = j * nx + ii; L[c] = L[c] * (1 - e.a) + l * e.a; cov[c] = 1; } });
    let s = 0, n = 0, b = 0; for (let c = 0; c < L.length; c++) { s += L[c]; n += cov[c]; if (L[c] < BLACK_CELL) b++; }
    return { light: s / L.length, cover: n / L.length, black: b / L.length, sky, n: list.length };
  };
  return P;
}
module.exports = { prepare, ghostExtend, routeOf, lum, zOf, sizeOf, textOf, TPS, BACK, AHEAD };
