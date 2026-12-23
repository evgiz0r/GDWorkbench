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
//   fx [..], belt (true: the moving belts of the forge on the edges), scenes [..] (places of tools/hellscenes.js, in order),
//   beat (light runs over the structures every n beats, 2), pillars (false: none), rain (0-1, how thick the fire rain is)
// Rules: all of it stands behind the play (B layers) or inside solid cells; hazards stay the strongest contrast; no rings, discs, dots,
// frames or slabs. Channels 928-944.
"use strict";
const AC = { SKIN: 928, FACE: 932, FACE2: 933, RAIN: 934, BOLT: 935, RAY: 936, RAY2: 937, TAIL: 938, BEAM: 939, FLASH: 940, VEIL: 941, G1: 942, G2: 943, G3: 944 };
const NS = 4;
// AIR: the sky from its top down to the horizon. dim 1: taken as written
const LOOKS = {
  abyss: { dim: 1, AIR: [[5, 5, 17], [10, 9, 32], [34, 15, 50], [128, 44, 58]], BODY: [25, 21, 48], DEEP: [20, 17, 40], SLOT: [9, 7, 18], STRIPE: [255, 118, 70], LINE: [178, 154, 255], MOLT: [255, 128, 62], IRON: [48, 44, 80] },
  steel: { dim: 1, AIR: [[3, 9, 20], [7, 24, 44], [16, 54, 80], [226, 116, 62]], BODY: [14, 34, 52], DEEP: [11, 28, 44], SLOT: [4, 12, 20], STRIPE: [255, 138, 62], LINE: [118, 214, 255], MOLT: [255, 146, 66], IRON: [34, 66, 90] },
  war: { dim: 1, AIR: [[11, 2, 6], [34, 4, 9], [92, 12, 11], [255, 88, 32]], BODY: [54, 11, 13], DEEP: [44, 8, 11], SLOT: [18, 3, 5], STRIPE: [255, 92, 32], LINE: [255, 122, 66], MOLT: [255, 132, 46], IRON: [84, 28, 28] },
  storm: { dim: 1, AIR: [[7, 6, 20], [20, 12, 44], [58, 20, 60], [204, 62, 60]], BODY: [38, 18, 52], DEEP: [31, 14, 43], SLOT: [12, 5, 18], STRIPE: [255, 104, 92], LINE: [255, 128, 156], MOLT: [255, 126, 76], IRON: [68, 38, 82] },
  crystal: { dim: 1, AIR: [[6, 4, 27], [17, 10, 58], [54, 24, 100], [170, 70, 156]], BODY: [32, 20, 80], DEEP: [26, 16, 66], SLOT: [10, 6, 28], STRIPE: [255, 118, 206], LINE: [204, 158, 255], MOLT: [255, 140, 190], IRON: [62, 46, 120] },
  deep: { dim: 1, AIR: [[2, 6, 17], [6, 18, 42], [14, 44, 76], [66, 114, 146]], BODY: [11, 27, 52], DEEP: [9, 22, 43], SLOT: [3, 9, 18], STRIPE: [255, 176, 98], LINE: [136, 204, 255], MOLT: [255, 182, 104], IRON: [32, 58, 92] },
  hush: { dim: 1, AIR: [[2, 2, 7], [4, 4, 13], [10, 9, 24], [44, 30, 54]], BODY: [13, 12, 26], DEEP: [11, 10, 22], SLOT: [4, 4, 9], STRIPE: [214, 196, 236], LINE: [206, 206, 236], MOLT: [226, 206, 236], IRON: [34, 32, 54] },
  neon: { dim: 1, AIR: [[18, 4, 34], [54, 10, 68], [142, 28, 96], [255, 122, 94]], BODY: [62, 15, 74], DEEP: [50, 12, 61], SLOT: [20, 4, 25], STRIPE: [96, 224, 255], LINE: [255, 146, 214], MOLT: [255, 156, 120], IRON: [98, 40, 112] },
  blood: { dim: 1, AIR: [[8, 0, 4], [32, 0, 10], [94, 6, 20], [220, 42, 34]], BODY: [44, 5, 17], DEEP: [36, 4, 14], SLOT: [15, 1, 6], STRIPE: [255, 66, 58], LINE: [255, 92, 84], MOLT: [255, 106, 62], IRON: [76, 20, 36] },
  blaze: { dim: 1, AIR: [[66, 8, 12], [172, 40, 14], [255, 128, 32], [255, 236, 154]], BODY: [98, 24, 12], DEEP: [80, 18, 10], SLOT: [34, 7, 5], STRIPE: [255, 206, 78], LINE: [255, 238, 176], MOLT: [255, 216, 104], IRON: [126, 50, 24] },
  dawn: { dim: 1, AIR: [[22, 14, 52], [80, 38, 90], [198, 98, 92], [255, 214, 152]], BODY: [58, 32, 72], DEEP: [47, 26, 59], SLOT: [18, 10, 25], STRIPE: [255, 184, 112], LINE: [255, 216, 176], MOLT: [255, 192, 116], IRON: [96, 62, 108] },
  home: { dim: 1, AIR: [[8, 10, 34], [28, 27, 74], [108, 62, 106], [255, 172, 112]], BODY: [32, 28, 68], DEEP: [26, 23, 56], SLOT: [10, 9, 24], STRIPE: [255, 176, 112], LINE: [255, 206, 158], MOLT: [255, 184, 108], IRON: [64, 56, 104] },
};
const SKINS = { contour: "lines nested inside the outline; light runs inward from the edge on the beat", facet: "cut rock: big flat facets in three dark tones", hatch: "slanted bars, whole across the structure; light runs over them",
  flute: "organ pipes: upright bars, light passes from one to the next", arrows: "chevrons pointing on; light runs ahead of the player", brick: "laid stone, some stones glowing in turn", vein: "cut rock with molten cracks that flare on the beat" };
const FXS = { rain: "fire rain: slanted sparks with a fading tail, falling on the beat", bolts: "lightning on the bars and hits, the sky lights up behind it", aurora: "curtains of light hanging in the sky, a slow wave running along their folds",
  beams: "wide light beams swaying up from the horizon",
  sweep: "light runs up the sky from the horizon every other bar", burst: "a great sunburst turning behind everything", tail: "a tail of fire behind the player", slash: "a line of light left where a spider jumps" };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

// the extra colours of a look (channel -> rgb), for paletteOf in forgedeco.js
function palette(L) {
  const p = { [AC.FACE]: mix(L.BODY, L.IRON, 0.42), [AC.FACE2]: mix(L.BODY, L.SLOT, 0.5), [AC.RAIN]: mix(L.MOLT, L.LINE, 0.25), [AC.BOLT]: mix(L.LINE, [255, 255, 255], 0.6), [AC.RAY]: L.AIR[3], [AC.RAY2]: mix(L.AIR[3], L.AIR[2], 0.5),
    [AC.TAIL]: L.MOLT, [AC.BEAM]: mix(L.LINE, [255, 255, 255], 0.35), [AC.FLASH]: mix(L.LINE, [255, 255, 255], 0.7), [AC.VEIL]: mix(L.AIR[0], [0, 0, 0], 0.4) };
  p[AC.G1] = mix(L.BODY, L.LINE, 0.52); p[AC.G2] = mix(L.BODY, L.LINE, 0.3); p[AC.G3] = mix(L.BODY, L.LINE, 0.14);
  for (let k = 0; k < NS; k++) p[AC.SKIN + k] = skinRest(L);
  return p;
}
const skinRest = L => mix(L.BODY, L.IRON, 0.62), skinLit = L => mix(L.STRIPE, L.IRON, 0.12);
// how strong each blending channel is (0-1 as seen; forgedeco.js writes GD's own opacity for it)
const GLOW = { [AC.RAIN]: 0.62, [AC.BOLT]: 0.9, [AC.RAY]: 0.2, [AC.RAY2]: 0.13, [AC.TAIL]: 0.75, [AC.BEAM]: 0.8, [AC.FLASH]: 0.6 };

const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---- the skins. ctx: { put, box, mark, solid, sloAt, comp, has(c, r), any(c, r), inS(x, y) in cells, lps, OL, secAt, key, DOWN, slopy }
function skins(ctx) {
  const { put, box, mark, solid, comp, has, any, inS, lps, OL, secAt, key, DOWN, CH } = ctx, n = {}, cells = [...solid].map(k => k.split(",").map(Number)).filter(([, r]) => r >= -4).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const skinAt = c => secAt(c * 30 + 15).skin, B = (id, x, y, a, c, r) => { mark(put(id, x, y, Object.assign({ z: "T1" }, a)), comp.get(key(c, r))); n[skinAt(c)] = (n[skinAt(c)] || 0) + 1; };
  const full = (c, r) => has(c, r) && has(c - 1, r) && has(c + 1, r) && has(c, r - 1) && has(c, r + 1);
  for (const [c, r] of cells) { const sk = skinAt(c), x = c * 30 + 15, y = r * 30 + 15;
    if (sk === "facet" || sk === "vein") {   // 2 x 2 cells, one big facet in each, its long side turned by where it is
      if ((c & 1) || (r & 1) || !has(c + 1, r) || !has(c, r + 1) || !has(c + 1, r + 1)) continue; const h = hash(c, r), q = Math.floor(h * 4);
      B(693, x + 15, y + 15, { ch: h * 7 % 1 < 0.55 ? AC.FACE : AC.FACE2, zo: 2, s: 2, flipX: !!(q & 1), flipY: !!(q & 2) }, c, r); }
    else if (sk === "hatch") {
      if (!full(c, r)) continue; B(211, x, y, { ch: AC.SKIN + (((Math.floor((c - r) / 1)) % NS) + NS) % NS, zo: 3, sx: 1.42, sy: 0.24, rot: -45 }, c, r); }
    else if (sk === "flute") {   // a pipe a column, from the foot of the run to its head
      if (!has(c, r) || has(c, r - 1) && r > -4) continue; let e = r; while (has(c, e + 1)) e++; const y0 = r * 30 + (r <= -4 ? 0 : 13), y1 = (e + 1) * 30 - 13, h = y1 - y0; if (h < 26) continue; const m = Math.ceil(h / 148);
      for (let i = 0; i < m; i++) B(211, x, y0 + (i + 0.5) * h / m, { ch: AC.SKIN + ((c % NS) + NS) % NS, zo: 3, sx: 0.34, sy: +((h / m + (m > 1 ? 0.6 : 0)) / 30).toFixed(3) }, c, r); }
    else if (sk === "arrows") {
      if (!full(c, r) || ((c + r) & 1)) continue; for (const e of [1, -1]) B(211, x - 1, y + e * 6.2, { ch: AC.SKIN + (((c >> 1) % NS) + NS) % NS, zo: 3, sx: 0.66, sy: 0.2, rot: 45 * e }, c, r); }
    else if (sk === "brick") {
      if (has(c, r + 1) && !has(c - 1, r)) { let e = c; while (has(e + 1, r) && has(e + 1, r + 1)) e++; for (let a = c; a <= e; a += 5) { const b = Math.min(e, a + 4); B(211, (a + b + 1) * 15, (r + 1) * 30, { ch: CH.INNER, zo: 4, sx: b - a + 1, sy: 0.09 }, a, r); } }
      if ((c + ((r & 1) ? 1 : 0)) % 2 === 0 && has(c - 1, r)) B(211, c * 30, y, { ch: CH.INNER, zo: 4, sx: 0.09, sy: 1 }, c, r);
      if ((c + ((r & 1) ? 1 : 0)) % 2 === 0 && has(c + 1, r) && hash(c, r, 5) < 0.3 && full(c, r) && full(c + 1, r)) B(211, x + 15, y, { ch: AC.SKIN + Math.floor(hash(c, r, 9) * NS), zo: 3, sx: 1.72, sy: 0.72 }, c, r); } }
  // one cell thick: the same material, small, down the middle (between the two edges' light)
  const lane = (c, r) => has(c, r) && !full(c, r) && ((has(c - 1, r) && has(c + 1, r) && !any(c, r + 1) && !any(c, r - 1)) ? "h" : (has(c, r - 1) && has(c, r + 1) && !any(c - 1, r) && !any(c + 1, r)) ? "v" : null);
  for (const [c, r] of cells) { const u = lane(c, r); if (!u) continue; const sk = skinAt(c), x = c * 30 + 15, y = r * 30 + 15, i = u === "h" ? c : -r, ch = AC.SKIN + ((i % NS) + NS) % NS, H = u === "h", P1 = (d, e, w, h, rot = 0, o = {}) => B(211, x + (H ? d : e), y + (H ? e : -d), Object.assign({ ch, zo: 7, sx: +(w / 30).toFixed(3), sy: +(h / 30).toFixed(3), rot: rot + (H ? 0 : 90) }, o), c, r);
    if (sk === "contour") P1(0, 0, 30.4, 2.6); else if (sk === "hatch") for (const d of [-7.5, 7.5]) P1(d, 0, 11.5, 4, -45);
    else if (sk === "flute") for (const d of [-10, 0, 10]) P1(d, 0, 3.6, 8.5); else if (sk === "arrows") for (const e of [1, -1]) P1(0, e * 2.7, 9, 3.2, 45 * e);
    else if (sk === "brick") P1(0, 0, 21, 7); else if (sk === "facet") P1(0, 0, 6.4, 6.4, 45); else if (sk === "vein") { P1(-7.5, 0, 16.5, 2.8, i % 2 ? 20 : -20, { ch: CH.MOLT }); P1(7.5, 0, 16.5, 2.8, i % 2 ? -20 : 20, { ch: CH.MOLT }); } }
  // the cracks: from an edge into the rock, thinner as they go
  { const seen = new Set(); for (const [c, r] of cells) { if (skinAt(c) !== "vein" || !has(c, r) || hash(c, r, 3) > 0.16) continue; const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([a, b]) => !any(c + a, r + b)); if (dirs.length !== 1) continue;
      const k = Math.floor(c / 5) + "," + Math.floor(r / 5); if (seen.has(k)) continue; seen.add(k); const [dx, dy] = dirs[0]; let px = c + 0.5 + dx * 0.42, py = r + 0.5 + dy * 0.42, a = Math.atan2(-dy, -dx) + (hash(c, r, 7) - 0.5) * 0.9;
      for (let i = 0; i < 7; i++) { const l = 0.7 + hash(c, r, 20 + i) * 0.6, nx = px + Math.cos(a) * l, ny = py + Math.sin(a) * l; if (!inS(nx, ny) || !inS((nx + px) / 2, (ny + py) / 2)) break; const th = 5 - i * 0.55;
        B(211, (px + nx) * 15, (py + ny) * 15, { ch: CH.MOLT2, zo: 4, sx: +((l * 30 + 3) / 30).toFixed(3), sy: +((th + 4) / 30).toFixed(3), rot: -a * 180 / Math.PI }, c, r); B(211, (px + nx) * 15, (py + ny) * 15, { ch: CH.MOLT, zo: 5, sx: +((l * 30 + 1.5) / 30).toFixed(3), sy: +(th * 0.6 / 30).toFixed(3), rot: -a * 180 / Math.PI }, c, r);
        px = nx; py = ny; a += (i % 2 ? 1 : -1) * (0.5 + hash(c, r, 40 + i) * 0.5); } } }
  // the nested lines
  const lp2 = lps.filter(lp => lp.some(e => skinAt(Math.floor(e.a[0])) === "contour"));
  for (const L of OL.inlines(lp2, [[18, 2.6, 0], [25, 2.4, 1], [32, 2.2, 2]], { solid: inS, skip: e => e.a[1] === e.b[1] && e.a[1] <= -DOWN, skipOff: d => -d })) { const c = Math.floor(L.x / 30), r = Math.floor(L.y / 30); if (skinAt(c) !== "contour" || L.len < 3) continue;
    const a = (L.rot || 0) * Math.PI / 180; if ([-1, -0.5, 0, 0.5, 1].some(q => [-3, 3].some(e => !inS((L.x + Math.cos(a) * q * L.len * 0.49 + Math.sin(a) * e) / 30, (L.y - Math.sin(a) * q * L.len * 0.49 + Math.cos(a) * e) / 30)))) continue;   // never out into the air past a thin wall
    const m = Math.max(1, Math.ceil(L.len / 148)), pl = L.len / m;
    for (let i = 0; i < m; i++) { const d = (i + 0.5) * pl - L.len / 2; B(211, L.x + Math.cos(a) * d, L.y - Math.sin(a) * d, { ch: AC.SKIN + L.tag, zo: 3, sx: +((pl + 0.6) / 30).toFixed(3), sy: +(L.th / 30).toFixed(3), rot: L.rot || 0 }, c, r); } }
  // the light that falls in from the edge: three steps of it, mitred round every corner, from the outline to the dark inside
  for (const L of OL.inlines(lps, [[4.9, 3.4, 0], [8.2, 3.4, 1], [11.4, 3.2, 2]], { solid: inS, skip: e => e.a[1] === e.b[1] && e.a[1] <= -DOWN, skipOff: d => -d })) { const c = Math.floor(L.x / 30), r = Math.floor(L.y / 30), a = (L.rot || 0) * Math.PI / 180, m = Math.max(1, Math.ceil(L.len / 148)), pl = L.len / m; if (L.len < 2) continue; n.light = (n.light || 0) + m;
    for (let i = 0; i < m; i++) { const d = (i + 0.5) * pl - L.len / 2; mark(put(211, L.x + Math.cos(a) * d, L.y - Math.sin(a) * d, { ch: AC.G1 + L.tag, z: "T1", zo: 6 - L.tag, sx: +((pl + 0.6) / 30).toFixed(3), sy: +(L.th / 30).toFixed(3), rot: L.rot || 0 }), comp.get(key(c, r))); } }
  return n;
}

// ---- the sky. ctx: { out, put, box, tri, quad, T, K, grp, P, beats, xOfT, tOfX, yAt, secs, acts, tEnd, endX, CH, lookOf, NSK, path, bang, booms, addG }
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
        for (let i = 0; i < m; i++) { const u = i * 0.17 + row * 2.1, F = v => 40 * Math.sin(v) + 17 * Math.sin(v * 2.3 + 1), y = up + 120 + row * 62 + F(u), l = 105 + 40 * Math.sin(u * 0.8 + row) - 24 * Math.abs(Math.cos(u)); put(1293, x0 - 330 + i * W, y + l / 2, { ch, z: "B5", zo: -48 + row, sx: +((W + 0.3) / 15).toFixed(3), sy: +(l / 30).toFixed(3), groups: [lock, al, g] }); put(1293, x0 - 330 + i * W, y - l * 0.21, { ch, z: "B5", zo: -48 + row, sx: +((W + 0.3) / 15).toFixed(3), sy: +(l * 0.42 / 30).toFixed(3), rot: 180, groups: [lock, al, g] }); }
        let sg = row % 2 ? 1 : -1; const per = P * (12 + row * 4); for (let t = a; t + per / 2 < b; t += per) { sg = -sg; out.push(T.move(X(t), g, sg * 46, sg * 16, per - 0.03, 13)); } } });
    if (fx.includes("sweep")) mk("sweep", () => { const every = A.sweep || 8; beats.forEach((t, n) => { if (n % every || t < a + P || t + P * 3 > b || ctx.quiet(t)) return; const L = ctx.lookOf(t);
      for (let k = NSK - 1; k >= 0; k--) { const u = t + (NSK - 1 - k) * P * 0.14, c = ctx.skyAt(u, k), h = mix(c, L.AIR[3], 0.2 + 0.32 * (k / NSK)); out.push(K.colour(X(u), CH.SK + k, h, P * 0.25, 1), K.colour(X(u + P * 0.3), CH.SK + k, c, P * 1.6, 1)); } }); });
    if (fx.includes("bolts")) mk("bolts", () => { const ts = beats.filter((t, n) => n % (A.bolts || 8) === 0 && t > a + 0.4 && t < b - 0.8).concat(ctx.booms.filter(t => t > a + 0.4 && t < b - 0.8)).sort((p, q) => p - q).filter((t, i, v) => (!i || t - v[i - 1] > P * 2) && !ctx.quiet(t));
      for (const t of ts) { const g = grp(), xs = X(t) - 60 + R(0, 420), y1 = up + 430, y0 = up + 40; let px = xs, py = y1; const seg = (qx, qy, w) => { const l = Math.hypot(qx - px, qy - py), rot = -Math.atan2(qy - py, qx - px) * 180 / Math.PI; put(211, (px + qx) / 2, (py + qy) / 2, { ch: AC.BOLT, z: "B4", zo: 70, sx: +((l + w * 0.6) / 30).toFixed(3), sy: +(w / 30).toFixed(3), rot, groups: [g] }); };
        const n = 9; for (let i = 1; i <= n; i++) { const qy = y1 + (y0 - y1) * i / n, qx = xs + (i % 2 ? 1 : -1) * R(8, 34) + (i / n) * R(-10, 40), w = 7 - i * 0.45; seg(qx, qy, w); if (i === 3 || i === 5) { const bx = px, by = py; let sx = px = qx, sy = py = qy; for (let j = 1; j <= 3; j++) { const nx = sx + (i === 3 ? 1 : -1) * R(18, 40), ny = sy - R(24, 44); seg(nx, ny, 4.4 - j); px = sx = nx; py = sy = ny; } px = bx; py = by; } px = qx; py = qy; }
        out.push(T.alpha(X(Math.max(0, t - 2.2)), g, 0, 0), T.alpha(X(t), g, 1, 0), T.alpha(X(t + 0.07), g, 0.25, 0.04), T.alpha(X(t + 0.13), g, 1, 0.02), T.alpha(X(t + 0.2), g, 0, 0.3)); flare(t, 0.2, 0.45); } });
    if (fx.includes("burst")) mk("burst", () => { const lock = grp(), al = grp(), g = grp(), pv = grp(), cx = x0 + 150, cy = up + 60, N = 11; out.push(T.lockPlayer(x0, lock, secs, {})); fade(al, a, b, 0.05); put(211, cx, cy, { ch: CH.MIST, z: "B5", zo: -99, s: 0.1, groups: [lock, pv] });
      for (let i = 0; i < N; i++) { const u = (i + R(-0.18, 0.18)) * 2 * Math.PI / N, h = R(0.05, 0.085); shaft(cx, cy, u, 24, 560, h, R(26, 44), i % 2 ? AC.RAY : AC.RAY2, -45, [lock, al, g]); }
      for (let t = a; t < b - 0.2; t += P * 16) { const d = Math.min(P * 16, b - t); out.push(T.rotate(X(t), g, 40 * d / (P * 16), d, { centre: pv })); } });
  }
  function fade(g, a, b, fin = P * 2) { out.push(T.alpha(X(Math.max(0, a - 2.5)), g, 0, 0), T.alpha(X(a), g, 1, fin), T.alpha(X(b - P * 2), g, 0, P * 2)); }
  // near the player: a tail of fire in fast parts that run or fly, a line of light where a spider jumps
  const path = ctx.path; for (const s of ctx.secs) { const A = acts.filter(q => q.a <= ctx.tOfX(Math.max(0, s.x0)) + 0.3).pop() || acts[0], fx = A.fx || [], t0 = Math.max(0, ctx.tOfX(Math.max(0, s.x0))), t1 = ctx.tOfX(Math.min(s.x1, ctx.endX)) - 0.05;
    if (fx.includes("tail") && s.mode !== "spider") mk("tail", () => { const g = grp(), al = grp(), x = X(t0 + 0.06), y = yAt(x), fly = /ship|swing|wave/.test(s.mode); out.push(T.alpha(X(Math.max(0, t0 - 2)), al, 0, 0), T.alpha(x, al, 1, P), T.alpha(X(t1 - 0.3), al, 0, 0.25), T.lockPlayer(x, g, t1 - t0, { y: true }));
      for (const [dy, l, w, zo] of [[0, 150, 20, 2], [5, 90, 11, 3], [-6, 72, 9, 3], [0, 60, 8, 4]]) put(1293, x - 6 - l / 2, y + dy * (fly ? 0.7 : 1), { ch: AC.TAIL, z: "B1", zo: -8 + zo, sx: w / 15, sy: l / 30, rot: 270, groups: [g, al] }); });
    if (fx.includes("slash") && s.mode === "spider") mk("slash", () => { for (let i = Math.round(t0 * 240) + 2; i < Math.min(path.length, t1 * 240); i++) { const y0 = path[i - 1].y, y1 = path[i].y; if (Math.abs(y1 - y0) < 45) continue; const g = grp(), t = i / 240, x = path[i].x, h = Math.abs(y1 - y0), m = Math.ceil(h / 148);
        for (let k = 0; k < m; k++) { const y = Math.min(y0, y1) + (k + 0.5) * h / m; put(211, x, y, { ch: AC.BEAM, z: "B1", zo: -3, sx: 0.12, sy: h / m / 30, groups: [g] }); for (const e of [1, -1]) put(1293, x + e * 16, y, { ch: AC.BEAM, z: "B1", zo: -4, sx: h / m / 15, sy: 1.05, rot: e > 0 ? 90 : 270, groups: [g] }); }
        out.push(T.alpha(X(Math.max(0, t - 1.6)), g, 0, 0), T.alpha(X(t), g, 1, 0), T.alpha(X(t + 0.05), g, 0, 0.42)); } }); }
  // the bang: the whole sky goes white-hot for an instant, long shards of light fly out from it
  const B = ctx.bang; if (B != null) mk("bang", () => { const up = liftAt(B), x = X(B), g = grp(), pv = grp(), N = 14, cx = x + 140, cy = up + 120; flare(B, 0.85, P * 2.2);
    for (let i = 0; i < N; i++) { const s = grp(), u = (i + 0.5) * 2 * Math.PI / N + R(-0.1, 0.1), l = R(110, 170), w = R(7, 13), D = [Math.cos(u), Math.sin(u)], q = (r, v) => [cx + D[0] * r - D[1] * v, cy + D[1] * r + D[0] * v]; quad(q(20, 0), q(20 + l * 0.7, -w), q(20 + l, 0), q(20 + l * 0.7, w), AC.BOLT, "B2", 60, [g, s]);
      out.push(T.move(x, s, D[0] * 620 + 260, D[1] * 620, P * 2.4, 12)); }
    out.push(T.alpha(X(B - 2.4), g, 0, 0), T.alpha(x, g, 1, 0), T.alpha(X(B + P * 1.1), g, 0, P * 1.2), T.shake(x, 4, 0.55)); });
  notes.push("sky: " + Object.entries(count).map(([k, v]) => `${k} ${v}`).join(", "));
  return notes;
}
module.exports = { AC, NS, LOOKS, SKINS, FXS, GLOW, palette, skins, sky, skinRest, skinLit, mix };
if (require.main === module) { console.log("looks: " + Object.keys(LOOKS).join(" ")); for (const [t, o] of [["skins", SKINS], ["fx", FXS]]) { console.log(t + ":"); for (const [k, v] of Object.entries(o)) console.log("  " + k.padEnd(9) + v); } }
