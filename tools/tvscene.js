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
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  // the hole centred on the zoomed view: GD zooms round the screen's centre, which sits 0.14 of a 1x view (569) right of the
  // player (the camera keeps the player 0.36 in), so at zoom 0.7 the view is xOn + 79.5 +- 406 -> 33 units of bezel each side
  const [ix0, ix1, iy0, iy1] = o.inner || [-294, 453, -42, 342];
  const xOn = xOfT(o.on), dur = o.off - o.on;
  // 1  the flash: white over everything, locked to the camera, up in 0.1 s, down over 0.35 s
  { const g = ctx.hideAtStart(ctx.group()), xF = xOfT(o.flash - 0.15), white = C([255, 255, 255]);
    add(D3.tiles(xF - 900, xF + 1300, -500, 800, white, "T3", 60, [g]));
    add([T.lockCamera(xF, g, 1.2), T.alpha(xOfT(o.flash), g, 1, 0.1), T.alpha(xOfT(o.on + 0.05), g, 0, 0.35)]); }
  // 2  the TV round the screen: a dark plastic bezel with a lighter inner lip, a standby light, locked to the camera
  const gB = ctx.hideAtStart(ctx.group()), plastic = C([34, 34, 40]), lip = C([70, 72, 84]), led = C([255, 60, 40]);
  const R = (x0, x1, y0, y1, ch, zo) => D3.tiles(xOn + x0, xOn + x1, y0, y1, ch, "T3", zo, [gB]);
  add(R(ix0 - 340, ix0, iy0 - 400, iy1 + 400, plastic, 50)); add(R(ix1, ix1 + 340, iy0 - 400, iy1 + 400, plastic, 50));
  add(R(ix0, ix1, iy1, iy1 + 400, plastic, 50)); add(R(ix0, ix1, iy0 - 400, iy0, plastic, 50));
  for (const [a, b, c, d] of [[ix0 - 4, ix1 + 4, iy0 - 4, iy0], [ix0 - 4, ix1 + 4, iy1, iy1 + 4], [ix0 - 4, ix0, iy0, iy1], [ix1, ix1 + 4, iy0, iy1]])
    add([O(211, xOn + (a + b) / 2, (c + d) / 2, { ch: lip, z: "T3", zo: 51, sx: (b - a) / 30, sy: (d - c) / 30, groups: [gB] })]);
  add([O(497, xOn + ix1 - 6, iy0 - 14, { ch: led, z: "T3", zo: 52, s: 0.12, groups: [gB] })]);
  add([T.lockCamera(xOn, gB, dur + 0.5, { y: false }), T.alpha(xOn, gB, 1, 0)]);
  // the zoom: the screen view, then the push in
  add([T.zoomE(xOn, o.zoom || 0.7, 0)]);
  if (o.push) add([T.zoomE(xOfT(o.push[0]), o.push[2], o.push[1] - o.push[0], 2)]);
  // 3  the sky, then the channel switch to the desert
  add([T.colour(xOn, 1000, o.sky || [118, 178, 244], 0)]);
  // 4  the clouds: the real blocks there hidden, each drawn as a cloud puff over its square (never past it into the open
  //    corridor by more than a few units: the cloud IS the block), the floor and the roof of the band a cloud bank
  const white = C([250, 252, 255]), shade = C([214, 226, 244]), gHide = ctx.hideAtStart(ctx.group());
  const inT = (q, a, b) => q.x >= xOfT(a) && q.x <= xOfT(b);
  const isMach = q => [12, 13, 47, 111, 660, 745, 1331, 1933, 10, 11, 200, 201, 202, 203, 1334, 2902, 2064].includes(q.id);
  for (const q of o.objects) if (inT(q, o.flash - 0.3, o.off + 0.5) && (q.id === 1 || isMach(q) || (q.id === 98 && q.props && q.props[57]))) {
    q.props = q.props || {}; q.props[57] = [q.props[57], gHide].filter(Boolean).join(".");
    if (q.id === 1 && inT(q, o.clouds[0], o.clouds[1])) {
      add([O(497, q.x, q.y, { ch: white, z: "T1", zo: 5, s: 1.05 }), O(497, q.x - 6, q.y - 5, { ch: shade, z: "T1", zo: 4, s: 0.95 })]);
    }
  }
  // the cloud banks under and over the band (world-placed: they scroll), and a few far clouds
  // (their own group, gone as the channel switches: the desert never shows a leftover cloud)
  const gBank = ctx.group();
  for (let x = xOfT(o.on) - 300; x < xOfT(o.channel) + 600; x += 22) {
    const k = Math.sin(x * 0.07) * 6;
    add([O(497, x, -28 + k, { ch: white, z: "B1", zo: 2, s: 1.3, groups: [gBank] }), O(497, x + 11, 330 - k, { ch: white, z: "B1", zo: 2, s: 1.3, groups: [gBank] })]);
  }
  const far = C([200, 222, 250]);
  for (let x = xOfT(o.on), i = 0; x < xOfT(o.channel) + 600; x += 170, i++) { const y = 70 + (i * 53) % 170;
    for (const d of [-20, 0, 20]) add([O(497, x + d, y + (d ? -6 : 0), { ch: far, z: "B2", zo: 1, s: d ? 0.9 : 1.2, groups: [gBank] })]); }
  add([T.alpha(xOfT(o.channel + 0.15), gBank, 0, 0)]);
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
  const gD = ctx.hideAtStart(ctx.group());
  { const xc = xOfT(o.channel);
    add([O(497, xc + ix1 - 120, 250, { ch: sun, z: "B3", zo: 1, s: 2.4, groups: [gD] })]);
    for (let k = 0; k < 6; k++) { const x0 = xc + ix0 + 40 + k * 130, w = 70 + (k * 37) % 50, h = 40 + (k * 29) % 45;
      add(D3.poly([[x0, 0], [x0 + w, 0], [x0 + w - 14, h], [x0 + 14, h]], mesa, "B2", 2, [gD])); }
    add([T.lockCamera(xc - 30, gD, o.off - o.channel + 0.3, { y: false }), T.alpha(xOfT(o.channel + 0.15), gD, 1, 0)]); }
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
  if (o.hit) { const xh = xOfT(o.hit.t), yA = o.yAt ? o.yAt(o.hit.t - 0.9) : 150, yh = o.yAt ? o.yAt(o.hit.t) : 150, g = ctx.hideAtStart(ctx.group()), L = 70, cx = xh + 760, cy = yA;
    add(D3.poly([[cx - L, cy], [cx - L + 16, cy + 15], [cx + L - 10, cy + 15], [cx + L, cy + 6], [cx + L, cy - 10], [cx - L + 16, cy - 15]], hull, "T3", 30, [g]));
    add(D3.poly([[cx + L - 22, cy + 8], [cx + L - 2, cy + 40], [cx + L + 6, cy + 40], [cx + L, cy + 6]], red, "T3", 31, [g]));
    add(D3.poly([[cx - 10, cy - 3], [cx + 30, cy - 3], [cx + 46, cy - 22], [cx + 32, cy - 22]], wing, "T3", 32, [g]));
    const tA = o.hit.t - 0.9, speed = (760 - L - xOfT(o.hit.t) + xOfT(tA)) / 0.9;
    add([T.alpha(xOfT(tA), g, 1, 0.05), T.move(xOfT(tA), g, -(760 - L + (xOfT(o.hit.t) - xOfT(tA))) , 0, 0.9, 0), T.lockPlayer(xOfT(tA), g, 0.95, { x: false, y: true })]); void speed;
    // the burst: orange and white shards out from the player
    const fire = C([255, 150, 40]);
    for (let k = 0; k < 10; k++) { const gk = ctx.hideAtStart(ctx.group()), a = k * 0.63, s = 6 + (k % 3) * 3;
      add(D3.poly([[xh, yh + s], [xh + s, yh - s * 0.6], [xh - s, yh - s * 0.6]], k % 2 ? fire : white, "T3", 33, [gk]));
      add([T.alpha(xOfT(o.hit.t), gk, 1, 0), T.move(xOfT(o.hit.t), gk, Math.cos(a) * 70, Math.sin(a) * 70, 0.35, 3), T.alpha(xOfT(o.hit.t + 0.2), gk, 0, 0.2)]); }
    add([T.hidePlayer(xOfT(o.hit.t)), T.alpha(xOfT(o.hit.t + 0.05), g, 0, 0.1)]);
  }
  // 9  out of the TV (o.off): a white cut, the bezel, the desert and its dunes gone, the zoom back to 1 -- the room (part 3,
  //    tools/roomscene.js) is behind it
  { const xo = xOfT(o.off), g = ctx.hideAtStart(ctx.group()), whiteC = C([255, 255, 255]), xF = xOfT(o.off - 0.12);
    add(D3.tiles(xF - 900, xF + 1300, -500, 800, whiteC, "T3", 60, [g]));
    add([T.lockCamera(xF, g, 0.6), T.alpha(xF, g, 1, 0.08), T.alpha(xOfT(o.off + 0.05), g, 0, 0.3),
      T.alpha(xo, gB, 0, 0), T.alpha(xo, gD, 0, 0), T.alpha(xo, gDune, 0, 0), T.zoomE(xo, 1, 0)]); }
  add([T.showPlayer(xOn)]);
  return { objects: out, notes };
}
// when a plane starting to move at x-trigger xs (player there at t0) meets the player: the player at xOfT(t), the nose at
// nose - speed (t - t0)
function tMeet(xOfT, xs, nose, speed, t0) { for (let t = t0; t < t0 + 20; t += 0.01) if (xOfT(t) >= nose - speed * (t - t0)) return t; return t0 + 20; }
// when its nose first comes inside the screen's right edge (player + ix1)
function tSeen(xOfT, nose, speed, t0, ix1) { for (let t = t0 - 10; t < t0 + 20; t += 0.01) { const n = t < t0 ? nose : nose - speed * (t - t0); if (n <= xOfT(t) + ix1) return t; } return t0; }

module.exports = { build, PLANE_LEAD };
