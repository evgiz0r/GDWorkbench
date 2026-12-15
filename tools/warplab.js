// node tools/warplab.js [--check]  -> GDLM warp lab (levels/lab/gdlm_warp_lab.gdlvl + .probe.json; LABS.md, RECURSION.md
// "The warp shader lab")
//
// THE WARP SHADER LAB (Evgeni 2026-12-15, on the RGB dream: "I want something more warping in the level ... change the view
// that it's still playable, but ... looks a bit more warped ... not just straight lines ... still geometry dash in that feel
// and gameplay"; his pick "Shader lab, then pick"). One short playable cube run on a floating floor (no GD ground), a station
// per GD 2.2 shader trigger, each inside its own coloured "dream" backdrop with a grid of straight lines (a warp shows best
// on straight lines). Every station sweeps three strengths, ~2.6 s each, the shader eased in at the step and eased back to
// nothing before the next station; a sign names the station. The gameplay (spikes on the floor) is the same in every station,
// so he can judge what each warp does to reading the play.
//
// The shader keys are READ, not guessed (knowledge/shaders.md has the table):
//   - key numbers: ShaderGameObject::getSaveString in the 2.2081 decompile (iArtie/GD-2.2081-Decompiled,
//     src/Objects/ShaderGameObject.cpp); which key feeds which argument: GJBaseGameLayer::triggerShaderCommand (same repo);
//   - the argument names: geode-sdk/bindings 2.2081 GeometryDash.bro (ShaderLayer::triggerBulge(fadeTime, bulge, ...)).
// The SIZES of the values (what bulge 0.6 or lens size 300 looks like) are not measured: that is what this lab is for.
// The viewer and our renders draw no shaders, so the lab is judged in GD (his go first):
//   node tools/probe.js play file:levels/lab/gdlm_warp_lab.gdlvl --launch --events levels/lab/gdlm_warp_lab.probe.json
// The probe takes a screenshot in the middle of every step (`watch.shots`), labelled by station + step in `stations`.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const K = require("./scenekit.js"), FX = require("./effects.js"), SG = require("./levelsigns.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_warp_lab.gdlvl"), NAME = "GDLM warp lab";
const TPS = 240, V = 311.58;                    // 1x speed, units a second
const FLOOR_ROW = 3, FY = FLOOR_ROW * 30 + 15, PY = FY + 30;   // floor blocks' centre y; the cube stands at PY
const SPAWN_G = 9990;
const LEAD = 2.0, STEP = 2.6, GAP = 1.2;         // seconds: run-in, one strength step, calm between stations
const r3 = v => String(Math.round(v * 1000) / 1000);

// ---------------------------------------------------------------- the shader triggers (keys: knowledge/shaders.md)
// common: 10 duration (fade time), 30 easing, 85 easing rate, 138 target player 1 (target -1), 188 "use target" where the
// trigger has one, 514 relative (scale with the camera zoom)
const SH = (id, x, props) => K.trig(id, x, Object.assign({ 10: "0.5", 30: "0" }, props));
const FADE = 0.5;
const shader = {
  // 2904 shader setup: z layers 196 / 197 (0 = GD's 1 .. 15, every layer), 192 disable all
  setup: x => SH(2904, x, { 196: "0", 197: "0" }),
  // 2916 triggerBulge(fadeTime 10, bulge 176, screenOffsetX 290, screenOffsetY 291, radius 180, targetID (188 ? target : 0), ...)
  bulge: (x, b, r, secs = FADE) => SH(2916, x, { 10: r3(secs), 176: r3(b), 180: r3(r), 138: "1", 188: "1" }),
  // 2917 triggerPinchX if key 190, triggerPinchY if key 194 (fadeTime, target 180 / 189, screenOffset 290 / 291,
  // radius 512, modifier 179, target bool 188, targetID)
  pinch: (x, p, mod, r, secs = FADE) => SH(2917, x, { 10: r3(secs), 180: r3(p), 189: r3(p), 179: r3(mod), 512: r3(r), 190: "1", 194: "1", 138: "1", 188: "1" }),
  // 2913 triggerLensCircle(fadeTime, size 179, fade 181, strength 176, targetID, tintChannel 71, screenOffset 290 / 291, ...)
  lens: (x, size, fade, str, tint, secs = FADE) => SH(2913, x, Object.assign({ 10: r3(secs), 179: r3(size), 181: r3(fade), 176: r3(str), 138: "1" }, tint ? { 71: String(tint) } : {})),
  // 2914 triggerRadialBlur(fadeTime, size 179, intensity 176, fade 181, refChannel 71, screenOffset 290 / 291,
  // target bool 188, targetID, easing, rate, emptyOnly 515)
  radial: (x, size, inten, fade, secs = FADE) => SH(2914, x, { 10: r3(secs), 179: r3(size), 176: r3(inten), 181: r3(fade), 138: "1", 188: "1" }),
  // 2905 triggerShockWave(speed 175, thickness 180, strength 176, waveWidth 179, fadeIn 181, fadeOut 182, timeOffset 177,
  // invert 184, inner 183, screenOffset 290 / 291, targetID, target 188, follow 190, relative 514, outer 191, maxSize 512,
  // animate 513, fadeTime 10, ...): one wave from the player, left where it was fired (follow off)
  wave: (x, w) => SH(2905, x, { 175: r3(w.speed), 180: r3(w.thick), 176: r3(w.str), 179: r3(w.width), 181: r3(w.fin || 0), 182: r3(w.fout || 0),
    512: r3(w.max || 0), 138: "1", 188: "1", 10: r3(w.secs || 0) }),
  // 2910 triggerChromaticX if key 188 (fadeTime, targetX 180), triggerChromaticY if key 190 (targetY 189)
  chroma: (x, d, secs = FADE) => SH(2910, x, { 10: r3(secs), 180: r3(d), 189: r3(d * 0.5), 188: "1", 190: "1" }),
};

// ---------------------------------------------------------------- the stations: three steps each, name + what each step sets
const STATIONS = [
  { name: "PLAIN", sub: "no warp", hue: [70, 70, 90], steps: [{ txt: "none" }] },
  { name: "BULGE", sub: "lens bulge on you", hue: [150, 30, 40], steps: [
    { txt: "bulge 0.3 radius 0", on: x => [shader.bulge(x, 0.3, 0)] },
    { txt: "bulge 0.6 radius 450", on: x => [shader.bulge(x, 0.6, 450)] },
    { txt: "bulge 0.9 radius 250", on: x => [shader.bulge(x, 0.9, 250)] }], off: x => [shader.bulge(x, 0, 250)] },
  { name: "PINCH", sub: "pulled in", hue: [160, 80, 20], steps: [
    { txt: "pinch 1 mod 1 radius 400", on: x => [shader.pinch(x, 1, 1, 400)] },
    { txt: "pinch 2.5 mod 1 radius 400", on: x => [shader.pinch(x, 2.5, 1, 400)] },
    { txt: "pinch -2 mod 1 radius 300", on: x => [shader.pinch(x, -2, 1, 300)] }], off: x => [shader.pinch(x, 0, 1, 300)] },
  { name: "LENS CIRCLE", sub: "a dream edge", hue: [30, 120, 50], steps: [
    { txt: "size 300 fade 150 strength 0.5", on: x => [shader.lens(x, 300, 150, 0.5)] },
    { txt: "size 200 fade 120 strength 0.8", on: x => [shader.lens(x, 200, 120, 0.8)] },
    { txt: "size 150 fade 80 strength 1", on: x => [shader.lens(x, 150, 80, 1)] }], off: x => [shader.lens(x, 150, 80, 0)] },
  { name: "RADIAL BLUR", sub: "rushing in", hue: [20, 110, 130], steps: [
    { txt: "size 2 intensity 0.5 fade 1", on: x => [shader.radial(x, 2, 0.5, 1)] },
    { txt: "size 8 intensity 0.8 fade 1", on: x => [shader.radial(x, 8, 0.8, 1)] },
    { txt: "size 30 intensity 1 fade 1", on: x => [shader.radial(x, 30, 1, 1)] }], off: x => [shader.radial(x, 0, 0, 0)] },
  { name: "SHOCK WAVE", sub: "a ripple at a dive", hue: [30, 50, 150], steps: [
    { txt: "speed 1 strength 2 thick 5 width 20", on: x => [shader.wave(x, { speed: 1, thick: 5, str: 2, width: 20, fout: 1 })] },
    { txt: "speed 2 strength 5 thick 10 width 40", on: x => [shader.wave(x, { speed: 2, thick: 10, str: 5, width: 40, fout: 1 })] },
    { txt: "speed 0.5 strength 10 thick 3 width 10", on: x => [shader.wave(x, { speed: 0.5, thick: 3, str: 10, width: 10, fout: 1 })] }] },
  { name: "CHROMATIC", sub: "colours split", hue: [100, 40, 140], steps: [
    { txt: "offset 1", on: x => [shader.chroma(x, 1)] },
    { txt: "offset 3", on: x => [shader.chroma(x, 3)] },
    { txt: "offset 6", on: x => [shader.chroma(x, 6)] }], off: x => [shader.chroma(x, 0)] },
  { name: "DEEP DREAM", sub: "bulge + lens + chromatic", hue: [130, 30, 110], steps: [
    { txt: "light", on: x => [shader.bulge(x, 0.25, 0), shader.lens(x, 320, 160, 0.4), shader.chroma(x, 0.7)] },
    { txt: "medium", on: x => [shader.bulge(x, 0.45, 0), shader.lens(x, 260, 140, 0.6), shader.chroma(x, 1.5)] },
    { txt: "deep", on: x => [shader.bulge(x, 0.7, 0), shader.lens(x, 200, 120, 0.8), shader.chroma(x, 3)] }],
    off: x => [shader.bulge(x, 0, 0), shader.lens(x, 200, 120, 0), shader.chroma(x, 0)] },
];

// ---------------------------------------------------------------- level
const HEADER0 = "kS38,1_8_2_8_3_14_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|1_6_2_6_3_10_11_255_12_255_13_255_4_-1_6_1001_7_1_15_1_18_0_8_1|,kA13,0,kA15,0,kA16,0,kA14,,kA6,0,kA7,0,kA25,0,kA17,0,kA18,0,kS39,0,kA2,0,kA3,0,kA8,0,kA4,0,kA9,0,kA10,0,kA22,0,kA23,0,kA24,0,kA27,1,kA40,1,kA41,1,kA42,1,kA28,0,kA29,0,kA31,1,kA32,1,kA36," + SPAWN_G + ",kA43,0,kA44,0,kA45,1,kA33,1,kA34,1,kA35,0,kA37,1,kA38,1,kA39,1,kA19,0,kA26,0,kA20,0,kA21,0,kA11,0";
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({}, props) });
const CH_FLOOR = 500, CH_SPIKE = 501, CH_BG = 510, CH_LINE = 530;   // + station index for BG / LINE
const run = (objs, header, events) => GD.run(GD.makeWorld(objs, header), events);
const firstAt = (P, x) => { for (let i = 0; i < P.length; i++) if (P[i].x >= x) return i; return -1; };

// the timeline: each step's start second
function timeline() {
  const out = []; let t = LEAD;
  STATIONS.forEach((S, si) => { S.steps.forEach((st, k) => { out.push({ si, k, t0: t, t1: t + STEP }); t += STEP; }); S.end = t; t += GAP; });
  return { steps: out, end: t + 1.5 };
}

// a dream backdrop over [x0, x1): its colour panel (300-unit tiles: GD culls an object by its centre) and a grid of
// straight lines, the thing a warp bends
function backdrop(x0, x1, si) {
  const out = [], bg = CH_BG + si, ln = CH_LINE + si;
  for (let x = x0 + 150; x < x1; x += 300) for (const y of [60, 360, 660])
    out.push(K.obj(211, x, y, { ch: bg, z: "B4", s: 10 }));
  for (let x = x0 + 45; x < x1; x += 90) for (const y of [60, 360, 660]) out.push(K.obj(211, x, y, { ch: ln, z: "B3", sx: 0.12, sy: 10 }));
  for (let x = x0 + 150; x < x1; x += 300) for (let y = FY + 45; y < 640; y += 90) out.push(K.obj(211, x, y, { ch: ln, z: "B3", sx: 10, sy: 0.12 }));
  return out;
}

function build() {
  const TL = timeline(), endX = TL.end * V;
  const objs = [], tr = [], events = [];
  // the spawn marker: the cube is born standing on the floating floor (make.js spec.spawn, tools/startcheck.js)
  objs.push(o(3801, 15, PY, { 57: String(SPAWN_G), 135: "1" }));
  // the floor: one block thick, the whole level; GD's ground is never reached
  for (let x = -60; x < endX + 2700; x += 30) objs.push(o(1, x + 15, FY, { 21: String(CH_FLOOR) }));
  // spikes: two a step, at 0.9 s and 1.9 s into it (none in the run-in)
  const spikes = [];
  for (const s of TL.steps) for (const dt of [0.9, 1.9]) { const sx = Math.round((s.t0 + dt) * V / 30) * 30 + 15; spikes.push(sx); objs.push(o(8, sx, PY, { 21: String(CH_SPIKE) })); }
  // the presses: one tap per spike, where the cube clears it (searched in the sim, the earliest lead that lives)
  const header = HEADER0;
  for (const sx of spikes) {
    let ok = false;
    for (const lead of [75, 65, 85, 55, 95, 45, 105]) {
      const base = run(objs, header, events).path, t = firstAt(base, sx - lead);
      if (t < 0) break;
      const ev = events.concat([{ tick: t, type: "press" }, { tick: t + 3, type: "release" }]);
      const P = run(objs, header, ev).path, far = firstAt(P, sx + 60);
      if (far > 0 && !P.slice(0, far + 1).some(q => q.dead)) { events.push(...ev.slice(events.length)); ok = true; break; }
    }
    if (!ok) throw new Error("warplab: no tap clears the spike at x " + sx);
  }
  const R = run(objs, header, events), P = R.path, last = P[P.length - 1];
  if (last.dead) throw new Error("warplab: the planned route dies at x " + last.x.toFixed(0));
  // the backdrops, the shader steps, the signs
  STATIONS.forEach((S, si) => {
    const s0 = TL.steps.find(q => q.si === si), x0 = (s0.t0 - (si === 0 ? LEAD : GAP / 2)) * V, x1 = (S.end + GAP / 2) * V + (si === STATIONS.length - 1 ? 2400 : 0);
    objs.push(...backdrop(Math.floor(x0 / 30) * 30, Math.ceil(x1 / 30) * 30, si));
  });
  tr.push(shader.setup(-15));
  for (const s of TL.steps) { const S = STATIONS[s.si], st = S.steps[s.k]; if (st.on) tr.push(...st.on(s.t0 * V)); }
  STATIONS.forEach(S => { if (S.off) tr.push(...S.off((S.end + 0.1) * V)); });
  const ctx = FX.context({ path: P, group0: 9600, ch0: 900 });
  const kit = SG.kit({ g0: 9700, ch0: 940, palette: { plate: [12, 12, 20], frame: [230, 230, 240], text: [245, 245, 250], glow: [200, 200, 255] } });
  const signs = [];
  STATIONS.forEach((S, si) => { const s0 = TL.steps.find(q => q.si === si); signs.push(...kit.sign(ctx, { t: s0.t0 + 0.3, text: S.name, sub: S.sub, style: "hang", y: PY + 85, objects: objs, hold: 2.2 })); });
  // colours: floor and spikes stay plain and readable in every station; each dream its own hue
  const defs = { [CH_FLOOR]: { rgb: [235, 235, 240] }, [CH_SPIKE]: { rgb: [255, 255, 255] } };
  STATIONS.forEach((S, si) => { defs[CH_BG + si] = { rgb: S.hue }; defs[CH_LINE + si] = { rgb: S.hue.map(v => Math.min(255, Math.round(v * 1.6 + 60))) }; });
  let hdr = K.channels(header, defs); hdr = kit.header(hdr);
  const all = objs.concat(tr, signs);
  // GD's end: the last object sets the level's length
  all.push(o(1, Math.ceil(endX / 30) * 30 + 2715, FY));
  // the route checked again on the finished level (signs and triggers are deco, but say so if not)
  const RF = run(all, hdr, events), PF = RF.path;
  if (PF[PF.length - 1].dead) throw new Error("warplab: the finished level kills the route at x " + PF[PF.length - 1].x.toFixed(0));
  const src = readGdlvl(path.join(ROOT, "levels/gdlm_93_highscore_auto.gdlvl"));
  GD.setField(src.rec, "k2", "s", NAME); GD.setField(src.rec, "k45", "i", "644761");   // Ichor, the RGB dream's song (on his laptop)
  writeGdlvl(OUT, src.rec, { header: hdr, objects: all });
  // the planned route beside the level (wip.js put plays it at once) and the probe file with a shot per step
  const stations = TL.steps.map(s => ({ station: STATIONS[s.si].name, step: s.k + 1, set: STATIONS[s.si].steps[s.k].txt, t0: +s.t0.toFixed(2), x: Math.round(s.t0 * V), shotTick: Math.round((s.t0 + 1.4) * TPS) }));
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events }, null, 0));
  const probe = { level: NAME, from: "tools/warplab.js", events, stations, simEnd: "clears", secs: +(PF.length / TPS).toFixed(1),
    watch: { groups: [], every: 100000, shots: stations.map(s => s.shotTick), half: false } };
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify(probe, null, 1));
  return { probe, n: all.length, shaders: tr.length };
}

if (require.main === module) {
  const r = build();
  console.log(`wrote ${path.relative(ROOT, OUT)} + .probe.json + .planned.json: ${r.n} objects, ${r.shaders} shader triggers, ${r.probe.events.length / 2} taps, sim ${r.probe.simEnd} in ${r.probe.secs} s`);
  if (process.argv.includes("--check")) for (const s of r.probe.stations) console.log(`  ${String(s.t0).padStart(6)} s  ${s.station.padEnd(12)} ${s.step}  ${s.set}`);
}
module.exports = { build, STATIONS, shader };
