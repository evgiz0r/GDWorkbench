// lib/plateframe.js -- one frame style for every text plate and HUD panel (node and browser; used by lib/lives.js and tools/levelsigns.js)
//
// Evgeni 2026-11-30: "can we also make a nicer frame for the lives sign, it seems like a rectangle. we need frames around texts
// and such rectangles". A plate is never a bare rectangle: frame({x, y, w, h, ...}) around it gives
//   - a bevelled 2-tone border: light top + left bars, dark bottom + right bars (3 units thick)
//   - a thin inner line 5 units inside, in the line colour
//   - notched corners: a small turned square (a diamond) on each corner, and a short L of two tiny squares inside it
//   - an optional soft glow behind (a 1764 ball scaled to the plate, in a glow channel the caller fades or blends)
// ~21 objects (+1 with the glow), only plain squares (211) and balls (1764): nothing that reads as gameplay.
//   frame({x, y, w, h, light, dark, line, glow?, layer = 9, zo = 58, make?}) -> [objects]
//   light / dark / line / glow: colour channels (the level's own palette: the caller picks them, e.g. the word's channel as
//   light and line, a dark plate channel as dark). layer: key 24 (9 = T3, as tools/levelsigns.js plates: over the gameplay,
//   under the words on T4). zo: the base z order; the frame sits above the plate (plate zo - 1 = behind it).
//   make(id, x, y, {ch, sx, sy, rot, zo, layer}) -> object: the caller's own maker (levelsigns' K.obj with its groups / drop);
//   default: plain {id, x, y, props}.
// BAREPLATE in tools/loosetext.js (rules.js "text") flags a text plate with no frame.
(function (root) {
"use strict";

function plainMake(id, x, y, op) {
  const p = { 21: String(op.ch), 24: String(op.layer), 25: String(op.zo) };
  if (op.sx != null) p[128] = String(+op.sx.toFixed(3));
  if (op.sy != null) p[129] = String(+op.sy.toFixed(3));
  if (op.sc != null) p[32] = String(op.sc);
  const q = { id, x, y, props: p };
  if (op.rot) { q.rot = op.rot; }
  return q;
}

function frame(o) {
  const make = o.make || plainMake, layer = o.layer != null ? o.layer : 9, zo = o.zo != null ? o.zo : 58;
  const { x, y, w, h } = o, T = 3, hw = w / 2, hh = h / 2, out = [];
  const bar = (cx, cy, bw, bh, ch, z) => out.push(make(211, cx, cy, { ch, sx: bw / 30, sy: bh / 30, zo: z, layer }));
  // the bevel: light on the top and left, dark on the bottom and right (the corners overlap: light drawn last on top)
  bar(x, y - hh - T / 2, w + 2 * T, T, o.dark, zo);            // bottom
  bar(x + hw + T / 2, y, T, h + 2 * T, o.dark, zo);            // right
  bar(x, y + hh + T / 2, w + 2 * T, T, o.light, zo + 1);       // top
  bar(x - hw - T / 2, y, T, h + 2 * T, o.light, zo + 1);       // left
  // the thin inner line
  const I = 5, iw = w - 2 * I, ih = h - 2 * I;
  if (iw > 4 && ih > 4) {
    bar(x, y + ih / 2, iw, 1, o.line, zo + 2); bar(x, y - ih / 2, iw, 1, o.line, zo + 2);
    bar(x - iw / 2, y, 1, ih, o.line, zo + 2); bar(x + iw / 2, y, 1, ih, o.line, zo + 2);
  }
  // notched corners: a diamond on each corner and a small L inside it
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const cx = x + sx * (hw + T / 2), cy = y + sy * (hh + T / 2);
    out.push(make(211, cx, cy, { ch: sy > 0 ? o.light : o.dark, sx: 0.24, sy: 0.24, rot: 45, zo: zo + 3, layer }));
    bar(cx - sx * 6, cy - sy * 3.5, 6, 2, o.line, zo + 3);
    bar(cx - sx * 3.5, cy - sy * 6, 2, 6, o.line, zo + 3);
  }
  if (o.glow != null) out.push(make(1764, x, y, { ch: o.glow, sc: +(Math.max(w, h) / 8).toFixed(2), zo: zo - 3, layer }));
  return out;
}

const PF = { frame };
if (typeof module !== "undefined" && module.exports) module.exports = PF; else root.PlateFrame = PF;
})(typeof window !== "undefined" ? window : this);
