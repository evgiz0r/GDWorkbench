// tools/depththeme.js -- themed stand-ins for depth3d stations (DEPTH3D.md "Themes"): what a real spike, block, pad or orb is
// DRAWN as on the table, instead of the plain pyramid / box / plate / ring. A station picks one with `theme: "kitchen"`.
//
// Evgeni 2026-11-29 (the 3D story level): "the deco are spoons cups, and some of those block our way, those are the hazards
// (instead of spikes) ... all objects are part of the 'theme', no simple blocks or spikes, all made of the theme".
//
// A theme is { hazard(env, u, v, h, i, groups), box(env, base, h, groups), pad(env, u, v, h, groups), orb(env, u, v, h, groups),
// pal } where env = { stw, Sw, C, poly, prism } (tools/depth3d.js build), u, v, h the stand-in's spot on the table, i its index
// (so a theme can alternate kinds), and `base` a box's four table points. Each returns GD objects. The rules every theme keeps
// (tests/depththeme.js): a hazard fits the footprint the pyramid had (12 x 12 on the table, so the kill zone and the tick still
// say where it is) and stays under 22 units high (the cube's drawn jump clears it with room, so "jumped over" reads); a box is
// as high as the real block x LIFT (landing on it must look like landing on it).
"use strict";

const oct = (u, v, r, n = 8, ru = r, rot = Math.PI / n) => Array.from({ length: n }, (_, k) => [u + ru * Math.cos(k * 2 * Math.PI / n + rot), v + r * Math.sin(k * 2 * Math.PI / n + rot)]);
const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

const cache = new WeakMap();
function chans(env) {          // the theme's colour channels, made once per build context
  let c = cache.get(env.C); if (c) return c;
  const C = env.C;
  c = {
    mug: { top: C([244, 240, 232]), front: C([246, 244, 238]), side: C([190, 188, 200]) },
    mugRed: { top: C([236, 92, 80]), front: C([226, 74, 64]), side: C([160, 46, 44]) },
    mugBlue: { top: C([120, 170, 236]), front: C([92, 146, 226]), side: C([58, 98, 170]) },
    coffee: C([78, 44, 24]), tea: C([176, 96, 40]),
    glass: { top: C([210, 236, 250], 0.55), front: C([190, 224, 246], 0.5), side: C([150, 190, 220], 0.5) },
    water: C([150, 210, 240], 0.6),
    steel: { top: C([236, 238, 244]), front: C([206, 210, 220]), side: C([140, 144, 158]) },
    saucer: { top: C([250, 248, 244]), front: C([214, 212, 220]), side: C([170, 168, 180]) },
    crust: { top: C([214, 150, 78]), front: C([176, 110, 50]), side: C([132, 78, 34]) },
    crustTop: { top: C([232, 176, 98]), front: C([200, 136, 66]), side: C([150, 92, 40]) },
    score: C([150, 92, 40]),
    sponge: { top: C([255, 222, 70]), front: C([238, 196, 40]), side: C([190, 150, 20]) },
    scrub: { top: C([70, 170, 80]), front: C([50, 140, 60]), side: C([34, 100, 44]) },
    bubble: C([255, 246, 200], 0.6), orbGlow: C([255, 214, 40], 0.35), orbRim: C([255, 226, 60], 0.85), shine: C([255, 255, 255], 0.9), shade: C([0, 0, 0], 0.35),
  };
  cache.set(env.C, c); return c;
}

// the kitchen: cups, teacups and spoons in a glass for hazards; a loaf of bread for a block; a sponge for a pad; a soap
// bubble for an orb. Every hazard sits on the 12 x 12 footprint, under 22 high.
const kitchen = {
  pal: { lane: [214, 196, 168], dash: [150, 64, 52], mark: [190, 70, 50] },     // a linen table runner, red stitches
  hazard(env, u, v, h, i, groups) {
    const { stw, prism, poly, Sw } = env, c = chans(env), out = [], add = a => { for (const x of a) out.push(x); }, z = "T2";
    const kind = i % 3;
    if (kind === 0 || kind === 2) {            // a mug (white, red or blue), coffee or tea in it, its handle toward you
      const body = [c.mug, c.mugRed, c.mugBlue][(i / 3 | 0) % 3], r = 5.5, H = kind === 0 ? 14 : 12;
      add(prism(stw, rect(u - 1.5, u + 1.5, v + r - 0.5, v + r + 3.5), 7, h + 2.5, body, z, 0, groups));   // the handle
      add(prism(stw, oct(u, v, r), H, h, body, z, 1, groups));
      add(poly(oct(u, v, r - 1.2).map(([a, b]) => Sw(a, b, h + H - 0.5)), kind === 0 ? c.coffee : c.tea, z, 3, groups));
    } else {                                   // a glass of water with a spoon standing in it, leaning back
      const r = 4.8, H = 13;
      add(prism(stw, oct(u, v, r), H, h, c.glass, z, 1, groups));
      add(poly(oct(u, v, r - 0.8).map(([a, b]) => Sw(a, b, h + H * 0.6)), c.water, z, 2, groups));
      // the spoon: a thin handle from inside the glass up and back, its bowl at the top
      const a = Sw(u + 1, v + 1, h + 4), b = Sw(u - 2, v - 3, h + 20);
      add(poly([[a[0] - 0.9, a[1]], [a[0] + 0.9, a[1]], [b[0] + 0.9, b[1]], [b[0] - 0.9, b[1]]], c.steel.front, z, 3, groups));
      add(poly(oct(0, 0, 2.2, 8, 1.6).map(([x, y]) => [b[0] + x, b[1] + y + 1.5]), c.steel.top, z, 4, groups));
    }
    return out;
  },
  box(env, base, hh, groups, zo = 0) {         // a loaf of bread along the path: the crust, a rounder top, three cuts
    const { stw, prism, poly, Sw } = env, c = chans(env), out = [], add = a => { for (const x of a) out.push(x); };
    const cu = base.reduce((s, q) => s + q[0], 0) / 4, cv = base.reduce((s, q) => s + q[1], 0) / 4;
    const inset = base.map(([a, b]) => [cu + (a - cu) * 0.82, cv + (b - cv) * 0.82]);
    add(prism(stw, base, hh - 4, 0, c.crust, "T2", -6 + zo, groups));
    add(prism(stw, inset, 4, hh - 4, c.crustTop, "T2", -5 + zo, groups));
    // the cuts across the top, at a quarter, a half and three quarters along
    const [p0, p1, p2, p3] = inset;
    for (const f of [0.25, 0.5, 0.75]) { const L = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const a = L(p0, p1), b = L(p3, p2), A = Sw(a[0], a[1], hh + 0.2), B = Sw(b[0], b[1], hh + 0.2);
      add(poly([[A[0] - 1.2, A[1]], [A[0] + 1.2, A[1]], [B[0] + 1.2, B[1]], [B[0] - 1.2, B[1]]], c.score, "T2", -4 + zo, groups)); }
    return out;
  },
  pad(env, u, v, h, groups) {                  // a kitchen sponge, yellow with its green scrub on top
    const { stw, prism } = env, c = chans(env);
    return [...prism(stw, rect(u - 8, u + 8, v - 6, v + 6), 3.5, h, c.sponge, "T2", 0, groups), ...prism(stw, rect(u - 8, u + 8, v - 6, v + 6), 1.5, h + 3.5, c.scrub, "T2", 1, groups)];
  },
  orb(env, u, v, h, groups) {                  // a soap bubble floating at the orb's height, its shadow on the table
    const { Sw } = env, c = chans(env), K = require("./scenekit.js"), p = Sw(u, v, h + 6), q = Sw(u, v, 0);
    // a yellow glow round it (Evgeni 2026-12-02: "add some yellow glow to those ball so its clear those are jumpable"): GD's
    // yellow orb colour, soft and additive, a halo and a rim -- a bubble you can tap, not a soap bubble you pass
    return [K.obj(497, p[0], p[1], { ch: c.orbGlow, z: "T2", zo: 2, s: 0.48, groups }), K.obj(497, p[0], p[1], { ch: c.orbRim, z: "T2", zo: 3, s: 0.33, groups }),
      K.obj(497, p[0], p[1], { ch: c.bubble, z: "T2", zo: 4, s: 0.27, groups }), K.obj(497, p[0] - 2.5, p[1] + 2.5, { ch: c.shine, z: "T2", zo: 5, s: 0.06, groups }),
      K.obj(497, q[0], q[1], { ch: c.shade, z: "T2", zo: -5, sx: 0.3, sy: 0.11, groups })];
  },
};

const THEMES = { kitchen };
function get(name) { if (!name) return null; const t = THEMES[name]; if (!t) throw new Error(`depththeme: no theme "${name}" (${Object.keys(THEMES).join(", ")})`); return t; }

module.exports = { get, THEMES, oct, rect };
