// node tools/gridfx.js life [--cols 26 --rows 12 --gens 40 --seed 1]   (prints a Game of Life run as text, with change counts)
// node tools/gridfx.js snake [--cols 16 --rows 9 --steps 80]            (prints the snake's plan: eats, on-beat share)
// Computed showcase panels for any level (Evgeni 2026-11-30, GDLM 93 BoringAuto: "game of life is crazy i like it", a live
// equalizer, the song's waveform, a snake that plays itself and eats dots on the beat). Things nobody places by hand: each is
// worked out in code and turned into GD objects + triggers. All deco, no hitbox; every change eases (no pop-ins).
//
// The one trick behind life / snake / equalizer: a grid of cells, ONE object per cell that is ever lit (its own group), and an
// alpha trigger only where a cell CHANGES between two frames (`cells()`): a 26x12 Game of Life is ~300 objects and ~25 triggers
// a generation, not 300. Panels sit in a screen (arcadefx's glass + frame + glow) locked to the player's x for their life, so
// they stay put on screen while the level scrolls; they slide in from out of the view and slide out again.
//   life(o)     -> a generation per beat (o.every beats), seeded in the middle, poked with a glider / R-pentomino on the song's
//                  impacts (o.pokes = beats) so it never dies out; dying cells leave a short ember (alpha 0.25) one generation
//   equalizer(o)-> LED bars from the song's measured loudness (knowledge/song_notes: env bands low / mid / high / top and the
//                  Demucs stems drums / bass / vocals / other), green -> yellow -> red rows, a falling peak cap per bar
//   snake(o)    -> plays itself on a grid: a move per half beat, each dot placed an even number of moves away so it is eaten ON
//                  a beat; the head glides (move triggers), the body is cells; the frame flashes on each eat
//   waveform(o) -> the song's loudness as bars laid out in the WORLD along the player's way (bar at the x where the player is when
//                  that bit of the song plays): it scrolls by itself, no trigger; mirrored about o.cy
// Each takes o.xAt (level time -> player x), o.beat (beat -> level time), o.G0 (first free group), o.ch0 (first free colour
// channel), and returns {objects, defs (colour channels to add with scenekit.channels), groups (how many it used), info}.
// Lab: node tools/gridlab.js (all four on one flat run, for the viewer). Test: node tests/gridfx.js.
"use strict";
const K = require("./scenekit.js");
const { kit, screen } = require("./arcadefx.js");

// ---------- the frames ----------
const PAT = {
  glider: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  rpent: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
  acorn: [[1, 0], [3, 1], [0, 2], [1, 2], [4, 2], [5, 2], [6, 2]],
  lwss: [[1, 0], [4, 0], [0, 1], [0, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3]],
};
// Game of Life frames on a torus: frames[i] = Uint8Array(cols*rows), generation i. pokes: [{gen, pat, x, y}]
function lifeFrames(o) {
  const C = o.cols, R = o.rows, n = o.gens, rnd = K.rng(o.seed || 1), out = [];
  let g = new Uint8Array(C * R);
  const stamp = (pat, x0, y0, flip) => { for (const [x, y] of PAT[pat]) g[((y0 + (flip ? -y : y)) % R + R) % R * C + ((x0 + x) % C + C) % C] = 1; };
  if (o.start === "soup" || !o.start) { for (let y = 1; y < R - 1; y++) for (let x = Math.floor(C * 0.3); x < Math.floor(C * 0.7); x++) if (rnd() < (o.density ?? 0.35)) g[y * C + x] = 1; }
  else stamp(o.start, Math.floor(C / 2) - 3, Math.floor(R / 2) - 1);
  const pokes = (o.pokes || []).slice().sort((a, b) => a.gen - b.gen); let pi = 0;
  for (let i = 0; i < n; i++) {
    while (pi < pokes.length && pokes[pi].gen <= i) { const p = pokes[pi++]; stamp(p.pat || (rnd() < 0.5 ? "glider" : "rpent"), p.x ?? Math.floor(rnd() * C), p.y ?? Math.floor(rnd() * R), rnd() < 0.5); }
    // a field that has died down or settled gets a new seed (never an empty screen)
    const pop = g.reduce((a, v) => a + v, 0);
    if (pop < (o.minPop ?? Math.round(C * R * 0.06))) stamp(rnd() < 0.5 ? "rpent" : "acorn", Math.floor(rnd() * C), Math.floor(rnd() * R), false);
    out.push(g.slice());
    const nx = new Uint8Array(C * R);
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
      let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) k += g[((y + dy + R) % R) * C + (x + dx + C) % C];
      nx[y * C + x] = k === 3 || (k === 2 && g[y * C + x]) ? 1 : 0;
    }
    if (out.length >= 2 && nx.every((v, j) => v === out[out.length - 2][j])) { g = nx; stamp("glider", Math.floor(rnd() * C), Math.floor(rnd() * R), rnd() < 0.5); continue; }   // a blinking still life: poke it
    g = nx;
  }
  return out;
}
// snake: moves every step; dots placed so the eat lands on an even step (= a beat when a step is half a beat)
function snakeFrames(o) {
  const C = o.cols, R = o.rows, rnd = K.rng(o.seed || 3), n = o.steps;
  let body = [[2, Math.floor(R / 2)], [1, Math.floor(R / 2)], [0, Math.floor(R / 2)]], grow = 0;   // head first
  const free = (x, y, b) => x >= 0 && y >= 0 && x < C && y < R && !b.some(([a, c]) => a === x && c === y);
  const bfs = (from, b, goal) => {   // shortest path avoiding the body (the tail moves away, so its cell is free)
    const prev = new Map(), key = (x, y) => x + "," + y, q = [from]; prev.set(key(...from), null);
    const bb = b.slice(0, -1);
    while (q.length) { const [x, y] = q.shift(); if (goal(x, y)) { const p = []; let k = key(x, y); while (prev.get(k)) { p.unshift(k.split(",").map(Number)); k = prev.get(k); } return p; }
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const nx = x + dx, ny = y + dy; if (free(nx, ny, bb) && !prev.has(key(nx, ny))) { prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]); } } }
    return null;
  };
  const frames = [], heads = [], dots = [], eats = [];
  let dot = null, path = [], step = 0;
  const place = () => {   // a free cell whose path length makes the eat land on an even step from now
    for (let tries = 0; tries < 200; tries++) { const x = Math.floor(rnd() * C), y = Math.floor(rnd() * R); if (!free(x, y, body)) continue;
      const p = bfs(body[0], body, (a, b) => a === x && b === y); if (p && p.length >= 4 && p.length <= (o.reach || 10) && (step + p.length - 1) % 2 === 0) return { dot: [x, y], path: p }; }
    return null;
  };
  for (; step < n; step++) {
    if (!dot) { const p = place(); if (p) { dot = p.dot; path = p.path; } }
    let nxt = path.shift();
    if (!nxt || !free(nxt[0], nxt[1], body.slice(0, -1))) {   // no planned way: the longest-free neighbour, else start over
      const opts = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => [body[0][0] + dx, body[0][1] + dy]).filter(([x, y]) => free(x, y, body.slice(0, -1)));
      if (!opts.length) { body = [[2, Math.floor(R / 2)], [1, Math.floor(R / 2)], [0, Math.floor(R / 2)]]; dot = null; path = []; frames.push(null); heads.push(body[0]); dots.push(null); continue; }
      nxt = opts[Math.floor(rnd() * opts.length)]; dot = null; path = [];
    }
    body.unshift(nxt); if (grow > 0) grow--; else body.pop();
    if (dot && nxt[0] === dot[0] && nxt[1] === dot[1]) { eats.push(step); grow += o.grow ?? 2; dot = null; }
    const f = new Uint8Array(C * R); for (const [x, y] of body) f[y * C + x] = 1;
    frames.push(f); heads.push(nxt.slice()); dots.push(dot ? dot.slice() : null);
    if (body.length > (o.maxLen || Math.floor(C * R * 0.3))) body = body.slice(0, 4);   // keep it lively: it sheds its tail
  }
  return { frames, heads, dots, eats };
}
// equalizer levels per frame: for each bar a source ["env"|"stems", index], level 0..segs from the song's loudness
function eqLevels(notes, songTimes, bars, segs, range = 24) {
  const src = k => notes[k];
  const norm = bars.map(([k, i]) => { const v = src(k).db.map(r => r[i]).filter(Number.isFinite).sort((a, b) => a - b); return { hi: v[Math.floor(v.length * 0.97)], step: src(k).step }; });
  return songTimes.map(t => bars.map(([k, i], b) => {
    const s = src(k), j0 = Math.max(0, Math.floor((t - 0.12) / s.step)), j1 = Math.min(s.db.length - 1, Math.ceil((t + 0.05) / s.step));
    let m = -99; for (let j = j0; j <= j1; j++) m = Math.max(m, s.db[j][i]);
    return Math.max(0, Math.min(segs, Math.round((m - (norm[b].hi - range)) / range * segs)));
  }));
}
// total loudness (dB) at a song second, from the env bands
function loudAt(notes, t) { const e = notes.env, j = Math.max(0, Math.min(e.db.length - 1, Math.round(t / e.step))); return 10 * Math.log10(e.db[j].reduce((a, d) => a + Math.pow(10, d / 10), 0) + 1e-9); }

// ---------- the panel and the cells ----------
// a screen locked to the player's x from tIn - 0.6 to tGone; slides from `from` ("up" | "down") into place over the first beat
// span, out the same way from tOut. Returns the kit, the panel group and cellXY.
// o.bare: no screen, the cells alone (a Game of Life SKY behind the play); o.enter "fade": fades in / out in place, no slide
function panel(o, cols, rows, C, ch) {
  const k = kit(o), G = o.G0, w = cols * C, h = rows * C, fade = o.enter === "fade", off = fade ? 0 : (o.from === "down" ? -1 : 1) * (o.slide || 560);
  const tIn = o.beat(o.inB), tUp = o.beat(o.inB + (o.enterB || 4)), tOut = o.beat(o.outB), tGone = o.beat(o.outB + (o.enterB || 4));
  const cx = k.at(tIn - 0.6) + o.cx, cy = o.cy + off;
  if (!o.bare) screen(k, cx, cy, w + 10, h + 10, ch, G);
  // o.stay: it never leaves -- the level ends on it (a trigger timed past the run's end would fire AT the end: k.at clamps)
  const stay = !!o.stay;
  k.T(K.lockX(k.at(tIn - 0.6), G, stay ? 9999 : tGone - tIn + 2));
  if (fade) { k.T(K.alpha(-200, G, 0, 0)); k.T(K.alpha(k.at(tIn), G, 1, tUp - tIn)); if (!stay) k.T(K.alpha(k.at(tOut), G, 0, tGone - tOut)); }
  else { k.T(K.move(k.at(tIn), G, 0, -off, tUp - tIn, 3, 2)); if (!stay) { k.T(K.move(k.at(tOut), G, 0, off, tGone - tOut, 2, 2)); k.T(K.alpha(k.at(tGone + 0.3), G, 0, 0.3)); } }
  const cellXY = (x, y) => [cx - w / 2 + C / 2 + x * C, cy - h / 2 + C / 2 + y * C];
  const gone = (g) => { if (!stay) k.T(K.alpha(k.at(tGone - 0.2), g, 0, 0.3)); };
  return { k, G, cellXY, tIn, tUp, tOut, tGone, cx, cy, w, h, off, stay, gone };
}
// frames (Uint8Array cols*rows or null = all off) at times -> one object (or two: a tile) per cell ever lit, alpha triggers where
// a cell changes. opt: fadeIn, fadeOut, ember (alpha a dying cell keeps for one frame, 0 = none), chOf(x, y), hiOf(x, y) (a
// lighter face), size (cell drawn size), gBase (first group for the cells). Returns {groups, triggers}.
function cells(P, frames, times, cols, rows, opt) {
  const { k, cellXY } = P, used = new Map(), fin = opt.fadeIn ?? 0.12, fout = opt.fadeOut ?? 0.3, ember = opt.ember ?? 0;
  for (const f of frames) if (f) f.forEach((v, j) => { if (v && !used.has(j)) used.set(j, opt.gBase + used.size); });
  const sz = opt.size || 0;
  for (const [j, g] of used) { const x = j % cols, y = Math.floor(j / cols), [px, py] = cellXY(x, y);
    k.sq(px, py, sz, sz, opt.chOf(x, y), opt.z || "B1", 5, [P.G, g]);
    if (opt.hiOf) k.sq(px, py, sz * 0.55, sz * 0.55, opt.hiOf(x, y), opt.z || "B1", 6, [P.G, g]); }
  let trig = 0, prev = new Uint8Array(cols * rows), embers = new Set();
  // before the first frame: what frame 0 does not light is hidden from the start
  for (const [j, g] of used) if (!(frames[0] && frames[0][j])) { k.T(K.alpha(-200, g, 0, 0)); trig++; }
  if (frames[0]) prev = frames[0].slice();
  for (let i = 1; i < frames.length; i++) {
    const f = frames[i] || new Uint8Array(cols * rows), x = k.at(times[i]), nextEmb = new Set();
    for (const [j, g] of used) {
      if (f[j] && !prev[j]) { k.T(K.alpha(x, g, 1, fin)); trig++; }
      else if (!f[j] && prev[j]) { k.T(K.alpha(x, g, ember, ember ? fout * 0.5 : fout)); trig++; if (ember) nextEmb.add(j); }
      else if (!f[j] && embers.has(j)) { k.T(K.alpha(x, g, 0, fout)); trig++; }
    }
    embers = nextEmb; prev = f;
  }
  // gone: every cell fades with the panel
  return { groups: used.size, triggers: trig, used };
}

// ---------- the four panels ----------
function hsv(h, s, v) { const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); }; return [f(5), f(3), f(1)]; }
const frameDefs = (c0, hue) => ({ [c0]: { rgb: hsv(hue, 0.6, 0.06) }, [c0 + 1]: { rgb: hsv(hue, 0.7, 1) }, [c0 + 2]: { rgb: hsv(hue, 0.8, 0.5), blend: true }, [c0 + 3]: { rgb: hsv(hue, 0.4, 0.25) } });
const frameCh = c0 => ({ glass: c0, frame: c0 + 1, glow: c0 + 2, dim: c0 + 3 });

function life(o) {
  const cols = o.cols || 26, rows = o.rows || 12, C = o.cell || 18, every = o.every || 1, c0 = o.ch0, hue = o.hue ?? 150;
  const gens = Math.floor((o.outB - (o.inB + (o.enterB || 4))) / every) + 1, startB = o.inB;
  // pokes: the song's impacts, and a glider / R-pentomino every o.pokeEvery beats (default 8) so the field never settles into ash
  const pe = o.pokeEvery ?? 8, extra = []; if (pe) for (let b = startB + pe; b < o.outB; b += pe) extra.push(b);
  const pokes = (o.pokes || []).concat(extra).filter(b => b > startB).map(b => ({ gen: Math.round((b - startB) / every) }));
  const frames = lifeFrames({ cols, rows, gens, seed: o.seed, pokes, start: o.start });
  const times = frames.map((_, i) => o.beat(startB + i * every));
  const P = panel(o, cols, rows, C, frameCh(c0));
  const BANDS = 4, defs = frameDefs(c0, hue);
  for (let b = 0; b < BANDS; b++) { const v = o.bright ?? 1; defs[c0 + 4 + b] = { rgb: hsv((hue + b * 28) % 360, 0.75, 0.95 * v) }; defs[c0 + 8 + b] = { rgb: hsv((hue + b * 28) % 360, 0.35, v), blend: true }; }
  const band = x => Math.min(BANDS - 1, Math.floor(x / cols * BANDS));
  const res = cells(P, frames, times, cols, rows, { gBase: o.G0 + 1, size: C - (o.gap ?? 3), chOf: x => c0 + 4 + band(x), hiOf: x => c0 + 8 + band(x), fadeIn: 0.1, fadeOut: 0.3, ember: o.ember ?? 0.25, z: o.z });
  for (const g of res.used.values()) P.gone(g);
  // o.board (an alpha, e.g. 0.15): every cell also drawn as a faint tile, like an LED matrix's dark dots, so the panel reads
  // as a lit screen between the live cells (GDLM 93's last sky: rules.js "ending" counted the dead cells as empty view)
  let nb = 0;
  if (o.board) { const GB = o.G0 + 1 + res.groups, sz = C - (o.gap ?? 3);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const [px, py] = P.cellXY(x, y); P.k.sq(px, py, sz, sz, c0 + 4 + band(x), o.z || "B1", 2, [P.G, GB]); }
    P.k.T(K.alpha(-200, GB, o.board, 0)); P.gone(GB); nb = 1; }
  const pops = frames.map(f => f.reduce((a, v) => a + v, 0));
  return { objects: P.k.out, defs, groups: 1 + res.groups + nb, info: { gens: frames.length, cells: res.groups, triggers: res.triggers, popMin: Math.min(...pops), popMax: Math.max(...pops), objects: P.k.out.length } };
}

function snake(o) {
  const cols = o.cols || 16, rows = o.rows || 9, C = o.cell || 22, c0 = o.ch0, hue = o.hue ?? 95, half = o.stepB || 0.5;
  const first = o.inB + (o.enterB || 4), steps = Math.floor((o.outB - first) / half);
  const S = snakeFrames({ cols, rows, steps, seed: o.seed, grow: o.grow });
  const times = S.frames.map((_, i) => o.beat(first + i * half));
  const P = panel(o, cols, rows, C, frameCh(c0)), k = P.k, defs = frameDefs(c0, hue);
  defs[c0 + 4] = { rgb: hsv(hue, 0.8, 0.85) }; defs[c0 + 5] = { rgb: hsv(hue, 0.3, 1) }; defs[c0 + 6] = { rgb: hsv((hue + 210) % 360, 0.75, 1) }; defs[c0 + 7] = { rgb: [255, 255, 255] };
  const res = cells(P, S.frames, times, cols, rows, { gBase: o.G0 + 3, size: C - 4, chOf: () => c0 + 4, fadeIn: 0.06, fadeOut: 0.12 });
  // the head: one bright tile gliding a cell per step
  const GH = o.G0 + 1, GD = o.G0 + 2;
  let [hx, hy] = S.heads[0], [px, py] = P.cellXY(hx, hy);
  k.sq(px, py, C - 2, C - 2, c0 + 5, "B1", 7, [P.G, GH]);
  for (let i = 1; i < S.heads.length; i++) { const [x, y] = S.heads[i]; if (!S.frames[i]) continue;
    const dx = (x - hx) * C, dy = (y - hy) * C; if (dx || dy) k.T(K.move(k.at(times[i] - (times[i] - times[i - 1]) * 0.9), GH, dx, dy, (times[i] - times[i - 1]) * 0.85, 0)); hx = x; hy = y; }
  // the dot: hidden, moved to its spot, faded in; eaten = faded out with a flash of the frame
  const d0 = S.dots.find(Boolean) || [cols - 2, 1]; let [dx0, dy0] = d0; [px, py] = P.cellXY(dx0, dy0);
  k.sq(px, py, C * 0.7, C * 0.7, c0 + 6, "B1", 8, [P.G, GD]);
  k.sq(px, py, C * 0.3, C * 0.3, c0 + 7, "B1", 9, [P.G, GD]);
  let cur = d0;
  for (let i = 1; i < S.dots.length; i++) { const d = S.dots[i];
    if (S.eats.includes(i)) { k.T(K.alpha(k.at(times[i]), GD, 0, 0.08)); k.T(K.pulse(k.at(times[i]), c0 + 1, [255, 255, 255], 0, 0.05, 0.35)); cur = null; }
    if (d && (!cur || d[0] !== cur[0] || d[1] !== cur[1])) { const t = times[i] + 0.1; k.T(K.move(k.at(t), GD, (d[0] - dx0) * C, (d[1] - dy0) * C, 0, 0)); k.T(K.alpha(k.at(t + 0.02), GD, 1, 0.25)); dx0 = d[0]; dy0 = d[1]; cur = d; } }
  for (const g of [...res.used.values(), GH, GD]) P.gone(g);
  const onBeat = S.eats.filter(i => ((i * half) % 1) === 0).length;
  return { objects: k.out, defs, groups: 3 + res.groups, info: { steps: S.frames.length, eats: S.eats.length, onBeat, cells: res.groups, triggers: res.triggers, objects: k.out.length } };
}

function equalizer(o) {
  const bars = o.bars || [["env", 0], ["stems", 1], ["stems", 0], ["env", 1], ["stems", 2], ["stems", 3], ["env", 2], ["env", 3]];
  const segs = o.segs || 10, C = o.cell || 16, barW = o.barW || 3, cols = bars.length * barW, c0 = o.ch0, hue = o.hue ?? 200, every = o.stepB || 0.5;
  const first = o.inB, n = Math.floor((o.outB - first) / every) + 1;
  const times = Array.from({ length: n }, (_, i) => o.beat(first + i * every));
  const lv = eqLevels(o.notes, times.map(t => t + o.offset), bars, segs, o.range || 24);
  // frames: a bar of `barW - 1` cells wide (a gap column between bars), lit up to its level
  const frames = lv.map(L => { const f = new Uint8Array(cols * segs); L.forEach((l, b) => { for (let y = 0; y < l; y++) for (let x = 0; x < barW - 1; x++) f[y * cols + b * barW + x] = 1; }); return f; });
  const P = panel(o, cols, segs, C, frameCh(c0)), k = P.k, defs = frameDefs(c0, hue);
  const rowCh = y => c0 + 4 + (y >= segs * 0.8 ? 2 : y >= segs * 0.55 ? 1 : 0);
  defs[c0 + 4] = { rgb: hsv(o.lowHue ?? 140, 0.8, 0.95) }; defs[c0 + 5] = { rgb: hsv(o.midHue ?? 50, 0.85, 1) }; defs[c0 + 6] = { rgb: hsv(o.topHue ?? 355, 0.8, 1) }; defs[c0 + 7] = { rgb: [255, 255, 255] };
  const res = cells(P, frames, times, cols, segs, { gBase: o.G0 + 1 + bars.length, size: C - 4, chOf: (x, y) => rowCh(y), fadeIn: 0.04, fadeOut: 0.18 });
  // peak caps: a thin white bar per band that jumps up with the level and falls back a segment per frame
  bars.forEach((_, b) => { const g = o.G0 + 1 + b, [x0] = P.cellXY(b * barW, 0), [x1] = P.cellXY(b * barW + barW - 2, 0), [, y0] = P.cellXY(0, 0);
    k.sq((x0 + x1) / 2, y0 - C / 2 + 2, (barW - 1) * C - 4, 4, c0 + 7, "B1", 7, [P.G, g]);
    let peak = 0;
    lv.forEach((L, i) => { const np = Math.max(L[b], peak - 1); if (np !== peak) { const up = np > peak; k.T(K.move(k.at(times[i]), g, 0, (np - peak) * C, up ? 0.05 : (times[1] - times[0]) * 0.9, up ? 0 : 1)); peak = np; } }); });
  for (const g of res.used.values()) P.gone(g);
  return { objects: k.out, defs, groups: 1 + bars.length + res.groups, info: { frames: n, cells: res.groups, triggers: res.triggers, objects: k.out.length, meanLevel: +(lv.flat().reduce((a, v) => a + v, 0) / (lv.length * bars.length)).toFixed(1) } };
}

function waveform(o) {
  // bars every o.dx units of the player's way from t0 to t1 (level seconds); height from the song's loudness there
  const c0 = o.ch0, dx = o.dx || 12, h = o.h || 60, floorDb = o.floorDb ?? -30, k = kit(o), defs = { [c0]: { rgb: o.rgb || [40, 120, 170], blend: true }, [c0 + 1]: { rgb: o.rgb2 || [200, 240, 255], blend: true } };
  const x0 = o.xAt(o.t0), x1 = o.xAt(o.t1), xs = []; for (let x = x0; x < x1; x += dx) xs.push(x);
  const tOf = x => { let lo = o.t0, hi = o.t1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (o.xAt(m) < x) lo = m; else hi = m; } return lo; };
  // mapped between the stretch's own quiet (p5) and loud (p98) ends, curved so loud moments stand out (v4 lab: mapped from the
  // top down 30 dB nearly every bar was full height)
  const db = xs.map(x => loudAt(o.notes, tOf(x) + o.offset)), so = db.slice().sort((a, b) => a - b), lo = so[Math.floor(so.length * 0.05)], hi = so[Math.floor(so.length * 0.98)];
  const G = o.G0;
  xs.forEach((x, i) => { const v = Math.max(0, Math.min(1, (db[i] - lo) / Math.max(1, hi - lo))), hh = Math.max(4, (0.12 + 0.88 * Math.pow(v, 1.6)) * h * 2);
    k.sq(x, o.cy, dx * 0.5, hh, c0, o.z || "B3", 0, [G]);
    if (v > 0.85) k.sq(x, o.cy, dx * 0.22, hh * 0.85, c0 + 1, o.z || "B3", 1, [G]); });
  return { objects: k.out, defs, groups: 1, info: { bars: xs.length, objects: k.out.length } };
}

module.exports = { lifeFrames, snakeFrames, eqLevels, loudAt, life, snake, equalizer, waveform, cells, panel, PAT, hsv };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? +a[i + 1] : d; };
  if (a[0] === "life") { const cols = opt("--cols", 26), rows = opt("--rows", 12), F = lifeFrames({ cols, rows, gens: opt("--gens", 40), seed: opt("--seed", 1), pokes: [{ gen: 12 }, { gen: 24 }] });
    let ch = 0; F.forEach((f, i) => { if (i) ch += f.reduce((s, v, j) => s + (v !== F[i - 1][j]), 0); });
    console.log(`${F.length} generations, population ${Math.min(...F.map(f => f.reduce((s, v) => s + v, 0)))}..${Math.max(...F.map(f => f.reduce((s, v) => s + v, 0)))}, ${(ch / (F.length - 1)).toFixed(1)} changes a generation`);
    for (const i of [0, Math.floor(F.length / 2), F.length - 1]) { console.log("gen " + i); for (let y = rows - 1; y >= 0; y--) console.log([...F[i].slice(y * cols, y * cols + cols)].map(v => v ? "#" : ".").join("")); } }
  else if (a[0] === "snake") { const S = snakeFrames({ cols: opt("--cols", 16), rows: opt("--rows", 9), steps: opt("--steps", 80), seed: opt("--seed", 3) });
    console.log(`${S.frames.length} steps, ${S.eats.length} eats, on a beat (even step): ${S.eats.filter(i => i % 2 === 0).length}`); }
  else console.log("usage: node tools/gridfx.js life | snake [options]");
}
