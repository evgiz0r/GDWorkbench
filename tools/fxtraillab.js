// node tools/fxtraillab.js   -> levels/lab/gdlm_fxtrail_lab.gdlvl (+ .planned.json, .probe.json)
//
// The small trail (fxkit `streak`) in several settings, one after another on a flat jump run, to pick from GD screenshots: GD lets
// particles out once a drawn frame, so a trail falls apart where the cube moves fast up or down. Shots: rising, at the top, falling,
// landed, per variant. Run: node tools/probe.js play file:levels/lab/gdlm_fxtrail_lab.gdlvl --events <.probe.json> --attempts 1 --launch
// What each run said: LABS.md "fxtrail lab".
"use strict";
const path = require("path"), fs = require("fs");
const { GD, writeGdlvl } = require("./io.js"), FX = require("./effects.js"), K = require("./scenekit.js"), KIT = require("./fxkit.js"), { HEAD0 } = require("./fxkitlab.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_fxtrail_lab.gdlvl"), BODY = 690, TOP = 240, SLOT = 480, FIRST = 144;
const VARIANTS = [
  ["small", { size: 8, life: 0.35, settings: { spreadX: 6, spreadY: 1, a: 0.45, endSize: 1.5 } }],
  ["box", { size: 8, life: 0.35, settings: { endSize: 1.5, spreadX: 4, spreadY: 5, a: 0.35 } }],
  ["big", { size: 13, life: 0.35, settings: { spreadX: 4, spreadY: 4, a: 0.22, endSize: 3 } }],
  ["smoke", { size: 9, life: 0.45, settings: { spreadX: 3, spreadY: 4, a: 0.3, angleV: 180, speed: 12, speedV: 8, endSize: 13 } }],
  ["dust", { size: 2.6, life: 0.5, settings: { spreadX: 7, spreadY: 9, a: 0.7, angleV: 180, speed: 6, speedV: 6, sizeV: 1, endSize: 1, rate: 90 } }],
  ["haze", { size: 18, life: 0.4, settings: { spreadX: 3, spreadY: 3, a: 0.12, endSize: 6 } }],
  ["default", {}]];   // haze a quarter smaller: the kit's own since run 1, not yet seen in GD itself
function build() {
  const o = [], n = FIRST + SLOT * VARIANTS.length + 120, cols = Math.ceil(n * 311.58 / 240 / 30) + 8;
  for (let x = 0; x < cols; x++) o.push(K.obj(1, x * 30 + 15, TOP - 15, { ch: BODY, ch2: BODY, z: "B1" }));
  const s = K.obj(3801, 15, TOP + 15, {}); s.props[57] = "9990"; s.props[135] = "1"; o.push(s);
  const ev = [], shots = []; VARIANTS.forEach((v, i) => { for (const d of [60, 240]) { const t = FIRST + i * SLOT + d; ev.push({ tick: t, type: "press" }, { tick: t + 5, type: "release" }); if (d === 240) shots.push(t + 22, t + 52, t + 88, t + 112); } });
  const run = GD.run(GD.makeWorld(o, HEAD0), ev), c = FX.context({ path: run.path, hue: 210, group0: 5200, ch0: 700, share: true, grid: { t0: 0, period: 0.5 } }), fx = [];
  VARIANTS.forEach(([, q], i) => { const at = (FIRST + i * SLOT) / 240, e = KIT.streak(c, Object.assign({ t0: 0.05, t1: at + SLOT / 240 - 0.05 }, q)); if (i) { const g = +e[0].props[57]; c.offAtStart(g); e.push(FX.T.toggle(c.xAt(at), g, true)); } fx.push(...e); });
  const objects = o.concat(fx, c.prelude());
  return { objects, header: c.header(HEAD0), events: ev, shots, bare: run };
}
module.exports = { build, VARIANTS };
if (require.main === module) {
  const b = build(), r = GD.run(GD.makeWorld(b.objects, b.header), b.events);
  console.log(`fxtrail lab: ${b.objects.length} objects, ${VARIANTS.length} trails, ${r.done ? "clears" : "DIES " + r.why}, ${(r.path.length / 240).toFixed(1)} s`);
  if (!r.done) process.exit(1);
  writeGdlvl(OUT, GD.newRecord("GDLM fxtrail lab", "Trail lab. Made by evgiz0r"), { header: b.header, objects: b.objects });
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: b.events }));
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: "GDLM fxtrail lab", from: "tools/fxtraillab.js", stations: VARIANTS.map(([name], i) => ({ n: i + 1, name, note: name, sim: "vfx", span: [FIRST + i * SLOT, FIRST + (i + 1) * SLOT], groups: [] })), events: b.events, watch: { groups: [], every: 4, shots: b.shots, half: false } }));
  VARIANTS.forEach(([v], i) => console.log(v, b.shots.slice(i * 4, i * 4 + 4).join(" ")));
}
