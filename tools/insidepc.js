// tools/insidepc.js -- the world INSIDE the computer (GDLM 90's ending, round 12; DEPTH3D.md "Round 12").
//
// Evgeni 2026-11-30: "when the ball jumps into the pc, it slowly turns into a lightning, and like the reverse of a geenee goes
// inside the compuer. and we are the wave. and something easy". tools/ballroom.js streams the bolt into the screen and cuts to
// white at o.cut; this draws what is there after the white: a circuit world at zoom 1 -- a deep blue sky with a faint grid,
// circuit traces with nodes that blink on the beat, the level's own blocks black with glowing cyan edges (key 21 on GD's
// outline: the classic "inside the machine" look), the hazards hot pink -- all hidden until the cut, so nothing of it shows
// round the room before. At the wave's way out a burst of confetti, then GD's level complete.
//   build(ctx, {xOfT, objects, cut, from, out, end, endMark, bpm, t0}) -> {objects, notes}
// Used by tools/scenes/story3d.js (spec.inside). Gameplay objects get the reveal group and their colours in place.
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js");
const T = FX.T, O = (id, x, y, o) => K.obj(id, x, y, o);
let GDI = null; const kindOf = id => { try { GDI = GDI || require("./io.js").GD; return GDI.objInfo(id).kind; } catch (e) { return null; } };

function build(ctx, o) {
  const out = [], add = a => { for (const q of [].concat(a)) out.push(q); }, notes = [], X = o.xOfT;
  const C = (rgb, op) => ctx.channel(rgb, op ? { opacity: op } : {});
  const xc = X(o.cut), xa = X(o.from) - 30, xb = X(o.end) + 30;
  const gIn = ctx.hideAtStart(ctx.group()), gEnd = ctx.hideAtStart(ctx.group());
  const edge = C([90, 232, 255]), hot = C([255, 70, 190]), grid = C([70, 170, 255], 0.16), trace = C([60, 200, 255], 0.4), node = C([150, 245, 255], 0.85);
  // 1  the level's own objects inside: revealed at the cut, blocks / slopes black with cyan edges, hazards pink
  let nb = 0, nh = 0;
  for (const q of o.objects) { if (q.x < xa || q.x > xb || q.id === 914) continue; q.props = q.props || {};
    const isEnd = o.endMark != null && Math.round((q.x - 15) / 30) === o.endMark && q.y > 240;
    q.props[57] = [q.props[57], isEnd ? gEnd : gIn].filter(Boolean).join(".");
    if (isEnd) continue;
    const k = kindOf(q.id);
    if (k === "solid" || k === "slope") { q.props[21] = String(edge); nb++; } else if (k === "hazard") { q.props[21] = String(hot); q.props[22] = String(hot); nh++; } }
  if (!nb) notes.push({ level: "WARN", what: "inside the computer: no blocks found to dress" });
  // 2  the sky and the ground go deep blue at the cut (under the white)
  add([T.colour(xc, 1000, [8, 14, 42], 0), T.colour(xc, 1001, [10, 22, 58], 0), T.colour(xc, 1002, [90, 232, 255], 0)]);
  // 3  the grid behind: thin lines every 2 blocks, faint, far back
  const x0 = xc - 700, x1 = xb + 900, yLo = -120, yHi = 560;
  for (let x = Math.ceil(x0 / 60) * 60; x <= x1; x += 60) add(O(211, x, (yLo + yHi) / 2, { ch: grid, z: "B4", zo: 1, sx: 1.5 / 30, sy: (yHi - yLo) / 30, groups: [gIn] }));
  for (let y = 0; y <= 480; y += 60) add(O(211, (x0 + x1) / 2, y, { ch: grid, z: "B4", zo: 1, sx: (x1 - x0) / 30, sy: 1.5 / 30, groups: [gIn] }));
  // 4  circuit traces: right-angle runs with a node at each bend, B3; the nodes blink in turn on every other beat
  let seed = 90917; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const BP = 60 / (o.bpm || 141.012), b0 = o.t0 || 0, nodes = [];
  for (let k = 0; k < 14; k++) { let x = x0 + (x1 - x0) * (k + rnd() * 0.6) / 14, y = 30 + Math.floor(rnd() * 8) * 60;
    for (let s = 0; s < 4; s++) { const horiz = s % 2 === 0, len = (2 + Math.floor(rnd() * 4)) * 30 * (horiz ? 2 : 1), dir = horiz ? 1 : (y > 240 ? -1 : 1);
      const nx = horiz ? x + len : x, ny = horiz ? y : Math.max(-30, Math.min(500, y + dir * len));
      add(O(211, (x + nx) / 2, (y + ny) / 2, { ch: trace, z: "B3", zo: 2, sx: (Math.abs(nx - x) + 3) / 30, sy: (Math.abs(ny - y) + 3) / 30, groups: [gIn] }));
      const g = ctx.group(); nodes.push(g); add(O(497, nx, ny, { ch: node, z: "B3", zo: 3, s: 0.22, groups: [gIn, g] })); x = nx; y = ny; } }
  for (let t = b0 + Math.ceil((o.cut + 0.3 - b0) / BP) * BP, i = 0; t < o.end; t += 2 * BP, i++) {
    const g = nodes[(i * 7) % nodes.length], g2 = nodes[(i * 7 + 3) % nodes.length];
    for (const gg of [g, g2]) add([T.alpha(X(t), gg, 0.2, 0.05), T.alpha(X(t + 0.05), gg, 1, 2 * BP - 0.1)]); }
  // 5  reveal at the cut (the white is over it)
  add([T.alpha(xc - 1, gIn, 1, 0)]);
  // 6  the way out: confetti thrown up round the player as the wave leaves its corridor
  const cols = [[255, 214, 60], [120, 236, 60], [80, 230, 255], [255, 120, 200], [255, 255, 255]], tC = o.out + 0.15, xP = X(tC) + 120;
  for (let k = 0; k < 22; k++) { const g = ctx.hideAtStart(ctx.group()), a = (k / 22) * Math.PI * 2, r = 40 + (k * 37) % 70, up = 70 + (k * 53) % 90;
    add(O(211, xP, 140, { ch: C(cols[k % 5]), z: "T1", zo: 40 + k, sx: 0.2, sy: 0.1, rot: (k * 41) % 180, groups: [g] }));
    const tk = tC + (k % 3) * 0.06;
    add([T.alpha(X(tk), g, 1, 0.05), T.move(X(tk), g, Math.cos(a) * r + 120, up, 0.55, 3), T.move(X(tk + 0.55), g, Math.cos(a) * r * 0.4 + 200, -(up + 170), 1.6, 2),
      T.rotate(X(tk), g, (k % 2 ? 1 : -1) * 540, 2.1), T.alpha(X(tk + 1.4), g, 0, 0.7)]); }
  notes.push({ level: "INFO", what: `inside the computer: ${nb} blocks dressed, ${nh} hazards, ${nodes.length} circuit nodes, revealed at ${o.cut.toFixed(2)} s` });
  return { objects: out, notes };
}
module.exports = { build };
