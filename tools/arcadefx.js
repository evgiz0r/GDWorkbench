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
// a framed plate for words (T3 plate + lib/plateframe.js frame on T3, words go on T4 over it): never a bare rectangle
function plate(k, x, y, w, h, ch, groups) {
  const PFR = require("../lib/plateframe.js");
  k.sq(x, y, w, h, ch.glass, "T3", 2, groups);
  for (const q of PFR.frame({ x, y, w, h, light: ch.frame, dark: ch.dim || ch.frame, line: ch.frame, layer: 9, zo: 3,
    make: (id, fx, fy, op) => K.obj(id, fx, fy, { ch: op.ch, ch2: op.ch, sx: op.sx, sy: op.sy, rot: op.rot, z: op.layer, zo: op.zo, groups }) })) k.out.push(q);
}
// typed: one letter at a time on the beats (each letter its own text object and group, faded in)
// one letter's advance at scale 1 in GD's big font (units; capitals ~ 25, an I or punctuation about half, M / W wider)
// lowercase ~0.8 of a capital (i, l, j, t narrower), as tools/signature.js spaces its mixed-case lines
const GLYPH_W = c => (c === "I" || c === "!" || c === "." || c === "," || c === "'" || c === "i" || c === "l" || c === "j" ? 0.5 : c === " " ? 0.6 : c === "M" || c === "W" ? 1.2 : c === "m" || c === "w" ? 1 : c === "t" || c === "f" || c === "r" ? 0.6 : c >= "a" && c <= "z" ? 0.8 : 1) * 25;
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
  // the net: a dashed line, behind the play (B2, over the glass) and stopped under the word and the score plate (v7, Evgeni
  // 2026-11-30: "the R in boring is cut" -- the net ran on B1 through the word, and a block on a text's layer covers it in GD)
  const netTop = o.score !== false ? h / 2 - 34 - ((o.score || {}).below ?? 62) - (30 * ((o.score || {}).scale || 1.4) + 16) / 2 - 10 : h / 2 - 34 - 26;
  for (let y = -h / 2 + 15; y + 8 < netTop; y += 30) k.sq(cx, cy + y, 4, 16, o.ch.dim, "B2", 3, [G]);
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
  // the point (Evgeni 2026-11-30: "the scoring in the pong make no sense, we gain point without winning a point ... starts from
  // 66-0 and we score one more"): the rally runs to the last beats, ends on a shot to the right, and the right paddle misses it
  const scoring = o.score !== false, room = scoring ? 6 : 2;        // scoring: keep room for one more shot and the miss
  while (bt(b + room) <= tOut || (scoring && side < 0 && bt(b + 4) <= tOut)) {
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
  let tPoint = null;
  if (scoring && side > 0 && bt(b + 2) <= tOut + 1e-6) {
    // the miss: the ball flies past the right paddle to the glass's edge, the paddle reaches the wrong way, the ball fades
    const ex = w / 2 - 8, ey = Math.round((by > 0 ? -1 : 1) * (half - 18)), t = bt(b), t2 = bt(b + 2);
    k.T(K.move(k.at(t), GB, ex - bx, ey - by, t2 - t, 0));
    const wrong = Math.max(-half + ph / 2, Math.min(half - ph / 2, -ey)), wait = bt(b + 0.8);
    k.T(K.move(k.at(wait), GR, 0, wrong - rY, bt(b + 1.9) - wait, 1, 2)); rY = wrong;
    k.T(K.alpha(k.at(t2), GB, 0, 0.15));
    tPoint = t2;
  }
  // the word, typed on the beats from `play`
  const word = o.word || "BORING";
  typed(k, word, cx, cy + h / 2 - 34, o.wordScale || 1.25, o.ch.word, G, GW, [...word].map((_, i) => bt(o.play + i * 0.5)));
  // the score (Evgeni 2026-11-30): "67 - 0", but earned: it shows 66 - 0 from `play` and the left side's point is the one
  // rally the right paddle misses (tPoint above). A small plate over the play (T3), digits on T4 (the sign rule: never under a
  // block). One text object per ones digit shown (6 and 7), swapped by alpha on the point, with a white flash of the frame.
  if (o.score !== false) {
    const S = o.score || {}, to = S.to ?? 67, sc = S.scale || 1.4, gw = 25 * sc, sy = cy + h / 2 - 34 - (S.below ?? 62);
    const GS = G + 30, from = to - 1, xO = cx - gw * 1.1, xT = xO - gw, plateW = gw * 5.6, plateH = 30 * sc + 10;
    k.sq(cx, sy, plateW + 6, plateH + 6, o.ch.frame, "T3", 1, [G]); k.sq(cx, sy, plateW, plateH, o.ch.glass, "T3", 2, [G]);
    k.text("-", cx, sy, sc, o.ch.word, "T4", 3, [G]); k.text(String(S.right ?? 0), cx + gw * 1.1, sy, sc, o.ch.word, "T4", 3, [G]);
    const tn = Math.floor(from / 10), tn2 = Math.floor(to / 10);
    if (tn) k.text(String(tn), xT, sy, sc, o.ch.word, "T4", 3, [G, GS]);
    k.text(String(from % 10), xO, sy, sc, o.ch.word, "T4", 3, [G, GS + 1]);
    k.text(String(to % 10), xO, sy, sc, o.ch.word, "T4", 3, [G, GS + 2]); k.T(K.alpha(-200, GS + 2, 0, 0));
    if (tn2 !== tn) { k.text(String(tn2), xT, sy, sc, o.ch.word, "T4", 3, [G, GS + 3]); k.T(K.alpha(-200, GS + 3, 0, 0)); }
    const x = k.at(tPoint ?? bt(o.out - 1));
    k.T(K.alpha(x, GS + 1, 0, 0)); k.T(K.alpha(x, GS + 2, 1, 0));
    if (tn2 !== tn) { k.T(K.alpha(x, GS, 0, 0)); k.T(K.alpha(x, GS + 3, 1, 0)); }
    k.T(K.pulse(x, o.ch.frame, [255, 255, 255], 0, 0.05, 0.6));
    if (rgb.L && o.ch.word) k.T(K.pulse(x, o.ch.word, rgb.L, 0, 0.05, 0.8));
  }
  // the players' names over their sides (Evgeni 2026-11-30, v8: "in the pong , left is messi and the right is ronaldo"):
  // text only, top corners of the glass on T4 (never under a block), inside the paddles' reach so nothing covers them
  if (o.names) {
    const ns = o.nameScale || 0.95, ny = cy + h / 2 - 34;
    o.names.forEach((nm, i) => { if (!nm) return;
      const wN = [...nm].reduce((a2, c) => a2 + GLYPH_W(c), 0) * ns, side = i ? 1 : -1;
      const nx = cx + side * (px - 34 - wN / 2);
      plate(k, nx, ny, wN + 20, 30 * ns + 10, o.ch, [G]);
      k.text(nm, nx, ny, ns, i ? (o.ch.nameR || cR) : (o.ch.nameL || cL), "T4", 6, [G]);
    });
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
// a planned game that ends on a tetris with the well empty (Evgeni 2026-11-30: "it feels triggering that we leave without
// emptying ... ends on a bit where all 4 rows do a bang"): the bottom 4 rows filled except one well column, piece by piece
// (each one dropped straight down onto what is there, never under an overhang, never clearing a line early), then an I
// dropped into the well clears all 4 at once. A seeded search: the lowest, leftmost empty cell is covered first.
// -> [{kind, cs (cells relative), x, y}] or null
function perfectScript(cols, seed, fill = 4) {
  const r = K.rng(seed || 5), well = Math.floor(r() * cols), kinds = Object.keys(SHAPES).filter(k => k !== "I" || r() < 0.6);
  const grid = Array.from({ length: fill }, () => Array(cols).fill(false));
  for (let y = 0; y < fill; y++) grid[y][well] = true;            // the well column is kept free (marked filled while searching)
  const out = [];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const opts = []; for (const k of Object.keys(SHAPES)) rotations(SHAPES[k]).forEach(cs => opts.push({ kind: k, cs }));
  let tries = 0;
  const dfs = () => {
    if (++tries > 20000) return false;
    let fy = -1, fx = -1;
    for (let y = 0; y < fill && fy < 0; y++) for (let x = 0; x < cols; x++) if (!grid[y][x]) { fy = y; fx = x; break; }
    if (fy < 0) return true;
    for (const o of shuffle(opts.slice())) {
      if (o.kind === "I" && !kinds.includes("I")) continue;
      // anchor: the piece's lowest-leftmost cell on (fx, fy)
      const a = o.cs.slice().sort((p, q) => p[1] - q[1] || p[0] - q[0])[0], x0 = fx - a[0], y0 = fy - a[1];
      const cells = o.cs.map(([u, v]) => [x0 + u, y0 + v]);
      if (!cells.every(([x, y]) => x >= 0 && x < cols && y >= 0 && y < fill && !grid[y][x])) continue;
      // falls straight down: nothing filled above any of its cells, and it rests (a cell on the floor or on a filled cell)
      const mine = (x, y) => cells.some(c => c[0] === x && c[1] === y);
      if (!cells.every(([x, y]) => { for (let yy = y + 1; yy < fill; yy++) if (grid[yy][x] && !mine(x, yy)) return false; return true; })) continue;
      if (!cells.some(([x, y]) => y === 0 || (grid[y - 1][x] && !mine(x, y - 1)))) continue;
      cells.forEach(([x, y]) => grid[y][x] = true);
      out.push({ kind: o.kind, cs: o.cs, x: x0, y: y0 });
      if (dfs()) return true;
      out.pop(); cells.forEach(([x, y]) => grid[y][x] = false);
    }
    return false;
  };
  if (!dfs()) return null;
  out.push({ kind: "I", cs: [[0, 0], [0, 1], [0, 2], [0, 3]], x: well, y: 0 });
  return out;
}
// a greedy player over a cols x rows well: each piece put where the board scores best (lines, then low, few holes)
function plan(o) {
  const cols = o.cols || 10, rows = o.rows || 9, r = K.rng(o.seed || 3), bag = [];
  const board = Array.from({ length: rows + 4 }, () => Array(cols).fill(null));
  const fits = (cs, x, y) => cs.every(([a, b]) => x + a >= 0 && x + a < cols && y + b >= 0 && !board[y + b][x + a]);
  const moves = [];
  let id = 0;
  const script = o.script;
  for (let n = 0; n < (script ? script.length : (o.pieces || 12)); n++) {
    if (script) { const sp = script[n], kind = sp.kind;
      const cells = sp.cs.map(([a, b]) => ({ id: id++, x: sp.x + a, y: sp.y + b }));
      cells.forEach(c => board[c.y][c.x] = Object.assign({}, c));
      const full = []; for (let yy = 0; yy < rows; yy++) if (board[yy].every(Boolean)) full.push(yy);
      const gone = full.flatMap(yy => board[yy]);
      if (full.length) for (const yy of full.slice().reverse()) { board.splice(yy, 1); board.push(Array(cols).fill(null)); }
      moves.push({ kind, cells, x: sp.x, y: sp.y, clear: gone.map(c => c.id), drops: [] }); continue; }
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
  const step0 = (bt(1) - bt(0)) / 2;
  const nMax = Math.floor((tDone - bt(o.play)) / (step0 * (rows + 3))) + 2;
  // o.perfect (a seed, or true): the planned game that ends on a 4-line clear with the well empty, its bang on a bar
  const script = o.perfect != null && o.perfect !== false ? perfectScript(cols, o.perfect === true ? (o.seed || 5) : o.perfect) : null;
  const p = script ? plan({ cols, rows, script }) : plan({ cols, rows, seed: o.seed, pieces: Math.max(4, nMax) });
  const cellXY = (x, y) => [cx - w / 2 + C / 2 + x * C, cy - h / 2 + C / 2 + y * C];
  const spawnRow = rows + 2, spawnCol = Math.floor(cols / 2) - 1;
  let t = bt(o.play), placed = 0, tBang = null, stop = false;
  // the planned game speeds up to the bang: rows at a half beat, then a quarter beat for the last pieces
  // v7 (Evgeni 2026-11-30: "the tetris pops up too early and pieces fall only after a while"): the first pieces fall slower
  // (up to a row a beat) so the game fills the time from `play` to the bang -- pieces fall as soon as the well is down
  let slowF = 1;
  const stepOf = i => script && i >= Math.floor(p.moves.length * 0.4) ? step0 / 2 : step0 * slowF;
  if (script) {
    // the landing of the last piece on a bar (counted from `from`), as late as leaves room for the bang before `done`
    const landOf = () => { let land = 0; p.moves.forEach((m, i) => { const st = stepOf(i); land += (spawnRow - m.y) * st + st; if (i < p.moves.length - 1 && m.clear.length) land += st * 2.5; }); return land - stepOf(p.moves.length - 1); };   // to the last landing
    let B = o.bangAt ?? o.done - 2; if (o.bangAt == null) while ((B - o.from) % 4) B--;
    let land = landOf();
    while (B > o.play && bt(B) - land < bt(o.play)) B -= 4;
    const fast = (() => { slowF = 0; const v = landOf(); slowF = 1; return v; })(), slow = land - fast;
    if (slow > 0) slowF = Math.max(1, Math.min(o.slowMax || 2, (bt(B) - bt(o.play) - fast) / slow));
    land = landOf();
    if (bt(B) - land >= bt(o.play)) t = bt(B) - land;
  }
  const tFirst = t;
  const cellG = {};
  p.moves.forEach((m, mi) => { if (stop) return;
    const step = stepOf(mi);
    const fall = spawnRow - m.y, end = t + fall * step;
    if (end > tDone - step) { stop = true; return; }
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
    t = end + step;                                               // it lands; a half beat to lock (the bang lands with it)
    if (m.clear.length >= 4 * cols) {
      // the bang: the board flashes white, the frame and glow blaze, the rows go one after another from the bottom
      tBang = t - step;
      for (const ch of new Set([...Object.values(o.ch.piece), ...Object.values(o.ch.pieceHi || {})])) k.T(K.pulse(k.at(tBang), ch, [255, 255, 255], 0.02, 0.1, 0.5));
      k.T(K.pulse(k.at(tBang), o.ch.frame, [255, 255, 255], 0, 0.15, 1.2)); if (o.ch.glow) k.T(K.pulse(k.at(tBang), o.ch.glow, [255, 255, 255], 0, 0.15, 1.6));
      const cy0 = {}; for (const c of [...p.moves.flatMap(q => q.cells)]) cy0[c.id] = c.y;
      for (const id of m.clear) k.T(K.alpha(k.at(tBang + 0.12 + (cy0[id] || 0) * step * 0.35), cellG[id], 0, step * 1.2));
      t += step * 2.5;
    } else if (m.clear.length) {
      for (const id of m.clear) k.T(K.alpha(k.at(t), cellG[id], 0, step * 1.4));
      (k._clears = k._clears || []).push({ t, n: m.clear.length / cols });
      for (const d of m.drops) k.T(K.move(k.at(t + step * 1.5), cellG[d.id], 0, -d.by * C, step * 0.8, 3, 2));
      t += step * 2.5;
    }
    placed++;
  });
  // the question, typed beside the well
  if (o.text) o.text.forEach((line, i) => typed(k, line, cx + (o.textX || -w / 2 - 150), cy + 40 - i * 38, o.textScale || 0.8, o.ch.word, G, GT + 100 + i * 40,
    [...line].map((_, j) => bt(o.textAt + i * 4 + j * 0.25))));
  // the score (Evgeni 2026-11-30, v8: "in the tetris , we see a score. and when the rows explode , the score goes to a number
  // that keeps going while it all dissapears"): a framed plate beside the well (T3, digits T4: never under a block). It
  // counts the lines as they clear, then from the bang it runs up and up, faster and faster, while the board fades and the
  // well leaves -- one text object per value, each shown for its moment by alpha
  if (o.score) {
    const S = o.score, sc = S.scale || 1, sx = cx + (S.x ?? (w / 2 + 160)), sy = cy + (S.y ?? 40), pw = S.w || 25 * sc * 8 + 30, ph2 = 30 * sc * 2 + 18;
    plate(k, sx, sy, pw, ph2, o.ch, [G]);
    k.text("SCORE", sx, sy + 30 * sc * 0.5 + 1, sc * 0.95, o.ch.word, "T4", 6, [G]);
    const GS = GC0 + 600, vy = sy - 30 * sc * 0.5 - 1, vals = [];
    // the lines: 100 a line, a little more for doubles
    let v = 0; vals.push([tFirst, 0]);
      // the times of the clears, as the game above placed them
    // + every move the auto makes while the score shows (Evgeni 2026-11-30, v9: "once the score appears. lets add +200 points
    // to every jump/beat we do"): `S.jumps` = the player's take-offs, flips and portal changes in level seconds
    const r0 = tBang ?? tDone, per = S.per ?? 200;
    const evs = [...(k._clears || []).map(c => ({ t: c.t, add: c.n >= 4 ? 0 : c.n * 100 + (c.n > 1 ? 50 : 0) })),
      ...(S.jumps || []).filter(t => t > tFirst + 0.05 && t < r0).map(t => ({ t, add: per, jump: true }))].sort((a, b) => a.t - b.t);
    for (const e of evs) { v += e.add; if (vals.length && Math.abs(vals[vals.length - 1][0] - e.t) < 1e-3) vals[vals.length - 1][1] = v; else vals.push([e.t, v]); }
    // a "+200" pops up over the plate on each move: 4 copies taking turns, each rising and fading
    const pops = evs.filter(e => e.jump), GP = GC0 + 590, NP = 4;
    if (pops.length) for (let j = 0; j < NP; j++) {
      const g = GP + j; k.text("+" + per, sx + pw / 2 - 30 * sc, sy + ph2 / 2 + 16, sc * 0.95, o.ch.word, "T4", 7, [G, g]);
      k.T(K.alpha(-200, g, 0, 0));
      pops.forEach((e, i) => { if (i % NP !== j) return;
        k.T(K.alpha(k.at(e.t), g, 1, 0)); k.T(K.move(k.at(e.t), g, 0, 24, 0.45, 2, 2));
        k.T(K.alpha(k.at(e.t + 0.15), g, 0, 0.3)); k.T(K.move(k.at(e.t + 0.47), g, 0, -24, 0, 0, 2)); });
    }
    // the run-up: from the bang to after the well is gone, each step quicker and bigger
    const r1 = tGone + (S.tail ?? 1.2), nSteps = S.steps || 44;
    for (let i = 1; i <= nSteps; i++) {
      const f = i / nSteps, ti = r0 + 0.1 + (r1 - r0 - 0.1) * Math.pow((i - 1) / (nSteps - 1), 0.6);
      v = Math.round(Math.max(v + 37, (S.to || 9999999) * Math.pow(f, 3.2)) / 7) * 7 + (i % 10);
      vals.push([ti, v]);
    }
    vals.forEach(([ti, val], i) => {
      const g = GS + i, next = vals[i + 1];
      k.text(String(val), sx, vy, sc, o.ch.word, "T4", 6, [G, g]);
      k.T(K.alpha(-200, g, 0, 0)); k.T(K.alpha(k.at(ti), g, 1, 0));
      if (next) k.T(K.alpha(k.at(next[0]), g, 0, 0));
    });
    // the plate itself lingers a moment after the well: the last number stays on the frame's flash
    if (S.flash !== false) for (let i = 0; i < 6; i++) k.T(K.pulse(k.at(r0 + i * (r1 - r0) / 6), o.ch.frame, [255, 255, 255], 0, 0.05, 0.25));
    k._scoreVals = vals.length;
  }
  // done: every cell on the board fades, the well goes back up out of the view
  for (const id of Object.keys(cellG)) k.T(K.alpha(k.at(tDone), cellG[id], 0, 0.6));
  k.T(K.move(k.at(bt(o.done + 2)), G, 0, above, tGone - bt(o.done + 2), 2, 2));
  k.T(K.alpha(k.at(tGone + 0.3), G, 0, 0.3));
  return { objects: k.out, placed, plan: p, bang: tBang, down: tDown, first: tFirst, slow: slowF, empty: script ? p.board.every(row => row.every(c => !c)) : false, box: { cx, cy: o.cy, w, h } };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "tetris") { const p = plan({ seed: +(opt("--seed") || 3), pieces: +(opt("--pieces") || 12) });
    p.moves.forEach((m, i) => console.log(`${i + 1}. ${m.kind} at col ${m.x}, row ${m.y}${m.clear.length ? `  clears ${m.clear.length / 10} line(s)` : ""}`));
    console.log(boardText(p)); }
  else console.log("usage: node tools/arcadefx.js tetris [--seed N] [--pieces 12]");
}
module.exports = { GLYPH_W, pong, tetris, plan, perfectScript, boardText, SHAPES, kit, screen };
