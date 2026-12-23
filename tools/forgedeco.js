// tools/forgedeco.js -- THE LIVING FORGE: every structure is a machine that works to the song.
// usage: node tools/forgedeco.js <bare.gdlvl> --route <route.json> --spec <spec.json> [--out f.gdlvl] [--budget 38000]
//        "dress": { "style": "forge", "acts": [..], "bang": {"t": s} } = a long level told in acts, each its own look (tools/actdeco.js)
//        require("./forgedeco.js").dress(level, { GD, path, sections, beats, period, booms, tOfX, xOfT }) -> { objects, header, notes }
//
// Evgeni 2026-12-21 on Hellgate 1:34 v24: "i want solid movements on strcutures i dont understand how it can be so dim. and why
// we dont invent new deco, and more moving structures. and fixing the bad structures all over the place". What was there: near-black
// bodies whose only motion was an alpha / colour breath of a few percent. Here the structures are drawn from scratch, in solid
// saturated colour, and what moves is SOLID PIECES travelling a real distance on the beat, always inside the structure's own shape:
//   belt      the row behind the edge the player runs along: hazard-tape stripes that step one stripe on every beat
//   windows   furnace openings deeper in, another machine in each part: a hammer stamps, ore carts roll past the fire, shutters open,
//             eyes blink behind a heavy lid, two pistons pump, two rams squeeze a hot billet
//   pipes     a slot with glowing billets running the other way, where a structure has only one row to spare
//   pillars   a floating structure stands on (or hangs from) hydraulic pillars whose sleeves slide on the beat
//   collapse  a few floating structures a section drop into the lava once the player is past them (behind the player only)
//   lava      a lake with a travelling crest under the whole level instead of GD's ground; a jet of it on the song's big hits
//   edge      one unbroken outline (tools/outline.js) with a white-hot stretch running along it each bar
//   works     big walls and the smooth corridors: long slanted cut-aways with carts, hammers, augers, chains in them (tools/wallworks.js)
// In a wave part the edges say what they do: a thick bright lip = the wave can lie on it, a black band with teeth = it kills
// (tools/wavesurf.js; "dress": {"waveSurfaces": false} = off). Behind them a hell sky of flat layers with a glowing horizon, and in each part another place (tools/hellscenes.js).
// Rules it keeps: nothing in front of the player (all structure pieces lie inside solid cells, the rest is on B layers); hazards
// are the strongest contrast (black body, white-hot rim) and their drawings never move off their hitbox before the player is past;
// no discs or rings in the scenery (they read as orbs and saws); no frame round the screen and no plain slabs popping up (his
// notes on v24); no group pulses. Channels 850-889, 893-896 and 900-919 (890-892 = the smooth walls, recoloured), groups 4001-8899;
// 920-926 = the works, the lip, the kill band and its teeth.
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const K = require("./scenekit.js"), OL = require("./outline.js"), SV = require("./svg2gd.js"), SD = require("./spikedesign.js");
const WW = require("./wallworks.js"), WS = require("./wavesurf.js"), AD = require("./actdeco.js"), FX = require("./effects.js"), T = FX.T, LOOK = require("../lib/look.js").LOOK;

const CH = { SKY: 850, SKY1: 851, SKY2: 852, SKY3: 853, FAR: 854, FARLIT: 855, MID: 856, MIDLIT: 857, MOLT: 858, MOLT2: 859,
  BODY: 860, DEEP: 861, SLOT: 862, STRIPE: 863, FRAME: 864, IRON: 865, IRON2: 866, HOT: 867, INNER: 868,
  RIM: 870, BLACK: 871, CORE: 872, GLOW: 873, LAVA: 874, LAVA2: 875, CREST: 876, PIL: 877, PIL2: 878, HEAT: 879, WAVE: 880, RIB: 893,
  SK: 900, BACK: 915, BACKLIT: 916, LIGHT: 917, LAMP: 918, MIST: 919, WSKIN: 928, WIRON: 920, WLIT: 921, WGLOW: 922, WGLOW2: 923, LIP: 924, KILL: 925, TEETH: 926 };   // SK 900-913: the sky's steps, top to horizon; LAMP: lit windows; MIST: the lake's haze under the horizon; BACK: the farthest range; LIGHT: see-through light (rays, cones); WAVE 880-887: the outline's bands; RIB 893-896: the smooth walls' cells
const NW = 8, NR = 4, BAND = 90, NSK = 14, SKY_H = [92, 111, 131, 152, 174, 197, 221, 246, 272, 299, 327, 356, 386];   // the sky's steps: the tops of the ones below, from the horizon up
// the looks: one hell, a different fire in each part (sky low -> high, structures, light). Brighter bodies than sky everywhere.
// AIR = the sky from its top down to the horizon: it turns through the hues (violet, crimson, fire) the way dusk does, never one
// colour in three flat stripes (Evgeni 2026-12-22: "iterate on the background decor to make it prettier as well").
const LOOKS = {
  ember: { AIR: [[24, 8, 42], [88, 18, 54], [184, 54, 40], [255, 142, 60]],
    BODY: [150, 34, 24], DEEP: [98, 20, 22], SLOT: [38, 8, 14], STRIPE: [240, 104, 34], LINE: [255, 170, 84], MOLT: [255, 150, 40], IRON: [92, 40, 44] },
  gold: { AIR: [[50, 14, 50], [142, 40, 46], [228, 112, 38], [255, 210, 112]],
    BODY: [164, 72, 18], DEEP: [108, 44, 14], SLOT: [42, 15, 9], STRIPE: [255, 168, 40], LINE: [255, 214, 120], MOLT: [255, 192, 60], IRON: [104, 62, 38] },
  blood: { AIR: [[20, 6, 38], [80, 10, 56], [168, 26, 56], [255, 108, 78]],
    BODY: [142, 22, 58], DEEP: [92, 13, 44], SLOT: [36, 5, 22], STRIPE: [250, 74, 78], LINE: [255, 142, 122], MOLT: [255, 116, 60], IRON: [88, 32, 58] },
  violet: { AIR: [[14, 8, 48], [54, 18, 92], [136, 38, 108], [246, 108, 104]],
    BODY: [104, 36, 112], DEEP: [68, 22, 80], SLOT: [26, 8, 36], STRIPE: [236, 84, 128], LINE: [255, 158, 168], MOLT: [255, 128, 84], IRON: [70, 40, 88] },
  dusk: { AIR: [[10, 14, 44], [34, 34, 86], [110, 58, 98], [248, 142, 84]],
    BODY: [58, 58, 124], DEEP: [38, 36, 86], SLOT: [16, 14, 40], STRIPE: [255, 138, 76], LINE: [255, 196, 146], MOLT: [255, 156, 74], IRON: [66, 62, 104] },
  rose: { AIR: [[34, 8, 46], [118, 24, 84], [212, 72, 92], [255, 178, 124]],
    BODY: [170, 38, 88], DEEP: [112, 22, 64], SLOT: [42, 8, 30], STRIPE: [255, 128, 104], LINE: [255, 182, 150], MOLT: [255, 146, 86], IRON: [102, 44, 74] },
  white: { AIR: [[62, 10, 26], [156, 34, 22], [236, 112, 30], [255, 226, 132]],
    BODY: [186, 46, 16], DEEP: [124, 27, 14], SLOT: [46, 9, 8], STRIPE: [255, 190, 56], LINE: [255, 236, 176], MOLT: [255, 218, 112], IRON: [116, 48, 30] },
};
Object.assign(LOOKS, AD.LOOKS);   // the night looks of a level told in acts (tools/actdeco.js)
// a section's other sky, halfway through it
const TURN = { ember: "violet", gold: "blood", blood: "dusk", violet: "rose", dusk: "ember", rose: "violet", white: "gold" };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
// the sky at depth k (0 its top, 1 the horizon), a little dimmed: it is behind everything
const airAt = (L, k) => { const n = L.AIR.length - 1, u = Math.max(0, Math.min(n - 1e-6, k * n)), i = Math.floor(u); return mix(L.AIR[i], L.AIR[i + 1], u - i).map(v => Math.round(v * (L.dim || 0.76))); };
function paletteOf(L0) {
  // the ranges stand in the haze: the farther, the nearer to the sky's own light; the nearest never as dark as a hazard's black
  // body (tools/hazcontrast.js LOOKALIKE)
  const at = k => airAt(L0, k), hz = at(1), L = Object.assign({}, L0, { SKY: at(0), SKY1: at(0.25), SKY2: at(0.5), SKY3: at(0.8), BACK: mix(at(0.5), at(0.76), 0.5).map(v => Math.round(v * 0.86)), FAR: mix(at(0.28), at(0.56), 0.45).map(v => Math.round(v * 0.82)), MID: mix(at(0.06), at(0.34), 0.6).map(v => Math.round(v * 0.86)) });
  if (L0.dim) { L.BACK = mix(at(0.5), at(0.8), 0.45); L.FAR = mix(at(0.3), at(0.7), 0.5); L.MID = mix(at(0.1), at(0.6), 0.5); }   // a night sky: the ranges must not sink into a hazard's black
  const p = { [CH.SKY]: L.SKY, [CH.SKY1]: L.SKY1, [CH.SKY2]: L.SKY2, [CH.SKY3]: L.SKY3, [CH.FAR]: L.FAR, [CH.FARLIT]: mix(L.FAR, at(0.8), 0.6), [CH.LAMP]: mix(hz, L.MOLT, 0.55), [CH.MIST]: mix(at(0.5), at(0.8), 0.45), [CH.MID]: L.MID, [CH.MIDLIT]: mix(L.MID, at(0.78), 0.6), [CH.BACK]: L.BACK, [CH.BACKLIT]: mix(L.BACK, hz, 0.42), [CH.LIGHT]: hz,
    [CH.BODY]: L.BODY, [CH.DEEP]: L.DEEP, [CH.SLOT]: L.SLOT, [CH.STRIPE]: L.STRIPE, [CH.FRAME]: mix(L.BODY, L.LINE, 0.45), [CH.INNER]: mix(L.BODY, L.SLOT, 0.55),
    [CH.IRON]: L.IRON, [CH.IRON2]: mix(L.IRON, L.LINE, 0.45), [CH.HOT]: mix(L.MOLT, [255, 255, 235], 0.6), [CH.MOLT]: L.MOLT, [CH.MOLT2]: mix(L.MOLT, L.BODY, 0.55),
    [CH.RIM]: mix(L.LINE, [255, 255, 255], 0.72), [CH.HEAT]: mix(L.SKY3, L.BODY, 0.45).map(v => Math.round(v * 0.62)), [CH.BLACK]: [12, 3, 7], [CH.CORE]: L.STRIPE, [CH.GLOW]: L.STRIPE,
    [CH.LAVA]: mix(L.MOLT, L.BODY, 0.62), [CH.LAVA2]: mix(L.BODY, L.SLOT, 0.35), [CH.CREST]: mix(L.MOLT, L.BODY, 0.15), [CH.PIL]: mix(L.MID, L.IRON, 0.55), [CH.PIL2]: mix(L.IRON, L.LINE, 0.12),
    [CH.WIRON]: mix(L.BODY, L.IRON, 0.7), [CH.WLIT]: mix(L.IRON, L.LINE, 0.34), [CH.WGLOW]: mix(L.MOLT, L.BODY, 0.18), [CH.WGLOW2]: mix(L.MOLT, L.BODY, 0.66),   // the works in the walls (tools/wallworks.js)
    [CH.LIP]: mix(L.LINE, [255, 255, 255], 0.5), [CH.KILL]: mix(L.SLOT, [0, 0, 0], 0.55), [CH.TEETH]: mix(L.STRIPE, L.SLOT, 0.12),   // the wave's faces (tools/wavesurf.js)
    970: mix(L.LINE, L.MOLT, 0.4),   // the wave's slide marks (tools/designthemes.js), which no jump mark pass colours here
    1000: L.SKY, 1001: L.SLOT, 1002: L.LINE, 1004: L.LINE, 1013: L.FAR, 1014: L.MID, 890: L.BODY, 891: L.LINE, 892: mix(L.BODY, L.SLOT, 0.55) };
  for (let k = 0; k < NSK; k++) p[CH.SK + k] = at(k / (NSK - 1));
  for (let k = 0; k < NW; k++) p[CH.WAVE + k] = L.LINE;
  for (let k = 0; k < NR; k++) p[CH.RIB + k] = mix(L.BODY, L.SLOT, 0.3);
  if (L0.dim) Object.assign(p, { [CH.LAMP]: mix(hz, L.LINE, 0.22), [CH.LAVA]: mix(L.BODY, L.AIR[2], 0.65), [CH.LAVA2]: mix(L.SLOT, L.BODY, 0.6), [CH.CREST]: mix(L.AIR[2], L.AIR[3], 0.6) });   // the lake takes the night's colour, no brown mud under a blue sky
  return Object.assign(p, AD.palette(L));
}

function dress(level, o) {
  const GD = o.GD, objs = level.objects, info = q => GD.objInfo(q.id) || {}, out = [], notes = [];
  const P = o.period || 0.4138, { tOfX, xOfT } = o, beats = o.beats || [], run = o.path, endX = run[run.length - 1].x, T_END = tOfX(endX) + 4;
  let g = o.group0 || 4001; const grp = () => { if (g > 8899) throw new Error("forgedeco: groups past 8899"); return g++; };
  const addG = (q, gr) => { q.props = q.props || {}; q.props[57] = (q.props[57] ? q.props[57] + "." : "") + gr; };
  const put = (id, x, y, a) => { const q = K.obj(id, x, y, a); out.push(q); return q; };
  const box = (x, y, w, h, ch, z, zo, a = {}) => put(211, x, y, Object.assign({ ch, z, zo, sx: +(w / 30).toFixed(3), sy: +(h / 30).toFixed(3) }, a));
  // a triangle with a right angle is one object as it stands (triToRight always cuts at the longest side, two)
  const oneRight = t => { for (let i = 0; i < 3; i++) { const H = t[i], E = t[(i + 1) % 3], C = t[(i + 2) % 3], a1 = Math.hypot(E[0] - H[0], E[1] - H[1]), a2 = Math.hypot(C[0] - H[0], C[1] - H[1]); if (a1 < 0.3 || a2 < 0.3) return null;
    const u = [(E[0] - H[0]) / a1, (E[1] - H[1]) / a1], v = [(C[0] - H[0]) / a2, (C[1] - H[1]) / a2]; if (Math.abs(u[0] * v[0] + u[1] * v[1]) > 0.012) continue;
    let th = Math.atan2(-u[1], -u[0]), fx = false; if (Math.abs(-Math.sin(th) + v[0]) + Math.abs(Math.cos(th) + v[1]) > 0.1) { th = Math.atan2(u[1], u[0]); fx = true; } return [{ x: H[0] + (E[0] - H[0] + C[0] - H[0]) / 2, y: H[1] + (E[1] - H[1] + C[1] - H[1]) / 2, w: a1 + 0.5, h: a2 + 0.5, rot: th * 180 / Math.PI, fx }]; } return null; };
  const tri = (t, ch, z, zo, groups = [], each) => { const T2 = t.map(p => [p[0], -p[1]]); for (const r of oneRight(T2) || SV.triToRight(T2, null, 1, 0.5)) {
    const q = put(693, r.x, -r.y, { ch, z, zo, sx: +(r.w / 30).toFixed(3), sy: +(r.h / 30).toFixed(3), rot: ((r.rot % 360) + 360) % 360, flipX: !!r.fx, groups }); if (each) each(q); } };
  const quad = (a, b, c, d, ch, z, zo, groups) => { tri([a, b, c], ch, z, zo, groups); tri([a, c, d], ch, z, zo, groups); };
  const yAt = x => run[Math.min(run.length - 1, Math.max(0, Math.round(tOfX(x) * 240)))].y;
  const names = ["ember", "blood", "dusk", "gold", "violet", "rose"];
  const secs = (o.sections && o.sections.length ? o.sections : [{ x0: 0, x1: endX }]).map((s, i, a) => Object.assign({}, s, { i, x0: i ? s.x0 : -600, x1: i === a.length - 1 ? endX + 2000 : a[i + 1].x0,
    drop: /drop|release/.test(s.kind || ""), look: s.look2 && LOOKS[s.look2] ? s.look2 : null }));
  // the acts of a long level (tools/actdeco.js): an act runs from its t to the next one's, and hands each of its sections a look, a skin, a place
  const acts = (o.acts || []).map((A, i, a) => Object.assign({}, A, { a: i ? A.t : 0, b: i + 1 < a.length ? a[i + 1].t : T_END - 3.5 }));
  if (acts.length) { const seen = new Map(); for (const s of secs) { const t = Math.max(0, tOfX(Math.max(0, s.x0))), A = acts.filter(q => q.a <= t + 0.3).pop() || acts[0], j = seen.get(A) || 0; seen.set(A, j + 1);
    const L = A.looks || [A.look], K2 = (A.skins || [A.skin]).map(k => AD.ALIAS[k] || k); if (A.turnSkin) A.turnSkin = AD.ALIAS[A.turnSkin] || A.turnSkin; s.act = A; s.mid = xOfT((t + tOfX(Math.min(s.x1, endX))) / 2); s.look = L[j % L.length]; s.skin = K2[j % K2.length]; s.turn = A.turn; if (!LOOKS[s.look]) throw new Error("forgedeco: no look " + s.look); if (!AD.SKINS[s.skin]) throw new Error("forgedeco: no skin " + s.skin); } }
  let nl = 0; for (const s of secs) if (!s.look) s.look = s.drop ? "white" : names[nl++ % names.length];
  const secAt = x => secs.find(s => x < s.x1) || secs[secs.length - 1];
  for (const s of secs) s.pal = paletteOf(LOOKS[s.look]);
  const beatsIn = (x0, x1) => beats.filter(t => { const x = xOfT(t); return x >= x0 && x < x1; });

  // ---- the solid shape: cells, slopes, and the cells the smooth curved walls cover
  const cell = q => [Math.floor(q.x / 30), Math.floor(q.y / 30)], key = (c, r) => c + "," + r;
  const isBlock = q => info(q).kind === "solid" && q.id !== 1755 && !(q.props && (q.props[121] === "1" || q.props[134] === "1"));
  const hide = grp(), blocks = objs.filter(isBlock), slopes = objs.filter(q => info(q).kind === "slope");
  const solid = new Set(blocks.map(b => key(...cell(b)))), slopeCells = [];
  for (const b of slopes) { const [c, r] = cell(b); if (!solid.has(key(c, r))) slopeCells.push({ c, r, flipX: !!b.flipX, flipY: !!b.flipY, b }); }
  // THE STRUCTURES GO ON PAST THE END (Evgeni 2026-12-23: "we end when the structure is cut off, and it looks weird"): GD ends a level at
  // its furthest object, so the floor and roof of the last columns stopped in the middle of the last picture. Their rows run on as drawn
  // structure only, to past the right edge of the view; whatever lies past the end waits TAIL_BY units earlier in the file (below)
  const TAIL_COLS = 26, TAIL_BY = 1500, floorG = grp(), lastX = objs.reduce((m, q) => Math.max(m, q.x), 0); let runOn = 0; if (o.tail !== false && endX > TAIL_BY + 900) { const eC = Math.floor(endX / 30), colN = new Map(); for (const k of solid) { const c = +k.split(",")[0]; if (c <= eC + 1) colN.set(c, (colN.get(c) || 0) + 1); }
    // (the last FULL column: a one row floor that only carries the player to the end is no structure to copy: it left the ground under
    // the finish open, a dead tree's root in view; the full Hellgate at 231 s, GD pictures 2026-12-23)
    let lastC = Math.max(...colN.keys()); for (let q = 1; q <= 8; q++) if ((colN.get(lastC) || 0) === 1 && (colN.get(lastC - 1) || 0) >= 1) { lastC--; } const from = Math.max(lastC, eC);
    const rows = [...solid].map(k => k.split(",").map(Number)).filter(q => q[0] === lastC).map(q => q[1]), footE = Math.max(...rows.filter(r => r * 30 + 15 < yAt(lastC * 30 - 60) - 5), -99);
    // the player keeps a real floor under it to GD's own end too: hidden blocks that wait earlier in the file like the rest
    if (lastC >= eC - 9 && footE > -99) for (let c = lastC + 1; c <= Math.max(lastC, eC + 1) + 7; c++) out.push(K.obj(1, c * 30 + 15, footE * 30 + 15, { groups: [hide, floorG] }),
      K.obj(1755, c * 30 + 15, footE * 30 + 45, { groups: [hide, floorG] }));   // a D tile over each: a wave that comes down on the run-on slides out instead of dying on it (GDLM 130, 2026-12-23: dead 0.1 s before the end)
    if (lastC >= eC - 9) for (let c = lastC + 1; c <= from + TAIL_COLS; c++) for (const r of rows) { solid.add(key(c, r)); runOn++; } }
  const boxed = OL.boxedSlopes(slopeCells, (c, r) => solid.has(key(c, r))); for (const s of boxed) solid.add(key(s.c, s.r));
  const slo = slopeCells.filter(s => !boxed.includes(s)), sloAt = new Map(slo.map(s => [key(s.c, s.r), s]));
  // our own floor: what stands on the ground runs on down out of the view; between, the lava
  const DOWN = 7; for (const k of [...solid]) { const [c, r] = k.split(",").map(Number); if (r === 0 || r === -1) for (let q = 1; q <= DOWN; q++) solid.add(key(c, -q)); }
  for (const s of slo) if (s.r === 0 && !s.flipY) for (let q = 1; q <= DOWN; q++) solid.add(key(s.c, -q));
  const has = (c, r) => solid.has(key(c, r)), any = (c, r) => has(c, r) || sloAt.has(key(c, r));
  for (const b of blocks.concat(slopes)) addG(b, hide);
  // the smooth walls (tools/smoothfly.js): a layer of their own in front of the background. Their two inner courses came as one loose
  // piece per edge piece: spread to dashes over a crest, tangled in a dip. Drawn again as unbroken lines, each point exactly its depth
  // from the edge (the points a tighter bend swallows are left out, so the line turns a clean corner there), joints between them
  // the cells such a wall fills (its upright fill columns), and on down out of the view
  const inWall = new Set(); for (const q of objs) if (q.props && q.props[21] === "890" && !q.rot) { const h = 15 * (+q.props[129] || 1), c = Math.floor(q.x / 30); for (let r = Math.ceil((q.y - h) / 30 - 0.2); (r + 1) * 30 <= q.y + h + 12; r++) inWall.add(key(c, r)); }
  for (const k of [...inWall]) { const [c, r] = k.split(",").map(Number); if (inWall.has(key(c, r - 1)) || r * 30 > yAt(c * 30 + 15)) continue; for (let q = r - 1; q >= -DOWN; q--) inWall.add(key(c, q)); }
  const caps = [], curves = []; let nCell = 0; { const E = [], LEN = 40; for (let i = objs.length - 1; i >= 0; i--) { const q = objs[i], ch = q.props && q.props[21]; if (ch === "892" || (o.acts && (ch === "890" || ch === "891") && has(...cell(q)))) { objs.splice(i, 1); continue; } if (ch !== "890" && ch !== "891") continue;
      if (ch === "891") E.push(q); q.props[24] = ch === "891" ? "5" : "3"; q.props[25] = ch === "890" ? "5" : "0"; }
    E.sort((a, b) => a.x - b.x); const chains = [];
    // by the ends of each piece, not its middle: on a steep wall the pieces are long, and a chain by middles broke there (the wall's rim stopped half way down)
    for (const q of E) { const up = q.y > yAt(q.x) ? 1 : -1, h = 15 * (+q.props[128] || 1), an = -(q.rot || 0) * Math.PI / 180, sg = Math.cos(an) < 0 ? -1 : 1, dx = Math.cos(an) * h * sg, dy = Math.sin(an) * h * sg, n = Math.max(1, Math.round(h / 8));
      let best = null, bd = 22; for (const c of chains) { const d = Math.hypot(c.e[0] - q.x + dx, c.e[1] - q.y + dy); if (c.up === up && d < bd) { bd = d; best = c; } }
      if (!best) chains.push(best = { up, p: [] }); for (let i = 0; i < n; i++) { const t = (2 * i + 1) / n - 1; best.p.push([q.x + dx * t, q.y + dy * t]); } best.e = [q.x + dx, q.y + dy]; }
    // a point deep in a wall belongs to ONE curve: the one over its column, between two curves the one whose end is nearer. Each curve
    // drew its folds on past its ends into the next one's wall and the two sets of lines crossed there (GD screenshots, 2026-12-23, 67, 97 and 121 s)
    for (const c of chains) { c.x0 = Math.min(c.p[0][0], c.p[c.p.length - 1][0]); c.x1 = Math.max(c.p[0][0], c.p[c.p.length - 1][0]); }
    const long = chains.filter(c => c.p.length >= 8), off = (c, x) => x < c.x0 ? c.x0 - x : x > c.x1 ? x - c.x1 : 0, yNear = (c, x) => (x <= c.x0 ? c.p[0] : x >= c.x1 ? c.p[c.p.length - 1] : c.p.reduce((m, q) => Math.abs(q[0] - x) < Math.abs(m[0] - x) ? q : m))[1];
    const owns = (me, q) => { const o = off(me, q[0]); for (const c of long) { if (c === me || c.up !== me.up || (q[1] - yNear(c, q[0])) * me.up < -20) continue; const oc = off(c, q[0]); if (oc < o || (oc === o && Math.abs(q[1] - yNear(c, q[0])) < Math.abs(q[1] - yNear(me, q[0])))) return false; } return true; };
    for (const me of chains) { const { up, p } = me; if (p.length < 8) continue; nCell = up > 0 ? 0 : 2; curves.push(me); caps.push({ x: p[0][0], y: p[0][1], up, s: -1 }, { x: p[p.length - 1][0], y: p[p.length - 1][1], up, s: 1 });
      const nrm = i => { const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * up, (b[0] - a[0]) / l * up]; };
      const courseOf = (p, nrm) => d => p.map(([x, y], i) => { const n = nrm(i), q = [x + n[0] * d, y + n[1] * d]; for (let k = i; k >= 0 && x - p[k][0] < 2 * d + 6; k--) if (Math.hypot(q[0] - p[k][0], q[1] - p[k][1]) < d - 1.2) return null; for (let k = i; k < p.length && p[k][0] - x < 2 * d + 6; k++) if (Math.hypot(q[0] - p[k][0], q[1] - p[k][1]) < d - 1.2) return null; return q; });
      const course = courseOf(p, nrm);
      // THE FOLDS FILL THE WHOLE WALL (GD screenshots of the full Hellgate, 2026-12-23, 67 s): offsets of a short curve lean away over its
      // steep end and left the wall flat there, with lines stopping in mid-air. For the deep courses the curve runs on past both its ends
      // the way it points, and what they draw is cut to the cells the wall really fills
      const RUN = 330, ext = s => { const a = s < 0 ? p[Math.min(p.length - 1, 5)] : p[Math.max(0, p.length - 6)], b = s < 0 ? p[0] : p[p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = []; for (let d = 8; d <= RUN; d += 8) r.push([b[0] + (b[0] - a[0]) / l * d, b[1] + (b[1] - a[1]) / l * d]); return r; };
      const pX = [...ext(-1).reverse(), ...p, ...ext(1)], nX = i => { const a = pX[Math.max(0, i - 2)], b = pX[Math.min(pX.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * up, (b[0] - a[0]) / l * up]; };
      const deepCourse = d => courseOf(pX, nX)(d).map(q => q && owns(me, q) && inWall.has(key(Math.floor(q[0] / 30), Math.floor(q[1] / 30))) ? q : null);
      // the courses along the edge run on the same way to where the wall ends, not to a slanted stop short of the next structure
      const nE = ext(-1).length, edgeCourse = d => courseOf(pX, nX)(d).map((q, i) => q && (i >= nE && i < nE + p.length || (owns(me, q) && inWall.has(key(Math.floor(q[0] / 30), Math.floor(q[1] / 30))) && !has(Math.floor(q[0] / 30), Math.floor(q[1] / 30)))) ? q : null);
      const line = (a, b, th, ch = 892, zo = 7, lap = 1.4) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 0.5) put(211, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { ch, z: "B1", zo, sx: +((l + lap) / 30).toFixed(3), sy: +(th / 30).toFixed(3), rot: -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI }); };
      if (secAt((p[0][0] + p[p.length - 1][0]) / 2).act) {   // in an act: light falls into the wall from its edge, three lines run along with it
        [23].forEach((d, k) => { const runs = [[]]; for (const e of edgeCourse(d)) { const r = runs[runs.length - 1], z = r[r.length - 1]; if (!e) continue; if (z && Math.hypot(e[0] - z[0], e[1] - z[1]) > 16) runs.push([e]); else r.push(e); }   // a scrap left between two bends is no line
          for (const q of runs) if (q.length > 7) for (let i = 0; i + 1 < q.length;) { let j = i + 1; while (j + 1 < q.length && Math.hypot(q[j + 1][0] - q[i][0], q[j + 1][1] - q[i][1]) < 60) { const L = Math.hypot(q[j + 1][0] - q[i][0], q[j + 1][1] - q[i][1]); let ok = true; for (let m = i + 1; m <= j; m++) if (Math.abs((q[m][0] - q[i][0]) * (q[j + 1][1] - q[i][1]) - (q[m][1] - q[i][1]) * (q[j + 1][0] - q[i][0])) / L > 0.35) { ok = false; break; } if (!ok) break; j++; } line(q[i], q[j], 3 - k * 0.5, AD.AC.SKIN + k); i = j; } });
        [5.4, 9, 12.4, 15.6].forEach((d, k) => { const q = edgeCourse(d).filter(Boolean); for (let i = 0; i + 1 < q.length; i++) if (Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]) < (Math.min(q[i][0], q[i + 1][0]) < me.x0 || Math.max(q[i][0], q[i + 1][0]) > me.x1 ? 14 : 60)) line(q[i], q[i + 1], 4, k < 3 ? AD.AC.G1 + k : AD.AC.G3, 9 - k, 1.6); });
        continue; }
      const c1 = course(13.5), c2 = course(41.5);
      for (const c of [c1, c2]) { const q = c.filter(Boolean); for (let i = 0; i + 1 < q.length;) { let j = i + 1;   // near-straight runs become one piece
            while (j + 1 < q.length && Math.hypot(q[j + 1][0] - q[i][0], q[j + 1][1] - q[i][1]) < LEN) { const L = Math.hypot(q[j + 1][0] - q[i][0], q[j + 1][1] - q[i][1]); let ok = true; for (let k = i + 1; k <= j; k++) if (Math.abs((q[k][0] - q[i][0]) * (q[j + 1][1] - q[i][1]) - (q[k][1] - q[i][1]) * (q[j + 1][0] - q[i][0])) / L > 0.35) { ok = false; break; } if (!ok) break; j++; }
            line(q[i], q[j], 2.5); i = j; } }
      // the joints, and between them cells of hot brick: one cell in four lights up on each beat, so the heat runs along the wall
      const mid = course(27.5); let acc = 30, last = -1; for (let i = 1; i < p.length; i++) { acc += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (acc < 60 || !c1[i] || !c2[i]) continue; acc = 0; line(c1[i], c2[i], 2.5);
        if (last >= 0) { const m = mid.slice(last, i + 1), ch = CH.RIB + nCell++ % NR; if (m.every(Boolean)) for (let k = 0; k + 1 < m.length;) { let j = k + 1; while (j + 1 < m.length && Math.hypot(m[j + 1][0] - m[k][0], m[j + 1][1] - m[k][1]) < 26) j++; line(m[k], m[j], 26, ch, 6, 3); k = j; } }
        last = i; } } }
  // connected pieces
  const comp = new Map(), comps = [];
  for (const k0 of [...solid, ...sloAt.keys()]) { if (comp.has(k0)) continue; const id = comps.length, st = [k0], cs = []; comp.set(k0, id);
    while (st.length) { const k = st.pop(); cs.push(k); const [c, r] = k.split(",").map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = key(c + dx, r + dy); if (!comp.has(n) && any(c + dx, r + dy)) { comp.set(n, id); st.push(n); } } }
    if (cs.every(k => inWall.has(k))) { for (const k of cs) { solid.delete(k); sloAt.delete(k); } comps.push({ id, c0: 0, c1: 0, r0: -9, r1: -9, n: 0 }); continue; }   // swallowed by a smooth wall
    let c0 = 1e9, c1 = -1e9, r0 = 1e9, r1 = -1e9; for (const k of cs) { const [c, r] = k.split(",").map(Number); c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
    comps.push({ id, c0, c1, r0, r1, n: cs.length }); }

  // ---- the beat groups, one set a section, so a step only moves what is near the player
  const G = secs.map(() => ({ R: grp(), L: grp(), H1: grp(), H2: grp(), DL: grp(), DR: grp(), S: grp(), TA: grp(), TB: grp() })), step = [];   // step: their triggers, written only for the groups something rides on
  // belts reach over a section change: a piece belongs to the section of its x; triggers run while that section is in view
  const margin = 420;
  for (const s of secs) { const q = G[s.i], bs = beatsIn(s.x0 - margin, s.x1 + margin);
    bs.forEach((t, n) => { const x = xOfT(t), st = P * 0.62, n0 = Math.round(t / P);
      const every = 1;
      if (n0 % every === 0) step.push(T.move(x - 6, q.R, -30, 0, 0), T.move(x, q.R, 30, 0, st, 15), T.move(x - 6, q.L, 30, 0, 0), T.move(x, q.L, -30, 0, st, 15));
      // the hammers: one set stamps on the odd beats, the other on the even ones; down hard, up slowly
      const h = n0 % 2 ? q.H1 : q.H2; step.push(T.move(x - 4, h, 0, -22, P * 0.16, 14), T.move(xOfT(t + P * 0.3), h, 0, 22, P * 0.9, 13));
      // the shutters: open on one beat, shut on the next; the pillars' sleeves up and down over two beats
      const d = n0 % 2 ? 1 : -1; step.push(T.move(x, q.DL, -13 * d, 0, P * 0.5, 15), T.move(x, q.DR, 13 * d, 0, P * 0.5, 15), T.move(x, q.S, 0, 26 * d, P * 0.8, 13), T.rotate(x, n0 % 2 ? q.TA : q.TB, 90, P * 0.62, { ease: 13 })); }); }
  // (the first step of a resetting belt starts from its own rest place: one step ahead at the start)
  for (const s of secs) { const q = G[s.i]; if (beatsIn(s.x0 - margin, s.x1 + margin).length) step.push(T.move(-20, q.R, 30, 0, 0), T.move(-20, q.L, -30, 0, 0)); }

  // ---- bodies: two solid tones, in rectangles no longer than 5 cells (GD culls by an object's centre)
  const edgeRow = new Map();   // the belt rows: "c,r" -> true
  const faceUp = (c, r) => !any(c, r + 1), faceDn = (c, r) => !any(c, r - 1);
  const runs = [];
  const rowsOf = new Map(); for (const k of solid) { const [c, r] = k.split(",").map(Number); (rowsOf.get(r) || rowsOf.set(r, []).get(r)).push(c); }
  for (const [r, cs0] of rowsOf) for (const up of [true, false]) {
    const cs = cs0.filter(c => (up ? faceUp(c, r) : faceDn(c, r)) && r > -DOWN).sort((a, b) => a - b);
    for (let i = 0; i < cs.length;) { let j = i; while (j + 1 < cs.length && cs[j + 1] === cs[j] + 1) j++;
      const xm = (cs[i] + cs[j] + 1) * 15, py = Math.min(...[0.1, 0.5, 0.9].map(f => Math.abs(yAt((cs[i] + (cs[j] - cs[i] + 1) * f) * 30) - (up ? r + 1 : r) * 30)));
      runs.push({ r, a: cs[i], b: cs[j], up, near: py, x: xm }); i = j + 1; } }
  // the edge the player is close to gets the belt; the other side of a thin piece stays plain
  runs.sort((a, b) => a.near - b.near);
  const slopy = new Map(); for (const s of slo) { const id = comp.get(key(s.c, s.r)); slopy.set(id, (slopy.get(id) || 0) + 1); }
  const belts = []; for (const u of runs) { if (u.b - u.a < ((slopy.get(comp.get(key(u.a, u.r))) || 0) >= 5 ? 5 : 1)) continue; let ok = true;
    for (let c = u.a; c <= u.b; c++) for (const d of [-1, 0, 1]) if (edgeRow.has(key(c, u.r + d))) ok = false;
    { const A = secAt(u.x).act; if (A && !A.belt) ok = false; }
    if (!ok || (u.near > 170 && comps[comp.get(key(u.a, u.r))].r1 - comps[comp.get(key(u.a, u.r))].r0 < 2)) continue;
    belts.push(u); for (let c = u.a; c <= u.b; c++) edgeRow.set(key(c, u.r), u); }
  let nBody = 0; const done = new Set(), depthOf = (c, r) => { for (let d = 0; d < 3; d++) for (const [dx, dy] of [[0, d], [0, -d], [d, 0], [-d, 0]]) if (!any(c + dx, r + dy)) return d; return 3; };
  // (a wall with slopes keeps one tone: a second one drawn in whole cells makes ragged steps along a slanted edge)
  const tone = new Map(); for (const k of solid) { const [c, r] = k.split(",").map(Number); tone.set(k, !acts.length && (slopy.get(comp.get(k)) || 0) < 5 && depthOf(c, r) >= 2 && [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => any(c + a, r + b)) ? 1 : 0); }   // (the corners count too: without them the light rim broke into loose squares at every step)
  for (const r of [...rowsOf.keys()].sort((a, b) => a - b)) for (const c of rowsOf.get(r).sort((a, b) => a - b)) { const k = key(c, r); if (done.has(k)) continue; const tn = tone.get(k), cid = comp.get(k);
    const fit = (a, b) => { const q = key(a, b); return solid.has(q) && !done.has(q) && tone.get(q) === tn; };
    let w = 1; while (w < 5 && fit(c + w, r)) w++; let h = 1; for (; h < 5; h++) { let all = true; for (let i = 0; i < w; i++) if (!fit(c + i, r + h)) { all = false; break; } if (!all) break; }
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) done.add(key(c + i, r + j));
    const q = box((c + w / 2) * 30, (r + h / 2) * 30, w * 30 + 0.6, h * 30 + 0.6, tn ? CH.DEEP : CH.BODY, "T1", 1); q._c = cid; nBody++; }
  for (const s of slo) { const q = put(693, s.b.x, s.b.y, { ch: CH.BODY, z: "T1", zo: 1, flipX: s.flipX, flipY: s.flipY, rot: s.b.rot || 0, s: +(s.b.props && s.b.props[32]) || 1 }); q._c = comp.get(key(s.c, s.r)); }

  // ---- the belts: a dark slot behind the edge, tape stripes stepping through it, end plates they run under
  // (each part has its own kind of belt, so the parts differ in the blocks and not only behind them; Evgeni 2026-12-22 on making the
  // level longer: "then we need that variety really evident")
  const BELT = ["tape", "track", "chevron", "ingot"];
  let nStripe = 0; const mark = (q, c) => { q._c = c; return q; };
  const plateRun = (x0, x1, y, h, ch, zo, cid) => { const n = Math.max(1, Math.ceil((x1 - x0) / 150)), w = (x1 - x0) / n; for (let i = 0; i < n; i++) mark(box(x0 + (i + 0.5) * w, y, w + 0.5, h, ch, "T1", zo), cid); };
  const slot = (a, b, yc, half, dirR, kind0, cid) => {   // cells a..b, centre line yc, the slot's half height
    const x0 = a * 30, x1 = (b + 1) * 30, n = b - a + 1; if (n < 3) return;
    plateRun(x0 + 24, x1 - 24, yc, half * 2, CH.SLOT, 2, cid);
    for (let k = 0; k <= n - 2; k++) { const x = x0 + 15 + (dirR ? k : k + 1) * 30, s = secAt(x), gr = G[s.i][dirR ? "R" : "L"], kind = kind0 === "belt" ? BELT[(n < 40 ? secAt((x0 + x1) / 2) : s).i % BELT.length] : kind0;   // (one belt is one kind, unless it runs on through a whole part)
      if (kind === "chevron") { const l = +((half + 5) * 1.414 / 30).toFixed(3); for (const e of [1, -1]) mark(put(211, x + (dirR ? -1 : 1) * half / 2, yc + e * half / 2, { ch: CH.STRIPE, z: "T1", zo: 3, sx: l, sy: 0.25, rot: (dirR ? 45 : -45) * e, groups: [gr] }), cid); }
      else if (kind === "track") { mark(box(x, yc, 21, half * 2, CH.IRON2, "T1", 3, { groups: [gr] }), cid); mark(box(x, yc, 7, half * 2, CH.STRIPE, "T1", 4, { groups: [gr] }), cid); }
      else if (kind === "ingot") { mark(box(x, yc - half * 0.3, 22, half * 1.2, CH.STRIPE, "T1", 3, { groups: [gr] }), cid); mark(box(x, yc + half * 0.45, 14, half * 0.7, CH.HOT, "T1", 3, { groups: [gr] }), cid); }
      else if (kind === "tape") mark(put(211, x, yc, { ch: CH.STRIPE, z: "T1", zo: 3, sx: +((half * 2 + 9) * 1.414 / 30).toFixed(3), sy: 0.33, rot: dirR ? -45 : 45, groups: [gr] }), cid);
      else mark(box(x, yc, 17, half * 1.15, CH.MOLT, "T1", 3, { groups: [gr] }), cid); nStripe++; }
    if (kind0 === "belt") { plateRun(x0, x1, yc + half + 4, 8, CH.BODY, 4, cid); plateRun(x0, x1, yc - half - 4, 8, CH.BODY, 4, cid); }
    for (const x of [x0 + 15, x1 - 15]) { mark(box(x, yc, 30, half * 2 + 2, CH.BODY, "T1", 5), cid); mark(box(x, yc, 13, half * 1.5, CH.FRAME, "T1", 6), cid); mark(box(x, yc, 8, half * 1.5 - 5, CH.INNER, "T1", 7), cid); } };
  for (const u of belts) { const s = secAt(u.x); slot(u.a, u.b, u.r * 30 + 15 + (u.up ? -1.5 : 1.5), 7, (s.i + (u.up ? 0 : 1)) % 2 === 0, "belt", comp.get(key(u.a, u.r))); }

  // ---- the inside: furnace windows where there is room for two rows, a billet pipe where there is one
  const free = new Set(); for (const k of solid) { const [c, r] = k.split(",").map(Number); if (edgeRow.has(k) || acts.length) continue;
    if (has(c - 1, r) && has(c + 1, r) && has(c, r - 1) && has(c, r + 1)) free.add(k); }
  const MOTIF = ["hammer", "carts", "doors", "eyes", "engine", "rams"]; let nWin = { hammer: 0, carts: 0, doors: 0, eyes: 0, engine: 0, rams: 0, pipe: 0 };
  const win = (c, r, kind, n, cid) => {   // a 3 x 2 cell opening, lower left cell (c, r)
    const x = (c + 1.5) * 30, y = (r + 1) * 30, W = 78, H = 46, tn = tone.get(key(c + 1, r + 1)) ? CH.DEEP : CH.BODY, q = G[secAt(x).i], B = (dx, dy, w, h, ch, zo, a) => mark(box(x + dx, y + dy, w, h, ch, "T1", zo, a), cid);
    B(0, 0, W + 7, H + 7, CH.FRAME, 2); B(0, 0, W, H, CH.SLOT, 3); nWin[kind]++;
    if (kind === "hammer") { const gr = [n % 2 ? q.H1 : q.H2];
      B(0, -H / 2 + 7, W, 14, CH.MOLT2, 4); B(0, -H / 2 + 3.5, W, 7, CH.MOLT, 5);
      B(0, 14, 11, 38, CH.IRON, 6, { groups: gr }); B(0, 16, 19, 15, CH.IRON, 8); B(0, 7, 40, 13, CH.IRON2, 7, { groups: gr }); B(0, 0.5, 40, 4, CH.HOT, 8, { groups: gr });
      B(0, H / 2 + 6.5, 30, 6, tn, 9); }
    else if (kind === "doors") {
      B(0, 0, W, H, CH.MOLT2, 4); B(0, 0, W * 0.5, H, CH.MOLT, 5); B(0, 0, 9, H, CH.HOT, 6);
      for (const sd of [-1, 1]) { const gr = [sd < 0 ? q.DL : q.DR]; B(sd * (W / 4 + 5), 0, W / 2 - 4, H, CH.IRON, 7, { groups: gr }); B(sd * 9.5, 0, 5, H, CH.IRON2, 8, { groups: gr });
        B(sd * (W / 2 + 15), 0, 23, H + 7, tn, 9); B(sd * (W / 2 + 1.7), 0, 3.5, H + 7, CH.FRAME, 10); } }
    else if (kind === "carts") {   // ore carts on a rail in front of the fire: one cart length on every beat, out of one tunnel into the next
      const gr = [n % 2 ? q.L : q.R], d = n % 2 ? 1 : 0; B(0, 4, W, H - 8, CH.MOLT2, 4);
      for (const k of [-2, -1, 0, 1]) { const u = (k + d) * 30; B(u, -4, 23, 14, CH.IRON, 7, { groups: gr }); B(u, 4, 26, 4, CH.IRON2, 8, { groups: gr }); B(u, 8.5, 18, 6, CH.HOT, 6, { groups: gr }); B(u, 12.5, 9, 4, CH.HOT, 6, { groups: gr }); for (const v of [-7, 7]) B(u + v, -12.5, 6, 5, CH.SLOT, 8, { groups: gr }); }
      B(0, -H / 2 + 3.5, W, 7, CH.IRON, 9); B(0, -H / 2 + 6.5, W, 2, CH.IRON2, 10);
      for (const sd of [-1, 1]) { B(sd * (W / 2 + 15), 0, 23, H + 7, tn, 9); B(sd * (W / 2 - 1), 0, 9, H, CH.FRAME, 10); } }
    else if (kind === "eyes") {   // something lives in there: two slanted eyes, a heavy lid comes down over them on every other beat
      const gr = [n % 2 ? q.H1 : q.H2]; for (const sd of [-1, 1]) { const E = (a, b, c, ch, zo) => { const n0 = out.length; tri([a, b, c].map(([u, v]) => [x + sd * u, y + v]), ch, "T1", zo); for (let i = n0; i < out.length; i++) mark(out[i], cid); };
        E([5, -12], [34, 6], [30, -12], CH.MOLT2, 4); E([9, -11], [31, 1], [27, -11], CH.MOLT, 5); B(sd * 21, -7.5, 4, 7, CH.BLACK, 6); }
      B(0, 14, W, 18, CH.IRON, 7, { groups: gr }); B(0, 5.5, W, 3, CH.IRON2, 8, { groups: gr }); B(0, 14, W, 18, CH.IRON, 7); B(0, -H / 2 + 4, W, 8, CH.IRON, 9); B(0, H / 2 + 6.5, W, 6, tn, 9); }
    else if (kind === "rams") {   // two rams squeeze a white-hot billet from both sides
      B(0, -H / 2 + 6, W, 12, CH.IRON, 4); B(0, -H / 2 + 11, W, 2.5, CH.IRON2, 5); B(0, 1, 26, 21, CH.MOLT, 6); B(0, 1, 15, 21, CH.HOT, 7);
      for (const sd of [-1, 1]) { const gr = [sd < 0 ? q.DL : q.DR]; B(sd * 34, 1, 40, 9, CH.IRON, 7, { groups: gr }); B(sd * 18, 1, 9, 27, CH.IRON2, 8, { groups: gr }); B(sd * (W / 2 + 15), 0, 23, H + 7, tn, 9); B(sd * (W / 2 - 3), 1, 9, 19, CH.FRAME, 10); } }
    else {   // an engine: two pistons on one shaft, one up while the other is down, molten metal under each head
      for (const sd of [-1, 1]) { const gr = [sd < 0 ? q.H1 : q.H2], u = sd * 20;
        B(u, -H / 2 + 6, 34, 12, CH.MOLT, 4); B(u, 14, 8, 38, CH.IRON, 6, { groups: gr }); B(u, 17, 15, 12, CH.IRON, 9); B(u, 7, 32, 17, CH.IRON2, 7, { groups: gr }); B(u, 9, 32, 4, CH.SLOT, 8, { groups: gr }); B(u, 0, 32, 3, CH.HOT, 8, { groups: gr }); }
      B(0, 0, 6, H, CH.FRAME, 9); B(0, H / 2 + 6.5, W, 6, tn, 9); }
  };
  const cids = [...free].map(k => k.split(",").map(Number)).sort((p, q) => q[1] - p[1] || p[0] - q[0]), used = new Set();
  const isFree = (c, r) => free.has(key(c, r)) && !used.has(key(c, r));
  const downFrom = (c, r) => isFree(c, r - 1), wins = [];
  for (const [c0, r] of cids) { if (!isFree(c0, r) || isFree(c0 - 1, r)) continue;
    let c1 = c0; while (isFree(c1 + 1, r)) c1++;
    // stretches of this run with two rows, and with one
    for (let a = c0; a <= c1;) { const two = downFrom(a, r); let b = a; while (b + 1 <= c1 && downFrom(b + 1, r) === two) b++;
      const n = b - a + 1, cid = comp.get(key(a, r)), s = secAt((a + b + 1) * 15), kindAt = c => MOTIF[secAt((c + 1.5) * 30).i % MOTIF.length];   // (by its own place: a wall runs on through several parts)
      if (two && n >= 3) { const m = Math.floor((n + 1) / 4), pad = Math.floor((n - (m * 4 - 1)) / 2);
        // (two windows of different runs a cell apart: a door's side covers ran over the neighbour's frame, Hellgate 1:34 v25 at 28 s.
        // Such a window moves a cell or two along its run, or is left out)
        for (let i = 0; i < m; i++) { const c0w = a + pad + i * 4, cw = [c0w, c0w + 1, c0w - 1, c0w + 2].find(c => c >= a && c + 2 <= b && !wins.some(([wc, wr]) => Math.abs(wc - c) < 4 && Math.abs(wr - (r - 1)) < 3));
          if (cw != null) { win(cw, r - 1, kindAt(cw), i + r, cid); wins.push([cw, r - 1]); } }
        for (let c = a; c <= b; c++) for (const d of [0, 1, 2]) used.add(key(c, r - d)); }
      else if (n >= 4) { slot(a, b, r * 30 + 15, 6, (s.i + r) % 2 === 1, "billet", cid); nWin.pipe++; for (let c = a; c <= b; c++) for (const d of [0, 1]) used.add(key(c, r - d)); }
      else for (let c = a; c <= b; c++) used.add(key(c, r));
      a = b + 1; } }

  // ---- the edge: one unbroken line round every structure, a second dark one inside it; a white-hot stretch runs along it
  const all = new Set(solid), lps = OL.loops(all, slo), sMap = new Map(slo.map(s => [key(s.c, s.r), s]));
  // the piece behind an edge: the interior lies to the left of a -> b
  const compOf = e => { const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], l = Math.hypot(dx, dy); return comp.get(key(Math.floor((e.a[0] + e.b[0]) / 2 - dy / l * 0.3), Math.floor((e.a[1] + e.b[1]) / 2 + dx / l * 0.3))); };
  let nEdge = 0;
  for (const L of OL.inlines(lps, [[1.7, 3.4, "w"], [5.2, 2.2, "i"]], { blunt: true, solid: OL.solidAt(all, sMap), skip: e => e.a[1] === e.b[1] && e.a[1] <= -DOWN, skipOff: d => -d })) {
    const a = (L.rot || 0) * Math.PI / 180, ux = Math.cos(a), uy = -Math.sin(a), wave = L.tag === "w", n = Math.max(1, Math.ceil(wave ? Math.max(Math.abs(L.len * ux) / BAND, L.len / 150) : L.len / 150)), pl = L.len / n;
    const cid = L.edge ? compOf(L.edge.src) : comp.get(key(Math.floor(L.x / 30), Math.floor(L.y / 30)));
    for (let i = 0; i < n; i++) { const d = (i + 0.5) * pl - L.len / 2, x = L.x + ux * d, y = L.y + uy * d;
      mark(put(211, x, y, { ch: wave ? CH.WAVE + ((Math.floor(x / BAND) % NW) + NW) % NW : CH.INNER, z: "T1", zo: wave ? 12 : 11, sx: +((pl + (n > 1 ? 1 : 0)) / 30).toFixed(3), sy: +(L.th / 30).toFixed(3), rot: L.rot || 0 }), cid); nEdge++; } }
  // where the wave may slide and where it dies: two looks nobody can mix up (tools/wavesurf.js)
  if (o.waveSurfaces !== false) { const n = WS.draw({ path: run, objs, lps, solidAt: OL.solidAt(all, sMap), CH, tri: (t, ch, zo, src) => tri(t, ch, "T1", zo, [], q => mark(q, compOf(src))),
    bar: ([x, y], l, h, u, ch, zo, src) => mark(put(211, x, y, { ch, z: "T1", zo, sx: +(l / 30).toFixed(3), sy: +(h / 30).toFixed(3), rot: +(-Math.atan2(u[1], u[0]) * 180 / Math.PI).toFixed(2) }), compOf(src)) }); if (n.slide + n.kill) notes.push(`wave surfaces: ${n.slide} blocks of slide, ${n.kill} of kill, ${n.teeth} teeth`); }
  // (in an act: one material over the whole structure, edge to edge, and light falling in from its outline; tools/actdeco.js)
  if (acts.length) { const waves = WS.stretches(run), inS = OL.solidAt(all, sMap), isBelt = (c, r) => edgeRow.has(key(c, r)), WG = new Map(), kindsAt = x => { const A = secAt(x).act, w = A.works; return w === false ? null : w || WW.PAIR[secAt(x).skin]; };
    const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]], deeper = (f, d, floor) => { const memo = new Map(); return (x, y) => { const k = Math.round(x / 3) * 8192 + Math.round(y / 3); let v = memo.get(k); if (v == null) memo.set(k, v = y > floor && f(x, y) && D8.every(([a, b]) => f(x + a * d, y + b * d))); return v; }; };
    const wk = { put, mark, tri, T, grp, beats, xOfT, P, CH, x0: -200, x1: endX + 200, yAt, kindsAt, groups: WG };
    // machines running in the big structures (tools/wallworks.js), the act's material round them
    const W1 = WW.works(Object.assign({}, wk, { inside: deeper((x, y) => inS(x / 30, y / 30) && !isBelt(Math.floor(x / 30), Math.floor(y / 30)), 13, -40), mark: (q, x, y) => mark(q, comp.get(key(Math.floor(x / 30), Math.floor(y / 30)))), z: "T1", zo: 2, body: CH.BODY }));
    const n1 = AD.skins({ put, box, mark, solid, comp, has: (c, r) => has(c, r) && !isBelt(c, r) && !W1.taken(c * 30 + 15, r * 30 + 15, 16), any, belt: isBelt, inS, lps, OL, secAt, key, DOWN, CH, G, avoid: W1.taken, wave: x => waves.some(w => x > w.a - 75 && x < w.b + 45) });
    // THE SMOOTH WALLS WEAR THE ACT'S MATERIAL TOO (Evgeni 2026-12-23: "in the flying ... the thing on the structures are just blank colors"):
    // from WALL_IN behind the curve to the edge of the view the wall is filled like any structure, the upper wall with one material and the
    // lower one with the act's other one, and works run in it wherever there is room
    const WALL_IN = 19, wc = new Set(inWall), near = new Map(), pts = 24; for (const k of [...inWall]) { const [c, r] = k.split(",").map(Number), x = c * 30 + 15; if (inWall.has(key(c, r + 1)) || r * 30 < yAt(x)) continue; for (let q = r + 1; q * 30 < yAt(x) + 290; q++) wc.add(key(c, q)); }
    for (const cv of curves) for (let i = 0; i + 1 < cv.p.length; i++) for (const f of [0, 0.5]) { const x = cv.p[i][0] + (cv.p[i + 1][0] - cv.p[i][0]) * f, y = cv.p[i][1] + (cv.p[i + 1][1] - cv.p[i][1]) * f, k = key(Math.floor(x / 60), Math.floor(y / 60)); (near.get(k) || near.set(k, []).get(k)).push([x, y]); }
    const wIn = (x, y) => { if (!wc.has(key(Math.floor(x / 30), Math.floor(y / 30))) || has(Math.floor(x / 30), Math.floor(y / 30))) return false; const a = Math.floor(x / 60), b = Math.floor(y / 60); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of near.get(key(a + i, b + j)) || []) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < WALL_IN * WALL_IN) return false; return true; };
    let n2 = {}, W2 = { n: {} }; if (wc.size) { const wcomp = new Map(), FL = 24; for (const k of wc) { const [c, r] = k.split(",").map(Number); if (r * 30 + 15 > FL) wcomp.set(k, r * 30 + 15 > yAt(c * 30 + 15) ? "u" : "d"); }
      const put2 = (id, x, y, a) => put(id, x, y, Object.assign({}, a, a.z === "T2" ? { z: "T1", zo: 1 } : { z: "B1", zo: (a.zo || 0) + 4 }));
      W2 = WW.works(Object.assign({}, wk, { inside: deeper(wIn, 14, FL + 6), mark: q => q, z: "B1", zo: 6, body: 890, floor: FL }));
      const okC = new Map(), full = (c, r) => { const k = key(c, r); let v = okC.get(k); if (v == null) okC.set(k, v = wcomp.has(k) && [[2, 2], [28, 2], [2, 28], [28, 28]].every(([a, b]) => wIn(c * 30 + a, r * 30 + b)) && !W2.taken(c * 30 + 15, r * 30 + 15, 16)); return v; };
      n2 = AD.skins({ put: put2, box, mark: q => q, solid: new Set(wcomp.keys()), comp: wcomp, has: full, any: (c, r) => wc.has(key(c, r)), belt: () => false, inS: (a, b) => wIn(a * 30, b * 30), lps: [], OL, secAt, key, DOWN, CH, G, avoid: W2.taken, floor: FL, margin: 9, wave: null, fine: (c, r) => wcomp.has(key(c, r)),
        skinAt: (x, id) => { const s = secAt(x), A = s.act; return id === "d" ? A.wallSkin || A.turnSkin || AD.OTHER[s.skin] : s.skin; } }); }
    step.push(...WW.triggers(WG, beats, xOfT));
    notes.push("skins " + JSON.stringify(n1) + "; in the smooth walls " + JSON.stringify(n2), `works: ${JSON.stringify(W1.n)}; in the smooth walls ${JSON.stringify(W2.n)}`); }
  // walls cut out of slopes (the wave's): masonry behind the edge, like the smooth walls': an inner course and the joints across. (A second course 40 deep stuck out as loose lines wherever the wall is two cells thick)
  // Each part with such walls another lining: a glowing pipe, masonry joints, girder braces.
  const inS = OL.solidAt(all, sMap); let nRib = 0; const WALL = {}; secs.filter(s => slo.filter(q => q.c * 30 >= s.x0 && q.c * 30 < s.x1).length >= 12).forEach((s, i) => { WALL[s.i] = (i + 2) % 3; });
  for (const L of acts.length ? [] : OL.inlines(lps.filter(lp => lp.some(e => e.a[0] !== e.b[0] && e.a[1] !== e.b[1]) && (slopy.get(compOf(lp[0])) || 0) >= 5), [[16, 2.4, "a"]], { solid: inS, skip: e => e.a[1] === e.b[1] && e.a[1] <= -DOWN, skipOff: d => -d })) {
    const a = (L.rot || 0) * Math.PI / 180, ux = Math.cos(a), uy = -Math.sin(a), n = Math.max(1, Math.ceil(L.len / 150)), pl = L.len / n; if (L.len < 4) continue;
    const lin = WALL[secAt(L.x).i] || 0, zoL = 2; for (let i = 0; i < n; i++) { const d = (i + 0.5) * pl - L.len / 2; put(211, L.x + ux * d, L.y + uy * d, { ch: lin === 2 ? CH.STRIPE : CH.INNER, z: "T1", zo: zoL, sx: +(pl / 30).toFixed(3), sy: +(L.th * (lin === 2 ? 1.5 : 1) / 30).toFixed(3), rot: L.rot || 0 }); }
    if (L.tag !== "a" || !L.edge) continue; const nx = L.edge.n[0], ny = L.edge.n[1], m = Math.floor(L.len / 52);
    for (let i = 0; i < m; i++) { const d = (i + 0.5) * L.len / m - L.len / 2; if (lin === 0) put(211, L.x + ux * d + nx * 7, L.y + uy * d + ny * 7, { ch: CH.INNER, z: "T1", zo: zoL, sx: 0.08, sy: 0.45, rot: L.rot || 0 });
      else if (lin === 1) for (const q of [-1, 1]) put(211, L.x + ux * (d + q * 6) + nx * 6, L.y + uy * (d + q * 6) + ny * 6, { ch: CH.INNER, z: "T1", zo: zoL, sx: 0.57, sy: 0.08, rot: (L.rot || 0) + q * 45 });
      nRib++; } }
  // the smooth walls' own edge joins the wave
  for (const q of objs) { const c = q.props && +q.props[21]; if (c === 891) q.props[21] = String(CH.WAVE + ((Math.floor(q.x / BAND) % NW) + NW) % NW); }

  // ---- pillars: a floating structure stands on them (or hangs from them), a sleeve slides up and down each (a lone block too)
  let nPil = 0; const pilX = [], spans = comps.filter(c => c.r0 > 0 && c.n >= 1);
  const gates = objs.filter(q => info(q).kind === "portal").map(q => q.x);   // no posts standing about in a way in (Evgeni 2026-12-23: "this transition to the ship, which looks just incoherent screen")
  const hazAt = new Set(objs.filter(q => info(q).kind === "hazard" && !(q.props && q.props[135] === "1")).map(q => key(...cell(q))));
  const nearRoute = (x, y0, y1) => { const t = tOfX(x), i = Math.round(t * 240); for (let j = Math.max(0, i - 24); j < Math.min(run.length, i + 24); j++) if (run[j].y > y0 - 34 && run[j].y < y1 + 34) return true; return false; };
  for (const c of spans) { const w = c.c1 - c.c0 + 1, n = w < 3 ? 1 : w < 9 ? 2 : Math.min(4, Math.round(w / 6));
    for (let i = 0; i < n; i++) { const col = n === 1 ? Math.floor((c.c0 + c.c1) / 2) : c.c0 + 1 + Math.round(i * (w - 3) / (n - 1)), x = col * 30 + 15; let r = null; if (acts.length && (secAt(x).act.pillars === false || gates.some(p => Math.abs(p - x) < 200) || pilX.some(p => Math.abs(p - x) < 100))) continue;
      for (let q = c.r0; q <= c.r1; q++) if (has(col, q)) { r = q; break; } if (r == null) continue;
      let top = r * 30, bot = -200, up = false; for (let q = r - 1; q >= -7; q--) if (any(col, q)) { bot = (q + 1) * 30; break; }
      if (nearRoute(x, bot, top)) { let rt = null; for (let q = c.r1; q >= c.r0; q--) if (has(col, q)) { rt = q; break; } bot = (rt + 1) * 30; top = bot + 420; for (let q = rt + 1; q < rt + 15; q++) if (any(col, q)) { top = q * 30; break; } up = true; if (nearRoute(x, bot, top)) continue; }
      const len = top - bot; if (len < 40) continue; const gr = [G[secAt(x).i].S], m = Math.ceil(len / 150);
      // what holds it goes with the part: a hydraulic pillar, a hoist chain running up and down, a lattice mast with a lift on it
      const KIND = ["hydraulic", "chain", "mast"][secAt(x).i % 3]; nPil++; pilX.push(x);
      mark(box(x, (up ? bot + 5 : top - 5), 30, 10, CH.PIL2, "B1", 5), c.id);
      if (KIND === "chain") { for (let y = bot - 20; y < top + 24; y += 46) { mark(box(x, y, 15, 27, CH.PIL2, "B1", 3, { groups: gr }), c.id); mark(box(x, y, 6, 15, CH.BLACK, "B1", 4, { groups: gr }), c.id); mark(box(x, y + 23, 6, 27, CH.PIL, "B1", 5, { groups: gr }), c.id); } continue; }
      if (KIND === "mast") { for (let k = 0; k < m; k++) for (const e of [-1, 1]) mark(box(x + e * 12, bot + (k + 0.5) * len / m, 5, len / m + 0.5, CH.PIL, "B1", 3), c.id);
        const nb = Math.max(1, Math.round(len / 40)), bh = len / nb, bl = Math.hypot(24, bh), an = Math.atan2(bh, 24) * 180 / Math.PI;
        for (let k = 0; k < nb; k++) mark(put(211, x, bot + (k + 0.5) * bh, { ch: CH.PIL, z: "B1", zo: 2, sx: +(bl / 30).toFixed(3), sy: 0.12, rot: k % 2 ? an : -an }), c.id);
        const yl = up ? bot + Math.min(80, len / 2) : top - Math.min(80, len / 2); mark(box(x, yl, 34, 22, CH.PIL2, "B1", 4, { groups: gr }), c.id); mark(box(x, yl + 2, 20, 9, CH.LAMP, "B1", 5, { groups: gr }), c.id); continue; }
      for (let k = 0; k < m; k++) mark(box(x, bot + (k + 0.5) * len / m, 13, len / m + 0.5, CH.PIL, "B1", 2), c.id);
      for (let y = (up ? bot + 40 : top - 40); up ? y < top - 20 : y > bot + 20; y += up ? 92 : -92) { mark(box(x, y, 23, 30, CH.PIL2, "B1", 3, { groups: gr }), c.id); mark(box(x, y, 23, 5, CH.MIDLIT, "B1", 4, { groups: gr }), c.id); } } }

  // ---- hazards: a black body in a white-hot rim, a molten heart; drawn over GD's own (hidden), the same shape and size
  let nHaz = 0; const spin = [], onS = new Set(require("./hazlayer.js").onStructure(objs));
  const toW = (h, lx, ly, half) => { lx *= half; ly *= half; if (h.flipX) lx = -lx; if (h.flipY) ly = -ly; const a = (h.rot || 0) * Math.PI / 180; return [h.x + lx * Math.cos(a) + ly * Math.sin(a), h.y - lx * Math.sin(a) + ly * Math.cos(a)]; };
  for (const q of objs.slice()) { if (info(q).kind !== "hazard" || q.id === 1755 || (q.props && q.props[135] === "1")) continue;
    const kd = SD.kindOf(q.id), half = 15 * (kd ? SD.sizeOf(q) : 1), n0 = out.length; if (!kd) continue; nHaz++;
    // the structure it stands on (for the collapse): the solid cell under its base
    const [bx, by] = toW(q, 0, -1.4, half), cid = comp.get(key(Math.floor(bx / 30), Math.floor(by / 30)));
    // a spike standing on a structure is drawn behind that structure's edge (tools/hazlayer.js), over the lava and the walls' fill
    const under = onS.has(q), Z = under ? "B1" : "T1", zo = under ? 10 : 14; if (under) { q.props = q.props || {}; q.props[24] = "3"; q.props[25] = "10"; }
    const hs = secAt(q.x), HD = hs.act ? [hs.act.spikes || AD.HAZ[hs.skin][0], hs.act.saws || AD.HAZ[hs.skin][1]] : ["plain", "plain"], AC = AD.AC, hzc = AC.HZ + ((Math.round(q.x / 30) % AD.NH) + AD.NH) % AD.NH;
    if (kd === "spike") { const F = (lx, ly) => toW(q, lx, ly, half), k = Math.min(1, 15 / half * 0.9) * 0.2, D = HD[0];
      tri([F(-0.96, -1), F(0.96, -1), F(0, 0.97)], CH.RIM, Z, zo); const L = F(-0.96 + k * 1.75, -1 + k * 0.9), Rr = F(0.96 - k * 1.75, -1 + k * 0.9), top = F(0, 0.97 - k * 2.3); tri([L, Rr, top], D === "plain" ? CH.BLACK : AC.HB, Z, zo + 1);
      if (D === "plain") tri([F(-0.4, -0.76), F(0.4, -0.76), F(0, 0.02)], CH.CORE, Z, zo + 2);
      else { const by = -1 + k * 0.9, bx = 0.96 - k * 1.75, ty = 0.97 - k * 2.3, one = (a, b, c, ch, z2) => tri([F(...a), F(...b), F(...c)], ch, Z, zo + z2), at = v => bx * (ty - v) / (ty - by);   // at(v): half the body's width at height v
        if (D !== "flame") one([-bx, by], [0, by], [0, ty], AC.HL, 2);   // two faces, the light on the left one
        if (D === "blade") { one([0, by], [0.24, by], [0, 0.4], hzc, 3); }
        else if (D === "horn") for (const v of [-0.62, -0.18]) { const w = at(v + 0.1) * 0.96; tri([F(-w, v), F(w * 0.94, v), F(w * 0.94 - 0.16, v + 0.24)].map((q, i) => i ? q : F(-w * 0.9, v)), v < -0.4 ? hzc : AC.HZ + (hzc - AC.HZ + 1) % AD.NH, Z, zo + 3); }
        else if (D === "crystal") { one([0.04, by], [bx * 0.94, by], [0.04, by + 0.62], hzc, 3); one([0, by], [0, ty], [0.07, by], CH.RIM, 4); }
        else if (D === "prong") { one([-bx * 0.76, by], [-bx * 0.16, by], [-bx * 0.16, -0.06], hzc, 3); one([bx * 0.1, by], [bx * 0.66, by], [bx * 0.1, 0.28], hzc, 3); }
        else { one([-bx * 0.76, by], [0.05, by], [0.05, 0.34], AC.HL, 2); one([-0.06, by], [bx * 0.62, by], [-0.06, 0.02], hzc, 3); } } }
    else if (HD[1] !== "plain") { const gr = grp(), gc = grp(), gi = grp(), big = half > 20, sq = (R, ch, zo, g, n) => { for (let a = 0; a < n; a++) put(211, q.x, q.y, { ch, z: "T1", zo, s: +(R * half * Math.SQRT2 / 30).toFixed(3), rot: 90 * a / n, groups: [g] }); };
      const pol = (r, a) => [q.x + Math.cos(a * Math.PI / 180) * r * half, q.y + Math.sin(a * Math.PI / 180) * r * half];
      if (HD[1] === "claw") { const m = big ? 8 : 6; for (let i = 0; i < m; i++) { const a = i * 360 / m, w = 360 / m; tri([pol(1, a), pol(0.6, a + w * 1.15), pol(0.52, a - 4)], CH.RIM, "T1", 14, [gr]); tri([pol(0.86, a + 5), pol(0.56, a + w * 0.95), pol(0.46, a + 2)], AC.HB, "T1", 16, [gr]); } sq(0.68, CH.RIM, 14, gr, 2); sq(0.6, AC.HB, 15, gr, 2); }   // hooked teeth, all leaning into the turn
      else { sq(0.99, CH.RIM, 14, gr, 3); sq(0.8, AC.HB, 15, gr, 3); if (big) for (let i = 0; i < 6; i++) tri([pol(0.74, i * 60 + 8), pol(0.4, i * 60 + 40), pol(0.4, i * 60 - 6)], AC.HL, "T1", 16, [gr]); }   // twelve teeth, slits of light under them
      for (let i = 0; i < 3; i++) tri([pol(0.52, i * 120), pol(0.16, i * 120 + 100), pol(0.16, i * 120 - 60)], i ? AC.HZ + i : AC.HZ, "T1", 17, [gi]);   // the inner blades, turning the other way
      put(211, q.x, q.y, { ch: AC.HB, z: "T1", zo: 18, s: +(half * 0.2 / 30).toFixed(3), rot: 45, groups: [gi, gc] });
      const xa = Math.max(1, q.x - 640), dur = tOfX(q.x + 420) - tOfX(xa); spin.push(K.rotate(xa, gr, 360 * dur / (P * 4), dur, { centre: gc }), K.rotate(xa, gi, -360 * dur / (P * 3), dur, { centre: gc })); }
    else {const gr = grp(), gc = grp();
      // an eight-point star is two squares an eighth of a turn apart: 2 objects where a triangle a facet took 16 (a sixth of the level's objects)
      const star = (R, ch, zo) => { for (const a of [0, 45]) put(211, q.x, q.y, { ch, z: "T1", zo, s: +(R * half * Math.SQRT2 / 30).toFixed(3), rot: a, groups: [gr] }); };
      star(0.98, CH.RIM, 14); star(0.76, CH.BLACK, 15);
      put(211, q.x, q.y, { ch: CH.CORE, z: "T1", zo: 16, s: +(half * 0.5 / 30).toFixed(3), rot: 45, groups: [gr] }); put(211, q.x, q.y, { ch: CH.BLACK, z: "T1", zo: 17, s: +(half * 0.2 / 30).toFixed(3), rot: 45, groups: [gr, gc] });
      const xa = Math.max(1, q.x - 640), dur = tOfX(q.x + 420) - tOfX(xa); spin.push(K.rotate(xa, gr, 360 * dur / (P * 4), dur, { centre: gc })); }
    if (cid != null) for (let i = n0; i < out.length; i++) out[i]._c = cid;
    addG(q, hide); }
  out.push(...spin, K.alpha(0, hide, 0, 0));

  // ---- the collapse: floating structures that fall into the lava once the player is well past (never with an orb or portal on them)
  let nFall = 0; { const cand = comps.filter(c => c.r0 > 0 && c.c1 - c.c0 <= 30 && c.n >= 2).sort((a, b) => a.c0 - b.c0), per = new Map(), art = new Map();
    for (const q of out) if (q._c != null) (art.get(q._c) || art.set(q._c, []).get(q._c)).push(q);
    for (const c of cand) { const xr = (c.c1 + 1) * 30, s = secAt(xr), n = per.get(s.i) || 0; if (n >= (s.drop ? 5 : 3) || !art.has(c.id)) continue;
      const under = Math.min(...[0.2, 0.5, 0.8].map(f => Math.abs(yAt((c.c0 + (c.c1 - c.c0 + 1) * f) * 30) - (c.r1 + 1) * 30))); if (under > 60) continue;   // the player stood on it
      // only over open lava: one that fell onto the floor or the spikes under it, still in view, looked like a drawing mistake (GD, 122 s)
      let open = true; for (let k = c.c0 - 1; k <= c.c1 && open; k++) for (let r = 0; r < c.r0; r++) if (any(k, r)) { open = false; break; }
      if (!open) continue;
      const gr = grp(), x = xr + 70; for (const q of art.get(c.id)) addG(q, gr);
      out.push(T.move(x, gr, 0, -7, P * 0.35, 13), T.move(xOfT(tOfX(x) + P * 0.4), gr, -14, -420, P * 1.9, 14)); per.set(s.i, n + 1); nFall++; } }
  // ---- the arrival: small structures ride up out of the lava on the beat, in place 2 beats before the player is there. Only ones
  // with no hazard on them (what can kill is always drawn where it kills) and no pad or orb (it would hang alone until its block came: GD, 226 s)
  let nRise = 0; { const art = new Map(), hz1 = new Set(); for (const q of out) if (q._c != null) (art.get(q._c) || art.set(q._c, []).get(q._c)).push(q);
    for (const q of objs) if (/^(hazard|pad|orb)$/.test(info(q).kind)) for (const [a, b] of [[0, 0], [0, 30], [0, -30], [30, 0], [-30, 0]]) { const id = comp.get(key(Math.floor((q.x + a) / 30), Math.floor((q.y + b) / 30))); if (id != null) hz1.add(id); }
    const last = new Map(); for (const c of comps.filter(c => c.r0 > 0 && c.c1 - c.c0 <= 11 && c.c0 * 30 > 700).sort((a, b) => a.c0 - b.c0)) { if (hz1.has(c.id) || !art.has(c.id)) continue;
      const t1 = tOfX(c.c0 * 30) - 2 * P, tb = beats.filter(t => t <= t1).pop(); if (tb == null || tb - P < 0.5) continue; const xs = xOfT(tb - P * 1.1), dy = yAt(c.c0 * 30) >= c.r1 * 30 ? -1 : 1;
      if (c.c0 * 30 - xs < 330) continue;
      const gr = grp(), D = dy * 330; for (const q of art.get(c.id)) addG(q, gr); out.push(T.move(Math.max(0, xs - 500), gr, 0, D, 0), T.move(xs, gr, 0, -D, P * 1.1, 18)); nRise++; } }
  for (const q of out) delete q._c;
  // ---- the smooth walls (tools/smoothfly.js) are a skin a few blocks thick: filled on to the edge of the view, so no sky shows through
  { const col = new Map(); for (const q of objs) { if (!q.props || q.props[21] !== "890") continue; const k = Math.floor(q.x / 40), h = 15 * (+q.props[129] || +q.props[32] || 1), up = q.y > yAt(q.x); const c = col.get(k) || col.set(k, {}).get(k);
      if (up) c.top = Math.max(c.top == null ? -1e9 : c.top, q.y + h); else c.bot = Math.min(c.bot == null ? 1e9 : c.bot, q.y - h); }
    // where a wall stops in the open it is closed by its own lit edge, never cut off (Evgeni 2026-12-23: "ugly structures")
    const open = caps.filter(e => !has(Math.floor((e.x + e.s * 18) / 30), Math.floor((e.y + e.up * 20) / 30)));
    const span = (k, up) => { let a = k * 40 - 0.5, b = k * 40 + 40.5; for (const e of caps) if (e.up === up) { if (e.s > 0 && e.x > a && e.x < b && !caps.some(f => f !== e && f.up === up && f.s < 0 && Math.abs(f.x - e.x) < 45)) b = e.x; if (e.s < 0 && e.x > a && e.x < b && !caps.some(f => f !== e && f.up === up && f.s > 0 && Math.abs(f.x - e.x) < 45)) a = e.x; } return [(a + b) / 2, b - a]; };
    for (const [k, c] of col) { if (c.top != null) { const [x, w] = span(k, 1); if (w > 1) for (let y = c.top - 14; y < c.top + 280; y += 146) box(x, y + 74, w, 149, 890, "B1", 4); } if (c.bot != null) { const [x, w] = span(k, -1); if (w > 1) for (let y = c.bot + 14; y > -230; y -= 146) box(x, y - 74, w, 149, 890, "B1", 4); } }
    for (const e of open) { if (caps.some(f => f !== e && f.up === e.up && f.s === -e.s && Math.abs(f.x - e.x) < 45)) continue; let from = null; const end = 330;
      for (let d = 0; d <= end; d += 15) { const y = e.y + e.up * d, wall = d === end || has(Math.floor((e.x + e.s * 18) / 30), Math.floor(y / 30)); if (!wall && from == null) from = d; if (from != null && (wall || d - from >= 135)) { if (d > from) box(e.x, e.y + e.up * (from + d) / 2, 4.5, d - from + 4.5, 891, "B1", 12); from = wall ? null : d; } if (wall && d < end) break; } } }

  // ---- the lava instead of GD's ground
  out.push(T.hideGameUI(-2, { 532: "0" })); const iLava = out.length; let nLava = 0; const X0 = -900, X1 = endX + 1500, WL = 160, CHK = 960;
  for (let x = X0; x < X1; x += CHK) { const g1 = grp(), g2 = grp();
    for (let i = 0; i < CHK / 150; i++) { const xx = x + (i + 0.5) * CHK / Math.ceil(CHK / 150); if (i >= Math.ceil(CHK / 150)) break; box(xx, -70, CHK / Math.ceil(CHK / 150) + 1, 140, CH.LAVA, "B1", 6); box(xx, -170, CHK / Math.ceil(CHK / 150) + 1, 100, CH.LAVA2, "B1", 8); nLava += 2; }
    for (let i = 0; i < CHK / WL; i++) { const xx = x + i * WL;   // two crests sliding against each other: low flat waves, sharp on the lee side
      tri([[xx, -4], [xx + WL, -4], [xx + WL * 0.68, 17]], CH.LAVA, "B1", 6, [g1]); quad([xx, -4], [xx + WL * 0.68, 17], [xx + WL * 0.68, 13], [xx + 8, -9], CH.CREST, "B1", 7, [g1]);
      tri([[xx + 30, -34], [xx + 30 + WL * 0.8, -34], [xx + 30 + WL * 0.3, -24]], CH.CREST, "B1", 7, [g2]); nLava += 6; }
    const a = Math.max(2, x - 640), b = Math.min(X1, x + CHK + 420); if (b <= a) continue; const per = P * 4; let first = true;
    for (let t = tOfX(a); xOfT(t) < b && t < T_END; t += per) { if (!first) out.push(T.move(xOfT(t) - 3, g1, WL, 0, 0), T.move(xOfT(t) - 3, g2, -WL * 0.5, 0, 0)); first = false;
      out.push(T.move(xOfT(t), g1, -WL, 0, per - 0.02), T.move(xOfT(t), g2, WL * 0.5, 0, per - 0.02, 0)); } }

  // THE LAKE GOES ON PAST THE END (2026-12-22, Hellgate 1:34 v25: the lava stopped in the middle of the last view, GD ends a level
  // at its furthest object and make.js clips what lies past it): the last screen of it stands TAIL units earlier in the file and is
  // moved into place as the level starts
  { const TAIL = 1500, tg = grp(); let nT = 0; for (let i = out.length - 1; i >= iLava; i--) { const q = out[i]; if (!(q.id === 211 || q.id === 693) || q.x <= endX - 60) continue;
      if (q.x > endX + 800 || endX < TAIL + 900) { if (q.x > endX) out.splice(i, 1); continue; } q.x -= TAIL; addG(q, tg); nT++; }
    if (nT) out.push(T.move(2, tg, TAIL, 0, 0)); }

  // ---- the hell behind: flat layers, near ones darker; everything big moves slowly past, the foundries hammer on the bars
  const sky = grp(), W0 = 1500; const hz = 30;
  const wide = (y, h, ch, zo) => { for (let i = 0; i < 11; i++) for (let y0 = y - h / 2; y0 < y + h / 2 - 1; y0 += 146) box(160 + (i - 5) * 146, y0 + Math.min(149, y + h / 2 - y0 + 1) / 2, 149, Math.min(149, y + h / 2 - y0 + 1), ch, "B5", zo, { groups: [sky] }); };
  wide(500, 900, CH.SK, -100);
  const skyL = grp(); for (let k = 1; k < NSK; k++) { const i = NSK - 1 - k, y1 = SKY_H[i], y0 = i ? SKY_H[i - 1] : 78, n0 = out.length; wide((y0 + y1) / 2, y1 - y0 + 2, CH.SK + k, -100 + k); for (let q = n0; q < out.length; q++) addG(out[q], skyL); }
  { const n0 = out.length; wide(-66, 290, CH.MIST, -86); for (let q = n0; q < out.length; q++) addG(out[q], skyL); }
  // the heat over the horizon and over the lake: soft light, solid at its foot, fading upwards
  put(1293, 160, hz + 110, { ch: CH.HEAT, z: "B4", zo: -90, sx: W0 / 15, sy: 320 / 30, groups: [sky, skyL] }); { const heat = grp(); put(1293, 160, 62, { ch: CH.HEAT, z: "B2", zo: -5, sx: W0 / 15, sy: 125 / 30, groups: [heat] }); out.push(T.lockPlayer(1, heat, T_END + 30, {})); }
  out.push(T.lockPlayer(1, sky, T_END + 30, {}));
  // the places behind the play, another one in each part (tools/hellscenes.js; Evgeni 2026-12-22: "need more background deco variation")
  const placed = require("./hellscenes.js").place({ out, T, grp, tri, quad, box, CH, P, secs, tOfX, xOfT, yAt, beats, endX, tEnd: T_END, seed: o.seed, scenes: o.scenes, sceneOf: acts.length ? (n => t => { const A = acts.filter(q => q.a <= t + 0.3).pop() || acts[0], j = n.get(A) || 0, v = A.scenes || ["forge"]; n.set(A, j + 1); return v[j % v.length]; })(new Map()) : null }); notes.push(...placed.notes);
  // the sky stands as high as each place does (one sky for the whole level: nothing to fade, no seams)
  { let at = 0; placed.parts.forEach((p, i) => { const d = (p.lift || 0) - at; at = p.lift || 0; if (d) out.push(i ? T.move(xOfT(p.a), skyL, 0, d, P * 4, 13) : T.move(3, skyL, 0, d, 0, 0)); }); }

  // ---- the acts' own sky effects, the fire near the player and the song's biggest hit
  const bang = o.bang ? secs.map(s => Math.max(0, tOfX(Math.max(0, s.x0)))).filter(t => Math.abs(t - o.bang.t) < 0.5).concat(o.bang.t)[0] : null;
  const turnAt = s => { const a = Math.max(0, tOfX(Math.max(0, s.x0))), b = tOfX(Math.min(s.x1, endX)), bs = beats.filter(t => t > a && t < b); return b - a < 5 ? null : bs[Math.round(bs.length / 8) * 4] || (a + b) / 2; };
  // the light turns inside the parts (tools/actdeco.js LIGHTS): every change of a part, its own turn among them; palAt(t) = the colours in force then
  const SKYCH = [CH.SKY, CH.SKY1, CH.SKY2, CH.SKY3, CH.FAR, CH.FARLIT, CH.MID, CH.MIDLIT, CH.HEAT, CH.BACK, CH.BACKLIT, CH.LIGHT, CH.LAMP, CH.MIST, ...Array.from({ length: NSK }, (_, k) => CH.SK + k)], ROLE = {}; for (const c of SKYCH) ROLE[c] = "sky";
  for (const c of [CH.BODY, CH.DEEP, CH.SLOT, CH.INNER, CH.IRON, CH.PIL, CH.PIL2, CH.WIRON, 890, 892, AD.AC.FACE, AD.AC.FACE2, AD.AC.G1, AD.AC.G2, AD.AC.G3, ...Array.from({ length: AD.NF }, (_, k) => AD.AC.FC + k)]) ROLE[c] = "body";
  for (const c of [CH.WLIT, ...Array.from({ length: AD.NS }, (_, k) => AD.AC.SKIN + k)]) ROLE[c] = "skin";
  const changes = new Map(); { let next = 0; const imp = o.impacts || []; for (const s of secs) { const a = Math.max(0, tOfX(Math.max(0, s.x0))), b = tOfX(Math.min(s.x1, endX)), u = turnAt(s), every = s.act && s.act.breath != null ? s.act.breath : o.breath != null ? o.breath : acts.length ? 8 : false, L = [{ t: a, kind: "own" }];
      if (u != null && (!s.act || s.turn)) L.push({ t: u, kind: "own", turn: true }); if (every) { const r = AD.breaths({ marks: [...L, { t: b }], period: P, every, impacts: imp, from: next, keep: t => bang == null || t < bang - P * 7 || t > bang + P * 4 }); next = r.next; L.push(...r.list.map(q => Object.assign(q, { turn: u != null && (!s.act || s.turn) && q.t > u }))); }
      changes.set(s, L.sort((p, q) => p.t - q.t)); } }
  const palOf = (s, c) => c.pal || (c.pal = (() => { const alt = c.turn ? paletteOf(LOOKS[s.turn || TURN[s.look]]) : null, L = LOOKS[c.turn ? s.turn || TURN[s.look] : s.look], p = Object.assign({}, s.pal); for (const k of Object.keys(ROLE)) p[k] = AD.under(c.kind, ROLE[k], (alt && ROLE[k] === "sky" ? alt : s.pal)[k], ROLE[k] === "sky" ? L : LOOKS[s.look]); return p; })());
  const palAt = t => { const s = secAt(xOfT(t)); let c = null; for (const q of changes.get(s)) if (!c || q.t <= t + 0.01) c = q; return palOf(s, c); };
  const lookOf = t => { const s = secAt(xOfT(t)), u = turnAt(s), alt = s.turn || TURN[s.look]; return LOOKS[u != null && t >= u && alt ? alt : s.look]; };
  if (acts.length) notes.push(...AD.sky({ solidAt: has, anyAt: any, out, put, box, tri, quad, T, K, grp, P, beats, xOfT, tOfX, yAt, secs, acts, endX, CH, NSK, path: run, bang, booms: o.booms || [], lookOf,
    skyAt: (t, k) => palAt(t + P * 0.3)[CH.SK + k], liftAt: t => (placed.parts.filter(p => p.a <= t).pop() || { lift: 0 }).lift || 0, quiet: t => bang != null && t > bang - P * 5 && t < bang + P * 4 }));

  // ---- the song's big hits: a wave of lava breaks through the lake behind the play and runs on ahead of the player. (No jets,
  // bars or slabs standing up behind the structures: "that rectangular deco that pops up between background and strcutures its bad")
  let nJet = 0; const sc = { group: grp, xAt: xOfT, grid: { period: P } };
  const wavesAt = t => { const A = acts.filter(q => q.a <= t + 0.2).pop(); return !A || A.waves || /bolts|burst/.test((A.fx || []).join()); };   // the lake only breaks in the burning acts
  for (const tb of o.booms || []) { const x = xOfT(tb); if (!wavesAt(tb) || x < 200 || x > endX - 200) continue; nJet++;
    out.push(...FX.surge(sc, { t: tb, ch: CH.LAVA, crest: CH.CREST, zo: 6 }), ...FX.surge(sc, { t: tb + P * 0.5, size: 0.66, dx: -330, ch: CH.LAVA2, crest: CH.LAVA, zo: 3, lift: 10, cuts: false })); }

  // ---- THE END (Evgeni 2026-12-22: "until the song ends, and that would be the ending"): after the last hazard the road runs on past
  // a row of iron torches standing in the lake, and each one catches fire on its beat as the player passes; the song's last hit
  // sends the biggest wave of lava along with them. No black screen, nothing in the way, the fires still burn as the level ends
  let nTorch = 0; { const PLAY = new Set(["hazard", "orb", "pad", "portal"]), last = objs.reduce((m, q) => PLAY.has(info(q).kind) ? Math.max(m, q.x) : m, 0), a = tOfX(last), b = tOfX(endX);
    const bs = beats.filter(t => t > a + 0.12 && t < b - 0.05); if (o.finale !== false && b - a > 1.1 && b - a < 8 && bs.length > 1) {
      const SHIFT = 1500, tg = grp(), all = [...[2, 1].map(k => bs[0] - k * P), ...bs, ...[1, 2, 3].map(k => bs[bs.length - 1] + k * P)], yp = yAt((last + endX) / 2), hang = objs.some(q => info(q).kind === "solid" && Math.abs(q.x - (last + endX) / 2) < 16 && q.y - yp > 14 && q.y - yp < 46), y0 = yp - (hang ? 176 : 0);   // riding a roof: the view has no room over the player, the flames stand under
     
      all.forEach((t, n) => { const x = xOfT(Math.min(t, b)) + Math.max(0, t - b) * 311.58 + 34, h = Math.max(hang ? 108 : 150, y0 + (n % 2 ? 62 : 104)), lit = t > a + 0.12 && t < b - 0.05, late = t >= b - 0.05; nTorch++;
        const i0 = out.length;
        const Q = (p, q, r, u, ch, zo, g = []) => quad(p.map((v, i) => v + (i ? h : x)), q.map((v, i) => v + (i ? h : x)), r.map((v, i) => v + (i ? h : x)), u.map((v, i) => v + (i ? h : x)), ch, "B2", zo, g);
        Q([-7, -h - 40], [-4, -14], [4, -14], [7, -h - 40], CH.IRON, 20); Q([-7, -h - 40], [-4, -14], [-2, -14], [-4, -h - 40], CH.IRON2, 21);   // the mast, lit on its left
        for (const y of [-52, -104]) Q([-9, y], [-9, y + 6], [9, y + 6], [9, y], CH.IRON2, 22);
        Q([-11, -16], [-22, 0], [22, 0], [11, -16], CH.IRON, 22); Q([-24, 0], [-24, 5], [24, 5], [24, 0], CH.IRON2, 23); Q([-15, -9], [-20, -2], [20, -2], [15, -9], CH.BLACK, 23);
        const f = grp(), l = grp(), pv = grp(), c = box(x, h + 4, 3, 3, CH.IRON, "B2", 21); addG(c, pv);
        // the flame: three tongues of different height over one body, a hot heart
        Q([-19, 4], [-15, 22], [0, 58], [13, 24], CH.MOLT2, 24, [f]); Q([-19, 4], [13, 24], [19, 4], [0, 0], CH.MOLT2, 24, [f]); Q([-19, 4], [-20, 34], [-9, 26], [-6, 4], CH.MOLT2, 24, [f]); Q([6, 4], [8, 28], [18, 42], [19, 6], CH.MOLT2, 24, [f]);
        Q([-12, 4], [-9, 20], [1, 41], [9, 18], CH.MOLT, 25, [f]); Q([-12, 4], [9, 18], [13, 4], [0, 1], CH.MOLT, 25, [f]); Q([-6, 4], [-4, 14], [1, 24], [6, 4], CH.HOT, 26, [f]);
        put(1293, x, h + 20, { ch: CH.LIGHT, z: "B2", zo: 19, sx: 6.2, sy: 6.2, groups: [l] });
        const X = xOfT(Math.min(t, b)); if (!lit && !late) { /* behind the player before the end begins: already burning */ } else { out.push(T.alpha(-14, f, 0, 0), T.alpha(-14, l, 0, 0)); const u = lit ? X : xOfT(bs[bs.length - 1]); out.push(T.alpha(u, f, 1, 0.07), T.alpha(u, l, 1, 0.12)); }   // the rest of the row all at once on the last beat
        for (let k = 0, u = Math.max(t, a - P); u < b - 0.1; u += P * 2, k++) out.push(T.rotate(xOfT(u), f, (k ? 14 : 7) * (k % 2 ? -1 : 1) * (n % 2 ? 1 : -1), P * 2 - 0.03, { centre: pv, ease: 13 }));
        if (x > endX - 60) for (const q of out.slice(i0)) if (q.id === 211 || q.id === 693 || q.id === 1293) { q.x -= SHIFT; addG(q, tg); } });   // GD ends the level at its furthest object: the last ones wait earlier in the file
      out.push(T.move(2, tg, SHIFT, 0, 0));
      const tl = bs[Math.max(0, bs.length - 4)]; out.push(...FX.surge(sc, { t: tl, size: 1.35, ch: CH.LAVA, crest: CH.CREST, zo: 6 }).filter(q => q.x <= endX + 28)); } }

  { const used = new Set(); for (const q of out) if (q.props && q.props[57]) for (const v of String(q.props[57]).split(".")) used.add(+v); for (const q of step) if (used.has(+q.props[51])) out.push(q); }

  // ---- colour: each section's fire, faded in over a beat; the hot stretch along the edges; the molten metal flares on each beat
  // light: blending, kept so by its colour triggers (key 17); GD adds a light at its opacity squared (VISUALS.md "Blending at part opacity"),
  // so 0.3 and 0.1 written plain were 0.09 and 0.01 in the game: the horizon's heat, light shafts and torch glows were nearly gone
  const SEE = { [CH.HEAT]: LOOK.glowOpacity(0.3), [CH.LIGHT]: LOOK.glowOpacity(acts.length ? 0.17 : 0.1) }; for (const [c, v] of Object.entries(AD.GLOW)) SEE[c] = LOOK.glowOpacity(v);
  const hue = (x, c, rgb, secs) => { const q = K.colour(x, c, rgb, secs, SEE[c] ?? 1); if (SEE[c] != null) q.props[17] = "1"; return q; };
  const defs = {}; for (const [c, rgb] of Object.entries(secs[0].pal)) defs[c] = { rgb, blend: SEE[c] != null, opacity: SEE[c] ?? 1 };
  for (const s of secs) if (s.i) { const x = s.x0, hit = bang != null && Math.abs(tOfX(x) - bang) < 0.3; for (const [c, rgb] of Object.entries(s.pal)) if (!(hit && +c >= CH.SK && +c < CH.SK + NSK)) out.push(hue(x, +c, rgb, hit ? 0.03 : P * 0.8)); }
  // inside a section the light changes: halfway the fire behind it turns to the next look's colours, and between that the lights of an act
  let nLight = {}; for (const s of secs) { const L = changes.get(s); for (let i = 1; i < L.length; i++) { const c = L[i], p0 = palOf(s, L[i - 1]), p1 = palOf(s, c), secs1 = c.kind === "own" ? P : c.hit ? P * 1.2 : P * 2.4; nLight[c.kind === "own" ? "turn" : c.kind] = (nLight[c.kind === "own" ? "turn" : c.kind] || 0) + 1;
      for (const k of Object.keys(ROLE)) if (p0[k] && p1[k] && p0[k].some((v, j) => Math.abs(v - p1[k][j]) > 1)) out.push(hue(xOfT(c.t), +k, p1[k], secs1)); } }
  notes.push("light inside the parts: " + JSON.stringify(nLight) + " " + [...changes.values()].flat().filter(c => c.kind !== "own").map(c => c.t.toFixed(1) + " " + c.kind + (c.hit ? "*" : "")).join(", ") + " (* = on a hit of the song)");
  let nWave = 0; beats.forEach((t, n) => { const s = secAt(xOfT(t)), hot = s.pal[CH.RIM], x1 = xOfT(t + P * 1.2);
    if (x1 < s.x1 && xOfT(t) > s.x0 + (s.i ? 330 : 0)) { out.push(K.colour(xOfT(t), CH.MOLT, s.pal[CH.HOT], 0.04, 1), K.colour(xOfT(t + 0.06), CH.MOLT, s.pal[CH.MOLT], P * 0.75, 1), ...(acts.length ? [] : [K.colour(xOfT(t), CH.CORE, s.pal[CH.RIM], 0.04, 1), K.colour(xOfT(t + 0.06), CH.CORE, s.pal[CH.CORE], P * 0.7, 1)])); }
    if (nCell && x1 < s.x1 && xOfT(t) > s.x0) { const c = CH.RIB + n % NR; out.push(K.colour(xOfT(t), c, s.pal[CH.STRIPE], 0.05, 1), K.colour(xOfT(t + 0.08), c, s.pal[c], P * 1.3, 1)); }
    if (n % (s.drop ? 2 : 4) || xOfT(t + P * 2.5) > s.x1 || xOfT(t) < s.x0 + 330) return; nWave++;
    const k0 = Math.floor((xOfT(t) - 250) / BAND); for (let k = 0; k < NW; k++) { const c = CH.WAVE + (((k0 + k) % NW) + NW) % NW, t1 = t + k * P * 0.17; out.push(K.colour(xOfT(t1), c, hot, P * 0.12, 1), K.colour(xOfT(t1 + P * 0.2), c, s.pal[c], P * 0.7, 1)); } });
  if (acts.length) {   // light over the structures: from skin channel to skin channel, and in along the edge with the runs of light
    beats.forEach((t, n) => { const s = secAt(xOfT(t)), A = s.act, L = LOOKS[s.look], ev = A.beat || 2; if (n % ev || xOfT(t + P * 1.6) > s.x1 || xOfT(t) < s.x0 + (s.i ? 330 : 0)) return;
      for (let k = 0; k < AD.NS; k++) { const c = AD.AC.SKIN + k, u = t + k * P * 0.22; out.push(K.colour(xOfT(u), c, AD.skinLit(L), 0.06, 1), K.colour(xOfT(u + 0.1), c, palAt(u + 0.1)[c], P * 1.1, 1)); }
    });
    // a glint running along the hazards on every other beat; the facets catch the light one after the other; the light in the cracks runs from the edge to their tips
    const wears = (s, k) => s.skin === k || s.act.turnSkin === k;
    beats.forEach((t, n) => { const s = secAt(xOfT(t)), L = LOOKS[s.look], X = xOfT; if (X(t + P * 2) > s.x1 || X(t) < s.x0 + (s.i ? 330 : 0)) return; const run = (base, m, dt, lit, rest, fall) => { for (let k = 0; k < m; k++) { const u = t + k * dt; out.push(K.colour(X(u), base + k, lit(k), 0.05, 1), K.colour(X(u + 0.08), base + k, rest(k, u + 0.08), fall, 1)); } };
      if (n % 2 === 0) run(AD.AC.HZ, AD.NH, P * 0.3, () => s.pal[CH.RIM], () => AD.hazRest(L), P * 0.9);
      if (n % 2 && (wears(s, "facet") || wears(s, "vein"))) run(AD.AC.FC, AD.NF, P * 0.45, k => AD.facetLit(L, k), (k, u) => palAt(u)[AD.AC.FC + k], P * 1.2);
      if (n % 2 === 0 && wears(s, "vein")) run(AD.AC.VN, AD.NV, P * 0.16, () => [255, 255, 255], () => mix(AD.veinRest(L), L.BODY, 0.25), P * 1.3); });
    // before the biggest hit the light goes out, all but the edges
    if (bang != null) { const t0 = bang - P * 3, V = paletteOf(LOOKS.hush); for (const c of [CH.SKY, CH.SKY1, CH.SKY2, CH.SKY3, CH.FAR, CH.FARLIT, CH.MID, CH.MIDLIT, CH.HEAT, CH.BACK, CH.BACKLIT, CH.LIGHT, CH.LAMP, CH.MIST, CH.LAVA, CH.LAVA2, CH.CREST, CH.BODY, AD.AC.FACE, AD.AC.FACE2, ...Array.from({ length: AD.NF }, (_, k) => AD.AC.FC + k), ...Array.from({ length: AD.NS }, (_, k) => AD.AC.SKIN + k), ...Array.from({ length: NSK }, (_, k) => CH.SK + k)]) { out.push(hue(xOfT(t0), c, mix(V[c], [0, 0, 0], 0.35), P * 2)); if (!(c >= CH.SK && c < CH.SK + NSK)) out.push(hue(xOfT(bang) + 1, c, paletteOf(lookOf(bang + 0.05))[c], 0.05)); } } }
  // GD's own sky / ground colour triggers give way
  for (let k = objs.length - 1; k >= 0; k--) { const q = objs[k]; if (q.id === 899 && q.props && [1000, 1001, 1002, 1004, 890, 891, 892].includes(+q.props[23])) objs.splice(k, 1); }
  notes.push(`structures: ${blocks.length} blocks + ${slo.length} slopes in ${comps.length} pieces -> ${nBody} bodies, ${belts.length} belts, ${nStripe} moving stripes / billets, windows ${JSON.stringify(nWin)}, ${nEdge} edge pieces, ${nPil} pillars, ${nFall} collapse behind the player, ${nRise} rise ahead`,
    `${nHaz} hazards; lava ${nLava}; ${nJet} lava waves; ${nWave} runs of light; ${nTorch} torches at the end; looks ${secs.map(s => s.look).join(" ")}; groups to ${g - 1}`);
  if (runOn) { const tg = grp(); let n = 0; for (let i = out.length - 1; i >= 0; i--) { const q = out[i], deco = q.id === 211 || q.id === 693 || q.id === 1293 || q.id === 1764 || q.id === 1 || q.id === 1755; 
      if (q.x <= lastX) continue; if (!deco || q.x > endX + 900) { out.splice(i, 1); continue; } q.x -= TAIL_BY; addG(q, q.id === 1 || q.id === 1755 ? floorG : tg); n++; }
    out.push(T.move(2, tg, TAIL_BY, 0, 0), T.move(2, floorG, TAIL_BY, 0, 0)); notes.push(`the end: ${runOn} cells of structure run on past it (${n} pieces)`); }
  return { objects: out, header: K.channels(level.header, defs), notes };
}

// the song's own hits, in level seconds: [[t, strength]] (knowledge/song_notes, numbers only)
function impactsOf(spec) { try { const g = spec.song || {}, k = g.custom ? "custom_" + g.custom : g.key || (typeof g === "string" ? g : null); return JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge/song_notes", k + ".json"), "utf8")).impacts.map(q => [q[0] - (spec.offset || 0), q[2]]).filter(q => q[0] > 0); } catch { return []; } }

// level + route + spec -> the options dress() needs
function optionsFor(GD, level, events, spec) {
  const w = GD.makeWorld(level.objects, level.header), run = GD.run(w, events || []), p = run.path || run, TPS = 240, X = p.map(s => s.x);
  const tOfX = x => { let lo = 0, hi = X.length - 1; if (X[hi] < x) return hi / TPS + (x - X[hi]) / 311.58; while (lo < hi) { const m = (lo + hi) >> 1; if (X[m] >= x) hi = m; else lo = m + 1; } return lo / TPS; };
  const xOfT = t => { const k = Math.round(t * TPS); return k < X.length ? X[Math.max(0, k)] : X[X.length - 1] + (k - X.length) / TPS * 311.58; };
  const grid = spec && spec.grid, period = 60 / (grid ? grid.bpm : 145); let first = grid ? grid.t0 - (spec.offset || 0) : 0; while (first < 0) first += period; while (first - period >= 0) first -= period;
  const beats = []; for (let t = first; t < X.length / TPS + 2; t += period) beats.push(t);
  return { GD, path: p, tOfX, xOfT, period, beats, booms: ((spec && spec.moments) || []).map(m => m.t), scenes: spec && spec.dress && spec.dress.scenes, acts: spec && spec.dress && spec.dress.acts, bang: spec && spec.dress && spec.dress.bang, breath: spec && spec.dress && spec.dress.breath, impacts: impactsOf(spec), finale: spec && spec.dress && spec.dress.finale, waveSurfaces: spec && spec.dress && spec.dress.waveSurfaces, tail: spec && spec.dress && spec.dress.tail, // a part's look starts where its portal takes the player, on the beat: the join in front of it still belongs to the part before
    sections: ((spec && spec.sectionsInfo) || []).map((s, i) => ({ x0: (() => { if (!i || !(spec.dress && spec.dress.acts)) return s.from * 30; const k = p.findIndex((q, j) => j && q.x > s.from * 30 - 30 && q.x < s.from * 30 + 480 && q.mode !== p[j - 1].mode && q.mode === s.mode); return k < 0 ? s.from * 30 : p[k].x; })(), x1: s.to * 30, kind: s.look || s.kind, mode: s.mode })) };
}
// spec / brief "dress": "forge" -> this pass instead of the structure pass and its scene (tools/make.js): bareSpec() takes
// those keys off, apply() dresses the solved level along its route (make, and make --look)
const isForge = spec => !!spec && (spec.dress === "forge" || (spec.dress && spec.dress.style === "forge"));
function bareSpec(spec) {
  if (!isForge(spec)) return spec;
  const s = Object.assign({}, spec, { structures: false });
  for (const k of ["scene", "decochunk", "areafx", "objColour"]) delete s[k];
  return s;
}
function apply(level, events, spec) {
  if (!isForge(spec)) return [];
  // the wave's slide marks (tools/designthemes.js) are left out: every edge here is a lit outline already, and the dashes beside it read as a mistake
  // (the full Hellgate's GD screenshots, 187 s, 2026-12-23)
  level.objects = level.objects.filter(q => !(q.id === 211 && q.props && String(q.props[21]) === "970" && +q.props[129] < 0.1));
  const GD = require("./io.js").GD, r = dress(level, optionsFor(GD, level, events, spec));
  for (const o of r.objects) level.objects.push(o); level.header = r.header;   // (a spread of 125k objects overflows the call stack: Hellgate 3:51)
  return r.notes.map(n => "forge: " + n).concat(`forge: ${r.objects.length} new objects, ${level.objects.length} in all`);
}
module.exports = { dress, apply, bareSpec, isForge, optionsFor, LOOKS, CH };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, io = require("./io.js"), GD = io.GD;
  if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 3).join("\n")); process.exit(1); }
  const R = io.readGdlvl(a[0]), level = R.level, spec = opt("--spec") ? JSON.parse(fs.readFileSync(opt("--spec"), "utf8")) : null, ev = JSON.parse(fs.readFileSync(opt("--route"), "utf8")).events;
  const r = dress(level, optionsFor(GD, level, ev, spec)); for (const o of r.objects) level.objects.push(o); level.header = r.header;
  const out = opt("--out") || a[0].replace(/\.gdlvl$/, "_forge.gdlvl"); io.writeGdlvl(out, R.rec, level);
  for (const n of r.notes) console.log("   " + n); console.log(`${path.relative(ROOT, out)}: ${level.objects.length} objects (${r.objects.length} new)`);
}
