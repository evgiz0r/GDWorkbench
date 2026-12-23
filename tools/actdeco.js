// tools/actdeco.js -- THE ACTS of a long level: each part of the song looks, lights up and moves in its own way (used by tools/forgedeco.js).
// usage: node tools/actdeco.js list            (the looks, the structure skins, the sky effects)
//        brief / spec "dress": { "style": "forge", "acts": [ { "t": 0, "look": "abyss", "turn": "steel", "skin": "contour", "fx": ["beams"], ... } ],
//                                "bang": { "t": 189.1 } }     t = level seconds; an act runs until the next one starts
//
// Evgeni 2026-12-23 on the full Hellgate: "much more dark and I guess color changing, much more effects that are seen but not ruining the
// gameplay ... a lot of different phases and vibes. And these are not felt at all ... one of the biggest beats in the level, and it's
// just nothing ... The structures are still half empty, half with squares". So:
//   looks   night palettes: near-dark skies and dark bodies, the light sits on the edges and falls off into the structure
//   skins   what fills a structure, whole, edge to edge, never framed windows: another material in each act, lit up by waves of light
//   fx      things that happen in the sky behind the play: fire rain, lightning, beams, light running up the sky, a sunburst
//   bang    the song's biggest hit: the light goes out before it, the world bursts open on it
// act keys: look, turn (the sky's second look halfway through each section), looks [..] (one per section instead of look), skin / skins [..],
//   turnSkin (another skin from the middle of each section on), spikes / saws (a hazard design, see HAZ), touch (what a landing or jump leaves), fx [..], belt (true: the moving belts of the forge on the edges), scenes [..] (places of tools/hellscenes.js, in order),
//   beat (light runs over the structures every n beats, 2), pillars (false: none), rain (0-1, how thick the fire rain is),
//   works [..] | false (the machines in the big walls, tools/wallworks.js), wallSkin (the lower smooth wall's material, else OTHER[skin]),
//   breath (beats between two changes of the light inside a part, 8; false: none; also for the whole level as dress.breath; LIGHTS)
// Rules: all of it stands behind the play (B layers) or inside solid cells; hazards stay the strongest contrast; no rings, discs, dots,
// frames or slabs. Channels 928-944.
"use strict";
const AC = { SKIN: 928, FACE: 932, FACE2: 933, RAIN: 934, BOLT: 935, RAY: 936, RAY2: 937, TOUCH: 938, BEAM: 939, FLASH: 940, VEIL: 941, G1: 942, G2: 943, G3: 944, VN: 945, VG: 949, HG: 950, HZ: 951, FC: 954, HB: 958, HL: 959 };
const NS = 4, NV = 4, NH = 3, NF = 4;   // so many skin lights, crack lights, hazard lights, facet lights
const CRACK_GAP = 0.95;   // blocks between one crack and the next
// AIR: the sky from its top down to the horizon. dim 1: taken as written
const LOOKS = {
  abyss: { dim: 1, AIR: [[5, 5, 17], [10, 9, 32], [34, 15, 50], [128, 44, 58]], BODY: [25, 21, 48], DEEP: [20, 17, 40], SLOT: [9, 7, 18], STRIPE: [255, 118, 70], LINE: [178, 154, 255], MOLT: [255, 128, 62], IRON: [48, 44, 80] },
  steel: { dim: 1, AIR: [[3, 9, 20], [6, 20, 37], [13, 43, 64], [158, 81, 43]], BODY: [14, 34, 52], DEEP: [11, 28, 44], SLOT: [4, 12, 20], STRIPE: [255, 138, 62], LINE: [118, 214, 255], MOLT: [255, 146, 66], IRON: [34, 66, 90] },
  war: { dim: 1, AIR: [[11, 2, 6], [29, 3, 8], [66, 9, 8], [168, 58, 21]], BODY: [54, 11, 13], DEEP: [44, 8, 11], SLOT: [18, 3, 5], STRIPE: [255, 92, 32], LINE: [255, 122, 66], MOLT: [255, 132, 46], IRON: [84, 28, 28] },
  storm: { dim: 1, AIR: [[7, 6, 20], [17, 10, 37], [46, 16, 48], [163, 50, 48]], BODY: [38, 18, 52], DEEP: [31, 14, 43], SLOT: [12, 5, 18], STRIPE: [255, 104, 92], LINE: [255, 128, 156], MOLT: [255, 126, 76], IRON: [68, 38, 82] },
  crystal: { dim: 1, AIR: [[6, 4, 27], [14, 8, 49], [43, 19, 80], [144, 60, 133]], BODY: [32, 20, 80], DEEP: [26, 16, 66], SLOT: [10, 6, 28], STRIPE: [255, 118, 206], LINE: [204, 158, 255], MOLT: [255, 140, 190], IRON: [62, 46, 120] },
  deep: { dim: 1, AIR: [[2, 6, 17], [6, 18, 42], [14, 44, 76], [66, 114, 146]], BODY: [11, 27, 52], DEEP: [9, 22, 43], SLOT: [3, 9, 18], STRIPE: [255, 176, 98], LINE: [136, 204, 255], MOLT: [255, 182, 104], IRON: [32, 58, 92] },
  hush: { dim: 1, AIR: [[2, 2, 7], [4, 4, 13], [10, 9, 24], [44, 30, 54]], BODY: [13, 12, 26], DEEP: [11, 10, 22], SLOT: [4, 4, 9], STRIPE: [214, 196, 236], LINE: [206, 206, 236], MOLT: [226, 206, 236], IRON: [34, 32, 54] },
  neon: { dim: 1, AIR: [[18, 4, 34], [46, 8, 58], [88, 17, 60], [153, 73, 56]], BODY: [62, 15, 74], DEEP: [50, 12, 61], SLOT: [20, 4, 25], STRIPE: [96, 224, 255], LINE: [255, 146, 214], MOLT: [255, 156, 120], IRON: [98, 40, 112] },
  blood: { dim: 1, AIR: [[8, 0, 4], [27, 0, 8], [70, 4, 15], [176, 34, 27]], BODY: [44, 5, 17], DEEP: [36, 4, 14], SLOT: [15, 1, 6], STRIPE: [255, 66, 58], LINE: [255, 92, 84], MOLT: [255, 106, 62], IRON: [76, 20, 36] },
  blaze: { dim: 1, AIR: [[34, 5, 10], [112, 20, 12], [208, 74, 22], [250, 172, 84]], BODY: [98, 24, 12], DEEP: [80, 18, 10], SLOT: [34, 7, 5], STRIPE: [255, 206, 78], LINE: [255, 238, 176], MOLT: [255, 216, 104], IRON: [126, 50, 24] },
  dawn: { dim: 1, AIR: [[22, 14, 52], [80, 38, 90], [198, 98, 92], [255, 214, 152]], BODY: [58, 32, 72], DEEP: [47, 26, 59], SLOT: [18, 10, 25], STRIPE: [255, 184, 112], LINE: [255, 216, 176], MOLT: [255, 192, 116], IRON: [96, 62, 108] },
  home: { dim: 1, AIR: [[8, 10, 34], [28, 27, 74], [108, 62, 106], [255, 172, 112]], BODY: [32, 28, 68], DEEP: [26, 23, 56], SLOT: [10, 9, 24], STRIPE: [255, 176, 112], LINE: [255, 206, 158], MOLT: [255, 184, 108], IRON: [64, 56, 104] },
};
const SKINS = { strata: "folded bands of old rock over the whole body, every other band sliding against its neighbours", facet: "cut crystal: facets that catch the light in turn, lit seams between them", hatch: "slanted bars whole across the structure, two sets of them sliding past each other on the beat",
  flute: "organ pipes: a pipe a column, in each a piston stamping on the beat", arrows: "lanes of chevrons driving on, dashes coming back between them", circuit: "bundled conductors bending together, current running along them", louvre: "a slat in every cell, all turning a quarter turn: half of them on one beat, the rest on the next",
  vein: "cut rock with lightning in it: thin white-hot forked cracks, a tight glow, light running from the edge to their tips" };
// the lower one of two smooth walls wears another material than the upper one (act key "wallSkin")
const OTHER = { strata: "hatch", hatch: "circuit", circuit: "strata", arrows: "strata", flute: "hatch", facet: "hatch", vein: "hatch", louvre: "strata" };
const ALIAS = { contour: "strata", brick: "louvre" };   // (names of the first version, 2026-12-23, in older briefs)
// what a hazard looks like over each skin (act key "spikes" / "saws" for another one): spikes blade, horn, crystal, flame; saws buzz, claw
const HAZ = { strata: ["blade", "buzz"], circuit: ["prong", "claw"], hatch: ["horn", "buzz"], louvre: ["prong", "buzz"], arrows: ["crystal", "claw"], flute: ["blade", "claw"], facet: ["crystal", "claw"], vein: ["flame", "buzz"] };
const FXS = { rain: "fire rain: slanted sparks with a fading tail, falling on the beat", bolts: "lightning on the bars and hits, the sky lights up behind it", aurora: "curtains of light hanging in the sky, a slow wave running along their folds",
  beams: "wide light beams swaying up from the horizon",
  sweep: "light runs up the sky from the horizon every other bar", burst: "a great sunburst turning behind everything" };   // ("tail" and "slash", a light behind the player, are gone: Evgeni 2026-12-23 "really looks bad ... too crude"; old briefs that name them get nothing for it)
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

// the extra colours of a look (channel -> rgb), for paletteOf in forgedeco.js
function palette(L) {
  const p = { [AC.FACE]: mix(L.BODY, L.IRON, 0.42), [AC.FACE2]: mix(L.BODY, L.SLOT, 0.5), [AC.RAIN]: mix(L.MOLT, L.LINE, 0.25), [AC.BOLT]: mix(L.LINE, [255, 255, 255], 0.6), [AC.RAY]: L.AIR[3], [AC.RAY2]: mix(L.AIR[3], L.AIR[2], 0.5),
    [AC.TOUCH]: mix(L.LINE, [255, 255, 255], 0.62), [AC.BEAM]: mix(L.LINE, [255, 255, 255], 0.35), [AC.FLASH]: mix(L.LINE, [255, 255, 255], 0.7), [AC.VEIL]: mix(L.AIR[0], [0, 0, 0], 0.4) };
  p[AC.G1] = mix(L.BODY, L.LINE, 0.52); p[AC.G2] = mix(L.BODY, L.LINE, 0.3); p[AC.G3] = mix(L.BODY, L.LINE, 0.14);
  for (let k = 0; k < NS; k++) p[AC.SKIN + k] = skinRest(L);
  for (let k = 0; k < NF; k++) p[AC.FC + k] = facetRest(L, k); for (let k = 0; k < NV; k++) p[AC.VN + k] = veinRest(L); for (let k = 0; k < NH; k++) p[AC.HZ + k] = hazRest(L);
  p[AC.VG] = L.MOLT; p[AC.HG] = L.STRIPE; p[AC.HB] = mix(L.SLOT, [0, 0, 0], 0.7); p[AC.HL] = mix(mix(L.SLOT, [0, 0, 0], 0.2), L.STRIPE, 0.34);
  return p;
}
const WHITE = [255, 255, 255], skinRest = L => mix(mix(L.BODY, L.IRON, 0.8), L.LINE, 0.2), skinLit = L => mix(L.STRIPE, L.IRON, 0.12);
const facetRest = (L, k) => mix(mix(k ? L.BODY : L.SLOT, L.IRON, [0.45, 0.12, 0.42, 0.75][k]), L.LINE, [0, 0.03, 0.06, 0.11][k]), facetLit = (L, k) => mix(facetRest(L, k), L.LINE, 0.3), veinRest = L => mix(L.MOLT, WHITE, 0.6), hazRest = L => mix(L.STRIPE, L.SLOT, 0.28);
// how strong each blending channel is (0-1 as seen; forgedeco.js writes GD's own opacity for it)
const GLOW = { [AC.RAIN]: 0.62, [AC.BOLT]: 0.9, [AC.RAY]: 0.2, [AC.RAY2]: 0.13, [AC.BEAM]: 0.8, [AC.FLASH]: 0.6, [AC.VG]: 0.24, [AC.HG]: 0.26 };

// ---- THE LIGHT TURNS INSIDE A PART TOO (Evgeni 2026-12-23: "I like the bit darkening. It does change the vibe nicely. It could happen even more
// during the level ... not only on the transition"): about every `breath` beats one gentle change of the light, never the same one twice running. Only
// the sky and the bodies of the structures change: the lit outlines, the hazards, the wave's faces and everything the player touches keep their
// colours, so the play reads the same in every light. Act key / dress key "breath": beats between two changes (8) | false.
const LIGHTS = { dusk: "the sky goes down to near dark, the structures' own light stays", ink: "the structures turn to black shapes, the sky opens a little behind them", glow: "the sky sinks, the material in the structures lights up",
  warm: "all of it turns a step round the colour wheel (never into a sickly yellow green: then the other way)", cold: "and a step the other way", clear: "the part's own colours come back, a little brighter" };
const ORDER = ["dusk", "warm", "glow", "clear", "ink", "cold"];
const turnHue = ([r, g, b], deg) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 4) return [r, g, b]; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + deg + 720) % 360 / 60; const x = d * (1 - Math.abs(h % 2 - 1)), k = Math.floor(h), v = [[d, x, 0], [x, d, 0], [0, d, x], [0, x, d], [x, 0, d], [d, 0, x]][k]; return v.map(q => Math.round(q + mn)); };
const lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
// one colour under a light. role: "sky" | "body" | "skin" (what glows in a structure)
function under(kind, role, rgb, L) { const by = f => rgb.map(v => Math.round(Math.min(255, v * f))), pale = lum(L.AIR[2]) > 105;   // (a bright sky must not come nearer to the white edges)
  if (kind === "dusk") return role === "sky" ? mix(by(0.42), [4, 6, 22], 0.12) : role === "body" ? by(0.8) : rgb;
  if (kind === "ink") return role === "sky" ? by(pale ? 0.9 : 1.22) : role === "body" ? by(0.36) : by(0.62);
  if (kind === "glow") return role === "sky" ? by(0.6) : role === "body" ? rgb : mix(rgb, L.LINE, 0.34);
  if (kind === "warm" || kind === "cold") { const step = (kind === "warm" ? 1 : -1) * (role === "sky" ? 42 : 26), sick = d => { const q = turnHue(L.AIR[2], d < 0 ? -42 : 42); return q[1] > q[2] * 1.3 && q[1] > q[0] * 0.86 && q[0] > q[2] * 1.4; }, c = turnHue(rgb, sick(step) ? -step : step), f = Math.min(1.25, lum(rgb) / Math.max(1, lum(c))); return c.map(v => Math.round(Math.min(255, v * (role === "sky" ? Math.min(1, f) * 0.92 : f)))); }
  if (kind === "clear") return role === "sky" ? by(pale ? 1 : 1.16) : role === "body" ? by(1.12) : rgb;
  return rgb; }
// the changes inside one part: [{ t, kind }]. marks: times where the light changes anyway (its start, its turn, its end); impacts: [[t, strength]]
function breaths({ marks, period: P, every, impacts = [], from = 0, keep = () => true }) { const out = []; let n = from;
  for (let i = 0; i + 1 < marks.length; i++) { const a = marks[i].t, b = marks[i + 1].t, len = Math.round((b - a) / P), m = Math.max(0, Math.round(len / every) - 1);
    for (let j = 1; j <= m; j++) { const t0 = a + Math.round(len * j / (m + 1) / 2) * 2 * P, near = impacts.filter(([t]) => Math.abs(t - t0) < P * 2.6 && t > a + P * 4 && t < b - P * 4).sort((p, q) => q[1] - p[1])[0], t = near ? near[0] : t0; if (t < a + P * 3.5 || t > b - P * 3.5 || !keep(t)) continue; out.push({ t, kind: ORDER[n++ % ORDER.length], hit: !!near }); } }
  return { list: out, next: n }; }

const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---- the skins. Drawn as world-wide families of lines cut to each structure's own shape (deep(): far enough from every edge), so a
// structure of any size and form is filled from edge to edge, and the same material runs on from one structure to the next. What moves
// rides the forge's beat groups (G[section]: DL / DR 13 to the side, H1 / H2 22 down, S 26 up and down, R / L a step of 30, TA / TB a
// quarter turn): its ends slide under the light that falls in from the edge, so nothing ever leaves the structure.
// ctx: { put, box, mark, solid, comp, has(c, r) (no belt rows), any(c, r), belt(c, r), inS(x, y) in cells, lps, OL, secAt, key, DOWN, CH, G }
function skins(ctx) {
  const { put, mark, solid, comp, has, any, belt, inS, lps, OL, secAt, key, DOWN, CH, G } = ctx, n = {}, FLOOR = ctx.floor ?? -78, avoid = ctx.avoid, MG = ctx.margin || 13;
  const cells = [...solid].map(k => k.split(",").map(Number)).filter(([, r]) => r >= -3).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // a structure keeps one material: the one of its section, or from the section's middle on the act's second one (turnSkin)
  const x0of = new Map(); for (const [c, r] of cells) { const id = comp.get(key(c, r)); if (id != null && !(x0of.get(id) <= c)) x0of.set(id, c); }
  const skinOf = ctx.skinAt || ((x, id) => { const s = secAt(x), A = s.act || {}; const m = s.mid == null ? 1e9 : s.mid, x0 = (x0of.get(id) ?? 0) * 30; return A.turnSkin && x > m && (x0 > m - 300 || x > m + 300) ? A.turnSkin : s.skin; });
  const idAt = (x, y) => comp.get(key(Math.floor(x / 30), Math.floor(y / 30))), skinXY = (x, y) => skinOf(x, idAt(x, y)), skinC = (c, r) => skinOf(c * 30 + 15, comp.get(key(c, r)));
  const B = (id, x, y, a, sk) => { const o = Object.assign({ z: "T1" }, a), q = put(id, x, y, o); mark(q, idAt(x, y)); n[sk] = (n[sk] || 0) + 1; return q; };
  const grp = (x, k) => [G[secAt(x).i][k]], mod = (a, b) => ((a % b) + b) % b;
  const bar = (a, b, th, ch, zo, sk, g, lap = 0.6) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 148)); for (let i = 0; i < m; i++) { const t = (i + 0.5) / m, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    B(211, x, y, Object.assign({ ch, zo, sx: +((l / m + lap) / 30).toFixed(3), sy: +(th / 30).toFixed(3), rot: +(-Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI).toFixed(2) }, g ? { groups: g } : {}), sk); } };
  const memo = new Map(), D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
  const LINES = { circuit: 1, strata: 1, hatch: 1, arrows: 1, flute: 1 }, deep = (x, y, d) => { if (y < FLOOR) return false; if (ctx.wave && d >= 9 && ctx.wave(x)) d = 25; const k = Math.round(x / 2) * 4096 + Math.round(y / 2) + d * 1e9; let v = memo.get(k); if (v != null) return v; v = inS(x / 30, y / 30) && !belt(Math.floor(x / 30), Math.floor(y / 30));
    for (const [a, b] of D8) { if (!v) break; if (y + b * d > FLOOR - 40 && !inS((x + a * d) / 30, (y + b * d) / 30)) v = false; else if (belt(Math.floor((x + a * 5) / 30), Math.floor((y + b * 5) / 30))) v = false; } if (v && avoid && avoid(x, y)) v = false; memo.set(k, v); return v; };
  // a polyline cut to the structures wearing skin sk: calls f(run) with each run of points inside
  const cut = (pts, d, sk, f, step = 4) => { let run = []; const end = () => { if (run.length > 1) f(run); run = []; }; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / step));
      for (let j = i ? 1 : 0; j <= m; j++) { const p = [a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m, j === 0 || j === m]; if (deep(p[0], p[1], d) && skinXY(p[0], p[1]) === sk) run.push(p); else end(); } } end(); };
  const len = r => Math.hypot(r[r.length - 1][0] - r[0][0], r[r.length - 1][1] - r[0][1]);
  // where each skin is worn: stretches of x with their height
  const areas = new Map(); for (const [c, r] of cells) { const sk = skinC(c, r), k = sk + "|" + (sk === "arrows" ? 0 : Math.floor(c / 40)), A = areas.get(k) || areas.set(k, { sk, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }).get(k); A.x0 = Math.min(A.x0, c * 30); A.x1 = Math.max(A.x1, c * 30 + 30); A.y0 = Math.min(A.y0, Math.max(FLOOR, r * 30)); A.y1 = Math.max(A.y1, r * 30 + 30); }
  const S = AC.SKIN;
  for (const A of areas.values()) { const { sk, x0, x1, y0, y1 } = A;
    if (sk === "strata") {   // bands of old rock, folded; every other band slides against its neighbours like water
      for (let k = Math.floor(y0 / 23) - 1; k * 23 < y1 + 16; k++) { const f = x => k * 23 + 9 * Math.sin(x / 88 + k * 0.8) + 4.5 * Math.sin(x / 37 - k * 1.3), pts = []; for (let x = Math.floor(x0 / 38) * 38; x < x1 + 38; x += 38) pts.push([Math.max(x0, Math.min(x1, x)), f(x)]);
        const wide = mod(k, 3) === 1; cut(pts, MG, sk, run => { for (let i = 0, a = run[0]; i < run.length; i++) if (i && (run[i][2] || i === run.length - 1)) { const b = run[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 5) bar(a, b, wide ? 8.5 : mod(k, 3) ? 3.4 : 2.4, wide ? AC.FACE : S + mod(Math.floor((a[0] + b[0]) / 76) + k, NS), 2 + (wide ? 0 : 1), sk, grp((a[0] + b[0]) / 2, mod(k, 2) ? "DL" : "DR")); a = b; } }); } }
    else if (sk === "hatch") {   // slanted bars whole across the structure, each with a thin bright one beside it: two sets sliding past each other on the beat
      for (let k = Math.floor((x0 - y1) / 33) - 1; k * 33 < x1 - y0 + 33; k++) for (const [o, th, ch, zo] of [[0, 8.4, S + mod(k, NS), 3], [15.5, 2.2, AC.FACE, 2]]) { const u = k * 33 + o; cut([[u + y0, y0], [u + y1, y1]], MG + 0.5, sk, run => { if (len(run) > 9) bar(run[0], run[run.length - 1], th, ch, zo, sk, grp(run[0][0], mod(k, 2) ? "DL" : "DR"), 0); }); } }
    else if (sk === "circuit") {   // conductors in bundles, bending together, some ending at a contact; the current runs along them, and packets ride on it
      for (let k = Math.floor((y0 - 60) / 20); k * 20 < y1 + 60; k++) { const bun = Math.floor(k / 3), pts = [], J = j => Math.round((hash(j, bun, 3) - 0.5) * 3) * 20, W = 150; let y = null; for (let j = Math.floor(x0 / W) - 1; j * W < x1 + W; j++) { const a = J(j), b = J(j + 1), xe = (j + 1) * W + mod(k, 3) * 8 * Math.sign(a - b); pts.push([j * W + 34, k * 20 + a]); for (let q = 1; q < 3; q++) pts.push([j * W + 34 + q * 28, k * 20 + a]); pts.push([xe - Math.abs(b - a), k * 20 + a]); pts.push([xe, k * 20 + b]); }
        const P2 = pts.filter((p, i) => !i || p[0] > pts[i - 1][0] - 1 || p[1] !== pts[i - 1][1]); let part = []; const flush = () => { if (part.length > 1) cut(part, MG, sk, run => { if (Math.abs(run[run.length - 1][0] - run[0][0]) < 14) return; let a = run[0]; for (let i = 1; i < run.length; i++) if (run[i][2] || i === run.length - 1) { const b = run[i]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 3) bar(a, b, mod(k, 3) === 1 ? 4.6 : 2.6, S + mod(Math.floor((a[0] + b[0]) / 2 / 48) - bun, NS), 3, sk, null, 1.6); a = b; }
            for (const e of [run[0], run[run.length - 1]]) if (mod(k, 3) === 1) B(211, e[0], e[1], { ch: AC.FACE, zo: 3, sx: 0.2, sy: 0.42 }, sk); }); part = []; };
        for (const p of P2) { if (p[0] < x0 - 40 || p[0] > x1 + 40) { flush(); continue; } if (hash(Math.floor(p[0] / 75), k, 11) < 0.13) { part.push(p); flush(); continue; } part.push(p); } flush(); } }
    else if (sk === "arrows") {   // lanes two cells high, nested chevrons driving on, every lane the other way; what no lane covers carries small ones, the light running through them
      const took = new Set();
      for (let r = Math.floor(y0 / 60) * 2 + 1; r * 30 <= y1 + 30; r += 2) { const y = r * 30, fw = mod(r, 4) === 1; let run = []; const end = () => { const m = run.length, R0 = run; run = []; if (m < 3) { if (m) for (const c of R0) for (const e of [1, -1]) B(211, c * 30 + 15, y + e * 10, { ch: S + mod(c, NS), zo: 2, sx: 1, sy: 0.17, rot: (fw ? 45 : -45) * e }, sk); if (m) for (const c of R0) took.add(key(c, r)).add(key(c, r - 1)); return; } for (const c of R0) took.add(key(c, r)).add(key(c, r - 1));
          for (let i = 0; i < m - 1; i++) { const x = R0[0] * 30 + 15 + (fw ? i : i + 1) * 30, g = grp(x, fw ? "R" : "L"); for (const e of [1, -1]) B(211, x, y + e * 10.4, { ch: S + mod((fw ? 1 : -1) * (R0[0] + i), NS), zo: 2, sx: 1.12, sy: 0.17, rot: (fw ? 45 : -45) * e, groups: g }, sk); }
          for (const c of [R0[0], R0[m - 1]]) { B(211, c * 30 + 15, y, { ch: CH.BODY, zo: 3, sx: 1.02, sy: 1.72 }, sk);   // where the lane goes in under: a small standing chevron, so its end is a gate and not a bare strip (GD screenshots, 79 and 85 s, 2026-12-23)
            for (const v of [15, -15]) for (const e of [1, -1]) B(211, c * 30 + 15, y + v + e * 4.6, { ch: S + mod(c, NS), zo: 4, sx: 0.52, sy: 0.13, rot: (fw ? 45 : -45) * e }, sk); } };
        for (let c = Math.floor(x0 / 30); c * 30 < x1; c++) { const X = c * 30; if (has(c, r) && has(c, r - 1) && skinC(c, r) === sk && [[3, 25], [27, 25], [3, -25], [27, -25]].every(([a, b]) => deep(X + a, y + b, 3)) && deep(X + 15, y + 24, 13) && deep(X + 15, y - 24, 13)) run.push(c); else end(); } end(); }
      for (let r = Math.floor(y0 / 30); r * 30 < y1; r++) for (let c = Math.floor(x0 / 30); c * 30 < x1; c++) if (has(c, r) && skinC(c, r) === sk && !took.has(key(c, r)) && deep(c * 30 + 15, r * 30 + 15, 13.5)) for (const e of [1, -1]) B(211, c * 30 + 15, r * 30 + 15 + e * 4.6, { ch: S + mod(mod(r, 2) ? c : -c, NS), zo: 2, sx: 0.52, sy: 0.13, rot: (mod(r, 2) ? 45 : -45) * e }, sk); }
    else if (sk === "flute") {   // organ pipes: a pipe a column with its own shine, in each a column of light that climbs on the beat and sinks again, a bright rim on top; neighbours take turns
      for (let c = Math.floor(x0 / 30); c * 30 < x1; c++) { const x = c * 30 + 15; cut([[x, y0], [x, y1]], MG, sk, run => { const a = run[0][1], b = run[run.length - 1][1], h = b - a, at = (dx, w, ch, zo, a, b, g) => { const h = b - a, m = Math.ceil(h / 148); for (let i = 0; i < m; i++) B(211, x + dx, a + (i + 0.5) * h / m, { ch, zo, sx: +(w / 30).toFixed(3), sy: +((h / m + 0.6) / 30).toFixed(3), groups: g || [] }, sk); }; if (h < 8) return;
          at(0, 21, AC.FACE2, 2, a, b); if (h < 62) { at(0, 12, S + mod(c, NS), 4, a + h * 0.2, b - h * 0.2); return; }
          // the piston stamps 22 down: what moves starts 23 over the pipe's foot, or it came out under the block (GD, 109 and 121 s, 2026-12-23)
          const room = Math.min(h, 260), top = a + 16 + (room - 44) * (0.54 + 0.3 * Math.sin(c * 0.62) + 0.16 * Math.sin(c * 1.7)), g = grp(x, mod(c, 2) ? "H1" : "H2"), t2 = Math.max(a + 26, Math.min(b - 30, top));
          at(0, 15, AC.FC + 3, 3, a, t2 + 2); at(0, 15, AC.FC + 3, 3, Math.max(a + 23, t2 - 60), t2, g); at(0, 15, S + mod(c, NS), 4, t2, t2 + 3.6, g); if (t2 > a + 34) at(0, 9, S + mod(c, NS), 4, t2 - 9, t2 - 7, g); }); } } }
  // a slat in every cell, all of them turning a quarter turn: half of them on one beat, the other half on the next
  // cut rock and cut crystal: a big facet over 2 x 2 cells, small ones where that doesn't fit; each on one of the facet lights, a seam along its long side
  const took = new Set(); for (const pass of [2, 1]) for (const [c, r] of cells) { const sk = skinC(c, r), x = c * 30 + 15, y = r * 30 + 15; if (!has(c, r)) continue;
    if (sk === "louvre") { if (pass === 1) B(211, x, y, { ch: S + mod(c + r, NS), zo: 3, sx: 0.84, sy: 0.2, rot: mod(c + r, 2) ? 45 : -45, groups: grp(x, mod(c, 2) ? "TA" : "TB") }, sk); continue; }
    if (sk !== "facet" && sk !== "vein") continue; if (took.has(key(c, r))) continue; const h = hash(c, r), q = Math.floor(h * 4), seam = sk === "facet" ? h * 13 % 1 < 0.72 : h * 13 % 1 < 0.2;
    if (pass === 2) { if (mod(c + (mod(r, 4) >> 1), 2) || mod(r, 2) || ![[1, 0], [0, 1], [1, 1]].every(([a, b]) => has(c + a, r + b) && !took.has(key(c + a, r + b)))) continue; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) took.add(key(c + a, r + b)); }
    const s = pass, X = x + (s - 1) * 15, Y = y + (s - 1) * 15; B(693, X, Y, { ch: AC.FC + Math.floor(h * 17 % 1 * NF), zo: 2, s, flipX: !!(q & 1), flipY: !!(q & 2) }, sk);
    if (seam) B(211, X, Y, { ch: S + mod(c + r, NS), zo: 3, sx: +(s * 1.41).toFixed(3), sy: +((s === 2 ? 2.6 : 1.9) / 30).toFixed(3), rot: ((q & 1) ^ ((q & 2) >> 1)) ? -45 : 45 }, sk); }
  // where a curve cuts through the cells: the same crystal in half size, up to the light along the edge
  if (ctx.fine) for (const [c, r] of cells) { const sk = skinC(c, r); if ((sk !== "facet" && sk !== "vein" && sk !== "louvre") || took.has(key(c, r)) || (has(c, r) && sk === "louvre") || !ctx.fine(c, r)) continue; if (has(c, r)) continue;
    for (const a of [0, 1]) for (const b of [0, 1]) { const x = c * 30 + 7.5 + a * 15, y = r * 30 + 7.5 + b * 15; if (![[-7, -7], [7, -7], [-7, 7], [7, 7]].every(([u, v]) => inS((x + u) / 30, (y + v) / 30)) || (avoid && avoid(x, y))) continue; const h = hash(c * 2 + a, r * 2 + b, 9), q = Math.floor(h * 4);
      if (sk === "louvre") B(211, x, y, { ch: S + mod(c + r, NS), zo: 3, sx: 0.42, sy: 0.12, rot: mod(c + r, 2) ? 45 : -45 }, sk); else B(693, x, y, { ch: AC.FC + Math.floor(h * 17 % 1 * NF), zo: 2, s: 0.5, flipX: !!(q & 1), flipY: !!(q & 2) }, sk); } }
  // one cell thick: the same material in small, driving along the piece a cell on every beat, between the two edges' light
  const thin = (c, r) => !has(c, r) ? null : !any(c, r + 1) && !any(c, r - 1) && (any(c - 1, r) || any(c + 1, r)) ? "h" : !any(c - 1, r) && !any(c + 1, r) && has(c, r + 1) && has(c, r - 1) ? "v" : null;
  for (const [c, r] of cells) { const u = thin(c, r); if (!u) continue; const sk = skinC(c, r); if (sk === "louvre" || sk === "facet") continue; const x = c * 30 + 15, y = r * 30 + 15, H = u === "h", go = H && thin(c + 1, r) === "h", ch = S + mod(H ? c : r, NS); if (H && !go && has(c - 1, r)) continue;
    const P1 = (d, e, w, h, rot = 0, o = {}) => B(211, x + (H ? d : e), y + (H ? e : -d), Object.assign({ ch, zo: 7, sx: +(w / 30).toFixed(3), sy: +(h / 30).toFixed(3), rot: rot + (H ? 0 : 90) }, go ? { groups: grp(x, "R") } : {}, o), sk);
    if (sk === "strata") P1(0, 0, 19, 3); else if (sk === "hatch") for (const d of [-7.5, 7.5]) P1(d, 0, 11.5, 4, -45); else if (sk === "circuit") { P1(0, 0, 30.4, 1.8, 0, { groups: [], ch: AC.FACE }); P1(0, 0, 9, 5); }
    else if (sk === "flute") for (const d of [-7.5, 7.5]) P1(d, 0, 4, 8.5); else if (sk === "arrows") for (const e of [1, -1]) P1(0, e * 2.7, 9, 3.2, 45 * e);
    else if (sk === "vein") { P1(-7.5, 0, 16.5, 1.8, r % 2 ? 20 : -20, { ch: AC.VN + mod(c * 2, NV), groups: [] }); P1(7.5, 0, 16.5, 1.8, r % 2 ? -20 : 20, { ch: AC.VN + mod(c * 2 + 1, NV), groups: [] }); } }
  // lightning in the rock: thin white-hot cracks from an edge inwards, forking; a tight glow round them, the light runs along each from the edge to its tip
  // Each crack is planned whole before it is drawn: it stops a block short of any other crack, forks at most twice, starts clear of the outline,
  // and a crack of under 3 pieces is not drawn (the full Hellgate in GD, 2026-12-23: tangled knots brighter than the spikes at 187 and 199 s, stubs
  // at 163 and 175 s, pale patches where the glow ran over the outline)
  { const seen = new Set(), drawn = []; for (const [c, r] of cells) { if (skinC(c, r) !== "vein" || !has(c, r) || hash(c, r, 3) > 0.46) continue; const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([a, b]) => !any(c + a, r + b)); const inner = !dirs.length && hash(c, r, 5) < 0.24; if (inner) dirs.push(hash(c, r, 6) < 0.5 ? [1, 0] : [0, 1]); if (dirs.length !== 1) continue;
      const k = Math.floor(c / 4) + "," + Math.floor(r / 4); if (seen.has(k)) continue; const [dx, dy] = dirs[0], segs = [];
      const grow = (px, py, a, i, N, th, side) => { const mine = []; for (; i < N; i++) { const l = (0.42 + hash(c, r, 20 + i + side) * 0.5) * (side ? 0.8 : 1), nx = px + Math.cos(a) * l, ny = py + Math.sin(a) * l; if (![[0, 0], [0.36, 0], [-0.36, 0], [0, 0.36], [0, -0.36]].every(([u, v]) => inS(nx + u, ny + v)) || belt(Math.floor(nx), Math.floor(ny)) || ny * 30 < FLOOR) break;
        if (drawn.some(q => Math.hypot(q[0] - nx, q[1] - ny) < CRACK_GAP) || (side && segs.some(q => !mine.includes(q) && Math.hypot(q[2] - nx, q[3] - ny) < 0.55))) break;
        const q = [px, py, nx, ny, a, l, Math.max(1.2, th - i * 0.13), i]; segs.push(q); mine.push(q); px = nx; py = ny; a += (i % 2 ? 1 : -1) * (0.45 + hash(c, r, 40 + i + side) * 0.75); }
        if (!side) for (const f of [2, 5]) { const q = mine.find(x => x[7] === f); if (q) grow(q[2], q[3], q[4] + (f === 2 ? 0.85 : -0.95), f + 1, f + 4, th - 0.3, 50 + f * 7); } };
      grow(c + 0.5 + dx * 0.24, r + 0.5 + dy * 0.24, Math.atan2(-dy, -dx) + (hash(c, r, 7) - 0.5) * 1.1, 0, 11, 2.6, 0); if (segs.length < 3) continue; seen.add(k);
      for (const [px, py, nx, ny, a, l, w, i] of segs) { const X = (px + nx) * 15, Y = (py + ny) * 15, rot = +(-a * 180 / Math.PI).toFixed(1); B(211, X, Y, { ch: AC.VN + i % NV, zo: 5, sx: +((l * 30 + 1) / 30).toFixed(3), sy: +(w / 30).toFixed(3), rot }, "vein"); B(211, X, Y, { ch: AC.VG, z: "T2", zo: 1, sx: +((l * 30 + 4) / 30).toFixed(3), sy: +((w + 4) / 30).toFixed(3), rot }, "vein"); drawn.push([nx, ny], [(px + nx) / 2, (py + ny) / 2]); } } }
  const room = (x, y, m) => D8.every(([a, b]) => inS((x + a * m) / 30, (y + b * m) / 30));
  // the wave's teeth are too narrow for lines running across: there the material's lines follow the outline instead, nested, filling any shape
  if (ctx.wave) for (const L of OL.inlines(lps, [[14.5, 2.6, 0], [20.5, 2.2, 1], [26.5, 2, 2]], { blunt: true, solid: inS, skip: e => (e.a[1] === e.b[1] && e.a[1] <= -DOWN), skipOff: d => -d })) { const a = (L.rot || 0) * Math.PI / 180, m = Math.max(1, Math.ceil(L.len / 5)); if (L.len < 2) continue; const good = d => { const x = L.x + Math.cos(a) * d, y = L.y - Math.sin(a) * d; return ctx.wave(x) && !(avoid && avoid(x, y)) && room(x, y, [12, 17, 22][L.tag]) && !belt(Math.floor(x / 30), Math.floor(y / 30)) && LINES[skinXY(x, y)]; };
    for (let i = 0, f = null; i <= m; i++) { const e = i * L.len / m - L.len / 2, g = good(e); if (g && f == null) f = e; if (f == null || (g && i < m && e - f < 118)) continue; const t = g ? e : e - L.len / m, pl = t - f, d = (t + f) / 2, x = L.x + Math.cos(a) * d, y = L.y - Math.sin(a) * d; f = g ? e : null; if (pl < 4) continue; B(211, x, y, { ch: S + mod(Math.floor(x / 60) + L.tag, NS), zo: 3, sx: +((pl + 0.6) / 30).toFixed(3), sy: +(L.th / 30).toFixed(3), rot: L.rot || 0 }, "nested"); } }
  // the light that falls in from the edge: two steps of it, mitred round every corner, from the outline to the dark inside
  for (const L of OL.inlines(lps, [[4.9, 3.6, 0], [9, 4.8, 1]], { solid: inS, skip: e => e.a[1] === e.b[1] && e.a[1] <= -DOWN, skipOff: d => -d })) { const c = Math.floor(L.x / 30), r = Math.floor(L.y / 30), a = (L.rot || 0) * Math.PI / 180, m = Math.max(1, Math.ceil(L.len / 148)), pl = L.len / m; if (L.len < 2) continue; n.light = (n.light || 0) + m;
    for (let i = 0; i < m; i++) { const d = (i + 0.5) * pl - L.len / 2; mark(put(211, L.x + Math.cos(a) * d, L.y - Math.sin(a) * d, { ch: AC.G1 + L.tag, z: "T1", zo: 6 - L.tag, sx: +((pl + 0.6) / 30).toFixed(3), sy: +(L.th / 30).toFixed(3), rot: L.rot || 0 }), comp.get(key(c, r))); } }
  return n;
}

// ---- the sky. ctx: { out, put, box, tri, quad, T, K, grp, P, beats, xOfT, tOfX, yAt, secs, acts, tEnd, endX, CH, lookOf, NSK, path, bang, booms, addG }
const GDH = { cube: 15, robot: 15, ball: 15, spider: 13 };
function sky(ctx) {
  const { out, put, tri, quad, T, K, grp, P, beats, xOfT, yAt, acts, CH, NSK, liftAt } = ctx, notes = [];
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(29), R = (a, b) => a + rnd() * (b - a), X = t => Math.max(2, xOfT(t));
  const count = {}, mk = (name, f) => { const n0 = out.length; f(); count[name] = (count[name] || 0) + out.length - n0; };
  // a shaft of light from (x, y) along angle v: strips of plain squares turned a little apart, so it widens and has a brighter core, with no seams across it
  const shaft = (x, y, v, r0, len, half, w, ch, zo, groups) => { const m = Math.ceil(len / 146), l = len / m; for (const e of half ? [-1, 1] : [0]) { const u = v + e * half; for (let k = 0; k < m; k++) { const r = r0 + (k + 0.5) * l; put(211, x + Math.cos(u) * r, y + Math.sin(u) * r, { ch, z: "B5", zo, sx: +((l + 0.5) / 30).toFixed(3), sy: +(w / 30).toFixed(3), rot: -u * 180 / Math.PI, groups }); } } };
  const flare = (t, amt, secs) => { const L = ctx.lookOf(t); for (let k = 0; k < NSK; k++) { const c = ctx.skyAt(t, k), h = mix(c, mix(L.LINE, [255, 255, 255], 0.3), amt); out.push(K.colour(X(t), CH.SK + k, h, 0.03, 1), K.colour(X(t + 0.05), CH.SK + k, c, secs, 1)); } };
  for (const A of acts) { const a = A.a, b = A.b, x0 = X(a), up = liftAt((a + b) / 2), fx = A.fx || [], secs = b - a;
    if (fx.includes("rain")) mk("rain", () => { const den = A.rain || 0.6, per = P * (A.fast || 3), lock = grp(); out.push(T.lockPlayer(x0, lock, secs, { modX: 0.97 }));
      for (let ph = 0; ph < 4; ph++) for (const near of [0, 1]) { const g = grp(), m = Math.round((near ? 3 : 5) * den * 1.7), fall = 760, run = -300;
        for (let i = 0; i < m; i++) { const x = x0 - 330 + (i + R(0.1, 0.9)) * 1240 / m, y = up + 400 + R(0, 90), l = near ? R(80, 130) : R(40, 75), w = near ? 5 : 3;   // a spark: white-hot head, the light trailing off behind it
          put(1293, x, y, { ch: AC.RAIN, z: "B4", zo: near ? 60 : 40, sx: w / 15, sy: l / 30, rot: Math.atan2(-run, fall) * 180 / Math.PI, groups: [lock, g] }); }
        for (let t = a + ph * per / 4 * 1; t + 0.1 < b; t += per) { const d = Math.min(per - 0.04, b - t); out.push(T.move(X(t), g, run * d / per, -fall * d / per, d)); if (t + per < b) out.push(T.move(X(t + per - 0.03), g, -run, fall, 0)); } } });
    if (fx.includes("beams")) mk("beams", () => { const lock = grp(), al = grp(); out.push(T.lockPlayer(x0, lock, secs, { modX: 0.96 })); fade(al, a, b);
      for (let i = 0; i < 5; i++) { const g = grp(), pv = grp(), bx = x0 - 150 + i * 190 + R(-40, 40), an = (R(-24, 24)) * Math.PI / 180;
        put(211, bx, up - 60, { ch: CH.MIST, z: "B5", zo: -90, s: 0.1, groups: [lock, pv] });
        shaft(bx, up - 30, Math.PI / 2 - an, 0, 620, R(0.035, 0.06), R(46, 74), i % 2 ? AC.RAY : AC.RAY2, -50 + i, [lock, al, g]);
        let sg = i % 2 ? 1 : -1; out.push(T.rotate(X(a), g, sg * 7, P * 4, { centre: pv, ease: 13 })); for (let t = a + P * 4; t + P * 8 < b; t += P * 8) { sg = -sg; out.push(T.rotate(X(t), g, sg * 14, P * 8 - 0.03, { centre: pv, ease: 13 })); } } });
    if (fx.includes("aurora")) mk("aurora", () => {   // three curtains of light hanging in the sky, folded, each drifting and rising on its own time
      for (const row of [0, 1, 2]) { const lock = grp(), al = grp(), g = grp(), W = 20, m = Math.ceil(1150 / W), ch = row % 2 ? AC.RAY2 : AC.RAY; out.push(T.lockPlayer(x0, lock, secs, { modX: 0.98 - row * 0.02 })); fade(al, a, b);
        for (let i = 0; i < m; i++) { const u = i * 0.17 + row * 2.1, F = v => 40 * Math.sin(v) + 17 * Math.sin(v * 2.3 + 1), y = up + 120 + row * 62 + F(u), l = 105 + 40 * Math.sin(u * 0.8 + row) - 24 * Math.abs(Math.cos(u)); put(1293, x0 - 330 + i * W, y + l / 2, { ch, z: "B5", zo: -48 + row, sx: +(W / 15).toFixed(3), sy: +(l / 30).toFixed(3), groups: [lock, al, g] }); put(1293, x0 - 330 + i * W, y - l * 0.21, { ch, z: "B5", zo: -48 + row, sx: +(W / 15).toFixed(3), sy: +(l * 0.42 / 30).toFixed(3), rot: 180, groups: [lock, al, g] }); }
        let sg = row % 2 ? 1 : -1; const per = P * (12 + row * 4); for (let t = a; t + per / 2 < b; t += per) { sg = -sg; out.push(T.move(X(t), g, sg * 46, sg * 16, per - 0.03, 13)); } } });
    if (fx.includes("sweep")) mk("sweep", () => { const every = A.sweep || 8; beats.forEach((t, n) => { if (n % every || t < a + P || t + P * 3 > b || ctx.quiet(t)) return; const L = ctx.lookOf(t);
      for (let k = NSK - 1; k >= 0; k--) { const u = t + (NSK - 1 - k) * P * 0.14, c = ctx.skyAt(u, k), h = mix(c, L.AIR[3], 0.2 + 0.32 * (k / NSK)); out.push(K.colour(X(u), CH.SK + k, h, P * 0.25, 1), K.colour(X(u + P * 0.3), CH.SK + k, c, P * 1.6, 1)); } }); });
    // a bolt ends over the player's way, thin: one as bright as the hazards, right in the jump, read as something deadly (GD, 175 s)
    if (fx.includes("bolts")) mk("bolts", () => { const ts = beats.filter((t, n) => n % (A.bolts || 8) === 0 && t > a + 0.4 && t < b - 0.8).concat(ctx.booms.filter(t => t > a + 0.4 && t < b - 0.8)).sort((p, q) => p - q).filter((t, i, v) => (!i || t - v[i - 1] > P * 2) && !ctx.quiet(t));
      for (const t of ts) { const g = grp(), xs = X(t) - 60 + R(0, 420), way = Math.max(...[-90, -45, 0, 45, 90, 135].map(d => yAt(xs + d))), y0 = Math.max(up + 40, way + 75), y1 = Math.max(up + 430, y0 + 200); let px = xs, py = y1; const seg = (qx, qy, w) => { const l = Math.hypot(qx - px, qy - py), rot = -Math.atan2(qy - py, qx - px) * 180 / Math.PI; put(211, (px + qx) / 2, (py + qy) / 2, { ch: AC.BOLT, z: "B4", zo: 70, sx: +((l + w * 0.6) / 30).toFixed(3), sy: +(w / 30).toFixed(3), rot, groups: [g] }); };
        const n = 9; for (let i = 1; i <= n; i++) { const qy = y1 + (y0 - y1) * i / n, qx = xs + (i % 2 ? 1 : -1) * R(8, 34) + (i / n) * R(-10, 40), w = 5 - i * 0.3; seg(qx, qy, w); if (i === 3 || i === 5) { const bx = px, by = py; let sx = px = qx, sy = py = qy; for (let j = 1; j <= 3; j++) { const nx = sx + (i === 3 ? 1 : -1) * R(18, 40), ny = sy - R(24, 44); seg(nx, ny, 4.4 - j); px = sx = nx; py = sy = ny; } px = bx; py = by; } px = qx; py = qy; }
        out.push(T.alpha(X(Math.max(0, t - 2.2)), g, 0, 0), T.alpha(X(t), g, 1, 0), T.alpha(X(t + 0.07), g, 0.25, 0.04), T.alpha(X(t + 0.13), g, 1, 0.02), T.alpha(X(t + 0.2), g, 0, 0.3)); flare(t, 0.2, 0.45); } });
    if (fx.includes("burst")) mk("burst", () => { const lock = grp(), al = grp(), g = grp(), pv = grp(), cx = x0 + 150, cy = up + 60, N = 11; out.push(T.lockPlayer(x0, lock, secs, {})); fade(al, a, b, 0.05); put(211, cx, cy, { ch: CH.MIST, z: "B5", zo: -99, s: 0.1, groups: [lock, pv] });
      for (let i = 0; i < N; i++) { const u = (i + R(-0.18, 0.18)) * 2 * Math.PI / N, h = R(0.05, 0.085); shaft(cx, cy, u, 24, 560, h, R(26, 44), i % 2 ? AC.RAY : AC.RAY2, -45, [lock, al, g]); }
      for (let t = a; t < b - 0.2; t += P * 16) { const d = Math.min(P * 16, b - t); out.push(T.rotate(X(t), g, 40 * d / (P * 16), d, { centre: pv })); } });
  }
  function fade(g, a, b, fin = P * 2) { out.push(T.alpha(X(Math.max(0, a - 2.5)), g, 0, 0), T.alpha(X(a), g, 1, fin), T.alpha(X(b - P * 2), g, 0, P * 2)); }
  // where the player touches a structure: a landing sends two short lights running out along that structure's own edge, a jump throws up
  // a few sparks that arc back and go out; a flown turn sheds two slivers of light. Nothing is tied to the player (act key touch: "edge",
  // "sparks", "both", false)
  const path = ctx.path; { const taken = []; let last = -9; const sig = q => (q.grav < 0 ? -1 : 1), show = (t, g, up2, hold, down) => out.push(T.alpha(X(Math.max(0, t - 1.4)), g, 0, 0), T.alpha(X(t), g, 1, up2), T.alpha(X(t + hold), g, 0, down));
    const spark = (t, x, y, sg, m = 3) => mk("sparks", () => { const g = grp(); show(t, g, 0, 0.12, 0.24); for (let i = 0; i < m; i++) { const v = grp(), an = (112 + i * 24 + R(-7, 7)) * Math.PI / 180, l = R(8, 13), ux = Math.cos(an), uy = Math.sin(an) * sg, d = R(20, 38), px = x - 7 + ux * 5, py = y + uy * 7; tri([[px + ux * l, py + uy * l], [px - uy * 1.5, py + ux * 1.5], [px + uy * 1.5, py - ux * 1.5]], AC.TOUCH, "B1", 12, [g, v]); out.push(T.move(X(t), v, ux * d, uy * d, 0.34, 12)); } });
    const edge = (t, x, y, sg) => { const c = Math.floor(x / 30), r = Math.floor((y - sg * 6) / 30), on = c2 => ctx.solidAt(c2, r) && !ctx.anyAt(c2, r + sg); if (!on(c)) return false; let a = c, b = c; while (c - a < 5 && on(a - 1)) a--; while (b - c < 5 && on(b + 1)) b++;
      mk("edges", () => { const g = grp(), ys = (sg > 0 ? r + 1 : r) * 30; show(t, g, 0, 0.1, 0.42); for (const d of [-1, 1]) { const room = d < 0 ? x - a * 30 : (b + 1) * 30 - x, l = Math.min(30, room - 2); if (l < 8) continue; const v = grp(), go = Math.min(84, room - l - 1); put(211, x + d * l / 2, ys - sg * 1.7, { ch: AC.TOUCH, z: "T1", zo: 13, sx: +(l / 30).toFixed(3), sy: 0.12, groups: [g, v] }); if (go > 6) out.push(T.move(X(t), v, d * go, 0, 0.45, 12)); } }); return true; };
    const actOf = t => acts.filter(q => q.a <= t).pop() || acts[0], ends = path.length / 240 - 0.6;
    for (let i = 60; i + 40 < path.length; i++) { const p = path[i - 1], q = path[i], t = i / 240; if (t > ends) break; const A = actOf(t), hot = A.belt || /rain|burst/.test((A.fx || []).join()), want = A.touch === false ? "" : A.touch || (hot ? "both" : "edge"), h = (GDH[q.mode] || 15) * (q.mini ? 0.6 : 1), sg = sig(q);
      if (/ship|wave|swing|ufo/.test(q.mode)) { if (want !== "edge" && want && t - last > 0.38 && p.act !== q.act && q.mode === p.mode && path[i + 6] && Math.sign(path[i + 6].vy - p.vy) !== Math.sign(p.vy - path[Math.max(0, i - 6)].vy)) { last = t; spark(t, q.x - 8, q.y, 1, 2); } continue; }
      const jump = q.mode === "spider" && Math.abs(q.y - p.y) > 45; if (jump) { if (want !== "sparks" && want) { edge(t, q.x, q.y - sig(q) * h, sig(q)); last = t; } continue; }
      if (!p.grounded && q.grounded && !q.onSlope && want && want !== "sparks" && t - last > 0.16) { if (edge(t, q.x, q.y - sg * h, sg)) last = t; }
      else if (p.grounded && !q.grounded && want && want !== "edge" && Math.abs(q.vy) > 3 && t - last > 0.3) { last = t; spark(t, q.x, p.y - sig(p) * h, sig(p)); } } }
  // the bang: the whole sky goes white-hot for an instant, long shards of light fly out from it
  const B = ctx.bang; if (B != null) mk("bang", () => { const up = liftAt(B), x = X(B), g = grp(), pv = grp(), N = 14, cx = x + 140, cy = up + 120; flare(B, 0.85, P * 2.2);
    for (let i = 0; i < N; i++) { const s = grp(), u = (i + 0.5) * 2 * Math.PI / N + R(-0.1, 0.1), l = R(110, 170), w = R(7, 13), D = [Math.cos(u), Math.sin(u)], q = (r, v) => [cx + D[0] * r - D[1] * v, cy + D[1] * r + D[0] * v]; quad(q(20, 0), q(20 + l * 0.7, -w), q(20 + l, 0), q(20 + l * 0.7, w), AC.BOLT, "B2", 60, [g, s]);
      out.push(T.move(x, s, D[0] * 620 + 260, D[1] * 620, P * 2.4, 12)); }
    out.push(T.alpha(X(B - 2.4), g, 0, 0), T.alpha(x, g, 1, 0), T.alpha(X(B + P * 1.1), g, 0, P * 1.2), T.shake(x, 4, 0.55)); });
  notes.push("sky: " + Object.entries(count).map(([k, v]) => `${k} ${v}`).join(", "));
  return notes;
}
module.exports = { LIGHTS, ORDER, under, breaths, AC, NS, NV, NH, NF, facetRest, facetLit, veinRest, hazRest, HAZ, ALIAS, OTHER, LOOKS, SKINS, FXS, GLOW, palette, skins, sky, skinRest, skinLit, mix };
if (require.main === module) { console.log("looks: " + Object.keys(LOOKS).join(" ")); for (const [t, o] of [["skins", SKINS], ["fx", FXS], ["the light inside a part (breath)", LIGHTS]]) { console.log(t + ":"); for (const [k, v] of Object.entries(o)) console.log("  " + k.padEnd(9) + v); } }
