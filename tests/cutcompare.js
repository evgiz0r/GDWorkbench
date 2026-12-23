// node tests/cutcompare.js -- the orchestrator's cuts sit on the song's 4-bar phrases (tools/sections.js cuts with `grid`,
// FEEL.md "Where the cuts fall"), and tools/cutcompare.js scores a main level when this computer has the game's levels.
"use strict";
// (minPart: 0 = the music's own cuts, which is what these check; the parts a level gets from them are joined to 6.5 s and up, checked at the end)
const assert = require("assert"), fs = require("fs"), path = require("path");
const SX = require("../tools/sections.js"), SP = require("../tools/songplan.js");
for (const song of ["557117", "StereoMadness", "Clubstep"]) {
  const { j, music, end } = SX.load(song), grid = { period: j.period, t0: j.t0 };
  const lands = SX.drops(music).filter(d => d.land).map(d => d.t);
  const drops = [...SX.drops(music).map(d => d.t), ...music.impacts.filter(i => i.kind === "drop").map(i => i.t)];
  let off16 = 0, n16 = 0;
  for (const t of SX.cuts(music, end, { grid })) { if (t === 0 || t === end) continue;
    const b = (t - j.t0) / j.period, on16 = Math.abs(b - Math.round(b / 16) * 16) < 1e-6, onBar = Math.abs(b - Math.round(b / 4) * 4) < 1e-6;
    // a bass landing keeps its own beat (tools/sections.js drops "BASS LANDINGS")
    const onBeat = Math.abs(b - Math.round(b)) < 1e-6 && lands.some(l => Math.abs(l - t) <= j.period * 1.01);
    assert(on16 || onBar || onBeat, `${song}: cut ${t} is not on a bar`);
    // off the phrase grid only for a drop or where the phrase start would come before the music (never early): a minority
    if (!on16 && !drops.some(d => Math.abs(d - t) < 2.5)) off16++; n16++; }
  // half at most: since cuts are ranked by how much the music changes (sections.js contrastOf), a real turn mid-phrase may
  // keep its own bar (Stereo Madness: 4 of 9); the phrase grid is RobTop's habit, a guide, not the truth (Evgeni 2026-11-29)
  assert(off16 <= 0.5 * n16, `${song}: ${off16} of ${n16} cuts off the phrase grid`);
  // songplan's sections start on bars of the song grid, and grid:false still gives the old free cuts
  const p = SP.plan(song, { minPart: 0, to: 80 }); for (const s of p.sections) assert(s.t1 > s.t0, song + ": empty section");
  assert(SP.plan(song, { minPart: 0, to: 80, grid: false }).sections.length > 0);
}
// Hellgate's 12 s drop keeps its own bar (Evgeni: the drop itself is the transition)
assert(SP.plan("557117", { minPart: 0, to: 60 }).sections.some(s => Math.abs(s.t0 - 12) < 0.1), "Hellgate's 12 s drop lost its cut");
let main = "skipped (no game levels here)";
try { const CC = require("../tools/cutcompare.js"), r = CC.compare(1);
  if (!r.skip) { assert(r.score.nReal > 0 && r.sections.length > 3 && r.score.f1 >= 0); main = `Stereo Madness F1 ${r.score.f1}`; } } catch (e) { if (!/ENOENT/.test(e.message)) throw e; }
console.log("cutcompare ok:", main);

// bridges (Evgeni 2026-11-29, Base After Base 27.3-31 s / Cycles 27.5 s): a 1-2 bar drop-out between sections; the cut
// sits at its start (where RobTop changes), the section carries bridge, and the hit after it gets an in-game moment
{
  const SP = require("../tools/songplan.js"), M = require("../tools/moments.js"), SX = require("../tools/sections.js");
  const pl = SP.plan("BaseAfterBase", { minPart: 0, to: 60 }), b = pl.sections.find(s => s.bridge && Math.abs(s.t0 - 29) < 0.5);
  if (!b) throw new Error("Base After Base: no bridge section at 29 s: " + pl.sections.map(s => s.t0).join(","));
  const cy = SP.plan("Cycles", { minPart: 0, to: 60 }); if (!cy.sections.some(s => s.bridge && Math.abs(s.t0 - 29.2) < 0.5)) throw new Error("Cycles: no bridge cut near 29.2 s");
  const { music } = SX.load("BaseAfterBase"), P = pl.period;
  const parts = pl.sections.map((s, i) => ({ i, b0: s.b0, b1: s.b1, bridge: s.bridge, floor: 2 }));
  const ms = M.plan({ music, from: pl.from, P, parts });
  if (!ms.some(m => Math.abs(m.t + pl.from - b.bridge[1]) < 1.5)) throw new Error("no moment on the hit after the bridge");
  // two drop bars in a row are one drop at the first (Evgeni 2026-11-29: Stereo's cut sat at 27.2 s, his change 25.5 s)
  const sm = SP.plan("StereoMadness", { minPart: 0, to: 60 }); if (!sm.sections.some(s => s.t0 > 24.6 && s.t0 < 26.1)) throw new Error("Stereo Madness: no cut at the 25 s drop: " + sm.sections.map(s => s.t0).join(","));
  console.log("cutcompare bridges ok: BAB " + b.bridge.join("-") + ", moments " + ms.map(m => m.t.toFixed(1)).join(","));
}
// drum fills (Evgeni 2026-11-29, Polargeist: "the drums on 78%", "the drums in 19 seconds"): the 19 s roll and the 67.7 s
// fill are found and get a small in-game moment; the 78% drop (68.7 s) is cut on its bar, not half a bar late
{
  const SP = require("../tools/songplan.js"), M = require("../tools/moments.js"), SX = require("../tools/sections.js");
  const pl = SP.plan("Polargeist", { minPart: 0, to: 95 }), { music } = SX.load("Polargeist");
  for (const t of [18.9, 67.7]) if (!pl.fills.some(f => Math.abs(f - t) < 0.3)) throw new Error("Polargeist: no drum fill near " + t + ": " + pl.fills.join(","));
  if (!pl.sections.some(s => Math.abs(s.t0 - 68.7) < 0.3)) throw new Error("Polargeist: no cut at 68.7 s: " + pl.sections.map(s => s.t0).join(","));
  // Dry Out 54.7 s: the mids drop and the bass takes over (contrast 3x the song's median); Base After Base 57.0 s: the bass
  // cuts and the highs rise -- a riser no onset shows (Evgeni 2026-11-29, both "we have nothing")
  if (!SP.plan("DryOut", { minPart: 0, to: 90 }).sections.some(s => Math.abs(s.t0 - 54.7) < 0.3)) throw new Error("Dry Out: no cut at 54.7 s");
  const bab = SX.load("BaseAfterBase"); if (!SX.fills(bab.music, bab.j.period).some(f => /riser/.test(f.kind || "") && Math.abs(f.t - 57) < 0.4)) throw new Error("Base After Base: no riser at 57 s");
  const parts = pl.sections.map((s, i) => ({ i, b0: s.b0, b1: s.b1, floor: 2 }));
  const ms = M.plan({ music, from: pl.from, P: pl.period, parts });
  if (!ms.some(m => Math.abs(m.t + pl.from - 18.92) < 1.5) || !ms.some(m => m.fill)) throw new Error("no moment at the 18.9 s fill");
  console.log("cutcompare fills ok: " + pl.fills.length + " fills, " + ms.filter(m => m.fill).length + " fill moments");
}

// bass steps and build-ups from the sound (Evgeni 2026-11-29: ToE2 ~11 s big drop, Deadlocked 14 s / 42.7 s, Fingerdash
// 32-35 s build, xStep 7 s, Dominator ran short of its end)
{ const SPx = require("../tools/songplan.js"), cutsOf = s => SPx.plan(s, { minPart: 0, to: 60 }).sections.map(x => x.t0);
  const has = (s, a, b) => cutsOf(s).some(t => t >= a && t <= b);
  assert(has("TheoryOfEverything2", 9.5, 11.2), "ToE2: no cut at its bass landing ~10 s");
  assert(has("Deadlocked", 14.2, 15.2) && has("Deadlocked", 42.6, 43.6), "Deadlocked: no cut at 14.6 / 42.7 s");
  assert(SPx.plan("Fingerdash", { minPart: 0, to: 60 }).sections.some(x => x.type === "build" && x.t1 > 33.5 && x.t1 < 35), "Fingerdash: no build into 34.2 s");
  assert(has("xStep", 7.0, 8.0), "xStep: no cut at 7.4 s");
  assert(SPx.plan("TimeMachine", { minPart: 0, to: 100 }).sections.some(x => x.type === "build" && x.t1 > 81.5 && x.t1 < 83), "Time Machine: no build into 82 s");
  const p = SPx.plan("GeometricalDominator", { minPart: 0, to: 96, exactEnd: true }).sections; assert(Math.abs(p[p.length - 1].t1 - 96) < 0.01, "exactEnd: plan stops short");
  console.log("cutcompare bass steps / builds ok"); }

// instrument layers (tools/sections.js layers, music.stems from Demucs; Evgeni 2026-11-29 Blast Processing 14 s)
{ const SX2 = require("../tools/sections.js"), L = SX2.layers(SX2.load("BlastProcessing").music);
  assert(L.some(l => l.stem === "other" && l.d > 0 && l.t > 12 && l.t < 14.5), "Blast Processing: the synths coming in ~13 s not read");
  assert(SX2.layers(SX2.load("xStep").music).some(l => l.stem === "drums" && l.d > 0 && Math.abs(l.t - 7.4) < 0.5), "xStep: drums in at 7.4 s not read");
  const hx = SX2.layers(SX2.load("HexagonForce").music).filter(l => l.t < 60).length; assert(hx <= 8, "Hexagon Force: bar-by-bar bass read as " + hx + " layer changes");
  const p = require("../tools/songplan.js").plan("BlastProcessing", { minPart: 0, to: 60 });
  // a big instrument change is a transition (Evgeni 2026-11-29): the synths fully in at ~14 s, where he goes to the wave (13.8 s)
  const bl = SX2.layers(SX2.load("BlastProcessing").music).find(l => l.stem === "other" && l.d > 0 && l.t > 12 && l.t < 14.5);
  assert(bl.ta >= 13.3 && bl.ta <= 14.6, "Blast Processing: the synths' arrival read at " + bl.ta);
  assert(p.sections.some(s => s.t0 >= 13.3 && s.t0 <= 14.8), "Blast Processing: no cut at the synths' arrival ~14 s: " + p.sections.map(s => s.t0).join(" "));
  console.log("cutcompare layers ok"); }

// PARTS LONG ENOUGH TO PLAY (Evgeni 2026-12-23: "some things are just way too short"): by default no part of 2-5 s is left where a neighbour can take it
for (const song of ["785100", "343707", "1072970"]) { const free = SP.plan(song, { to: 90, minPart: 0 }).sections, p = SP.plan(song, { to: 90 }).sections, short = q => q.filter(s => s.t1 - s.t0 < 6 && s.type !== "bridge" && !s.silence).length;
  assert(short(p) <= 2 && short(p) < short(free), `${song}: ${short(p)} parts under 6 s (${short(free)} before joining)`);
  assert(p.every((s, i) => !i || Math.abs(s.t0 - p[i - 1].t1) < 0.6), song + ": a hole between parts"); }
console.log("cutcompare parts ok");
