// tools/turntime.js -- TIME moves on while he climbs (Evgeni 2026-12-24: "it would be nice that it would be like time moving forward ... add, I
// guess, time, like years, somewhere on the screen. Moving on, and maybe in the transitions something cool happens"). For any level whose parts
// are times: every part (SKINS) has a year.
//   clock({ Q, c, K, FX, trg, out, xB, vis, on, cam0, sky, ZOOMS, SKINS, FACE, xEnd, END })
//   - a small counter in the corner behind him, where nothing he has yet to do can be: it ticks on every second beat, and in the two beats before a
//     change it races to the next time. Its digits are seven bars each, so a change of the year is a few alpha triggers and no new objects
//   - behind the play the hands of a big clock spin round while it races, and the new year stands large in the sky for three beats
//   between the two mirror portals (FACE) the picture is the wrong way round: the digits are lit in the mirrored order there, so they still read right
//   yearAt(SKINS, b, END) = the year on the counter at beat b
"use strict";
const SEG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"], MIRROR = { a: "a", b: "f", c: "e", d: "d", e: "c", f: "b", g: "g" }, LAST = 2100, RACE = 2;
const HW = 284.5, HH = 160, W = 21, H = 36, PITCH = 30, PW = 67, PH = 28;   // half the view at zoom 1; a digit, the step to the next one, half the plate
// one bar of a digit w wide and h high: [x, y from its middle, width, height]
const barOf = (k, w, h, t) => { const lie = [0, { a: 1, g: 0, d: -1 }[k] * h / 2, w - t * 0.8, t], side = "ef".includes(k) ? -1 : 1, up = "bf".includes(k) ? 1 : -1; return "agd".includes(k) ? lie : [side * w / 2, up * h / 4, t, h / 2 - t * 0.8]; };
function yearAt(SK, b, END) {
  let i = 0; while (i + 1 < SK.length && b >= SK[i + 1].b) i++; const S = SK[i], n = SK[i + 1], b1 = n ? n.b - RACE : END - 4, y1 = n ? n.year : LAST, slow = n ? S.year + (y1 - S.year) * 0.4 : LAST;
  if (b <= b1) return Math.round(S.year + (slow - S.year) * Math.floor((b - S.b) / 2) * 2 / Math.max(2, b1 - S.b)); if (!n) return LAST; const u = Math.min(1, (b - b1) / (RACE - 0.25)); return Math.round(slow + (y1 - slow) * u * u * (3 - 2 * u));
}
// the bars that are lit at beat b: a place 0..3 on the plate and a bar's letter each
const lit = (SK, b, END, FACE) => { const t = String(yearAt(SK, b, END)).padStart(4, "0"), on = new Set(), m = b >= FACE[0] && b < FACE[1]; for (let i = 0; i < 4; i++) for (const k of SEG[+t[i]]) on.add(m ? (3 - i) + MIRROR[k] : i + k); return on; };
// what somebody in front of the screen reads there
const readCounter = (SK, b, END, FACE) => { const on = lit(SK, b, END, FACE), m = b >= FACE[0] && b < FACE[1]; return [0, 1, 2, 3].map(i => { const at = m ? 3 - i : i, seen = "abcdefg".split("").filter(k => on.has(at + (m ? { a: "a", b: "f", c: "e", d: "d", e: "c", f: "b", g: "g" }[k] : k))).join(""); return SEG.findIndex(q => q.split("").sort().join("") === seen); }).join(""); };
function clock(A) {
  const { Q, c, K, FX, trg, xB, SKINS: SK, FACE, END } = A, { rect, bar, mix } = Q, al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), z0 = A.ZOOMS[0][1], home = z => [-HW / z + 14 + PW, HH / z - 12 - PH], hud = c.hideAtStart(c.group()), G = [A.sky, hud], [hx, hy0] = home(z0), hy = A.cam0 + hy0, flipped = b => b >= FACE[0] && b < FACE[1];
  // the plate, the bars that are out, the bars that are lit
  rect(hx - PW, hy - PH + 5, hx + PW, hy + PH - 5, "#0c0b1c", "T4", 80, G); rect(hx - PW + 5, hy - PH, hx + PW - 5, hy + PH, "#0c0b1c", "T4", 80, G); rect(hx - PW + 3, hy - PH + 6, hx + PW - 3, hy + PH - 6, "#8a7fb0", "T4", 81, G); rect(hx - PW + 6, hy - PH + 3, hx + PW - 6, hy + PH - 3, "#8a7fb0", "T4", 81, G); rect(hx - PW + 5.5, hy - PH + 5.5, hx + PW - 5.5, hy + PH - 5.5, "#17152c", "T4", 82, G);
  const lamp = c.channel([255, 216, 120], { own: true }), seg = [0, 1, 2, 3].map(i => { const x = hx + (i - 1.5) * PITCH, m = {};
    for (const k of "abcdefg") { const g = m[k] = c.group(), [p, q, w, h] = barOf(k, W, H, 5), o = { z: "T4", sx: w / 30, sy: h / 30 }; Q.put(211, x + p, hy + q, { ...o, ch: Q.C("#2b2748"), zo: 83, groups: G }); Q.put(211, x + p, hy + q, { ...o, ch: lamp, zo: 84, groups: [...G, g] }); } return m; });
  const show = b => lit(SK, b, END, FACE);
  let now = show(0); seg.forEach((m, i) => { for (const k in m) al(-15, m[k], now.has(i + k) ? 1 : 0, 0); });
  for (let q = 1; q < END * 4; q++) { const b = q / 4, nx = show(b), x = Math.max(4, xB(b)); if (x >= A.xEnd - 5) break; for (const k of new Set([...now, ...nx])) if (now.has(k) !== nx.has(k)) al(x, seg[+k[0]][k[1]], nx.has(k) ? 1 : 0, 0); now = nx; }
  al(xB(2.5), hud, 1, 0.5);
  // it keeps its corner when the camera goes further out or closer in
  for (let i = 1; i < A.ZOOMS.length; i++) { const [b, z] = A.ZOOMS[i], p = home(A.ZOOMS[i - 1][1]), q = home(z), quick = b === 271.6; trg.push(K.move(xB(b), hud, +(q[0] - p[0]).toFixed(2), +(q[1] - p[1]).toFixed(2), quick ? 0.25 : 1.1, quick ? 3 : 1)); }
  // its light: a lamp, a green screen, cold blue
  for (const [b, col] of [[184, [255, 200, 90]], [231, [120, 255, 190]], [271, [140, 226, 255]]]) trg.push(K.colour(xB(b), lamp, col, 0.6));

  // ---- the change: hands race round a great clock behind him, then the new year stands in the sky
  const face = c.hideAtStart(c.group()), hub = c.group(), h1 = c.group(), h2 = c.group(), y = A.cam0, g = [A.sky, face], pale = "#fff4d8", R = 118; Q.put(211, 0, y, { groups: [A.sky, hub], props: { 135: "1" } });
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, l = i % 3 ? 12 : 24; bar((R - l) * Math.sin(a), y + (R - l) * Math.cos(a), R * Math.sin(a), y + R * Math.cos(a), i % 3 ? 4 : 7, pale, "B4", 60, g); } bar(0, y - 14, 0, y + R - 14, 6, pale, "B4", 61, [...g, h1]); bar(0, y - 10, 0, y + R * 0.55, 9, pale, "B4", 61, [...g, h2]);
  SK.forEach((S, i) => { if (!i || !A.vis(S.b - 4, S.b + 5)) return; const a = xB(S.b - RACE - 0.25), t = +(c.tAt(xB(S.b)) - c.tAt(a)).toFixed(2); al(a, face, 0.6, 0.25); trg.push(K.rotate(a, h1, 1080, t, { centre: hub, ease: 1 }), K.rotate(a, h2, 90, t, { centre: hub, ease: 1 })); al(xB(S.b), face, 0, 0.3);
    // (ahead of him and a moment late, or the gate stands in the middle of it)
    if (S.quiet) return;   // something else is written there already (the count down to 2000)
    // (seven bars a digit here too, none over another: see-through letters show every overlap. No outline: outlined it read as something to stand on)
    const big = c.hideAtStart(c.group()), t4 = String(S.year); for (let j = 0; j < 4; j++) for (const k of SEG[+t4[j]]) { const m = flipped(S.b), [p, q, w, h] = barOf(m ? MIRROR[k] : k, 62, 112, 17); Q.put(211, 80 + ((m ? 3 - j : j) - 1.5) * 90 + p, y + 22 + q, { ch: Q.C(S.b < 128 ? "#2a2a5c" : pale), z: "B4", zo: 62, sx: w / 30, sy: h / 30, groups: [A.sky, big] }); }
    al(xB(S.b + 0.7), big, S.b < 128 ? 0.72 : 0.8, 0.12); al(xB(S.b + 2.6), big, 0, 0.7); });
}
module.exports = { clock, yearAt, readCounter };
if (require.main === module) { const { SKINS } = require("./turnskins.js"); for (let b = 0; b <= 400; b += 4) process.stdout.write(b + ":" + yearAt(SKINS, b, 400) + (b % 40 === 36 ? "\n" : "  ")); console.log(); }
