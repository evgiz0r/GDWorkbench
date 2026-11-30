// node tools/arcadefx.js tetris [--seed N] [--pieces 12]   (prints the planned tetris game as text: the boards after each piece)
// Arcade games drawn as deco panels that ride with the player (Evgeni 2026-11-29, the auto level GDLM 93, ARCADE.md):
//   pong(o)   -> objects: a screen that rises from under the view, two paddles and a ball playing on the beats, a word typed
//                letter by letter ("BORING"), then the screen closes down out of the view
//   tetris(o) -> objects: a well that comes down from above the view, pieces planned by a small greedy player falling a row
//                per half beat, line clears that fade and drop the rows above, a question typed beside it, then it leaves up
// Everything moves with move triggers (901, eased, never popping in): the panel's group is locked to the player's x (58) for
// its whole life, so it stays put on the screen while the auto runs under or over it; its parts move inside it. The panels
// are deco only (no hitbox ids). Times are level seconds; o.xAt(t) = the player's x at level time t (from its zero-press run).
// Library only (tools/arcade.js uses it); the CLI prints the tetris plan.
"use strict";
const K = require("./scenekit.js");
const B = 30;
const b64 = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");

// ---- shared ----
function kit(o) {
  const out = [];
  const sq = (x, y, w, h, ch, z, zo, groups, extra) => { const q = K.obj(211, x, y, { ch, ch2: ch, sx: w / B, sy: h / B, z, zo, groups }); if (extra) Object.assign(q.props, extra); out.push(q); return q; };
  const text = (str, x, y, scale, ch, z, zo, groups) => { const q = K.obj(914, x, y, { ch, ch2: ch, z, zo, s: scale, groups }); q.props[31] = b64(str); out.push(q); return q; };
  const T = (q) => { out.push(q); return q; };
  const at = t => o.xAt(Math.max(0, t));   // the x a trigger fires at, for a level time
  return { out, sq, text, T, at };
}
// a screen: dark glass, a bright frame, a soft glow behind it
function screen(k, cx, cy, w, h, ch, G) {
  // the screen sits a layer BEHIND its contents' text: GD draws a text object (914) under every plain block of its own
  // layer whatever the z order (z order only sorts within one sprite sheet), so pong's "BORING" on a B1 glass never showed
  // in the game (Evgeni's run, 2026-11-30) while the tetris text beside its well did
  k.sq(cx, cy, w + 24, h + 24, ch.glow, "B3", 0, [G]);            // the glow (a blending channel)
  k.sq(cx, cy, w + 8, h + 8, ch.frame, "B2", 1, [G]);             // the frame
  k.sq(cx, cy, w, h, ch.glass, "B2", 2, [G]);                     // the glass
}
// typed: one letter at a time on the beats (each letter its own text object and group, faded in)
// one letter's advance at scale 1 in GD's big font (units; capitals ~ 25, an I or punctuation about half, M / W wider)
const GLYPH_W = c => (c === "I" || c === "!" || c === "." || c === "," || c === "'" ? 0.5 : c === " " ? 0.6 : c === "M" || c === "W" ? 1.2 : 1) * 25;
function typed(k, str, x, y, scale, ch, G, g0, times, z = "B1") {
  // per-letter widths (GD's text font is not monospace: an I or a space is narrow)
  // v4 (Evgeni 2026-11-30, v3 in GD: "the boring letters mangled up"): GD's big font is far wider than the 15.75 units a letter
  // v1-v3 gave it (the viewer's stand-in font is narrower, so it looked fine there); textcover.js LETTERS checks the spacing
  const wOf = c => GLYPH_W(c) * scale;
  const total = [...str].reduce((a, c) => a + wOf(c), 0), ids = [];
  let cx = x - total / 2;
  [...str].forEach((c, i) => {
    const xc = cx + wOf(c) / 2; cx += wOf(c);
    if (c === " ") return;
    const g = g0 + i; ids.push(g);
    k.text(c, xc, y, scale, ch, z, 6, [G, g]);
    k.T(K.alpha(-200, g, 0, 0));                                   // hidden from the start
    k.T(K.alpha(k.at(times[Math.min(i, times.length - 1)]), g, 1, 0.12));
  });
  return ids;
}

// ---- pong ----
// o: {xAt, beat(b) -> level s, cx (screen centre's offset ahead of the player), cy (centre y when up), w, h, from (rise
//     beat), play, out, gone (beats), word, G0 (first free group), ch {glass, frame, glow, ink, word}, seed}
function pong(o) {
  const k = kit(o), r = K.rng(o.seed || 7), bt = o.beat;
  const G = o.G0, GL = G + 1, GR = G + 2, GB = G + 3, GW = G + 10;
  const t0 = bt(o.from), tUp = bt(o.from + 4), tPlay = bt(o.play), tOut = bt(o.out), tGone = bt(o.gone);
  const below = o.below || 520;                                    // built this far under its place: out of the view
  const cx = k.at(t0 - 0.6) + o.cx, cy = o.cy - below, w = o.w, h = o.h;
  screen(k, cx, cy, w, h, o.ch, G);
  // the net: a dashed line
  for (let y = -h / 2 + 15; y < h / 2 - 8; y += 30) k.sq(cx, cy + y, 4, 16, o.ch.dim, "B1", 3, [G]);
  // paddles and ball (inside G: they ride with the screen)
  const px = w / 2 - 26, ph = 54, half = h / 2 - 14;
  // colours (Evgeni 2026-11-30: "some more colors into the pong"): each paddle its own colour, the ball takes the colour of
  // the paddle that hit it last, the frame flashes that colour on each hit (o.ch.inkL / inkR / ball; o.rgb.L / R for the pulses)
  const cL = o.ch.inkL || o.ch.ink, cR = o.ch.inkR || o.ch.ink, cBall = o.ch.ball || o.ch.ink, rgb = o.rgb || {};
  k.sq(cx - px, cy, 9, ph, cL, "B1", 5, [G, GL]);
  k.sq(cx + px, cy, 9, ph, cR, "B1", 5, [G, GR]);
  k.sq(cx, cy, 11, 11, cBall, "B1", 6, [G, GB]);
  // the whole screen: locked to the player's x from before it shows until it is gone; up from under the view; later down
  k.T(K.lockX(k.at(t0 - 0.6), G, tGone - t0 + 2));
  k.T(K.move(k.at(t0), G, 0, below, tUp - t0, 3, 2));            // ease out: arrives softly on the 4th beat
  // the rally: the ball crosses in 2 beats, hits a paddle on every other beat; the paddle there glides to meet it
  let bx = 0, by = 0, lY = 0, rY = 0, side = 1, b = o.from + 4;
  k.T(K.alpha(-200, GB, 0, 0)); k.T(K.alpha(k.at(tUp), GB, 1, 0.3));
  const hitX = px - 4 - 5.5 - 4.5;                                 // the ball's centre at a paddle's face
  while (bt(b + 2) <= tOut) {
    const tx = side * hitX, ty = Math.round((r() * 2 - 1) * (half - 10)), t = bt(b), t2 = bt(b + 2);
    // half the time off a wall on the way (a bounce at the middle beat)
    if (r() < 0.45) {
      const wy = (ty > by ? -1 : 1) * half, mx = (bx + tx) / 2;
      k.T(K.move(k.at(t), GB, mx - bx, wy - by, bt(b + 1) - t, 0)); k.T(K.move(k.at(bt(b + 1)), GB, tx - mx, ty - wy, t2 - bt(b + 1), 0));
    } else k.T(K.move(k.at(t), GB, tx - bx, ty - by, t2 - t, 0));
    const pg = side > 0 ? GR : GL, py = side > 0 ? rY : lY, aim = Math.max(-half + ph / 2 - 10, Math.min(half - ph / 2 + 10, ty + Math.round((r() - 0.5) * 20)));
    k.T(K.move(k.at(bt(b + 0.6)), pg, 0, aim - py, bt(b + 1.8) - bt(b + 0.6), 1, 2));
    if (side > 0) rY = aim; else lY = aim;
    // the hit at t2: the ball turns the hitter's colour, the frame flashes it
    const hit = side > 0 ? rgb.R : rgb.L;
    if (hit && o.ch.ball) k.T(K.colour(k.at(t2), o.ch.ball, hit, 0.08));
    if (hit) k.T(K.pulse(k.at(t2), o.ch.frame, hit, 0, 0.06, 0.45));
    bx = tx; by = ty; side = -side; b += 2;
  }
  // the word, typed on the beats from `play`
  const word = o.word || "BORING";
  typed(k, word, cx, cy + h / 2 - 34, o.wordScale || 1.25, o.ch.word, G, GW, [...word].map((_, i) => bt(o.play + i * 0.5)));
  // the score (Evgeni 2026-11-30: "add a score in the pong - 67 - 0"): one side counts up, faster and faster, from `play` to
  // 67 a beat before the screen leaves; the other stays 0. A small plate over the play (T3), digits on T4 (the sign rule: never
  // under a block). One text object per digit value (tens 1-6, ones 0-9), each its own group, swapped by alpha: ~135 triggers.
  if (o.score !== false) {
    const S = o.score || {}, to = S.to ?? 67, sc = S.scale || 1.4, gw = 25 * sc, sy = cy + h / 2 - 34 - (S.below ?? 62);
    const GS = G + 30, tens = d => GS + d, ones = d => GS + 10 + d;            // groups G+30 .. G+49
    const xO = cx - gw * 1.1, xT = xO - gw, plateW = gw * 5.6, plateH = 30 * sc + 10;
    k.sq(cx, sy, plateW + 6, plateH + 6, o.ch.frame, "T3", 1, [G]); k.sq(cx, sy, plateW, plateH, o.ch.glass, "T3", 2, [G]);
    k.text("-", cx, sy, sc, o.ch.word, "T4", 3, [G]); k.text(String(S.right ?? 0), cx + gw * 1.1, sy, sc, o.ch.word, "T4", 3, [G]);
    for (let d = 1; d <= 6 && d <= Math.floor(to / 10); d++) { k.text(String(d), xT, sy, sc, o.ch.word, "T4", 3, [G, tens(d)]); k.T(K.alpha(-200, tens(d), 0, 0)); }
    for (let d = 0; d <= 9; d++) { k.text(String(d), xO, sy, sc, o.ch.word, "T4", 3, [G, ones(d)]); if (d) k.T(K.alpha(-200, ones(d), 0, 0)); }
    // point i at play + D * sqrt(i / to): slow at first, a blur at the end (the last gaps ~0.15 s)
    const tA = tPlay, D = bt(o.out - 1) - tA;
    for (let i = 1; i <= to; i++) { const x = k.at(tA + D * Math.sqrt(i / to)), a = i - 1;
      if (a % 10 !== i % 10) { k.T(K.alpha(x, ones(a % 10), 0, 0)); k.T(K.alpha(x, ones(i % 10), 1, 0)); }
      const ta = Math.floor(a / 10), ti = Math.floor(i / 10);
      if (ta !== ti) { if (ta) k.T(K.alpha(x, tens(ta), 0, 0)); k.T(K.alpha(x, tens(ti), 1, 0)); k.T(K.pulse(x, o.ch.frame, [255, 255, 255], 0, 0.04, 0.3)); } }
  }
  // closing: the ball fades, the paddles centre, the screen goes down out of the view (ease in) and is hidden after
  k.T(K.alpha(k.at(tOut), GB, 0, 0.4));
  k.T(K.move(k.at(tOut), GL, 0, -lY, 0.6, 1, 2)); k.T(K.move(k.at(tOut), GR, 0, -rY, 0.6, 1, 2));
  const tDown = bt(o.out + 2);
  k.T(K.move(k.at(tDown), G, 0, -below, tGone - tDown, 2, 2));
  k.T(K.alpha(k.at(tGone + 0.3), G, 0, 0.3));
  return { objects: k.out, groups: [G, Math.max(GW + word.length, G + 50)], box: { cx, cy: o.cy, w, h } };
}

// ---- tetris ----
const SHAPES = { I: [[0, 0], [1, 0], [2, 0], [3, 0]], O: [[0, 0], [1, 0], [0, 1], [1, 1]], T: [[0, 0], [1, 0], [2, 0], [1, 1]],
  L: [[0, 0], [1, 0], [2, 0], [2, 1]], J: [[0, 0], [1, 0], [2, 0], [0, 1]], S: [[0, 0], [1, 0], [1, 1], [2, 1]], Z: [[1, 0], [2, 0], [0, 1], [1, 1]] };
function rotations(cells) {
  const out = [], key = cs => cs.map(c => c.join(",")).sort().join(";");
  let cs = cells; const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const mx = Math.min(...cs.map(c => c[0])), my = Math.min(...cs.map(c => c[1])), n = cs.map(([x, y]) => [x - mx, y - my]);
    if (!seen.has(key(n))) { seen.add(key(n)); out.push(n); }
    cs = cs.map(([x, y]) => [y, -x]);
  }
  return out;
}
// a greedy player over a cols x rows well: each piece put where the board scores best (lines, then low, few holes)
function plan(o) {
  const cols = o.cols || 10, rows = o.rows || 9, r = K.rng(o.seed || 3), bag = [];
  const board = Array.from({ length: rows + 4 }, () => Array(cols).fill(null));
  const fits = (cs, x, y) => cs.every(([a, b]) => x + a >= 0 && x + a < cols && y + b >= 0 && !board[y + b][x + a]);
  const moves = [];
  let id = 0;
  for (let n = 0; n < (o.pieces || 12); n++) {
    if (!bag.length) { const ks = Object.keys(SHAPES); while (ks.length) bag.push(ks.splice(Math.floor(r() * ks.length), 1)[0]); }
    const kind = o.order && o.order[n] ? o.order[n] : bag.shift();
    let best = null;
    rotations(SHAPES[kind]).forEach((cs, ri) => {
      for (let x = 0; x <= cols - 1 - Math.max(...cs.map(c => c[0])); x++) {
        let y = rows; if (!fits(cs, x, y)) continue;
        while (y > 0 && fits(cs, x, y - 1)) y--;
        // score it
        cs.forEach(([a, b]) => board[y + b][x + a] = "?");
        let lines = 0; for (let yy = 0; yy < rows; yy++) if (board[yy].every(Boolean)) lines++;
        let holes = 0, agg = 0, bump = 0; const hs = [];
        for (let xx = 0; xx < cols; xx++) { let h = 0; for (let yy = rows + 3; yy >= 0; yy--) if (board[yy][xx]) { h = yy + 1; break; } hs.push(h); agg += h;
          for (let yy = 0; yy < h; yy++) if (!board[yy][xx]) holes++; }
        for (let xx = 1; xx < cols; xx++) bump += Math.abs(hs[xx] - hs[xx - 1]);
        const top = Math.max(...hs);
        cs.forEach(([a, b]) => board[y + b][x + a] = null);
        const sc = lines * 8 - holes * 5 - agg * 0.5 - bump * 0.3 - (top > rows - 1 ? 50 : 0) + r() * 0.2;
        if (!best || sc > best.sc) best = { sc, cs, x, y, ri };
      }
    });
    if (!best) break;
    const cells = best.cs.map(([a, b]) => ({ id: id++, x: best.x + a, y: best.y + b }));
    cells.forEach(c => board[c.y][c.x] = Object.assign({}, c));   // the board's own copies (clears move them; the move keeps where it landed)
    // clears: full rows go, the rows above drop
    const full = []; for (let yy = 0; yy < rows; yy++) if (board[yy].every(Boolean)) full.push(yy);
    const drops = [];
    if (full.length) {
      const gone = full.flatMap(yy => board[yy]);
      for (let yy = 0, put = 0; yy < rows + 4; yy++) {
        if (full.includes(yy)) continue;
        if (put !== yy) for (const c of board[yy]) if (c) drops.push({ id: c.id, by: yy - put });
        board[put] = board[yy]; put++;
      }
      for (let yy = rows + 4 - full.length; yy < rows + 4; yy++) board[yy] = Array(cols).fill(null);
      drops.forEach(d => { for (const row of board) for (const c of row) if (c && c.id === d.id) c.y -= d.by; });
      moves.push({ kind, cells, x: best.x, y: best.y, clear: gone.map(c => c.id), drops });
    } else moves.push({ kind, cells, x: best.x, y: best.y, clear: [], drops: [] });
  }
  return { cols, rows, moves, board };
}
function boardText(p) { return p.board.slice(0, p.rows).map(row => row.map(c => c ? "#" : ".").join("")).reverse().join("\n"); }

// o: {xAt, beat, cx, cy (well centre when down), from, play, done, gone (beats), G0, ch {glass, frame, glow, word, dim, piece: {I..Z}},
//     cols, rows, seed, text: [line, ...], textAt (beat), textX (offset from the well's centre)}
function tetris(o) {
  const k = kit(o), bt = o.beat, cols = o.cols || 10, rows = o.rows || 9, C = o.cell || 30;
  const G = o.G0, GT = G + 1, GC0 = G + 40;                        // panel, its text, then a group per cell
  const t0 = bt(o.from), tDown = bt(o.from + 4), tDone = bt(o.done), tGone = bt(o.gone);
  const above = o.above || 560;
  const cx = k.at(t0 - 0.6) + o.cx, cy = o.cy + above, w = cols * C, h = rows * C;
  screen(k, cx, cy, w, h, o.ch, G);
  for (let x = 1; x < cols; x++) k.sq(cx - w / 2 + x * C, cy, 1.5, h, o.ch.dim, "B1", 3, [G]);   // a faint grid
  k.T(K.lockX(k.at(t0 - 0.6), G, tGone - t0 + 2));
  k.T(K.move(k.at(t0), G, 0, -above, tDown - t0, 3, 2));
  // the game: pieces one after another from `play`, a row per half beat, sliding sideways in the first steps
  const step = (bt(1) - bt(0)) / 2;
  const nMax = Math.floor((tDone - bt(o.play)) / (step * (rows + 3))) + 2;
  const p = plan({ cols, rows, seed: o.seed, pieces: Math.max(4, nMax) });
  const cellXY = (x, y) => [cx - w / 2 + C / 2 + x * C, cy - h / 2 + C / 2 + y * C];
  const spawnRow = rows + 2, spawnCol = Math.floor(cols / 2) - 1;
  let t = bt(o.play), placed = 0;
  const cellG = {};
  for (const m of p.moves) {
    const fall = spawnRow - m.y, end = t + fall * step;
    if (end > tDone - step) break;
    const pg = GC0 + 200 + placed;                                 // the piece's own group (falls as one)
    for (const c of m.cells) {
      const g = GC0 + c.id; cellG[c.id] = g;
      const [x, y] = cellXY(c.x - m.x + spawnCol, c.y - m.y + spawnRow);
      k.sq(x, y, C - 3, C - 3, o.ch.piece[m.kind], "B1", 5, [G, pg, g]);
      k.sq(x, y, C - 11, C - 11, o.ch.pieceHi[m.kind], "B1", 6, [G, pg, g]);   // a lighter face: reads as a tile
    }
    // hidden until it falls into the top of the view (it starts above the well)
    k.T(K.alpha(-200, pg, 0, 0)); k.T(K.alpha(k.at(t), pg, 1, step));
    const dxCells = m.x - spawnCol;
    for (let s = 0; s < fall; s++) {
      const ts = t + s * step, side = s < Math.abs(dxCells) ? Math.sign(dxCells) * C : 0;
      k.T(K.move(k.at(ts), pg, side, -C, step * 0.55, 3, 2));
    }
    t = end + step;                                               // it lands; a half beat to lock
    if (m.clear.length) {
      for (const id of m.clear) k.T(K.alpha(k.at(t), cellG[id], 0, step * 1.4));
      for (const d of m.drops) k.T(K.move(k.at(t + step * 1.5), cellG[d.id], 0, -d.by * C, step * 0.8, 3, 2));
      t += step * 2.5;
    }
    placed++;
  }
  // the question, typed beside the well
  if (o.text) o.text.forEach((line, i) => typed(k, line, cx + (o.textX || -w / 2 - 150), cy + 40 - i * 38, o.textScale || 0.8, o.ch.word, G, GT + 100 + i * 40,
    [...line].map((_, j) => bt(o.textAt + i * 4 + j * 0.25))));
  // done: every cell on the board fades, the well goes back up out of the view
  for (const id of Object.keys(cellG)) k.T(K.alpha(k.at(tDone), cellG[id], 0, 0.6));
  k.T(K.move(k.at(bt(o.done + 2)), G, 0, above, tGone - bt(o.done + 2), 2, 2));
  k.T(K.alpha(k.at(tGone + 0.3), G, 0, 0.3));
  return { objects: k.out, placed, plan: p, box: { cx, cy: o.cy, w, h } };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "tetris") { const p = plan({ seed: +(opt("--seed") || 3), pieces: +(opt("--pieces") || 12) });
    p.moves.forEach((m, i) => console.log(`${i + 1}. ${m.kind} at col ${m.x}, row ${m.y}${m.clear.length ? `  clears ${m.clear.length / 10} line(s)` : ""}`));
    console.log(boardText(p)); }
  else console.log("usage: node tools/arcadefx.js tetris [--seed N] [--pieces 12]");
}
module.exports = { GLYPH_W, pong, tetris, plan, boardText, SHAPES, kit, screen };
