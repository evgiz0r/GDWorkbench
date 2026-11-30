// node tools/coinkit.js   -- (library) shiny coins and the machinery that takes them away when caught
//
// Evgeni 2026-11-30, the 3 coins of HouseAdventure: "the coins look like big 3d coins there"; "all coins should be shiny
// somehow so its clear". A coin is drawn, never left as GD's plain coin under a scene: a thick gold disc (its edge shows the
// thickness), a bright face with an inner ring, a white highlight, a soft glow behind (a blending channel) that breathes, four
// sparkles that twinkle in turn and a little bob. Every object of a drawn coin is tagged with editor layer COIN_LAYER (key 20,
// harmless in play), so tools/coinshine.js can tell a coin that was drawn shiny from one that was not.
//
//   art({ x, y, r, C, groups, z, zo, xOfT, t0, t1 })  -> { objects, g (the whole coin), gGlow, gSpark: [..] }
//        x, y: the coin's centre on the screen (world units); r: radius (default 20); C(rgb, {blend, opacity}) -> a channel;
//        groups: groups every object is in (a scene's own groups); xOfT + [t0, t1]: animate it in that window
//   collect({ ctx, x, y, w, h, id, at, gArt, burst })  -> objects: a collision block (1816, block id `id`) on the real coin's
//        box, and a collision trigger (1815, the player) fired at x `at` that SPAWNS a group which fades the drawn coin up and
//        out -- lib/physics.js logs the spawn (s.slog) and lib/vfx.js plays it, so the viewer shows it only when caught
// Group / channel numbers come from the caller's ctx (tools/effects.js context). Unchecked in GD: whether GD draws a 1816-driven
// fade on the frame the coin is touched (LABS.md queue).
"use strict";
const K = require("./scenekit.js"), FX = require("./effects.js"), T = FX.T;
const COIN_LAYER = 77;
const GOLD = { edge: [120, 74, 8], rim: [196, 128, 18], face: [255, 204, 44], ring: [226, 150, 22], hi: [255, 248, 210], glow: [255, 214, 90], spark: [255, 255, 240] };
const r3 = v => String(Math.round(v * 1000) / 1000);
const CH = new WeakMap(), mk = C => ({ edge: C(GOLD.edge), rim: C(GOLD.rim), face: C(GOLD.face), ring: C(GOLD.ring), hi: C(GOLD.hi), glow: C(GOLD.glow, { blend: true, opacity: 0.55 }), spark: C(GOLD.spark, { blend: true }) });
const tag = q => { q.props[20] = String(COIN_LAYER); return q; };

function art(o) {
  const out = [], r = o.r || 20, z = o.z || "T3", zo = o.zo != null ? o.zo : 60, C = o.C;
  const g = o.ctx.group(), gGlow = o.ctx.group(), gs = [].concat(o.groups || [], [g]);
  // one set of gold channels per scene context (a coin per table would eat 7 channels each)
  const ch = CH.get(o.ctx) || (CH.set(o.ctx, mk(C)), CH.get(o.ctx));
  const disc = (x, y, rr, c, dz, groups = gs, sx = 1, sy = 1) => out.push(tag(K.obj(497, x, y, { ch: c, z, zo: zo + dz, sx: 2 * rr / 50 * sx, sy: 2 * rr / 50 * sy, groups })));
  const bar = (x, y, len, wid, rot, c, dz, groups) => out.push(tag(K.obj(211, x, y, { ch: c, z, zo: zo + dz, sx: len / 30, sy: wid / 30, rot, groups })));
  const { x, y } = o;
  disc(x, y, r * 1.9, ch.glow, -3, [...gs, gGlow]); out[out.length - 1].props[61] = "1";   // the glow (editor layer 2 = 1: one per drawn coin, coinshine.js counts them)
  disc(x + r * 0.2, y - r * 0.08, r, ch.edge, -2, gs, 0.92, 1);              // the thickness: the edge seen past the face
  disc(x, y, r, ch.rim, -1);                                                 // the rim
  disc(x, y, r * 0.84, ch.face, 0);                                          // the face
  disc(x, y, r * 0.64, ch.ring, 1);                                          // an inner ring
  disc(x, y, r * 0.54, ch.face, 2);
  bar(x - r * 0.12, y + r * 0.05, r * 0.5, r * 0.16, 0, ch.ring, 3, gs);    // a mark in the middle (a C)
  bar(x - r * 0.12, y + r * 0.05, r * 0.16, r * 0.5, 0, ch.ring, 3, gs);
  bar(x - r * 0.42, y + r * 0.42, r * 0.55, r * 0.12, -45, ch.hi, 4, gs);  // the highlight, top left
  bar(x - r * 0.18, y + r * 0.6, r * 0.22, r * 0.09, -45, ch.hi, 4, gs);
  const gSpark = [];
  [[1.25, 1.0], [-1.3, 0.75], [1.05, -1.2], [-0.9, -1.15]].forEach(([dx, dy], i) => {   // four sparkles round it
    const gi = o.ctx.group(); gSpark.push(gi); const L = r * (i % 2 ? 0.55 : 0.75), sx = x + dx * r, sy = y + dy * r, grp = [...gs, gi];
    bar(sx, sy, L, 2.4, 0, ch.spark, 5, grp); bar(sx, sy, 2.4, L, 0, ch.spark, 5, grp); bar(sx, sy, L * 0.45, 1.8, 45, ch.spark, 5, grp); bar(sx, sy, L * 0.45, 1.8, -45, ch.spark, 5, grp); });
  if (o.xOfT && o.t1 > o.t0) {
    const X = o.xOfT;
    for (let t = o.t0, k = 0; t < o.t1; t += 0.2, k++) {                      // one sparkle at a time, in turn
      const i = k % 4; out.push(T.alpha(X(t), gSpark[i], 1, 0.08)); out.push(T.alpha(X(t + 0.18), gSpark[i], 0.15, 0.25)); }
    for (let t = o.t0; t < o.t1; t += 0.8) { out.push(T.alpha(X(t), gGlow, 1, 0.4), T.alpha(X(t + 0.4), gGlow, 0.5, 0.4));   // the glow breathes
      out.push(T.move(X(t), g, 0, 4, 0.4, 2), T.move(X(t + 0.4), g, 0, -4, 0.4, 2)); }                                       // and the coin bobs
  }
  return { objects: out, g, gGlow, gSpark };
}

// spawned triggers (62) in group g; fired by the collision trigger's spawn
const sp = (q, g) => { q.props["62"] = "1"; q.props["57"] = String(g); delete q.props["36"]; return q; };
function collect(o) {
  const ctx = o.ctx, gS = ctx.group(), w = o.w || 40, h = o.h || 40, out = [];
  out.push(K.obj(1816, o.x, o.y, { sx: w / 30, sy: h / 30, groups: [].concat(o.groups || []), props: { 80: String(o.id) } }));
  out.push(K.trig(1815, o.at, { 138: "1", 95: String(o.id), 51: String(gS), 56: "1" }));
  for (const g of [].concat(o.gArt)) out.push(sp(T.move(0, g, 0, o.rise != null ? o.rise : 40, 0.4, 2), gS), sp(T.alpha(0, g, 0, 0.4), gS));
  for (const q of o.then || []) out.push(sp(q, gS));                          // anything else that happens on the catch
  return { objects: out, gS };
}

module.exports = { art, collect, COIN_LAYER, GOLD };
