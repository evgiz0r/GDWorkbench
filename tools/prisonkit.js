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
// usage: node tools/prisonkit.js   (lists the pieces and their object counts)
// Runs in node and in the sketch board page (window.PRISONKIT; tools/sketchboard.js inlines it), so 🧩 can dress a prison sketch.
(function (OUT) {
"use strict";
const o = (id, x, y, p, e) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) }, e || {});
const inG = (ob, g) => { const k = ob.props[57]; ob.props[57] = k ? k + "." + g : String(g); return ob; };
const txt = t => (typeof Buffer !== "undefined" ? Buffer.from(t).toString("base64") : btoa(unescape(encodeURIComponent(t)))).replace(/\+/g, "-").replace(/\//g, "_");
const CH = { guide: 60, stripe: 61, bar: 62, wall: 63, skin: 64, rim: 65, plat: 66, cloud: 67, inmate: 68, glass: 69, guard: 70, badge: 71, live: 72, door: 73, stone: 74, side: 75, top: 76, brick: 77, mortar: 78, lamp: 79, glow: 80, iron: 81, hid: 82 };
const RGB = { guide: [255, 130, 30], stripe: [30, 20, 15], bar: [80, 85, 98], wall: [36, 38, 48], skin: [235, 185, 145], rim: [170, 255, 190], plat: [70, 74, 88], cloud: [205, 212, 230],
  glass: [20, 24, 34], inmate: [150, 120, 185], guard: [40, 70, 150], badge: [255, 210, 60], live: [255, 70, 60], door: [58, 66, 78], stone: [96, 98, 104], side: [44, 45, 52], top: [168, 170, 176],
  brick: [62, 44, 40], mortar: [30, 24, 24], lamp: [255, 214, 140], iron: [24, 26, 30] };
const ctrig = (x, ch, rgb, op, blend) => o(899, x, 900, Object.assign({ 36: 1, 23: ch, 7: rgb[0], 8: rgb[1], 9: rgb[2], 10: 0, 35: op }, blend ? { 17: 1 } : {}));
function palette(x = 3) {
  return Object.entries(RGB).map(([k, c]) => ctrig(x, CH[k], c, 1)).concat(ctrig(x, CH.hid, [0, 0, 0], 0), ctrig(x, CH.glow, [255, 210, 140], 0.16, true),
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
function prisonWall(x0, x1, top) {       // the cell block's back wall, its pillars, windows and lamps
  const out = [], BH = 30, BW = 60;
  for (let x = x0; x < x1; x += 600) out.push(o(211, x + 300, top / 2, { 21: CH.brick, 24: -5, 25: -20, 128: 20, 129: top / 30 }));   // in pieces: one huge square is culled by its centre
  for (let y = BH; y < top; y += BH) for (let x = x0; x < x1; x += 600)
    out.push(o(211, x + 300, y, { 21: CH.mortar, 24: -5, 25: -19, 128: 20, 129: 0.1 }));
  for (let y = 0, row = 0; y < top; y += BH, row++) for (let x = x0 + (row % 2 ? BW / 2 : 0); x < x1; x += BW)
    out.push(o(211, x, y + BH / 2, { 21: CH.mortar, 24: -5, 25: -19, 128: 0.1, 129: 1 }));
  for (let x = x0 + 300; x < x1; x += 720) {          // concrete pillars, lit on the left, with their own soft depth
    out.push(o(211, x, top / 2, { 21: CH.side, 24: -3, 25: -12, 128: 1.6, 129: top / 30 }), o(211, x - 6, top / 2, { 21: CH.stone, 24: -3, 25: -11, 128: 1.4, 129: top / 30 }),
      o(211, x - 24, top / 2, { 21: CH.top, 24: -3, 25: -10, 128: 0.12, 129: top / 30 }));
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
const KIT = { CH, palette, stoneDress, prisonWall, liveFence, hatch, inmate, guardFig, dress };
if (typeof module !== "undefined" && module.exports === OUT) module.exports = KIT; else OUT.PRISONKIT = KIT;
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  console.log("prison kit:", Object.keys(module.exports).join(", "));
  console.log("  liveFence", liveFence(0, 0, null, 3).length, "objects; hatch", hatch(0, 150).length, "; inmate", inmate(0, 15, 1, 0).length, "; guard", guardFig(0, 15, 1, 2).length,
    "; wall over 1440 units", prisonWall(0, 1440, 600).length);
}
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
