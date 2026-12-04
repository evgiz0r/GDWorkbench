// tools/tvscene.js -- part 2 of the 3D story level (GDLM 90; DEPTH3D.md "The story level"): the cube jumps into the TV and the
// ship plays ON ITS SCREEN, the real 2D GD run seen through a TV bezel locked to the camera (Evgeni 2026-11-29: "we jump into a
// large TV, and start playing the ship as if there is GD in the TV ... sometimes better even 'stick' it into a screen like we
// do with the ship, that solves a lot of the 3d issues").
//
//   const TV = require("./tvscene.js");
//   TV.build(ctx, { xOfT, objects, ...opts }) -> { objects, header?, notes }
// opts: flash (s: the white flash the cube jumps through), on (s: the screen view starts), off (s: it ends), zoom (the view
// while in the TV, 0.7 = a bezel's room round the ship band), inner [x0, x1, y0, y1] (the screen hole, x from the player at
// `on`, y world), sky / desert (rgb), clouds [t0, t1] (blocks there are hidden and drawn as clouds), channel (s: the switch),
// desert [t0, t1], push [t0, t1, zoom] (the view moves on into the screen), hit (s: the plane that hits us), planes [{group,
// start, speed}] (moving hazard groups: hidden saws in the group, a plane drawn on them).
// The rules (check()): every hazard and block of the part sits inside the screen hole when the player passes it (nothing played
// behind the bezel); the planes are seen at least PLANE_LEAD s before they reach the player; the machinery (portals, the hidden
// saws and blocks) stays hidden.
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), D3 = require("./depth3d.js");
const T = FX.T, O = (id, x, y, o) => K.obj(id, x, y, o);
const PLANE_LEAD = 0.9;

function build(ctx, o) {
  const out = [], add = a => { for (const x of a) out.push(x); }, { xOfT } = o, notes = [];
  const pieces = [];   // set pieces that must be seen whole in GD's view at the TV's zoom (checked at the end)
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  // v2 (Evgeni on v1, 2026-11-30: "the flying should be somewhat tilted. some kind of a tv effect. the tv should be in 3d, the
  // screen should be smaller"): the view zooms out to 0.5 and turns `tilt` degrees (camera rotate 2015, Rage Quit's way); the
  // screen hole is about half the view, the TV a box seen a little from the right and above -- front bezel, side and top faces,
  // a stand on a sideboard, the room's wall around -- all locked to the camera, so the whole TV leans with the turn. The hole
  // is centred on the view: GD zooms round the screen's centre, 0.14 of a 1x view (569) right of the player.
  const [ix0, ix1, iy0, iy1] = o.inner || [-230, 400, -26, 326];
  const xOn = xOfT(o.on), dur = o.off - o.on;
  // the looping motions start on the song's beats (o.grid = {bpm, t0}; tools/rules.js "beat early": events land on or after
  // the music, never just before)
  const BP = o.grid ? 60 / o.grid.bpm : 0.4255, onBeat = t => o.grid ? o.grid.t0 + Math.ceil((t - o.grid.t0) / BP - 1e-6) * BP : t;
  // 1  into the TV. Round 6 (Evgeni 2026-11-30: "the insta jumps into the next scenes ... slowly zoom in into the view you want,
  //    and then the other objects appear"): o.dip = [in s, out s] -- the table's scene has cleared to the TV (depth3d
  //    handFade), the view dips softly to the room's dark, and the TV in its room comes up out of it while the camera eases
  //    from o.from = {zoom, tilt} to the TV's view over o.settle s. Without o.dip: the old burst of static.
  if (o.dip) { const g = ctx.hideAtStart(ctx.group()), xF = xOfT(o.flash - 0.15), dk = C(o.dipRgb || [16, 12, 18]);
    add(D3.tiles(xF - 1400, xF + 1800, -900, 1200, dk, "T3", 60, [g]));
    add([T.lockCamera(xF, g, o.on - o.flash + o.dip[1] + 0.6), T.alpha(xOfT(o.on - o.dip[0]), g, 1, o.dip[0]), T.alpha(xOfT(o.on + 0.02), g, 0, o.dip[1])]); }
  else { const g = ctx.hideAtStart(ctx.group()), xF = xOfT(o.flash - 0.15), white = C([236, 238, 244]), grey = C([120, 122, 132]), dark = C([40, 40, 48]);
    add(D3.tiles(xF - 1100, xF + 1500, -700, 1000, white, "T3", 60, [g]));
    const gN = ctx.hideAtStart(ctx.group());
    for (let y = -400, k = 0; y < 760; y += 18, k++) add([O(211, xF + 200 + ((k * 37) % 90) - 45, y, { ch: k % 3 ? grey : dark, z: "T3", zo: 61, sx: 50, sy: k % 4 ? 0.25 : 0.5, groups: [gN] })]);
    add([T.lockCamera(xF, g, 1.2), T.lockCamera(xF, gN, 1.2), T.alpha(xOfT(o.flash), g, 1, 0.06), T.alpha(xOfT(o.flash + 0.03), gN, 1, 0)]);
    for (let k = 0; k < 4; k++) add([T.move(xOfT(o.flash + 0.03 + k * 0.05), gN, 0, k % 2 ? 9 : -9, 0.04, 0)]);
    add([T.alpha(xOfT(o.on + 0.02), g, 0, 0.3), T.alpha(xOfT(o.on + 0.02), gN, 0, 0.2)]); }
  // 2  the TV, a 3D box at an angle in the room (locked to the camera)
  const gB = ctx.hideAtStart(ctx.group());
  const wallC = C([66, 56, 74]), wall2 = C([74, 63, 82]), plastic = C([30, 30, 36]), sideC = C([18, 18, 22]), topC = C([58, 58, 68]), lip = C([82, 84, 98]), led = C([255, 60, 40]);
  const woodF = C([118, 76, 44]), woodT = C([150, 100, 60]), sofa = C([28, 22, 34]), lampC = C([255, 214, 140], 0.85), shadeC = C([236, 196, 120]);
  const X0 = xOn, Bz = 26, D = [52, 30];                               // bezel width, the box's depth on screen (back and up)
  const R = (x0, x1, y0, y1, ch, zo) => D3.tiles(X0 + x0, X0 + x1, y0, y1, ch, "T3", zo, [gB]);
  // (P draws as well as returns: until 2026-11-30 its result was dropped in most calls, so the TV's top and side faces never drew)
  // (and a solid backing under its triangles, D3.under: GD shows the seams between them, round 16)
  const P = (pts, ch, zo, groups = [gB], solid = true) => { const q = pts.map(([x, y]) => [X0 + x, y]); if (solid) add(D3.under(q, ch, "T3", zo, groups)); add(D3.poly(q, ch, "T3", zo, groups)); return []; };
  // the wall everywhere outside the TV (big: the turn shows past the view's corners), wallpaper stripes
  const fx0 = ix0 - Bz, fx1 = ix1 + Bz, fy0 = iy0 - Bz - 8, fy1 = iy1 + Bz;
  add(R(-1300, fx0, -900, 1300, wallC, 40)); add(R(fx1, 1700, -900, 1300, wallC, 40)); add(R(fx0, fx1, fy1, 1300, wallC, 40)); add(R(fx0, fx1, -900, fy0, wallC, 40));
  for (let x = -1300; x < 1700; x += 90) if (x + 30 < fx0 || x > fx1 + D[0]) add(R(x, x + 30, -900, 1300, wall2, 41));
  // the TV's top and side faces (seen from the right and above), the front bezel, the inner lip
  P([[fx0, fy1], [fx1, fy1], [fx1 + D[0], fy1 + D[1]], [fx0 + D[0], fy1 + D[1]]], topC, 44);
  P([[fx1, fy0], [fx1 + D[0], fy0 + D[1]], [fx1 + D[0], fy1 + D[1]], [fx1, fy1]], sideC, 44);
  add(R(fx0, ix0, fy0, fy1, plastic, 45)); add(R(ix1, fx1, fy0, fy1, plastic, 45)); add(R(ix0, ix1, iy1, fy1, plastic, 45)); add(R(ix0, ix1, fy0, iy0, plastic, 45));
  for (const [a, b, c, d] of [[ix0 - 3, ix1 + 3, iy0 - 3, iy0], [ix0 - 3, ix1 + 3, iy1, iy1 + 3], [ix0 - 3, ix0, iy0, iy1], [ix1, ix1 + 3, iy0, iy1]])
    add([O(211, X0 + (a + b) / 2, (c + d) / 2, { ch: lip, z: "T3", zo: 46, sx: (b - a) / 30, sy: (d - c) / 30, groups: [gB] })]);
  add([O(497, X0 + ix1 - 8, fy0 + 12, { ch: led, z: "T3", zo: 47, s: 0.12, groups: [gB] })]);
  // the stand and the sideboard under it, a lamp beside, the dark back of a sofa in front (the room has things nearer than the TV)
  const mx = (fx0 + fx1) / 2;
  add(R(mx - 14, mx + 14, fy0 - 40, fy0, plastic, 43)); add(R(mx - 90, mx + 90, fy0 - 48, fy0 - 40, plastic, 43));
  add(R(fx0 - 120, fx1 + 120, fy0 - 260, fy0 - 48, woodF, 42));
  P([[fx0 - 120, fy0 - 48], [fx1 + 120, fy0 - 48], [fx1 + 120 + D[0], fy0 - 48 + D[1]], [fx0 - 120 + D[0], fy0 - 48 + D[1]]], woodT, 42);
  for (const xx of [fx0 - 60, mx, fx1 + 60]) add(R(xx - 2, xx + 2, fy0 - 240, fy0 - 70, plastic, 43));
  add(R(fx0 - 230, fx0 - 222, fy0 - 48, fy1 - 30, plastic, 43)); P([[fx0 - 270, fy1 - 30], [fx0 - 182, fy1 - 30], [fx0 - 200, fy1 + 40], [fx0 - 252, fy1 + 40]], shadeC, 44);
  add([O(497, X0 + fx0 - 226, fy1 - 20, { ch: lampC, z: "T3", zo: 43, s: 3.5, groups: [gB] })]);
  for (let k = 0; k < 9; k++) add([O(497, X0 + fx0 - 140 + k * 120, fy0 - 250 + (k % 2) * 14, { ch: sofa, z: "T3", zo: 48, sx: 3.6, sy: 2.4, groups: [gB] })]);
  // the screen's own look: scanlines and a glass glare over the play (faint, never hiding it)
  const scan = C([0, 0, 0], 0.13), glare = C([255, 255, 255], 0.07);
  for (let y = iy0 + 6; y < iy1; y += 9) add([O(211, X0 + (ix0 + ix1) / 2, y, { ch: scan, z: "T3", zo: 39, sx: (ix1 - ix0) / 30, sy: 0.07, groups: [gB] })]);
  P([[ix0 + 40, iy1], [ix0 + 150, iy1], [ix0 + 40, iy1 - 180], [ix0 - 0, iy1 - 180]].map(([x, y]) => [Math.max(ix0, x), y]), glare, 39, [gB], false);
  // the hole is clear (the rule since 2026-11-30, knowledge/checklist.md "Gameplay inside a drawn screen"): no opaque piece of
  // the TV or the wall (zo 40+, not the scanlines / glare) reaches into the band's rows plus half a block, floor and roof
  { const band = o.band || [0, 300], m = 15, bx0 = X0 + ix0, bx1 = X0 + ix1;
    if (iy0 > band[0] - m || iy1 < band[1] + m) notes.push({ level: "FAIL", what: `the screen hole (y ${iy0}-${iy1}) does not hold the band ${band[0]}-${band[1]} with a ${m}-unit margin` });
    for (const q of out) { if (!(q.props && String(q.props[57] || "").split(".").includes(String(gB))) || q.id !== 211) continue;
      const zo = +(q.props[25] || 0); if (zo < 40) continue;
      const hw = 15 * (+(q.props[128] || q.props[32] || 1)), hh = 15 * (+(q.props[129] || q.props[32] || 1));
      if (q.x + hw > bx0 + 1 && q.x - hw < bx1 - 1 && q.y + hh > band[0] - m + 1 && q.y - hh < band[1] + m - 1) {
        notes.push({ level: "FAIL", what: `a TV / wall piece at (${(q.x - X0).toFixed(0)}, ${q.y.toFixed(0)}) reaches into the screen hole over the band` }); break; } } }
  add([T.lockCamera(xOn, gB, dur + 0.5, { y: false }), T.alpha(xOn, gB, 1, 0)]);
  // the zoom and the turn: the TV in the room, then the push in (straightening as the screen fills the view)
  if (o.dip && o.from) add([T.zoomE(xOn, o.from.zoom, 0), T.camRotate(xOn, o.from.tilt || 0, 0), T.zoomE(xOfT(o.on + 0.03), o.zoom || 0.5, o.settle || 1.3, 2),
    T.camRotate(xOfT(o.on + 0.03), o.tilt != null ? o.tilt : -8, o.settle || 1.3, { ease: 2 })]);
  else add([T.zoomE(xOn, o.zoom || 0.5, 0), T.camRotate(xOn, o.tilt != null ? o.tilt : -8, 0)]);
  // the view centred on the hole (Evgeni on a27e27f9: "the ship is still on the bottom somewhere"; his clear measured GD's
  // camera at y ~305 through the ship, the hole's centre at 150 -- the hole sat in the view's lower half, its bottom at the
  // view's edge): a camera offset down by the difference, back to 0 out of the TV. o.camY = GD's camera centre in the ship.
  const camDy = (iy0 + iy1) / 2 - (o.camY != null ? o.camY : 305);
  if (Math.abs(camDy) > 4) add([T.camOffset(xOn, 0, o.dip && o.from ? camDy * 0.6 : camDy, 0), T.camOffset(xOfT(o.on + 0.03), 0, camDy, o.dip && o.from ? (o.settle || 1.3) : 0, 2), T.camOffset(xOfT(o.off), 0, 0, 0)]);
  if (o.push) add([T.zoomE(xOfT(o.push[0]), o.push[2], o.push[1] - o.push[0], 2), T.camRotate(xOfT(o.push[0]), 0, o.push[1] - o.push[0], { ease: 2 })]);
  // glitches: a few short bursts of colour bars over the screen (o.glitch: [s]), the TV being a TV
  { const gG = ctx.hideAtStart(ctx.group()), mag = C([255, 40, 200], 0.45), cyan = C([40, 240, 255], 0.45), wht = C([255, 255, 255], 0.5);
    for (let k = 0; k < 7; k++) { const y = iy0 + 20 + ((k * 53) % (iy1 - iy0 - 40)); add([O(211, X0 + (ix0 + ix1) / 2 + ((k * 31) % 60) - 30, y, { ch: [mag, cyan, wht][k % 3], z: "T3", zo: 38, sx: (ix1 - ix0) / 30 * (0.5 + (k % 3) * 0.2), sy: 0.18 + (k % 2) * 0.2, groups: [gG] })]); }
    add([T.lockCamera(xOn, gG, dur + 0.5, { y: false })]);
    for (const tg of o.glitch || []) for (let k = 0; k < 3; k++) add([T.alpha(xOfT(tg + k * 0.07), gG, 1, 0), T.alpha(xOfT(tg + k * 0.07 + 0.035), gG, 0, 0), T.move(xOfT(tg + k * 0.07), gG, k % 2 ? 14 : -14, 0, 0.03, 0)]); }
  // 3  the sky, then the channel switch to the desert
  add([T.colour(xOn, 1000, o.sky || [118, 178, 244], 0)]);
  // 3b painted backdrops (Evgeni on v1's frames: "the scenes with the plains deco are bit too bland"): GD's own background
  //    never shows inside the TV -- a sky gradient (top to a hazy horizon) fills the screen, a glow round the sun, a far layer
  //    that scrolls slower (lockCamera modX < 1: parallax), birds; on the channel switch the same for the desert: a warm haze,
  //    far ranges and mid mesas with a lit side and a shaded side, a tiny far plane. All behind the play (B4 / B3).
  const backdrop = (t0, t1, top, bot, gIn) => {
    const xs = xOfT(t0), xR = xs + (ix0 + ix1) / 2, n = 9, out = [];
    for (let k = 0; k < n; k++) { const f = k / (n - 1), c = top.map((v, i) => Math.round(v + (bot[i] - v) * f)), y1 = iy1 + 40 - k * (iy1 - iy0 + 80) / n;
      out.push(...D3.tiles(xs + ix0 - 80, xs + ix1 + 80, y1 - (iy1 - iy0 + 80) / n - 2, y1, C(c), "B4", -10 + k, [gIn])); }
    add(out); add([T.lockCamera(xs, gIn, t1 - t0 + 0.4, { y: false })]); void xR;
  };
  const halo = (x, y, c, gIn, zo = 1) => { for (const [s0, a] of [[5.2, 0.12], [3.8, 0.18], [2.6, 0.3]]) add([O(497, x, y, { ch: C(c, a), z: "B3", zo, s: s0, groups: [gIn] })]); };
  { // the sky channel
    const gSky = ctx.hideAtStart(ctx.group()), gFar = ctx.hideAtStart(ctx.group()), gBird = ctx.hideAtStart(ctx.group()), t1 = o.channel + 0.2, d = t1 - o.on;
    backdrop(o.on, t1, o.skyTop || [64, 118, 214], o.skyLow || [196, 226, 250], gSky);
    halo(xOn + ix0 + 90, iy1 - 60, [255, 250, 220], gSky); add([O(497, xOn + ix0 + 90, iy1 - 60, { ch: C([255, 252, 236]), z: "B3", zo: 2, s: 1.4, groups: [gSky] })]);
    const farC = C([226, 238, 252], 0.8), farS = C([186, 210, 238], 0.8);                     // far clouds: soft, lit above, shaded under
    for (let x = xOn + ix0 - 40, i = 0; x < xOn + ix1 + 0.2 * (xOfT(t1) - xOn) + 200; x += 150 + (i * 47) % 90, i++) { const y = 40 + (i * 61) % 200, sc = 0.7 + (i % 3) * 0.3;
      for (const [dx, dy, s0, c] of [[0, -6, 1.3, farS], [-24, -4, 1.0, farS], [24, -4, 1.0, farS], [0, 0, 1.3, farC], [-22, 2, 1.0, farC], [22, 2, 1.0, farC], [-6, 10, 0.9, farC]])
        add([O(497, x + dx * sc, y + dy * sc, { ch: c, z: "B3", zo: 3, s: s0 * sc, groups: [gFar] })]); }
    add([T.lockCamera(xOn, gFar, d + 0.4, { y: false, modX: 0.8 })]);
    const birdC = C([40, 56, 90], 0.8);                                                          // a few birds, flapping slowly across
    for (let i = 0; i < 5; i++) { const bx = xOn + ix1 - 40 - i * 37, by = iy1 - 90 - (i * 23) % 60;
      add(D3.poly([[bx - 6, by + 3], [bx, by], [bx, by - 1.5], [bx - 6, by + 1.5]], birdC, "B3", 4, [gBird]));
      add(D3.poly([[bx, by], [bx + 6, by + 3], [bx + 6, by + 1.5], [bx, by - 1.5]], birdC, "B3", 4, [gBird])); }
    add([T.lockCamera(xOn, gBird, d + 0.4, { y: false, modX: 0.75 }), T.alpha(xOn, gSky, 1, 0), T.alpha(xOn, gFar, 1, 0), T.alpha(xOn, gBird, 1, 0)]);
    for (let k = 0; k < 6; k++) add([T.move(xOfT(onBeat(o.on + 0.5) + k * 6 * BP), gBird, -30, k % 2 ? 8 : -8, 6 * BP, 0)]);
    const xg = xOfT(o.channel + 0.15); add([T.alpha(xg, gSky, 0, 0), T.alpha(xg, gFar, 0, 0), T.alpha(xg, gBird, 0, 0)]);
  }
  { // the desert channel
    const t0 = o.channel + 0.1, t1 = o.off + 0.1, d = t1 - t0, xs = xOfT(t0);
    const gSky = ctx.hideAtStart(ctx.group()), gRange = ctx.hideAtStart(ctx.group()), gMesa = ctx.hideAtStart(ctx.group()), gTiny = ctx.hideAtStart(ctx.group());
    backdrop(t0, t1, o.duskTop || [86, 128, 196], o.duskLow || [252, 206, 146], gSky);
    halo(xs + ix1 - 110, iy1 - 90, [255, 230, 160], gSky); add([O(497, xs + ix1 - 110, iy1 - 90, { ch: C([255, 240, 196]), z: "B3", zo: 2, s: 1.7, groups: [gSky] })]);
    const W = ix1 - ix0 + 0.15 * (xOfT(t1) - xs) + 300;
    for (let k = 0, x = xs + ix0 - 60; x < xs + ix0 + W; k++) { const w = 120 + (k * 53) % 90, h = 70 + (k * 37) % 50;     // far ranges, hazy
      add(D3.poly([[x, 10], [x + w, 10], [x + w * 0.55, 10 + h], [x + w * 0.4, 10 + h * 0.9]], C([196, 150, 150]), "B3", 5, [gRange]));
      add(D3.poly([[x + w * 0.4, 10 + h * 0.9], [x + w * 0.55, 10 + h], [x + w * 0.62, 10 + h * 0.6], [x + w * 0.48, 10 + h * 0.62]], C([226, 184, 170]), "B3", 6, [gRange])); x += w * 0.8; }
    const mF = C([206, 120, 78]), mS = C([156, 84, 58]), mT = C([236, 156, 98]);                                           // mid mesas: lit left, shaded right, a lit cap
    for (let k = 0, x = xs + ix0 - 20; x < xs + ix0 + W + 200; k++) { const w = 60 + (k * 41) % 60, h = 36 + (k * 29) % 40;
      add(D3.poly([[x, 0], [x + w, 0], [x + w - 10, h], [x + 10, h]], mF, "B3", 8, [gMesa]));
      add(D3.poly([[x + w * 0.7, 0], [x + w, 0], [x + w - 10, h], [x + w * 0.7 - 6, h]], mS, "B3", 9, [gMesa]));
      add(D3.poly([[x + 8, h - 4], [x + w - 8, h - 4], [x + w - 10, h], [x + 10, h]], mT, "B3", 10, [gMesa]));
      x += w + 50 + (k * 67) % 120; }
    { const px = xs + ix1 + 40, py = iy1 - 50, pc = C([120, 120, 140], 0.7);                                                // a tiny far plane, its contrail
      add(D3.poly([[px - 9, py], [px + 9, py], [px + 9, py + 2.5], [px - 9, py + 2.5]], pc, "B3", 7, [gTiny]));
      add(D3.poly([[px + 6, py + 2], [px + 9, py + 7], [px + 10, py + 2]], pc, "B3", 7, [gTiny]));
      add(D3.poly([[px + 9, py + 0.6], [px + 260, py + 0.6], [px + 260, py + 2], [px + 9, py + 2]], C([255, 255, 255], 0.35), "B3", 6, [gTiny])); }
    add([T.lockCamera(xs, gRange, d + 0.4, { y: false, modX: 0.85 }), T.lockCamera(xs, gMesa, d + 0.4, { y: false, modX: 0.92 }), T.lockCamera(xs, gTiny, d + 0.4, { y: false })]);
    add([T.move(xs, gTiny, -(ix1 - ix0) - 400, 6, d, 0)]);
    const xg = xOfT(o.channel + 0.15); for (const g of [gSky, gRange, gMesa, gTiny]) add([T.alpha(xg, g, 1, 0), T.alpha(xOfT(o.off), g, 0, 0)]);
  }
  // 4  the clouds: the real blocks there hidden, each drawn as a cloud puff over its square (never past it into the open
  //    corridor by more than a few units: the cloud IS the block), the floor and the roof of the band a cloud bank
  const white = C([250, 252, 255]), shade = C([214, 226, 244]), litTop = C([255, 255, 255]), gHide = ctx.hideAtStart(ctx.group());
  // soft motion on the clouds (Evgeni on a27e27f9: "some soft animations on the clouds"): the lit puffs on top of each cloud
  // column breathe up and down 3 units, every other column the other way, the banks and the far clouds drift; the cloud body
  // over the hitbox never moves (the cloud IS the block)
  const gPuff = [ctx.group(), ctx.group()];
  for (let t = onBeat(o.on), k = 0; t < o.clouds[1]; t += 5 * BP, k++) for (let i = 0; i < 2; i++) add([T.move(xOfT(t), gPuff[i], 0, (k + i) % 2 ? 3 : -3, 5 * BP, 13)]);
  const inT = (q, a, b) => q.x >= xOfT(a) && q.x <= xOfT(b);
  const isMach = q => [12, 13, 47, 111, 660, 745, 1331, 1933, 10, 11, 200, 201, 202, 203, 1334, 2902, 2064].includes(q.id);
  for (const q of o.objects) if (inT(q, o.flash - 0.3, o.off + 0.5) && (q.id === 1 || isMach(q) || (q.id === 98 && q.props && q.props[57]))) {
    q.props = q.props || {}; q.props[57] = [q.props[57], gHide].filter(Boolean).join(".");
    if (q.id === 1 && inT(q, o.clouds[0], o.clouds[1])) {
      add([O(497, q.x, q.y, { ch: white, z: "T1", zo: 5, s: 1.05 }), O(497, q.x - 6, q.y - 5, { ch: shade, z: "T1", zo: 4, s: 0.95 }), O(497, q.x + 5, q.y + 6, { ch: litTop, z: "T1", zo: 6, s: 0.55, groups: [gPuff[(q.x / 30 | 0) % 2]] })]);
    }
  }
  // the cloud banks under and over the band (world-placed: they scroll), and a few far clouds
  // (their own group, gone as the channel switches: the desert never shows a leftover cloud)
  const gBank = ctx.group();
  for (let x = xOfT(o.on) - 300; x < xOfT(o.channel) + 600; x += 22) {
    const k = Math.sin(x * 0.07) * 6;
    add([O(497, x, -28 + k, { ch: white, z: "B1", zo: 2, s: 1.3, groups: [gBank] }), O(497, x + 11, 330 - k, { ch: white, z: "B1", zo: 2, s: 1.3, groups: [gBank] })]);
  }
  add([T.alpha(xOfT(o.channel + 0.15), gBank, 0, 0)]);
  for (let t = onBeat(o.on), k = 0; t < o.clouds[1]; t += 6 * BP, k++) add([T.move(xOfT(t), gBank, k % 2 ? 10 : -10, k % 2 ? 4 : -4, 6 * BP, 13)]);
  // 4b the cat outside the TV (Evgeni: "maybe the cat trying to hit us from outside the screen for few seconds"; round 5: "the
  //    cat on the tv is not that visible. i actually want some kind of cat obscure some of its gameplay with its paw ( not
  //    instant movements )"): the same grey cat as on the tables -- its head peeks over the TV's top edge, ears up, and its big
  //    paw comes slowly down INTO the screen ahead of the ship, pats there, covering what comes for a while, and slowly lifts.
  //    It covers only the stretch ahead of the ship (things pass out from under it with o.pawLead s or more to go), never the
  //    ship itself; every move eases over 0.6 s or more (no snaps)
  if (o.catPaw) { const [pa, pb] = o.catPaw, gP = ctx.group(), gHd = ctx.hideAtStart(ctx.group());
    // round 6 (Evgeni: "the cat is ugly in th second, can we reuse the exact same one as in the first table? ... its all the
    // same cat"; "the motions around have to be slower"): THE table cat (tools/depthprops.js drawCat), k times its size, walks
    // onto the TV's top, and its arm -- a box in the cat's own fur, hidden behind its body and the top bezel -- reaches down
    // into the screen. Every move 1.2 s+.
    // round 6b: the TV's top is at the view's edge in GD (and the video), so the cat sits on the sideboard right of the TV and
    // reaches up-left into the screen (its arm along the tables' -V, the way the cat reaches on the table); the arm fades in as
    // it reaches and out as it pulls back
    // round 7 (Evgeni: "his arm extends too bad without his body moving. lets make him jump on the top of the tv ... when his
    // arm moves down, the body moves a bit too. and then he jumps after a bit of time"): the cat walks in on the sideboard,
    // jumps onto the TV's top (an arc: x even, y up eased out then down eased in), leans down as its near front leg reaches
    // straight down over the screen (the body dips and shifts toward the paw with it, and bobs with each pat), pulls back,
    // sits a while, and jumps back down and walks off. One arm: a box in its fur from the shoulder down, a dark paw.
    const DP = require("./depthprops.js"), k = o.catK || 4.5, px = o.catPawX != null ? o.catPawX : ix1 - 95;
    const ax = k * (-11 * D3.U[0] + 2.5 * D3.V[0]), ay = k * (-11 * D3.U[1] + 2.5 * D3.V[1]);       // the arm's foot vs the cat's origin
    const tx = px - ax + D[0] * 0.2, ty = fy1 - (o.catSink != null ? o.catSink : 22), sx = fx1 + 70, sy = fy0;                     // on the TV's top; on the sideboard
    const cat = DP.drawCat({ x: X0 + tx, y: ty, k, cu: 0, cv: 0, d: [-1, 0], C, z: "T3", zo: 50, groups: [gB, gHd], face: o.catFace !== false }); add(cat.objects);
    const tipY = o.pawTipY != null ? o.pawTipY : iy1 - (o.pawDrop || 95), L = Math.max(8, (ty + ay - tipY) / k), sh = 14;
    // the arm telescopes into the body (Evgeni round 7: "when the cat rises the leg it kinda just dissapears"): segments of at
    // most 8 (cat units) behind the body (zo under the body's), each slid up by its own distance into the body, the paw last,
    // so a raised leg folds into the fur instead of fading out
    const nS = Math.max(1, Math.ceil(L / 8)), sL = L / nS, segG = [], segUp = [];
    for (let i = 0; i < nS; i++) { const g = ctx.group(); segG.push(g); segUp.push(k * ((i + 1) * sL + 6));
      add(D3.prism({ S: cat.S }, [[-11, 1], [-8, 1], [-8, 4], [-11, 4]], (i ? sL + 1 : sL + 6), -(i + 1) * sL, cat.fur, "T3", 49, [gB, gHd, gP, g])); }
    const gPw = ctx.group(); segG.push(gPw); segUp.push(k * (L + 6));
    add(D3.prism({ S: cat.S }, [[-12, 0.5], [-7, 0.5], [-7, 4.5], [-12, 4.5]], 5, -L - 2, cat.dark, "T3", 46, [gB, gHd, gP, gPw]));
    // toes and claws under it (Evgeni 2026-11-30: "the cat paws on the tv have fingers and nails"), behind the body like the paw
    add(DP.catToes(D3, cat.S(-12, 4.5, -L - 2), cat.S(-7, 4.5, -L - 2), { C, z: "T3", zo: 46, k, groups: [gB, gHd, gP, gPw] }));
    const armAt = (x, sign, dur) => segG.map((g, i) => T.move(x, g, 0, sign * segUp[i], dur, 1)), armMove = (t, sign, dur) => armAt(xOfT(t), sign, dur);
    const walk = o.catWalk || 1.6, sit = o.catSit || 0.8, J = o.catJump || 0.95, rest = o.catRest || 1.4, dn = o.pawDown || 1.6, up = o.pawUp || 1.6;
    const hold = pb - pa - dn - up, lean = [-k * 1.4, -k * 2.2], hop = 45;
    const jdx = sx - tx, jdy = sy - ty;                                                              // top -> sideboard
    // hidden at start, parked on the sideboard right of view; the arm drawn up inside the body, see-through
    add([T.move(xOn - 5, gHd, jdx + 160, jdy, 0, 0), ...armAt(xOn - 5, 1, 0)]);
    const t0 = pa - J - sit - walk;
    add([T.alpha(xOfT(t0), gHd, 1, walk * 0.6), T.move(xOfT(t0), gHd, -160, 0, walk, 2)]);
    const tj = pa - J;                                                                               // the jump up
    add([T.move(xOfT(tj), gHd, -jdx, 0, J, 0), T.move(xOfT(tj), gHd, 0, -jdy + hop, J * 0.62, 3), T.move(xOfT(tj + J * 0.62), gHd, 0, -hop, J * 0.38, 2)]);
    // the reach: the arm down and visible, the body leans toward it
    add([...armMove(pa, -1, dn), T.move(xOfT(pa), gHd, lean[0], lean[1], dn, 1)]);
    for (let t = pa + dn, j = 0; t + 1.2 <= pa + dn + hold; t += 1.2, j++) add([T.move(xOfT(t), gP, 0, j % 2 ? 10 : -10, 1.2, 1), T.move(xOfT(t), gHd, 0, j % 2 ? 3 : -3, 1.2, 1)]);
    add([...armMove(pb - up, 1, up), T.move(xOfT(pb - up), gHd, -lean[0], -lean[1], up, 1)]);
    const td = pb + rest;                                                                            // the jump down, then off
    add([T.move(xOfT(td), gHd, jdx, 0, J, 0), T.move(xOfT(td), gHd, 0, hop, J * 0.38, 3), T.move(xOfT(td + J * 0.38), gHd, 0, jdy - hop, J * 0.62, 2),
      T.move(xOfT(td + J + 0.2), gHd, 160, 0, walk, 2), T.alpha(xOfT(td + J + 0.2 + walk * 0.4), gHd, 0, walk * 0.6)]);
    // the view lifts a little while the cat is up there (its body showed cut by the view's top), and settles back after
    if (o.catLift) { const lift = o.catLift, cd = (iy0 + iy1) / 2 - (o.camY != null ? o.camY : 305);
      add([T.camOffset(xOfT(tj - 1.0), 0, cd + lift, 1.2, 2), T.camOffset(xOfT(td + J + 0.3), 0, cd, 1.4, 2)]); }
    if (tipY < iy0 + 40) notes.push({ level: "WARN", what: `the cat's paw reaches y ${tipY.toFixed(0)}, near the screen's bottom` });
    if (td + J + 0.2 + walk > o.off) notes.push({ level: "WARN", what: `the cat is still walking off at the TV's end` });
    // the checks: the paw ahead of the ship (the ship is drawn at ~x 0 of the view), things pass out from under it in time
    // round 9 (Evgeni 2026-11-30, a GD screenshot with the spot circled: the cat "above the player a bit", "like a real cat to
    // touch the player"): o.pawOver = the paw over the ship itself, its tip coming down to just above the ship's highest point
    // in the reach (o.shipTop: the route's top of the ship's hitbox there, measured) -- close, never on it; else the paw covers
    // the stretch ahead and things must pass out from under it in time
    if (o.pawOver) { let top = o.shipTop;   // from the saved route when there is one (o.yAt), else the spec's measured number
      if (o.yAt) { let m = -1e9; for (let t = pa; t <= pb; t += 1 / 60) m = Math.max(m, o.yAt(t)); if (m > -1e9) top = Math.round(m + 15); }
      if (Math.abs(px) > 90) notes.push({ level: "FAIL", what: `the cat's paw is ${px.toFixed(0)} units from the ship: not over it (pawOver)` });
      if (top == null) notes.push({ level: "WARN", what: "pawOver without shipTop: the paw's room over the ship is unchecked" });
      else if (tipY - 10 < top + 8) notes.push({ level: "FAIL", what: `the cat's paw comes down to y ${(tipY - 10).toFixed(0)}, on the ship (its top ${top})` });
      else if (tipY - 10 - top > 80) notes.push({ level: "WARN", what: `the cat's paw stops ${(tipY - 10 - top).toFixed(0)} units over the ship: it does not read as reaching for it` }); }
    else { const lead = (px - 40) / 311.58, minLead = o.pawLead != null ? o.pawLead : 0.6;
    if (lead < minLead) notes.push({ level: "FAIL", what: `the cat's paw covers the stretch only ${lead.toFixed(2)} s ahead of the ship (< ${minLead})` }); }
    if (px + 40 > ix1 + 20) notes.push({ level: "WARN", what: "the cat's paw sits past the screen's right edge" }); }
  // 4d a framed picture on the wall by the TV (Evgeni 2026-11-30: "lets add more stuff behind the tv , some kind of picture, with
  //    the cat holding a cup -- its all the same cat"): THE cat (drawCat), small, sitting up with a mug in its paws, in a wooden
  //    frame with a cream mat, hung left of the TV (o.picture = {x, y, w, h} in screen units, relative to the hole's corner)
  { const pc = o.picture || {}, w = pc.w || 170, h = pc.h || 130, cx = pc.x != null ? pc.x : fx0 - 40 - w / 2, cy = pc.y != null ? pc.y : (fy0 + fy1) / 2 + 70;
    const wood = C([118, 76, 42]), woodL = C([150, 102, 60]), mat = C([236, 226, 204]), bgP = C([168, 196, 214]), nail = C([60, 60, 66]);
    add(R(cx - w / 2 - 10, cx + w / 2 + 10, cy - h / 2 - 10, cy + h / 2 + 10, wood, 41)); add(R(cx - w / 2 - 10, cx + w / 2 + 10, cy + h / 2 + 4, cy + h / 2 + 10, woodL, 42));
    add(R(cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, mat, 42)); add(R(cx - w / 2 + 12, cx + w / 2 - 12, cy - h / 2 + 12, cy + h / 2 - 12, bgP, 42));
    P([[cx - 2, cy + h / 2 + 10], [cx, cy + h / 2 + 30], [cx + 2, cy + h / 2 + 10]], nail, 41);
    // round 21 (Evgeni 2026-12-04: "the picture of the cat above the tv is ugly"): a painted portrait instead of the boxy 3D cat
    // shrunk into the frame -- one flat face read at a glance: a round grey head with tabby stripes, ears with pink insides, a
    // white muzzle, big green eyes with slit pupils and a highlight, a pink nose, whiskers, a warm sky behind and a collar bell
    { const g = [gB], k = Math.min(w / 150, h / 110), D = (x, y, r, ch, zo, sx = 1, sy = 1) => add([O(497, X0 + x, y, { ch, z: "T3", zo, sx: r / 15 * sx, sy: r / 15 * sy, groups: g })]);
      const fur = C([150, 150, 162]), furD = C([104, 104, 118]), furL = C([196, 196, 206]), pink = C([240, 160, 170]), white = C([246, 244, 240]);
      const eyeG = C([120, 200, 90]), pupil = C([20, 26, 20]), shine = C([255, 255, 255]), nose = C([226, 110, 130]), wisk = C([250, 250, 250]);
      const sky1 = C([250, 206, 150]), sky2 = C([238, 168, 120]), collar = C([200, 50, 60]), bell = C([250, 210, 70]);
      const hx = cx, hy = cy - 4 * k, r = 30 * k;
      add(R(cx - w / 2 + 12, cx + w / 2 - 12, cy - 4 * k, cy + h / 2 - 12, sky1, 43)); add(R(cx - w / 2 + 12, cx + w / 2 - 12, cy - h / 2 + 12, cy - 4 * k, sky2, 43));
      // shoulders, then the ears behind the head
      P([[hx - r * 1.35, cy - h / 2 + 12], [hx + r * 1.35, cy - h / 2 + 12], [hx + r * 0.85, hy - r * 0.6], [hx - r * 0.85, hy - r * 0.6]], fur, 44, g);
      for (const sd of [-1, 1]) { P([[hx + sd * r * 0.95, hy + r * 0.25], [hx + sd * r * 0.25, hy + r * 0.9], [hx + sd * r * 0.85, hy + r * 1.45]], furD, 45, g);
        P([[hx + sd * r * 0.8, hy + r * 0.45], [hx + sd * r * 0.42, hy + r * 0.88], [hx + sd * r * 0.78, hy + r * 1.22]], pink, 46, g); }
      D(hx, hy, r, fur, 47, 1.12, 1);
      for (const dx of [-0.3, 0, 0.3]) P([[hx + dx * r - 2.2 * k, hy + r * 0.98], [hx + dx * r + 2.2 * k, hy + r * 0.98], [hx + dx * r * 0.6 + 1.2 * k, hy + r * 0.55], [hx + dx * r * 0.6 - 1.2 * k, hy + r * 0.55]], furD, 48, g, false);
      for (const sd of [-1, 1]) P([[hx + sd * r * 1.1, hy - r * 0.05], [hx + sd * r * 0.82, hy + r * 0.02], [hx + sd * r * 0.84, hy - r * 0.14]], furD, 48, g, false);
      D(hx - r * 0.24, hy - r * 0.45, r * 0.34, white, 48, 1.1, 0.85); D(hx + r * 0.24, hy - r * 0.45, r * 0.34, white, 48, 1.1, 0.85); D(hx, hy - r * 0.62, r * 0.26, white, 48, 1.1, 0.7);
      for (const sd of [-1, 1]) { const ex = hx + sd * r * 0.42, ey = hy + r * 0.12;
        D(ex, ey, r * 0.27, furL, 49, 1.15, 1); D(ex, ey, r * 0.22, eyeG, 50, 1.1, 1); D(ex, ey, r * 0.2, pupil, 51, 0.32, 1); D(ex - sd * 0.06 * r + 0.05 * r, ey + r * 0.09, r * 0.07, shine, 52);
        for (const [a, dy] of [[8, 0.02], [-6, -0.1]]) add([O(211, X0 + hx + sd * r * 0.62, hy - r * 0.38 + dy * r, { ch: wisk, z: "T3", zo: 53, sx: r * 0.9 / 30, sy: 0.04, rot: sd * a, groups: g })]); }
      P([[hx - r * 0.13, hy - r * 0.22], [hx + r * 0.13, hy - r * 0.22], [hx, hy - r * 0.37]], nose, 52, g, false);
      add([O(211, X0 + hx, hy - r * 0.5, { ch: furD, z: "T3", zo: 52, sx: 0.04, sy: r * 0.18 / 30, groups: g })]);
      add(R(cx - r * 0.75, cx + r * 0.75, hy - r * 1.04, hy - r * 0.9, collar, 49)); D(hx, hy - r * 1.07, r * 0.13, bell, 50); }
    pieces.push({ name: "the cat picture", x0: cx - w / 2 - 10, x1: cx + w / 2 + 10, y0: cy - h / 2 - 10, y1: cy + h / 2 + 30 }); }
  // 4c a hand with the remote (Evgeni: "when the channel switches the tv, lets add some hand clicking that button in the 3d"):
  //    from the bottom right of the room, below the TV (never over the screen), it comes up holding a remote at the TV, the
  //    thumb presses as the channel switches, and it goes again
  // round 9 (Evgeni 2026-11-30: "an arm comes out of nowhere and its not connected to a body and hits nowhere"): off unless
  // o.remote -- a body part needs its body in view (knowledge/checklist.md)
  // round 16 (Evgeni 2026-12-02: "the hand clicking the channel i think is also gone" -- it was switched off in round 9 for
  // having no body): o.remote again, now with its body -- a person sitting in front of the TV at the bottom right, seen from
  // behind (head and shoulders, dark), watching. The arm rests low beside the head, rises with the remote toward the TV's right
  // edge (never over the screen), the thumb presses as the channel switches, and it goes down again. Everything locked with
  // the TV (gB), so it rides the zoom with it.
  // round 21 (Evgeni 2026-12-04: "that hand is wierd it stays there forever, it should just come and click on that red button 1
  // second before the cloud section ends"): the whole person is a group of its own (gP) that waits below the view, rises into
  // it 1.4 s before the switch, the arm lifts the remote, the thumb presses the red button as the clouds end (the switch), and
  // the person sinks out of the view again 0.6 s later. A body part only on screen while it does something (checklist).
  if (o.remote) { const tc = o.channel, gH = ctx.group(), gT2 = ctx.group(), gP = ctx.group(), skin = C([236, 190, 150]), skinD = C([196, 146, 110]), rem = C([34, 34, 40]), remT = C([60, 60, 70]), btn = C([230, 60, 50]), cuff = C([60, 90, 150]);
    const R0 = typeof o.remote === "object" ? o.remote : {}, hx = R0.x != null ? R0.x : ix1 + 60, hy = R0.y != null ? R0.y : (iy0 + iy1) / 2 + 20, lift = R0.lift || 150;
    const bx = R0.headX != null ? R0.headX : hx + 85, by = R0.headY != null ? R0.headY : hy - 135, hair = C([34, 26, 30]), shirt = C([46, 62, 104]), shirtD = C([34, 46, 80]);
    // the person: shoulders (a wide rounded slab running out of the view's bottom), the neck, the head with its hair from behind
    // round 23 (Evgeni 2026-12-04: "the body is hanging of the ground"): the back runs 300 further down, past the view's bottom
    P([[bx - 100, by - 460], [bx + 125, by - 460], [bx + 110, by - 30], [bx + 70, by - 4], [bx - 60, by - 4], [bx - 88, by - 34]], shirt, 64, [gB, gP]);
    P([[bx - 60, by - 4], [bx + 70, by - 4], [bx + 50, by + 6], [bx - 40, by + 6]], shirtD, 64, [gB, gP]);
    add(R(bx - 13, bx + 13, by - 8, by + 18, skinD, 64));
    add([O(497, X0 + bx, by + 52, { ch: hair, z: "T3", zo: 65, sx: 2.5, sy: 2.85, groups: [gB, gP] }), O(497, X0 + bx - 33, by + 44, { ch: skin, z: "T3", zo: 64, sx: 0.45, sy: 0.7, groups: [gB, gP] }),
      O(497, X0 + bx + 4, by + 76, { ch: C([58, 44, 46]), z: "T3", zo: 66, sx: 1.4, sy: 0.9, groups: [gB, gP] })]);
    // the arm (sleeve from behind the shoulder up to the hand), the hand (back of the hand toward us, fingers round the remote),
    // the remote pointing up-left at the TV; drawn under the head and shoulders so the lowered arm hides behind them
    P([[bx - 30, hy - 150 - lift * 0.2], [bx + 30, hy - 150 - lift * 0.2], [hx + 66, hy - 20], [hx + 18, hy - 30]], cuff, 57, [gB, gP, gH]);
    P([[hx - 20, hy - 34], [hx + 72, hy - 24], [hx + 60, hy + 30], [hx - 26, hy + 20]], skin, 58, [gB, gP, gH]);
    P([[hx - 44, hy + 6], [hx + 30, hy + 40], [hx + 24, hy + 56], [hx - 50, hy + 22]], rem, 59, [gB, gP, gH]);
    P([[hx - 40, hy + 12], [hx + 24, hy + 42], [hx + 22, hy + 47], [hx - 42, hy + 17]], remT, 60, [gB, gP, gH]);
    add([O(497, X0 + hx - 28, hy + 22, { ch: btn, z: "T3", zo: 61, s: 0.16, groups: [gB, gP, gH] })]);
    for (let k = 0; k < 3; k++) P([[hx - 14 + k * 20, hy + 14], [hx + 4 + k * 20, hy + 22], [hx - 2 + k * 20, hy + 40], [hx - 20 + k * 20, hy + 30]], skinD, 62, [gB, gP, gH]);
    // the thumb, its own group: it dips onto the button
    P([[hx - 30, hy + 30], [hx - 4, hy + 18], [hx + 2, hy + 30], [hx - 22, hy + 42]], skin, 63, [gB, gP, gH, gT2]);
    const sink = R0.sink || 420;                                       // well under the view's bottom at the TV's zoom
    add([T.move(xOn - 5, gP, 0, -sink, 0, 0), T.move(xOn - 5, gH, 0, -lift, 0, 0),
      T.move(xOfT(tc - 1.4), gP, 0, sink, 0.8, 2), T.move(xOfT(tc - 0.95), gH, 0, lift, 0.7, 2),
      T.move(xOfT(tc - 0.12), gT2, -6, -6, 0.1, 3), T.move(xOfT(tc + 0.1), gT2, 6, 6, 0.12, 2),
      T.move(xOfT(tc + 0.35), gH, 0, -lift, 0.6, 1), T.move(xOfT(tc + 0.6), gP, 0, -sink, 0.9, 1)]);
    if (hx - 52 < ix1) notes.push({ level: "FAIL", what: "the remote hand reaches over the screen" });
    pieces.push({ name: "the remote hand", x0: hx - 50, x1: hx + 72, y0: hy - 34, y1: hy + 56 }, { name: "the person's head", x0: bx - 42, x1: bx + 42, y0: by + 6, y1: by + 100 }); }
  // 5  the channel switch: static bars flicker over the screen, the sky turns to the desert's
  { const xc = xOfT(o.channel), gS = ctx.hideAtStart(ctx.group()), grey = C([170, 170, 176]), lite = C([236, 236, 240]);
    for (let y = iy0, k = 0; y < iy1; y += 14, k++) add([O(211, xc + (ix0 + ix1) / 2 - 15, y + 7, { ch: k % 3 ? grey : lite, z: "T3", zo: 40, sx: (ix1 - ix0) / 30, sy: 0.4, groups: [gS] })]);
    add([T.lockCamera(xc - 30, gS, 0.8, { y: false })]);
    for (let k = 0; k < 4; k++) add([T.alpha(xOfT(o.channel + k * 0.09), gS, 1, 0), T.alpha(xOfT(o.channel + k * 0.09 + 0.05), gS, 0.25, 0)]);
    add([T.alpha(xOfT(o.channel + 0.38), gS, 0, 0.1), T.colour(xOfT(o.channel + 0.15), 1000, o.desertSky || [244, 186, 110], 0)]); }
  // 6  the desert: dunes along the floor, a low sun and far mesas locked to the camera, cacti on the real floor spikes
  const sand = C([226, 170, 96]), sand2 = C([200, 140, 74]), sun = C([255, 238, 170]), mesa = C([196, 118, 80]);
  const gDune = ctx.group();
  for (let x = xOfT(o.desert[0]) - 400; x < xOfT(o.desert[1]) + 600; x += 26) { const k = Math.sin(x * 0.03) * 8;
    add([O(497, x, -34 + k, { ch: (x / 26 | 0) % 2 ? sand : sand2, z: "B1", zo: 2, sx: 2.2, sy: 1.1, groups: [gDune] })]); }
  const gD = ctx.group();
  // 7  the planes: each a group of hidden saws (the hitbox, along the fuselage) and a drawn plane flying left at its speed
  const hull = C([244, 244, 250]), red = C([226, 60, 60]), win = C([60, 120, 190]), wing = C([196, 200, 214]);
  for (const p of o.planes || []) {
    const saws = o.objects.filter(q => q.id === 98 && String(q.props[57] || "").split(".").includes(String(p.group)));
    if (!saws.length) { notes.push({ level: "FAIL", what: `plane group ${p.group}: no saws` }); continue; }
    const cx = saws.reduce((s, q) => s + q.x, 0) / saws.length, cy = saws[0].y, g = p.group, L = 50;
    add(D3.poly([[cx - L, cy], [cx - L + 12, cy + 11], [cx + L - 8, cy + 11], [cx + L, cy + 4], [cx + L, cy - 8], [cx - L + 12, cy - 11]], hull, "T2", 20, [g]));
    add(D3.poly([[cx + L - 16, cy + 6], [cx + L - 2, cy + 30], [cx + L + 4, cy + 30], [cx + L, cy + 4]], red, "T2", 21, [g]));   // the tail fin
    add(D3.poly([[cx - 8, cy - 2], [cx + 22, cy - 2], [cx + 34, cy - 16], [cx + 24, cy - 16]], wing, "T2", 22, [g]));         // the near wing
    add(D3.poly([[cx - L + 8, cy - 2], [cx + L - 6, cy - 2], [cx + L - 6, cy + 1], [cx - L + 8, cy + 1]], red, "T2", 23, [g])); // a stripe
    add(D3.poly([[cx + L, cy - 2], [cx + L + 160, cy - 1], [cx + L + 160, cy + 2], [cx + L, cy + 3]], C([255, 255, 255], 0.4), "T2", 19, [g]));   // its contrail
    for (let k = 0; k < 5; k++) add([O(211, cx - 24 + k * 11, cy + 5, { ch: win, z: "T2", zo: 24, s: 0.13, groups: [g] })]);
    const xs = xOfT(p.start), secs = p.secs || 4;
    add([T.move(xs, g, -(p.speed || 120) * secs, 0, secs, 0)]);
    // seen in time: when it starts, its nose is at most the screen's right edge away from the player... (check)
    const tReach = tMeet(o.xOfT, xs, cx - L, p.speed || 120, p.start);
    const seenAt = tSeen(o.xOfT, cx - L, p.speed || 120, p.start, ix1);
    if (tReach - seenAt < PLANE_LEAD) notes.push({ level: "FAIL", what: `plane ${g}: seen only ${(tReach - seenAt).toFixed(2)} s before it reaches the player (< ${PLANE_LEAD})` });
  }
  // 8  the hit: the last plane flies in on the player in the tunnel (no control there), a burst, static, the screen goes
  // the plane homes on the player: drawn at the player's height on the saved route (o.yAt: level s -> y; band centre with no
  // route yet) and locked to the player's y from 0.9 s before -- there is no getting away, as the story says
  // round 12 (Evgeni 2026-11-30: "the plan crash sometimes doesnt hit us, and its a bit too fast. can it just slowly fly towards
  // us and we cant avoid it"): it shows o.hit.approach s before (2.4), at the view's right edge, and drifts in slowly; it
  // glides to the PLAYER's height (a move to target, the player's y, as tools/followportal.js does) and then rides it (lock to
  // player y), so it meets the ship whatever height the ship is at -- the drawing no longer follows the saved route's height
  if (o.hit) { const AP = o.hit.approach || 0.9, xh = xOfT(o.hit.t), yA = o.yAt ? o.yAt(o.hit.t - AP) : 150, yh = o.yAt ? o.yAt(o.hit.t) : 150, g = ctx.hideAtStart(ctx.group()), L = 70, cx = xOfT(o.hit.t - AP) + (o.hit.ahead || 700), cy = yA;   // ahead of the player when it shows
    add(D3.poly([[cx - L, cy], [cx - L + 16, cy + 15], [cx + L - 10, cy + 15], [cx + L, cy + 6], [cx + L, cy - 10], [cx - L + 16, cy - 15]], hull, "T3", 30, [g]));
    add(D3.poly([[cx + L - 22, cy + 8], [cx + L - 2, cy + 40], [cx + L + 6, cy + 40], [cx + L, cy + 6]], red, "T3", 31, [g]));
    add(D3.poly([[cx - 10, cy - 3], [cx + 30, cy - 3], [cx + 46, cy - 22], [cx + 32, cy - 22]], wing, "T3", 32, [g]));
    // round 15 (Evgeni 2026-12-02: "add something to the plane we crash, its pure white now"): a livery -- a red cheat line and a
    // thin blue one under the windows, a row of windows, the cockpit glass at the nose, an engine under the wing, a stripe on the tail
    { const blueL = C([60, 110, 200]), glass = C([40, 64, 110]), eng = C([150, 156, 172]), engIn = C([60, 62, 74]);
      add(D3.poly([[cx - L + 10, cy - 6], [cx + L, cy - 6], [cx + L, cy - 2], [cx - L + 6, cy - 2]], red, "T3", 33, [g]));
      add(D3.poly([[cx - L + 12, cy - 9], [cx + L - 2, cy - 9], [cx + L - 2, cy - 7.5], [cx - L + 10, cy - 7.5]], blueL, "T3", 33, [g]));
      for (let wx = cx - L + 30; wx < cx + L - 24; wx += 9) add([K.obj(211, wx, cy + 3, { ch: win, z: "T3", zo: 34, sx: 0.15, sy: 0.17, groups: [g] })]);
      add(D3.poly([[cx - L + 3, cy + 2], [cx - L + 13, cy + 9], [cx - L + 20, cy + 9], [cx - L + 20, cy + 2]], glass, "T3", 34, [g]));
      add(D3.poly([[cx + 4, cy - 14], [cx + 30, cy - 14], [cx + 30, cy - 24], [cx + 4, cy - 24]], eng, "T3", 33, [g]));
      add(D3.poly([[cx + 3, cy - 15], [cx + 8, cy - 15], [cx + 8, cy - 23], [cx + 3, cy - 23]], engIn, "T3", 34, [g]));
      add(D3.poly([[cx + L - 14, cy + 18], [cx + L - 2, cy + 36], [cx + L + 2, cy + 36], [cx + L - 8, cy + 18]], C([255, 255, 255]), "T3", 32, [g])); }
    const tA = o.hit.t - AP, gN = ctx.group();
    add([K.obj(211, cx - L + 4, cy, { ch: hull, z: "T3", zo: 29, s: 0.1, groups: [g, gN] })]);   // the nose: the point the move to the player's y aims
    add([T.alpha(xOfT(tA), g, 1, 0.3), T.move(xOfT(tA), g, xh - (cx - L), 0, AP, 0), T.lockPlayer(xOfT(tA), g, AP + 0.05, { x: false, y: true })]);   // its nose meets the player at the hit (was 280 past it, 2026-11-30)
    if (o.hit.follow !== false) add([K.trig(901, xOfT(tA), { 51: String(g), 395: String(gN), 100: "1", 138: "1", 101: "2", 10: String(Math.min(0.8, AP / 2)), 30: "2", 85: "2" })]);
    // the burst: orange and white shards out from the player
    // round 14 (Evgeni 2026-11-30: "when the ship hits us ... the explosion seems to happen in the wrong place"): the shards
    // were drawn at the saved route's height while the plane rides the PLAYER's height, so the burst went off away from the
    // crash; now they all sit in one group that is moved to the player's y (move to target, as the plane's nose) right at the hit
    const fire = C([255, 150, 40]), gS = ctx.group(), gSN = ctx.hideAtStart(ctx.group());
    add([K.obj(211, xh, yh, { ch: hull, z: "T3", zo: 28, s: 0.05, groups: [gS, gSN] })]);
    add([K.trig(901, xOfT(o.hit.t - 0.03), { 51: String(gS), 395: String(gSN), 100: "1", 138: "1", 101: "2", 10: "0" })]);
    for (let k = 0; k < 10; k++) { const gk = ctx.hideAtStart(ctx.group()), a = k * 0.63, s = 6 + (k % 3) * 3;
      add(D3.poly([[xh, yh + s], [xh + s, yh - s * 0.6], [xh - s, yh - s * 0.6]], k % 2 ? fire : white, "T3", 33, [gk, gS]));
      add([T.alpha(xOfT(o.hit.t), gk, 1, 0), T.move(xOfT(o.hit.t), gk, Math.cos(a) * 70, Math.sin(a) * 70, 0.35, 3), T.alpha(xOfT(o.hit.t + 0.2), gk, 0, 0.2)]); }
    add([T.hidePlayer(xOfT(o.hit.t)), T.alpha(xOfT(o.hit.t + 0.05), g, 0, 0.1)]);
    // slow motion over the hit (Evgeni 2026-11-30: "when our ship gets hit, we can slow down to turn up the effect ... now it
    // flashes straight to the next section"): o.hit.slow = [from s, to s, scale]; no control there, so no gameplay is touched
    if (o.hit.slow) { const [a, b, sc] = o.hit.slow; add([T.timeWarp(xOfT(a), sc), T.timeWarp(xOfT(b), 1)]);
      if (a < o.hit.t - 1 || sc < 0.15) notes.push({ level: "WARN", what: `slow motion from ${a} s at ${sc}: it should only cover the hit` }); }
  }
  // 9  out of the TV (o.off): a white cut, the bezel, the desert and its dunes gone, the zoom back to 1 -- the room (part 3,
  //    tools/roomscene.js) is behind it
  //    round 6: o.dipOut = [in s, out s] -- a soft dip to the dark instead of the white cut; the room eases in out of it
  { const xo = xOfT(o.off), g = ctx.hideAtStart(ctx.group()), dI = o.dipOut ? o.dipOut[0] : 0.12, dO = o.dipOut ? o.dipOut[1] : 0.3;
    const whiteC = C(o.dipOut ? (o.dipRgb || [16, 12, 18]) : [255, 255, 255]), xF = xOfT(o.off - dI);
    add(D3.tiles(xF - 1400, xF + 1800, -900, 1200, whiteC, "T3", 60, [g]));
    add([T.lockCamera(xF, g, dI + dO + 0.6), T.alpha(xF, g, 1, o.dipOut ? dI : 0.08), T.alpha(xOfT(o.off + 0.05), g, 0, dO),
      T.alpha(xo, gB, 0, 0), T.alpha(xo, gD, 0, 0), T.alpha(xo, gDune, 0, 0), T.zoomE(xo, 1, 0)]); }
  add([T.showPlayer(xOn)]);
  // round 16 (Evgeni 2026-12-02, GD at 47%: "this is what is expected of the TV size? it was smaller before and the picture on
  // the left is not seen"): every set piece of the TV scene whole in GD's view at the TV's zoom. GD's model (DEPTH3D.md Round
  // 8.3, tools/camzoom.js): the view is 569 / z wide, its centre 0.14 * 569 / z right of the player, and a camera-locked piece
  // keeps its WORLD offset from that centre as set at the lock (the zoom at the lock: o.from.zoom with o.dip); the view's
  // height comes from o.camY (GD's camera centre in the ship at this zoom: its bottom never goes under the ground, -10).
  { const CZ = require("./camzoom.js"), z = o.zoom || 0.5, zl = o.dip && o.from ? o.from.zoom : z, m = o.frameMargin != null ? o.frameMargin : 20;
    const cxv = (CZ.HALF_W - CZ.CAM_LEFT) / zl, hw = CZ.HALF_W / z, cyv = o.camY != null ? o.camY : 305, hh = CZ.HALF_H / z;
    const vx0 = cxv - hw + m, vx1 = cxv + hw - m, vy0 = cyv - hh + m, vy1 = cyv + hh - m;
    pieces.push({ name: "the TV", x0: fx0, x1: fx1 + D[0], y0: null, y1: fy1 + D[1] });
    for (const q of pieces) { const cut = [];
      if (q.x0 < vx0) cut.push(`${(vx0 - q.x0).toFixed(0)} past the left`); if (q.x1 > vx1) cut.push(`${(q.x1 - vx1).toFixed(0)} past the right`);
      if (q.y0 != null && q.y0 < vy0) cut.push(`${(vy0 - q.y0).toFixed(0)} under the bottom`); if (q.y1 > vy1) cut.push(`${(q.y1 - vy1).toFixed(0)} over the top`);
      if (cut.length) notes.push({ level: "FAIL", what: `${q.name} is not whole in GD's view at zoom ${z} (${cut.join(", ")}, with a ${m}-unit margin)` }); }
    notes.push({ level: "INFO", what: `GD's view at the TV's zoom ${z}: x ${vx0 - m | 0}..${vx1 + m | 0}, y ${vy0 - m | 0}..${vy1 + m | 0} from the hole's corner; TV ${fx0}..${fx1 + D[0]}` }); }
  return { objects: out, notes };
}
// when a plane starting to move at x-trigger xs (player there at t0) meets the player: the player at xOfT(t), the nose at
// nose - speed (t - t0)
function tMeet(xOfT, xs, nose, speed, t0) { for (let t = t0; t < t0 + 20; t += 0.01) if (xOfT(t) >= nose - speed * (t - t0)) return t; return t0 + 20; }
// when its nose first comes inside the screen's right edge (player + ix1)
function tSeen(xOfT, nose, speed, t0, ix1) { for (let t = t0 - 10; t < t0 + 20; t += 0.01) { const n = t < t0 ? nose : nose - speed * (t - t0); if (n <= xOfT(t) + ix1) return t; } return t0; }

module.exports = { build, PLANE_LEAD };
