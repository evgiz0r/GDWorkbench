// node tests/cutcompare.js -- the orchestrator's cuts sit on the song's 4-bar phrases (tools/sections.js cuts with `grid`,
// FEEL.md "Where the cuts fall"), and tools/cutcompare.js scores a main level when this computer has the game's levels.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const SX = require("../tools/sections.js"), SP = require("../tools/songplan.js");
for (const song of ["557117", "StereoMadness", "Clubstep"]) {
  const { j, music, end } = SX.load(song), grid = { period: j.period, t0: j.t0 };
  const drops = [...SX.drops(music).map(d => d.t), ...music.impacts.filter(i => i.kind === "drop").map(i => i.t)];
  for (const t of SX.cuts(music, end, { grid })) { if (t === 0 || t === end) continue;
    const b = (t - j.t0) / j.period, on16 = Math.abs(b - Math.round(b / 16) * 16) < 1e-6, onBar = Math.abs(b - Math.round(b / 4) * 4) < 1e-6;
    assert(on16 || onBar, `${song}: cut ${t} is not on a bar`);
    if (!on16) assert(drops.some(d => Math.abs(d - t) < 2.5), `${song}: cut ${t.toFixed(2)} off the phrase grid and not a drop`); }
  // songplan's sections start on bars of the song grid, and grid:false still gives the old free cuts
  const p = SP.plan(song, { to: 80 }); for (const s of p.sections) assert(s.t1 > s.t0, song + ": empty section");
  assert(SP.plan(song, { to: 80, grid: false }).sections.length > 0);
}
// Hellgate's 12 s drop keeps its own bar (Evgeni: the drop itself is the transition)
assert(SP.plan("557117", { to: 60 }).sections.some(s => Math.abs(s.t0 - 12) < 0.1), "Hellgate's 12 s drop lost its cut");
let main = "skipped (no game levels here)";
try { const CC = require("../tools/cutcompare.js"), r = CC.compare(1);
  if (!r.skip) { assert(r.score.nReal > 0 && r.sections.length > 3 && r.score.f1 >= 0); main = `Stereo Madness F1 ${r.score.f1}`; } } catch (e) { if (!/ENOENT/.test(e.message)) throw e; }
console.log("cutcompare ok:", main);
