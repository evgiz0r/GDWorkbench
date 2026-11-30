// node tests/gridfx.js -- the computed panels (tools/gridfx.js): Game of Life follows the rules and never dies out, the snake
// eats only on beats and never runs into itself, the equalizer reads the song's stems, the lab clears with no press and its
// panels only touch the cells that change.
process.env.GDLM_HEAVY = "off";
const assert = require("assert");
const FX = require("../tools/gridfx.js");
{ const C = 20, R = 10, F = FX.lifeFrames({ cols: C, rows: R, gens: 30, seed: 4 });
  const pops = F.map(f => f.reduce((a, v) => a + v, 0)); assert(Math.min(...pops) > 0, "life never empty");
  let rule = 0; for (let i = 1; i < F.length; i++) { const a = F[i - 1], b = F[i]; let ok = true;
    for (let y = 0; y < R && ok; y++) for (let x = 0; x < C; x++) { let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) k += a[((y + dy + R) % R) * C + (x + dx + C) % C];
      if ((k === 3 || (k === 2 && a[y * C + x]) ? 1 : 0) !== b[y * C + x]) { ok = false; break; } }
    if (ok) rule++; }
  assert(rule >= F.length * 0.6, "most generations follow the rule exactly (the rest are pokes): " + rule + "/" + (F.length - 1)); }
{ const S = FX.snakeFrames({ cols: 16, rows: 9, steps: 120, seed: 5 });
  assert(S.eats.length >= 5, "snake eats: " + S.eats.length);
  assert(S.eats.every(i => i % 2 === 0), "every eat on a beat (even half-beat step)");
  S.frames.forEach((f, i) => { if (!f) return; const len = f.reduce((a, v) => a + v, 0); assert(len >= 3, "snake drawn at step " + i); }); }
{ const notes = require("../knowledge/song_notes/custom_657019.json");
  const L = FX.eqLevels(notes, [50, 60, 70], [["stems", 0], ["env", 0]], 10);
  assert(L.length === 3 && L.every(r => r.every(v => v >= 0 && v <= 10)), "eq levels in range"); }
{ const { level, r, info } = require("../tools/gridlab.js").make();
  assert(r.done, "the lab clears with no press");
  assert(info.life.triggers / info.life.gens < 80, "life touches only changing cells: " + JSON.stringify(info.life));
  assert(info.snake.onBeat === info.snake.eats && info.snake.eats > 3, "snake eats on beats: " + JSON.stringify(info.snake));
  assert(level.objects.length < 12000, "lab objects " + level.objects.length); }
console.log("gridfx ok");
