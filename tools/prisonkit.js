// The prison kit: the prison look as reusable pieces for any level (Evgeni 2026-12-14: "whatever we learn in the
// sketch->layout of whatever to deco, i want it also not to be always local patches but something that for next time
// sketch->level will be easier"). Built for GDLM 119 (tools/prisonlab.js, PRISON.md); listed in SKETCHBOARD.md "Pieces from
// built sketches". Every piece returns plain GD objects ({id, x, y, props}); colours come from channels CH (palette() sets them).
//   palette(x)                      colour triggers for every CH channel (CH.hid = opacity 0: hitboxes drawn as something else)
//   stoneDress(objs)                every plain block (id 1, no group, not CH.bar) -> concrete with a soft 3D side, lit top, cracks
//   prisonWall(x0, x1, top)         the brick back wall: mortar, concrete pillars, barred windows with light, caged lamps
//   liveFence(x, y0, g, layer)      a themed hazard: a hidden spike's hitbox drawn as iron bars with red live tips
//   hatch(x, yTop, layer)           a barred cell hatch flush with a floor (iron grate, red rail) over a hidden small spike
//   inmate(x, y, g, gaze)           a prisoner cube in his cell (purple jumpsuit, stripes, eyes)
//   guardFig(x, y, G0, GS, ..)      a guard cube (navy uniform, cap, badge) with a "STOP!" sign in group GS
//   v4 (more detail, more 3D): T (trigger helpers), barsRow (live barred floor / ceiling, 3D rods, wire, sparks), cellRoom (a cell's
//   inside: bunk, toilet, bulb, perspective walls), doorSlab (a 3D locked steel door), pipes, camera, prisonerFig + poseMoves (the
//   follower drawn as a real cube / UFO / ship, spinning and tilting on its route)
// usage: node tools/prisonkit.js   (lists the pieces and their object counts)
// Runs in node and in the sketch board page (window.PRISONKIT; tools/sketchboard.js inlines it), so 🧩 can dress a prison sketch.
(function (OUT) {
"use strict";
const o = (id, x, y, p, e) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) }, e || {});
const inG = (ob, g) => { const k = ob.props[57]; ob.props[57] = k ? k + "." + g : String(g); return ob; };
const txt = t => (typeof Buffer !== "undefined" ? Buffer.from(t).toString("base64") : btoa(unescape(encodeURIComponent(t)))).replace(/\+/g, "-").replace(/\//g, "_");
const CH = { guide: 60, stripe: 61, bar: 62, wall: 63, skin: 64, rim: 65, plat: 66, cloud: 67, inmate: 68, glass: 69, guard: 70, badge: 71, live: 72, door: 73, stone: 74, side: 75, top: 76, brick: 77, mortar: 78, lamp: 79, glow: 80, iron: 81, hid: 82, spark: 83, pil: 84, pilLit: 85 };
const RGB = { guide: [255, 130, 30], stripe: [30, 20, 15], bar: [80, 85, 98], wall: [36, 38, 48], skin: [235, 185, 145], rim: [170, 255, 190], plat: [70, 74, 88], cloud: [205, 212, 230],
  glass: [20, 24, 34], inmate: [150, 120, 185], guard: [40, 70, 150], badge: [255, 210, 60], live: [255, 70, 60], door: [58, 66, 78], stone: [96, 98, 104], side: [44, 45, 52], top: [168, 170, 176],
  brick: [62, 44, 40], mortar: [30, 24, 24], lamp: [255, 214, 140], iron: [24, 26, 30],
  pil: [40, 31, 30], pilLit: [70, 54, 48] };   // background pillars in the brick family: never the play blocks' stone (they read as walls)
const ctrig = (x, ch, rgb, op, blend) => o(899, x, 900, Object.assign({ 36: 1, 23: ch, 7: rgb[0], 8: rgb[1], 9: rgb[2], 10: 0, 35: op }, blend ? { 17: 1 } : {}));
function palette(x = 3) {
  return Object.entries(RGB).map(([k, c]) => ctrig(x, CH[k], c, 1)).concat(ctrig(x, CH.hid, [0, 0, 0], 0), ctrig(x, CH.glow, [255, 210, 140], 0.16, true), ctrig(x, CH.spark, [255, 60, 40], 0.35, true),
    ctrig(x, 1000, [14, 14, 18], 1), ctrig(x, 1001, [26, 26, 30], 1));
}
function hatch(x, yTop, layer = 9) {
  const out = [o(1, x, yTop - 15, { 21: CH.bar, 24: layer, 25: 1 })];
  for (const dx of [-10, 0, 10]) out.push(o(211, x + dx, yTop - 15, { 21: CH.glass, 24: layer, 25: 2, 128: 0.12, 129: 0.8 }));
  out.push(o(211, x, yTop - 2, { 21: CH.live, 24: layer, 25: 3, 128: 1, 129: 0.12 }), o(39, x, yTop + 2, { 21: CH.hid }));
  return out;
}
function inmate(x, y, g, gaze) {       // a prisoner cube in his cell: grey-purple jumpsuit, stripes, eyes looking at us
  const p = (id, dx, dy, sc, ch, z, extra) => inG(o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: -1, 25: z, 32: sc }, extra || {})), g);
  return [p(211, 0, 0, 1, CH.inmate, 4), p(211, 0, 0, 1, CH.stripe, 3, { 128: 1.08, 129: 1.08 }), p(211, 0, 7, 1, CH.stripe, 5, { 128: 1, 129: 0.1 }),
    p(211, 0, -7, 1, CH.stripe, 5, { 128: 1, 129: 0.1 }), p(211, -6 + gaze, 3, 0.16, 1010, 6), p(211, 6 + gaze, 3, 0.16, 1010, 6)];
}
function guardFig(x, y, G0, GS, layer = 9, sign = true) {   // a cube in a navy uniform, cap, badge, "STOP!" over him
  const p = (id, dx, dy, sc, ch, z, extra, g) => inG(o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: layer, 25: z, 32: sc }, extra || {})), g || G0);
  return [p(211, 0, 0, 1, CH.guard, 20), p(211, 0, 0, 1, CH.stripe, 19, { 128: 1.08, 129: 1.08 }),
    p(211, 0, 17, 1, CH.stripe, 21, { 128: 1.15, 129: 0.25 }), p(211, -4, 13, 1, CH.stripe, 21, { 128: 1.4, 129: 0.1 }),   // the cap and its peak
    p(211, -6, 4, 0.16, 1010, 22), p(211, 4, 4, 0.16, 1010, 22), p(211, -1, -3, 1, 1010, 22, { 128: 0.35, 129: 0.06 }), p(211, 7, -6, 0.16, CH.badge, 22),
    sign ? p(914, 0, 52, 0.5, CH.badge, 30, { 31: txt("STOP!") }, GS) : null].filter(q => q);
}
// a live fence post (Evgeni 2026-12-14: "so all hazards are thematic somehow"): iron bars with red live tips where a spike was;
// the hitbox is the spike's, hidden (channel hid, opacity 0), the bars drawn over it
function liveFence(x, y0, g, layer) {
  const p = (id, dx, dy, ex) => { const q = o(id, x + dx, y0 + dy, Object.assign({ 24: layer }, ex)); return g ? inG(q, g) : q; };
  const out = [p(8, 0, 15, { 21: CH.hid })];
  for (const dx of [-9, 0, 9]) out.push(p(211, dx, 11, { 21: CH.bar, 25: 4, 128: 0.12, 129: 0.75 }), p(211, dx, 24, { 21: CH.live, 25: 5, 128: 0.18, 129: 0.18 }));
  out.push(p(211, 0, 17, { 21: CH.iron, 25: 3, 128: 0.85, 129: 0.08 }));
  return out;
}
// ---- prison deco (Evgeni 2026-12-14: "i want prison kinda of deco, nothing from the original deco. soft 3d somehow. full
// prison style. 3d deco on structures. nothing random or generated, all planned here"; "somewhat 2d realistic, with slight 3d
// deco"). Every structure is concrete: each block a stone face, a darker side pushed back up-right behind it (the soft 3D)
// and a lit top edge where nothing stands on it. Behind the play a brick wall with mortar, concrete pillars, barred windows
// high up with pale light coming in, and caged lamps on cords. All placed by rule from the level's own blocks, no rolls.
const DEPTH = 7;                         // units the extrusion shows up-right
function stoneDress(objs) {
  const cell = new Set(), key = (c, r) => c + ":" + r, out = [];
  const isStone = q => q.id === 1 && !q.props[57] && q.props[21] !== String(CH.bar) && q.y < 2000;
  for (const q of objs) if (isStone(q)) cell.add(key(Math.floor(q.x / 30), Math.floor(q.y / 30)));
  for (const q of objs) if (isStone(q)) {
    const c = Math.floor(q.x / 30), r = Math.floor(q.y / 30);
    q.props[21] = String(CH.stone); q.props[24] = "5"; q.props[25] = "0";
    const up = cell.has(key(c, r + 1)), right = cell.has(key(c + 1, r)), ur = cell.has(key(c + 1, r + 1));
    out.push(o(211, q.x, q.y, { 21: CH.stone, 24: 5, 25: 1, 128: 0.94, 129: 0.94 }));                       // the concrete face (GD's block keeps a dark joint round it)
    if (!cell.has(key(c, r - 1))) out.push(o(211, q.x, q.y - 13, { 21: CH.side, 24: 5, 25: 2, 128: 1, 129: 0.13 }));   // shade under it
    if (!up || !right || !ur) out.push(o(211, q.x + DEPTH, q.y + DEPTH, { 21: CH.side, 24: 3, 25: -2 }));   // the side, behind
    if (!up) out.push(o(211, q.x, q.y + 13, { 21: CH.top, 24: 5, 25: 3, 128: 1, 129: 0.13 }));            // the lit top edge
    if (!up && (c * 7 + r * 3) % 5 === 0) out.push(o(211, q.x - 6, q.y + 2, { 21: CH.mortar, 24: 5, 25: 3, 128: 0.35, 129: 0.06 }));   // a crack, by rule
  }
  return out;
}
// faceDetail(objs) -- big concrete structures get a face (Evgeni 2026-12-14: "more detailed . more 3d"): each connected block
// mass 3+ wide and 3+ tall gets panel seams every 2 rows, a recessed barred window every 4 columns / 3 rows inside it (inset dark
// glass, iron bars, a lit sill = 3D), and corner bolts. By rule from the blocks, no rolls; deco only.
function faceDetail(objs) {
  const isStone = q => q.id === 1 && !q.props[57] && q.props[21] !== String(CH.bar) && q.y < 2000;
  const cells = new Set(); for (const q of objs) if (isStone(q)) cells.add(Math.floor(q.x / 30) + ":" + Math.floor(q.y / 30));
  const seen = new Set(), out = [], has = (c, r) => cells.has(c + ":" + r);
  for (const k0 of cells) {
    if (seen.has(k0)) continue;
    const cs = [], st = [k0]; seen.add(k0);
    while (st.length) { const k = st.pop(), [c, r] = k.split(":").map(Number); cs.push([c, r]);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (c + dc) + ":" + (r + dr); if (cells.has(n) && !seen.has(n)) { seen.add(n); st.push(n); } } }
    let c0 = 1e9, c1 = -1e9, r0 = 1e9, r1 = -1e9;
    for (const [c, r] of cs) { c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
    if (c1 - c0 < 2 || r1 - r0 < 2) continue;
    for (let r = r0 + 2; r <= r1; r += 2) for (let c = c0; c <= c1; c++) if (has(c, r) && has(c, r - 1))
      out.push(o(211, c * 30 + 15, r * 30, { 21: CH.mortar, 24: 5, 25: 4, 128: 1, 129: 0.05 }));            // panel seam
    for (let c = c0 + 1; c < c1 - 1; c += 4) for (let r = r0 + 1; r < r1 - 1; r += 3) {
      if (![[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [2, 0], [0, -1], [0, 2], [2, 1], [-1, 1], [1, 2], [1, -1]].every(([a, b]) => has(c + a, r + b))) continue;
      const x = c * 30 + 30, y = r * 30 + 30;
      out.push(o(211, x + 3, y - 3, { 21: CH.side, 24: 5, 25: 5, 128: 1.5, 129: 1.5 }), o(211, x, y, { 21: CH.glass, 24: 5, 25: 6, 128: 1.3, 129: 1.3 }),
        o(211, x - 6, y + 6, { 21: CH.lamp, 24: 5, 25: 7, 128: 0.35, 129: 0.35 }));                     // inset window, a dim light inside
      for (const dx of [-10, 0, 10]) out.push(o(211, x + dx, y, { 21: CH.bar, 24: 5, 25: 8, 128: 0.1, 129: 1.3 }));
      out.push(o(211, x, y - 22, { 21: CH.top, 24: 5, 25: 8, 128: 1.6, 129: 0.12 }));                    // the lit sill
    }
    for (const [c, r] of [[c0, r0], [c1, r0], [c0, r1], [c1, r1]]) if (has(c, r))
      out.push(o(1764, c * 30 + 15 + (c === c0 ? -8 : 8), r * 30 + 15 + (r === r0 ? -8 : 8), { 21: CH.iron, 24: 5, 25: 9, 32: 0.12 }));   // bolts
  }
  return out;
}
function prisonWall(x0, x1, top) {       // the cell block's back wall, its pillars, windows and lamps
  const out = [], BH = 30, BW = 60;
  for (let x = x0; x < x1; x += 600) out.push(o(211, x + 300, top / 2, { 21: CH.brick, 24: -5, 25: -20, 128: 20, 129: top / 30 }));   // in pieces: one huge square is culled by its centre
  for (let y = BH; y < top; y += BH) for (let x = x0; x < x1; x += 600)
    out.push(o(211, x + 300, y, { 21: CH.mortar, 24: -5, 25: -19, 128: 20, 129: 0.1 }));
  for (let y = 0, row = 0; y < top; y += BH, row++) for (let x = x0 + (row % 2 ? BW / 2 : 0); x < x1; x += BW)
    out.push(o(211, x, y + BH / 2, { 21: CH.mortar, 24: -5, 25: -19, 128: 0.1, 129: 1 }));
  for (let x = x0 + 300; x < x1; x += 720) {          // concrete pillars, lit on the left, with their own soft depth
    out.push(o(211, x, top / 2, { 21: CH.mortar, 24: -3, 25: -12, 128: 1.6, 129: top / 30 }), o(211, x - 6, top / 2, { 21: CH.pil, 24: -3, 25: -11, 128: 1.4, 129: top / 30 }),
      o(211, x - 24, top / 2, { 21: CH.pilLit, 24: -3, 25: -10, 128: 0.12, 129: top / 30 }));
  }
  for (let x = x0 + 660; x < x1; x += 720) {          // a barred window high up, pale light falling in
    const y = top - 75;
    out.push(o(211, x + 4, y + 4, { 21: CH.side, 24: -3, 25: -12, 128: 2.4, 129: 1.8 }), o(211, x, y, { 21: CH.iron, 24: -3, 25: -11, 128: 2.4, 129: 1.8 }),
      o(211, x, y, { 21: CH.lamp, 24: -3, 25: -10, 128: 2, 129: 1.4 }));
    for (const dx of [-20, -7, 7, 20]) out.push(o(211, x + dx, y, { 21: CH.iron, 24: -3, 25: -9, 128: 0.12, 129: 1.4 }));
    out.push(o(211, x, y, { 21: CH.iron, 24: -3, 25: -9, 128: 2, 129: 0.1 }));
    out.push(o(1764, x + 30, y - 120, { 21: CH.glow, 24: -3, 25: -14, 32: 7 }));   // the light it lets in, soft
  }
  for (let x = x0 + 480; x < x1; x += 720) {          // a caged lamp on a cord, its glow
    const y = top - 120;
    out.push(o(211, x, y + 60, { 21: CH.iron, 24: -1, 25: 1, 128: 0.06, 129: 4 }), o(211, x, y, { 21: CH.iron, 24: -1, 25: 2, 128: 0.8, 129: 0.3 }),
      o(1764, x, y - 8, { 21: CH.lamp, 24: -1, 25: 3, 32: 0.7 }), o(1764, x, y - 30, { 21: CH.glow, 24: -1, 25: 0, 32: 5 }));
  }
  return out;
}

// dress(level) -- a whole sketch-built level in the prison look, gameplay untouched (the sketch board's theme hook, lib/sketchfit.js
// THEMES): palette, every plain block as concrete (stoneDress), every upright spike as a live fence (the same spike hitbox, drawn
// as bars), the brick wall behind the play. level = {objects, endX}; returns the new object list.
function dress(level) {
  const objs = level.objects.map(q => Object.assign({}, q, { props: Object.assign({}, q.props) })), out = [];
  let x0 = 1e9, x1 = -1e9, top = 0;
  for (const q of objs) {
    if (q.y > 2000 || q.id === 899) { out.push(q); continue; }
    x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); top = Math.max(top, q.y);
    if (q.id === 8 && !q.rot && !q.flipY && !q.props[57] && !+q.props[32]) out.push(...liveFence(q.x, q.y - 15, 0, 9));   // its own hidden spike keeps the hitbox
    else out.push(q);
  }
  if (x0 > x1) return objs;
  x1 = Math.max(x1, level.endX || 0);
  const extra = stoneDress(out);
  return palette(3).concat(out, extra, prisonWall(Math.floor((x0 - 300) / 60) * 60, x1 + 300, Math.ceil((top + 180) / 30) * 30));
}

// ---- v4 (Evgeni 2026-12-14: "i also want the prison/details to be more detailed . more 3d ( structures/hazards ) more details")
// Trigger helpers shared by every prison build (and any sketch build): T.trig / toggle / alpha / move / lockX / rotate / zoom /
// camOff / chan, all plain objects.
const r3 = v => String(Math.round(v * 1000) / 1000);
const T = {
  trig: (id, x, p, y) => o(id, x, y == null ? 900 : y, Object.assign({ 36: 1 }, p)),
  toggle: (x, g, on, extra) => T.trig(1049, x, Object.assign({ 51: g, 56: on ? 1 : 0 }, extra || {})),
  alpha: (x, g, to, s) => T.trig(1007, x, { 51: g, 35: r3(to), 10: r3(s) }),
  move: (x, g, dx, dy, s, ease = 0) => T.trig(901, x, { 51: g, 28: r3(dx), 29: r3(dy), 10: r3(s), 30: ease, 85: 2 }),
  lockX: (x, g, s) => T.trig(901, x, { 51: g, 28: 0, 29: 0, 10: r3(s), 58: 1, 143: 1, 85: 2 }),
  rotate: (x, g, deg, secs, centre) => T.trig(1346, x, { 51: g, 68: r3(deg), 71: centre, 10: r3(secs), 30: 0 }),
  zoom: (x, z, s = 0) => T.trig(1913, x, { 371: r3(z), 10: r3(s), 30: 0, 85: 2 }),
  camOff: (x, dy) => T.trig(1916, x, { 28: 0, 29: r3(dy), 10: 0, 30: 0 }),
  chan: (ob, ch) => { ob.props[21] = String(ch); return ob; }, inG, o, txt,
};
// a live barred floor (side +1: the bars' top is yEdge, the corridor above) or ceiling (side -1: their underside is yEdge):
// 3D iron rods (a shadow rod behind, the rod, a lit edge), a bevelled frame rail, the live red wire along the edge with a soft
// halo and sparks. The hitbox: a solid row of bar blocks (CH.bar, so stoneDress leaves it) + hidden small spikes on its edge.
function barsRow(x0, x1, yEdge, side, o2 = {}) {
  const L = o2.layer == null ? 5 : o2.layer, out = [], yc = yEdge - side * 15, g = o2.group;
  const P = (id, x, y, p, e) => { const q = o(id, x, y, Object.assign({ 24: L }, p), e); return g ? inG(q, g) : q; };
  for (let x = x0 + 15; x < x1; x += 30) {
    if (o2.solid !== false) out.push(P(1, x, yc, { 21: CH.iron, 25: 0 }));
    out.push(P(39, x, yEdge + side * 3, { 21: CH.hid }, side < 0 ? { flipY: true } : null));
  }
  out.push(P(211, (x0 + x1) / 2, yc, { 21: CH.glass, 25: 1, 128: (x1 - x0) / 30, 129: 0.9 }));       // the dark cell seen through
  for (let x = x0 + 5; x < x1; x += 10) {                                                            // the rods, 3D
    out.push(P(211, x + 2, yc - 2, { 21: CH.side, 25: 2, 128: 0.12, 129: 1 }), P(211, x, yc, { 21: CH.bar, 25: 3, 128: 0.12, 129: 1 }),
      P(211, x - 1.5, yc, { 21: CH.top, 25: 4, 128: 0.03, 129: 1 }));
  }
  for (const dy of [-12, 12]) out.push(P(211, (x0 + x1) / 2, yc + dy, { 21: CH.iron, 25: 5, 128: (x1 - x0) / 30, 129: 0.14 }),
    P(211, (x0 + x1) / 2, yc + dy + 2, { 21: CH.bar, 25: 6, 128: (x1 - x0) / 30, 129: 0.04 }));
  out.push(P(211, (x0 + x1) / 2, yEdge + side * 1, { 21: CH.live, 25: 8, 128: (x1 - x0) / 30, 129: 0.08 }));    // the live wire
  for (let x = x0 + 20, i = 0; x < x1; x += 40, i++)                                                  // its halo and sparks
    out.push(P(1764, x, yEdge + side * 3, { 21: CH.spark, 25: 7, 32: 1.3 }), P(1764, x + 9, yEdge + side * (5 + (i % 3) * 3), { 21: CH.live, 25: 9, 32: 0.12 }));
  return out;
}
// a cell's inside seen through its bars (the 3D room behind the play): back wall, side walls in perspective, the floor, a bunk
// with a mattress, a toilet, a bulb with its glow. o2.flip = the room opens downward (a cell above a ceiling).
function cellRoom(x0, x1, y0, y1, o2 = {}) {
  const L = o2.layer == null ? -3 : o2.layer, out = [], w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2;
  const P = (x, y, sx, sy, ch, z, id = 211, ex) => out.push(o(id, x, y, Object.assign({ 21: ch, 24: L, 25: z, 128: sx, 129: sy }, ex || {})));
  P(cx, (y0 + y1) / 2, w / 30, h / 30, CH.wall, -9);                                                   // the room
  P(cx, (y0 + y1) / 2, (w - 24) / 30, (h - 16) / 30, CH.glass, -8);                                    // the back wall, set back
  P(x0 + 6, (y0 + y1) / 2, 0.4, h / 30, CH.side, -7); P(x1 - 6, (y0 + y1) / 2, 0.4, h / 30, CH.door, -7);   // side walls: dark left, lit right
  P(cx, y0 + 4, w / 30, 0.27, CH.side, -7);                                                            // the floor's edge
  const fl = o2.flip ? y1 - 10 : y0 + 8;
  if (w > 80) {                                                                                         // a bunk: legs, frame, mattress, pillow
    const bx = x0 + 34, s = o2.flip ? -1 : 1;
    P(bx - 18, fl + s * 6, 0.1, 0.4, CH.iron, -6); P(bx + 18, fl + s * 6, 0.1, 0.4, CH.iron, -6);
    P(bx, fl + s * 13, 1.5, 0.16, CH.iron, -5); P(bx, fl + s * 17, 1.4, 0.18, CH.cloud, -4); P(bx - 15, fl + s * 21, 0.35, 0.16, CH.top, -3);
  }
  if (w > 140) { const tx = x1 - 26, s = o2.flip ? -1 : 1;                                             // a toilet
    P(tx, fl + s * 7, 0.42, 0.3, CH.top, -5); P(tx + 6, fl + s * 15, 0.18, 0.4, CH.top, -5); P(tx, fl + s * 11, 0.3, 0.06, CH.side, -4); }
  const by = o2.flip ? y0 + 22 : y1 - 22;                                                              // the bulb and its light
  P(cx, (by + (o2.flip ? y0 : y1)) / 2, 0.04, Math.abs(by - (o2.flip ? y0 : y1)) / 30, CH.iron, -5);
  out.push(o(1764, cx, by, { 21: CH.lamp, 24: L, 25: -4, 32: 0.35 }), o(1764, cx, by, { 21: CH.glow, 24: L, 25: -6, 32: Math.min(4, w / 50) }));
  return out;
}
// a locked steel cell door filling a doorway (x = its middle, y0..y1), drawn 3D: a dark frame, the slab with a lit left / top
// bevel and a shaded right / bottom, a barred window, a lock plate with a red light, hinges. In group g (it slides open).
function doorSlab(x, y0, y1, g, o2 = {}) {
  const L = o2.layer == null ? 5 : o2.layer, out = [], h = y1 - y0, cy = (y0 + y1) / 2, W = o2.w || 22;
  const P = (dx, y, sx, sy, ch, z, id = 211) => { const q = o(id, x + dx, y, { 21: ch, 24: L, 25: z, 128: sx, 129: sy }); if (g) inG(q, g); out.push(q); };
  P(4, cy - 4, (W + 6) / 30, h / 30, CH.side, 0);                                                    // its depth, behind
  P(0, cy, (W + 6) / 30, h / 30, CH.iron, 1);                                                        // the frame
  P(0, cy, W / 30, (h - 6) / 30, CH.door, 2);                                                        // the slab
  P(-W / 2 + 2, cy, 0.06, (h - 6) / 30, CH.top, 3); P(0, y1 - 5, W / 30, 0.06, CH.top, 3);              // lit bevel
  P(W / 2 - 2, cy, 0.06, (h - 6) / 30, CH.side, 3); P(0, y0 + 5, W / 30, 0.06, CH.side, 3);              // shaded bevel
  const wy = cy + h * 0.2;                                                                           // the barred window
  P(0, wy, (W - 8) / 30, Math.min(1.2, h / 90), CH.glass, 4);
  for (const dx of [-5, 0, 5]) P(dx, wy, 0.06, Math.min(1.2, h / 90), CH.bar, 5);
  P(0, cy - h * 0.12, 0.3, 0.3, CH.iron, 4); P(0, cy - h * 0.12, 0.2, 0.2, CH.badge, 5); P(0, cy - h * 0.12 + 1, 0.08, 0.08, CH.live, 6);   // lock + light
  for (const yy of [y0 + h * 0.2, y1 - h * 0.2]) P(-W / 2 - 1, yy, 0.12, 0.25, CH.iron, 5);         // hinges
  out.push(...(function () { const q = o(1764, x, cy - h * 0.12, { 21: CH.spark, 24: L, 25: 3, 32: 0.8 }); if (g) inG(q, g); return [q]; })());
  return out;
}
// wall details for the corridors: a pipe run with brackets (x0..x1 at y), a security camera (its red light), a warning stripe
function pipes(x0, x1, y, layer = -1) {
  const out = [], P = (x, yy, sx, sy, ch, z) => out.push(o(211, x, yy, { 21: ch, 24: layer, 25: z, 128: sx, 129: sy }));
  for (const [dy, t] of [[0, 0.3], [-14, 0.2]]) { P((x0 + x1) / 2, y + dy - 2, (x1 - x0) / 30, t, CH.side, -4); P((x0 + x1) / 2, y + dy, (x1 - x0) / 30, t, CH.bar, -3);
    P((x0 + x1) / 2, y + dy + t * 10, (x1 - x0) / 30, 0.04, CH.top, -2); }
  for (let x = x0 + 30; x < x1; x += 120) P(x, y - 7, 0.15, 0.85, CH.iron, -1);
  return out;
}
function camera(x, y, dir = -1, layer = -1) {
  const P = (dx, dy, sx, sy, ch, z, id = 211, rot) => o(id, x + dx, y + dy, { 21: ch, 24: layer, 25: z, 128: sx, 129: sy }, { rot: rot || 0 });
  return [P(0, 10, 0.1, 0.7, CH.iron, 1), P(dir * 8, 0, 1, 0.45, CH.bar, 2, 211, dir * 12), P(dir * 8, 4, 0.9, 0.06, CH.top, 3, 211, dir * 12),
    P(dir * 23, -3, 0.25, 0.3, CH.iron, 3), o(1764, x + dir * 27, y - 4, { 21: CH.live, 24: layer, 25: 4, 32: 0.12 })];
}
// a follower drawn as a real player (Evgeni 2026-12-13: "I want the other character to also be a cube or whatever mode, and
// feel as if its a real gamemode"): an orange jumpsuit cube, a UFO (dome + saucer), a ship (hull that tilts). GR = its groups
// {guide, cube, cubeC, ufo, ship, shipC}; returns {objs, hide} (hide = the UFO and ship hidden at the start).
function prisonerFig(x, y, GR) {
  const p = (gs, id, dx, dy, sc, ch, z, extra, rot) => { const q = o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: 9, 25: z || 20, 32: sc }, extra || {}), { rot: rot || 0 }); gs.forEach(g => inG(q, g)); return q; };
  const C = [GR.guide, GR.cube], cube = [
    p([...C, GR.cubeC], 211, 0, 0, 1, CH.guide, 20), p(C, 211, 0, 0, 1, CH.stripe, 19, { 128: 1.08, 129: 1.08 }),
    p(C, 211, 0, 7, 1, CH.stripe, 21, { 128: 1, 129: 0.1 }), p(C, 211, 0, -7, 1, CH.stripe, 21, { 128: 1, 129: 0.1 }),
    p(C, 211, -6, 3, 0.16, 1010, 22), p(C, 211, 6, 3, 0.16, 1010, 22), p(C, 211, 0, -2, 1, 1010, 22, { 128: 0.4, 129: 0.08 }) ];
  const mini = gs => [p(gs, 211, 0, 6, 0.5, CH.guide, 22), p(gs, 211, -3, 8, 0.08, 1010, 23), p(gs, 211, 3, 8, 0.08, 1010, 23), p(gs, 211, 0, 6, 0.5, CH.stripe, 23, { 128: 1, 129: 0.08 })];
  const U2 = [GR.guide, GR.ufo], ufo = [p(U2, 1764, 0, 6, 2.4, CH.glass, 18), ...mini(U2),
    p(U2, 211, 0, -5, 1, CH.bar, 21, { 128: 1.5, 129: 0.35 }), p(U2, 211, 0, -9, 1, CH.rim, 22, { 128: 1.2, 129: 0.08 })];
  const S2 = [GR.guide, GR.ship], ship = [...mini(S2), p([...S2, GR.shipC], 211, -2, -5, 1, CH.guide, 21, { 128: 1.3, 129: 0.35 }),
    p(S2, 693, 21, -5, 0.35, CH.guide, 21), p(S2, 211, -2, -9, 1, CH.stripe, 22, { 128: 1.3, 129: 0.08 }), p(S2, 211, -20, -4, 0.3, CH.rim, 20)];
  return { objs: cube.concat(ufo, ship), hide: [T.alpha(2, GR.ufo, 0, 0), T.alpha(2, GR.ship, 0, 0)] };
}
// his spins and tilts on a route (player time t0..t1, the figure LEAD s ahead): the cube spins through each air time (to the
// next quarter turn, ~420 deg/s as GD's), upside down too; the ship's hull tilts with the climb. rt = grounded.js route(path).
function poseMoves(rt, path, t0, t1, wrap, GR, LEAD, TPS = 240) {
  const out = [], i0 = Math.max(0, Math.round((t0 + LEAD) * TPS)), i1 = Math.min(path.length - 1, Math.round((t1 + LEAD) * TPS));
  for (let i = i0; i < i1; i++) {
    if (path[i].mode !== "cube" || path[i].grounded || (i > 0 && !path[i - 1].grounded && path[i - 1].mode === "cube")) continue;
    let e = i; while (e < i1 && !path[e].grounded && path[e].mode === "cube") e++;
    const air = (e - i) / TPS; if (air < 0.05) continue;
    const deg = 90 * Math.max(1, Math.round(air * 420 / 90)) * (path[i].grav < 0 ? -1 : 1);
    const q = wrap(T.rotate(rt.xAt(i / TPS - LEAD), GR.cube, deg, air, GR.cubeC)); if (q) out.push(q);
  }
  let ang = 0;
  for (let i = i0; i < i1; i += 12) {
    const a = path[i], b = path[Math.min(path.length - 1, i + 12)];
    let want = a.mode === "ship" ? -Math.max(-40, Math.min(40, Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI)) : 0;
    want = Math.round(want / 3) * 3;
    if (want !== ang) { const q = wrap(T.rotate(rt.xAt(i / TPS - LEAD), GR.ship, want - ang, 0.05, GR.shipC)); if (q) out.push(q); ang = want; }
  }
  if (ang) { const q = wrap(T.rotate(rt.xAt(i1 / TPS - LEAD), GR.ship, -ang, 0.05, GR.shipC)); if (q) out.push(q); }
  return out;
}
// ---- v4 ship corridor pieces (PRISON.md "v4"; his red line with circles on it, sketch x 2440-2747):
// liveWire(pts, o)   a barbed live wire along a polyline [[x, y]...]: its hitbox hidden small saws every 14 units (r ~9), drawn as
//                    a 3D cable (shadow, iron, lit edge), red barbs and soft sparks; o.layer, o.group
// shopSaw(x, y, r, g) a spinning workshop saw: a hidden saw hitbox of radius r, drawn as a steel disc with teeth, a ring and a hub,
//                    all in group g (spin it: T.rotate(x, g, 360 * n, secs, g))
function liveWire(pts, o2 = {}) {
  const out = [], L = o2.layer == null ? 3 : o2.layer, g = o2.group, add = q => { if (g) inG(q, g); out.push(q); return q; };
  let acc = 7;
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay); if (len < 1) continue;
    const deg = -Math.atan2(by - ay, bx - ax) * 180 / Math.PI, mx = (ax + bx) / 2, my = (ay + by) / 2;
    add(o(211, mx + 2, my - 3, { 21: CH.side, 24: L, 25: 1, 128: (len + 2) / 30, 129: 0.22 }, { rot: deg }));
    add(o(211, mx, my, { 21: CH.iron, 24: L, 25: 2, 128: (len + 2) / 30, 129: 0.18 }, { rot: deg }));
    add(o(211, mx - 1, my + 2, { 21: CH.top, 24: L, 25: 3, 128: (len + 2) / 30, 129: 0.04 }, { rot: deg }));
    for (let t = acc; t < len; t += 14) { const x = ax + (bx - ax) * t / len, y = ay + (by - ay) * t / len;
      add(o(1705, x, y, { 21: CH.hid, 24: L, 25: 0, 32: 0.28 }));
      add(o(211, x, y, { 21: CH.live, 24: L, 25: 4, 128: 0.32, 129: 0.08 }, { rot: deg + 60 }));
      add(o(211, x, y, { 21: CH.live, 24: L, 25: 4, 128: 0.32, 129: 0.08 }, { rot: deg - 60 })); }
    acc = (acc - len % 14 + 14) % 14 || 14;
    add(o(1764, mx, my, { 21: CH.spark, 24: L, 25: 0, 32: Math.min(2.4, len / 30) })); }
  return out;
}
// sawRail(pts, o)  his red line with saws on it read as a saw TRACK (the trail crosses it between the saws): a steel rail in a
//                  dark slot with bolts, no hitbox; o.layer, o.group
// railRide(g, pts, at, x0, x1, o) the saw group g (drawn at distance `at` along pts) runs back and forth on its rail, +-o.amp
//                  (75) units every o.secs/2 (1.4 s a round trip), eased, from player x x0 to x1 (x-triggered moves at o.U 311.58)
function sawRail(pts, o2 = {}) {
  const out = [], L = o2.layer == null ? 2 : o2.layer, g = o2.group, add = q => { if (g) inG(q, g); out.push(q); return q; };
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay); if (len < 1) continue;
    const deg = -Math.atan2(by - ay, bx - ax) * 180 / Math.PI, mx = (ax + bx) / 2, my = (ay + by) / 2;
    add(o(211, mx + 2, my - 3, { 21: CH.side, 24: L, 25: 1, 128: (len + 4) / 30, 129: 0.34 }, { rot: deg }));
    add(o(211, mx, my, { 21: CH.iron, 24: L, 25: 2, 128: (len + 2) / 30, 129: 0.22 }, { rot: deg }));
    add(o(211, mx, my, { 21: CH.side, 24: L, 25: 3, 128: (len + 2) / 30, 129: 0.06 }, { rot: deg }));
    add(o(211, mx - 1, my + 3, { 21: CH.top, 24: L, 25: 4, 128: (len + 2) / 30, 129: 0.03 }, { rot: deg }));
    for (let t = 10; t < len; t += 30) add(o(1764, ax + (bx - ax) * t / len, ay + (by - ay) * t / len, { 21: CH.top, 24: L, 25: 5, 32: 0.12 })); }
  return out;
}
function railRide(g, pts, at, x0, x1, o2 = {}) {
  const A = o2.amp || 75, secs = o2.secs || 1.4, U = o2.U || 311.58, out = [];
  const segs = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push([tot, l, pts[i - 1], pts[i]]); tot += l; }
  const P = s => { s = Math.max(0, Math.min(tot, s)); for (const [s0, l, a, b] of segs) if (s <= s0 + l || s0 + l >= tot) { const f = l ? (s - s0) / l : 0; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } return pts[pts.length - 1]; };
  let cur = at, x = x0, sgn = 1, first = true;
  while (x < x1) { const tgt = at + sgn * A, d = first ? secs / 4 : secs / 2, [ax, ay] = P(cur), [bx, by] = P(tgt);
    out.push(T.move(x, g, bx - ax, by - ay, d, 1)); cur = tgt; x += d * U; sgn = -sgn; first = false; }
  return out;
}
function shopSaw(x, y, r, g, o2 = {}) {
  const L = o2.layer == null ? 4 : o2.layer, out = [], add = (id, dx, dy, p, rot) => { const q = o(id, x + dx, y + dy, Object.assign({ 24: L }, p), { rot: rot || 0 }); if (g) inG(q, g); out.push(q); };
  add(1705, 0, 0, { 21: CH.hid, 25: 0, 32: +(r / 32.3).toFixed(3) });
  add(1764, 3, -3, { 21: CH.side, 25: 1, 32: +(r / 15.6).toFixed(3) });               // its shadow (1764 is ~31 units at scale 1)
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; add(211, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, { 21: CH.top, 25: 2, 128: 0.3, 129: 0.3 }, 45 + k * 30); }
  add(1764, 0, 0, { 21: CH.bar, 25: 3, 32: +(r / 16.5).toFixed(3) });
  add(1764, 0, 0, { 21: CH.iron, 25: 4, 32: +(r / 26).toFixed(3) });
  add(211, 0, 0, { 21: CH.top, 25: 5, 128: r / 18, 129: 0.08 }, 30);
  add(1764, 0, 0, { 21: CH.live, 25: 6, 32: 0.25 });
  add(1764, 0, 0, { 21: CH.spark, 25: 0, 32: +(r / 9).toFixed(2) });
  return out;
}
// chase(waves, o) -- guards chasing us, more of them each part (his 2026-12-14: "i want the guards chasing us, and growing in
// numbers as we go, but also not too akward through stuff. it should be somewhat 2d realistic"; first in prisonlab.js v3).
// Each wave: {n, P (the player x when they come in), gx(i) (guard i's start x), ground: [[x0, x1, y0, y1]...] (what they run on,
// a slope where y changes), bars: [[a, b]...] (hops), layer, delay (s between guards), xStop (x or i => x), stopSign, dropFrom,
// shout: false = no STOP! sign as the wave comes in (two waves close together)
// (y they drop in from)}. They run RUN (0.97) of our speed, so they fall behind slowly, and fade out where they leave the view.
// o: {groups: first group id (default 3260), signs: first sign group (default 3290), U (units a second), view (half view, units
// behind the player where a guard is out of sight)}. Returns objects + their triggers.
function chase(waves, o2 = {}) {
  const RUN = o2.run || 0.97, U = o2.U || 311.58, VIEW = o2.view || 310, out = [], trg = [];
  let g = o2.groups || 3260, gsN = o2.signs || 3290;
  waves.forEach((w, wi) => {
    for (let i = 0; i < w.n; i++) {
      const G0 = g++, GS = gsN + wi, lead = i === 0, sx = w.gx(i), ground = w.ground;
      const yAt = x => { for (const [a, b, ya, yb] of ground) if (x >= a && x <= b) return ya + (yb - ya) * (x - a) / Math.max(1, b - a); return ground[ground.length - 1][3]; };
      const y0 = (w.dropFrom != null ? w.dropFrom : yAt(sx)) + 15;
      out.push(...guardFig(sx, y0, G0, GS, w.layer, lead));
      trg.push(T.alpha(2, G0, 0, 0)); if (lead) trg.push(T.alpha(2, GS, 0, 0));
      const P0 = w.P + (w.delay || 0) * U * i;
      trg.push(T.alpha(P0, G0, 1, 0.25)); if (lead && w.shout !== false) trg.push(T.alpha(P0, GS, 1, 0.2), T.alpha(P0 + 2 * U, GS, 0, 0.5));
      if (w.dropFrom != null) for (const gg of lead ? [G0, GS] : [G0]) trg.push(T.move(P0, gg, 0, yAt(sx) - w.dropFrom, 0.35, 1));
      const xStop = typeof w.xStop === "function" ? w.xStop(i) : (w.xStop != null ? w.xStop : Infinity);
      const Pleave = (VIEW + sx - RUN * P0) / (1 - RUN);
      const xEnd = Math.min(xStop, sx + RUN * (Pleave - P0)), P1 = P0 + (xEnd - sx) / RUN;
      for (const [a, b, ya, yb] of ground) { const lo = Math.max(a, sx), hi = Math.min(b, xEnd); if (hi <= lo) continue;
        const Pa = P0 + (lo - sx) / RUN, dur = (hi - lo) / (RUN * U), dy = (yb - ya) * (hi - lo) / Math.max(1, b - a);
        trg.push(T.move(Pa, G0, hi - lo, dy, dur, 0)); if (lead) trg.push(T.move(Pa, GS, hi - lo, dy, dur, 0)); }
      for (const [a, b] of w.bars || []) if (a - 25 > sx && a < xEnd) { const Ph = P0 + (a - 25 - sx) / RUN, air = (b - a + 50) / (RUN * U) / 2;
        for (const gg of lead ? [G0, GS] : [G0]) trg.push(T.move(Ph, gg, 0, 45, air, 2), T.move(Ph + air * U, gg, 0, -45, air, 1)); }
      trg.push(T.alpha(w.stopSign ? P1 + 3 * U : P1, G0, 0, 0.5));
      if (w.stopSign && lead) trg.push(T.alpha(P1 - 0.3 * U, GS, 1, 0.2), T.alpha(P1 + 1.5 * U, GS, 0, 0.5));
    }
  });
  return out.concat(trg);
}
const KIT = { CH, palette, stoneDress, faceDetail, prisonWall, liveFence, hatch, inmate, guardFig, dress, T, barsRow, cellRoom, doorSlab, pipes, camera, prisonerFig, poseMoves, liveWire, shopSaw, sawRail, railRide, chase };
if (typeof module !== "undefined" && module.exports === OUT) module.exports = KIT; else OUT.PRISONKIT = KIT;
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  console.log("prison kit:", Object.keys(module.exports).join(", "));
  console.log("  liveFence", liveFence(0, 0, null, 3).length, "objects; hatch", hatch(0, 150).length, "; inmate", inmate(0, 15, 1, 0).length, "; guard", guardFig(0, 15, 1, 2).length,
    "; wall over 1440 units", prisonWall(0, 1440, 600).length);
}
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
