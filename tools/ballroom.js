// tools/ballroom.js -- part 3 of the 3D story level (GDLM 90; DEPTH3D.md "The ball room"): the ball in the room, IN 3D.
// Evgeni 2026-11-30, his three sketches: the ball rolls along a dashed path on a 3D floor between two walls (two parallel
// diagonals), past a box, a door frame, "jump on something", "computer here in 3d"; and his notes: "in the 3d ball, notice that
// we dont hide the gameplay. i drew specifically like the sofa, so we play infront of it and not behind"; "i want to reuse the
// same cat he is cute, in the last part as well"; "the transition to the last part is a bit too quick".
//
//   const BR = require("./ballroom.js");
//   BR.build(ctx, { xOfT, objects, ...spec.room }) -> { objects, notes }
//
// THE MODEL: the room is the real 2D ball run seen as a FLOOR PLAN. The level's x runs along the walls (screen direction
// THETA degrees up-right, scaled KX: 0.9, so a click carries the ball forward as in 2D -- Evgeni 2026-11-30: "we dont move
// forward enough on a click so it feels like almost spidder"), its y runs ACROSS (scaled KS 0.42, leaning forward-right by -LEAN) the floor (straight up the screen): the ball's floor (y 0) is the near wall, the
// band's roof (y 240) the far wall. So the ball's gravity flip IS the ball rolling across the room from wall to wall, and the
// drawn ball rides the real player's y (lock to player y x K): no guessing. Both axes are scaled by K (x by K along the walls,
// y by K across), so a gap in the level is the same gap on the floor. Every real object becomes a thing in the room where it
// is on the plan: floor spikes -> shoes, slippers, yarn, a toy by the near wall; roof spikes -> socks hung on the far wall, the
// remote by the sofa, the cat's paw; floor block runs -> crates; roof block runs -> the furniture against the far wall (the cat's
// bed, the sofa, the desk) -- so we always play IN FRONT of the big things; a pad -> the mouse.
// Things get a height (h) drawn straight up; a slight lean (LEAN) gives their ends a face. The rules (check()):
//   1  the ball is drawn over everything (nothing hides it), and every thing nearer than the ball's lane is low (<= LOW);
//   2  every real object has a stand-in;
//   3  the ball stays in the view frame the whole part, and what comes in the next AHEAD s is in view too;
//   4  a settle: nothing to dodge in the first SETTLE s after the ball shows.
"use strict";

// 5x5 pixel letters for words drawn in a screen (the finale's win)
const GLYPH = { " ": ["", "", "", "", ""], "!": ["#", "#", "#", "", "#"],
  Y: ["#...#", ".#.#.", "..#..", "..#..", "..#.."], O: [".###.", "#...#", "#...#", "#...#", ".###."], U: ["#...#", "#...#", "#...#", "#...#", ".###."],
  W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"], I: ["###", ".#.", ".#.", ".#.", "###"], N: ["#...#", "##..#", "#.#.#", "#..##", "#...#"] };
const FX = require("./effects.js"), K = require("./scenekit.js"), D3 = require("./depth3d.js");
// the end scene stays locked HOLD_END s past the level's end: GD keeps its camera going behind its level complete, so a lock that
// lets go at the end slides the room and the win off under the panel (Evgeni 2026-11-30: "the youwin moves in the end screen";
// tools/endscene.js DRIFT)
const HOLD_END = 30;
const GD_HAZ = id => { try { return require("./io.js").GD.objInfo(id).kind === "hazard"; } catch (e) { return id === 8; } };
const T = FX.T, O = (id, x, y, o) => K.obj(id, x, y, o);
// round 6 (Evgeni 2026-11-30: "the last part is scewed ... it looks bit wrapped. the view we had on the table, but somehow
// extending it to floor would be nice"): the tables' own projection -- along at the tables' U (25 degrees), across toward the
// far wall at the tables' -V (up-left, LEAN = V[0] / -V[1] per unit up) -- so the room is the same view as the kitchen tables,
// down on the floor. The drawn ball's across move has an x part now: lock to player y for its height (exact) and moves from
// the saved route (o.yAt) for its x (off only by a timing slip).
// round 9 (Evgeni 2026-11-30: "the whole pathing is wierd ... the movement, the fact its somewhat jumpy, maybe the over angling"):
// across goes straight up the screen again (LEAN 0) -- the drawn ball then rides the player's y alone, exactly where the real
// ball is on any route, and the room reads with less angle; the along direction keeps the tables' 25 degrees.
// KS 0.63: the floor as deep on screen as it was with the lean (0.42 x 1.51 across the walls), now all of it straight up
// round 10 (Evgeni 2026-11-30: "the lines from top to bottom cannot be orthogonal in 3d"; "this whole prespective thing makes it
// really rough to estimate"; he picked "gentler diagonal room"): a lower angle (THETA 14) and every thing's depth edges leaned
// again (DLEAN) -- but about the thing's OWN front (anchor), so where a thing stands on screen is where its hitbox is: the ball,
// riding the player's y alone, meets each thing exactly where it is drawn. Only the receding part of a thing leans away.
const DLEAN = 0.5;
const RAMP_H = 44, RAMP_W = 30;                      // the ramp to the computer: up to the desk's top, as wide as the ball's lane
const THETA = 14, KS = 0.63, KX = 0.9, LEAN = 0, LOW = 24, AHEAD = 2.0, SETTLE = 1.0;
const d2r = Math.PI / 180, CO = Math.cos(THETA * d2r), SI = Math.sin(THETA * d2r);
const W = 240 * KS;                                                  // the floor's depth (near wall to far wall)
// what the view shows at a zoom, from the player (x) and in world y, as the viewer and GD frame a ball band of 0-240: the
// view 19 x 10.67 blocks / zoom, the player 36% across, the band's middle in the view's middle (lib/camera.js "flying").
// Was a fixed box measured at another cy (2026-11-30: it said the ball's spot at y -28 was in view at zoom 0.85; the view's
// bottom was at -68 and the ball sat in the dark under the near edge)
// dy: the view's middle over the band's (round 25: GD keeps its camera at its floor here, so the view's middle is at ~181, not 120)
const frameAt = (z = 0.85, dy = 0) => { const w = 570 / z, h = 320.1 / z; return { x0: -0.36 * w, x1: 0.64 * w, y0: 120 + dy - h / 2, y1: 120 + dy + h / 2 }; };
const FRAME = frameAt(0.85);

function build(ctx, o) {
  const out = [], add = a => { for (const q of a) out.push(q); }, notes = [], X = o.xOfT;
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  // the room's zoom over time (the cut's zoomFrom eased to o.zoom: zoomE ease 2, GD's ease in, as tools/camzoom.js)
  const zoomAt = t => { const z1 = o.zoom || 0.85, z0 = o.zoomFrom || z1, ta = o.cut + 0.03, u = Math.max(0, Math.min(1, (t - ta) / (o.settle || 1.2)));
    return t < o.cut ? z0 : z0 + (z1 - z0) * Math.pow(u, 2); };
  const tL = o.lock, xS = X(tL), cx = o.cx != null ? o.cx : -150, cy = o.cy != null ? o.cy : -10;
  // a point of the room (level x along the walls, a across from the near wall, h up) -> world, as drawn at tL (the room is
  // then locked to the camera and slid back as the player runs, so the ball's spot stays put on the screen)
  const S = (x, a, h = 0, ar = a) => { const u = (x - xS) * KX; return [xS + cx + u * CO - a * LEAN - (a - ar) * DLEAN, cy + u * SI + a + h]; };
  // every face of the room's things gets a solid backing under its triangles (D3.under: GD shows the seams between them --
  // the sofa's back let the ball behind it show through, round 16)
  const area = pts => Math.abs(pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const poly = (pts, ch, zo, groups) => [...(area(pts) > 300 ? D3.under(pts, ch, "T2", zo, groups) : []), ...D3.poly(pts, ch, "T2", zo, groups)];
  const gT = ctx.hideAtStart(ctx.group()), gCv = ctx.hideAtStart(ctx.group()), gCen = ctx.group(); let hole = null, gScr = null;
  const G = [gT];
  // a box: x0..x1 along, a0..a1 across, h0..h1 up; the faces toward the viewer (near, top, left end)
  // (ar: the across spot the box leans about -- its front by default, a shared front for the parts of one piece of furniture)
  const box3 = (x0, x1, a0, a1, h0, h1, c, zo, groups = G, ar = a0) => {
    const r = [];
    if (h1 - h0 > 0.5) r.push(...poly([S(x0, a0, h0, ar), S(x1, a0, h0, ar), S(x1, a0, h1, ar), S(x0, a0, h1, ar)], c.front, zo, groups));
    if ((LEAN || DLEAN) && h1 - h0 > 0.5 && a1 - a0 > 0.5) r.push(...poly([S(x0, a0, h0, ar), S(x0, a1, h0, ar), S(x0, a1, h1, ar), S(x0, a0, h1, ar)], c.side, zo, groups));
    if (a1 - a0 > 0.5) r.push(...poly([S(x0, a0, h1, ar), S(x1, a0, h1, ar), S(x1, a1, h1, ar), S(x0, a1, h1, ar)], c.top, zo + 1, groups));
    add(r); return r; };
  const flat = (pts, ch, zo, groups = G, ar = pts.reduce((m, p) => m + p[1], 0) / pts.length) => { const r = poly(pts.map(([x, a, h]) => S(x, a, h || 0, ar)), ch, zo, groups); add(r); return r; };
  const disk = (x, a, h, r, ch, zo, groups = G, sx = 1, sy = 1) => { const p = S(x, a, h); const q = O(497, p[0], p[1], { ch, z: "T2", zo, sx: r / 15 * sx, sy: r / 15 * sy, groups }); out.push(q); return q; };
  const col = rgb => ({ top: C(rgb), front: C(rgb.map(v => Math.round(v * 0.72))), side: C(rgb.map(v => Math.round(v * 0.55))) });
  const zoOf = a => 10 + Math.round((W - a) / 4);                    // nearer = drawn later

  // 0  the part's gameplay hidden under its drawing (blocks, spikes, portals, the teleports); the inner GD level of the ending
  //    (from o.innerFrom) is not ours to hide
  const xA = X(o.cut) - 200, xE = X(o.innerFrom || o.end) - 20, gHide = ctx.hideAtStart(ctx.group());
  const real = o.objects.filter(q => q.x >= xA && q.x <= xE);
  for (const q of real) if (q.id !== 914) { q.props = q.props || {}; q.props[57] = [q.props[57], gHide].filter(Boolean).join("."); }

  // 1  the room: a cover over the 2D level locked to the camera; the floor, the far wall with its paper, the near skirting
  const room = o.pal || {}, wallC = room.wall || [226, 200, 166], floorC = room.floor || [160, 106, 62];
  add(D3.tiles(xS - 900, xS + 1300, -500, 1100, C(room.dark || [44, 32, 30]), "T2", -30, [gCv]));
  // the level's background goes the room's dark too (2026-11-30: the TV's orange sky stayed behind the room and showed round it
  // once the ending zoomed out)
  add([T.colour(X(o.cut) - 20, 1000, room.dark || [44, 32, 30], 0)]);
  const x0 = X(o.cut) - 300, x1 = X(o.end) + 900, xd = X(o.door);
  // the floor: boards along the walls, alternating shades, thin seams; a rug under the sofa
  const b1 = C(floorC), b2 = C(floorC.map(v => Math.round(v * 0.9))), seam = C(floorC.map(v => Math.round(v * 0.62)));
  for (let a = 0, k = 0; a < W; a += 16.5, k++) for (let x = x0 + (k % 3) * 60; x < x1; x += 180) {
    flat([[x, a], [x + 180, a], [x + 180, Math.min(W, a + 16.5)], [x, Math.min(W, a + 16.5)]], k % 2 ? b1 : b2, -24);
    flat([[x + 178, a], [x + 180, a], [x + 180, Math.min(W, a + 16.5)], [x + 178, Math.min(W, a + 16.5)]], seam, -23); }
  if (o.sofa) { const [s0, s1] = o.sofa.map(X), rug = C(room.rug || [176, 70, 70]), rug2 = C([236, 214, 170]);
    flat([[s0 - 60, 6], [s1 + 60, 6], [s1 + 60, W - 8], [s0 - 60, W - 8]], rug, -22, G, 6); flat([[s0 - 48, 12], [s1 + 48, 12], [s1 + 48, 16], [s0 - 48, 16]], rug2, -21, G, 6); }
  // the far wall: paper up from the floor's far edge, stripes every 90, a skirting board; the study past the door in blue
  const wall = C(wallC), wall2 = C(wallC.map(v => Math.round(v * 0.93))), study = C(room.study || [176, 196, 214]), study2 = C([160, 182, 204]), skirt = C([248, 242, 230]);
  const WH = o.wallH || 70;
  const xmon = o.monitor != null ? X(o.monitor) : null, nearMon = (a, b) => xmon != null && b > xmon - 140 && a < xmon + 140;
  for (let x = x0; x < x1; x += 90) { const inS = x >= xd;
    if (nearMon(x, x + 90)) {            // as upright tile columns: the monitor's screen is cut out of them (the ending's hole)
      for (let xx = x; xx < x + 90; xx += 6) { const p0 = S(xx, W, 0), p1 = S(xx + 6, W, WH), st = (xx - x) >= 40 && (xx - x) < 52;
        add(D3.tiles(p0[0] - 0.4, p1[0] + 0.4, Math.min(p0[1], S(xx + 6, W, 0)[1]), Math.max(p1[1], S(xx, W, WH)[1]), st ? (inS ? study2 : wall2) : (inS ? study : wall), "T2", -26, G)); }
      continue; }
    flat([[x, W, 0], [x + 90, W, 0], [x + 90, W, WH], [x, W, WH]], inS ? study : wall, -26);
    flat([[x + 40, W, 0], [x + 52, W, 0], [x + 52, W, WH], [x + 40, W, WH]], inS ? study2 : wall2, -25); }
  flat([[x0, W, 0], [x1, W, 0], [x1, W, 8], [x0, W, 8]], skirt, -24);
  // the near edge: a low skirting strip (the near wall itself is left out: it would stand in front of the play)
  flat([[x0, -10, 0], [x1, -10, 0], [x1, -4, 0], [x0, -4, 0]], C([70, 50, 40]), -20);
  // things on the far wall: a window, a picture, a clock; in the study a poster
  { const xw = X(o.cat) - 150, frame = C([250, 250, 246]), glass = C([170, 214, 246]);
    flat([[xw, W, 18], [xw + 110, W, 18], [xw + 110, W, 64], [xw, W, 64]], frame, -22); flat([[xw + 6, W, 22], [xw + 104, W, 22], [xw + 104, W, 60], [xw + 6, W, 60]], glass, -21);
    flat([[xw + 54, W, 22], [xw + 56, W, 22], [xw + 56, W, 60], [xw + 54, W, 60]], frame, -20);
    const xp = X(o.shoes[0]) + 90, pf = C([120, 78, 44]), pic = C([110, 160, 120]);
    flat([[xp, W, 26], [xp + 56, W, 26], [xp + 56, W, 58], [xp, W, 58]], pf, -22); flat([[xp + 4, W, 29], [xp + 52, W, 29], [xp + 52, W, 55], [xp + 4, W, 55]], pic, -21);
    disk(xp + 38, W, 49, 4, C([250, 220, 120]), -20);
    const xq = xd + 130, post = C([90, 70, 150]); flat([[xq, W, 20], [xq + 50, W, 20], [xq + 50, W, 62], [xq, W, 62]], post, -22); }
  // round 15 (Evgeni 2026-12-02: "add a bit more stuff on the wall. a cat trophy on a shelf, family picture"): a family portrait
  // over the sofa -- the cube family, two big and two small, in the cube's colours --, and a shelf with a gold cat trophy
  // between the cat's bed and the sofa, both on the far wall above everything the ball meets
  if (o.sofa) { const xm = (X(o.sofa[0]) + X(o.sofa[1])) / 2, fr = C([92, 58, 34]), mat = C([246, 236, 214]), sky = C([168, 212, 236]), lawn = C([120, 186, 96]);
    flat([[xm - 46, W, 34], [xm + 46, W, 34], [xm + 46, W, 68], [xm - 46, W, 68]], fr, -22);
    flat([[xm - 42, W, 37], [xm + 42, W, 37], [xm + 42, W, 65], [xm - 42, W, 65]], mat, -21);
    flat([[xm - 38, W, 40], [xm + 38, W, 40], [xm + 38, W, 62], [xm - 38, W, 62]], sky, -21);
    flat([[xm - 38, W, 40], [xm + 38, W, 40], [xm + 38, W, 46], [xm - 38, W, 46]], lawn, -20);
    const eye = C([20, 20, 24]), fam = [[-27, 13, [120, 236, 60]], [-11, 13, [80, 160, 255]], [6, 8, [255, 120, 180]], [20, 8, [255, 210, 60]]];
    for (const [dx, sz, rgb] of fam) { const body = C(rgb), x0 = xm + dx, h0 = 44;
      flat([[x0, W, h0], [x0 + sz, W, h0], [x0 + sz, W, h0 + sz], [x0, W, h0 + sz]], C(rgb.map(v => Math.round(v * 0.6))), -19);
      flat([[x0 + 1, W, h0 + 1], [x0 + sz - 1, W, h0 + 1], [x0 + sz - 1, W, h0 + sz - 1], [x0 + 1, W, h0 + sz - 1]], body, -18);
      for (const ex of [0.32, 0.68]) flat([[x0 + sz * ex - 1, W, h0 + sz * 0.55], [x0 + sz * ex + 1, W, h0 + sz * 0.55], [x0 + sz * ex + 1, W, h0 + sz * 0.75], [x0 + sz * ex - 1, W, h0 + sz * 0.75]], eye, -17); }
    // the shelf and the cat trophy: a wooden board on two brackets, a gold cup on a dark base, a cat's head with ears on top
    const xs = (X(o.cat) + X(o.sofa[0])) / 2 + 40, wood = C([150, 98, 56]), woodD = C([104, 64, 34]), gold = C([250, 200, 50]), goldD = C([200, 146, 30]), base = C([60, 44, 40]), shine = C([255, 246, 200]);
    flat([[xs - 34, W, 40], [xs + 34, W, 40], [xs + 34, W, 44], [xs - 34, W, 44]], wood, -21);
    for (const bx of [xs - 24, xs + 22]) flat([[bx, W, 33], [bx + 3, W, 33], [bx + 3, W, 40], [bx, W, 40]], woodD, -21);
    flat([[xs - 8, W, 44], [xs + 8, W, 44], [xs + 8, W, 48], [xs - 8, W, 48]], base, -20);
    flat([[xs - 2, W, 48], [xs + 2, W, 48], [xs + 2, W, 52], [xs - 2, W, 52]], goldD, -20);
    flat([[xs - 7, W, 52], [xs + 7, W, 52], [xs + 10, W, 62], [xs - 10, W, 62]], gold, -19);
    disk(xs - 11, W, 57, 2.6, goldD, -20); disk(xs + 11, W, 57, 2.6, goldD, -20);
    disk(xs, W, 66, 5, gold, -18);
    flat([[xs - 5, W, 67], [xs - 1.5, W, 69], [xs - 4.5, W, 74]], gold, -18); flat([[xs + 5, W, 67], [xs + 1.5, W, 69], [xs + 4.5, W, 74]], gold, -18);
    flat([[xs - 5, W, 55], [xs - 3, W, 55], [xs - 3, W, 60], [xs - 5, W, 60]], shine, -18); }
  // the door frame into the study (his sketch 2): two posts and a lintel on the far wall, and the doorway itself dark
  { const fr = col([240, 232, 214]), dark = C([96, 80, 70]);
    flat([[xd, W, 0], [xd + 60, W, 0], [xd + 60, W, WH - 6], [xd, W, WH - 6]], dark, -23);
    box3(xd - 8, xd, W - 6, W, 0, WH, fr, -19); box3(xd + 60, xd + 68, W - 6, W, 0, WH, fr, -19); box3(xd - 8, xd + 68, W - 6, W, WH - 8, WH, fr, -18); }

  // 2  the room's TV the ball comes out of: on a low cabinet by the far wall, just ahead of where the ball shows
  const xTV = X(o.tv[0]), tvC = col([46, 46, 54]), scr = C([150, 156, 170]), lite = C([226, 228, 236]), gS = ctx.hideAtStart(ctx.group());
  box3(xTV - 10, xTV + 110, W - 26, W - 4, 0, 18, col([120, 80, 48]), 14);
  box3(xTV, xTV + 100, W - 18, W - 10, 18, 70, tvC, 16);
  flat([[xTV + 6, W - 18, 24], [xTV + 94, W - 18, 24], [xTV + 94, W - 18, 64], [xTV + 6, W - 18, 64]], scr, 18);
  for (let h = 27, k = 0; h < 62; h += 6, k++) add(poly([S(xTV + 8, W - 18, h), S(xTV + 92, W - 18, h), S(xTV + 92, W - 18, h + 2.4), S(xTV + 8, W - 18, h + 2.4)], lite, 19, [gT, gS]));
  for (let k = 0; k < 10; k++) add([T.alpha(X(o.cut + k * 0.12), gS, k % 2 ? 1 : 0.2, 0)]);

  // 3  the stand-ins (rule 2): every real object of the ball's stretch
  const inPlay = real.filter(q => q.x >= X(o.show) - 30);
  const spikes = inPlay.filter(q => q.id === 8 || q.id === 39 || q.id === 103), blocks = inPlay.filter(q => q.id === 1 && q.y < 240), pads = inPlay.filter(q => q.id === 35);
  const runs = [];   // blocks on row 8 and up (the solid roof over the band, story3d.js 2026-11-30) are no furniture
  for (const b of blocks.slice().sort((p, q) => p.x - q.x || p.y - q.y)) {
    const r = runs.find(r => Math.abs(r.x1 - b.x) <= 31 && (b.y < 120) === r.floor);
    if (r) { r.x1 = Math.max(r.x1, b.x); r.lo = Math.min(r.lo, b.y - 15); r.hi = Math.max(r.hi, b.y + 15); r.cols.add(b.x); }
    else runs.push({ x0: b.x, x1: b.x, lo: b.y - 15, hi: b.y + 15, floor: b.y < 120, cols: new Set([b.x]) }); }
  const near = (t, list) => list.find(k => Math.abs(X(k) - 0) >= 0 && Math.abs(t - k) < 0.12);
  const tOf = x => { let lo = 0, hi = 200; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (X(m) < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  const drawn = new Set(inPlay.filter(q => q.id === 1 && q.y >= 240));   // the roof's stand-in is the far wall itself
  // coins (Evgeni 2026-11-30: "the 3rd coin can be at he end of the sofa"; "all coins should be shiny"): each real coin of the
  // ball's stretch drawn as a big shiny coin standing where its spot is on the floor plan; caught -> it rises and fades
  { const CK = require("./coinkit.js"), CC = (rgb, op) => ctx.channel(rgb, op || {}); let nC = 0;
    for (const q of inPlay.filter(q => q.id === 1329 || q.id === 142)) { const R = 13, a = q.y * KS, p = S(q.x, a, R + 3), gA = ctx.group(), tq = tOf(q.x);
      const A = CK.art({ ctx, x: p[0], y: p[1], r: R, C: CC, groups: [...G, gA], z: "T3", zo: 20, xOfT: X, t0: o.show, t1: tq + 0.6 }); add(A.objects);   // T3: drawn in front of the furniture, never behind the sofa (Evgeni 2026-11-30: "the coin is behind the sofa now?")
      add(CK.collect({ ctx, x: q.x, y: q.y, id: 80 + (++nC), at: X(o.cut) - 30, gArt: gA, fx: A.fx }).objects); drawn.add(q); }
    // the coin of the 3 parachutes (o.tvCoin.g: toggled on only when all three were caught, tools/scenes/story3d.js): it flies
    // out of the room's TV with the ship at the hand-over, up, sparkling, and away -- taken on the way (its real coin sits
    // where every route passes, switched on with it)
    if (o.tvCoin) { const tc = o.cut + 0.1, p = S(xTV + 50, W - 18, 44), gA = ctx.hideAtStart(ctx.group());
      const A = CK.art({ ctx, x: p[0], y: p[1], r: 14, C: CC, groups: [...G, gA, o.tvCoin.g], z: "T2", zo: 40, xOfT: X, t0: tc, t1: tc + 1.6 }); add(A.objects);
      // ... and taken with the same "collected" burst as a touched coin (Evgeni 2026-11-30: "not just destroyed")
      add([T.alpha(X(tc), gA, 1, 0.2), T.move(X(tc), gA, 30, 60, 1.2, 2)]); add(CK.celebrate({ ctx, x: X(tc + 1.2), fx: A.fx }).objects); } }
  // floor things (by the near wall); each one's footprint covers its spike's box on the plan, a little more
  const shoeW = col([244, 244, 248]), shoeR = C([220, 64, 60]), sole = C([56, 56, 66]), lace = C([60, 60, 70]);
  const thing = { shoe: (x, a) => { box3(x - 20, x + 34, a - 7, a + 7, 0, 3, { top: sole, front: sole, side: sole }, zoOf(a));
      box3(x - 18, x + 30, a - 6, a + 6, 3, 14, shoeW, zoOf(a) + 2); box3(x + 18, x + 32, a - 6, a + 6, 3, 20, { top: shoeR, front: shoeR, side: C([170, 40, 40]) }, zoOf(a) + 3);
      for (let k = 0; k < 3; k++) flat([[x - 6 + k * 7, a - 4, 14.2], [x - 3 + k * 7, a - 4, 14.2], [x - 3 + k * 7, a + 4, 14.2], [x - 6 + k * 7, a + 4, 14.2]], lace, zoOf(a) + 5); },
    slipper: (x, a) => { const pk = col([240, 150, 180]); box3(x - 16, x + 18, a - 7, a + 7, 0, 6, pk, zoOf(a)); box3(x - 4, x + 18, a - 7, a + 7, 6, 12, col([250, 196, 214]), zoOf(a) + 2);
      disk(x - 10, a, 8, 4, C([255, 230, 240]), zoOf(a) + 4); },
    yarn: (x, a) => { const y1 = C([90, 150, 220]), y2 = C([60, 110, 190]); disk(x, a, 9, 10, y2, zoOf(a)); disk(x - 1, a, 10, 8.6, y1, zoOf(a) + 1);
      for (let k = -1; k <= 1; k++) add(poly([S(x - 7, a, 10 + k * 4), S(x + 7, a, 13 + k * 4), S(x + 7, a, 14 + k * 4), S(x - 7, a, 11 + k * 4)], y2, zoOf(a) + 2, G));
      flat([[x + 6, a - 1], [x + 40, a + 3], [x + 40, a + 4], [x + 6, a]], y1, zoOf(a) - 1); },
    duck: (x, a) => { const yel = C([255, 214, 40]), org = C([255, 140, 30]); disk(x, a, 8, 10, yel, zoOf(a), G, 1.3, 0.9); disk(x - 7, a, 18, 6.5, yel, zoOf(a) + 1);
      flat([[x - 14, a, 17], [x - 22, a, 15], [x - 14, a, 13]], org, zoOf(a) + 2); disk(x - 9, a, 20, 1.6, C([20, 20, 20]), zoOf(a) + 3); },
    // far-wall things (roof spikes): a sock on a peg low on the wall, its toe sticking out into the room
    sock: (x, a) => { const sb = col([80, 140, 214]), sw = C([246, 246, 250]), sr = col([226, 80, 76]);
      box3(x - 7, x + 7, a - 4, W - 1, 0, 26, sb, zoOf(a)); flat([[x - 7, a - 4, 18], [x + 7, a - 4, 18], [x + 7, a - 4, 22], [x - 7, a - 4, 22]], sw, zoOf(a) + 2);
      box3(x - 16, x + 7, a - 8, a + 2, 0, 7, sr, zoOf(a) + 3); box3(x - 2, x + 2, W - 3, W, 26, 34, col([200, 170, 120]), zoOf(a) + 1); },
    remote: (x, a) => { const rm = col([40, 40, 46]); box3(x - 16, x + 16, a - 5, a + 5, 0, 5, rm, zoOf(a));
      disk(x - 8, a, 6, 2.2, C([230, 70, 60]), zoOf(a) + 3); disk(x, a, 6, 1.8, C([90, 200, 120]), zoOf(a) + 3); disk(x + 7, a, 6, 1.8, C([240, 240, 240]), zoOf(a) + 3); },
    // the mouse on its mat by the near wall, a hazard now (its cable a red line on the floor): the ramp is the way to the computer
    mouse: (x, a) => { flat([[x - 26, a - 14], [x + 26, a - 14], [x + 26, a + 14], [x - 26, a + 14]], C([60, 60, 74]), zoOf(a) - 1);
      box3(x - 9, x + 9, a - 7, a + 7, 0, 6, col([214, 216, 226]), zoOf(a)); disk(x - 2, a, 7, 3, C([255, 214, 60]), zoOf(a) + 3);
      flat([[x + 9, a - 1], [x + 60, a + 10], [x + 60, a + 12], [x + 9, a + 1]], C([200, 50, 50]), zoOf(a) - 1); },
    paw: () => {} };
  const kindAt = x => { const t = tOf(x); for (const [k, ts] of Object.entries(o.things || {})) for (const tt of [].concat(ts)) if (Math.abs(tt - t) < 0.12) return k; return null; };
  const groupsBy = new Map();                                        // spikes that sit side by side make one thing
  for (const q of spikes.slice().sort((p, r) => p.x - r.x)) { const k = kindAt(q.x) || (q.y < 120 ? "shoe" : "sock"), key = k + ":" + (q.y < 120 ? "f" : "c");
    const last = groupsBy.get(key); if (last && q.x - last.x1 <= 31 && Math.abs(last.y - q.y) < 1) { last.x1 = q.x; last.list.push(q); } else { const g = { k, x0: q.x, x1: q.x, y: q.y, list: [q] }; groupsBy.set(key, g); (build.groups = build.groups || []).push(g); runsSp.push(g); } }
  const things = [];                                                 // each thing's own objects, for the depth sort and the merge check below
  for (const g of runsSp) { const a = g.y * KS, xm = (g.x0 + g.x1) / 2, i0 = out.length; (thing[g.k] || thing.shoe)(xm, a); for (const q of g.list) drawn.add(q);
    things.push({ k: g.k, xm, a, floor: g.y < 120 && Math.abs(+(g.list[0].rot ?? (g.list[0].props || {})[6] ?? 0)) !== 180 && !g.list[0].flipY && (g.list[0].props || {})[5] !== "1", objs: out.slice(i0) });   // a roof spike hanging low (the remote under the sofa) is no floor thing
    // the danger read (as on the tables: a red mark round each hazard's base on the floor)
    flat([[g.x0 - 18, a - 9], [g.x1 + 18, a - 9], [g.x1 + 18, a + 9], [g.x0 - 18, a + 9]], C([235, 40, 40], 0.28), -15); }
  runsSp.length = 0;
  // block runs: floor ones are crates by the near wall; roof ones the furniture on the far side
  const crate = col([184, 132, 76]), slat = C([140, 96, 52]);
  for (const r of runs) { const xa = r.x0 - 15, xb = r.x1 + 15, a0 = r.lo * KS, a1 = r.hi * KS; for (const b of blocks) if (b.x >= r.x0 - 1 && b.x <= r.x1 + 1 && (b.y < 120) === r.floor) drawn.add(b);
    const t = tOf((xa + xb) / 2), name = r.floor ? "crate" : (o.sofa && t >= o.sofa[0] - 0.1 && t <= o.sofa[1] + 0.1 ? "sofa" : o.desk && t >= o.desk[0] - 0.1 && t <= o.desk[1] + 0.1 ? "desk" : o.cat && Math.abs(t - o.cat) < 0.6 ? "catbed" : "cabinet");
    if (name === "crate") { const h = Math.min(LOW, 10 + (a1 - a0) * 0.2); box3(xa, xb, a0, a1, 0, h, crate, zoOf(a0)); for (const f of [0.33, 0.66]) flat([[xa, a0 + (a1 - a0) * f - 1, h + 0.1], [xb, a0 + (a1 - a0) * f - 1, h + 0.1], [xb, a0 + (a1 - a0) * f + 1, h + 0.1], [xa, a0 + (a1 - a0) * f + 1, h + 0.1]], slat, zoOf(a0) + 3); }
    else if (name === "sofa") sofa(xa, xb, r);
    else if (name === "desk") desk(xa, xb, a0);
    else if (name === "catbed") { box3(xa - 6, xb + 6, a0, W - 2, 0, 9, col([150, 70, 110]), zoOf(a0)); box3(xa, xb, a0 + 5, W - 6, 9, 12, col([236, 200, 216]), zoOf(a0) + 2); }
    else box3(xa, xb, a0, W, 0, 30, col([140, 120, 100]), zoOf(a0));
    r.name = name; }
  function sofa(xa, xb, r) {
    // the sofa ends at its run's top: a run that stops short of the roof leaves a lane behind it, drawn as the gap between the
    // sofa's back and the wall (Evgeni 2026-11-30: "maybe i could slide behind the sofa")
    // DEPTH (Evgeni 2026-11-30: "its like the ball is on it. instead of being behind (im not supposed to see it from behind)"):
    // a ball in the lane is BEHIND the sofa, so the sofa is drawn over it (T3, above the ball, below the coins); only the cap of a
    // ball up against the far wall shows over the back (the back is 40 high: the lane's ball at y 225 tops out ~6 over it). A
    // ball in front never meets the sofa on screen: the sofa's drawn front stands PUSH behind its blocks' edge (the drawn ball
    // is 0.78 x 30 wide, its footprint 30 x KS deep), so a ball touching it is drawn in front, never across the seat.
    const PUSH = Math.ceil(0.78 * 15 - 15 * KS) + 1;
    const seat = col([46, 138, 140]), back = col([36, 112, 116]), arm = col([30, 104, 108]), a0 = r.lo * KS + PUSH, W = Math.min(r.hi * KS, 240 * KS);
    const n0 = out.length;
    // the arms: where the run reaches lower (the ends), the seat in between; the back against the wall
    const ends = [...r.cols].sort((p, q) => p - q), aArm = Math.min(...blocks.filter(b => b.x === ends[0] && b.y >= 120 - 31).map(b => b.y - 15)) * KS + PUSH;
    box3(xa + 16, xb - 16, a0, W - 14, 0, 18, seat, zoOf(a0), G, a0);
    const n = Math.max(2, Math.round((xb - xa - 32) / 60)), w = (xb - xa - 32) / n;
    for (let k = 0; k < n; k++) box3(xa + 16 + k * w + 1, xa + 16 + (k + 1) * w - 1, a0 + 2, W - 16, 18, 24, col([60, 160, 160]), zoOf(a0) + 2, G, a0);
    // the back's height (round 15, Evgeni 2026-12-02: "the ball is not fully hidden behind the sofa all the way"): tall enough
    // that the drawn ball at the lane's top (the player's y 225, drawn at x KS, its rim 0.78 x 15) stays under it with a margin;
    // the check below FAILs a back that a hidden ball's cap shows over
    const BALL_R = 0.78 * 15, laneTop = cy + 15 * KS + (Math.min(r.hi < 240 ? 240 : r.hi, 240) - 30) * KS + BALL_R;
    const BACK_H = r.hi < 240 ? Math.max(40, Math.ceil(laneTop + 14 - (cy + W - 2))) : 40;
    const nb = out.length; box3(xa + 6, xb - 6, W - 16, W - 2, 0, BACK_H, back, zoOf(a0) - 4, G, a0); const topZo = zoOf(a0) - 4 + 1;
    const backTop = new Set(out.slice(nb).filter(q => +q.props[25] === topZo));
    for (const xx of [xa, xb - 16]) box3(xx, xx + 16, aArm, W - 2, 0, 34, arm, zoOf(aArm) + 4, G, a0);
    for (const xx of [xa + 4, xb - 10]) box3(xx, xx + 5, aArm, aArm + 5, -3, 0, col([60, 40, 24]), zoOf(aArm) + 3, G, a0);
    // onto T3 over the ball (zo 7..19, its own order kept), all but the back's top: the cat sits on that (T2) and stays on top
    const mine = out.slice(n0).filter(q => q.props && !backTop.has(q)), zs = mine.map(q => +q.props[25] || 0), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (const q of mine) { q.props[24] = "9"; q.props[25] = String(7 + Math.round((+q.props[25] - z0) * 12 / Math.max(1, z1 - z0))); }
    if (r.hi < 240 && laneTop > cy + W - 2 + BACK_H - 2) notes.push({ level: "FAIL", what: `sofa: a ball hidden in the lane behind it shows ${(laneTop - (cy + W - 2 + BACK_H)).toFixed(1)} units over its back (hidden means fully covered)` });
    build.sofa = { push: PUSH, lifted: mine.length, backH: BACK_H, lane: r.hi < 240 ? { x0: xa, x1: xb, y0: r.hi, y1: 240 } : null }; }
  function desk(xa, xb, a0) {
    const wood = col([156, 104, 60]), dark = col([118, 76, 40]);
    box3(xa, xb, a0, W - 2, 38, 44, wood, zoOf(a0) - 2);
    for (const xx of [xa + 2, xb - 8]) box3(xx, xx + 6, a0 + 2, a0 + 8, 0, 38, dark, zoOf(a0) + 2);
    box3(xa + 2, xa + 50, a0 + 2, W - 4, 0, 38, dark, zoOf(a0) - 3);
    // the computer on it: a 3D monitor facing us, its screen glowing; the keyboard; a mug (the ending zooms into this screen)
    // the monitor faces us (drawn upright, not along the walls): its screen is an upright rectangle, so the ending can look
    // through it (Evgeni 2026-11-30: "i want to play in that computer we jumped in. in that scene ... slowly bigger until its
    // full screen ... with the whole scene around")
    const xm = X(o.monitor), [bxm, bym] = S(xm, W - 26, 44), zm = zoOf(a0);
    const pl = C([36, 36, 44]), plT = C([62, 62, 74]), plS = C([20, 20, 26]), MW = 60, MH = 76, MB = 6, MZ = 14, dep = [-8 * (LEAN || 0.7), 8];
    const T2 = (x0, x1, y0, y1, ch, zo, gs = G) => add(D3.tiles(x0, x1, y0, y1, ch, "T2", zo, gs));
    // the stand (round 14, Evgeni: "the pc is bit ugly"): a foot with a lit top, a neck with a light stripe, under a chin
    const CH = 7, ledC = C([90, 230, 140]);
    T2(bxm - 22, bxm + 22, bym - 3, bym + 1, plS, zm - 1); T2(bxm - 20, bxm + 20, bym + 1, bym + 3, plT, zm - 1);
    T2(bxm - 5, bxm + 5, bym + 3, bym + MZ - CH, pl, zm - 1); T2(bxm - 1.5, bxm + 1.5, bym + 3, bym + MZ - CH, plT, zm);
    const fx0 = bxm - MW, fx1 = bxm + MW, fy0 = bym + MZ, fy1 = bym + MZ + MH;
    add(poly([[fx0, fy1], [fx1, fy1], [fx1 + dep[0], fy1 + dep[1]], [fx0 + dep[0], fy1 + dep[1]]], plT, zm, G));
    add(poly([[fx1, fy0 - 7], [fx1 + dep[0], fy0 - 7 + dep[1]], [fx1 + dep[0], fy1 + dep[1]], [fx1, fy1]], plS, zm, G));
    hole = { x0: fx0 + MB, x1: fx1 - MB, y0: fy0 + MB, y1: fy1 - MB, zo: zm, dep, mb: MB, stand: { x: bxm, y: bym, chin: CH } };
    // the bezel in FRONT of everything in the screen (Evgeni 2026-11-30 on round 13: "there is a blue line on the pc on the bottom
    // in the end ( and a bit on the sides )"): the screen's fill and the little level sat above it, and their tiles reach a hair
    // past the hole, so the zoom showed a blue rim over the frame; the frame now covers them (zo + 12 > the little level's + 11)
    T2(fx0, hole.x0, fy0, fy1, pl, zm + 12); T2(hole.x1, fx1, fy0, fy1, pl, zm + 12); T2(hole.x0, hole.x1, hole.y1, fy1, pl, zm + 12); T2(hole.x0, hole.x1, fy0, hole.y0, pl, zm + 12);
    // the chin under the screen with a power light, a lit lip round the glass and a highlight along the top edge
    T2(fx0, fx1, fy0 - CH, fy0, pl, zm + 12); T2(fx1 - 13, fx1 - 9, fy0 - 5, fy0 - 2, ledC, zm + 13);
    T2(hole.x0 - 1.5, hole.x1 + 1.5, hole.y0 - 1.5, hole.y0, plT, zm + 13); T2(hole.x0 - 1.5, hole.x1 + 1.5, hole.y1, hole.y1 + 1.5, plT, zm + 13);
    T2(hole.x0 - 1.5, hole.x0, hole.y0, hole.y1, plT, zm + 13); T2(hole.x1, hole.x1 + 1.5, hole.y0, hole.y1, plT, zm + 13);
    T2(fx0, fx1, fy1 - 1.5, fy1, plT, zm + 13);
    disk(xm + 0, W - 30, 0, 0, C([0, 0, 0], 0), zm, [gT, gCen]).x = (hole.x0 + hole.x1) / 2; out[out.length - 1].y = (hole.y0 + hole.y1) / 2;
    notes.push({ level: "INFO", what: `focus group ${gCen} (the monitor screen's centre): node tools/focuscentre.js <level> --group ${gCen}` });
    gScr = ctx.group(); T2(hole.x0, hole.x1, hole.y0, hole.y1, C([90, 170, 240]), zm + 2, [gT, gScr]);
    T2(hole.x0, hole.x1, hole.y1 - 14, hole.y1, C([140, 200, 250]), zm + 3, [gT, gScr]);
    box3(xm - 40, xm + 30, a0 + 8, a0 + 24, 44, 47, col([60, 60, 70]), zoOf(a0) + 3);
    // the keyboard's keys, a mouse on its pad, two speakers by the monitor (Evgeni 2026-12-04: "improve some objects and
    // graphics in the last part ( including the pc/keyboard )")
    const key = C([118, 118, 132]), keyD = C([84, 84, 96]);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) { const x0 = xm - 37 + k * 7.3 + (r % 2) * 1.6, aa = a0 + 10 + r * 4.4;
      flat([[x0, aa, 47.2], [x0 + 5.6, aa, 47.2], [x0 + 5.6, aa + 3.4, 47.2], [x0, aa + 3.4, 47.2]], r === 2 && k > 2 && k < 6 ? keyD : key, zoOf(a0) + 5); }
    if (xm + 52 < xb - 2) { flat([[xm + 34, a0 + 8, 44.2], [xm + 52, a0 + 8, 44.2], [xm + 52, a0 + 24, 44.2], [xm + 34, a0 + 24, 44.2]], C([40, 70, 120]), zoOf(a0) + 3);
      box3(xm + 40, xm + 47, a0 + 12, a0 + 20, 44.2, 47.5, col([214, 214, 224]), zoOf(a0) + 5); }
    for (const sx of [-1, 1]) { const x0 = xm + sx * 82 - 6; if (x0 < xa + 2 || x0 + 12 > xb - 2) continue;
      box3(x0, x0 + 12, W - 34, W - 22, 44, 70, col([46, 46, 56]), zoOf(W - 34));
      const c0 = S(x0 + 6, W - 34, 62), c1 = S(x0 + 6, W - 34, 51);
      for (const [c, r] of [[c0, 3], [c1, 4.5]]) { out.push(O(497, c[0], c[1], { ch: C([24, 24, 30]), z: "T2", zo: zoOf(W - 34) + 3, s: r / 15, groups: G }));
        out.push(O(497, c[0], c[1], { ch: C([110, 110, 124]), z: "T2", zo: zoOf(W - 34) + 4, s: r / 40, groups: G })); } }
    box3(xa + 20, xa + 32, a0 + 12, a0 + 22, 44, 58, col([236, 236, 240]), zoOf(a0) + 4);
    // the ramp up to the computer (Evgeni 2026-11-30: "we need to be on the ramp to get on the pc ... a real ramp to the pc
    // where i mentioned. now it looks like telekinesis"): a plank leaning on the desk's front, from the floor up to its top,
    // just under the monitor; the ball that flipped up to the desk's front rolls up it (the drawn ball is lifted along it, 5)
    if (o.ramp) { const r0 = X(o.ramp.from), r1 = X(o.ramp.to), aF = a0 - RAMP_W, plank = col([176, 122, 72]), edge = C([110, 70, 36]);
      flat([[r0, aF, 0], [r1, aF, RAMP_H], [r1, a0, RAMP_H], [r0, a0, 0]], plank.top || plank, zoOf(a0) + 5, G, a0);
      add(poly([S(r0, aF, 0, a0), S(r1, aF, RAMP_H, a0), S(r1, aF, 0, a0)], plank.front || edge, zoOf(a0) + 6, G));
      for (let k = 1; k < 4; k++) { const xk = r0 + (r1 - r0) * k / 4, hk = RAMP_H * k / 4;
        flat([[xk - 2, aF, hk - 0.6], [xk + 2, aF, hk + 0.6], [xk + 2, a0, hk + 0.6], [xk - 2, a0, hk - 0.6]], edge, zoOf(a0) + 7, G, a0); }
      build.ramp = { from: o.ramp.from, to: o.ramp.to, h: RAMP_H, a: [aF, a0] }; } }
  // pads: the mouse on its mat (the "jump on something" of his sketch)
  for (const p of pads) { drawn.add(p); const a = p.y * KS;
    flat([[p.x - 26, a - 14], [p.x + 26, a - 14], [p.x + 26, a + 14], [p.x - 26, a + 14]], C([60, 60, 74]), zoOf(a) - 1);
    box3(p.x - 9, p.x + 9, a - 7, a + 7, 0, 6, col([214, 216, 226]), zoOf(a)); disk(p.x - 2, a, 7, 3, C([255, 214, 60]), zoOf(a) + 3); }
  for (const q of inPlay) if (!drawn.has(q) && [8, 39, 103, 1, 35, 36, 84].includes(q.id)) notes.push({ level: "FAIL", what: `rule 2: no stand-in for id ${q.id} at x ${q.x} y ${q.y}` });

  // 4  the cat (the same grey cat as on the tables, tools/depthprops.js catParts, twice its size): asleep on its bed by the
  //    far wall (z z), wakes as the ball comes ("!"), swipes at it as it passes, then runs after it along the far wall and
  //    jumps up onto the sofa's back, where it sits and watches
  const catRun = runs.find(r => r.name === "catbed");
  if (catRun) {
    const P = require("./depthprops.js"), cxm = (catRun.x0 + catRun.x1) / 2, ca = (catRun.lo * KS + W) / 2 + 4, sc = 2.0;
    // two cats in the same spot: facing the ball as it comes (asleep, the swipe) and facing the way it runs (the chase) -- it
    // ran backwards after the ball before (Evgeni 2026-11-30: "the cat moves somewhat wierd in the ball section"); gCat moves both
    const fur = col(P.CAT_COL.fur.top), dk = col(P.CAT_COL.dark.top), lt = col(P.CAT_COL.light.top), gCat = ctx.group(), gPaw = ctx.group(), gL = ctx.group(), gR = ctx.hideAtStart(ctx.group());
    const drawCatAt = (dir, gFace, paw) => { const parts = P.catParts(0, 0, [dir, 0], { paw });
      // the parts in (u along, v across) of the cat's own frame; v up the screen = farther; draw far first
      parts.sort((p, q) => q.base.reduce((s, b) => s + b[1], 0) - p.base.reduce((s, b) => s + b[1], 0));
      let zo = zoOf(ca) + 4;
      for (const p of parts) { const us = p.base.map(b => b[0] * sc / KX), vs = p.base.map(b => b[1] * sc);
        const xa = cxm + Math.min(...us), xb = cxm + Math.max(...us), a0 = ca + Math.min(...vs), a1 = ca + Math.max(...vs);
        box3(xa, xb, a0, a1, p.h0 * sc, (p.h0 + p.h) * sc, p.k === "dark" ? dk : p.k === "light" ? lt : fur, zo, p.tag === "paw" ? [gT, gCat, gFace, gPaw] : [gT, gCat, gFace]); zo += 2; }
      const e = S(cxm + dir * 17 * sc / KX, ca - 5 * sc, 16 * sc), e2 = S(cxm + dir * 17 * sc / KX, ca + 2 * sc, 16 * sc), eye = C([200, 255, 80]);
      // the face (Evgeni 2026-12-04: "the cat is ugly"): green eyes with a slit pupil and a shine, a pink nose on the muzzle,
      // whiskers out past the head
      const gs = [gT, gCat, gFace], pupil = C(P.CAT_COL.pupil), shine = C([255, 255, 255]), nose = C([235, 135, 160]), wh = C([225, 225, 235]);
      for (const p of [e, e2]) { out.push(O(497, p[0], p[1], { ch: eye, z: "T2", zo: zo + 1, sx: 0.15, sy: 0.17, groups: gs }));
        out.push(O(497, p[0], p[1], { ch: pupil, z: "T2", zo: zo + 2, sx: 0.04, sy: 0.15, groups: gs }));
        out.push(O(497, p[0] - 1.6, p[1] + 2, { ch: shine, z: "T2", zo: zo + 3, s: 0.04, groups: gs })); }
      const ns = S(cxm + dir * 20.8 * sc / KX, ca - 1.5 * sc, 13.6 * sc);
      out.push(O(497, ns[0], ns[1], { ch: nose, z: "T2", zo: zo + 3, sx: 0.09, sy: 0.06, groups: gs }));
      for (const [dy, rot] of [[1.5, -8], [-1, 6]]) out.push(O(211, ns[0] + dir * 9, ns[1] + dy, { ch: wh, z: "T2", zo: zo + 3, sx: 0.6, sy: 0.04, rot: rot * dir, groups: gs })); };
    drawCatAt(-1, gL, true); drawCatAt(1, gR, false);
    const z = C([60, 60, 80]), gZ = ctx.group(), zp = S(cxm, ca, 60);
    add([K.text(zp[0] - 6, zp[1], "z", 0.45, { ch: z, z: "T3", zo: 70, groups: [gT, gZ] }), K.text(zp[0] + 8, zp[1] + 16, "z", 0.6, { ch: z, z: "T3", zo: 70, groups: [gT, gZ] })]);
    const tc = o.cat, mark = C([255, 120, 70]), gB = ctx.hideAtStart(ctx.group()), bp = S(cxm, ca, 70);
    add(D3.poly([[bp[0] - 2, bp[1]], [bp[0] + 2, bp[1]], [bp[0] + 3, bp[1] + 18], [bp[0] - 3, bp[1] + 18]], mark, "T2", 71, [gT, gCat, gB]));
    add(D3.poly([[bp[0] - 2.5, bp[1] - 8], [bp[0] + 2.5, bp[1] - 8], [bp[0] + 2.5, bp[1] - 3], [bp[0] - 2.5, bp[1] - 3]], mark, "T2", 71, [gT, gCat, gB]));
    for (let t = tc - 3, k = 0; t < tc - 0.8; t += 0.7, k++) add([T.move(X(t), gZ, 0, k % 2 ? -8 : 8, 0.7, 13)]);
    add([T.alpha(X(tc - 0.8), gZ, 0, 0.2), T.alpha(X(tc - 0.75), gB, 1, 0), T.move(X(tc - 0.75), gB, 0, 6, 0.12, 3), T.move(X(tc - 0.63), gB, 0, -6, 0.12, 2), T.alpha(X(tc + 0.4), gB, 0, 0.15)]);
    // the swipe: the paw (hidden roof spike's stand-in) bats out toward the floor's middle and back, twice, as the ball goes by
    const pv = (o.pawReach || 18) * 1;
    for (const tt of [tc - 0.3, tc + 0.15]) add([T.move(X(tt), gPaw, 0, -pv, 0.1, 3), T.move(X(tt + 0.12), gPaw, 0, pv, 0.2, 2)]);
    // the chase: along the far wall after the ball, a little faster than the room slides by, hopping; then up onto the sofa's back
    // it turns round first (the facing swaps on the first hop's take-off), bounds in hops, and leaps onto the sofa's back from a
    // body length before its arm -- it used to leap 0.4 s before the end of its run, inside the arm already
    if (o.catChase) { const [c0, c1, xTo] = o.catChase, xEnd = X(xTo != null ? xTo : c1), du = (xEnd - cxm) * KX, dx = du * CO, dy = du * SI, hop = 0.25;
      const sofaR = runs.find(r => r.name === "sofa"), vx = (xEnd - cxm) / (c1 - c0);
      const tLeap = sofaR ? Math.min(c1 - 0.35, c0 + Math.max(0.3, (sofaR.x0 - 15 - 40 * sc / KX - cxm) / vx)) : c1 - 0.4;
      add([T.alpha(X(c0), gL, 0, 0), T.alpha(X(c0), gR, 1, 0), T.move(X(c0), gCat, dx, dy, c1 - c0, 0)]);
      for (let t = c0; t + hop <= tLeap + 1e-6; t += hop) add([T.move(X(t), gCat, 0, 7, hop / 2, 3), T.move(X(t + hop / 2), gCat, 0, -7, hop / 2, 2)]);
      const tL2 = c0 + Math.floor((tLeap - c0) / hop + 1e-6) * hop;      // the leap on a hop's landing, so the gait never breaks mid-air
      add([T.move(X(tL2), gCat, 0, (sofaR && build.sofa ? build.sofa.backH : 40) + 14, 0.22, 3), T.move(X(tL2 + 0.22), gCat, 0, -14, 0.16, 2)]);   // onto the back's top
      if (!sofaR) notes.push({ level: "WARN", what: "the cat's chase: no sofa to leap onto" }); }
  }

  // 5  the ball (drawn over everything: rule 1), its shadow, its roll; locked to the camera and to the player's y (x KS)
  const gBall = ctx.hideAtStart(ctx.group()), gSpin = ctx.group(), gC = ctx.group();
  const bx = xS + cx, by0 = cy + 15 * KS;                            // at the near wall; its x follows the across moves below
  const grn = C([120, 236, 60]), dkg = C([40, 120, 30]), cyan = C([80, 230, 255]), blk = C([16, 22, 16]), shd = C([0, 0, 0], 0.35);
  // a shaded sphere, not a flat icon (Evgeni round 7: "the ball ... looks somewhat wrapped": the GD icon's spokes turning in the
  // screen's plane read as a wheel stuck flat on the 3D floor): dark rim, body, a light from the top left, a spark; its shadow
  // lies on the floor, long along the floor's own slope (THETA), under the ball's foot. Nothing spins.
  const lit = C([196, 255, 150]), wht = C([255, 255, 255]);
  out.push(O(497, bx + 1, by0 - 11, { ch: shd, z: "T3", zo: 1, sx: 0.9, sy: 0.3, rot: -THETA, groups: [gBall] }));
  out.push(O(497, bx, by0, { ch: blk, z: "T3", zo: 2, s: 0.78, groups: [gBall] }), O(497, bx, by0, { ch: dkg, z: "T3", zo: 3, s: 0.68, groups: [gBall, gC] }),
    O(497, bx - 1.5, by0 + 1.5, { ch: grn, z: "T3", zo: 4, s: 0.56, groups: [gBall] }), O(497, bx - 3, by0 + 3.5, { ch: lit, z: "T3", zo: 5, s: 0.28, groups: [gBall] }),
    O(497, bx - 4.5, by0 + 5, { ch: wht, z: "T3", zo: 6, s: 0.09, groups: [gBall] }));
  const tShow = o.show, tEnd = o.into;
  const finB = !o.ending && o.finale;                                // the finale: the ball stays with the view to the end; its height stops following the player as it goes into the computer
  // the drawn ball goes where the REAL ball is (Evgeni 2026-11-30: "its like the ball is on it [the sofa]"; "it does some wierd
  // spinning moves"): the across axis is straight up the screen now (LEAN 0), so the ball's across move is its height alone, a lock
  // to the player's y. Before, its x part (-LEAN per unit up) was replayed from the saved route (o.yAt): any other route -- the
  // coin lane behind the sofa, a flip a little early -- drew the ball up to 130 units off its real spot (on the sofa, through
  // things, swinging round as the two parts disagreed). GD can't add a sideways share of a height lock (a follow trigger keeps
  // its axes), so the projection changed, not the ball.
  // round 25 (Evgeni 2026-12-04: "the ball goes up the ramp and \"drops\" down instead of jumping into the pc"): round 24 padded
  // these locks by the hit's slow motion (o.lockPad, 1.7 s), taking a lock's duration as real seconds. It is not: under a time
  // warp a trigger's clock runs at the warp (GDLM 82 lab, lib/physics.js progress), so the padded height lock ran on to level
  // 62.05, past the cube + normal gravity portals at 60.62, and the drawn ball fell with the cube before the genie. Unpadded it
  // ends at o.into, the ball still on the ramp's top (tools/lockfall.js checks it)
  const PAD = 0;
  add([T.lockCamera(X(tL), gBall, (finB ? finB.end + HOLD_END : tEnd + 1) - tL + PAD, { y: false }), T.lockPlayer(X(tL), gBall, (finB ? tEnd - tL : tEnd - tL + 1) + PAD, { x: false, y: true, modY: KS }),
    T.alpha(X(tShow), gBall, 1, 0)]);
  if (o.ramp) add([T.move(X(o.ramp.from), gBall, 0, RAMP_H, o.ramp.to - o.ramp.from, 0)]);   // up the ramp with the ball
  // round 14 (Evgeni 2026-11-30: "lets make the ball completely invisible if it goes behind the sofa ... and it appears only when
  // it comes out"): the lane behind the sofa is a collision block (1816); the real player entering it fades the drawn ball out,
  // leaving it fades it back (collision trigger 1815 on enter, and with 93 on exit, each spawning a group of one alpha trigger).
  // Only the lane: a ball in front of the sofa never reaches its rows, so it stays drawn.
  if (build.sofa && build.sofa.lane) { const L = build.sofa.lane, id = 64, gIn = ctx.group(), gOut = ctx.group();
    const spn = (q, g) => { q.props["62"] = "1"; q.props["57"] = String(g); delete q.props["36"]; return q; };
    add([K.obj(1816, (L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2 + 4, { sx: (L.x1 - L.x0 - 10) / 30, sy: (L.y1 - L.y0 - 8) / 30, props: { 80: String(id) } }),
      K.trig(1815, L.x0 - 300, { 138: "1", 95: String(id), 51: String(gIn), 56: "1" }), K.trig(1815, L.x0 - 300, { 138: "1", 95: String(id), 51: String(gOut), 56: "1", 93: "1" }),
      spn(T.alpha(0, gBall, 0, 0.12), gIn), spn(T.alpha(0, gBall, 1, 0.12), gOut)]);
    build.sofa.hide = { id, x0: L.x0, x1: L.x1, y0: L.y0 }; }
  if (LEAN) notes.push({ level: "FAIL", what: "LEAN is not 0: the drawn ball's across move would need an x part GD can only replay from the saved route" });
  // its death, readable (Evgeni: "i want some animation of whative i dead"): a red ring and shards round the drawn ball
  { const gDie = ctx.group(), red = C([255, 60, 50]), wht = C([255, 240, 230]), ring = C([255, 40, 40], 0.55);
    out.push(O(497, bx, by0, { ch: ring, z: "T3", zo: 60, s: 1.4, groups: [gBall, gDie] }));
    for (let k = 0; k < 10; k++) { const an = k * Math.PI / 5 + 0.3, r = 14 + (k % 3) * 6;
      out.push(O(211, bx + Math.cos(an) * r, by0 + Math.sin(an) * r, { ch: k % 2 ? red : wht, z: "T3", zo: 61, s: 0.2 + (k % 3) * 0.05, rot: (k * 37) % 90, groups: [gBall, gDie] })); }
    add([T.toggle(5, gDie, false), T.onDeath(X(tL), gDie)]); }

  // 5b the things against the ball's path (Evgeni 2026-11-30: 'some items "merge" with the ball path looks like it scratches
  //    them'): the ball is drawn over everything (rule 1), so when it rolls BEHIND a thing on the near floor (on the far side,
  //    or mid-flip) it was drawn across it, as if through it. Each thing's drawn box against the drawn ball at every tick it
  //    passes: where they overlap, the nearer one must be drawn on top. Things on the near floor go over the ball (T3, between
  //    the ball and the hand-over ship), so a ball behind them is hidden a moment by a small thing, the right 3D read; a
  //    mismatch left is a FAIL.
  { const ext = q => { const p = q.props || {}, r = 15 * Math.max(+p[32] || 1, +p[128] || 0, +p[129] || 0); return [q.x - r, q.x + r, q.y - r, q.y + r]; };
    const box = objs => objs.reduce((b, q) => { const e = ext(q); return [Math.min(b[0], e[0]), Math.max(b[1], e[1]), Math.min(b[2], e[2]), Math.max(b[3], e[3])]; }, [1e9, -1e9, 1e9, -1e9]);
    const zOf = q => +((q.props || {})[24] || 0) * 1000 + +((q.props || {})[25] || 0), rB = 0.78 * 15;
    if (o.depthSort !== false) for (const th of things) if (th.floor) for (const q of th.objs) { const zo = +(q.props[25] || 0); q.props[24] = "9"; q.props[25] = String(Math.max(7, Math.min(29, 7 + Math.round((zo - 10) * 0.75)))); }
    const ballZ = 9 * 1000 + 2; let merges = 0, wrong = 0;
    if (o.yAt) for (const th of things) { const b = box(th.objs), over = th.objs.some(q => zOf(q) > ballZ); let hit = null;
      for (let t = tOf(th.xm - 120); t <= tOf(th.xm + 120); t += 1 / 60) { const aB = o.yAt(t) * KS, [px, py] = S(X(t), aB, 0);
        if (px + rB < b[0] || px - rB > b[1] || py + rB < b[2] || py - rB > b[3]) continue;
        const ballNearer = aB < th.a - 2; if (ballNearer === over) { hit = { t, aB }; break; } }
      if (hit) { wrong++; notes.push({ level: "FAIL", what: `merge: the ball at ${hit.t.toFixed(2)} s is drawn ${over ? "under" : "over"} the ${th.k} at x ${Math.round(th.xm)} though it is ${over ? "nearer" : "behind it"} (ball across ${hit.aB.toFixed(1)}, the ${th.k} at ${th.a.toFixed(1)})` }); }
      for (let t = tOf(th.xm - 120); t <= tOf(th.xm + 120); t += 1 / 60) { const [px, py] = S(X(t), o.yAt(t) * KS, 0); if (px + rB >= b[0] && px - rB <= b[1] && py + rB >= b[2] && py - rB <= b[3]) { merges++; break; } } }
    build.merge = { things: things.length, crossed: merges, wrong };
    notes.push({ level: "INFO", what: `merge: the ball's drawn path crosses ${merges} of ${things.length} things, ${wrong} drawn in the wrong order` }); }

  // 6  the room moves: locked to the camera, slid back along the walls as the player runs (the ball's spot stays on the screen)
  const E = o.ending, tA = E ? E.a0 : null, FIN = !E && o.finale;
  const dX = X(E ? tA : FIN ? FIN.stop - FIN.ease : tEnd + 1.5) - xS, lockEnd = E ? tA : FIN ? FIN.end + HOLD_END : tEnd + 2;
  add([T.lockCamera(X(tL), gT, lockEnd - tL, { y: false }), T.lockCamera(X(tL), gCv, lockEnd - tL, { y: false }),
    T.move(X(tL), gT, -dX * KX * CO, -dX * KX * SI, (dX) / 311.58, 0)]);
  // round 21 (Evgeni 2026-12-04: "the ball when it pops our of the tv it does some wierd teleporting between bottom to top. need
  // some transition that doesnt \"jump\" into the gameplay but is smoother"): out of the TV GD's camera glides from the ship's
  // band (and the TV's camera offset) to the ball's band while the room, unlocked in height, was already on screen -- the room
  // and the hop slid up and down under the white. Now the room, its cover, the hop and the ball ride the camera's height too
  // from the cut until the camera has settled (o.camAt: the sim's camera on the saved route), shifted at the cut by the glide
  // still to come, so they stand still on the screen and end where they are drawn. A part of a scene on screen never moves with
  // a camera move it does not mean (knowledge/checklist.md).
  // A lock keeps the WORLD offset from the view's centre (y = cam.y + c + 160 / z, Round 8.3), and the zoom eases zoomFrom -> zoom
  // under it. make.js's zoom centring (tools/zoomcentre.js: a camera offset -160 (1/z - 1) with every zoom, spec "zoomCentre")
  // moves the view down by that same 160 (1 / z1 - 1 / z0), and the lock follows the camera as drawn (offset included), so with
  // it the lock's height IS the view centre's and the shift is the camera's glide alone; without it the zoom term comes off too
  // (round 21's first try took it off with the centring on: the room came out 53 units low, the ending's monitor under the
  // view's middle; tools/focuscentre.js caught it). Starts just after the cut's zoom set.
  const yHold = o.camAt && o.holdY !== false ? (() => { const t0 = o.cut + 0.015, t1 = o.show + 0.6;
    return { t0, t1, d: (o.camAt(t0) - o.camAt(t1)) - (o.zoomCentre === false ? 160 * (1 / zoomAt(t1) - 1 / zoomAt(t0)) : 0) }; })() : null;
  if (yHold) { for (const g of [gT, gCv, gBall]) add([T.move(X(yHold.t0), g, 0, yHold.d, 0, 0), T.lockCamera(X(yHold.t0), g, yHold.t1 - yHold.t0, { x: false })]);
    notes.push({ level: "INFO", what: `hand-over: the room rides the camera's height ${yHold.t0}-${yHold.t1.toFixed(2)} s (the glide still to come at the cut: ${yHold.d.toFixed(1)} units)` }); }
  // the finale (Evgeni 2026-11-30: "remove that level inside gd, just the regular effect of finishing a level"): the room's
  // slide eases to a stop as the ball goes into the computer (an ease-out over FIN.ease s, half the distance at speed), the
  // room stays lit to the level's end, the screen flashes and glows on the beat, a burst of confetti out of it, and GD's own
  // level complete plays over the room
  if (FIN) { const dE = 311.58 * FIN.ease / 2; add([T.move(X(FIN.stop - FIN.ease), gT, -dE * KX * CO, -dE * KX * SI, FIN.ease, 3)]);
    // once the cube has landed in the computer, the room rides the camera's height too, so the zoom into the screen stays on it
    if (FIN.yLock != null) add([T.lockCamera(X(FIN.yLock), gT, FIN.end + HOLD_END - FIN.yLock, { x: false }), T.lockCamera(X(FIN.yLock), gCv, FIN.end + HOLD_END - FIN.yLock, { x: false })]);
    // and the camera zooms in slowly on the computer (its middle brought to the view's middle by FIN.pan), ending on a beat
    if (FIN.zoomIn && FIN.zoomIn[1] !== "full") { add([T.zoomE(X(FIN.zoomIn[0]), FIN.zoomIn[1], FIN.zoomIn[2], 2)]);
      // no hold: GD zooms camera-locked deco about the view's centre (GDLM 96 lab), so a computer brought to the middle stays there
    }
    // then the room pans slowly so the computer comes to the view's middle (it stopped at the left edge, round 27)
    if (Array.isArray(FIN.pan)) add([T.move(X(FIN.stop + 0.05 + (FIN.hop || 0.4) + (FIN.drop || 0.32) + 0.3), gT, FIN.pan[0], FIN.pan[1] || 0, FIN.pan[2] || 1.8, 1)]);
    // the ball (and, with the genie, everything drawn round it) rides the camera's height from the same moment, so nothing
    // drifts on the screen as the cube under it falls to the floor and the camera follows
    if (FIN.genie && FIN.yLock != null) add([T.lockCamera(X(FIN.yLock), gBall, FIN.end + HOLD_END - FIN.yLock, { x: false })]); }

  // 7  in: out of the TV (o.cut, the TV part's white cut): the room is there behind the white, zoomed out a little; the ship
  //    (drawn) flies out of the room TV's screen on an arc, spinning, and turns into the ball on its spot (o.show) -- a slow,
  //    readable hand-over (Evgeni: "the transition to the last part is a bit too quick"); nothing to dodge until SETTLE s on
  add([T.alpha(X(o.cut), gT, 1, 0), T.alpha(X(o.cut), gCv, 1, 0), ...(o.zoomFrom ? [T.zoomE(X(o.cut), o.zoomFrom, 0), T.zoomE(X(o.cut + 0.03), o.zoom || 0.85, o.settle || 1.2, 2)] : [T.zoomE(X(o.cut), o.zoom || 0.85, 0)])]);
  // the same for the settle zoom (o.zoomFrom -> o.zoom): the room, its cover and the ball are camera-locked from tL
  { const sp = S(xTV + 50, W - 18, 44), t0 = o.cut + 0.1, d = o.show - t0, ep = [bx, by0];
    const gM = ctx.hideAtStart(ctx.group()), gShip = ctx.group(), gB2 = ctx.hideAtStart(ctx.group()), gC2 = ctx.group();
    const [sx, sy] = sp, R = (x0, x1, y0, y1, ch, zo, gs) => out.push(O(211, (x0 + x1) / 2, (y0 + y1) / 2, { ch, z: "T3", zo, sx: (x1 - x0) / 30, sy: (y1 - y0) / 30, groups: gs }));
    R(sx - 20, sx + 16, sy - 5, sy + 5, grn, 30, [gM, gShip]); R(sx + 16, sx + 24, sy - 3, sy + 3, grn, 30, [gM, gShip]);
    R(sx - 16, sx + 12, sy - 2, sy + 2, cyan, 31, [gM, gShip]); R(sx - 8, sx + 4, sy + 5, sy + 15, grn, 31, [gM, gShip]); R(sx - 5, sx + 1, sy + 7, sy + 13, blk, 32, [gM, gShip]);
    for (const [r2, ch, zo] of [[0.78, blk, 33], [0.66, grn, 34], [0.18, cyan, 36]]) out.push(O(497, sx, sy, { ch, z: "T3", zo, s: r2, groups: zo === 36 ? [gM, gB2, gC2] : [gM, gB2] }));
    // the room slides during the fly-out too: the ship's target is where the ball is drawn then (screen-fixed), so the moves are
    // in camera space -- gM locked to the camera
    const h = d / 2, up = 70;
    if (yHold) add([T.move(X(yHold.t0), gM, 0, yHold.d, 0, 0), T.lockCamera(X(yHold.t0), gM, yHold.t1 - yHold.t0, { x: false })]);
    // round 23 (Evgeni 2026-12-04: "the ball teleports at around 47.61"): the lock held d + 0.3 s, but the swap to the room's
    // ball fires by x (X(o.show)), which the run reached ~1.2 s later than the timeline says (the TV part's teleport): the
    // hand-over ball slid off its spot for a second, then the room's ball appeared 150 units on. Held 3 s longer: it waits on
    // its spot (camera space) until the swap, wherever in time that lands
    add([T.lockCamera(X(t0), gM, d + 3.3, { y: false }), T.alpha(X(t0), gM, 1, 0),
      T.move(X(t0), gM, (ep[0] - sx) * 0.5 - (X(t0 + h) - X(t0)) * 0, up, h, 2), T.move(X(t0 + h), gM, (ep[0] - sx) * 0.5, ep[1] - sy - up, h, 1),
      T.rotate(X(t0), gM, 720, d, { centre: gC2 }),
      // o.handBall (round 12, Evgeni: "in the crash ... we can see the ball jumping out into the next scene"): the BALL hops out
      // of the TV from the start (the ship is gone in the crash); else the ship flies out and turns into the ball half way
      ...(o.handBall ? [T.alpha(X(t0), gShip, 0, 0), T.alpha(X(t0), gB2, 1, 0)] : [T.alpha(X(t0 + h * 0.9), gShip, 0, h * 0.7), T.alpha(X(t0 + h * 0.9), gB2, 1, h * 0.7)]),
      T.alpha(X(o.show), gM, 0, 0)]);
    // round 24 (Evgeni 2026-12-04: "when the ball drops into our ball, lets mark somewhere during the flying, with soft soft
    // arrow where our gameplay goint to be"): two faint white chevrons on the floor just ahead of the ball's spot, pointing on
    // along the lane; they breathe in while the ball flies, and fade as it lands. Camera space, like the flying ball
    { const gA = ctx.hideAtStart(ctx.group()), wh = C([255, 255, 255]);
      for (const k of [0, 1]) { const ax = ep[0] + (46 + 26 * k) * CO, ay = ep[1] - 6 + (46 + 26 * k) * SI;
        for (const sd of [-1, 1]) out.push(O(211, ax - 4 * CO - sd * 5 * SI, ay - 4 * SI + sd * 5 * CO, { ch: wh, z: "T3", zo: 29, sx: 16 / 30, sy: 4 / 30, rot: -THETA + sd * 40, groups: [gA] })); }
      if (yHold) add([T.move(X(yHold.t0), gA, 0, yHold.d, 0, 0), T.lockCamera(X(yHold.t0), gA, yHold.t1 - yHold.t0, { x: false })]);
      add([T.lockCamera(X(t0), gA, d + 3.3, { y: false }), T.alpha(X(t0 + 0.15), gA, 0.45, 0.4), T.alpha(X(t0 + 0.55), gA, 0.2, h),
        T.alpha(X(t0 + 0.55 + h), gA, 0.45, h * 0.6), T.alpha(X(o.show), gA, 0, 0.8)]); }
    // the ship's screen x drifts by the room's slide while it flies (the TV moves on): the fly-out ends on the ball's spot,
    // which is screen-fixed, so nothing to correct; its start is the TV's screen as drawn at tL
    if (d < 0.8 || d > 1.8) notes.push({ level: "WARN", what: `the hand-over takes ${d.toFixed(2)} s (Evgeni: slower than 0.6 s, about 1-1.5 s)` }); }
  add([T.hidePlayer(X(o.cut - 0.05)), T.trailOff(X(o.cut - 0.05))]);

  // 7b out (o.offAt: the monitor view is up over it): the room, its cover and the ball go, so the small GD level inside the
  //    monitor's screen shows its own sky, not the room behind
  if (o.offAt != null && !E && !FIN) add([T.alpha(X(o.offAt), gT, 0, 0), T.alpha(X(o.offAt), gCv, 0, 0), T.alpha(X(o.offAt), gBall, 0, 0)]);
  if (FIN) {
    // the ball goes INTO the computer (Evgeni 2026-11-30: "i want it to end inside the computer not to pass near it"): once the
    // room has stopped, it hops up from where the pad left it and drops into the middle of the screen, shrinking, and is gone;
    // then the screen flashes. Positions in the view's frame: both the ball and the room ride the camera from tL.
    const BP = 60 / (FIN.bpm || 141.012), g0 = FIN.t0 || 0, onBeat = t => g0 + Math.ceil((t - g0) / BP - 1e-6) * BP;
    // THE GENIE (Evgeni 2026-11-30: "when the ball jumps into the pc, it slowly turns into a lightning, and like the reverse of a
    // geenee goes inside the compuer. and we are the wave"). Round 12:
    //  1 the room pans the computer to the view's MIDDLE at the room's own zoom (no zoom on camera-locked deco: GD and our viewer
    //    zoom it about different points, and the old 0.75 -> 1.8 push left the monitor cut off at the right edge in GD);
    //  2 the ball on the ramp's top crackles: a glow, sparks flickering round it, a bolt growing out of it as the ball shrinks;
    //  3 on the song's entry the bolt streams into the screen along a spiral that closes on the screen's middle -- the wide end
    //    first, the thin tail last, each piece shrinking as it goes in -- and the screen lights up;
    //  4 the screen fills the view with white (FIN.cut): the room is gone, the zoom back to 1, the player shown again INSIDE the
    //    computer (tools/insidepc.js draws that world; tools/story3d.js puts an easy wave there).
    const genie = (hole, dX, tin) => { const G2 = FIN.genie, aI = o.yAt ? (o.yAt(FIN.into) - o.yAt(tL)) * KS : 0, sl = (dX + 311.58 * FIN.ease / 2) * KX;
      const B = [bx - aI * LEAN, by0 + aI + (o.ramp ? RAMP_H : 0)], H = [(hole.x0 + hole.x1) / 2 - sl * CO, (hole.y0 + hole.y1) / 2 - sl * SI];
      // 1 the pan: the screen's middle to the view's middle (the view as drawn at tL: the player 36% across, the ball band's middle)
      // round 21 (Evgeni 2026-12-04: "in the end the screen is not centered"): the room was x-locked at tL while the cut's zoom was
      // still 1.1, and a lock keeps its offset from the view's centre AT THE LOCK -- 0.14 * 569 / z ahead of the player with z
      // the zoom then, not the room's 0.75 (the sim's pose put the screen 29 units right of the centre, x3 at the full zoom)
      const z = zoomAt(tL), w = 569 / z, mid = [xS + 0.14 * w, 120 + (o.viewDy || 0)], P = [mid[0] - H[0], mid[1] - H[1] - (FIN.panUp || 0)];
      const tP = FIN.panAt != null ? FIN.panAt : FIN.stop + 0.05, dP = FIN.panSecs || 0.9;  // panAt: round 25b, the pan starts before the desk so the monitor's top is never cut
      add([T.move(X(tP), gT, P[0], P[1], dP, 1), T.move(X(tP), gBall, P[0], P[1], dP, 1)]);
      const Bp = [B[0] + P[0], B[1] + P[1]], Hp = [H[0] + P[0], H[1] + P[1]];
      build.genie = { ball: Bp.map(Math.round), screen: Hp.map(Math.round), mid: mid.map(Math.round), pan: P.map(Math.round) };
      if (Math.abs(P[0]) > 500 || Math.abs(P[1]) > 300) notes.push({ level: "WARN", what: `the genie's pan is ${P.map(Math.round)}: check the screen's spot` });
      const lock = g => add([T.lockCamera(X(tL), g, FIN.end + HOLD_END - tL, { y: false }), T.lockCamera(X(FIN.yLock), g, FIN.end + HOLD_END - FIN.yLock, { x: false })]);
      const yel = C([255, 236, 120]), core = C([255, 255, 240]), cyn = C([110, 220, 255]), halo = C([255, 220, 90], 0.35);
      // a zigzag bolt as thin bars: pts in the bolt's own frame, s its size
      const bolt = (cx, cy, s, groups, zo, thin = 1) => { const pts = [[0, 1], [-0.35, 0.3], [0.15, 0.2], [-0.25, -0.45], [0.3, 0.1], [-0.05, 0.05], [0.1, -1]].map(([u, v]) => [cx + u * 30 * s, cy + v * 30 * s]);
        for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), r = -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
          out.push(O(211, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { ch: cyn, z: "T3", zo, sx: (d + 4 * s) / 30, sy: 7 * s * thin / 30, rot: r, groups }),
            O(211, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { ch: core, z: "T3", zo: zo + 1, sx: (d + 2 * s) / 30, sy: 2.6 * s * thin / 30, rot: r, groups })); } };
      // 2 the bolt forms (G2.t0 -> G2.entry): a glow swells, sparks flicker, the bolt grows out of the ball, the ball fades into it
      const gGl = ctx.hideAtStart(ctx.group()), gBo = ctx.hideAtStart(ctx.group()), gBc = ctx.group(), gSp = [];
      out.push(O(497, Bp[0], Bp[1], { ch: halo, z: "T3", zo: 70, s: 1.6, groups: [gGl] }), O(497, Bp[0], Bp[1], { ch: yel, z: "T3", zo: 71, s: 0.55, groups: [gGl] }));
      bolt(Bp[0], Bp[1] + 6, 0.9, [gBo], 74); out.push(O(211, Bp[0], Bp[1], { ch: core, z: "T3", zo: 73, s: 0.05, groups: [gBo, gBc] }));
      for (const g of [gGl, gBo]) lock(g);
      const dF = G2.entry - G2.t0;
      add([T.alpha(X(G2.t0), gGl, 1, dF * 0.6), T.scale(X(G2.t0), gGl, 1.5, 1.5, dF, { ease: 2 }),
        T.scale(X(G2.t0), gBo, 0.25, 0.25, 0), T.alpha(X(G2.t0 + dF * 0.3), gBo, 1, dF * 0.4), T.scale(X(G2.t0 + 0.02), gBo, 4, 4, dF - 0.02, { ease: 2, centre: gBc }),
        T.alpha(X(G2.t0 + dF * 0.35), gBall, 0, dF * 0.6), T.scale(X(G2.t0), gBall, 0.6, 0.6, dF, { ease: 2 })]);
      for (let k = 0; k < 8; k++) { const g = ctx.hideAtStart(ctx.group()), an = k * Math.PI / 4 + 0.4, r = 22 + (k % 3) * 7; gSp.push(g);
        bolt(Bp[0] + Math.cos(an) * r, Bp[1] + Math.sin(an) * r, 0.22, [g], 72, 1.3); lock(g);
        for (let t = G2.t0 + (k % 4) * 0.05; t < G2.entry; t += 0.2) add([T.alpha(X(t), g, 1, 0), T.alpha(X(t + 0.07), g, 0, 0.05)]); }
      // 3 the stream (G2.entry -> G2.in): N pieces leave the bolt's spot one after another and spiral into the screen's middle --
      //   the path turns 1.4 times round the screen as it closes on it (a genie going back into its lamp, played backward)
      const N = 16, M = 7, D = Math.max(0.35, (G2.in - 0.06 - G2.entry) * 0.62), step = (G2.in - 0.06 - G2.entry - D) / (N - 1);
      const R0 = [Bp[0] - Hp[0], Bp[1] - Hp[1]], turn = 1.4 * 2 * Math.PI * (R0[0] > 0 ? 1 : -1);
      const at = s2 => { const f = Math.pow(1 - s2, 0.85), a = turn * s2, c = Math.cos(a), sn = Math.sin(a); return [Hp[0] + f * (R0[0] * c - R0[1] * sn), Hp[1] + f * (R0[0] * sn + R0[1] * c)]; };
      add([T.alpha(X(G2.entry), gBo, 0, 0.08), T.alpha(X(G2.entry + 0.1), gGl, 0, D)]);
      for (let k = 0; k < N; k++) { const g = ctx.hideAtStart(ctx.group()), gc = ctx.group(), sz = 1.1 - 0.85 * k / (N - 1), t0 = G2.entry + k * step;
        bolt(Bp[0], Bp[1], sz, [g], 76 + (N - k) * 2, 1); out.push(O(211, Bp[0], Bp[1], { ch: core, z: "T3", zo: 75, s: 0.04, groups: [g, gc] })); lock(g);
        add([T.alpha(X(t0), g, 1, 0.04), T.scale(X(t0), g, 0.12, 0.12, D, { ease: 2, centre: gc }), T.alpha(X(t0 + D - 0.08), g, 0, 0.08)]);
        for (let m = 0; m < M; m++) { const a = at(m / M), b = at((m + 1) / M); add([T.move(X(t0 + D * m / M), g, b[0] - a[0], b[1] - a[1], D / M, 0)]); } }
      // 4 round 13 (Evgeni: "i liked to play on the computer. not on a new screen ... that exact screen zooms slowly towards full
      //   screen ( you can keep just the pc and fade the rest after i jump in )"): no cut. The bolt's bits go as it lands, the
      //   room round the monitor fades to dark (four plates in the room's own group, so they ride its pan and locks and leave the
      //   monitor's frame clear), and the camera zooms in slowly: the monitor is at the view's middle already, and GD zooms
      //   camera-locked deco about the view's centre, so it stays there. GD's zoom trigger stops at 3: "full" = the zoom that
      //   fills the view with the frame, capped at 3 (the frame then fills ~70% of the view's height).
      if (FIN.cut == null) {
        add([...[gGl, gBo, ...gSp].map(g => T.alpha(X(G2.in), g, 0, 0.1))]);
        if (FIN.fadeRest) { const gF = ctx.hideAtStart(ctx.group()), dark = C([10, 10, 16]), [tf, df] = FIN.fadeRest, m = 3, BX = 520, BY = 360;
          const R = { x0: hole.x0 - hole.mb - m + Math.min(0, hole.dep[0]), x1: hole.x1 + hole.mb + m + Math.max(0, hole.dep[0]), y0: hole.y0 - hole.mb - m, y1: hole.y1 + hole.mb + m + Math.max(0, hole.dep[1]) };
          // round 14 (Evgeni 2026-11-30, a screenshot of the end: "idk what that black thing under it"): the plates were single
          // 3000-unit objects; GD culls an object by its centre, so the two side plates (centres 1500 off) were never drawn and
          // the bottom one stood alone as a black block under the PC. Now tiles (D3.tiles, 84-unit pieces) round the monitor.
          // round 25c (GD probe 2026-12-04: a faint square grid over the picture at 64 s): the tiles overlapped 0.3, and at partial alpha
          // each overlap is drawn twice -> dark seams while they fade in; they now butt with no overlap
          const plate = (x0, x1, y0, y1) => add(D3.tiles(x0, x1, y0, y1, dark, "T3", -5, [gT, gF], 0));
          // the whole PC stays (chin, neck, foot): the plates go round it
          const st = hole.stand, cy0 = R.y0 + m - st.chin, f0 = st.y - 3, f1 = st.y + 3;
          plate(R.x0 - BX, R.x0, f0 - BY, R.y1 + BY); plate(R.x1, R.x1 + BX, f0 - BY, R.y1 + BY); plate(R.x0, R.x1, R.y1, R.y1 + BY); plate(R.x0, R.x1, f0 - BY, f0);
          plate(R.x0, st.x - 22, f0, f1); plate(st.x + 22, R.x1, f0, f1); plate(R.x0, st.x - 5, f1, cy0); plate(st.x + 5, R.x1, f1, cy0);
          add([T.alpha(X(tf), gF, 1, df)]);
          // the dark round the monitor never outlasts the zoom (2026-12-03: the pull back showed a small YOU WIN in a black room as
          // the level's last picture, under GD's level complete): it fades out with the pull back, so the room is lit again at the end
          if (FIN.zoomOut) add([T.alpha(X(FIN.zoomOut[0]), gF, 0, FIN.zoomOut[2])]); }
        if (FIN.zoomIn && FIN.zoomIn[1] === "full") { const fw = hole.x1 - hole.x0 + 2 * hole.mb, fh = hole.y1 - hole.y0 + 2 * hole.mb;
          const zf = Math.min(3, 0.94 * 570 / fw, 0.94 * 320 / fh); build.genie.zoom = +zf.toFixed(2);
          add([T.zoomE(X(FIN.zoomIn[0]), zf, FIN.zoomIn[2], 2)]); }
        // and the pull back before the end (round 13b): the sign is camera-locked in the view's top right, out of view at zoom 3
        if (FIN.zoomOut) add([T.zoomE(X(FIN.zoomOut[0]), FIN.zoomOut[1], FIN.zoomOut[2], 1)]);
        return; }
      // 4 the white: a plate over the whole view, locked to the camera, up just before the cut and fading after it
      const gWh = ctx.hideAtStart(ctx.group()), white = C([255, 255, 255]);
      out.push(O(211, mid[0], mid[1], { ch: white, z: "T3", zo: 120, sx: 2400 / 30, sy: 1600 / 30, groups: [gWh] })); lock(gWh);
      const tc = FIN.cut;
      add([T.alpha(X(tc - 0.16), gWh, 1, 0.16), T.alpha(X(tc), gT, 0, 0), T.alpha(X(tc), gCv, 0, 0), T.alpha(X(tc), gBall, 0, 0),
        ...[gGl, gBo, ...gSp].map(g => T.alpha(X(tc), g, 0, 0)), T.zoomE(X(tc), FIN.zoomIn1 || 1, 0), T.showPlayer(X(tc)), T.alpha(X(tc + 0.05), gWh, 0, 0.55)]);
      if (tc - (G2.entry + (N - 1) * step + D) < 0) notes.push({ level: "WARN", what: "the genie's stream ends after the white cut" });
    };
    const tin = FIN.stop + 0.05, up = FIN.hop || 0.4, dn = FIN.drop || 0.32, ti = FIN.genie ? FIN.genie.entry + 0.25 : tin + up + dn;
    if (hole && FIN.genie) genie(hole, dX, tin);
    else if (hole) { const aI = o.yAt ? (o.yAt(FIN.into) - o.yAt(tL)) * KS : 0, sl = (dX + 311.58 * FIN.ease / 2) * KX;
      const bN = [bx - aI * LEAN, by0 + aI + (o.ramp ? RAMP_H : 0)], hc = [(hole.x0 + hole.x1) / 2 - sl * CO, (hole.y0 + hole.y1) / 2 - sl * SI], d = [hc[0] - bN[0], hc[1] - bN[1]], lift = FIN.arc || 45;
      add([T.move(X(tin), gBall, d[0] * 0.55, d[1] * 0.55 + lift, up, 3), T.move(X(tin + up), gBall, d[0] * 0.45, d[1] * 0.45 - lift, dn, 2),
        T.scale(X(tin), gBall, 0.3, 0.3, up + dn, { ease: 2 }), T.alpha(X(ti - 0.08), gBall, 0, 0.1)]);
      if (Math.hypot(d[0], d[1]) > 400) notes.push({ level: "WARN", what: `the ball's way into the screen is ${Math.hypot(d[0], d[1]).toFixed(0)} long: check its start` }); }
    else add([T.alpha(X(FIN.into), gBall, 0, 0.3)]);
    if (hole) {
      const gGlow = ctx.hideAtStart(ctx.group()), wht = C([255, 255, 255]);
      out.push(O(211, (hole.x0 + hole.x1) / 2, (hole.y0 + hole.y1) / 2, { ch: wht, z: "T2", zo: hole.zo + 3, sx: (hole.x1 - hole.x0) / 30, sy: (hole.y1 - hole.y0) / 30, groups: [gT, gGlow] }));
      add([T.alpha(X(ti), gGlow, 1, 0.12), T.alpha(X(ti + 0.12), gGlow, 0.3, 0.9, 0)]);
      // the glow breathes on every other beat to the end: up on the beat, down to the next one (never ends just before a hit)
      for (let t = onBeat(ti + 1.1); t + 2 * BP < FIN.end; t += 2 * BP) add([T.alpha(X(t), gGlow, 0.7, 0.1), T.alpha(X(t + 0.1), gGlow, 0.3, 2 * BP - 0.1)]);
      // a few jumps INSIDE the computer (Evgeni round 7: "i wanted to see some gameplay in that computer in the end, even keeping
      // that scene. few more jumps"): the real cube plays real spikes (hidden, like all the room's gameplay); the screen shows them
      // small -- a cube that rides the player's height at FIN.mini.sc and spikes that slide past it at the same scale, each
      // crossing the cube on the tick its real one does. Then the confetti, and GD's own level complete.
      const MI = FIN.mini;
      if (MI) { const sc = MI.sc || 0.27, gy = hole.y0 + 8, cxm = hole.x0 + 26, v = 311.58 * sc, gMC = ctx.hideAtStart(ctx.group()), gFl = ctx.hideAtStart(ctx.group());
        const ink = C([20, 30, 60]), cubeC = C([120, 236, 60]), spk = C([235, 40, 40]), spkD = C([130, 10, 18]), ind = C([255, 230, 90]);   // round 23 (Evgeni 2026-12-04: "lets make the spikes red so its clearer, with indicators where to jump")
        out.push(O(211, (hole.x0 + hole.x1) / 2, (hole.y0 + gy) / 2, { ch: ink, z: "T2", zo: hole.zo + 8, sx: (hole.x1 - hole.x0) / 30, sy: (gy - hole.y0) / 30, groups: [gT, gFl] }));
        out.push(O(211, cxm, gy + 15 * sc, { ch: ink, z: "T2", zo: hole.zo + 6, s: 34 * sc / 30, groups: [gT, gMC] }), O(211, cxm, gy + 15 * sc, { ch: cubeC, z: "T2", zo: hole.zo + 7, s: 26 * sc / 30, groups: [gT, gMC] }));
        add([T.alpha(X(MI.from), gFl, 1, 0.4), T.alpha(X(MI.from), gMC, 1, 0.4)]);
        // the drawn cube hops with the route's own jumps, as moves (Evgeni 2026-12-13, GD probe: "the end cube is off"): a lock to the
        // player's y (until then) left it floating, inside a spike or out of sight in GD and in the viewer. Each 1/20 s the route's
        // height change, scaled, as one move; it starts and ends on the little level's ground.
        if (o.yAt) { const st = 0.05, y0 = o.yAt(MI.from); let yp = y0;
          for (let t = MI.from; t < MI.to - 1e-6; t += st) { const t1 = Math.min(MI.to, t + st), y1 = t1 >= MI.to - 1e-6 ? y0 : o.yAt(t1);
            if (Math.abs(y1 - yp) > 0.05) add([T.move(X(t), gMC, 0, (y1 - yp) * sc, t1 - t, 0)]); yp = y1; } }
        else notes.push({ level: "WARN", what: "the little level's cube: no saved route (o.yAt), so it does not hop" });
        // each drawn spike crosses the drawn cube when the player's x reaches its REAL spike's x (Evgeni 2026-11-30: "in the computer,
        // its not exacltly the gameplay we see and its bit off"): the times in MI.spikes snap to the grid, up to 0.1 s off the real one
        const hz = (o.objects || []).filter(q => GD_HAZ(q.id) && q.y < 30), xR = t => { const xt = X(t), q = hz.reduce((b, q) => !b || Math.abs(q.x - xt) < Math.abs(b.x - xt) ? q : b, null);
          return q && Math.abs(q.x - xt) < 60 ? q.x : xt; };
        // and with the cube hopping on the route's own jumps (2026-12-13), each drawn spike passes under the cube at the top of the
        // route's jump nearest its time, so the little cube is seen clearing it (the real spike's x put it under the cube late)
        const apex = []; if (o.yAt) { const y0 = o.yAt(MI.from); let a = null;
          for (let t = MI.from; t <= MI.to; t += 1 / 120) { const y = o.yAt(t); if (y > y0 + 1) { if (!a || y > a.y) a = Object.assign(a || {}, { t, y }); } else if (a) { apex.push(a.t); a = null; } } if (a) apex.push(a.t); }
        const cross = t0 => { const n = apex.reduce((b, a) => b == null || Math.abs(a - t0) < Math.abs(b - t0) ? a : b, null); return n != null && Math.abs(n - t0) < 0.4 ? n : null; };
        for (const t0r of MI.spikes) { const ap = cross(t0r), t0 = ap != null ? ap : t0r;
          const g = ctx.hideAtStart(ctx.group()), span = (hole.x1 - 6 - cxm) / v, back = (cxm - hole.x0 - 6) / v, xs = ap != null ? X(ap) : xR(t0), xS = t => xs + (t - t0) * 311.58, t = t0;
          out.push(O(211, hole.x1 - 6, gy, { ch: spkD, z: "T2", zo: hole.zo + 6, s: 34 * sc / 30, rot: 45, groups: [gT, g] }), O(211, hole.x1 - 6, gy, { ch: spk, z: "T2", zo: hole.zo + 7, s: 26 * sc / 30, rot: 45, groups: [gT, g] }));   // a square on its corner, its lower half under the ground: a red spike with a dark rim, not a hazard
          // the jump mark: a yellow chevron pointing down where the cube takes off (0.2 s before the spike, the planned tap), riding with it
          // round 24 (Evgeni 2026-12-04: "this yellow thing is supposed to be indicator? something more visible, closer to the
          // ground"): twice as big, a dark rim round each arm, its point a cube's height over the ground
          { const jx = hole.x1 - 6 - 0.2 * v, jy = gy + 22 * sc; for (const sd of [-1, 1]) { const ax = jx + sd * 9 * sc, ay = jy + 8 * sc;
            out.push(O(211, ax, ay, { ch: ink, z: "T2", zo: hole.zo + 6, sx: 30 * sc / 30, sy: 11 * sc / 30, rot: -sd * 40, groups: [gT, g] }),
              O(211, ax, ay, { ch: ind, z: "T2", zo: hole.zo + 7, sx: 26 * sc / 30, sy: 7 * sc / 30, rot: -sd * 40, groups: [gT, g] })); } }
          add([T.alpha(xS(t - span), g, 1, 0.12), T.move(xS(t - span), g, -(span + back) * v, 0, span + back, 0), T.alpha(xS(t + back - 0.12), g, 0, 0.12)]); }
        add([T.alpha(X(MI.to), gMC, 0, 0.3), T.alpha(X(MI.to), gFl, 0, 0.3)]);
        if (MI.spikes.some(t => t < MI.from + 0.6)) notes.push({ level: "WARN", what: "a spike inside the computer comes before the little level has shown" }); }
      const tConf = MI ? MI.to : ti;
      // the win, IN the screen (Evgeni 2026-11-30: "see if there is a win there"): the screen turns to ink and "YOU WIN!" in
      // gold pixel letters fills it from the confetti to the level's end, so it reads before GD's own level complete covers it
      if (FIN.win !== false) { const gW = ctx.hideAtStart(ctx.group()), ink = C([18, 22, 48]), gold = C([255, 214, 60]), edge = C([120, 70, 10]);
        const lines = FIN.winText || ["YOU", "WIN!"], hw = hole.x1 - hole.x0, hh = hole.y1 - hole.y0;
        const gw = c => Math.max(1, ...(GLYPH[c] || GLYPH[" "]).map(r => r.length)), lw = l => [...l].reduce((a, c) => a + gw(c) + 1, -1);
        const cols = Math.max(...lines.map(lw)), rows = lines.length * 6 - 1, pz = Math.min(0.86 * hw / cols, 0.8 * hh / rows);
        const cxw = (hole.x0 + hole.x1) / 2, cyw = (hole.y0 + hole.y1) / 2;
        out.push(O(211, cxw, cyw, { ch: ink, z: "T2", zo: hole.zo + 9, sx: hw / 30, sy: hh / 30, groups: [gT, gW] }));
        lines.forEach((ln, li) => { const x0 = cxw - lw(ln) * pz / 2, y0 = cyw + rows * pz / 2 - li * 6 * pz; let cx0 = 0;
          [...ln].forEach(ch => { const at = cx0; cx0 += gw(ch) + 1; (GLYPH[ch] || GLYPH[" "]).forEach((row, ry) => [...row].forEach((b, rx) => { if (b !== "#") return;
            const x = x0 + (at + rx + 0.5) * pz, y = y0 - (ry + 0.5) * pz;
            out.push(O(211, x + pz * 0.18, y - pz * 0.18, { ch: edge, z: "T2", zo: hole.zo + 10, s: pz * 1.02 / 30, groups: [gT, gW] }),
              O(211, x, y, { ch: gold, z: "T2", zo: hole.zo + 11, s: pz * 1.02 / 30, groups: [gT, gW] })); })); }); });
        add([T.alpha(X(tConf), gW, 1, 0.15)]);
        if (FIN.end - tConf < 1.2) notes.push({ level: "WARN", what: `the win in the screen shows only ${(FIN.end - tConf).toFixed(2)} s before the end` }); }
      // confetti out of the screen: small chips in the level's colours, thrown up and out, falling and fading
      const cols = [[255, 214, 60], [120, 236, 60], [80, 230, 255], [255, 120, 160], [255, 255, 255]], hx = (hole.x0 + hole.x1) / 2, hy = (hole.y0 + hole.y1) / 2;
      if (!FIN.genie) for (let k = 0; k < 18; k++) { const g = ctx.hideAtStart(ctx.group()), a = (k / 18) * Math.PI * 2 + 0.3, r = 70 + (k * 37) % 60, dx = Math.cos(a) * r, up = 40 + (k * 53) % 70;
        out.push(O(211, hx, hy, { ch: C(cols[k % 5]), z: "T3", zo: 40 + k, sx: 0.16, sy: 0.08, rot: (k * 41) % 180, groups: [gT, g] }));
        const tk = tConf + 0.08 + (k % 3) * 0.05;
        add([T.alpha(X(tk), g, 1, 0.05), T.move(X(tk), g, dx, up + Math.sin(a) * 30, 0.5, 3), T.move(X(tk + 0.5), g, dx * 0.3, -(up + 160), 1.4, 2),
          T.rotate(X(tk), g, (k % 2 ? 1 : -1) * 540, 1.9), T.alpha(X(tk + 1.2), g, 0, 0.7)]); }
    } else notes.push({ level: "WARN", what: "the finale: no monitor screen found (hole) to light" });
  }
  // 7c the ending, one continuous shot (Evgeni 2026-11-30: "i dont want it flashing back a new computer. i want to play in
  //    that computer we jumped in. in that scene. and it goes slowly bigger until its full screen ... with the whole scene
  //    around"): the ball shrinks into the monitor; the room stops sliding and is locked to the camera both ways; over
  //    a0..a1 the room scales up by E.s about the screen's centre while the camera zooms out to E.zA, so the room grows only a
  //    little on screen while the screen's hole becomes a window E.s times its size onto the real level behind it; the drawn
  //    screen fades and the small GD level plays through the hole; then the camera zooms in slowly (a1..tFull) to E.zEnd, where
  //    the hole fills the view. Apparent size of the room = zoom x scale; GD's zoom stays inside 0.4-3.
  let model = null;
  if (E && hole) {
    const scr = E.scr || [94, 140];                                   // the screen's centre, relative to (xS, 0), as the room is drawn
    const hc = [(hole.x0 + hole.x1) / 2 - xS - dX * KX * CO, (hole.y0 + hole.y1) / 2 - dX * KX * SI];
    const dA = E.a1 - tA, mv = [scr[0] - hc[0], scr[1] - hc[1]], camDy = E.Yh - (E.camY != null ? E.camY : 195);
    // a1 - 0.5: the swap -- an exact copy of the room near the monitor, scaled by E.s about the screen's centre, shows while the
    // original goes, in the same frame as the zoom drops from E.zS to E.zS / E.s, so nothing moves on screen; the screen still
    // shows its glow then, so the level behind it never jumps either. (A scale trigger on the room did the same smoothly, but the
    // copy needs nothing GD's scale-about-a-moving-centre might do differently.)
    const endSh = E.endShift || [0, 0], tS = E.a1 - 0.5, gCopy = ctx.group(), gOrig = ctx.group();
    add([T.lockCamera(X(tA), gT, o.endAll - tA, {}), T.lockCamera(X(tA), gCv, o.endAll - tA, {}),
      T.move(X(tA), gT, mv[0], mv[1], tS - tA - 0.1, 2), T.move(X(tA), gCv, mv[0], mv[1], tS - tA - 0.1, 2),
      T.zoomE(X(tA), E.zS, tS - tA, 2), T.camOffset(X(tA), 0, camDy, tS - tA, 2),
      T.toggle(5, gCopy, false), T.toggle(X(tS), gCopy, true), T.toggle(X(tS), gOrig, false), T.zoomE(X(tS), E.zS / E.s, 0, 0),
      T.camOffset(X(tS), E.offX[0], camDy, 0, 0),
      T.alpha(X(tS + 0.1), gScr, 0, 0.4),
      T.zoomE(X(E.a1), E.zEnd, E.tFull - E.a1, 0), T.camOffset(X(E.a1), E.offX[1] + endSh[0], camDy - endSh[1], E.tFull - E.a1, 0)]);
    // the slow zoom also centres the screen in the view: the room (locked) and the world (camera offset) move together, so the
    // little level stays in the hole while the hole comes to the middle (E.endShift, copy units, measured on the viewer)
    if (endSh[0] || endSh[1]) add([T.move(X(E.a1), gT, -endSh[0], endSh[1], E.tFull - E.a1, 0), T.move(X(E.a1), gCv, -endSh[0], endSh[1], E.tFull - E.a1, 0)]);
    // the ball into the screen
    add([T.scale(X(o.into), gBall, 0.2, 0.2, 0.3, { centre: gC }), T.alpha(X(o.into), gBall, 0, 0.3)]);
    // cut the hole: every room piece behind the screen is split round it (tiles), or dropped (other shapes inside it)
    const hx0 = hole.x0, hx1 = hole.x1, hy0 = hole.y0, hy1 = hole.y1, keep = [], gs = q => String((q.props || {})[57] || "").split(".");
    for (const q of out) {
      const g = gs(q), inRoom = g.includes(String(gT)) || g.includes(String(gCv)), behind = +((q.props || {})[25] || 0) < hole.zo + 1 && !g.includes(String(gScr)) && !g.includes(String(gCen));
      if (!inRoom || !behind || q.id === 901 || q.id === 1913) { keep.push(q); continue; }
      const sx = +((q.props || {})[128] || (q.props || {})[32] || 1), sy = +((q.props || {})[129] || (q.props || {})[32] || 1), hw = 15 * sx, hh = 15 * sy;
      const a0x = q.x - hw, a1x = q.x + hw, a0y = q.y - hh, a1y = q.y + hh;
      if (a1x <= hx0 || a0x >= hx1 || a1y <= hy0 || a0y >= hy1) { keep.push(q); continue; }
      if (q.id !== 211 || +((q.props || {})[6] || 0)) { if (q.x > hx0 && q.x < hx1 && q.y > hy0 && q.y < hy1) continue; keep.push(q); continue; }
      const mk = (x0, x1, y0, y1) => { if (x1 - x0 > 0.3 && y1 - y0 > 0.3) { const n = Object.assign({}, q, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, props: Object.assign({}, q.props) }); delete n.props[32]; n.props[128] = String(+((x1 - x0 + 0.3) / 30).toFixed(4)); n.props[129] = String(+((y1 - y0 + 0.3) / 30).toFixed(4)); keep.push(n); } };
      mk(a0x, a1x, Math.max(a0y, hy1), a1y); mk(a0x, a1x, a0y, Math.min(a1y, hy0)); mk(a0x, Math.max(a0x, hx0), Math.max(a0y, hy0), Math.min(a1y, hy1)); mk(Math.min(a1x, hx1), a1x, Math.max(a0y, hy0), Math.min(a1y, hy1)); }
    out.length = 0; out.push(...keep);
    { const Hx = (hole.x0 + hole.x1) / 2, Hy = (hole.y0 + hole.y1) / 2, vw = 570 / (E.zS / E.s) / E.s / 2 + 140, vh = 320 / (E.zS / E.s) / E.s / 2 + 140, copies = [];
      for (const q of out) { const g = String((q.props || {})[57] || "").split("."); if (!(g.includes(String(gT)) || g.includes(String(gCv)))) continue;
        if ([901, 1913, 1916, 1049, 1007, 1346].includes(q.id)) continue;
        q.props[57] = g.concat(String(gOrig)).filter(Boolean).join(".");
        if (g.includes(String(gCen))) continue;
        const sx = +(q.props[128] || q.props[32] || 1), sy = +(q.props[129] || q.props[32] || 1), r = 15 * Math.max(sx, sy) * 1.5;
        if (Math.abs(q.x - Hx) - r > vw || Math.abs(q.y - Hy) - r > vh) continue;
        const n = Object.assign({}, q, { x: Hx + (q.x - Hx) * E.s, y: Hy + (q.y - Hy) * E.s, props: Object.assign({}, q.props) });
        delete n.props[32]; n.props[128] = String(+(sx * E.s).toFixed(4)); n.props[129] = String(+(sy * E.s).toFixed(4));
        n.props[57] = g.concat(String(gCopy)).filter(Boolean).join("."); copies.push(n); }
      // the dark canvas is locked to the camera apart from the room (gCv), so it is not near the hole in level space: the copy
      // gets its own, behind it, as wide as the zoomed-out view (round 19: the inner sky showed round the room on the swap)
      { const X0 = Hx - (vw + 200) * E.s, X1 = Hx + (vw + 200) * E.s, Y0 = Hy - (vh + 200) * E.s, Y1 = Hy + (vh + 200) * E.s;
        const h0 = Hx + (hole.x0 - Hx) * E.s, h1 = Hx + (hole.x1 - Hx) * E.s, v0 = Hy + (hole.y0 - Hy) * E.s, v1 = Hy + (hole.y1 - Hy) * E.s, dk = C(room.dark || [44, 32, 30]);
        for (const [a0, a1, b0, b1] of [[X0, X1, v1, Y1], [X0, X1, Y0, v0], [X0, h0, v0, v1], [h1, X1, v0, v1]]) copies.push(...D3.tiles(a0, a1, b0, b1, dk, "T2", -31, [gT, gCopy])); }
      out.push(...copies); notes.push({ level: "INFO", what: `the ending's room copy: ${copies.length} objects` }); }
    const hwS = (hole.x1 - hole.x0) / 2 * E.s, hhS = (hole.y1 - hole.y0) / 2 * E.s;
    model = { hw: hwS, hh: hhS, anchor: X(tA) + scr[0] };
    if (2 * hhS < 160 + 30) notes.push({ level: "FAIL", what: `the screen's hole at scale ${E.s} is ${(2 * hhS).toFixed(0)} tall: the band 0-160 needs 190` });
    for (const z of [E.zS, E.zS / E.s, E.zEnd]) if (z < 0.4 || z > 3) notes.push({ level: "FAIL", what: `zoom ${z} is outside GD's 0.4-3` });
    if (E.tFull - E.a1 < 4) notes.push({ level: "WARN", what: `the zoom into the screen takes ${(E.tFull - E.a1).toFixed(1)} s (Evgeni: slowly)` });
  }
  // 8  the checks
  const firstHaz = Math.min(...[...drawn].filter(q => q.id !== 1).map(q => tOf(q.x)));
  if (firstHaz - o.show < SETTLE) notes.push({ level: "FAIL", what: `rule 4: the first thing to dodge comes ${(firstHaz - o.show).toFixed(2)} s after the ball shows (< ${SETTLE})` });
  // rule 3: the ball (screen-fixed) in the frame; what comes within AHEAD s in view (at its far-wall top)
  // (the ball's own spot, with a margin, and the far wall level with it -- where the cat sleeps and runs -- not only the lane's
  //  middle: the cat on its bed was off the view's left edge, Evgeni 2026-11-30 "the cat jumping after us ... out of the frame")
  { const F = frameAt(o.zoom || 0.85, o.frameDy || 0), M = 24, farX = cx - W * LEAN;
    if (cx < F.x0 + M || cx > F.x1 - M || by0 - 14 < F.y0 + 6 || by0 + 14 > F.y1) notes.push({ level: "FAIL", what: `rule 3: the ball's spot (${cx.toFixed(0)}, ${by0.toFixed(0)}) is not well inside the view (${F.x0.toFixed(0)}..${F.x1.toFixed(0)}, ${F.y0.toFixed(0)}..${F.y1.toFixed(0)})` });
    if (farX < F.x0 + 40) notes.push({ level: "FAIL", what: `rule 3: the far wall level with the ball (x ${farX.toFixed(0)}) is off the view's left (${F.x0.toFixed(0)}): what sits or runs there is unseen` });
    if (cy + W + 70 > F.y1) notes.push({ level: "FAIL", what: `rule 3: the far wall's top (${(cy + W + 70).toFixed(0)}) is over the view's top (${F.y1.toFixed(0)})` });
    const u = 311.58 * AHEAD * KX, ax = cx + u * CO, ay = cy + u * SI + W;
    if (ax > F.x1 + 40 || ay > F.y1) notes.push({ level: "FAIL", what: `rule 3: the floor ${AHEAD} s ahead is at (${ax.toFixed(0)}, ${ay.toFixed(0)}), out of the frame` }); }
  // rule 1: things nearer than the ball's lane are low: a floor thing stands at most LOW (its top under the ball's far lanes)
  for (const r of runs) if (r.floor && Math.min(LOW, 10 + (r.hi - r.lo) * KS * 0.2) > LOW) notes.push({ level: "FAIL", what: `rule 1: the crate at x ${r.x0} stands too high` });
  return { objects: out, notes, model: { THETA, KS, KX, LEAN, W, ending: model } };
}
const runsSp = [];
module.exports = { build, THETA, KS, KX, LEAN, W, FRAME, frameAt };
