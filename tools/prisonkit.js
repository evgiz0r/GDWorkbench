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
//   round 4: follow (a figure riding the player's own route D s behind: guards, the roommate), prisonerFig {guard} (navy cube /
//   UFO / ship with sirens), gateSlab (blast / vault gates), codeSign, panCam, window, switchBox, smoke, graffiti, beacon + flash
//   (sirens), car (getaway / police), controlRoom, sectionColours, liveLining (killing walls in the flying parts)
// usage: node tools/prisonkit.js   (lists the pieces and their object counts)
// Runs in node and in the sketch board page (window.PRISONKIT; tools/sketchboard.js inlines it), so 🧩 can dress a prison sketch.
(function (OUT) {
"use strict";
const o = (id, x, y, p, e) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) }, e || {});
const inG = (ob, g) => { const k = ob.props[57]; ob.props[57] = k ? k + "." + g : String(g); return ob; };
const GL = typeof require !== "undefined" ? require("./glyphs.js") : window.GLYPHS;   // themed lettering (tools/glyphs.js)
const txt = t => (typeof Buffer !== "undefined" ? Buffer.from(t).toString("base64") : btoa(unescape(encodeURIComponent(t)))).replace(/\+/g, "-").replace(/\//g, "_");
const CH = { guide: 60, stripe: 61, bar: 62, wall: 63, skin: 64, rim: 65, plat: 66, cloud: 67, inmate: 68, glass: 69, guard: 70, badge: 71, live: 72, door: 73, stone: 74, side: 75, top: 76, brick: 77, mortar: 78, lamp: 79, glow: 80, iron: 81, hid: 82, spark: 83, pil: 84, pilLit: 85,
  paintR: 86, paintW: 87, paintY: 88, paintB: 89, sirR: 90, sirB: 91, car: 92, carDk: 93, screen: 94, hazY: 95, sky: 96, asph: 97, sirRs: 98, sirBs: 99, stone2: 120, stone3: 121, crack: 122, line: 123, shadeDk: 124, shadeLt: 125, corrA: 126, corrB: 127, corrLine: 128, trail: 129, pane: 130, tint0: 131, tint1: 132, tint2: 133, tint3: 134, tint4: 135, tint5: 136, markB: 137, markY: 138, trailDot: 139 };
const RGB = { guide: [255, 130, 30], stripe: [30, 20, 15], bar: [80, 85, 98], wall: [36, 38, 48], skin: [235, 185, 145], rim: [170, 255, 190], plat: [70, 74, 88], cloud: [205, 212, 230],
  glass: [20, 24, 34], inmate: [150, 120, 185], guard: [40, 70, 150], badge: [255, 210, 60], live: [255, 70, 60], door: [58, 66, 78], stone: [96, 98, 104], side: [44, 45, 52], top: [168, 170, 176],
  brick: [62, 44, 40], mortar: [30, 24, 24], lamp: [255, 214, 140], iron: [24, 26, 30],
  pil: [84, 62, 55], pilLit: [118, 90, 78],    // background pillars in the brick family, LIGHTER than the wall (a dark pillar read as a hole: his 12-14 shot)
  paintR: [205, 62, 52], paintW: [215, 210, 196], paintY: [236, 196, 70], paintB: [80, 150, 230], sirR: [255, 40, 40], sirB: [40, 100, 255], car: [214, 120, 40], carDk: [120, 60, 25],
  screen: [90, 220, 170], hazY: [240, 190, 30], sky: [16, 22, 44], asph: [42, 42, 48],
  stone2: [84, 86, 93], stone3: [110, 110, 114], crack: [36, 36, 42], line: [20, 21, 27] };
const ctrig = (x, ch, rgb, op, blend) => o(899, x, 900, Object.assign({ 36: 1, 23: ch, 7: rgb[0], 8: rgb[1], 9: rgb[2], 10: 0, 35: op }, blend ? { 17: 1 } : {}));
// round 6: brick shades as see-through black / white (they follow any section's brick colour), the cell corridor's own paint
// (his: "the corridor in the middle in the cells to have different colors"), the roommate's soft trail (blending)
const SHADE = { pane: [[150, 185, 230], 0.16], shadeDk: [[0, 0, 0], 0.28], shadeLt: [[255, 240, 225], 0.1], trail: [[255, 150, 60], 0.35, true],
  // round 12: each cell's own wall tint (see-through: GD ignores key 35 on a 211, the channel carries the opacity)
  tint0: [[80, 150, 230], 0.18], tint1: [[205, 62, 52], 0.16], tint2: [[236, 196, 70], 0.14], tint3: [[215, 210, 196], 0.1], tint4: [[90, 220, 170], 0.14], tint5: [[150, 110, 90], 0.2],
  // round 13: glows that mark the orbs / pads we must take (his: "those blue orbs are not that visible", "the pad ... not really
  // visible") and the roommate's drawn trail (his: "add a trail to the roommate ... we will see where it also goes")
  markB: [[70, 170, 255], 0.5, true], markY: [[255, 215, 60], 0.5, true], trailDot: [[255, 150, 40], 1] };
Object.assign(RGB, { corrA: [58, 92, 82], corrB: [34, 58, 52], corrLine: [214, 176, 64] });
function palette(x = 3) {
  return Object.entries(RGB).map(([k, c]) => ctrig(x, CH[k], c, 1)).concat(Object.entries(SHADE).map(([k, [c, op, bl]]) => ctrig(x, CH[k], c, op, bl)),ctrig(x, CH.hid, [0, 0, 0], 0), ctrig(x, CH.glow, [255, 210, 140], 0.16, true), ctrig(x, CH.spark, [255, 60, 40], 0.35, true), ctrig(x, CH.sirRs, [255, 40, 40], 0.3, true), ctrig(x, CH.sirBs, [40, 100, 255], 0.3, true),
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
const DEPTH = 10;                        // units the extrusion shows up-right
function stoneDress(objs) {
  // round 5 (Evgeni 2026-12-15: "a bit more veriaty in the blocks deco, some cracks, some different sizes, more outliens to some
  // structures like those grey walls"): panels of different sizes (1x1, 2x1, 1x2, 2x2 by a hash of the cell, kept inside the
  // mass), three concrete shades, zigzag cracks on ~1 in 6 panels, and a dark outline + an inner line round every mass's edge
  const cell = new Set(), key = (c, r) => c + ":" + r, out = [], done = new Set();
  const isStone = q => q.id === 1 && !q.props[57] && q.props[21] !== String(CH.bar) && q.y < 2000;
  const H = (c, r, k = 0) => { let h = (Math.imul(c, 73856093) ^ Math.imul(r, 19349663) ^ Math.imul(k + 7, 83492791)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return (h ^ (h >>> 15)) >>> 0; };
  for (const q of objs) if (isStone(q)) cell.add(key(Math.floor(q.x / 30), Math.floor(q.y / 30)));
  const has = (c, r) => cell.has(key(c, r));
  for (const q of objs) if (isStone(q)) {
    const c = Math.floor(q.x / 30), r = Math.floor(q.y / 30);
    q.props[21] = String(CH.stone); q.props[24] = "5"; q.props[25] = "0";
    const up = has(c, r + 1), right = has(c + 1, r), ur = has(c + 1, r + 1), dn = has(c, r - 1), left = has(c - 1, r);
    if (!done.has(key(c, r))) {                                                     // a panel starting here: its size by the hash
      const h = H(c, r), wantW = h % 3 === 0 ? 2 : 1, wantH = (h >>> 3) % 4 === 0 ? 2 : 1;
      let w = 1, hh = 1;
      if (wantW === 2 && has(c + 1, r) && !done.has(key(c + 1, r))) w = 2;
      if (wantH === 2 && [...Array(w).keys()].every(i => has(c + i, r + 1) && !done.has(key(c + i, r + 1)))) hh = 2;
      for (let i = 0; i < w; i++) for (let j = 0; j < hh; j++) done.add(key(c + i, r + j));
      const px = c * 30 + 15 * w, py = r * 30 + 15 * hh, shade = [CH.stone, CH.stone, CH.stone2, CH.stone3][(h >>> 6) % 4];
      out.push(o(211, px, py, { 21: shade, 24: 5, 25: 1, 128: w - 0.06, 129: hh - 0.06 }));                  // the concrete panel
      if ((h >>> 9) % 6 === 0) {                                                    // a zigzag crack across it
        const n = 3, sx = px - 12 * w, sy = py + 9 * hh, ex = px + 10 * w, ey = py - 10 * hh;
        let ax = sx, ay = sy;
        for (let k = 1; k <= n; k++) { const bx = sx + (ex - sx) * k / n, by = sy + (ey - sy) * k / n + (k % 2 ? 5 : -5) * (k < n ? 1 : 0);
          const L = Math.hypot(bx - ax, by - ay); out.push(o(211, (ax + bx) / 2, (ay + by) / 2, { 21: CH.crack, 24: 5, 25: 3, 128: L / 30, 129: 0.05 }, { rot: -Math.atan2(by - ay, bx - ax) * 180 / Math.PI })); ax = bx; ay = by; }
      }
    }
    if (!dn) out.push(o(211, q.x, q.y - 13, { 21: CH.side, 24: 5, 25: 2, 128: 1, 129: 0.13 }));   // shade under it
    if (!up || !right || !ur) out.push(o(211, q.x + DEPTH, q.y + DEPTH, { 21: CH.side, 24: 3, 25: -2 }));   // the side, behind
    if (!up) out.push(o(211, q.x, q.y + 13, { 21: CH.top, 24: 5, 25: 3, 128: 1, 129: 0.13 }));            // the lit top edge
    // the mass's dark outline on its edge
    const E = (dx, dy, sw, sh) => out.push(o(211, q.x + dx, q.y + dy, { 21: CH.line, 24: 5, 25: 4, 128: sw, 129: sh }));
    if (!left) E(-14, 0, 0.07, 1);
    if (!right) E(14, 0, 0.07, 1);
    if (!dn) E(0, -14, 1, 0.07);
    if (!up) E(0, 15, 1, 0.05);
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
  // round 6 (Evgeni 2026-12-15: "some more veriaty in the bricks, they are way too many and too simple"): bigger bricks (90 x 40,
  // half the objects), each one's shade by a hash (darker / lighter / plain), now and then a brick missing (a dark hole with a lit
  // lower lip and a shadow) or a crack across it
  const out = [], BH = 40, BW = 90, hh = (i, j) => (((i * 73856093) ^ (j * 19349663) ^ 0x5bd1e995) >>> 0) % 1000;
  for (let x = x0; x < x1; x += 600) out.push(o(211, x + 300, top / 2, { 21: CH.brick, 24: -5, 25: -20, 128: 20, 129: top / 30 }));   // in pieces: one huge square is culled by its centre
  for (let y = BH; y < top; y += BH) for (let x = x0; x < x1; x += 600)
    out.push(o(211, x + 300, y, { 21: CH.mortar, 24: -5, 25: -18, 128: 20, 129: 0.12 }));
  for (let y = 0, row = 0; y < top; y += BH, row++) for (let x = x0 + (row % 2 ? BW / 2 : 0), i = 0; x < x1; x += BW, i++) {
    out.push(o(211, x, y + BH / 2, { 21: CH.mortar, 24: -5, 25: -18, 128: 0.12, 129: BH / 30 }));
    const h = hh(Math.round(x / BW), row), cx = x + BW / 2, cy = y + BH / 2;
    if (cx > x1 || y + BH > top) continue;
    if (h < 18) {             // a brick missing: dark hole, lit lower lip, shadow from the brick above
      out.push(o(211, cx, cy, { 21: CH.line, 24: -5, 25: -17, 128: (BW - 6) / 30, 129: (BH - 6) / 30 }),
        o(211, cx, y + 5, { 21: CH.top, 24: -5, 25: -16, 128: (BW - 8) / 30, 129: 0.1 }), o(211, cx, cy + 8, { 21: CH.shadeDk, 24: -5, 25: -16, 128: (BW - 8) / 30, 129: 0.4 }));
    } else if (h < 300) out.push(o(211, cx, cy, { 21: CH.shadeDk, 24: -5, 25: -19, 128: (BW - 4) / 30, 129: (BH - 4) / 30 }));
    else if (h < 430) out.push(o(211, cx, cy, { 21: CH.shadeLt, 24: -5, 25: -19, 128: (BW - 4) / 30, 129: (BH - 4) / 30 }));
    if (h >= 18 && h < 40) { const r = (h % 2 ? 1 : -1) * (25 + h % 20);     // a crack running across it
      out.push(o(211, cx - 10, cy + 2, { 21: CH.line, 24: -5, 25: -15, 128: 1.3, 129: 0.06 }, { rot: r }), o(211, cx + 14, cy - 6, { 21: CH.line, 24: -5, 25: -15, 128: 0.7, 129: 0.06 }, { rot: -r / 2 })); }
  }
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
  scale: (x, g, sx, sy, secs, centre, ease = 2) => T.trig(2067, x, Object.assign({ 51: g, 150: r3(sx), 151: r3(sy), 10: r3(secs), 30: ease }, centre ? { 71: centre } : {})),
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
    const bx = o2.v != null && o2.v % 3 === 1 ? x1 - 34 : x0 + 34, s = o2.flip ? -1 : 1;
    P(bx - 18, fl + s * 6, 0.1, 0.4, CH.iron, -6); P(bx + 18, fl + s * 6, 0.1, 0.4, CH.iron, -6);
    P(bx, fl + s * 13, 1.5, 0.16, CH.iron, -5); P(bx, fl + s * 17, 1.4, 0.18, CH.cloud, -4); P(bx - 15, fl + s * 21, 0.35, 0.16, CH.top, -3);
  }
  if (w > 140) { const tx = o2.v != null && o2.v % 3 === 1 ? x0 + 26 : x1 - 26, s = o2.flip ? -1 : 1;                                             // a toilet
    P(tx, fl + s * 7, 0.42, 0.3, CH.top, -5); P(tx + 6, fl + s * 15, 0.18, 0.4, CH.top, -5); P(tx, fl + s * 11, 0.3, 0.06, CH.side, -4); }
  // round 12 (Evgeni 2026-12-18 in GD: "the prison rooms are a bit too much alike. I want some kind of changes between the
  // prison rooms"): o.v = the room's own look -- a wall tint, its own items (poster, tally marks, a shelf of books, a sink, a
  // drawn window, a rug, a chair), the bunk on the other side, the bulb dark or flickering; v cycles 0..5
  const v = o2.v == null ? null : ((o2.v % 6) + 6) % 6, s2 = o2.flip ? -1 : 1;
  if (v != null) {
    P(cx, (y0 + y1) / 2, (w - 30) / 30, (h - 24) / 30, CH["tint" + v], -8);                               // the wall's own tint (see-through channel)
    const ix = v % 2 ? x0 + w * 0.62 : x0 + w * 0.42, iy = fl + s2 * h * 0.45;
    if (v === 0) { P(ix, iy, 0.9, 1.1, CH.paintW, -6); P(ix, iy, 0.75, 0.95, CH.paintB, -5); P(ix, iy + 4, 0.3, 0.3, CH.paintY, -4); }   // a poster
    if (v === 1) for (let k = 0; k < 6; k++) P(ix - 15 + 6 * k, iy, 0.05, 0.6, CH.paintW, -6, 211, { 6: k === 5 ? 60 : 0 });       // tally marks
    if (v === 2) { P(ix, iy - 8, 1.3, 0.08, CH.iron, -6); for (let k = 0; k < 5; k++) P(ix - 15 + 7 * k, iy, 0.16, 0.45, [CH.paintR, CH.paintB, CH.paintY, CH.paintW, CH.car][k], -5); }   // a shelf of books
    if (v === 3) { P(ix, iy, 1.0, 0.9, CH.iron, -6); P(ix, iy, 0.85, 0.75, CH.sky, -5); P(ix, iy, 0.05, 0.75, CH.bar, -4); P(ix, iy, 0.85, 0.05, CH.bar, -4); }   // a small high window
    if (v === 4) { P(ix, fl + s2 * 3, 1.6, 0.08, CH.paintR, -4); P(ix + 22, fl + s2 * 12, 0.08, 0.5, CH.iron, -5); P(ix + 22, fl + s2 * 20, 0.4, 0.08, CH.iron, -5); }   // a rug and a chair
    if (v === 5) { P(ix, fl + s2 * 26, 0.5, 0.08, CH.top, -5); P(ix, fl + s2 * 14, 0.12, 0.7, CH.top, -5); P(ix - 2, fl + s2 * 30, 0.06, 0.15, CH.iron, -4); }   // a sink
  }
  const by = o2.flip ? y0 + 22 : y1 - 22;                                                              // the bulb and its light
  P(cx, (by + (o2.flip ? y0 : y1)) / 2, 0.04, Math.abs(by - (o2.flip ? y0 : y1)) / 30, CH.iron, -5);
  out.push(o(1764, cx, by, { 21: CH.lamp, 24: L, 25: -4, 32: 0.35 }));
  if (o2.v == null || o2.v % 6 !== 4) out.push(o(1764, cx, by, { 21: CH.glow, 24: L, 25: -6, 32: Math.min(4, w / 50) * (o2.v != null && o2.v % 6 === 2 ? 0.6 : 1) }));   // one room's bulb is out, one dim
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
  pivot(out, x, y0, y1, g, o2);
  return out;
}
// o.pivot = {g, end: "top" | "bottom"}: a hidden centre object at that end of the door, so T.scale squeezes the door into that end
// (round 7, Evgeni 2026-12-15: "some of the closing gates not to vanish, but maybe just scale into something smaller")
function pivot(out, x, y0, y1, g, o2) { if (!o2.pivot) return; out.push(inG(o(1764, x, o2.pivot.end === "bottom" ? y0 : y1, { 21: CH.hid, 24: -5, 25: -20, 32: 0.05 }), o2.pivot.g)); }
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
function prisonerFig(x, y, GR, o2 = {}) {
  const guard = !!o2.guard, body = o2.body || (guard ? CH.guard : CH.guide), L = o2.layer == null ? 9 : o2.layer;
  const p = (gs, id, dx, dy, sc, ch, z, extra, rot) => { const q = o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: L, 25: z || 20, 32: sc }, extra || {}), { rot: rot || 0 }); gs.forEach(g => inG(q, g)); return q; };
  const C = [GR.guide, GR.cube], cube = guard ? [                         // a guard: navy uniform, cap with its peak, badge
    p([...C, GR.cubeC], 211, 0, 0, 1, body, 20), p(C, 211, 0, 0, 1, CH.stripe, 19, { 128: 1.08, 129: 1.08 }), p(C, 211, 6, 6, 1, CH.side, 17, { 128: 1.05, 129: 1.05 }),
    p(C, 211, 0, 17, 1, CH.stripe, 21, { 128: 1.15, 129: 0.25 }), p(C, 211, -4, 13, 1, CH.stripe, 21, { 128: 1.4, 129: 0.1 }),
    p(C, 211, -6, 4, 0.16, 1010, 22), p(C, 211, 4, 4, 0.16, 1010, 22), p(C, 211, -1, -3, 1, 1010, 22, { 128: 0.35, 129: 0.06 }), p(C, 211, 7, -6, 0.16, CH.badge, 22) ] : [
    p([...C, GR.cubeC], 211, 0, 0, 1, body, 20), p(C, 211, 0, 0, 1, CH.stripe, 19, { 128: 1.08, 129: 1.08 }), p(C, 211, 6, 6, 1, CH.side, 17, { 128: 1.05, 129: 1.05 }),
    p(C, 211, 0, 7, 1, CH.stripe, 21, { 128: 1, 129: 0.1 }), p(C, 211, 0, -7, 1, CH.stripe, 21, { 128: 1, 129: 0.1 }),
    p(C, 211, -6, 3, 0.16, 1010, 22), p(C, 211, 6, 3, 0.16, 1010, 22), p(C, 211, 0, -2, 1, 1010, 22, { 128: 0.4, 129: 0.08 }) ];
  const mini = gs => guard ? [p(gs, 211, 0, 6, 0.5, body, 22), p(gs, 211, -3, 8, 0.08, 1010, 23), p(gs, 211, 3, 8, 0.08, 1010, 23), p(gs, 211, 0, 11, 0.5, CH.stripe, 23, { 128: 1.1, 129: 0.2 })]
    : [p(gs, 211, 0, 6, 0.5, body, 22), p(gs, 211, -3, 8, 0.08, 1010, 23), p(gs, 211, 3, 8, 0.08, 1010, 23), p(gs, 211, 0, 6, 0.5, CH.stripe, 23, { 128: 1, 129: 0.08 })];
  const beacon = (gs, dx, dy) => guard ? [p(gs, 211, dx - 3, dy, 1, CH.sirR, 24, { 128: 0.2, 129: 0.14 }), p(gs, 211, dx + 3, dy, 1, CH.sirB, 24, { 128: 0.2, 129: 0.14 }),
    p(gs, 1764, dx - 3, dy, 1.2, CH.sirRs, 17), p(gs, 1764, dx + 3, dy, 1.2, CH.sirBs, 17)] : [];
  const U2 = [GR.guide, GR.ufo], ufo = [p(U2, 1764, 0, 6, 2.4, CH.glass, 18), p(U2, 211, 5, -1, 1, CH.side, 17, { 128: 1.5, 129: 0.4 }), ...mini(U2),
    p(U2, 211, 0, -5, 1, guard ? body : CH.bar, 21, { 128: 1.5, 129: 0.35 }), p(U2, 211, 0, -9, 1, guard ? CH.badge : CH.rim, 22, { 128: 1.2, 129: 0.08 }), ...beacon(U2, 0, 20)];
  const S2 = [GR.guide, GR.ship], ship = [p(S2, 211, 3, -1, 1, CH.side, 17, { 128: 1.3, 129: 0.4 }), ...mini(S2), p([...S2, GR.shipC], 211, -2, -5, 1, body, 21, { 128: 1.3, 129: 0.35 }),
    p(S2, 693, 21, -5, 0.35, body, 21), p(S2, 211, -2, -9, 1, CH.stripe, 22, { 128: 1.3, 129: 0.08 }), p(S2, 211, -20, -4, 0.3, guard ? CH.sirB : CH.rim, 20), ...beacon(S2, -6, 2)];
  const all = cube.concat(ufo, ship), hide = [T.alpha(2, GR.ufo, 0, 0), T.alpha(2, GR.ship, 0, 0)];
  // round 7 (Evgeni 2026-12-15: "I want a roommate to become also reverse when he enters the reverse mode"): with GR.up / GR.down
  // every part is in GR.up and a mirror copy (about the figure's centre line) in GR.down, hidden; flipMoves / follow swap them where
  // the route's gravity flips. The copies share the look groups (cube spins, ship tilts) but not the rotation centres.
  if (GR.up && GR.down) {
    const cen = new Set([GR.cubeC, GR.shipC].map(String)), mirror = [];
    for (const q of all) {
      const m = JSON.parse(JSON.stringify(q)); m.y = +(2 * y - q.y).toFixed(2); m.rot = -(q.rot || 0); if (q.id === 693) m.flipY = !q.flipY;
      m.props[57] = q.props[57].split(".").filter(g => !cen.has(g)).concat([String(GR.down)]).join(".");
      inG(q, GR.up); mirror.push(m);
    }
    all.push(...mirror); hide.push(T.alpha(2, GR.down, 0, 0));
  }
  return { objs: all, hide };
}
// flipMoves(path, i0, i1, xOf, wrap, GR) -- where path's gravity flips between ticks i0..i1, the figure's up look swaps for its
//   mirrored down look (prisonerFig with GR.up / GR.down) at trigger x xOf(i); a flip back swaps back. Instant, like GD's own icon.
function flipMoves(path, i0, i1, xOf, wrap, GR, g0) {
  const out = []; if (!GR.up || !GR.down) return out;
  let g = g0 != null ? g0 : (path[Math.max(0, i0)] || {}).grav > 0 ? 1 : -1;
  const sw = (i, ud) => { for (const q of [T.alpha(xOf(i), GR.up, ud ? 0 : 1, 0), T.alpha(xOf(i), GR.down, ud ? 1 : 0, 0)]) { const w = wrap(q); if (w) out.push(w); } };
  sw(Math.max(0, i0), g < 0);       // its state at the window's start (windows of rolled parts start in their own state)
  for (let i = i0 + 1; i < i1; i++) { const g2 = path[i].grav > 0 ? 1 : -1; if (g2 !== g) { sw(i, g2 < 0); g = g2; } }
  return out;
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
  out.push(...flipMoves(path, i0, i1, i => rt.xAt(i / TPS - LEAD), wrap, GR));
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
// ---- round 4 (Evgeni 2026-12-14 on v4: "guards chasing us slowly, and not that they just pop in the screen. that they actually
// follow us, more and more each time. and they also follow according to our path and gameplay"; "the other prisoner to start
// chasing after us, after he falls and recovers"; the car ending, sirens, cameras / windows / switches / smoke, graffiti)
// follow(GG, D, t0, t1, o) -- a figure (prisonerFig groups GG) riding the player's OWN route D(t) s behind (D a number or
//   t => s, D' < 1), from player time t0 to t1: locked to the player's x (lockX) with x moves where D changes, y moves along
//   the route's height, the cube's spins and the ship's tilt, its cube / ufo / ship look switched where the route changes mode.
//   Hidden (toggled off) until t0, when it is D(t0) s behind: start it 1.0 s+ behind and it comes in from off the screen.
//   o.segs = [{a, b, path, wrap}] the route by route time a..b s (a rolled part: one per variant, each trigger wrapped into its
//   roll's group; parts must join in the same state), or o.path for one; o.xAt (player time -> trigger x), o.G (grounded.js),
//   o.tol (y tolerance, 2), o.y(t) / o.x(t) (own height / x at player time instead of the route's; return null for the route's),
//   o.show (false: no toggle), o.noPose. Returns {objs, pos (where to draw the figure), mode0}.
function follow(GG, D, t0, t1, o2 = {}) {
  const TPS = 240, Dt = typeof D === "function" ? D : () => D, tau = t => t - Dt(t), xAt = o2.xAt, G = o2.G;
  const segs = o2.segs || [{ a: -1e9, b: 1e9, path: o2.path, wrap: q => q }];
  const segAt = tt => segs.find(s => tt >= s.a && tt < s.b) || segs[segs.length - 1];
  const stOf = (sg, tt) => sg.path[Math.min(sg.path.length - 1, Math.max(0, Math.round(tt * TPS)))];
  const inv = tt => { let a = t0 - 5, b = t1 + 5; for (let k = 0; k < 50; k++) { const c = (a + b) / 2; if (tau(c) < tt) a = c; else b = c; } return (a + b) / 2; };
  const out = [], W = w => ({ move: (x, g, dx, dy, secs, e) => w(T.move(x, g, dx, dy, secs, e)) }), push = q => { if (q) out.push(q); };
  if (o2.rise) {      // o.rise = {x, y, secs}: it starts exactly at (x, y) (a sleeper getting up) and eases onto the route in secs
    const R = o2.rise, rs = R.secs || 0.35, oy = o2.y, ox = o2.x, k = t => { const u = Math.min(1, Math.max(0, (t - t0) / rs)); return u * u * (3 - 2 * u); };
    const rt = t => stOf(segAt(tau(t)), tau(t));
    o2 = Object.assign({}, o2, { y: t => { const own = oy && oy(t); if (own != null) return own; return t <= t0 + rs ? R.y + (rt(t).y - R.y) * k(t) : null; },
      x: t => { const own = ox && ox(t); if (own != null) return own; return t <= t0 + rs ? R.x + (rt(t).x - R.x) * k(t) : null; } });
  }
  let Y0f = null;
  const s0 = stOf(segAt(tau(t0)), tau(t0)), Y0 = o2.y && o2.y(t0) != null ? o2.y(t0) : s0.y, X0 = o2.x && o2.x(t0) != null ? o2.x(t0) : s0.x;
  // the windows: each segment's share of t0..t1 (player time)
  const wins = [];
  for (const sg of segs) { const a = Math.max(t0, sg.a < -1e8 ? t0 : inv(sg.a)), b = Math.min(t1, sg.b > 1e8 ? t1 : inv(sg.b)); if (b > a + 1e-4) wins.push({ sg, a, b }); }
  wins.sort((p, q) => p.a - q.a);
  // round 12: the figure is built where its first move starts, the spread (o.dy) included: it was built on the route and then
  // moved by the spread's deltas only, so every member that joined mid-flight ended o.dy under (over) the street ("flying cops")
  for (const w of wins) {
    // o.dy = units over (under) the route while it flies (a pack spread up and down, round 11): faded in and out over 0.3 s
    // round mode changes, so a runner on the ground is never lifted off it; o.dyEnd = route time after which it is 0 (a hidden
    // ride at the end, e.g. the prison car, flies)
    // round 12 (Evgeni 2026-12-18: "Some of the policemen in the end are flying on air"): the moves are relative, so whatever
    // offset a window ends with stays for the rest of the level; the spread now eases to 0 at every inner window edge and at
    // dyEnd, so each window starts and ends on the route (it had left the guards 35-65 units over / under the street)
    const ea = w.sg.a > -1e8 ? w.sg.a : -1e9, eb = Math.min(w.sg.b < 1e8 ? w.sg.b : 1e9, o2.dyEnd != null ? o2.dyEnd : 1e9);
    const edge = tt => Math.max(0, Math.min(1, (tt - ea) / 0.3, (eb - tt) / 0.3));
    const fly = t => { let n = 0; for (let k = -4; k <= 4; k++) { const tt = tau(t) + k * 0.075; if (o2.dyEnd != null && tt > o2.dyEnd) continue; const s = stOf(w.sg, tt); if (s && s.mode && s.mode !== "cube" && s.mode !== "robot" && s.mode !== "ball") n++; } return n / 9 * edge(tau(t)); };
    const yv = t => { const own = o2.y && o2.y(t); return own != null ? own : stOf(w.sg, tau(t)).y + (o2.dy ? o2.dy * fly(t) : 0); };
    if (w === wins[0] && !(o2.y && o2.y(t0) != null)) Y0f = yv(w.a);
    // a figure that comes in inside a rolled part is built on the first variant's height: every other variant first jumps (in
    // its own roll's group, while it is still hidden) to its own route's height there
    else if (Y0f != null && Math.abs(w.a - wins[0].a) < 1e-3) { const c = yv(w.a) - Y0f; if (Math.abs(c) >= 0.5) push(w.sg.wrap(T.move(xAt(w.a), GG.guide, 0, c, 0, 0))); }
    out.push(...G.moves(W(w.sg.wrap), xAt, GG.guide, w.a, w.b, yv, { tol: o2.tol == null ? 2 : o2.tol, dt: 1 / 60 }));
    // round 12 (followdrift on the random copy): rolled parts need not end where the next part's route starts (a maze path still
    // falling at the join), and every offset a window ends with stays to the level's end (cops 124 units under the street in 6
    // of 10 maze rolls); so each window ends with a short move, in its own roll's group, onto the next window's route
    // (the rolled variants share one time span: the next parts are those starting where this one ends; into several variants
    // the snap is kept only when they all agree, as it cannot be wrapped in one roll)
    const nx = wins.filter(n => n !== w && Math.abs(n.a - w.b) < 1e-3);
    if (nx.length && !(o2.y && o2.y(w.b) != null)) { const cs = nx.map(n => stOf(n.sg, tau(n.a)).y - stOf(w.sg, tau(w.b)).y), corr = cs[0];
      if (Math.abs(corr) >= 0.5 && cs.every(c => Math.abs(c - corr) < 0.5)) push(w.sg.wrap(T.move(xAt(w.b), GG.guide, 0, corr, 0.1, 0))); }
  }
  // x: locked to the player, plus the gap's changes (and an own x line)
  push(T.lockX(xAt(t0), GG.guide, t1 - t0));
  const xv = t => { const own = o2.x && o2.x(t); return (own != null ? own : stOf(segAt(tau(t)), tau(t)).x) - xAt(t); };
  out.push(...G.moves(W(q => q), xAt, GG.guide, t0, t1, xv, { tol: 1.5, dt: 1 / 30, axis: "x" }));
  // the look by mode (the same at one x in every roll), spins and tilts
  const look = { cube: GG.cube, ufo: GG.ufo, ship: GG.ship }, mode0 = o2.y && o2.y(t0) != null ? "cube" : s0.mode;
  if (o2.fade) push(T.alpha(2, GG.guide, 0, 0)), push(T.alpha(xAt(t0), GG.guide, 1, o2.fade));      // o.fade s: fades in where it stands (a doorway)
  else if (o2.show !== false) push(T.toggle(2, GG.guide, false)), push(T.toggle(xAt(t0), GG.guide, true));
  // round 15 (Evgeni 2026-12-19: "every time we teleport to the next tower, the guards run after us in the same way, they don't
  // just teleport ... they also in a way go through the door. And go up"): a teleport on the route (a jump of 60+ units in one
  // tick) is a door. When the player goes through it the view cuts up to the next floor, and the follower, still on the floor
  // below, is hidden there (out of the new view); it comes out of the arrival door on our floor when it reaches that door
  // itself (its own time behind us), fading in over 0.15 s as it steps out; the big jump between happens while hidden
  const doors = [];
  for (const w of wins) { const pa = w.sg.path, i0 = Math.max(1, Math.round(tau(w.a) * TPS)), i1 = Math.min(pa.length - 1, Math.round(tau(w.b) * TPS));
    for (let i = i0; i <= i1; i++) if (Math.abs(pa[i].x - pa[i - 1].x) > 60 || Math.abs(pa[i].y - pa[i - 1].y) > 60) doors.push(i / TPS); }
  for (const td of [...new Set(doors.map(d => Math.round(d * 240)))].map(d => d / 240)) {
    const tOut = inv(td); if (tOut <= t0 + 0.05 || tOut >= t1) continue;
    const tIn = Math.max(t0, td - 2 / 240);                 // the player's own pass through the door (the view's cut)
    push(T.alpha(xAt(tIn), GG.guide, 0, 0)); push(T.alpha(xAt(tOut + 1 / 120), GG.guide, 1, 0.15));
  }
  if (mode0 !== "cube") push(T.alpha(3, GG.cube, 0, 0)), push(T.alpha(3, look[mode0], 1, 0));
  let m = mode0;
  for (let t = t0; t <= t1; t += 1 / 120) { if (o2.y && o2.y(t) != null) continue; const m2 = stOf(segAt(tau(t)), tau(t)).mode;
    if (m2 !== m && look[m2]) { push(T.alpha(xAt(t), look[m], 0, 0)); push(T.alpha(xAt(t), look[m2], 1, 0)); m = m2; } }
  if (!o2.noPose) for (const w of wins) {
    const path = w.sg.path, i0 = Math.max(0, Math.round(tau(w.a) * TPS)), i1 = Math.min(path.length - 1, Math.round(tau(w.b) * TPS)), wrap = w.sg.wrap;
    const own = i => o2.y && o2.y(inv(i / TPS)) != null;
    for (let i = i0; i < i1; i++) {
      if (path[i].mode !== "cube" || path[i].grounded || (i > i0 && !path[i - 1].grounded && path[i - 1].mode === "cube") || own(i)) continue;
      let e = i; while (e < i1 && !path[e].grounded && path[e].mode === "cube") e++;
      const air = (e - i) / TPS; if (air < 0.05) continue;
      const deg = 90 * Math.max(1, Math.round(air * 420 / 90)) * (path[i].grav < 0 ? -1 : 1), ta = inv(i / TPS);
      push(wrap(T.rotate(xAt(ta), GG.cube, deg, inv(e / TPS) - ta, GG.cubeC)));
    }
    let ang = 0;
    for (let i = i0; i < i1; i += 12) {
      const a = path[i], b = path[Math.min(path.length - 1, i + 12)];
      let want = a.mode === "ship" ? -Math.max(-40, Math.min(40, Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI)) : 0;
      want = Math.round(want / 3) * 3;
      if (want !== ang) { push(wrap(T.rotate(xAt(inv(i / TPS)), GG.ship, want - ang, 0.05, GG.shipC))); ang = want; }
    }
    if (ang) push(wrap(T.rotate(xAt(inv(i1 / TPS)), GG.ship, -ang, 0.05, GG.shipC)));
    out.push(...flipMoves(path, i0, i1, i => xAt(inv(i / TPS)), wrap, GG));
  }
  return { objs: out, pos: { x: X0, y: Y0f != null ? Y0f : Y0 }, mode0 };
}
// doorSlab styles (his: "some different looking gates across the level"): style "cell" (the barred cell door above), "blast"
// (a heavy steel blast door: yellow-black hazard bands, rivets, a red lamp), "vault" (a code vault door: thick bevelled frame,
// a round handwheel, a keypad with green keys). Same hitbox rules: deco only, group g slides it.
function gateSlab(x, y0, y1, g, o2 = {}) {
  const style = o2.style || "cell"; if (style === "cell") return doorSlab(x, y0, y1, g, o2);
  const L = o2.layer == null ? 5 : o2.layer, out = [], h = y1 - y0, cy = (y0 + y1) / 2, W = o2.w || 24;
  const P = (dx, y, sx, sy, ch, z, id = 211, rot) => { const q = o(id, x + dx, y, { 21: ch, 24: L, 25: z, 128: sx, 129: sy }, { rot: rot || 0 }); if (g) inG(q, g); out.push(q); return q; };
  P(4, cy - 4, (W + 8) / 30, h / 30, CH.side, 0); P(0, cy, (W + 8) / 30, h / 30, CH.iron, 1); P(0, cy, W / 30, (h - 6) / 30, CH.door, 2);
  P(-W / 2 + 2, cy, 0.06, (h - 6) / 30, CH.top, 3); P(W / 2 - 2, cy, 0.06, (h - 6) / 30, CH.side, 3);
  if (style === "blast") {
    for (let y = y0 + 12; y < y1 - 6; y += 16) { P(0, y, W / 30, 0.2, CH.hazY, 4); for (let dx = -W / 2 + 4; dx < W / 2; dx += 8) P(dx, y, 0.1, 0.2, CH.stripe, 5, 211, 0); }
    for (const yy of [y0 + 6, y1 - 6]) for (const dx of [-W / 2 + 4, W / 2 - 4]) P(dx, yy, 0.12, 0.12, CH.top, 6, 1764);
    P(0, y1 - 10, 0.25, 0.25, CH.live, 6, 1764); P(0, y1 - 10, 2, 2, CH.spark, 1, 1764);
  } else {     // vault
    P(0, cy, (W - 6) / 30, (h - 14) / 30, CH.bar, 3);
    if (o2.digit != null) {          // a code door: its digit big on a dark plate, a keypad under it
      P(0, cy + 4, (W - 8) / 30, 0.95, CH.stripe, 4); P(0, cy + 19, (W - 8) / 30, 0.06, CH.screen, 5);
      out.push(inG(o(914, x, cy + 4, { 31: txt(String(o2.digit)), 32: o2.ds || 0.75, 21: CH.badge, 24: L + 2, 25: 9 }), g));
      for (let k = 0; k < 3; k++) P(-6 + 6 * k, y0 + 9, 0.12, 0.12, k === 1 ? CH.live : CH.screen, 5);
      for (const yy of [y0 + 3, y1 - 3]) P(0, yy, (W + 8) / 30, 0.12, CH.top, 6);
      pivot(out, x, y0, y1, g, o2); return out;
    }
    P(0, cy + h * 0.15, 0.8, 0.8, CH.iron, 4, 1764); P(0, cy + h * 0.15, 0.6, 0.6, CH.top, 5, 1764); P(0, cy + h * 0.15, 0.4, 0.4, CH.iron, 6, 1764);
    for (const r of [0, 60, 120]) P(0, cy + h * 0.15, 0.75, 0.06, CH.top, 7, 211, r);
    P(0, cy - h * 0.22, 0.5, 0.5, CH.iron, 4); for (const [dx, dy] of [[-4, 4], [4, 4], [-4, -4], [4, -4]]) P(dx, cy - h * 0.22 + dy, 0.08, 0.08, CH.screen, 5);
    for (const yy of [y0 + 4, y1 - 4]) P(0, yy, (W + 8) / 30, 0.12, CH.top, 6);
  }
  return out;
}
// codeSign(x, y, digit, o) -- a big lit number sign on the wall (his: "the numbers on the gates much bigger and the sign of the
// numbers"): a deep frame, a lit plate, the digit large, a lamp over it. o: {group, layer, s (digit scale, 1.4), ch (digit colour)}
function codeSign(x, y, digit, o2 = {}) {
  const L = o2.layer == null ? -1 : o2.layer, s = o2.s || 1.4, w = 0.95 * s + 0.4, g = o2.group, out = [];
  const P = q => { if (g) inG(q, g); out.push(q); };
  P(o(211, x + 4, y - 4, { 21: CH.side, 24: L, 25: 1, 128: w, 129: w }));
  P(o(211, x, y, { 21: CH.iron, 24: L, 25: 2, 128: w, 129: w })); P(o(211, x, y, { 21: CH.stripe, 24: L, 25: 3, 128: w - 0.15, 129: w - 0.15 }));
  P(o(1764, x, y, { 21: CH.glow, 24: L, 25: 0, 32: 2.5 * s }));
  P(o(914, x, y - 1, { 31: txt(String(digit)), 32: s, 21: o2.ch || CH.badge, 24: Math.max(L + 2, 7), 25: 5 }));   // and over orbs / glows beside the sign (round 9: an orb hid the "1")   // a layer over its plate (GD sorts z only inside one sprite sheet: a 914 on the plate's layer went under it, his 12-15 "I don't see the numbers on the gates")
  P(o(211, x, y + w * 15 + 3, { 21: CH.top, 24: L, 25: 4, 128: w, 129: 0.08 }));
  return out;
}
// wall props along a path (his: "much more items in the paths ( cameras, windows , switches , some smoke )"); layer -1 by default
//   panCam(x, y, dir, g, xPan, o)  a camera on a bracket whose head (group g) turns to follow us as we pass x xPan
//   window(x, y, w, h)              a barred window at play height: the night outside, a moon slice, bars, a lit sill, a light beam
//   switchBox(x, y)                 an electric panel: box, a lever, red / green lights, a cable down, a danger stripe
//   smoke(x, y, g0, x0, x1, o)      a vent breathing smoke: 3 soft puffs (groups g0..g0+2) rising and fading in a loop from x0 to x1
//   graffiti(x, y, kind, o)         paint on a wall: "tally" (o.n marks), "word" (o.t, o.ch, o.rot), "arrow", "smiley", "x"
function panCam(x, y, dir, g, xPan, o2 = {}) {
  const L = o2.layer == null ? -1 : o2.layer, P = (dx, dy, sx, sy, ch, z, id = 211, rot, gg) => { const q = o(id, x + dx, y + dy, { 21: ch, 24: L, 25: z, 128: sx, 129: sy }, { rot: rot || 0 }); if (gg) inG(q, gg); return q; };
  return [P(0, 12, 0.12, 0.8, CH.iron, 1), P(0, 0, 0.3, 0.3, CH.iron, 2, 1764), P(dir * 9, -2, 1.1, 0.5, CH.bar, 3, 211, 0, g), P(dir * 9, 3, 1, 0.07, CH.top, 4, 211, 0, g),
    P(dir * 25, -3, 0.3, 0.35, CH.iron, 4, 211, 0, g), P(dir * 28, -3, 0.12, 0.12, CH.live, 5, 1764, 0, g), P(dir * 60, -20, 3, 3, CH.sirRs, 0, 1764, 0, g),
    T.rotate(xPan, g, -dir * 35, 1.2, g + 1000)].concat([inG(o(1764, x, y, { 21: CH.hid, 24: L, 25: 0, 32: 0.1 }), g + 1000)]);
}
function window(x, y, w = 60, h = 60, o2 = {}) {
  const L = o2.layer == null ? -2 : o2.layer, out = [], P = (dx, dy, sx, sy, ch, z, id = 211) => out.push(o(id, x + dx, y + dy, { 21: ch, 24: L, 25: z, 128: sx, 129: sy }));
  P(5, -5, (w + 14) / 30, (h + 14) / 30, CH.side, -2); P(0, 0, (w + 12) / 30, (h + 12) / 30, CH.mortar, -1); P(0, 0, w / 30, h / 30, CH.sky, 0);
  P(w * 0.22, h * 0.2, 0.4, 0.4, CH.cloud, 1, 1764); for (let i = 0; i < 4; i++) P(-w * 0.3 + i * w * 0.18, -h * 0.25 + (i * 37 % 20), 0.05, 0.05, CH.cloud, 1);
  for (let dx = -w / 2 + w / 5; dx < w / 2; dx += w / 5) P(dx, 0, 0.1, h / 30, CH.iron, 2);
  P(0, 0, w / 30, 0.08, CH.iron, 2); P(0, -h / 2 - 7, (w + 16) / 30, 0.2, CH.top, 3);
  out.push(o(1764, x + 25, y - h, { 21: CH.glow, 24: L, 25: -3, 32: w / 12 }));
  return out;
}
function switchBox(x, y, o2 = {}) {
  const L = o2.layer == null ? -1 : o2.layer, out = [], P = (dx, dy, sx, sy, ch, z, id = 211, rot) => out.push(o(id, x + dx, y + dy, { 21: ch, 24: L, 25: z, 128: sx, 129: sy }, { rot: rot || 0 }));
  P(3, -3, 1.3, 1.6, CH.side, 0); P(0, 0, 1.3, 1.6, CH.bar, 1); P(0, 0, 1.1, 1.4, CH.door, 2); P(-18, 0, 0.06, 1.4, CH.top, 3);
  P(-6, 8, 0.12, 0.6, CH.iron, 3, 211, 20); P(-8, 16, 0.3, 0.3, CH.live, 4, 1764);
  P(8, 12, 0.14, 0.14, CH.screen, 4, 1764); P(8, 5, 0.14, 0.14, CH.live, 4, 1764); P(8, -2, 0.14, 0.14, CH.badge, 4, 1764);
  for (let dx = -14; dx < 18; dx += 8) P(dx, -16, 0.12, 0.16, CH.hazY, 3); P(0, -60, 0.08, 2.5, CH.iron, -1);
  return out;
}
function smoke(x, y, g0, x0, x1, o2 = {}) {
  const L = o2.layer == null ? -1 : o2.layer, U = o2.U || 311.58, out = [], per = o2.per || 1.8;
  out.push(o(211, x, y - 4, { 21: CH.iron, 24: L, 25: 1, 128: 1.2, 129: 0.3 }));
  for (let k = 0; k < 3; k++) { const g = g0 + k;
    out.push(inG(o(1764, x + (k - 1) * 6, y + 6, { 21: CH.cloud, 24: L, 25: 2, 32: 1.1 + 0.3 * k }), g), T.alpha(2, g, 0, 0));
    for (let xx = x0 + k * per / 3 * U; xx < x1; xx += per * U) out.push(T.alpha(xx, g, 0.45, 0.2), T.move(xx, g, 8 * (k - 1), 70, per, 3), T.alpha(xx + 0.25 * U, g, 0, per - 0.3), T.move(xx + per * U - 2, g, -8 * (k - 1), -70, 0, 0)); }
  return out;
}
function graffiti(x, y, kind, o2 = {}) {
  const L = o2.layer == null ? -2 : o2.layer, ch = o2.ch || CH.paintW, out = [], P = (dx, dy, sx, sy, c, rot, id = 211) => out.push(o(id, x + dx, y + dy, { 21: c, 24: L, 25: -4, 128: sx, 129: sy }, { rot: rot || 0 }));
  if (kind === "tally") { const n = o2.n || 7; for (let i = 0; i < n; i++) { const grp = Math.floor(i / 5), j = i % 5;
      if (j < 4) P(grp * 34 + j * 6, 0, 0.06, 0.75, ch, (i * 7) % 9 - 4); else P(grp * 34 + 9, 0, 1.1, 0.06, ch, -25); } }
  else if (kind === "word") out.push(...GL.text(x, y, o2.t || "RUN", { h: o2.h || 14, wrap: o2.wrap || 12, style: "stencil", ch, layer: L, z: -4, rot: o2.rot || 0 }));   // 12-15: his "this font is also really meh": themed stencil, not the scratch font
  else if (kind === "arrow") { P(0, 0, 1.4, 0.12, ch, o2.rot || 0); P(18, 6, 0.6, 0.12, ch, (o2.rot || 0) + 40); P(18, -6, 0.6, 0.12, ch, (o2.rot || 0) - 40); }
  else if (kind === "smiley") { P(0, 0, 0.9, 0.9, ch, 0, 1764); P(0, 0, 0.75, 0.75, CH.brick, 0, 1764); P(-5, 4, 0.12, 0.12, ch, 0, 1764); P(5, 4, 0.12, 0.12, ch, 0, 1764); P(0, -6, 0.5, 0.06, ch, 0); }
  else if (kind === "x") { P(0, 0, 1.1, 0.1, ch, 45); P(0, 0, 1.1, 0.1, ch, -45); }
  return out;
}
// round 7 (Evgeni 2026-12-15 on the wall words: "it's too big, and this font is also really meh"): words scratched / painted by
// hand -- a stroke font on a 4 x 6 grid, every stroke a thin bar, each letter a little off its line and tilted (hash of its
// place), wrapped to o.wrap characters a line. scratch(x, y, text, o) is centred on (x, y); scratchSize(text, o) -> {w, h}.
const STROKES = { A: "0,0 2,6 4,0;1,3 3,3", B: "0,0 0,6 3,6 4,5 3,3 0,3;3,3 4,2 4,1 3,0 0,0", C: "4,6 0,6 0,0 4,0", D: "0,0 0,6 2,6 4,4 4,2 2,0 0,0",
  E: "4,6 0,6 0,0 4,0;0,3 3,3", F: "4,6 0,6 0,0;0,3 3,3", G: "4,6 0,6 0,0 4,0 4,3 2,3", H: "0,0 0,6;4,0 4,6;0,3 4,3", I: "2,0 2,6;1,6 3,6;1,0 3,0",
  J: "4,6 4,0 0,0 0,2", K: "0,0 0,6;4,6 0,3 4,0", L: "0,6 0,0 4,0", M: "0,0 0,6 2,3 4,6 4,0", N: "0,0 0,6 4,0 4,6", O: "0,0 0,6 4,6 4,0 0,0",
  P: "0,0 0,6 4,6 4,3 0,3", Q: "0,0 0,6 4,6 4,0 0,0;2,2 4,-1", R: "0,0 0,6 4,6 4,3 0,3 4,0", S: "4,6 0,6 0,3 4,3 4,0 0,0", T: "0,6 4,6;2,6 2,0",
  U: "0,6 0,0 4,0 4,6", V: "0,6 2,0 4,6", W: "0,6 1,0 2,4 3,0 4,6", X: "0,0 4,6;0,6 4,0", Y: "0,6 2,3 4,6;2,3 2,0", Z: "0,6 4,6 0,0 4,0",
  0: "0,0 0,6 4,6 4,0 0,0;0,0 4,6", 1: "1,5 2,6 2,0;1,0 3,0", 2: "0,6 4,6 4,3 0,3 0,0 4,0", 3: "0,6 4,6 4,0 0,0;1,3 4,3", 4: "0,6 0,3 4,3;3,6 3,0",
  5: "4,6 0,6 0,3 4,3 4,0 0,0", 6: "4,6 0,6 0,0 4,0 4,3 0,3", 7: "0,6 4,6 1,0", 8: "0,0 0,6 4,6 4,0 0,0;0,3 4,3", 9: "4,3 0,3 0,6 4,6 4,0 0,0",
  "+": "2,1 2,5;0,3 4,3", "!": "2,6 2,2;2,0.7 2,0", ",": "2,0 1,-1.2", "'": "2,6 2,4.5", ".": "2,0 2,0.6", "-": "1,3 3,3", "?": "0,5 1,6 3,6 4,5 4,4 2,3 2,2;2,0.7 2,0" };
const scratchLines = (text, wrap) => { const out = []; let line = ""; for (const w of String(text).toUpperCase().split(/\s+/)) {
  if (line && (line + " " + w).length > wrap) { out.push(line); line = w; } else line = line ? line + " " + w : w; } if (line) out.push(line); return out; };
function scratchSize(text, o2 = {}) { const h = o2.h || 13, lines = scratchLines(text, o2.wrap || 14);
  return { w: Math.max(...lines.map(l => l.length)) * h, h: (lines.length * 1.6 - 0.6) * h, lines }; }
function scratch(x, y, text, o2 = {}) {
  const h = o2.h || 13, g = h / 6, th = o2.th || Math.max(1.6, h / 7), L = o2.layer == null ? -2 : o2.layer, ch = o2.ch || CH.paintW;
  const { w, h: hh, lines } = scratchSize(text, o2), out = [], rot0 = (o2.rot || 0) * Math.PI / 180;
  const hash = n => { let v = Math.imul((n + (o2.seed || 0) + Math.round(x) * 7 + Math.round(y) * 13) ^ 0x5bd1e995, 0x27d4eb2d); v ^= v >>> 15; return ((v >>> 0) % 1000) / 1000 - 0.5; };
  const put = (ax, ay) => { const c = Math.cos(rot0), s = Math.sin(rot0); return [x + ax * c - ay * s, y + ax * s + ay * c]; };
  let n = 0;
  lines.forEach((line, li) => { const lx0 = -line.length * h / 2 + g, ly0 = hh / 2 - li * 1.6 * h - h;
    [...line].forEach((cc, ci) => { const def = STROKES[cc]; n++; if (!def) return;
      const ox = lx0 + ci * h + hash(n) * g * 0.6, oy = ly0 + hash(n + 50) * g * 0.8, tilt = hash(n + 90) * 0.18;
      for (const poly of def.split(";")) { const pts = poly.split(" ").map(pq => pq.split(",").map(Number)).map(([a, b]) => [a + hash(n * 7 + a * 3 + b) * 0.35, b + hash(n * 11 + a + b * 5) * 0.35]);
        for (let k = 1; k < pts.length; k++) { const [a1, b1] = pts[k - 1], [a2, b2] = pts[k];
          const p1 = [ox + (a1 + (b1 - 3) * tilt) * g, oy + b1 * g], p2 = [ox + (a2 + (b2 - 3) * tilt) * g, oy + b2 * g];
          const [x1, y1] = put(...p1), [x2, y2] = put(...p2), len = Math.hypot(x2 - x1, y2 - y1) + th * 0.8, ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
          out.push(o(211, (x1 + x2) / 2, (y1 + y2) / 2, { 21: ch, 24: L, 25: -4, 128: +(len / 30).toFixed(3), 129: +(th / 30).toFixed(3) }, { rot: +(-ang).toFixed(1) })); } } }); });
  return out;
}
// speech(x, y, lines, g, o2) -- a speech bubble (shadow, cloud, a tail toward the speaker, his words in lines), all in group g
// (and o2.ride: the speaker's group, so it rides with him); o2.sc text scale, o2.tail: [dx, dy] of the tail from the centre.
// Shown with speechShow(): eases in and out (never pops)
function speech(x, y, lines, g, o2 = {}) {
  // round 8 (Evgeni 2026-12-15: "the worst font ever ... letters are cluttered ... according to the theme"): the words are
  // tools/glyphs.js lettering (dark comic ink on the light cloud), not GD's text object; o2.sc keeps its old meaning (a GD text
  // scale: letter height ~ 25 * 2 * sc), o2.h sets the letter height directly
  const h = o2.h || Math.max(16, Math.round(25 * 2 * (o2.sc || 0.45) * 0.85)), style = o2.style || GL.styleFor("prison", "speech");
  const G = q => { inG(q, g); if (o2.ride) inG(q, o2.ride); return q; }, L = o2.layer || 9, out = [];
  const w = Math.max(...lines.map(l => GL.size(l, { h, style }).w)) + h * 2.2;
  const hh = (lines.length - 1) * GL.STYLES[style].line * h + h + h * 1.6;
  out.push(G(o(211, x + 4, y - 4, { 21: CH.side, 24: L, 25: 27, 128: w / 30, 129: hh / 30 })), G(o(211, x, y, { 21: CH.cloud, 24: L, 25: 28, 128: w / 30, 129: hh / 30 })));
  const [tx, ty] = o2.tail || [-w / 2 + 18, -hh / 2 - 8];
  out.push(G(Object.assign(o(693, x + tx, y + ty, { 21: CH.cloud, 24: L, 25: 28, 32: 0.5 }), { flipX: tx > 0 })));   // a tail on the right leans the other way
  const pitch = GL.STYLES[style].line * h;
  lines.forEach((l, i) => out.push(...GL.text(x, y + (lines.length - 1) * pitch / 2 - i * pitch, l, { h, style, ch: CH.stripe, layer: L, z: 29 }).map(G)));
  return out;
}
const speechShow = (g, xIn, xOut, xHide = 2) => [T.alpha(xHide, g, 0, 0), T.alpha(xIn, g, 1, 0.25), T.alpha(xOut, g, 0, 0.4)];
// sirens (his: "some \"siren\" looks somehow after we escape and in our route a bit"):
//   beacon(x, y, gR, gB, o)  a rotating-light beacon: red and blue domes, each with a big soft glow in its group
//   flash(gR, gB, x0, x1, o) the two groups blink in turn from player x x0 to x1 (o.per s a beat, 0.25)
function beacon(x, y, gR, gB, o2 = {}) {
  const L = o2.layer == null ? -1 : o2.layer, s = o2.s || 1, out = [o(211, x, y - 5 * s, { 21: CH.iron, 24: L, 25: 1, 128: 0.9 * s, 129: 0.25 * s })];
  for (const [dx, c, cs, g] of [[-7, CH.sirR, CH.sirRs, gR], [7, CH.sirB, CH.sirBs, gB]]) {
    out.push(o(1764, x + dx * s, y + 3 * s, { 21: c, 24: L, 25: 2, 32: 0.4 * s }), inG(o(1764, x + dx * s, y + 3 * s, { 21: cs, 24: L, 25: 0, 32: (o2.glow || 5) * s }), g)); }
  return out;
}
function flash(gR, gB, x0, x1, o2 = {}) {
  const U = o2.U || 311.58, per = o2.per || 0.25, out = [T.alpha(2, gR, 0, 0), T.alpha(2, gB, 0, 0)];
  let k = 0; for (let x = x0; x < x1; x += per * U, k++) out.push(T.alpha(x, k % 2 ? gB : gR, 1, 0.04), T.alpha(x, k % 2 ? gR : gB, 0.1, 0.12));
  out.push(T.alpha(x1, gR, 0, 0.3), T.alpha(x1, gB, 0, 0.3));
  return out;
}
// car(x, y, g, o) -- a car on a floor at y (x = its middle; 4 blocks long), all in group g, its wheels in o.wheels (to spin):
// body, cabin with windows, bumpers, head / tail lights with glows; o.police = navy and white with a light bar (o.gR / o.gB)
function car(x, y, g, o2 = {}) {
  const L = o2.layer == null ? 7 : o2.layer, pol = !!o2.police, body = pol ? CH.guard : CH.car, dark = pol ? CH.stripe : CH.carDk, out = [], dir = o2.dir || 1;
  const P = (dx, dy, sx, sy, ch, z, id = 211, rot, gg) => { const q = inG(o(id, x + dir * dx, y + dy, { 21: ch, 24: L, 25: z, 128: sx, 129: sy }, { rot: (rot || 0) * dir }), g); if (gg) inG(q, gg); out.push(q); };
  P(3, 21, 4.1, 0.9, dark, 1); P(0, 24, 4, 0.8, body, 2); P(0, 33, 4, 0.12, CH.top, 3);              // the body, its lit shoulder
  P(-6, 44, 2.3, 0.75, body, 2); P(-6, 44, 2.0, 0.55, CH.glass, 3); P(-6, 44, 0.1, 0.55, body, 4);   // the cabin, its windows, the pillar
  P(-42, 39, 0.5, 0.5, body, 2, 693, 0); P(30, 39, 0.5, 0.5, body, 2, 693, 0);
  if (pol) { P(0, 24, 1.4, 0.55, CH.cloud, 3); P(0, 24, 0.5, 0.3, CH.badge, 4); }
  else { P(0, 22, 4, 0.08, CH.stripe, 4); }
  P(58, 24, 0.2, 0.3, CH.lamp, 4); P(-58, 24, 0.15, 0.25, CH.live, 4); P(70, 22, 3, 3, CH.glow, 0, 1764);
  [-38, 38].forEach((dx, i) => { const gw = Array.isArray(o2.wheels) ? o2.wheels[i] : o2.wheels;      // o.wheels: a group per wheel (spin each about itself)
    P(dx, 9, 0.8, 0.8, CH.stripe, 5, 1764, 0, gw); P(dx, 9, 0.45, 0.45, CH.bar, 6, 1764, 0, gw); P(dx, 9, 0.5, 0.06, CH.top, 7, 211, 0, gw); P(dx, 9, 0.06, 0.5, CH.top, 7, 211, 0, gw); });
  if (pol) { P(-6, 58, 1.4, 0.18, CH.iron, 4); P(-14, 62, 0.4, 0.2, CH.sirR, 5); P(2, 62, 0.4, 0.2, CH.sirB, 5);
    if (o2.gR) out.push(inG(inG(o(1764, x - dir * 14, y + 62, { 21: CH.sirRs, 24: L, 25: 0, 32: 4 }), g), o2.gR));
    if (o2.gB) out.push(inG(inG(o(1764, x + dir * 2, y + 62, { 21: CH.sirBs, 24: L, 25: 0, 32: 4 }), g), o2.gB)); }
  return out;
}
// controlRoom(x0, x1, y0, y1, o) -- the guards' control room seen through a big window in the back wall (his: "some kind of a
// control room with more guards"): walls, the window frame, a bank of monitors (green / blue screens with our little icons), a
// console desk with buttons, a red alarm lamp (group o.gAlarm, blink it), its door at the left (group o.gDoor slides up)
function controlRoom(x0, x1, y0, y1, o2 = {}) {
  const L = o2.layer == null ? -3 : o2.layer, out = [], cx = (x0 + x1) / 2, w = x1 - x0, h = y1 - y0;
  const P = (x, y, sx, sy, ch, z, id = 211, g) => { const q = o(id, x, y, { 21: ch, 24: L, 25: z, 128: sx, 129: sy }); if (g) inG(q, g); out.push(q); };
  P(cx + 6, (y0 + y1) / 2 - 6, (w + 24) / 30, (h + 24) / 30, CH.side, -9); P(cx, (y0 + y1) / 2, (w + 20) / 30, (h + 20) / 30, CH.iron, -8);
  P(cx, (y0 + y1) / 2, w / 30, h / 30, CH.wall, -7); P(cx, y0 + 6, w / 30, 0.4, CH.side, -6);
  for (let x = x0 + 50, i = 0; x < x1 - 30; x += 46, i++) { const y = y0 + h * 0.62;
    P(x, y, 1.3, 1, CH.iron, -5); P(x, y, 1.1, 0.8, i % 3 === 1 ? CH.sirB : CH.screen, -4); P(x - 6, y + 2, 0.18, 0.18, CH.guide, -3); P(x + 5, y - 4, 0.5, 0.05, CH.wall, -3);
    P(x, y, 2.4, 2, CH.glow, -6, 1764); }
  // round 8: the room lived in -- two operators on stools with their backs to us (navy, caps, a hand on the desk), a wall map
  // of the block with a red route on it, a hanging lamp with a cone of light
  const cons = []; for (let x = x0 + 50; x < x1 - 30; x += 46) cons.push(x);
  [cons[1], cons[Math.max(1, cons.length - 2)]].filter((v, i, a) => v != null && a.indexOf(v) === i).forEach(x => { const yb = y0 + h * 0.36;
    P(x, y0 + h * 0.2, 0.08, (h * 0.18) / 30, CH.iron, -5); P(x, y0 + h * 0.27, 0.6, 0.1, CH.iron, -5);          // stool
    P(x, yb, 0.75, 0.8, CH.guard, -4); P(x + 2, yb - 2, 0.8, 0.85, CH.side, -5);                          // back + shadow
    P(x, yb + 18, 0.5, 0.45, CH.skin, -4); P(x, yb + 25, 0.62, 0.18, CH.guard, -3); P(x, yb + 29, 0.4, 0.12, CH.guard, -3);   // head, cap
    P(x + 13, yb + 8, 0.3, 0.12, CH.guard, -3); });                                                       // an arm on the desk
  if (w > 260) { const mx = x0 + w * 0.5, my = y0 + h * 0.84; P(mx, my, 3.2, 1.2, CH.iron, -5); P(mx, my, 3, 1, CH.top, -4);
    for (let i = 0; i < 4; i++) P(mx - 36 + 24 * i, my, 0.05, 0.9, CH.side, -3); P(mx, my, 2.9, 0.05, CH.side, -3);
    P(mx - 20, my - 6, 0.8, 0.07, CH.live, -2); P(mx + 2, my + 2, 0.07, 0.5, CH.live, -2); P(mx + 20, my + 9, 1, 0.07, CH.live, -2); }
  { const lx = x0 + w * 0.78; P(lx, y1 - 14, 0.05, 0.6, CH.iron, -3); P(lx, y1 - 24, 0.4, 0.18, CH.iron, -3); P(lx, y1 - 28, 0.18, 0.18, CH.lamp, -2, 1764);
    P(lx, y1 - 60, 3.2, 2.6, CH.glow, -6, 1764); }
  P(cx + 10, y0 + 28, (w - 60) / 30, 0.5, CH.bar, -4); P(cx + 10, y0 + 36, (w - 60) / 30, 0.1, CH.top, -3);
  for (let x = x0 + 60; x < x1 - 30; x += 22) P(x, y0 + 30, 0.1, 0.1, [CH.live, CH.screen, CH.badge][(x / 22 | 0) % 3], -3, 1764);
  P(x1 - 20, y1 - 16, 0.4, 0.4, CH.live, -2, 1764, o2.gAlarm); P(x1 - 20, y1 - 16, 5, 5, CH.sirRs, -9, 1764, o2.gAlarm);
  out.push(...doorSlab(x0 + 18, y0, y0 + Math.min(90, h - 10), o2.gDoor, { layer: L, w: 26 }));
  P(cx, y1 + 14, (w + 30) / 30, 0.25, CH.top, -5); out.push(...GL.text(cx, y1 + 30, "CONTROL ROOM", { h: 14, style: "stencil", ch: CH.badge, layer: L, z: -4 }));
  for (let x = x0 + 40; x < x1; x += 40) P(x, (y0 + y1) / 2 + 10, 0.06, (h - 20) / 30, CH.iron, 1);     // the window's mullions, over everything
  // round 8 (Evgeni 2026-12-15: "the room is very empty"): the window pane was CH.glass with key 35 = 0.25 -- an opacity GD
  // and the viewer never read on a 211 (35 is a colour trigger's), so a dark opaque sheet hid the consoles. Now a see-through
  // channel (CH.pane, opacity 0.16) and the room filled: two operators at the consoles, a wall map, a lamp, a chair
  P(cx, (y0 + y1) / 2 + 10, w / 30, (h - 20) / 30, CH.pane, 0);
  return out;
}
// sectionColours(list, o) -- the deco's colours change by section (his: "colors of deco changing across sections"): list =
// [{x, brick, mortar, pil, pilLit, lamp, bg, ground, glow: [r,g,b]}...], each a colour trigger (o.fade s) at its x
function sectionColours(list, o2 = {}) {
  const out = [], f = o2.fade == null ? 0.8 : o2.fade;
  const c = (x, ch, rgb, op = 1, bl) => { const q = ctrig(x, ch, rgb, op, bl); q.props[10] = String(f); return q; };
  for (const s of list) for (const k of ["brick", "mortar", "pil", "pilLit", "lamp", "wall", "sky"]) if (s[k]) out.push(c(s.x, CH[k], s[k]));
  for (const s of list) { if (s.bg) out.push(c(s.x, 1000, s.bg)); if (s.glow) out.push(c(s.x, CH.glow, s.glow, 0.16, true)); }
  return out;
}
// liveLining(cells, isAir, o) -- the flying corridors' walls kill (his: "walls in the flying to be able kill the player"): on
// every face of a wall cell that meets the air, a hidden small saw (its hitbox) and a red live strip with sparks drawn on it.
// cells = [[c, r]...] wall cells (30-unit grid), isAir(c, r). o.layer
function liveLining(cells, isAir, o2 = {}) {
  const faces = [];
  for (const [c, r] of cells) for (const [dc, dr] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (isAir(c + dc, r + dr)) faces.push({ x: c * 30 + 15 + dc * 15, y: r * 30 + 15 + dr * 15, nx: dc, ny: dr });
  return liveFaces(faces, o2);
}
// liveFaces(faces, o) -- the same on faces given as {x, y, nx, ny} (the face's middle and its normal into the air)
function liveFaces(faces, o2 = {}) {
  const L = o2.layer == null ? 6 : o2.layer, out = [];
  faces.forEach((f, n) => {
    const rot = f.nx ? 90 : 0;
    out.push(o(1705, f.x + f.nx, f.y + f.ny, { 21: CH.hid, 24: L, 25: 0, 32: 0.22 }));
    out.push(o(211, f.x + f.nx * 2, f.y + f.ny * 2, { 21: CH.live, 24: L, 25: 8, 128: 1, 129: 0.08 }, { rot }), o(211, f.x - f.nx, f.y - f.ny, { 21: CH.bar, 24: L, 25: 7, 128: 1, 129: 0.12 }, { rot }));
    if (n % 3 === 0) out.push(o(1764, f.x + f.nx * 3, f.y + f.ny * 3, { 21: CH.spark, 24: L, 25: 6, 32: 1.1 }));
  });
  return out;
}

// ---- round 5 (Evgeni 2026-12-15, his ship re-sketch: red uprights between islands, blue circles = "sleeping guards that join
// the gang and i need to avoid"; "in general a bit more guards here and there as we pass, if we hit them we die")
// liveGate(pts, o)  his red gate column along a polyline: a heavy barred gate band (dark plate, two iron rails, crossbars, a red
//                   live core with sparks) whose hitbox is hidden small saws every 14 units (r ~13); o.layer, o.group, o.w (22)
function liveGate(pts, o2 = {}) {
  const out = [], L = o2.layer == null ? 4 : o2.layer, g = o2.group, W = o2.w || 22, add = q => { if (g) inG(q, g); out.push(q); return q; };
  let acc = 7;
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay); if (len < 1) continue;
    const deg = -Math.atan2(by - ay, bx - ax) * 180 / Math.PI, mx = (ax + bx) / 2, my = (ay + by) / 2, ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
    add(o(211, mx + 9, my + 9, { 21: CH.side, 24: L, 25: 1, 128: (len + 6) / 30, 129: (W + 6) / 30 }, { rot: deg }));          // its depth (3D, up-right as the stone's)
    add(o(211, mx + 5, my + 5, { 21: CH.line, 24: L, 25: 1, 128: (len + 5) / 30, 129: (W + 4) / 30 }, { rot: deg }));
    add(o(211, mx, my, { 21: CH.iron, 24: L, 25: 2, 128: (len + 4) / 30, 129: W / 30 }, { rot: deg }));                         // the plate
    for (const s of [-1, 1]) add(o(211, mx + nx * s * (W / 2 - 2), my + ny * s * (W / 2 - 2), { 21: CH.bar, 24: L, 25: 3, 128: (len + 4) / 30, 129: 0.12 }, { rot: deg }));
    add(o(211, mx + nx * (W / 2 - 1), my + ny * (W / 2 - 1), { 21: CH.top, 24: L, 25: 3, 128: (len + 4) / 30, 129: 0.07 }, { rot: deg }));   // a lit edge
    add(o(211, mx, my, { 21: CH.live, 24: L, 25: 4, 128: (len + 2) / 30, 129: 0.14 }, { rot: deg }));                         // the live core
    for (let t = 6; t < len; t += 18) add(o(211, ax + ux * t, ay + uy * t, { 21: CH.bar, 24: L, 25: 5, 128: W / 30, 129: 0.1 }, { rot: deg + 90 }));   // crossbars
    for (let t = acc; t < len; t += 14) add(o(1705, ax + ux * t, ay + uy * t, { 21: CH.hid, 24: L, 25: 0, 32: 0.4 }));
    acc = (acc - len % 14 + 14) % 14 || 14;
    add(o(1764, mx, my, { 21: CH.spark, 24: L, 25: 0, 32: Math.min(3, len / 24) })); }
  // round 13 (his: "make the gates in the ship section slightly prettier instead of just red columns"): hazard chevrons along the
  // plate, rivets, and at each end an emitter housing (dark box, lit rim, a red lamp with its glow) the live bar runs between
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay); if (len < 1) continue;
    const deg = -Math.atan2(by - ay, bx - ax) * 180 / Math.PI, ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
    for (let t = 15, k = 0; t < len - 10; t += 15, k++) for (const sd of [-1, 1])
      add(o(211, ax + ux * t + nx * sd * (W / 2 - 5), ay + uy * t + ny * sd * (W / 2 - 5), { 21: k % 2 ? CH.stripe : CH.hazY, 24: L, 25: 6, 128: 0.36, 129: 0.13 }, { rot: deg + 45 * sd }));
    for (let t = 9; t < len; t += 27) add(o(1764, ax + ux * t, ay + uy * t, { 21: CH.top, 24: L, 25: 7, 32: 0.09 })); }
  for (const [k, [x, y]] of [pts[0], pts[pts.length - 1]].entries()) { const [px, py] = k ? pts[pts.length - 2] : pts[1], d = Math.hypot(x - px, y - py) || 1,
      deg = -Math.atan2(y - py, x - px) * 180 / Math.PI, hx = x + (x - px) / d * 4, hy = y + (y - py) / d * 4;
    add(o(211, hx + 4, hy + 4, { 21: CH.side, 24: L, 25: 7, 128: 0.75, 129: (W + 16) / 30 }, { rot: deg }));
    add(o(211, hx, hy, { 21: CH.iron, 24: L, 25: 8, 128: 0.7, 129: (W + 12) / 30 }, { rot: deg }));
    add(o(211, hx, hy, { 21: CH.top, 24: L, 25: 8, 128: 0.78, 129: (W + 18) / 30 }, { rot: deg })).props[25] = "7";
    add(o(1764, hx, hy, { 21: CH.live, 24: L, 25: 9, 32: 0.22 })); add(o(1764, hx, hy, { 21: CH.spark, 24: L, 25: 6, 32: 1.4 })); }
  return out;
}
// sleeper(x, y, g, o)  a sleeping guard (navy uniform, cap over his eyes, closed eyes, a "z Z" over him in group g + 1) lying
//                      on the surface whose normal is (o.nx, o.ny) (0, 1 = on a floor); a hidden saw hitbox (r ~18) kills;
//                      everything in group g. wake(x, g, o) at player x: the z's go, a "!" pops (group g + 2) just before x, at x he is
//                      switched off where his follow() chaser (o.rise = his spot) is switched on: he gets up, never vanishes. o.layer
function sleeper(x, y, g, o2 = {}) {
  const L = o2.layer == null ? 7 : o2.layer, nx = o2.nx == null ? 0 : o2.nx, ny = o2.ny == null ? 1 : o2.ny, a = Math.atan2(nx, ny), rot = a * 180 / Math.PI;
  const P = (dx, dy) => [x + dx * Math.cos(a) + dy * Math.sin(a), y - dx * Math.sin(a) + dy * Math.cos(a)];
  const out = [], put = (id, dx, dy, p, r, grp) => { const [px, py] = P(dx, dy); out.push(inG(o(id, px, py, Object.assign({ 24: L }, p), { rot: rot + (r || 0) }), grp || g)); };
  put(1705, 0, -4, { 21: CH.hid, 25: 0, 32: 0.56 });
  // round 10 (Evgeni 2026-12-16: "let's make also the cops that are sleeping a bit more outlined so we can see them as a hazard"):
  // a red danger rim (the live wire's red: red kills, everywhere in the level) with a thin light edge round it, under the body
  if (o2.outline !== false) { put(211, 1, -4, { 21: CH.cloud, 25: 14, 128: 1.86, 129: 1.0 }); put(211, 1, -4, { 21: CH.live, 25: 15, 128: 1.74, 129: 0.88 }); }
  put(211, 3, -8, { 21: CH.side, 25: 18, 128: 1.45, 129: 0.6 });                     // shadow
  put(211, 6, 2, { 21: CH.side, 25: 17, 128: 1.4, 129: 0.6 });                       // his depth (3D)
  put(211, 0, -4, { 21: CH.guard, 25: 20, 128: 1.35, 129: 0.55 });                   // body, lying
  put(211, 0, -4, { 21: CH.stripe, 25: 19, 128: 1.42, 129: 0.62 });
  put(211, 14, 0, { 21: CH.guard, 25: 21, 128: 0.6, 129: 0.6 });                     // head end
  put(211, 21, 2, { 21: CH.stripe, 25: 22, 128: 0.25, 129: 0.7 });                   // the cap pulled over his face
  put(211, 8, 2, { 21: 1010, 25: 22, 128: 0.22, 129: 0.04 }); put(211, 8, -5, { 21: 1010, 25: 22, 128: 0.22, 129: 0.04 });   // closed eyes
  put(211, -6, 4, { 21: CH.badge, 25: 22, 128: 0.12, 129: 0.12 });                   // badge
  put(211, -18, -6, { 21: CH.stripe, 25: 21, 128: 0.3, 129: 0.35 });                 // boots
  const [zx, zy] = P(8, 30);
  out.push(inG(inG(o(914, zx, zy, { 31: txt("z Z"), 32: 0.32, 21: CH.cloud, 24: L, 25: 30 }), g), g + 1));
  const [ex, ey] = P(6, 34);
  out.push(inG(o(914, ex, ey, { 31: txt("!"), 32: 0.6, 21: CH.live, 24: L, 25: 31 }), g + 2));
  return out;
}
function wake(x, g, o2 = {}) {
  // round 6 (Evgeni 2026-12-15: "i dont want anything dissapearing or appearing. they either stay where they are, or start following
  // me with the pack"): nothing fades. The z's float off and a "!" pops 0.3 s before; at x the lying guard is swapped, on the very
  // spot, for his standing chaser (follow(..., {rise: {x, y}}) switched on at the same x), who gets up onto our route
  const U = o2.U || 311.58, xp = x - 0.3 * U;
  return [T.alpha(2, g + 2, 0, 0), T.move(x - 1.2 * U, g + 1, 0, 14, 1.2, 0), T.alpha(xp, g + 1, 0, 0.15), T.alpha(xp, g + 2, 1, 0.08),
    T.move(xp, g + 2, 0, 12, 0.25, 2), T.toggle(x, g, false), T.toggle(x, g + 2, false)];
}
// shutter(x, y0, y1, g, cg)  a live roller shutter hanging in a gate window from its top y1 to y0 (prison v4 round 11, the ship's
// section B): iron slats, rails, a live core and hazard stripes at its foot, hidden 1705 saws for the hitbox; ALL pieces unrotated,
// so a scale trigger (y about the pivot cg at the top) rolls it up and down cleanly (rotated pieces scale on their own axes)
function shutter(x, y0, y1, g, cg) {
  const out = [], L = 4, W = 26, len = y1 - y0, my = (y0 + y1) / 2, add = q => { if (g) inG(q, g); out.push(q); return q; };
  add(o(211, x + 8, my - 8, { 21: CH.side, 24: L, 25: 1, 128: (W + 6) / 30, 129: (len + 4) / 30 }));
  add(o(211, x + 4, my - 4, { 21: CH.line, 24: L, 25: 1, 128: (W + 4) / 30, 129: (len + 3) / 30 }));
  add(o(211, x, my, { 21: CH.iron, 24: L, 25: 2, 128: W / 30, 129: len / 30 }));
  for (let y = y1 - 8; y > y0 + 10; y -= 12) add(o(211, x, y, { 21: CH.bar, 24: L, 25: 3, 128: (W - 2) / 30, 129: 0.1 }));     // the slats
  for (const s of [-1, 1]) add(o(211, x + s * (W / 2 - 1), my, { 21: CH.top, 24: L, 25: 3, 128: 0.08, 129: len / 30 }));      // lit rails
  add(o(211, x, my, { 21: CH.live, 24: L, 25: 4, 128: 0.12, 129: (len - 10) / 30 }));                                            // the live core
  for (let k = 0; k < 4; k++) add(o(211, x - W / 2 + 3 + k * (W - 6) / 3, y0 + 5, { 21: k % 2 ? CH.bar : CH.live, 24: L, 25: 5, 128: (W - 6) / 90, 129: 0.3 }));   // foot stripes
  for (let y = y0 + 6; y < y1; y += 14) add(o(1705, x, y, { 21: CH.hid, 24: L, 25: 0, 32: 0.4 }));
  if (cg) out.push(inG(o(1764, x, y1, { 21: CH.hid, 24: -5, 25: -20, 32: 0.05 }), cg));
  return out;
}
// playMark(x, y, kind)  a soft glow behind an orb / pad we must take, so it reads in a dark busy room (round 13, his "those blue
// orbs are not that visible"): kind "blue" | "yellow" orb, "pad" (a wide flat glow resting on the floor)
function playMark(x, y, kind, o2 = {}) {
  const ch = kind === "blue" ? CH.markB : CH.markY, L = o2.layer == null ? -1 : o2.layer;
  if (kind !== "pad") return [o(1764, x, y, { 21: ch, 24: L, 25: 40, 32: 1.9 }), o(1764, x, y, { 21: ch, 24: L, 25: 41, 32: 1.15 })];
  // in FRONT of the floor and any sign behind the pad (on B1 the floor's dressing hid it: round 13 frames), under the player
  const F = o2.layer == null ? 5 : o2.layer;   // T1 (key 24: B1 3, T1 5)
  // a wide bright glow resting on the floor, like the orbs' (GD run 12-19: the up chevrons sat over the gate's number tile
  // right above the pad and muddled with it, so none)
  const out = [o(1764, x, y + 10, { 21: ch, 24: F, 25: -12, 32: 1, 128: 3.0, 129: 0.9 }), o(1764, x, y + 8, { 21: ch, 24: F, 25: -11, 32: 1, 128: 1.9, 129: 0.55 }),
    o(1764, x, y + 6, { 21: ch, 24: F, 25: -10, 32: 1, 128: 1.1, 129: 0.3 })];
  return out;
}
const KIT = { GL, shutter, playMark, speech, speechShow, ctrig, flipMoves, scratch, scratchSize, liveGate, sleeper, wake, CH, palette, stoneDress, faceDetail, prisonWall, liveFence, hatch, inmate, guardFig, dress, T, barsRow, cellRoom, doorSlab, pipes, camera, prisonerFig, poseMoves, liveWire, shopSaw, sawRail, railRide, chase, follow, gateSlab, codeSign, panCam, window, switchBox, smoke, graffiti, beacon, flash, car, controlRoom, sectionColours, liveLining, liveFaces };
if (typeof module !== "undefined" && module.exports === OUT) module.exports = KIT; else OUT.PRISONKIT = KIT;
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  console.log("prison kit:", Object.keys(module.exports).join(", "));
  console.log("  liveFence", liveFence(0, 0, null, 3).length, "objects; hatch", hatch(0, 150).length, "; inmate", inmate(0, 15, 1, 0).length, "; guard", guardFig(0, 15, 1, 2).length,
    "; wall over 1440 units", prisonWall(0, 1440, 600).length);
}
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
