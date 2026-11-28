// tools/blockfx.js -- the BLOCK LIGHT STYLES shared by the catalogue's theme cards (tools/designs_tab.js) and its Effects tab
// (tools/fxtab_page.js): window.BlockFX = {FXS, fxPal, BANDS, flow}. Browser only; tools/designs.js page() and tools/fxtab.js
// put it in front of designs.js and fxtab.js. One copy, so a style tuned for a theme is the one rated in the Effects tab.
(function () {
"use strict";
// ANIMATION STYLES of the theme cards (Evgeni 2026-11-27: "lets think of some other effects, and obviously we can control
// the number of colors - some rotating movement - some pulsing effects in the cube - smaller/arbitrary slice than a single
// block * going up and down * beats with the song or when the player has to jump (as some kind of an indicator)").
// Every style lights the scene's play blocks (designs.js cellsOf; slopes as their triangle) in the theme's own colours
// (designs.js fxColsOf), with N colours from the card's colour picker. A style is light(cell, F) -> [alpha, colour
// index] or a list of sub-pieces; F = the frame: b (beats), ph (phase in the beat), N, the screen centre, the player,
// the last press. In a level each maps to colour channels + colour / pulse triggers on the beats (EFFECTS.md).
const BANDS = (v, N) => ((Math.floor(v) % N) + N) % N;
const flow = (v, b, N) => { const n = Math.floor(b), ph = b - n, band = BANDS(v, N), lit = ((n - band) % N + N) % N;
  return [lit === 0 ? 0.6 * (1 - ph * 0.6) : lit === 1 ? 0.2 * (1 - ph) : 0, band]; };
// a small integer hash, so columns and pieces differ without a random source (the same every frame)
const hash = n => { let h = (Math.floor(n) * 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
const FXS = {
  static: { name: "static" },
  // NINE CIRCLES (Evgeni: "when our structure has 4 channels and it does 'waves', not the background"): diagonal bands
  // (column + row), a band every half beat, faster than the player ("original vibe was ... diagonal")
  // MORE COLOURS = THINNER SLICES (Evgeni 2026-11-27: "when we mean 8 colors, we want the slices smaller. not just
  // increasing the number of colors"): one turn of the pattern keeps its length, so N colours make bands 8 / N columns
  // wide, and a "fine" style cuts each block into strips (N / 4 of them) so a band can be thinner than a block
  // "nine" is the key (saved choices and ratings use it); Evgeni 2026-11-28: "lets not call it nine, lets call it moving colors"
  nine: { name: "moving colors", fine: true, light: ([x, y, col], F) => flow((col + Math.round(y / 22.5)) * F.N / 8, F.b * 2, F.N) },
  nineAlong: { name: "moving colors, along", fine: true, light: ([x, y, col], F) => flow(col * F.N / 8, F.b, F.N) },
  // ROTATING (Evgeni 2026-11-27: "should be many small rotating structures not 1"): the scene cut into 4 x 4 block
  // tiles, each a little wheel turning round its own centre, neighbours turning the other way
  rotate: { name: "rotating", fine: true, light: ([x, y], F) => { const T = 90, i = Math.floor(x / T), j = Math.floor(y / T), dir = (i + j) % 2 ? 1 : -1;
    const a = Math.atan2(y - (j + 0.5) * T, x - (i + 0.5) * T) / (2 * Math.PI) + 0.5;
    return flow(a * F.N + (i + j) * 0.5, F.b * 2 * dir, F.N); } },
  // PULSE: each block's light grows from its centre on the beat and fades, the colour moving on a beat
  // NOT FLASHY (Evgeni 2026-11-28: "the pulsing a bit too flashy"): one slow breath over 2 beats, eased both ways, lower
  pulse: { name: "pulse in the blocks", light: ([x, y, col], F) => { const p = (F.b / 2) % 1, e = 0.5 - 0.5 * Math.cos(p * 2 * Math.PI);
    return { a: 0.08 + 0.3 * e, ci: BANDS(Math.floor(F.b / 2) + col / 3, F.N), scale: 0.45 + 0.55 * e }; } },
  // SLICES: every block cut in 3 strips, the diagonal flow running strip by strip (finer than a block)
  // SLICES: thin strips, every strip its own colour of the palette in order, the colours drifting one strip every two beats
  // with a soft glow wave over them (Evgeni 2026-11-27: "slices is a bit too flashy movement, need slower or more slices
  // and more colors": it stepped 2K strips a beat with on/off flashes; now 2 strips per colour, a slow drift, no flashes)
  // MOVING (Evgeni 2026-11-28: "there are slices but they are not moving"): the strips' colours now slide one strip every
  // half beat (smooth: each strip blends into the next colour, no on/off flash), and a bright glow band sweeps along the
  // ground about 2 blocks a beat, so the motion reads at a glance
  slices: { name: "slices", light: ([x, y, col], F) => { const K = Math.max(6, F.N * 2), s = F.b * 2;
    return Array.from({ length: K }, (_, k) => { const pos = col * K + k + Math.round(y / 22.5) * 2, w = 0.5 + 0.5 * Math.sin((pos / K - F.b * 2) * Math.PI * 2 / 6);
      return { a: 0.12 + 0.38 * Math.pow(w, 3), ci: BANDS((pos + s) / 2, F.N), part: [k / K, 1 / K] }; }); } },
  // TETRIS (was "up and down"; Evgeni 2026-11-28: "i would call it tetris, make it a bit higher and different pieces fall"):
  // pieces of light 1-3 blocks wide fall from high above, a row each eighth of a beat, land and fade, each its own colour,
  // shape and start; the key stays "updown" (saved choices and ratings)
  updown: { name: "tetris", light: ([x, y, col], F) => { const row = 13 - y / 22.5, H = 9, w = 1 + (hash(Math.floor(col / 3)) % 3), grp = Math.floor(col / w);
    const per = 6 + hash(grp * 7 + 1) % 4, off = hash(grp * 13 + 5) % per, cyc = Math.floor((F.b + off) / per), t = ((F.b + off) % per) / per * 4;   // fall over 4 beats of the cycle
    const k = hash(grp * 31 + cyc), tall = 1 + k % 2, h = Math.max(0, H - t * H * 1.6), land = t * H * 1.6 >= H, fade = land ? Math.max(0, 1 - (t - H / (H * 1.6)) * 0.8) : 1;
    return [row >= h - 0.5 && row < h + tall - 0.5 ? 0.5 * fade : 0, BANDS(k, F.N)]; } },
  // COLUMNS UP AND DOWN (Evgeni 2026-11-28: "up and down i imagined in each column, the lights go up and down (like one the
  // background squares effects)"): every column a bar of light rising and falling on its own slow wave, a cap on top
  columns: { name: "columns up and down", light: ([x, y, col], F) => { const row = 13 - y / 22.5, sp = 0.6 + (hash(col) % 5) * 0.12, ph = (hash(col * 3 + 1) % 100) / 16;
    const h = (0.5 + 0.5 * Math.sin(F.b * sp * Math.PI / 2 + ph)) * 6, d = h - row;
    return [d > 0.5 ? 0.14 + 0.06 * (row / 6) : Math.abs(d) <= 0.5 ? 0.55 : 0, BANDS(col / 2, F.N)]; } },
  // WAVES ON THE FLOOR (Evgeni 2026-11-28: "you could make even more interesting patterns on the ground/floor like waves"):
  // a sea of light along the ground -- two swells crossing, crests rolling forward, lower rows always a little lit
  waves: { name: "waves", fine: true, light: ([x, y, col], F) => { const row = 13 - y / 22.5, u = x / 22.5;
    const h = 1.2 + 0.9 * Math.sin((u - F.b * 1.5) * Math.PI / 6) + 0.5 * Math.sin((u + F.b * 0.7) * Math.PI / 3.5), d = h - row;
    return [d > 0.6 ? 0.18 : d > -0.4 ? 0.5 * (1 - Math.abs(d - 0.1) / 0.7) + 0.1 : 0, BANDS((u - F.b * 1.5) / 6, F.N)]; } },
  // ON THE BEAT: every block flashes on each beat, the next colour each beat
  // NOT FLASHY (Evgeni 2026-11-28: "bit too flashy. i think we need to prolong the animation"): a soft glow that swells on
  // every other beat and fades over the next 2 beats, the colour moving on every 2 beats
  beat: { name: "on the beat", light: (c, F) => { const p = (F.b / 2) % 1; return [0.06 + 0.3 * (p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.5)), BANDS(Math.floor(F.b / 2), F.N)]; } },
  // ON THE JUMPS (an indicator): a ring of light runs out of every press the route makes, over the structures nearby
  jump: { name: "on the jumps", light: ([x, y], F) => { if (!F.tap) return [0, 0]; const d = Math.hypot(x - F.tap[0], y - F.tap[1]) / 22.5, r = F.tapAge * 14, k = Math.abs(d - r);
    return [k < 1.2 && F.tapAge < 0.6 ? 0.65 * (1 - k / 1.2) * (1 - F.tapAge / 0.6) : 0, BANDS(F.taps, F.N)]; } } };
// colours: the theme's light roles; more than it has are made between them, fewer are its first ones
function fxPal(cols, N) { const C = cols && cols.length ? cols : [[255, 120, 60], [255, 180, 80], [255, 220, 140], [255, 160, 60]], out = [];
  // round the palette (the last colour blends back into the first), so colours that drift in a cycle never jump
  for (let i = 0; i < N; i++) { const p = i * C.length / N, a = Math.floor(p), t = p - a, A = C[a % C.length], B = C[(a + 1) % C.length];
    out.push(A.map((v, j) => Math.round(v + (B[j] - v) * t))); } return out; }
window.BlockFX = { FXS, fxPal, BANDS, flow };
})();
