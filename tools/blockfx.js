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
  pulse: { name: "pulse in the blocks", light: ([x, y, col], F) => { const e = Math.pow(1 - F.ph, 2);
    return { a: 0.55 * e, ci: BANDS(F.n + col / 3, F.N), scale: 0.25 + 0.75 * e }; } },
  // SLICES: every block cut in 3 strips, the diagonal flow running strip by strip (finer than a block)
  // SLICES: thin strips, every strip its own colour of the palette in order, the colours drifting one strip every two beats
  // with a soft glow wave over them (Evgeni 2026-11-27: "slices is a bit too flashy movement, need slower or more slices
  // and more colors": it stepped 2K strips a beat with on/off flashes; now 2 strips per colour, a slow drift, no flashes)
  slices: { name: "slices", light: ([x, y, col], F) => { const K = Math.max(6, F.N * 2), t = F.b / 2;
    return Array.from({ length: K }, (_, k) => { const pos = col * K + k + Math.round(y / 22.5) * 2;
      return { a: 0.18 + 0.22 * (0.5 + 0.5 * Math.sin((pos / K - t / 4) * Math.PI * 2 / 3)), ci: BANDS((pos - t) / 2, F.N), part: [k / K, 1 / K] }; }); } },
  // UP AND DOWN: a line of light rises and falls through the rows, one row a half beat, rippling along the columns
  updown: { name: "up and down", light: ([x, y, col], F) => { const row = 13 - y / 22.5, top = 6, h = (Math.sin((F.b * 2 + col * 0.25) * Math.PI / 4) + 1) / 2 * top, d = Math.abs(row - h);
    return [d < 0.8 ? 0.55 * (1 - d / 0.8) : 0, BANDS(row / 2, F.N)]; } },
  // ON THE BEAT: every block flashes on each beat, the next colour each beat
  beat: { name: "on the beat", light: (c, F) => [0.5 * Math.pow(1 - F.ph, 3), BANDS(F.n, F.N)] },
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
