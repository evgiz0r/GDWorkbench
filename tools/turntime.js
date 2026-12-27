// tools/turntime.js -- the YEAR on the screen while he climbs through time (Evgeni 2026-12-24: "like years, somewhere on the screen", then "I want it to be
// clear somewhere that that's the year ... the flashing of the year is not that amazing"). For any level whose parts are times.
//   clock({ Q, c, K, trg, xB, cam0, sky, ZOOMS, SKINS, YEARS, FACE, xEnd, END })
//   one plate in the corner behind him, where nothing he has yet to do can be: a picture of the time (SKINS[i].icon), words that say what is counted
//   ("MILLION YEARS AGO", "YEARS BC", "THE YEAR") and four digits that run with the music. No flash, no big numbers: what changes is what happens on the
//   screen (tools/turnplaces.js). A digit is seven bars, so a new number is a few alpha triggers and no objects.
//   between the two mirror portals (FACE) the picture is the wrong way round: digits are lit in the mirrored order there and the words are a mirrored copy
//   countAt(YEARS, b) = { n, unit } on the plate at beat b;  readCounter(YEARS, b, FACE) = the digits somebody in front of the screen reads
"use strict";
const GLYPH = require("./glyphs.js");
const SEG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"], MIRROR = { a: "a", b: "f", c: "e", d: "d", e: "c", f: "b", g: "g" };
const HW = require("../lib/camera.js").NARROW_HW, HH = 160, W = 20, H = 33, PITCH = 28, PW = 92, PH = 33, DX = 24, DY = -8;   // half the view at zoom 1, on the narrowest screen (16:10: placed from a 16:9 edge its left end was cut on Evgeni's laptop, 2026-12-27); a digit, the step to the next, half the plate, the digits' place on it
// one bar of a digit w wide and h high: [x, y from its middle, width, height]
const barOf = (k, w, h, t) => { const side = "ef".includes(k) ? -1 : 1, up = "bf".includes(k) ? 1 : -1; return "agd".includes(k) ? [0, { a: 1, g: 0, d: -1 }[k] * h / 2, w - t * 0.8, t] : [side * w / 2, up * h / 4, t, h / 2 - t * 0.8]; };
function countAt(Y, b) {
  let i = 0, unit = Y[0][2]; while (i + 1 < Y.length && b >= Y[i + 1][0]) i++; for (let j = 0; j <= i; j++) if (Y[j][2]) unit = Y[j][2];
  const p = Y[i], q = Y[i + 1]; if (!q || q[2] && q[2] !== unit) return { n: p[1], unit }; const u = (b - p[0]) / Math.max(1e-6, q[0] - p[0]); return { n: Math.round(p[1] + (q[1] - p[1]) * u), unit };
}
const turned = (b, F) => b >= F[0] && b < F[1];
// the bars that are lit at beat b: a place 0..3 on the plate and a bar's letter each
const lit = (Y, b, F) => { const t = String(countAt(Y, b).n).padStart(4, " "), on = new Set(), m = turned(b, F); for (let i = 0; i < 4; i++) if (t[i] !== " ") for (const k of SEG[+t[i]]) on.add(m ? (3 - i) + MIRROR[k] : i + k); return on; };
const readCounter = (Y, b, F) => { const on = lit(Y, b, F), m = turned(b, F); return [0, 1, 2, 3].map(i => { const at = m ? 3 - i : i, seen = "abcdefg".split("").filter(k => on.has(at + (m ? MIRROR[k] : k))).join(""), n = SEG.findIndex(q => q.split("").sort().join("") === seen); return seen ? n : ""; }).join(""); };

// ---- the picture of each time, about (0, 0), 38 wide: D = { rect, disk, bar, poly }
const CREAM = "#fff0cc", GOLD = "#ffcf70";
const ICON = {
  cell: D => { D.disk(0, 0, 34, 30, "#7fd8b8"); D.disk(5, -2, 12, 12, "#2f7f78", 1); D.disk(-8, 6, 5, 5, "#eafff2", 1); }, dino: D => { D.poly([[-16, -14], [-6, -14], [-2, 0], [18, 2], [18, 10], [4, 16], [-8, 12]], "#9cc488"); D.rect(4, -3, 17, 0, "#9cc488"); D.disk(3, 10, 4, 4, "#2a2430", 1); },
  fire: D => { D.poly([[-11, -14], [11, -14], [15, -2], [6, 8], [2, 18], [-7, 6], [-14, 0]], "#ff9a48"); D.poly([[-6, -14], [6, -14], [6, -4], [0, 6], [-6, -4]], "#ffe28a", 1); }, flake: D => { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; D.bar(-16 * Math.cos(a), -16 * Math.sin(a), 16 * Math.cos(a), 16 * Math.sin(a), 4, "#cfeeff"); } },
  pyramid: D => { D.poly([[-19, -13], [19, -13], [0, 16]], "#f4cf8c"); D.poly([[4, -13], [19, -13], [0, 16]], "#c88f58", 1); }, castle: D => { D.rect(-15, -14, 15, 4, "#c8a8c0"); for (const u of [-15, -4, 7]) D.rect(u, 4, u + 8, 11, "#c8a8c0"); D.rect(-4, -14, 4, -3, "#4c3450", 1); },
  sail: D => { D.poly([[-17, -6], [17, -6], [11, -15], [-11, -15]], "#c88a60"); D.poly([[-2, -4], [-2, 17], [-15, -4]], CREAM); D.poly([[1, -4], [1, 14], [14, -4]], CREAM); }, train: D => { D.rect(-16, -8, 12, 3, "#c8a0b8"); D.rect(-16, 3, -5, 13, "#c8a0b8"); D.rect(4, 3, 9, 14, "#c8a0b8"); D.poly([[12, -8], [18, -8], [12, 0]], GOLD); for (const u of [-10, 0, 9]) D.disk(u, -10, 9, 9, GOLD, 1); },
  tower: D => { D.rect(-11, -15, 11, 2, "#b0a0d8"); D.rect(-7, 2, 7, 10, "#b0a0d8"); D.poly([[-4, 10], [4, 10], [0, 19]], GOLD); for (const u of [-6, 3]) for (const v of [-11, -4]) D.rect(u, v, u + 3, v + 4, GOLD, 1); }, screen: D => { D.rect(-17, -9, 17, 14, "#6adcb4"); D.rect(-14, -6, 14, 11, "#0c2a2c", 1); D.rect(-9, -15, 9, -11, "#6adcb4"); D.bar(-9, 5, -3, 1, 3, "#c8ffe6", 2); D.bar(-3, 1, -9, -3, 3, "#c8ffe6", 2); },
  spark: D => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, r = i % 2 ? 11 : 17; D.bar(-r * Math.cos(a), -r * Math.sin(a), r * Math.cos(a), r * Math.sin(a), 3.4, i % 2 ? "#ff9ad0" : "#ffe27a"); } }, rocket: D => { D.poly([[19, 4], [2, 9], [-14, 7], [-17, 1], [-8, -2], [8, 0]], "#e8e4f8"); D.poly([[6, 1], [-10, -13], [-18, -15], [-12, -2]], "#8a90d8", 1); D.poly([[-2, 8], [-12, 16], [-16, 16], [-11, 7]], "#8a90d8"); D.rect(-20, 2, -16, 5, "#7ff0ff", 1); },
  robot: D => { D.rect(-15, -12, 15, 11, "#a8a4d8"); D.rect(-10, -4, -3, 5, "#2c2a50", 1); D.rect(3, -4, 10, 5, "#2c2a50", 1); D.rect(-1.5, 11, 1.5, 17, "#a8a4d8"); D.rect(-3, 15, 3, 19, GOLD, 1); }, planet: D => { D.disk(0, 0, 25, 25, "#ffb878"); D.bar(-19, -7, 19, 7, 4, CREAM, 1); },
  heart: D => { D.poly([[-15, 3], [15, 3], [0, -15]], "#ff9ab0"); D.disk(-7.5, 5, 16, 16, "#ff9ab0"); D.disk(7.5, 5, 16, 16, "#ff9ab0"); D.rect(-2.5, -7, 2.5, 8, "#ffffff", 1); D.rect(-7.5, -2, 7.5, 3, "#ffffff", 1); },
  jump: D => { for (const [u, c] of [[-12, "#7fe0ea"], [12, "#c8a0ff"]]) { D.rect(u - 5, -16, u - 2, 16, c); D.rect(u + 2, -16, u + 5, 16, c); D.rect(u - 5, 13, u + 5, 16, c); D.rect(u - 5, -16, u + 5, -13, c); } D.bar(-9, 0, 7, 0, 3, CREAM, 1); D.bar(3, 5, 8, 0, 3, CREAM, 1); D.bar(3, -5, 8, 0, 3, CREAM, 1); },
  dome: D => { D.poly(Array.from({ length: 9 }, (_, i) => [16 * Math.cos(i / 8 * Math.PI), -8 + 19 * Math.sin(i / 8 * Math.PI)]), "#8fb4f0"); D.rect(-19, -13, 19, -8, "#d8e0ff"); for (const [u, h] of [[-8, 7], [-1, 12], [6, 5]]) D.rect(u, -8, u + 5, -8 + h, GOLD, 1); },
};
function clock(A) {
  const { Q, c, K, trg, xB, SKINS: SK, YEARS: Y, FACE, END } = A, { rect } = Q, al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), z0 = A.ZOOMS[0][1], home = z => [-HW / z + 14 + PW, HH / z - 12 - PH], hud = c.hideAtStart(c.group()), G = [A.sky, hud], [hx, hy0] = home(z0), hy = A.cam0 + hy0;
  for (const [e, col, zo] of [[0, "#0c0b1c", 80], [2.5, "#a89cc8", 81], [5, "#17152c", 82]]) { rect(hx - PW + e, hy - PH + 6, hx + PW - e, hy + PH - 6, col, "T4", zo, G); rect(hx - PW + 6, hy - PH + e, hx + PW - 6, hy + PH - e, col, "T4", zo, G); }
  // four digits. The picture, the words: a copy for each way round
  const lamp = c.channel([255, 216, 120], { own: true }), at = m => hx + (m ? -DX : DX), sets = [0, 1].map(m => { const g = c.group(); if (m) al(-16, g, 0, 0); else { al(xB(FACE[0]), g, 0, 0); al(xB(FACE[1]), g, 1, 0); } if (m) { al(xB(FACE[0]), g, 1, 0); al(xB(FACE[1]), g, 0, 0); }
    return { g, seg: [0, 1, 2, 3].map(i => { const x = at(m) + (i - 1.5) * PITCH, q = {}; for (const k of "abcdefg") { const s = q[k] = c.group(), [p, r, w, h] = barOf(k, W, H, 4.8), o = { z: "T4", sx: w / 30, sy: h / 30 }; Q.put(211, x + p, hy + DY + r, { ...o, ch: Q.C("#2b2748"), zo: 83, groups: [...G, g] }); Q.put(211, x + p, hy + DY + r, { ...o, ch: lamp, zo: 84, groups: [...G, g, s] }); } return q; }) }; });
  let now = lit(Y, 0, FACE); sets.forEach(S => S.seg.forEach((m, i) => { for (const k in m) al(-15, m[k], now.has(i + k) ? 1 : 0, 0); }));
  for (let b = 0.25; b < END; b += b >= (A.FAST || END) ? 0.125 : 0.25) { const nx = lit(Y, b, FACE), x = Math.max(4, xB(b)), m = turned(b, FACE), flip = b === FACE[0] || b === FACE[1]; if (x >= A.xEnd - 5) break; for (const k of flip ? [0, 1, 2, 3].flatMap(i => "abcdefg".split("").map(l => i + l)) : new Set([...now, ...nx])) if (flip || now.has(k) !== nx.has(k)) al(x, sets[m ? 1 : 0].seg[+k[0]][k[1]], nx.has(k) ? 1 : 0, 0); now = nx; }
  const flat = (o, m) => { if (!m) return; o.x = 2 * hx - o.x; if (o.rot) o.rot = -o.rot; }, swap = (g, a, b) => { if (a > 0) { al(-16, g, 0, 0); al(xB(a), g, 1, 0); } if (b < END) al(xB(b), g, 0, 0); };
  // the words
  const U = []; for (let b = 0; b < END; b += 0.25) { const u = countAt(Y, b).unit, m = turned(b, FACE), l = U[U.length - 1]; if (l && l.u === u && l.m === m) l.b1 = b + 0.25; else U.push({ u, m, b0: b, b1: b + 0.25 }); }
  for (const u of U) { const g = c.group(); for (const o of GLYPH.text(hx + DX, hy + PH - 14, u.u, { h: 6.9, style: "clean", ch: Q.C("#e4dcf8"), layer: 11, z: 84, g: A.sky })) { o.props["57"] += "." + hud + "." + g; flat(o, u.m); A.out.push(o); } swap(g, u.b0, u.b1); }
  // the pictures
  SK.forEach((S, i) => { const f = ICON[S.icon]; if (!f) return; const b1 = SK[i + 1] ? SK[i + 1].b : 999, m = turned(S.b, FACE), g = c.group(), x = hx + (m ? 1 : -1) * (PW - 28), y = hy, s = m ? -1 : 1, P = [...G, g];
    f({ rect: (a, b, d, e, col, z = 0) => rect(Math.min(x + s * a, x + s * d), y + b, Math.max(x + s * a, x + s * d), y + e, col, "T4", 84 + z, P), disk: (a, b, w, h, col, z = 0) => Q.disk(x + s * a, y + b, w, h, col, "T4", 84 + z, P), bar: (a, b, d, e, w, col, z = 0) => Q.bar(x + s * a, y + b, x + s * d, y + e, w, col, "T4", 84 + z, P), poly: (p, col, z = 0) => { const q = p.map(v => [x + s * v[0], y + v[1]]); Q.poly(s < 0 ? q.reverse() : q, col, "T4", 84 + z, P); } }); swap(g, S.b, b1); });
  al(xB(2.5), hud, 1, 0.5);
  // GD turns the whole picture over in half a second at a mirror portal, the plate with it (seen in real GD, 2026-12-27: squashed and back to front): it is away for that
  // moment. It runs to the very end (Evgeni 2026-12-27: "the clock doesn't stop"): the caller holds A.sky to the CAMERA for the last beats, as GD's camera stops before he does
  for (const b of FACE) { al(xB(b - 0.5), hud, 0, 0.15); al(xB(b + 1.6), hud, 1, 0.25); }
  // it keeps its corner when the camera goes further out or closer in
  for (let i = 1; i < A.ZOOMS.length; i++) { const [b, z] = A.ZOOMS[i], p = home(A.ZOOMS[i - 1][1]), q = home(z), quick = b === 271.6; trg.push(K.move(xB(b), hud, +(q[0] - p[0]).toFixed(2), +(q[1] - p[1]).toFixed(2), quick ? 0.25 : 1.1, quick ? 3 : 1)); }
  // its light: a lamp, a green screen, cold blue
  for (const [b, col] of [[231, [120, 255, 190]], [271, [140, 226, 255]]]) trg.push(K.colour(xB(b), lamp, col, 0.6));
}
module.exports = { clock, countAt, readCounter, ICON };
if (require.main === module) { const { YEARS } = require("./turnskins.js"), END = require("./turnplay.js").ENDB; for (let b = 0; b <= END; b += 4) { const q = countAt(YEARS, b); process.stdout.write(`${b}: ${q.n} ${q.unit}${b % 20 === 16 ? "\n" : " | "}`); } console.log(); }
