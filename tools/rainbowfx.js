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
  const R = i => 250 - i * 11, TH = 9;
  COLOURS.forEach((c, i) => out.push(...arc(K, cx, cy, R(i), TH, CH.band(i), { z: "B3", zo: 30 + i, groups: [gAll, gB[i]] })));
  // THE CURRENT COLOUR STANDS OUT (Evgeni 2026-12-12 on v7: "i want the selected color to be outlined somehow, or glowing just a
  // bit more. its not visible on the rainbow behind what color exactly is there. maybe that specific slice ... will run some
  // visible patern, or rotate"): per band a highlight group -- a white rim on both edges, a soft glow of the colour behind it
  // (the burst channel, recoloured at each change) and bright dashes on the band that run along it (a ring of dashes turning
  // round the arch's centre; its lower half lies under the view). Only the current colour's highlight is shown.
  const gC = ctx.grp(), gH = COLOURS.map(() => ctx.grp()), gRun = COLOURS.map(() => ctx.grp()), SPIN = 28;   // degrees a beat (Evgeni 2026-12-12 on v9: "a bit faster")
  out.push(K.obj(1764, cx, cy, { ch: CH.burst, z: "B4", s: 0.1, groups: [gAll, gC] }));   // the turning centre (a speck under the view)
  COLOURS.forEach((c, i) => {
    const o = { z: "B3", groups: [gAll, gH[i]] };
    out.push(...arc(K, cx, cy, R(i) + TH / 2 + 1.2, 2.2, 1011, Object.assign({ zo: 45 }, o)), ...arc(K, cx, cy, R(i) - TH / 2 - 1.2, 2.2, 1011, Object.assign({ zo: 45 }, o)));
    out.push(...arc(K, cx, cy, R(i), TH + 16, CH.burst, Object.assign({ zo: 20 }, o)).filter((_, k) => k % 2 === 0).map(q => (q.props && (q.props[128] = String(+(q.props[128] * 2).toFixed(3))), q)));
    const n = 18;
    for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n;
      out.push(K.obj(211, cx + R(i) * Math.cos(a), cy + R(i) * Math.sin(a), { ch: 1011, z: "B3", zo: 46, sx: 0.55, sy: +((TH - 3) / 30).toFixed(3), rot: -(a * 180 / Math.PI + 90), groups: [gAll, gH[i], gRun[i]] })); }
  });
  // ALWAYS behind the play (Evgeni 2026-12-12: "lets keep it always through the level, and highlight on that instead of the one on
  // the right top"): the dim bands faint, the current colour's band full, a flash on each change
  const DIM = 0.22, s0 = cs[0], dur = tEnd - tL + 1;
  out.push(K.alpha(0, gAll, 0.85, 0), T.lockCamera(xL, gAll, dur));
  gB.forEach((g, i) => out.push(K.alpha(1, g, i === s0.c ? 1 : DIM, 0)));
  gH.forEach((g, i) => out.push(K.alpha(1, g, i === s0.c ? 1 : 0, 0)));
  out.push(K.colour(0, CH.burst, RGB[COLOURS[s0.c]], 0, 0.5));
  gRun.forEach((g, i) => out.push(T.rotate(xL + 5, g, -SPIN * dur / P, dur, { centre: gC })));
  // THE WHOLE ARCH ALIVE (Evgeni 2026-12-12 on v9: "a little less static, moving a bit as well in the back"): it sways a few
  // degrees about its centre, one way a bar then back, and every 2 bars a light runs through the dim bands from the outside in
  const BAR = 4 * P, cur = t => { let c = s0.c; for (const q of cs) if (tOfX(q.x0) <= t) c = q.c; return c; };
  let side = 1;
  for (let t = tL + 0.2; t < tEnd; t += BAR, side = -side) out.push(T.rotate(xOfT(t), gAll, side * (t === tL + 0.2 ? 2.5 : 5), BAR, { centre: gC, ease: 13 }));
  for (let t = tL + 0.2, n = 0; t < tEnd - 1; t += BAR, n++) { if (n % 2) continue; const c = cur(t);
    COLOURS.forEach((_, i) => { if (i === c) return; const ti = t + i * P * 0.12;
      out.push(T.alpha(xOfT(ti), gB[i], 0.6, P * 0.25), T.alpha(xOfT(ti + P * 0.3), gB[i], DIM, P * 0.6)); }); }
  cs.forEach((s, k) => { if (!k) return;
    const x = xOfT(tOfX(s.x0));
    gB.forEach((g, i) => out.push(T.alpha(x, g, i === s.c ? 1 : DIM, P * 0.5)));
    out.push(K.colour(x - 1, CH.burst, RGB[COLOURS[s.c]], P * 0.5, 0.5));
    gH.forEach((g, i) => { if (i === s.c || i === cs[k - 1].c) out.push(T.alpha(x, g, i === s.c ? 1 : 0, P * 0.5)); });
    out.push(T.alpha(x, gAll, 1, P * 0.25), T.alpha(xOfT(tOfX(s.x0) + P), gAll, 0.85, P * 1.5)); });
  return { objects: out, notes: [`rainbow arch: ${cs.length - 1} colour changes, the current band rimmed, glowing and running, ${out.length} objects`] };
}

module.exports = { hud, arch, header, COLOURS, RGB, CH, colourSecs };
if (require.main === module) console.log(require("fs").readFileSync(__filename, "utf8").split("\n").slice(1, 15).join("\n"));
