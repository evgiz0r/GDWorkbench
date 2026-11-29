// node tests/cutcompare.js -- the orchestrator's cuts sit on the song's 4-bar phrases (tools/sections.js cuts with `grid`,
// FEEL.md "Where the cuts fall"), and tools/cutcompare.js scores a main level when this computer has the game's levels.
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const SX = require("../tools/sections.js"), SP = require("../tools/songplan.js");
for (const song of ["557117", "StereoMadness", "Clubstep"]) {
  const { j, music, end } = SX.load(song), grid = { period: j.period, t0: j.t0 };
  const drops = [...SX.drops(music).map(d => d.t), ...music.impacts.filter(i => i.kind === "drop").map(i => i.t)];
  let off16 = 0, n16 = 0;
  for (const t of SX.cuts(music, end, { grid })) { if (t === 0 || t === end) continue;
    const b = (t - j.t0) / j.period, on16 = Math.abs(b - Math.round(b / 16) * 16) < 1e-6, onBar = Math.abs(b - Math.round(b / 4) * 4) < 1e-6;
    assert(on16 || onBar, `${song}: cut ${t} is not on a bar`);
    // off the phrase grid only for a drop or where the phrase start would come before the music (never early): a minority
    if (!on16 && !drops.some(d => Math.abs(d - t) < 2.5)) off16++; n16++; }
  assert(off16 <= 0.4 * n16, `${song}: ${off16} of ${n16} cuts off the phrase grid`);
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

// bridges (Evgeni 2026-11-29, Base After Base 27.3-31 s / Cycles 27.5 s): a 1-2 bar drop-out between sections; the cut
// sits at its start (where RobTop changes), the section carries bridge, and the hit after it gets an in-game moment
{
  const SP = require("../tools/songplan.js"), M = require("../tools/moments.js"), SX = require("../tools/sections.js");
  const pl = SP.plan("BaseAfterBase", { to: 60 }), b = pl.sections.find(s => s.bridge && Math.abs(s.t0 - 29) < 0.5);
  if (!b) throw new Error("Base After Base: no bridge section at 29 s: " + pl.sections.map(s => s.t0).join(","));
  const cy = SP.plan("Cycles", { to: 60 }); if (!cy.sections.some(s => s.bridge && Math.abs(s.t0 - 29.2) < 0.5)) throw new Error("Cycles: no bridge cut near 29.2 s");
  const { music } = SX.load("BaseAfterBase"), P = pl.period;
  const parts = pl.sections.map((s, i) => ({ i, b0: s.b0, b1: s.b1, bridge: s.bridge, floor: 2 }));
  const ms = M.plan({ music, from: pl.from, P, parts });
  if (!ms.some(m => Math.abs(m.t + pl.from - b.bridge[1]) < 1.5)) throw new Error("no moment on the hit after the bridge");
  // two drop bars in a row are one drop at the first (Evgeni 2026-11-29: Stereo's cut sat at 27.2 s, his change 25.5 s)
  const sm = SP.plan("StereoMadness", { to: 60 }); if (!sm.sections.some(s => s.t0 > 24.9 && s.t0 < 26.1)) throw new Error("Stereo Madness: no cut at the 25 s drop: " + sm.sections.map(s => s.t0).join(","));
  console.log("cutcompare bridges ok: BAB " + b.bridge.join("-") + ", moments " + ms.map(m => m.t.toFixed(1)).join(","));
}
