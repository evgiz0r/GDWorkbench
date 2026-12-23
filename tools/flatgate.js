// tools/flatgate.js -- a flat gate that is all there to see (Evgeni 2026-12-23 on Canvas Run: "3D portals", half seen, "hitbox unclear"): one whole
// shape behind the player, as high as the real gate reaches, in the colour of what he becomes, with that thing's sign on it and arrows the
// way he goes. For any level with its own drawn gates (turning tower, doll house).
//   const G = flatGate(Q, { c, x, y0, y1, kind, g })   kind: cube ship ball ufo wave robot spider swing | mini big | up down | back (he turns round) | 0.5x 1x 2x 3x 4x
//   z / zo: the layer and first order (B1 740; "B2" 240 = under the ledges and hazards that stand in it)
//   -> G.pass(x)   triggers: it lights up and lets go of a ring as he goes through at x (add them to the level's triggers)
// Q = tools/brush.js brush(), c = effects.js context(), g = the group(s) it rides on. Everything is on B1 / B2, so it never covers him.
"use strict";
const K = require("./scenekit.js");
const COL = { cube: "#5fe36a", ship: "#ff74cf", ball: "#ff9a3c", ufo: "#ffd83c", wave: "#3fd0ff", robot: "#f2f4ff", spider: "#b07bff", swing: "#ffe98a", mini: "#ff74cf", big: "#5fe36a", up: "#ffd83c", down: "#3f9dff", back: "#ffb14a", "0.5x": "#ffb14a", "1x": "#4aa8ff", "2x": "#5fe36a", "3x": "#ff74cf", "4x": "#ff5a5a" };
const INK = "#17152a";
// the sign of each mode, about (x, y), 26 wide
function sign(Q, kind, x, y, col, g, zo, z = "B1") {
  const { rect, disk, bar, poly } = Q, r = (a, b, c, d, k = 0) => rect(x + a, y + b, x + c, y + d, k ? INK : col, z, zo + k, g), l = (a, b, c, d, w = 4) => bar(x + a, y + b, x + c, y + d, w, col, z, zo, g);
  const S = { cube: () => { r(-11, -11, 11, 11); r(-6, -6, 6, 6, 1); r(-2.5, -2.5, 2.5, 2.5); Q.rect(x - 2.5, y - 2.5, x + 2.5, y + 2.5, col, z, zo + 2, g); },
    ball: () => { disk(x, y, 26, 26, col, z, zo, g); disk(x, y, 15, 15, INK, z, zo + 1, g); disk(x, y, 7, 7, col, z, zo + 2, g); },
    ship: () => poly([[x - 13, y - 9], [x + 15, y - 1], [x - 13, y + 9], [x - 7, y]], col, z, zo, g),
    ufo: () => { poly([[x - 15, y - 4], [x - 8, y - 9], [x + 8, y - 9], [x + 15, y - 4], [x + 8, y + 1], [x - 8, y + 1]], col, z, zo, g); disk(x, y + 2, 15, 15, col, z, zo, g); },
    wave: () => { l(-13, -7, -4, 7, 5); l(-4, 7, 5, -7, 5); l(5, -7, 13, 6, 5); },
    robot: () => { r(-9, -2, 9, 11); r(-8, -11, -3, -3); r(3, -11, 8, -3); r(-5, 3, -1, 7, 1); r(1, 3, 5, 7, 1); },
    spider: () => { disk(x, y + 2, 15, 13, col, z, zo, g); for (const s of [-1, 1]) { l(s * 5, 3, s * 13, 9, 3.4); l(s * 13, 9, s * 14, -10, 3.4); l(s * 4, 1, s * 8, -10, 3.4); } },
    swing: () => { l(-13, 2, 0, 9, 5); l(0, 9, 13, 2, 5); l(-13, -9, 0, -2, 5); l(0, -2, 13, -9, 5); },
    mini: () => { r(-5, -5, 5, 5); for (const s of [-1, 1]) for (const t of [-1, 1]) l(s * 14, t * 14, s * 8, t * 8, 3.4); },
    big: () => { r(-10, -10, 10, 10); r(-5, -5, 5, 5, 1); },
    back: () => { l(12, 8, 0, 8, 5); l(-7, 4, 0, 8, 5); l(-7, 4, -7, -3, 5); l(-7, -3, 0, -7, 5); l(0, -7, 4, -7, 5); poly([[x + 3, y - 15], [x + 14, y - 7], [x + 3, y + 1]], col, z, zo, g); },
    up: () => poly([[x - 12, y - 7], [x + 12, y - 7], [x, y + 11]], col, z, zo, g), down: () => poly([[x - 12, y + 7], [x + 12, y + 7], [x, y - 11]], col, z, zo, g) };
  if (S[kind]) return S[kind](); const n = { "0.5x": 1, "1x": 1, "2x": 2, "3x": 3, "4x": 4 }[kind] || 1; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 10; l(o - 4, 10, o + 5, 0, 5); l(o + 5, 0, o - 4, -10, 5); }
}
function flatGate(Q, o) {
  const { c, x, g, kind } = o, { rect, bar, mix } = Q, col = o.col || COL[kind] || "#ffffff", dk = mix(col, INK, 0.62), hi = mix(col, "#ffffff", 0.55), w = o.w || 25, y0 = o.y0, y1 = o.y1, ym = o.sign ?? (y0 + y1) / 2, gs = [].concat(g).filter(v => v != null), z = o.z || "B1", zo = o.zo || 740;
  // the slab: ink, a rim in its colour, a dark inside that lets the sign and the arrows stand out; the corners cut
  const slab = (e, k, zz) => { rect(x - w + e, y0 + 7 + e * 0.6, x + w - e, y1 - 7 - e * 0.6, k, z, zz, g); for (const [a, s] of [[y0 + e, 1], [y1 - e, -1]]) Q.poly([[x - w + e, a + s * 7.2], [x - w + 7 + e * 0.6, a], [x + w - 7 - e * 0.6, a], [x + w - e, a + s * 7.2]], k, z, zz, g); };
  slab(-3, INK, zo); slab(0, col, zo + 1); slab(5.5, dk, zo + 2);
  // the sign in the middle, arrows above and below it
  sign(Q, kind, x, ym, hi, g, zo + 6, z); if (o.also) sign(Q, o.also, x, ym - 34, hi, g, zo + 6, z);   // a second thing the same gate does
  const arrows = []; for (let y = o.also ? 64 : 38; ; y += 24) { let any = 0; for (const s of [-1, 1]) { const yy = ym + s * y; if (yy < y0 + 16 || yy > y1 - 16) continue; any = 1; arrows.push(yy); bar(x - 6, yy + 7, x + 6, yy, 4, col, z, zo + 4, g); bar(x + 6, yy, x - 6, yy - 7, 4, col, z, zo + 4, g); } if (!any) break; }
  // lit as he goes through: the inside turns bright, a frame of it opens and fades
  const lit = c.hideAtStart(c.group()), ring = c.hideAtStart(c.group()), G2 = [...gs, lit], G3 = [...gs, ring]; rect(x - w + 5, y0 + 8, x + w - 5, y1 - 8, hi, z, zo + 8, G2);
  for (const s of [-1, 1]) { rect(x + s * w - 2, y0 + 4, x + s * w + 2, y1 - 4, hi, z, zo + 9, G3); rect(x - w, (s < 0 ? y0 : y1) - 2, x + w, (s < 0 ? y0 : y1) + 2, hi, z, zo + 9, G3); }
  return { col, pass(px, T = 0.45) { return [K.alpha(px, lit, 0.9, 0), K.alpha(px + 14, lit, 0, T), K.alpha(px, ring, 1, 0), K.trig(2067, px, { 51: String(ring), 150: "2", 151: "1.12", 10: String(T), 30: "3", 85: "2" }), K.alpha(px + 20, ring, 0, T - 0.05)]; } };
}
module.exports = { flatGate, sign, COL };
