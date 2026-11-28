// Scene: the player's cube HOLDS something (Evgeni 2026-11-28: "can we also make our own cube different ingame, like holding
// a sword, or a flashlight"). Pure deco locked to the player (tools/effects.js T.lockPlayer, x and y) for a limited window,
// faded in and out; it never covers a hazard (small, beside the cube) and has no hitbox. Spec key "held":
//   { sword: [t0, t1], flashlight: [t0, t1], dark: [r,g,b] bg, darkGround: [r,g,b], bg, ground (to restore), spikeX: [unit x of each spike] }
// Rules (EFFECTS.md "Held items"): fire the lock while the player is ON THE GROUND (the deco keeps its offset from the
// moment the trigger fires: placed at x(t0), y 15); the item does not turn with the cube's spin; lock only for its window
// (after the lock ends the deco stays where it was, so fade it out first). In the dark part the spikes get a pale rim behind
// them so the light cone never hides a hazard. Seen only in GD (the viewer draws the deco where it starts).
"use strict";
const FX = require("../effects.js"), K = require("../scenekit.js"), SV = require("../svg2gd.js");
const T = FX.T, D = (id, x, y, o) => K.obj(id, x, y, o);
module.exports = function ({ spec, xOfT, header }) {
  const H = spec.held, TPS = 240, path = [];
  for (let i = 0; i <= 40 * TPS; i++) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 3801, ch0: 830 }), out = [], add = (...as) => { for (const a of as) for (const o of a) out.push(o); };
  const poly = (pts, ch, z, zo, groups) => { const r = []; for (let i = 1; i + 1 < pts.length; i++)
    for (const t of SV.triToRight([pts[0], pts[i], pts[i + 1]].map(([x, y]) => [x, -y]), null, 1, 0.6))
      r.push(D(693, t.x, -t.y, { ch, z, zo, sx: t.w / 30, sy: t.h / 30, rot: ((t.rot % 360) + 360) % 360, flipX: !!t.fx, groups })); return r; };
  const rect = (x, y, w, h, ch, z, zo, g) => D(211, x, y, { ch, z, zo, sx: w / 30, sy: h / 30, groups: [g] });
  const window = (t0, t1, g) => { const x0 = xOfT(t0), x1 = xOfT(t1 - 0.35);
    add([T.lockPlayer(x0, g, t1 - t0, { y: true }), T.alpha(x0, g, 1, 0.25), T.alpha(x1, g, 0, 0.3)]); };

  if (H.sword) {   // a short blade held up and forward at the cube's front edge
    const g = ctx.hideAtStart(ctx.group()), cx = xOfT(H.sword[0]), cy = 15;
    const steel = ctx.channel([214, 224, 236]), edge = ctx.channel([255, 255, 255]), hilt = ctx.channel([96, 58, 30]), gold = ctx.channel([236, 186, 60]);
    const hx = cx + 17, hy = cy + 2;                              // the hand: at the cube's front, a bit up
    add([rect(hx, hy - 4, 4, 9, hilt, "T2", 1, g), rect(hx, hy - 9.5, 6, 3, gold, "T2", 2, g),   // grip + pommel
         rect(hx, hy + 1.5, 14, 3, gold, "T2", 3, g)]);                                          // cross-guard
    add(poly([[hx - 2.5, hy + 3], [hx + 2.5, hy + 3], [hx + 2.5, hy + 30], [hx, hy + 36], [hx - 2.5, hy + 30]], steel, "T2", 4, [g]));
    add([rect(hx + 0.8, hy + 16, 0.9, 24, edge, "T2", 5, g)]);
    window(H.sword[0], H.sword[1], g);
  }
  if (H.flashlight) {   // the room goes dark, a torch at the cube's front throws a soft cone ahead
    const [t0, t1] = H.flashlight, g = ctx.hideAtStart(ctx.group()), cx = xOfT(t0), cy = 15, x0 = xOfT(t0 - 0.4), xe = xOfT(t1 - 0.2);
    add([T.colour(x0, 1000, H.dark || [8, 8, 14], 0.6), T.colour(x0, 1001, H.darkGround || [22, 20, 28], 0.6),
         T.colour(xe, 1000, H.bg || [40, 46, 70], 0.6), T.colour(xe, 1001, H.ground || [60, 70, 110], 0.6)]);
    const body = ctx.channel([60, 64, 72]), lens = ctx.channel([255, 244, 190]);
    const beam = ctx.channel([255, 236, 150], { opacity: 0.22, blend: true }), core = ctx.channel([255, 244, 200], { opacity: 0.22, blend: true });
    const tx = cx + 19, ty = cy + 1;
    add([rect(tx, ty, 10, 5, body, "T2", 1, g), rect(tx + 5.5, ty, 2.5, 7, lens, "T2", 2, g)]);
    add(poly([[tx + 7, ty + 3], [tx + 190, ty + 62], [tx + 190, ty - 40], [tx + 7, ty - 3]], beam, "B1", 0, [g]));
    add(poly([[tx + 7, ty + 2], [tx + 130, ty + 26], [tx + 130, ty - 14], [tx + 7, ty - 2]], core, "B1", 1, [g]));
    window(t0, t1, g);
    const rim = ctx.channel([200, 190, 170], { opacity: 0.55 });   // hazards stay readable in the dark
    for (const x of H.spikeX || []) if (x > xOfT(t0 - 0.5) && x < xOfT(t1 + 0.5)) {
      add(poly([[x - 9, -0.5], [x + 9, -0.5], [x, 20]], rim, "B1", 3)); }
  }
  add(ctx.prelude());
  return { objects: out, header: ctx.header(header) };
};
