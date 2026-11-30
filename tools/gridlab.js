// node tools/gridlab.js [--check] [--out levels/lab/gdlm_grid_lab.gdlvl] [--offset 43] [--zoom 0.6]
//   -> the computed-panels lab (tools/gridfx.js; Evgeni 2026-11-30 on GDLM 93: Game of Life, a live equalizer, the song's
//   waveform, a snake that eats dots on the beat). A flat no-press run on Highscore (song 657019, from --offset s): a Game of
//   Life screen, then the equalizer (the song's stems), then the snake, all above the lane, and the waveform along the floor
//   behind the player the whole way. For the viewer first; each panel's object and trigger counts are printed.
//   Not a solve: one build and one zero-press run.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const K = require("./scenekit.js"), FX = require("./gridfx.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_grid_lab.gdlvl"));
const NAME = "GDLM grid lab", SONG = 657019, OFFSET = +arg("offset", 43), ZOOM = +arg("zoom", 0.6), SECS = 62;
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const notes = JSON.parse(fs.readFileSync(path.join(__dirname, "../knowledge/song_notes/custom_657019.json"), "utf8"));

function make() {
  const spec = { name: NAME, desc: "Computed panels lab: Game of Life, equalizer, snake, waveform. Made by evgiz0r, with Claude",
    song: { custom: SONG }, offset: OFFSET, grid: { bpm: notes.bpm, t0: notes.t0 }, objects: [["block", Math.round(SECS * 10.4), 14]], speed: "1x",
    structures: false, signature: false, colours: { bg: [10, 8, 22], ground: [14, 10, 30] } };
  const B0 = quiet(() => build(spec, "gridlab", {})), w0 = GD.makeWorld(B0.level.objects, B0.level.header), r0 = GD.run(w0, []);
  const P = r0.path, xAt = t => P[Math.max(0, Math.min(P.length - 1, Math.round(t * 240)))].x;
  const beat = b => notes.t0 + b * notes.period - OFFSET;                    // beat b of the song -> level seconds
  const b0 = Math.ceil((OFFSET - notes.t0) / notes.period);                  // the first beat in the level
  const impacts = notes.impacts.map(i => i[1]).filter(b => b > b0);
  let G = 2000, CH = 600; const take = (n, c) => { const g = G; G += n; return g; };
  const objs = [K.zoom(0, ZOOM, 0)], defs = {}, info = {};
  const add = (name, r) => { objs.push(...r.objects); Object.assign(defs, r.defs); G += r.groups + 2; info[name] = r.info; };
  const AHEAD = 140 / ZOOM * 0.6, CY = 250;
  add("life", FX.life({ xAt, beat, G0: G, ch0: CH, cx: AHEAD, cy: CY, inB: b0 + 2, outB: b0 + 38, pokes: impacts, seed: 2 })); CH += 20;
  add("equalizer", FX.equalizer({ xAt, beat, G0: G, ch0: CH, cx: AHEAD, cy: CY - 10, inB: b0 + 40, outB: b0 + 70, notes, offset: OFFSET })); CH += 20;
  add("snake", FX.snake({ xAt, beat, G0: G, ch0: CH, cx: AHEAD, cy: CY, inB: b0 + 72, outB: b0 + 104, seed: 3 })); CH += 20;
  add("waveform", FX.waveform({ xAt, G0: G, ch0: CH, t0: 0.5, t1: P.length / 240 - 0.5, cy: 75, h: 55, dx: 12, notes, offset: OFFSET }));
  // the waveform's colour breathes on the beats
  for (let b = b0; beat(b) < P.length / 240; b++) objs.push(K.pulse(xAt(beat(b)), CH, [255, 255, 255], 0, 0.04, notes.period * 0.6));
  const lvl = { header: K.channels(B0.level.header, defs), objects: B0.level.objects.concat(objs) };
  const w = GD.makeWorld(lvl.objects, lvl.header), r = GD.run(w, []);
  return { rec: B0.rec, level: lvl, r, info };
}

if (require.main === module) {
  const t0 = Date.now(), { rec, level, r, info } = make();
  console.log(`built and ran in ${((Date.now() - t0) / 1000).toFixed(1)} s; ${level.objects.length} objects`);
  for (const [k, v] of Object.entries(info)) console.log(`  ${k.padEnd(10)} ${JSON.stringify(v)}`);
  console.log(r.done ? `the zero-press run clears (${((r.path.length - 1) / 240).toFixed(1)} s)` : `the zero-press run DIES (${r.why || ""})`);
  if (process.argv.includes("--check") || !r.done) process.exit(r.done ? 0 : 1);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeGdlvl(OUT, rec, level);
  const sols = require("./solutions.js"), lv = readGdlvl(OUT); sols.put(lv.levelStr, { ok: true, events: [], kind: "planned", plan: sols.planCommit(), name: NAME });
  console.log("wrote", path.relative(process.cwd(), OUT), "+ its saved route (no presses)");
}
module.exports = { make };
