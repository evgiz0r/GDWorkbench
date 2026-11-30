// tools/monitorscene.js -- the ending of the 3D story level (GDLM 90; DEPTH3D.md "The ending: GD inside the computer"):
// Evgeni 2026-11-30: "i want in the end of levels, not to blackscreen completely. it would be cool if the last scene would
// continue (pretty much always). here if we can just start playing something inside the screen as the last part, of a small
// gd level. will be cool meta inside meta, we play gd level inside computer inside gd. making the screen slightly bigger for us
// to play (like in the tv, but still 3d) and a level complete inside the computer".
//
//   const M = require("./monitorscene.js");
//   M.build(ctx, { xOfT, objects, ...spec.monitor }) -> { objects, notes }
// spec.monitor: on (s: the monitor view starts), zoom, tilt, inner [x0, x1, y0, y1] (the screen hole: x from the player at on,
// y world), complete (s: LEVEL COMPLETE shows), end (s), camY (GD's camera centre in this part, for the offset that centres
// the hole), band [lo, hi] (the gameplay's heights, kept inside the hole with a margin).
// What it draws: the study wall around, a 3D monitor (front bezel, top and side faces, a stand on the desk), the desk in front
// with the keyboard, a mug and the cat sitting on it watching; inside the screen a sky and a ground of the small level, whose
// own blocks and spikes are GD's (it IS a GD level inside the computer); at the end our own "LEVEL COMPLETE" on the screen,
// the cat cheers, and the room stays lit to the end (no black screen: the signature comes over it).
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), D3 = require("./depth3d.js");
const T = FX.T, O = (id, x, y, o) => K.obj(id, x, y, o);

function build(ctx, o) {
  if (o.window) return buildWindow(ctx, o);
  return buildOwn(ctx, o);
}
// the ending through the room's own computer (tools/ballroom.js o.ending, Evgeni 2026-11-30: "i dont want it flashing back a new
// computer. i want to play in that computer we jumped in"): the room draws the monitor and cuts its screen out; this draws only
// what is seen through it -- the small level's sky, ground, scanlines and its LEVEL COMPLETE -- locked to the camera from the
// window's anchor (o.window: {anchor: the camera centre's x when the room locked, hw, hh: the hole's half size in world units},
// o.Yh the world y the camera centres on)
function buildWindow(ctx, o) {
  const out = [], add = a => { for (const q of a) out.push(q); }, notes = [], X = o.xOfT, w = o.window;
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  const A = w.anchor, Yh = o.Yh, hw = w.hw, hh = w.hh, gIn = ctx.hideAtStart(ctx.group()), tA = o.a0, dur = o.end - tA + 1;
  const ix0 = -hw - 200, ix1 = hw + 200, iy0 = Yh - hh - 60, iy1 = Yh + hh + 60;
  const R = (x0, x1, y0, y1, ch, z, zo, gs = [gIn]) => add(D3.tiles(A + x0, A + x1, y0, y1, ch, z, zo, gs));
  const top = [40, 90, 220], low = [90, 160, 255], n = 8;
  for (let k = 0; k < n; k++) { const f = k / (n - 1), c = top.map((v, i) => Math.round(v + (low[i] - v) * f)), y1 = iy1 - k * (iy1 - 0) / n;
    R(ix0, ix1, y1 - (iy1 - 0) / n, y1, C(c), "B4", -10 + k); }
  const gridC = C([255, 255, 255], 0.06); for (let x = ix0 + 40; x < ix1; x += 60) R(x, x + 2, 0, iy1, gridC, "B4", -2);
  R(ix0, ix1, iy0, 0, C([28, 60, 170]), "B1", 5); R(ix0, ix1, -2, 1, C([200, 230, 255]), "B1", 6);
  const scan = C([0, 0, 0], 0.08); for (let y = iy0 + 6; y < iy1; y += 12) R(ix0, ix1, y, y + 1.4, scan, "T1", 39);
  add([T.lockCamera(X(tA), gIn, dur, { y: false }), T.alpha(X(tA), gIn, 1, 0), T.showPlayer(X(o.a1 - 0.2))]);
  if (o.complete) { const xc = X(o.complete), gL = ctx.hideAtStart(ctx.group()), gStar = ctx.hideAtStart(ctx.group()), gold = C([255, 214, 70]), wht = C([255, 255, 255]);
    const tx = A - 70, ty = Yh + 30;
    add([K.text(tx, ty, "LEVEL COMPLETE!", 0.9, { ch: gold, z: "T3", zo: 70, groups: [gL] })]);
    add([K.text(tx, ty - 40, "GD inside GD inside GD", 0.4, { ch: wht, z: "T3", zo: 70, groups: [gL] })]);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, r = 120 + (k % 2) * 24; out.push(O(497, A + Math.cos(a) * r, ty - 10 + Math.sin(a) * r * 0.45, { ch: k % 2 ? gold : wht, z: "T3", zo: 69, s: (4 + (k % 3)) / 15, groups: [gStar] })); }
    add([T.lockCamera(X(tA), gL, dur, { y: false }), T.lockCamera(X(tA), gStar, dur, { y: false }), T.move(X(tA), gL, 0, 120, 0, 0),
      T.alpha(xc, gL, 1, 0.1), T.move(xc, gL, 0, -120, 0.45, 8), T.hidePlayer(xc), T.alpha(xc + 40, gStar, 1, 0.2)]);
    for (let t = o.complete + 0.3, k = 0; t < o.end; t += 0.6, k++) add([T.rotate(X(t), gStar, 30, 0.6), T.alpha(X(t), gStar, k % 2 ? 1 : 0.5, 0.3)]); }
  { const band = o.band || [0, 160], m = 15;
    if (Yh - hh > band[0] - m || Yh + hh < band[1] + m) notes.push({ level: "FAIL", what: `the window (y ${(Yh - hh).toFixed(0)}-${(Yh + hh).toFixed(0)}) does not hold the band ${band[0]}-${band[1]} with a ${m}-unit margin` }); }
  return { objects: out, notes };
}
function buildOwn(ctx, o) {
  const out = [], add = a => { for (const q of a) out.push(q); }, notes = [], X = o.xOfT;
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  const [ix0, ix1, iy0, iy1] = o.inner || [-260, 420, -40, 250];
  const xOn = X(o.on), X0 = xOn, dur = o.end - o.on + 1, gB = ctx.hideAtStart(ctx.group()), Bz = 22, D = [46, 26];
  const R = (x0, x1, y0, y1, ch, zo, gs = [gB]) => add(D3.tiles(X0 + x0, X0 + x1, y0, y1, ch, "T3", zo, gs));
  const P = (pts, ch, zo, gs = [gB]) => add(D3.poly(pts.map(([x, y]) => [X0 + x, y]), ch, "T3", zo, gs));
  const disk = (x, y, r, ch, zo, gs = [gB], sx = 1, sy = 1) => out.push(O(497, X0 + x, y, { ch, z: "T3", zo, sx: r / 15 * sx, sy: r / 15 * sy, groups: gs }));
  const fx0 = ix0 - Bz, fx1 = ix1 + Bz, fy0 = iy0 - Bz, fy1 = iy1 + Bz;
  // the study wall round the monitor (blue paper, stripes), big enough for the turn
  const wall = C([176, 196, 214]), wall2 = C([160, 182, 204]);
  R(-1300, fx0, -900, 1300, wall, 40); R(fx1, 1700, -900, 1300, wall, 40); R(fx0, fx1, fy1, 1300, wall, 40); R(fx0, fx1, -900, fy0, wall, 40);
  for (let x = -1300; x < 1700; x += 90) if (x + 30 < fx0 || x > fx1 + D[0]) R(x, x + 30, Math.max(-900, fy0 - 70), 1300, wall2, 41);
  // the desk top in front, under the monitor (seen from above a little), its front edge
  const woodT = C([170, 118, 70]), woodF = C([126, 82, 44]);
  P([[fx0 - 300, fy0 - 70], [fx1 + 320, fy0 - 70], [fx1 + 320 + D[0], fy0 - 70 + D[1] + 50], [fx0 - 300 + D[0], fy0 - 70 + D[1] + 50]], woodT, 42);
  R(fx0 - 300, fx1 + 320, -900, fy0 - 70, woodF, 42);
  // the monitor: top and side faces, the bezel, a lip, a power light, the stand
  const plastic = C([34, 34, 42]), sideC = C([18, 18, 22]), topC = C([58, 58, 68]), lip = C([82, 84, 98]), led = C([80, 240, 120]);
  P([[fx0, fy1], [fx1, fy1], [fx1 + D[0], fy1 + D[1]], [fx0 + D[0], fy1 + D[1]]], topC, 44);
  P([[fx1, fy0], [fx1 + D[0], fy0 + D[1]], [fx1 + D[0], fy1 + D[1]], [fx1, fy1]], sideC, 44);
  R(fx0, ix0, fy0, fy1, plastic, 45); R(ix1, fx1, fy0, fy1, plastic, 45); R(ix0, ix1, iy1, fy1, plastic, 45); R(ix0, ix1, fy0, iy0, plastic, 45);
  for (const [a, b, c, d] of [[ix0 - 3, ix1 + 3, iy0 - 3, iy0], [ix0 - 3, ix1 + 3, iy1, iy1 + 3], [ix0 - 3, ix0, iy0, iy1], [ix1, ix1 + 3, iy0, iy1]]) R(a, b, c, d, lip, 46);
  disk(ix1 - 10, fy0 + 10, 2.5, led, 47);
  const mx = (fx0 + fx1) / 2; R(mx - 16, mx + 16, fy0 - 50, fy0, plastic, 43); P([[mx - 90, fy0 - 50], [mx + 90, fy0 - 50], [mx + 100, fy0 - 40], [mx - 80, fy0 - 40]], topC, 43);
  // the keyboard and a mug on the desk (in front of the monitor's foot, under the screen: never over it)
  const kb = C([60, 60, 70]), key = C([96, 96, 110]), mug = C([236, 236, 240]), mugD = C([186, 184, 196]), cof = C([92, 54, 30]);
  P([[mx - 200, fy0 - 120], [mx + 140, fy0 - 120], [mx + 160, fy0 - 82], [mx - 180, fy0 - 82]], kb, 48);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 14; k++) R(mx - 186 + k * 23 + r * 6, mx - 170 + k * 23 + r * 6, fy0 - 115 + r * 11, fy0 - 108 + r * 11, key, 49);
  R(mx - 300, mx - 264, fy0 - 110, fy0 - 54, mug, 48); disk(mx - 282, fy0 - 54, 18, cof, 49, [gB], 1, 0.35); R(mx - 264, mx - 254, fy0 - 96, fy0 - 70, mugD, 47);
  // the cat on the desk, left of the monitor, sitting, watching the screen: body, head, ears, tail (its own group: it swishes)
  const fur = C([112, 112, 126]), furD = C([82, 82, 94]), ear = C([236, 150, 168]), eye = C([200, 255, 80]), gCat = ctx.group(), gTail = ctx.group();
  const ccx = fx1 + 70, ccy = fy0 - 66;                     // right of the monitor, in front of its side (in view: the left of the desk is off screen at this zoom)
  disk(ccx, ccy + 40, 40, furD, 50, [gB, gCat], 0.9, 1.1); disk(ccx, ccy + 40, 36, fur, 51, [gB, gCat], 0.9, 1.1);
  disk(ccx + 8, ccy + 96, 27, fur, 52, [gB, gCat]);
  P([[ccx - 12, ccy + 112], [ccx - 4, ccy + 140], [ccx + 6, ccy + 116]], furD, 53, [gB, gCat]); P([[ccx + 12, ccy + 118], [ccx + 26, ccy + 142], [ccx + 30, ccy + 112]], furD, 53, [gB, gCat]);
  P([[ccx - 8, ccy + 116], [ccx - 4, ccy + 132], [ccx + 3, ccy + 118]], ear, 54, [gB, gCat]);
  disk(ccx + 16, ccy + 100, 4, eye, 55, [gB, gCat]); disk(ccx + 30, ccy + 100, 4, eye, 55, [gB, gCat]);
  disk(ccx + 17, ccy + 100, 1.6, C([10, 10, 12]), 56, [gB, gCat]); disk(ccx + 31, ccy + 100, 1.6, C([10, 10, 12]), 56, [gB, gCat]);
  disk(ccx + 24, ccy + 91, 2.2, ear, 56, [gB, gCat]);
  for (const s of [-1, 1]) P([[ccx + 24 + s * 4, ccy + 90], [ccx + 24 + s * 26, ccy + 92 + s * 0], [ccx + 24 + s * 26, ccy + 93], [ccx + 24 + s * 4, ccy + 91]], C([220, 220, 230]), 56, [gB, gCat]);
  P([[ccx - 30, ccy + 6], [ccx - 70, ccy + 30], [ccx - 76, ccy + 60], [ccx - 68, ccy + 62], [ccx - 62, ccy + 34], [ccx - 26, ccy + 14]], furD, 49, [gB, gCat, gTail]);
  for (let t = o.on + 0.3, k = 0; t < o.end; t += 0.8, k++) add([T.rotate(X(t), gTail, k % 2 ? 14 : -14, 0.8, { ease: 13, centre: gTail })]);
  // inside the screen: the small level's sky (a GD-blue gradient), a faint grid, its ground (darker blue, a light line on top)
  const gIn = ctx.hideAtStart(ctx.group()), top = [40, 90, 220], low = [90, 160, 255], n = 8;
  for (let k = 0; k < n; k++) { const f = k / (n - 1), c = top.map((v, i) => Math.round(v + (low[i] - v) * f)), y1 = iy1 - k * (iy1 - 0) / n;
    add(D3.tiles(X0 + ix0, X0 + ix1, y1 - (iy1 - 0) / n, y1, C(c), "B4", -10 + k, [gIn])); }
  const gridC = C([255, 255, 255], 0.06); for (let x = ix0 + 40; x < ix1; x += 60) R(x, x + 2, 0, iy1, gridC, -2, [gIn]);
  add(D3.tiles(X0 + ix0, X0 + ix1, iy0, 0, C([28, 60, 170]), "B1", 5, [gIn])); add(D3.tiles(X0 + ix0, X0 + ix1, -2, 1, C([200, 230, 255]), "B1", 6, [gIn]));
  // the screen's look: scanlines, a glare (faint, never hiding the play)
  const scan = C([0, 0, 0], 0.1), glare = C([255, 255, 255], 0.06);
  for (let y = iy0 + 6; y < iy1; y += 10) R(ix0, ix1, y, y + 1.2, scan, 39);
  P([[ix0 + 30, iy1], [ix0 + 130, iy1], [ix0 + 30, iy1 - 160], [ix0, iy1 - 160]].map(([x, y]) => [Math.max(ix0, x), y]), glare, 39);
  // the view: zoom out to the monitor, turned a little, centred on the hole; everything locked to the camera's x
  const camDy = (iy0 + iy1) / 2 - (o.camY != null ? o.camY : 177);
  add([T.lockCamera(xOn, gB, dur, { y: false }), T.lockCamera(xOn, gIn, dur, { y: false }), T.alpha(xOn, gB, 1, 0.25), T.alpha(xOn, gIn, 1, 0.25),
    T.zoomE(xOn, o.zoom || 0.6, 0.5, 2), T.camRotate(xOn, o.tilt != null ? o.tilt : -5, 0.5, { ease: 2 }), T.camOffset(xOn, 0, camDy, 0.5, 2), T.showPlayer(xOn + 60)]);
  // LEVEL COMPLETE (our own words and look, on the screen): the letters drop in, a ring of little stars, the cat hops
  if (o.complete) { const xc = X(o.complete), gL = ctx.hideAtStart(ctx.group()), gStar = ctx.hideAtStart(ctx.group()), gold = C([255, 214, 70]), wht = C([255, 255, 255]);
    add([K.text(X0 + (ix0 + ix1) / 2 - 70, (iy1 + 0) / 2 + 30, "LEVEL COMPLETE!", 1.1, { ch: gold, z: "T3", zo: 70, groups: [gB, gL] })]);
    add([K.text(X0 + (ix0 + ix1) / 2 - 70, (iy1 + 0) / 2 - 20, "GD inside GD inside GD", 0.45, { ch: wht, z: "T3", zo: 70, groups: [gB, gL] })]);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, r = 150 + (k % 2) * 30; disk((ix0 + ix1) / 2 - 70 + Math.cos(a) * r, (iy1) / 2 + 10 + Math.sin(a) * r * 0.45, 4 + (k % 3), k % 2 ? gold : wht, 69, [gB, gStar]); }
    add([T.move(xOn, gL, 0, 120, 0, 0), T.alpha(xc, gL, 1, 0.1), T.move(xc, gL, 0, -120, 0.45, 8), T.hidePlayer(xc), T.alpha(xc + 40, gStar, 1, 0.2)]);
    for (let t = o.complete + 0.3, k = 0; t < o.end; t += 0.6, k++) add([T.rotate(X(t), gStar, 30, 0.6), T.alpha(X(t), gStar, k % 2 ? 1 : 0.5, 0.3)]);
    for (let k = 0; k < 3; k++) { const t = o.complete + 0.2 + k * 0.5; add([T.move(X(t), gCat, 0, 22, 0.18, 3), T.move(X(t + 0.18), gCat, 0, -22, 0.2, 2)]); }
    const heart = C([255, 90, 130]), gH = ctx.hideAtStart(ctx.group()); disk(ccx + 30, ccy + 160, 9, heart, 58, [gB, gH]); disk(ccx + 42, ccy + 160, 9, heart, 58, [gB, gH]);
    P([[ccx + 22, ccy + 156], [ccx + 50, ccy + 156], [ccx + 36, ccy + 140]], heart, 58, [gB, gH]);
    add([T.alpha(X(o.complete + 0.3), gH, 1, 0.2), T.move(X(o.complete + 0.3), gH, 0, 40, 2.0, 2), T.alpha(X(o.complete + 1.8), gH, 0, 0.6)]); }
  // the checks: the hole holds the band with a margin; nothing of the monitor reaches into it
  { const band = o.band || [0, 160], m = 15;
    if (iy0 > band[0] - m || iy1 < band[1] + m) notes.push({ level: "FAIL", what: `the monitor's hole (y ${iy0}-${iy1}) does not hold the band ${band[0]}-${band[1]} with a ${m}-unit margin` });
    for (const q of out) { if (!(q.props && String(q.props[57] || "").split(".").includes(String(gB))) || q.id !== 211) continue; if (+(q.props[25] || 0) < 40) continue;
      const hw = 15 * +(q.props[128] || q.props[32] || 1), hh = 15 * +(q.props[129] || q.props[32] || 1);
      if (q.x + hw > X0 + ix0 + 1 && q.x - hw < X0 + ix1 - 1 && q.y + hh > band[0] - m + 1 && q.y - hh < band[1] + m - 1) { notes.push({ level: "FAIL", what: `a monitor / room piece at (${(q.x - X0).toFixed(0)}, ${q.y.toFixed(0)}) reaches into the screen over the band` }); break; } }
    const inner = o.objects.filter(q => q.x > X(o.on + 0.3) && q.x < X(o.complete || o.end) && [1, 8, 36, 39].includes(q.id));
    for (const q of inner) { const dx = q.x - X(T0of(o, q.x, X)); if (q.y < band[0] - 1 || q.y > band[1] + 1) notes.push({ level: "FAIL", what: `the inner level's object at x ${q.x} y ${q.y} is outside the band` }); void dx; } }
  return { objects: out, notes };
}
function T0of(o) { return o.on; }
module.exports = { build };
