#!/usr/bin/env node
// node tools/bgpatterns.js                 -- list the background patterns (a pattern = a function, see below)
//   -> BACKGROUND PATTERNS: whole-screen deco that tells a background story, moving with the song (Evgeni 2026-12-11 on GDLM 113 v2:
//      "The point is mainly i cover the whole screen with my deco and its like a background story happening"; his three sketches:
//      rectangles "like a beatbox wave ... moving with the song", "a grid of something (circles), and then create some kind of a
//      movement in that grid ... a wave like something through a field ... could be not just circles", "a circular movement around
//      something. as a sub-pattern"; and "i want us to be able and invent such stuff later too").
//   A pattern is one entry of PATTERNS: (ctx, opts) -> GD objects (shapes + triggers). ctx (from tools/minimal.js, or any scene):
//     x0, x1        the section in level x;  xOfT / tOfX  level time <-> x;  beats  level times of the beats;  period  s a beat
//     camAt(x)      the view's [bottom, top] in units where the player is at x
//     grp()         a fresh group id;   K, T  scenekit + effects triggers
//     env(t, band)  the song's loudness 0..1 at LEVEL time t, band 0-3 low / mid / high / top (knowledge/song_notes env); null = beats only
//     ch            { main, accent }    colour channels (blending ones read as light)
//   Rules every pattern keeps: locked to the player's x (lockPlayer, never a camera lock: GD parks the camera on the first attempt),
//   so it stays on screen; faded in at x0 and out at x1; round or rectangular shapes only (nothing pointed: the background must
//   never look like a hazard); behind the play (B5-B3); moves on the beats or the song's loudness, glides (no snaps).
//   A new pattern: add a function here, give it a line in DOC, and it can be picked per section (minimal.js `patterns`).
"use strict";
const K = require("./scenekit.js");
const FX = require("./effects.js"), T = FX.T;

const VIEW_W = 640, PX = 135;   // the view's width round the player and where its middle sits ahead of the player (units)
const DOC = {
  eq: "rectangles in a row along the view's bottom (and mirrored at the top: o.mirror), rising and falling with the song's loudness per band each beat -- a beatbox / equalizer wave",
  field: "a grid over the whole view (discs, squares, bars, diamonds or crosses: o.shape), a wave running through it each bar like wind through a field (o.mode wave = columns rise and fall in turn, shimmer = columns fade in turn, ripple = rings of cells from the centre)",
  orbit: "a soft centre with satellites turning round it and a smaller ring turning the other way -- a sub-pattern, placed one to three at a time (o.n), parallax-slow",
};

// shared: a group locked to the player's x over the section, faded in / out
function frame(ctx, g, o = {}) {
  const { x0, x1, xOfT, tOfX } = ctx, dur = tOfX(x1) - tOfX(x0), fade = Math.min(0.6, dur / 6);
  return [K.alpha(0, g, 0, 0), T.lockPlayer(x0, g, dur + 0.3, { modX: o.mod ?? 1 }), T.alpha(x0, g, o.alpha ?? 1, fade), T.alpha(xOfT(tOfX(x1) - fade), g, 0, fade)];
}
const beatsIn = ctx => ctx.beats.filter(t => { const x = ctx.xOfT(t); return x >= ctx.x0 && x < ctx.x1 - 10; });

const PATTERNS = {};

// ---- 1. EQ: a beatbox wave of rectangles (drawn as LIGHT, the accent blending channel: dark solid bars read as pillars to land on, GDLM 113 v3)
PATTERNS.eq = (ctx, o = {}) => {
  const out = [], n = o.n || 14, w = VIEW_W / n, all = ctx.grp(), [vb, vt] = ctx.camAt(ctx.x0 + PX), H = vt - vb;
  const cx = ctx.x0 + PX, maxH = H * (o.height || 0.42), rows = o.mirror ? [1, -1] : [1];
  const gs = [], gm = [];
  for (let i = 0; i < n; i++) {
    const g = ctx.grp(); gs.push(g); if (o.mirror) gm.push(ctx.grp());
    const x = cx - VIEW_W / 2 + (i + 0.5) * w;
    for (const side of rows) {   // a bar maxH tall, parked with its top just under the view's bottom (above its top when mirrored)
      const y = side > 0 ? vb - maxH / 2 + maxH * 0.08 : vt + maxH / 2 - maxH * 0.08;
      out.push(K.obj(211, x, y, { ch: ctx.ch.accent, z: "B4", zo: 3, sx: +(w * 0.62 / 30).toFixed(3), sy: +(maxH / 30).toFixed(3), groups: [all, side > 0 ? g : gm[i]] }));
    }
  }
  out.push(...frame(ctx, all, { alpha: 1 }));
  // heights: each bar follows a band (low at the edges, high in the middle: a symmetric shape), plus a ripple from the centre
  const lvl = (t, i) => { const d = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2), band = d > 0.66 ? 0 : d > 0.33 ? 1 : 2;
    const e = ctx.env ? ctx.env(t, band) : 0.6; return Math.max(0.08, Math.min(1, e * (1.05 - 0.35 * d) + 0.1 * Math.sin(t * 7 + i))); };
  const cur = new Array(n).fill(0.08);
  for (const t of beatsIn(ctx)) {
    for (let i = 0; i < n; i++) { const h = lvl(t, i), dy = (h - cur[i]) * maxH * 0.92; cur[i] = h; if (Math.abs(dy) < 2) continue;
      out.push(T.move(ctx.xOfT(t), gs[i], 0, +dy.toFixed(1), ctx.period * 0.85, 15));
      if (o.mirror) out.push(T.move(ctx.xOfT(t), gm[i], 0, +(-dy).toFixed(1), ctx.period * 0.85, 15)); }
  }
  for (let i = 0; i < n; i++) if (Math.abs(cur[i] - 0.08) > 0.01) {   // settle down at the end
    out.push(T.move(ctx.x1 - 20, gs[i], 0, +(-(cur[i] - 0.08) * maxH * 0.92).toFixed(1), 0.4, 15));
    if (o.mirror) out.push(T.move(ctx.x1 - 20, gm[i], 0, +((cur[i] - 0.08) * maxH * 0.92).toFixed(1), 0.4, 15)); }
  return out;
};

// ---- 2. FIELD: a grid with a wave running through it
PATTERNS.field = (ctx, o = {}) => {
  const out = [], all = ctx.grp(), [vb, vt] = ctx.camAt(ctx.x0 + PX), cx = ctx.x0 + PX;
  const sp = o.spacing || 56, cols = Math.ceil(VIEW_W / sp) + 1, rows = Math.max(3, Math.floor((vt - vb) / sp) + 1);
  const shape = o.shape || "disc", mode = o.mode || "wave", size = o.size || 0.42;
  const colG = [], ringG = [];
  for (let c = 0; c < cols; c++) colG.push(ctx.grp());
  const R0 = 5; if (mode === "ripple") for (let r = 0; r < R0; r++) ringG.push(ctx.grp());
  const midR = (rows - 1) / 2, midC = (cols - 1) / 2;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const x = cx - VIEW_W / 2 + c * sp + (r % 2 ? sp / 2 : 0), y = vb + sp / 2 + r * sp;
    const gs = [all, mode === "ripple" ? ringG[Math.min(R0 - 1, Math.floor(Math.hypot((c - midC) / 1.6, r - midR)))] : colG[c]];
    const s = sp * size;
    out.push(...[].concat(shape === "disc" ? K.obj(1764, x, y, { ch: ctx.ch.main, z: "B4", zo: 4, s: +(s / 8).toFixed(2), groups: gs })
      : shape === "bar" ? K.obj(211, x, y, { ch: ctx.ch.main, z: "B4", zo: 4, sx: +(s * 0.35 / 30).toFixed(2), sy: +(s * 1.1 / 30).toFixed(2), groups: gs })
      : shape === "diamond" ? K.obj(211, x, y, { ch: ctx.ch.main, z: "B4", zo: 4, s: +(s * 0.8 / 30).toFixed(2), rot: 45, groups: gs })
      : shape === "cross" ? [K.obj(211, x, y, { ch: ctx.ch.main, z: "B4", zo: 4, sx: +(s * 1.1 / 30).toFixed(2), sy: +(s * 0.22 / 30).toFixed(2), groups: gs }),
          K.obj(211, x, y, { ch: ctx.ch.main, z: "B4", zo: 4, sx: +(s * 0.22 / 30).toFixed(2), sy: +(s * 1.1 / 30).toFixed(2), groups: gs })]
      : K.obj(211, x, y, { ch: ctx.ch.main, z: "B4", zo: 4, s: +(s / 30).toFixed(2), groups: gs })));
  }
  out.push(...frame(ctx, all, { alpha: 1 }));
  const bars = beatsIn(ctx).filter((t, k) => k % (o.every || 2) === 0), P = ctx.period;
  for (const t of bars) {
    // (o.every 1 = each beat: the moves shorten to fit the beat; RainbowRoad v20, Evgeni: "more virant background ( moving faster ...)")
    const sp = (o.every || 2) === 1 ? 0.55 : 1;
    if (mode === "wave") colG.forEach((g, c) => { const t1 = t + c * P * 0.12 * sp, a = (o.amp || 18);
      out.push(T.move(ctx.xOfT(t1), g, 0, a, P * 0.5 * sp, 15), T.move(ctx.xOfT(t1 + P * 0.5 * sp), g, 0, -a, P * 0.7 * sp, 14)); });
    else if (mode === "shimmer") colG.forEach((g, c) => { const t1 = t + c * P * 0.1;
      out.push(T.alpha(ctx.xOfT(t1), g, 0.25, P * 0.3), T.alpha(ctx.xOfT(t1 + P * 0.3), g, 1, P * 0.6)); });
    else ringG.forEach((g, r) => { const t1 = t + r * P * 0.22;   // ripple: rings of cells light up from the centre outwards
      out.push(T.alpha(ctx.xOfT(t1), g, 1, P * 0.2), T.alpha(ctx.xOfT(t1 + P * 0.25), g, 0.35, P * 0.7)); });
  }
  // o.spin: each beat every column turns o.spin degrees about each shape's own centre, column after column (the + dancers spin)
  if (o.spin) beatsIn(ctx).forEach((t, k) => colG.forEach((g, c) => out.push(T.rotate(ctx.xOfT(t + c * P * 0.05), g, o.spin * (k % 2 ? -1 : 1), P * 0.45, { ease: 2 }))));
  // o.hues: the pattern's colour steps through these each beat (more colour change, not only motion)
  if (o.hues && o.hues.length) beatsIn(ctx).forEach((t, k) => out.push(K.colour(ctx.xOfT(t), ctx.ch.main, o.hues[k % o.hues.length], P * 0.5, 1)));
  if (mode === "ripple") out.push(...ringG.map(g => K.alpha(0, g, 0.35, 0)));
  return out;
};

// ---- 3. ORBIT: satellites turning round a centre (a sub-pattern)
PATTERNS.orbit = (ctx, o = {}) => {
  const out = [], n = o.n || 2, R = K.rng(o.seed || ctx.x0 | 0), dur = ctx.tOfX(ctx.x1) - ctx.tOfX(ctx.x0);
  for (let k = 0; k < n; k++) {
    const all = ctx.grp(), outer = ctx.grp(), inner = ctx.grp(), centre = ctx.grp(), [vb, vt] = ctx.camAt(ctx.x0 + PX);
    const cx = ctx.x0 + PX - VIEW_W * 0.32 + k * VIEW_W * 0.64 / Math.max(1, n - 1) + (n === 1 ? VIEW_W * 0.32 : 0);
    const cy = vb + (vt - vb) * (0.3 + R() * 0.45), r1 = (o.radius || 70) * (0.8 + R() * 0.5), m = 8, mi = 5;
    out.push(K.obj(1764, cx, cy, { ch: ctx.ch.accent, z: "B5", zo: 6, s: +(r1 * 0.42 / 8).toFixed(2), groups: [all, centre] }));
    for (let i = 0; i < m; i++) { const a = i * 2 * Math.PI / m, s = (i % 2 ? 0.16 : 0.22) * r1;
      out.push(K.obj(1764, cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), { ch: ctx.ch.main, z: "B5", zo: 6, s: +(s / 8).toFixed(2), groups: [all, outer] })); }
    for (let i = 0; i < mi; i++) { const a = i * 2 * Math.PI / mi, r2 = r1 * 0.55;
      out.push(K.obj(1764, cx + r2 * Math.cos(a), cy + r2 * Math.sin(a), { ch: ctx.ch.main, z: "B5", zo: 6, s: +(0.1 * r1 / 8).toFixed(2), groups: [all, inner] })); }
    out.push(...frame(ctx, all, { alpha: 1, mod: o.mod ?? 0.75 }));
    const turns = dur / ctx.period / 8;   // a full turn every 8 beats outside, the inner ring the other way twice as fast
    out.push(T.rotate(ctx.x0, outer, 360 * turns * (k % 2 ? -1 : 1), dur, { centre }), T.rotate(ctx.x0, inner, -720 * turns * (k % 2 ? -1 : 1), dur, { centre }));
    for (const t of beatsIn(ctx).filter((t, j) => j % 4 === 0))   // the centre breathes on the bar
      out.push(T.scale(ctx.xOfT(t), centre, 1.25, 1.25, ctx.period * 0.3, { ease: 15 }), T.scale(ctx.xOfT(t + ctx.period * 0.3), centre, 1.25, 1.25, ctx.period * 1.5, { div: true, ease: 14 }));
  }
  return out;
};

// the song's loudness by band from knowledge/song_notes/<key>.json (env: step s, db per band), as 0..1 at a song time
function envOf(notes) {
  if (!notes || !notes.env || !notes.env.db) return null;
  const { step, db } = notes.env, lo = [], hi = [];
  for (let b = 0; b < 4; b++) { const v = db.map(r => r[b]).filter(x => x > -100).sort((a, c) => a - c); lo.push(v[Math.floor(v.length * 0.1)]); hi.push(v[Math.floor(v.length * 0.97)]); }
  return (t, band) => { const r = db[Math.max(0, Math.min(db.length - 1, Math.round(t / step)))]; if (!r) return 0;
    let m = r[band]; for (const d of [-1, 1]) { const q = db[Math.round(t / step) + d]; if (q) m = Math.max(m, q[band]); }
    return Math.max(0, Math.min(1, (m - lo[band]) / (hi[band] - lo[band]))); };
}

module.exports = { PATTERNS, DOC, envOf, VIEW_W, PX };

if (require.main === module) for (const [k, v] of Object.entries(DOC)) console.log(k.padEnd(7) + v);
