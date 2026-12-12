#!/usr/bin/env node
// node tools/rainbowfx.js   -- prints what it makes (used by tools/minimal.js --playful when the sections are named by colour)
// THE RAINBOW, made clear (Evgeni 2026-12-12 on GDLM 113 v3: "I want somewhere to see the whole rainbow, and in every section
// of the color, the proper color will be highted, and on a transition it will do some effect into the next color. lets do
// something on the top right corner ( maybe it will somehow move later )"; "some more effects about the rainbow and making it
// more clear"):
//   hud(ctx)   a small rainbow (7 arcs) locked to the camera in the view's top right. The current section's colour is lit, the
//              others dim; the lit arc breathes on the beats. At a colour change the old arc dims, the new one flashes white
//              into its colour and a soft burst of the new colour blooms behind the HUD.
//   arch(ctx)  a big rainbow arch behind the play (blending, camera-locked), shown for a bar at each colour change, the new
//              colour's band brightest: the transition reads as "the rainbow moves on".
// ctx: { secs: [{x0, x1, kind, i}], xOfT, tOfX, camAt(x) -> [viewBottom, viewTop], grp(), beats, period, endX, T (effects.T), K (scenekit) }
// Sections whose kind is a colour name (red .. violet) take part; channels 871-878 (CH below).
"use strict";
const COLOURS = ["red", "orange", "yellow", "green", "blue", "indigo", "violet"];
const RGB = { red: [255, 64, 64], orange: [255, 150, 40], yellow: [255, 228, 60], green: [70, 220, 100], blue: [60, 150, 255], indigo: [110, 90, 235], violet: [195, 95, 240] };
const CH = { band: i => 871 + i, burst: 878 };
const LOCK_T = 0.9;   // camera locks never before ~0.8 s (effects.js lockCamera: GD parks the camera on the first attempt)

function header() { const d = {}; COLOURS.forEach((c, i) => { d[CH.band(i)] = { rgb: RGB[c], blend: false, opacity: 1 }; });
  d[CH.burst] = { rgb: RGB.red, blend: true, opacity: 1 }; return d; }

// one arc band of rectangles, upper half circle round (cx, cy)
function arc(K, cx, cy, r, th, ch, o) {
  const out = [], n = Math.max(8, Math.round(Math.PI * r / 9));
  for (let k = 0; k < n; k++) { const a = Math.PI * (k + 0.5) / n, len = Math.PI * r / n + 1.2;
    out.push(K.obj(211, cx + r * Math.cos(a), cy + r * Math.sin(a), Object.assign({ ch, sx: +(len / 30).toFixed(3), sy: +(th / 30).toFixed(3), rot: -(a * 180 / Math.PI + 90) }, o))); }
  return out;
}

function colourSecs(ctx) {
  // merge neighbouring sections of one colour
  const out = [];
  for (const s of ctx.secs) { const i = COLOURS.indexOf(s.kind); if (i < 0) continue;
    const last = out[out.length - 1]; if (last && last.c === i) last.x1 = s.x1; else out.push({ c: i, x0: s.x0, x1: s.x1 }); }
  return out;
}

function hud(ctx) {
  const { K, T, xOfT, tOfX } = ctx, out = [], cs = colourSecs(ctx);
  if (cs.length < 2) return { objects: out, notes: ["rainbow hud: fewer than 2 colour sections"] };
  const tL = LOCK_T, xL = xOfT(tL), [, vTop] = ctx.camAt(xL);
  const tEnd = Math.min(tOfX(ctx.endX) - 6, tOfX(cs[cs.length - 1].x1));   // gone before the signature comes in (last 5 s)
  const cx = xL + 300, cy = vTop - 74, gAll = ctx.grp(), gB = COLOURS.map(() => ctx.grp()), gBurst = ctx.grp();
  COLOURS.forEach((c, i) => out.push(...arc(K, cx, cy, 54 - i * 5.6, 5.4, CH.band(i), { z: "T3", zo: 20 + i, groups: [gAll, gB[i]] })));
  out.push(K.obj(1764, cx, cy + 30, { ch: CH.burst, z: "T3", zo: 10, s: 6, groups: [gAll, gBurst] }));
  // start: everything hidden, locked to the camera, fades in once the lock holds
  out.push(K.alpha(0, gAll, 0, 0), K.alpha(0, gBurst, 0, 0), T.lockCamera(xL, gAll, tEnd - tL + 1.5));
  gB.forEach(g => out.push(K.alpha(0, g, 0.28, 0)));
  out.push(T.alpha(xL + 10, gAll, 1, 0.6), T.alpha(xOfT(tEnd), gAll, 0, 0.8));
  const P = ctx.period || 0.5;
  cs.forEach((s, k) => {
    const t0 = Math.max(tL + 0.1, tOfX(s.x0)), x = xOfT(t0), g = gB[s.c];
    if (k > 0) out.push(T.alpha(x, gB[cs[k - 1].c], 0.28, 0.35));
    // the change: the new arc flashes white into its colour, a burst of the new colour blooms and fades
    out.push(T.alpha(x, g, 1, 0.15), K.pulse(x, CH.band(s.c), [255, 255, 255], 0.05, 0.1, 0.5));
    if (k > 0) out.push(K.colour(x - 1, CH.burst, RGB[COLOURS[s.c]], 0, 1), T.alpha(x, gBurst, 0.75, 0.08), T.alpha(x + xOfT(0.1) - xOfT(0), gBurst, 0, P * 3));
    // the lit arc breathes on the beats
    for (const b of (ctx.beats || [])) { const xb = xOfT(b); if (xb <= x + 20 || xb >= Math.min(s.x1, xOfT(tEnd)) - 40) continue;
      out.push(T.alpha(xb, g, 0.7, 0.05), T.alpha(xb + 4, g, 1, P * 0.7)); }
  });
  return { objects: out, notes: [`rainbow hud: 7 arcs in the top right, ${cs.length} colour sections, ${out.length} objects`] };
}

function arch(ctx) {
  const { K, T, xOfT, tOfX } = ctx, out = [], cs = colourSecs(ctx);
  if (cs.length < 2) return { objects: out, notes: [] };
  const tL = LOCK_T, xL = xOfT(tL), [vBot] = ctx.camAt(xL), tEnd = tOfX(cs[cs.length - 1].x1);
  const cx = xL + 80, cy = vBot + 10, gAll = ctx.grp(), gB = COLOURS.map(() => ctx.grp()), P = ctx.period || 0.5;
  COLOURS.forEach((c, i) => out.push(...arc(K, cx, cy, 250 - i * 11, 9, CH.band(i), { z: "B3", zo: 30 + i, groups: [gAll, gB[i]] })));
  // ALWAYS behind the play (Evgeni 2026-12-12: "lets keep it always through the level, and highlight on that instead of the one on
  // the right top"): the whole arch faint, the current colour's band lit, a flash of the whole arch on each change
  const BASE = 0.3, DIM = 0.3, s0 = cs[0];
  out.push(K.alpha(0, gAll, BASE, 0), T.lockCamera(xL, gAll, tEnd - tL + 1));
  gB.forEach((g, i) => out.push(K.alpha(1, g, i === s0.c ? 1 : DIM, 0)));
  cs.forEach((s, k) => { if (!k) return;
    const x = xOfT(tOfX(s.x0));
    gB.forEach((g, i) => out.push(T.alpha(x, g, i === s.c ? 1 : DIM, P * 0.5)));
    out.push(T.alpha(x, gAll, 0.75, P * 0.25), T.alpha(xOfT(tOfX(s.x0) + P), gAll, BASE, P * 1.5)); });
  return { objects: out, notes: [`rainbow arch: ${cs.length - 1} colour changes, ${out.length} objects`] };
}

module.exports = { hud, arch, header, COLOURS, RGB, CH, colourSecs };
if (require.main === module) console.log(require("fs").readFileSync(__filename, "utf8").split("\n").slice(1, 15).join("\n"));
