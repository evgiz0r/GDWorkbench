// Scene: a SWORD FIGHT with deco foes (Evgeni 2026-11-28: "add the element of interaction with some deco, like something
// moving on my path or flies to me ... and once we hit them, they do some death animation"). The cube holds the sword
// (tools/scenes/held.js), foes come at it -- walkers along the ground, flyers diving through the play space -- and the moment
// the blade reaches one, the sword swings, a slash flashes, the foe is cut in two with sparks and fades.
// Spec key "held" as held.js, plus  foes: [{ t, kind: "walker" | "flyer" }]  (t = level second the blade meets it).
// Rules (EFFECTS.md "Sword fight"):
//  - foes are deco only: no hitbox, the run never changes; behind the player (B1), never on a hazard;
//  - a hit is timed on the route: the trigger sits at x(t) (fires as the player gets there), the foe is placed so it is at the
//    blade then; keep hits on flat stretches (no jump within ~0.6 s) so the cube is at blade height for real;
//  - a foe stands still out of view and starts its approach as it comes into view (~1.2-1.4 s before the hit);
//  - everything that appears only at the hit (slash, sparks) is hidden at start (prelude behind the start, held.js lesson).
// Seen only in GD (the viewer draws the deco where it starts).
"use strict";
const FX = require("../effects.js"), K = require("../scenekit.js"), HELD = require("./held.js");
const T = FX.T, D = (id, x, y, o) => K.obj(id, x, y, o);
const EASE = { out: 3, in: 2, sineOut: 15 };

module.exports = function (args) {
  const { spec, xOfT } = args, H = spec.held;
  const held = HELD(args);                                     // the sword (and flashlight, if asked)
  const TPS = 240, path = [];
  for (let i = 0; i <= 40 * TPS; i++) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 3901, ch0: 960 }), out = [], add = a => { for (const o of a) out.push(o); };
  const C = {
    skin: ctx.channel(H.foeSkin || [92, 170, 70]), dark: ctx.channel(H.foeDark || [40, 80, 34]),
    eye: ctx.channel([250, 250, 235]), pupil: ctx.channel([20, 16, 24]), horn: ctx.channel([230, 210, 160]),
    bat: ctx.channel(H.batSkin || [96, 60, 130]), wing: ctx.channel(H.batWing || [60, 34, 90]),
    slash: ctx.channel([255, 255, 240], { blend: true }), spark: ctx.channel([255, 220, 120], { blend: true }),
  };
  const box = (x, y, w, h, ch, zo, groups, rot = 0) => D(211, x, y, { ch, z: "B1", zo, sx: w / 30, sy: h / 30, rot, groups });
  const tri = (x, y, w, h, ch, zo, groups, rot = 0, flipX = false) => D(693, x, y, { ch, z: "B1", zo, sx: w / 30, sy: h / 30, rot, flipX, groups });

  // what every hit does: the sword swings, a slash and sparks at (hx, hy), level second t
  function strike(t, hx, hy) {
    const x = xOfT(t), xs = xOfT(t - 0.06);
    if (held.swordGroup) add([T.rotate(xs, held.swordGroup, -75, 0.07, { centre: held.handGroup }),
                              T.rotate(xOfT(t + 0.05), held.swordGroup, 75, 0.2, { centre: held.handGroup, ease: EASE.sineOut })]);
    const gs = ctx.hideAtStart(ctx.group());                   // a curved slash: thin bars along an arc
    for (let k = -2; k <= 2; k++) { const a = k * 16 * Math.PI / 180;
      out.push(D(211, hx + 6 + 14 * Math.cos(a) - 14, hy + 22 * Math.sin(a), { ch: C.slash, z: "T2", zo: 9, sx: 3 / 30, sy: 11 / 30, rot: -k * 16 + 20, groups: [gs] })); }
    add([T.alpha(x - 1, gs, 1, 0), T.alpha(xOfT(t + 0.04), gs, 0, 0.18)]);
    for (let k = 0; k < 7; k++) {                              // sparks burst out
      const g = ctx.hideAtStart(ctx.group()), a = (k / 7) * 2 * Math.PI + 0.3, d = 34 + (k % 3) * 10;
      out.push(D(211, hx, hy, { ch: C.spark, z: "T2", zo: 8, sx: 3 / 30, sy: 3 / 30, rot: 45, groups: [g] }));
      add([T.alpha(x - 1, g, 1, 0), T.move(x, g, d * Math.cos(a), d * Math.sin(a), 0.35, EASE.out), T.alpha(xOfT(t + 0.12), g, 0, 0.3)]);
    }
  }

  // a walker: a blocky little goblin, two halves (the cut goes between), hopping toward the player
  function walker(t) {
    const W = 1.4, v = 60, xh = xOfT(t) + 24, x0 = xh + v * W, gAll = ctx.group(), gT = ctx.group(), gTc = ctx.group(), gB = ctx.group();
    const top = [gAll, gT], bot = [gAll, gB];
    out.push(box(x0, 26, 26, 14, C.skin, 2, [gAll, gT, gTc]));                       // upper half (its centre turns it)
    out.push(box(x0, 26, 28, 2, C.dark, 3, top, 0));
    out.push(box(x0, 11, 26, 14, C.skin, 2, bot), box(x0, 4.5, 28, 3, C.dark, 3, bot));  // lower half + belt shadow
    out.push(box(x0 - 7, 1.5, 7, 3, C.dark, 1, bot), box(x0 + 6, 1.5, 7, 3, C.dark, 1, bot));  // feet
    out.push(D(497, x0 - 6, 28, { ch: C.eye, z: "B1", zo: 4, s: 8 / 50, groups: top }), D(497, x0 + 3, 28, { ch: C.eye, z: "B1", zo: 4, s: 8 / 50, groups: top }));
    out.push(D(497, x0 - 7.5, 28, { ch: C.pupil, z: "B1", zo: 5, s: 4 / 50, groups: top }), D(497, x0 + 1.5, 28, { ch: C.pupil, z: "B1", zo: 5, s: 4 / 50, groups: top }));
    out.push(tri(x0 - 9, 37, 6, 7, C.horn, 1, top), tri(x0 + 9, 37, 6, 7, C.horn, 1, top, 0, true));
    const xa = xOfT(t - W);
    add([T.move(xa, gAll, -v * W, 0, W)]);                                            // the approach...
    for (let s = 0; s + 0.22 <= W; s += 0.22) add([T.move(xOfT(t - W + s), gAll, 0, 5, 0.11, EASE.out), T.move(xOfT(t - W + s + 0.11), gAll, 0, -5, 0.11, EASE.in)]);
    const x = xOfT(t);                                                                // ...and the cut
    add([T.move(x, gT, 34, 40, 0.3, EASE.out), T.move(xOfT(t + 0.3), gT, 26, -80, 0.4, EASE.in), T.rotate(x, gT, 220, 0.7, { centre: gTc }),
         T.move(x, gB, -4, 0, 0.15, EASE.out), T.rotate(x, gB, -8, 0.15),
         T.alpha(xOfT(t + 0.25), gT, 0, 0.45), T.alpha(xOfT(t + 0.1), gB, 0, 0.4)]);
    strike(t, xh - 6, 22);
  }

  // a flyer: a bat diving down through the play space at the blade, flapping
  function flyer(t) {
    const W = 1.3, vx = 160, rise = 120, xh = xOfT(t) + 22, yh = 40, x0 = xh + vx * W, y0 = yh + rise;
    const gAll = ctx.group(), gBody = ctx.group(), gBc = ctx.group(), gL = ctx.group(), gR = ctx.group();
    out.push(D(497, x0, y0, { ch: C.bat, z: "B1", zo: 3, s: 16 / 50, groups: [gAll, gBody, gBc] }));
    out.push(tri(x0 - 4, y0 + 8, 5, 6, C.bat, 2, [gAll, gBody]), tri(x0 + 4, y0 + 8, 5, 6, C.bat, 2, [gAll, gBody], 0, true));   // ears
    out.push(D(497, x0 - 3, y0 + 1, { ch: C.eye, z: "B1", zo: 4, s: 4 / 50, groups: [gAll, gBody] }), D(497, x0 + 3, y0 + 1, { ch: C.eye, z: "B1", zo: 4, s: 4 / 50, groups: [gAll, gBody] }));
    out.push(tri(x0 - 15, y0 + 2, 20, 12, C.wing, 1, [gAll, gL], 0, true), tri(x0 + 15, y0 + 2, 20, 12, C.wing, 1, [gAll, gR]));
    add([T.move(xOfT(t - W), gAll, -vx * W, -rise, W, EASE.sineOut)]);
    for (let s = 0, k = 0; s + 0.14 <= W; s += 0.14, k++) { const xf = xOfT(t - W + s), d = k ? 50 : 25, sg = k % 2 ? 1 : -1;
      add([T.rotate(xf, gL, sg * d, 0.13, { centre: gBc }), T.rotate(xf, gR, -sg * d, 0.13, { centre: gBc })]); }
    const x = xOfT(t);
    add([T.move(x, gBody, 30, 10, 0.2, EASE.out), T.move(xOfT(t + 0.2), gBody, 24, -70, 0.45, EASE.in), T.rotate(x, gBody, 300, 0.65, { centre: gBc }),
         T.move(x, gL, -18, 16, 0.25, EASE.out), T.move(xOfT(t + 0.25), gL, -10, -50, 0.4, EASE.in), T.rotate(x, gL, -160, 0.6),
         T.move(x, gR, 36, 20, 0.25, EASE.out), T.move(xOfT(t + 0.25), gR, 14, -50, 0.4, EASE.in), T.rotate(x, gR, 160, 0.6),
         T.alpha(xOfT(t + 0.25), gAll, 0, 0.4)]);
    strike(t, xh - 8, yh);
  }

  for (const f of H.foes || []) (f.kind === "flyer" ? flyer : walker)(f.t);
  add(ctx.prelude());
  return { objects: held.objects.concat(out), header: ctx.header(held.header) };
};
