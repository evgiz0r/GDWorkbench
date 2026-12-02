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
//   collect({ ctx, x, y, w, h, id, at, gArt, fx })  (fx = art()'s .fx: the collected animation; see collect below)  -> objects: a collision block (1816, block id `id`) on the real coin's
//        box, and a collision trigger (1815, the player) fired at x `at` that SPAWNS a group which fades the drawn coin up and
//        out -- lib/physics.js logs the spawn (s.slog) and lib/vfx.js plays it, so the viewer shows it only when caught
// Group / channel numbers come from the caller's ctx (tools/effects.js context). Unchecked in GD: whether GD draws a 1816-driven
// fade on the frame the coin is touched (LABS.md queue).
"use strict";
const K = require("./scenekit.js"), FX = require("./effects.js"), T = FX.T;
const COIN_LAYER = 77;
const GOLD = { edge: [120, 74, 8], rim: [196, 128, 18], face: [255, 204, 44], ring: [226, 150, 22], hi: [255, 248, 210], glow: [255, 214, 90], spark: [255, 255, 240] };
const r3 = v => String(Math.round(v * 1000) / 1000);
// user coins are SILVER in GD (bronze until RobTop verifies them; gold is only the main levels' secret coins), so the drawn coin
// is silver too (Evgeni 2026-12-02 on HouseAdventure's gold coins: "its common to have grey coins no?")
const SILVER = { edge: [70, 76, 90], rim: [150, 158, 174], face: [222, 228, 238], ring: [170, 178, 194], hi: [255, 255, 255], glow: [210, 226, 255], spark: [255, 255, 255] };
const PAL = SILVER;
const CH = new WeakMap(), mk = C => ({ edge: C(PAL.edge), rim: C(PAL.rim), face: C(PAL.face), ring: C(PAL.ring), hi: C(PAL.hi), glow: C(PAL.glow, { blend: true, opacity: 0.55 }), spark: C(PAL.spark, { blend: true }) });
const tag = q => { q.props[20] = String(COIN_LAYER); return q; };

function art(o) {
  const out = [], r = o.r || 20, z = o.z || "T3", zo = o.zo != null ? o.zo : 60, C = o.C;
  const g = o.ctx.group(), gGlow = o.ctx.group(), gC = o.ctx.group(), gs = [].concat(o.groups || [], [g]);
  // one set of gold channels per scene context (a coin per table would eat 7 channels each)
  const ch = CH.get(o.ctx) || (CH.set(o.ctx, mk(C)), CH.get(o.ctx));
  const disc = (x, y, rr, c, dz, groups = gs, sx = 1, sy = 1) => out.push(tag(K.obj(497, x, y, { ch: c, z, zo: zo + dz, sx: 2 * rr / 50 * sx, sy: 2 * rr / 50 * sy, groups })));
  const bar = (x, y, len, wid, rot, c, dz, groups) => out.push(tag(K.obj(211, x, y, { ch: c, z, zo: zo + dz, sx: len / 30, sy: wid / 30, rot, groups })));
  const { x, y } = o;
  out.push(tag(K.obj(211, x, y, { ch: ch.glow, z, zo: zo - 4, sx: 0.03, sy: 0.03, groups: [...gs, gC] })));   // the centre the catch spins it about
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
  // the catch (collect's fx): a flash disc, a ring of 8 rays and 8 sparks round the coin, hidden until it is caught
  const fx = { x, y, r, g, gC, gFlash: o.ctx.group(), gRay: o.ctx.group(), gEdge: o.ctx.group(), gBit: [] };
  // the coin seen edge-on (the spin swaps the coin for it and back: alpha only -- a scale trigger on deco is drawn by the
  // physics in the viewer, and the coin vanished there)
  { const ge = [...gs.filter(q => q !== g), fx.gEdge]; bar(x, y, r * 0.34, r * 2, 0, ch.rim, 1, ge); bar(x, y, r * 0.18, r * 1.8, 0, ch.face, 2, ge); bar(x - r * 0.04, y + r * 0.3, r * 0.06, r * 0.7, 0, ch.hi, 3, ge); }
  disc(x, y, r * 1.1, ch.spark, 6, [...gs.filter(q => q !== g), fx.gFlash]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, gb = o.ctx.group(); fx.gBit.push({ g: gb, dx: Math.cos(a), dy: Math.sin(a) });
    bar(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, r * 0.55, 2.6, -i * 45, ch.hi, 6, [...gs.filter(q => q !== g), fx.gRay, gb]);
    const L = r * 0.35, bx = x + Math.cos(a) * r * 0.6, by = y + Math.sin(a) * r * 0.6, gr = [...gs.filter(q => q !== g), gb];
    bar(bx, by, L, 2, 0, ch.spark, 7, gr); bar(bx, by, 2, L, 0, ch.spark, 7, gr); }
  out.push(...fxHidden(o, fx));
  return { objects: out, g, gGlow, gSpark, gC, fx };
}
// the catch pieces start hidden: alpha 0 on the first frame (GD's hide flag does not work; MEMORY "hide the machinery")
function fxHidden(o, fx) { const x0 = o.xOfT ? o.xOfT(Math.max(0, (o.t0 || 0) - 1)) : 0;
  return [fx.gC, fx.gFlash, fx.gRay, fx.gEdge, ...fx.gBit.map(b => b.g)].map(g => T.alpha(Math.max(1, x0), g, 0, 0)); }

// spawned triggers (62) in group g; fired by the collision trigger's spawn
const sp = (q, g) => { q.props["62"] = "1"; q.props["57"] = String(g); delete q.props["36"]; return q; };
// Evgeni 2026-11-30: "it just dissapears. something that says this is collected, not just destroyed". With `fx` (art()'s .fx)
// the catch reads as a reward: the coin hops up with a white flash, rays and sparks fly out on all sides, it spins round twice
// (seen edge-on and back), then a last glint and it dissolves upward into light (alpha and move only). 0.9 s in all, all of
// it spawned by the catch (1815 -> its group; the later steps by spawn triggers 1268 with a delay). Without fx: the old rise
// and fade.
function collect(o) {
  const ctx = o.ctx, gS = ctx.group(), w = o.w || 40, h = o.h || 40, out = [];
  out.push(K.obj(1816, o.x, o.y, { sx: w / 30, sy: h / 30, groups: [].concat(o.groups || []), props: { 80: String(o.id) } }));
  out.push(K.trig(1815, o.at, { 138: "1", 95: String(o.id), 51: String(gS), 56: "1" }));
  out.push(...anim(ctx, gS, o));
  return { objects: out, gS };
}
// anim(ctx, gS, {fx}): the animation alone, spawned when group gS is (a scene's own listener)
// the same "collected" animation fired at an x (a coin handed to the player by the story, not touched): celebrate({ctx, x, fx})
function celebrate(o) { const gS = o.ctx.group(); return { objects: [K.trig(1268, o.x, { 51: String(gS) }), ...anim(o.ctx, gS, o)], gS }; }
function anim(ctx, gS, o) {
  const out = [], E = { out: 15 }, add = (q, g = gS) => out.push(sp(q, g));
  const step = d => { const g = ctx.group(); add(K.trig(1268, 0, { 51: String(g), 63: String(d) })); return g; };   // a later step
  const fx = o.fx, arts = [].concat(o.gArt || []);
  if (!fx) { for (const g of arts) add(T.move(0, g, 0, o.rise != null ? o.rise : 40, 0.4, 2)), add(T.alpha(0, g, 0, 0.4)); }
  else {
    const r = fx.r, up = o.rise != null ? o.rise : Math.max(24, r * 1.4), all = [fx.g, fx.gEdge, fx.gFlash, fx.gRay, ...fx.gBit.map(b => b.g)];
    // 0.00: the hop (coin, edge and burst together), a white flash, rays and sparks flying out on all sides
    for (const g of all) add(T.move(0, g, 0, up, 0.35, E.out));
    add(T.alpha(0, fx.gFlash, 0.95, 0)); add(T.alpha(0, fx.gFlash, 0, 0.4));
    for (const b of fx.gBit) { add(T.alpha(0, b.g, 1, 0)); add(T.move(0, b.g, b.dx * r * 2.2, b.dy * r * 2.2, 0.55, E.out)); add(T.alpha(0, b.g, 0, 0.55)); }
    // the spin: face -> edge -> face, twice (0.08-0.44)
    for (const d of [0.08, 0.26]) { const gA = step(d), gB = step(d + 0.08);
      add(T.alpha(0, fx.g, 0, 0), gA); add(T.alpha(0, fx.gEdge, 1, 0), gA); add(T.alpha(0, fx.gEdge, 0, 0), gB); add(T.alpha(0, fx.g, 1, 0), gB); }
    // 0.55: a last glint, then the coin rises a little more and dissolves into light
    const gEnd = step(0.55);
    add(T.move(0, fx.gFlash, 0, up * 0.4, 0.35, E.out), gEnd); add(T.alpha(0, fx.gFlash, 0.8, 0.05), gEnd);
    const gEnd2 = step(0.62); add(T.alpha(0, fx.gFlash, 0, 0.35), gEnd2);
    add(T.move(0, fx.g, 0, up * 0.4, 0.35, E.out), gEnd); add(T.alpha(0, fx.g, 0, 0.35), gEnd);
  }
  for (const q of o.then || []) add(q);                          // anything else that happens on the catch
  return out;
}

module.exports = { art, collect, celebrate, anim, COIN_LAYER, GOLD, SILVER };
