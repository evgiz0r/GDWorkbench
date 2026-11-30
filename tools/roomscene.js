// tools/roomscene.js -- part 3 of the 3D story level (GDLM 90; DEPTH3D.md "The story level"): out of the TV as the ball, on the
// floor of the room, seen side-on (Evgeni 2026-11-29: "the ball, we are on the ground of the room, and we play between objects
// (shoes, the cat again, socks) ... off the walls, the sofa and we slowly play into a room with a computer and the ball in the
// end jumps into the computer, and we see something like our signature and 'the end'").
//
//   const R = require("./roomscene.js");
//   R.build(ctx, { xOfT, objects, ...spec.room }) -> { objects, notes }
// spec.room (seconds of level time): tv [t0, t1] (the room's TV the ball comes out of), show (s: the ball appears), shelf
// [t0, t1] (the wall shelf the ball rolls under: the band's roof), shoes [t] (two floor spikes each), socks [t] (a ceiling spike
// each), cat t (a sleeping cat: three floor spikes and one over the middle), sofa [t0, t1] (arms rows 0-3, the seat rows 0-2),
// remote t (a spike on the seat), door t (into the study), lamp t (a hanging desk lamp: a ceiling spike), desk [t0, t1] (rows 0-2),
// monitor t (the ball goes into it), end t (the level's last object).
// Every gameplay object of the part is hidden (alpha 0) under its drawing: the shoe IS the hazard, the sofa IS the block. The
// rules (check(), printed by the scene): each drawing covers its hitbox, and nothing is drawn where the ball plays that is not
// gameplay.
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), D3 = require("./depth3d.js");
const T = FX.T, O = (id, x, y, o) => K.obj(id, x, y, o), V = 311.58;

function build(ctx, o) {
  const out = [], add = a => { for (const x of a) out.push(x); }, notes = [], X = o.xOfT;
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  // a rectangle of 211 pieces, none over 84 units (GD culls an object by its centre)
  const box = (x0, x1, y0, y1, ch, z, zo, groups) => { const r = [], nx = Math.max(1, Math.ceil((x1 - x0) / 84)), ny = Math.max(1, Math.ceil((y1 - y0) / 84)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) r.push(O(211, x0 + w * (i + 0.5), y0 + h * (j + 0.5), { ch, z, zo, sx: (w + 0.6) / 30, sy: (h + 0.6) / 30, groups })); return r; };
  const disk = (x, y, r, ch, z, zo, groups, sx = 1, sy = 1) => O(497, x, y, { ch, z, zo, sx: r / 30 * 2 * sx, sy: r / 30 * 2 * sy, groups });
  const x0 = X(o.tv[0]) - 300, xE = X(o.end) + 700;
  // the room is world-placed ahead of the TV part, so it would show through the screen view: every drawing of it waits in
  // gRoom (hidden) until the white cut out of the TV (o.cut)
  const gRoom = ctx.hideAtStart(ctx.group()), TRIG = new Set([901, 1007, 899, 1913, 1612, 1613, 1006, 1268, 1347]);

  // 0  hide the part's gameplay: every object from the TV to the end (blocks, spikes, portals, the teleports) under alpha 0
  const gHide = ctx.hideAtStart(ctx.group());
  for (const q of o.objects) if (q.x >= X(o.tv[0]) - 120 && q.x <= xE && q.id !== 914) { q.props = q.props || {}; q.props[57] = [q.props[57], gHide].filter(Boolean).join("."); }

  // 1  the room: wallpaper (the background colour + stripes), a skirting board, floorboards under the band's floor
  const wall = [232, 206, 170], study = [178, 198, 216];
  add([T.colour(X(o.tv[0]) - 60, 1000, wall, 0)]);
  const stripe = C([224, 196, 158]), stripe2 = C([168, 190, 210]), skirt = C([246, 240, 228]), board = C([150, 96, 56]), board2 = C([132, 82, 46]), seam = C([88, 52, 28]);
  // the wall itself: flat tiles over the sky (GD's background art would show its blobs through the paper otherwise)
  add(D3.tiles(x0, X(o.door) + 30, 12, 330, C(wall), "B4", 0)); add(D3.tiles(X(o.door) + 30, xE, 12, 330, C(study), "B4", 0));
  for (let x = x0; x < xE; x += 48) { const inStudy = x > X(o.door); add(box(x, x + 7, 12, 300, inStudy ? stripe2 : stripe, "B2", 1)); }
  add(box(x0, xE, 0, 12, skirt, "B1", 3));
  for (let x = x0, k = 0; x < xE; x += 150, k++) { add(box(x, x + 150, -70, 0, k % 2 ? board : board2, "B1", 2)); add(box(x + 148, x + 152, -70, 0, seam, "B1", 3)); }
  // a window and a picture frame on the living-room wall, a poster in the study
  { const xw = X(o.cat) - 40, glass = C([170, 214, 246]), frame = C([250, 250, 248]);
    add(box(xw - 70, xw + 70, 70, 190, frame, "B2", 2)); add(box(xw - 62, xw + 62, 78, 182, glass, "B2", 3)); add(box(xw - 3, xw + 3, 78, 182, frame, "B2", 4)); add(box(xw - 62, xw + 62, 127, 133, frame, "B2", 4));
    const xp = X(o.shoes[1]) + 30, pf = C([120, 78, 44]), pic = C([110, 160, 120]), sun = C([250, 220, 120]);
    add(box(xp - 34, xp + 34, 96, 160, pf, "B2", 2)); add(box(xp - 28, xp + 28, 102, 154, pic, "B2", 3)); add([disk(xp + 12, 140, 7, sun, "B2", 4)]); }

  // 2  the wall shelf along the band's roof (the ball rolls on its underside), books on top
  const plank = C([120, 78, 44]), plankD = C([92, 58, 30]), bookC = [C([200, 70, 60]), C([70, 120, 190]), C([230, 190, 80]), C([90, 160, 110]), C([150, 90, 160])];
  for (const [a, b] of o.shelves) { const xa = X(a), xb = X(b);
    add(box(xa, xb, 240, 254, plank, "T1", 5)); add(box(xa, xb, 238, 242, plankD, "T1", 6));
    for (let x = xa + 8, k = 0; x < xb - 16; k++) { const w = 9 + (k * 7) % 8, h = 24 + (k * 13) % 18; if ((k * 5) % 11 === 3) { x += 18; continue; }
      add(box(x, x + w, 254, 254 + h, bookC[k % 5], "T1", 4)); x += w + 1; } }

  // 3  the room's TV the ball comes out of: standing on the floor, static on its screen, a flash as the ball leaves
  { const xa = X(o.tv[0]), xb = X(o.tv[1]), body = C([40, 40, 46]), scr = C([150, 156, 170]), lite = C([226, 228, 236]), gS = ctx.hideAtStart(ctx.group());
    add(box(xa, xb, 30, 170, body, "T1", 2)); add(box((xa + xb) / 2 - 20, (xa + xb) / 2 + 20, 0, 30, body, "T1", 2));
    add(box(xa + 10, xb - 10, 40, 160, scr, "T1", 3));
    for (let y = 44, k = 0; y < 156; y += 9, k++) add(box(xa + 12, xb - 12, y, y + 4, lite, "T1", 4, [gS]));
    for (let k = 0; k < 8; k++) add([T.alpha(X(o.cut + k * 0.12), gS, k % 2 ? 1 : 0.2, 0)]);
    const gF = ctx.hideAtStart(ctx.group()), white = C([255, 255, 255]);
    add(box(xa + 10, xb - 10, 40, 160, white, "T1", 5, [gF]));
    add([T.alpha(X(o.show - 0.08), gF, 1, 0.05), T.alpha(X(o.show + 0.05), gF, 0, 0.25), T.showPlayer(X(o.show))]); }

  // 3b out of the TV (Evgeni 2026-11-30: "from the tv the flew out and became a ball, and it would transition somehow (not even
  //    instantly, through some 0.5-1s time where we move what we need where we need for the next section"): the ship (drawn)
  //    flies out of the room TV's screen on an arc, spinning, and turns into the ball on the floor where the real ball shows
  //    (o.show); meanwhile the room fades in and rises into place (3c below)
  { const xa = X(o.tv[0]), xb = X(o.tv[1]), sx = (xa + xb) / 2, sy = 100, t0 = o.cut + 0.04, d = Math.max(0.3, o.show - t0), ex = X(o.show), ey = 15;
    const gM = ctx.hideAtStart(ctx.group()), gShip = ctx.group(), gBall = ctx.hideAtStart(ctx.group()), gC = ctx.group();
    const grn = C([120, 236, 60]), dk = C([40, 120, 30]), cyan = C([80, 230, 255]), blk = C([20, 30, 20]);
    add(box(sx - 20, sx + 16, sy - 5, sy + 5, grn, "T2", 30, [gM, gShip])); add(box(sx + 16, sx + 24, sy - 3, sy + 3, grn, "T2", 30, [gM, gShip]));
    add(box(sx - 16, sx + 12, sy - 2, sy + 2, cyan, "T2", 31, [gM, gShip])); add(box(sx - 8, sx + 4, sy + 5, sy + 15, grn, "T2", 31, [gM, gShip]));
    add(box(sx - 5, sx + 1, sy + 7, sy + 13, blk, "T2", 32, [gM, gShip]));
    add([disk(sx, sy, 15, blk, "T2", 33, [gM, gBall]), disk(sx, sy, 13, grn, "T2", 34, [gM, gBall]), disk(sx, sy, 7, dk, "T2", 35, [gM, gBall]), disk(sx, sy, 4, cyan, "T2", 36, [gM, gBall, gC])]);
    const h = d / 2;
    add([T.alpha(X(t0), gM, 1, 0), T.move(X(t0), gM, (ex - sx) * 0.5, 45, h, 2), T.move(X(t0 + h), gM, (ex - sx) * 0.5, ey - sy - 45, h, 1),
      T.rotate(X(t0), gM, 540, d, { centre: gC }), T.alpha(X(t0 + h * 0.8), gShip, 0, h * 0.8), T.alpha(X(t0 + h * 0.8), gBall, 1, h * 0.8),
      T.alpha(X(o.show), gM, 0, 0)]);
    if (d < 0.4 || d > 1.2) notes.push({ level: "WARN", what: `fly-out takes ${d.toFixed(2)} s (Evgeni: 0.5-1 s)` }); }

  // 4  the hazards, each drawn over its spikes
  const sole = C([56, 56, 66]), shoeW = C([244, 244, 248]), shoeR = C([220, 64, 60]), lace = C([60, 60, 70]);
  for (const t of o.shoes) { const xa = X(t) - 8, xb = xa + 70;          // a sneaker, toe to the left, over two spikes
    add(box(xa - 4, xb + 2, 0, 7, sole, "T1", 6));
    add(D3.poly([[xa - 4, 7], [xb + 2, 7], [xb + 2, 34], [xb - 14, 38], [xa + 30, 24], [xa + 6, 20], [xa - 4, 14]], shoeW, "T1", 7));
    add(D3.poly([[xb - 22, 7], [xb + 2, 7], [xb + 2, 34], [xb - 14, 38], [xb - 24, 30]], shoeR, "T1", 8));
    for (let k = 0; k < 3; k++) add(box(xa + 24 + k * 8, xa + 28 + k * 8, 20 + k * 3, 30 + k * 3, lace, "T1", 9)); }
  const sockB = C([80, 140, 214]), sockW = C([246, 246, 250]), sockR = C([226, 80, 76]), peg = C([200, 170, 120]);
  for (const t of o.socks) { const xc = X(t) + 15;                        // a sock hung from the shelf by a peg, toe down
    add(box(xc - 9, xc + 9, 210, 240, sockB, "T1", 7)); add(box(xc - 9, xc + 9, 224, 230, sockW, "T1", 8));
    add(D3.poly([[xc - 9, 214], [xc + 9, 214], [xc + 4, 204], [xc - 18, 204], [xc - 18, 212]], sockR, "T1", 8));
    add(box(xc - 3, xc + 3, 236, 246, peg, "T1", 9)); }
  { const xc = X(o.cat) + 45, fur = C([124, 124, 138]), furD = C([84, 84, 98]), ear = C([226, 150, 160]), z = C([60, 60, 80]), gZ = ctx.group();   // the cat, asleep
    add([disk(xc, 22, 24, fur, "T1", 6, null, 1.9, 0.95)]);
    add([disk(xc - 38, 30, 16, furD, "T1", 7), disk(xc - 38, 30, 14, fur, "T1", 7)]); add([disk(xc - 44, 24, 2.5, ear, "T1", 9)]);
    add(D3.poly([[xc - 50, 40], [xc - 44, 56], [xc - 38, 42]], furD, "T1", 8)); add(D3.poly([[xc - 36, 42], [xc - 28, 56], [xc - 24, 40]], furD, "T1", 8));
    add(D3.poly([[xc - 47, 43], [xc - 44, 51], [xc - 40, 43]], ear, "T1", 9));
    add(box(xc - 46, xc - 40, 28, 30, furD, "T1", 9)); add(box(xc - 36, xc - 30, 28, 30, furD, "T1", 9));
    add(D3.poly([[xc + 40, 12], [xc + 62, 30], [xc + 58, 34], [xc + 36, 18]], furD, "T1", 5));   // the tail
    add([K.text(xc - 20, 78, "z", 0.5, { ch: z, z: "T1", zo: 9, groups: [gZ] }), K.text(xc - 6, 96, "z", 0.7, { ch: z, z: "T1", zo: 9, groups: [gZ] })]);
    add([T.move(X(o.cat - 2.2), gZ, 0, 10, 1.1, 0), T.move(X(o.cat - 1.1), gZ, 0, -10, 1.1, 0)]); }
  const cushion = C([46, 138, 140]), cushionD = C([30, 104, 108]), sofaBack = C([36, 112, 116]), leg = C([60, 40, 24]);
  { const xa = X(o.sofa[0]), xb = X(o.sofa[1]);                          // the sofa: arms as high as the arm blocks, the seat cushions
    add(box(xa + 24, xb - 24, 90, 150, sofaBack, "B1", 6));              // its back, behind (darker, low: never a wall)
    for (let x = xa + 40; x < xb - 30; x += 70) add([disk(x, 150, 16, sofaBack, "B1", 6, null, 1.6, 0.7)]);
    add(box(xa, xa + 30, 6, 112, cushionD, "T1", 6)); add(box(xb - 30, xb, 6, 112, cushionD, "T1", 6));
    add([disk(xa + 15, 112, 15, cushion, "T1", 7, null, 1, 0.55), disk(xb - 15, 112, 15, cushion, "T1", 7, null, 1, 0.55)]);
    add(box(xa + 30, xb - 30, 6, 64, cushionD, "T1", 5));
    const n = Math.max(2, Math.round((xb - xa - 60) / 80)), w = (xb - xa - 60) / n;
    for (let k = 0; k < n; k++) add(box(xa + 30 + k * w + 2, xa + 30 + (k + 1) * w - 2, 64, 90, cushion, "T1", 6));
    for (const x of [xa + 6, xb - 14]) add(box(x, x + 8, 0, 6, leg, "T1", 6));
    const xr = X(o.remote) + 15, rem = C([36, 36, 42]), btn = C([230, 70, 60]);   // the remote on the seat
    add(box(xr - 12, xr + 12, 90, 100, rem, "T1", 8)); add([disk(xr - 5, 100, 2.5, btn, "T1", 9), disk(xr + 3, 100, 2, C([90, 200, 120]), "T1", 9)]); }
  // 5  into the study: a door frame round the band, the wall's colour turns
  { const xd = X(o.door), frame = C([246, 240, 226]);
    add(box(xd - 16, xd, 0, 280, frame, "B1", 6)); add(box(xd + 60, xd + 76, 0, 280, frame, "B1", 6));
    add([T.colour(xd, 1000, study, 0.6)]); }
  // 6  the desk and the computer: the desk is the block, the lamp hangs from the shelf, the ball goes into the monitor
  const wood = C([156, 104, 60]), woodD = C([118, 76, 40]), mon = C([34, 34, 40]), glow = C([90, 170, 240]), glow2 = C([150, 210, 255]), lampC = C([250, 210, 90]);
  { const xa = X(o.desk[0]), xb = X(o.desk[1]);
    add(box(xa, xb, 78, 90, wood, "T1", 6)); add(box(xa, xa + 70, 0, 78, woodD, "T1", 5)); add(box(xb - 14, xb, 0, 78, woodD, "T1", 5));
    for (let k = 0; k < 2; k++) add(box(xa + 8, xa + 62, 14 + k * 30, 16 + k * 30, wood, "T1", 6));
    const xm = X(o.monitor);
    add(box(xm - 4, xm + 4, 90, 112, mon, "T1", 6)); add(box(xm - 20, xm + 20, 90, 96, mon, "T1", 6));
    add(box(xm - 60, xm + 60, 112, 200, mon, "T1", 6)); add(box(xm - 54, xm + 54, 118, 194, glow, "T1", 7));
    add([K.text(xm, 156, "GD", 0.8, { ch: glow2, z: "T1", zo: 8 })]);
    add(box(xm - 90, xm - 40, 90, 96, mon, "T1", 6));                     // the keyboard
    if (o.mouse) { const xq = X(o.mouse) + 15, mc = C([210, 212, 222]); add(box(xq - 14, xq + 14, 90, 94, C([60, 60, 70]), "T1", 6)); add([disk(xq, 97, 8, mc, "T1", 7, null, 1, 0.6)]); }   // the mouse (the pad that throws the ball in)
    const xl = X(o.lamp) + 15;                                            // the lamp hanging from the shelf
    add(box(xl - 1, xl + 1, 222, 240, lampC, "T1", 6)); add(D3.poly([[xl - 16, 210], [xl + 16, 210], [xl + 6, 224], [xl - 6, 224]], lampC, "T1", 7)); }
  // 7  the end: the ball goes into the screen; a flash, then the monitor's screen fills the view with THE END (the signature
  //    comes over it in the last 5 s by itself)
  { const xm = X(o.monitor), tIn = o.into, gT = ctx.hideAtStart(ctx.group()), gW = ctx.hideAtStart(ctx.group()), white = C([240, 250, 255]);
    const deep = C([20, 34, 70]), title = C([250, 250, 255]), sub = C([150, 200, 255]);
    // the screen lights up as the ball goes in (and the ball is gone into it)
    add(box(xm - 54, xm + 54, 118, 194, white, "T1", 9, [gW]));
    add([T.alpha(X(tIn - 0.06), gW, 1, 0.06), T.hidePlayer(X(tIn))]);
    // then the whole screen shuts down (tools/storyfx.js sceneCut): in the dark the room goes, the end screen comes
    const xF = X(tIn);
    add(D3.tiles(xF - 400, xF + 700, -200, 500, deep, "B2", 80, [gT]));
    add([K.text(xF + 80, 150, "THE END", 1.4, { ch: title, z: "B2", zo: 82, groups: [gT] }), K.text(xF + 80, 112, "thanks for playing", 0.55, { ch: sub, z: "B2", zo: 82, groups: [gT] })]);
    add([T.lockCamera(xF, gT, o.end - tIn + 2)]);
    add(require("./storyfx.js").sceneCut(ctx, { t: tIn + 0.3, fade: 0.25, hold: 0.3, lift: 0.5, out: [gRoom, gW], in: [gT], keepPlayer: true }));
    void xm; }
  // the level's last object (its end): a hidden piece of deco
  add([O(211, X(o.end), 120, { ch: C([0, 0, 0]), z: "B4", zo: 0, s: 0.1, groups: [gHide] })]);
  // (the drawings with no group of their own go in gRoom; the ones with one -- static, flashes, the end screen -- are hidden
  // by it already)
  for (const q of out) if (!TRIG.has(q.id) && !(q.props && q.props[57])) q.props[57] = String(gRoom);
  // 3c the room arranges itself while the ship flies out: it fades in and rises the last 40 units into place
  add([T.move(X(o.cut) - 2, gRoom, 0, -40, 0, 0), T.alpha(X(o.cut), gRoom, 1, 0.3), T.move(X(o.cut), gRoom, 0, 40, Math.max(0.3, o.show - o.cut), 2)]);
  return { objects: out, notes };
}
module.exports = { build };
