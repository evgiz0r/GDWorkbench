// node tools/motionlab.js [--level levels/x.gdlvl] [--from 30 --to 70] [--every 30] [--out levels/lab/gdlm_97_motion_lab.gdlvl] [--check]
//   -> GDLM 97 motion lab (LABS.md): does the deco MOVE in GD the way it does in the viewer?
//
// Evgeni 2026-11-30 on ThroughHell v5.3 in GD: "i still barely see any morement or flashes or pattern doing anything on the
// structures" and the background does not pulse as in the deco showcase. The viewer shows the heat streak, the crack flow,
// the lava bands, the breathing light and the sky pulse. This lab takes one stretch of the level (blocks --from..--to) with
// every deco piece and every trigger that acts on it -- the triggers at x < 0 that set the start state too -- raised 4 rows so
// the cube runs on the ground under it with no press, and has the probe mod's "watch" take a screenshot every --every ticks
// (30 = 1/8 s) through it. Compare GD's frame sequence with the viewer's (node tools/shoot.js <lab> --at ...): if GD's frames
// barely change where the viewer's pulse, the triggers do not do in GD what the viewer draws.
//   In GD (Evgeni's go first, LABS.md):
//   node tools/probe.js play file:levels/lab/gdlm_97_motion_lab.gdlvl --launch --events levels/lab/gdlm_97_motion_lab.probe.json
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const ROOT = path.join(__dirname, "..");
const SRC = path.resolve(ROOT, arg("level", "levels/gdlm_44_hellgate_short_f_coherent_energetic.gdlvl"));
const OUT = path.resolve(ROOT, arg("out", "levels/lab/gdlm_97_motion_lab.gdlvl"));
const FROM = +arg("from", 30), TO = +arg("to", 70), EVERY = +arg("every", 30), LIFT = 120, START = 20;
const NAME = "GDLM 97 motion lab";
const TRIG = new Set([899, 1006, 1007, 901, 1049, 1268, 1346, 1611, 1595, 1912, 1913, 1914, 1916, 2015]);

const R = readGdlvl(SRC), O = R.level.objects;
const kind = o => (GD.objInfo(o.id) || {}).kind;
const dx = (START - FROM) * 30;
const objs = [];
for (const o of O) {
  if (["mode", "speed", "gravity", "size", "dual"].includes(kind(o))) continue;
  const trig = TRIG.has(o.id), early = trig && o.x < 0;
  if (!early && !(o.x >= FROM * 30 && o.x < TO * 30)) continue;
  const q = { ...o, props: { ...(o.props || {}) } };
  if (!early) { q.x = o.x + dx; q.props[2] = String(q.x); }
  if (!trig) { q.y = o.y + LIFT; q.props[3] = String(q.y); }
  objs.push(q);
}
const endX = (TO - FROM + START + 12) * 30;
objs.push({ id: 1, x: endX, y: -300, rot: 0, flipX: false, flipY: false, props: { 1: "1", 2: String(endX), 3: "-300" } });
const level = { header: R.level.header.replace(/(^|,)kA2,\d+/, "$1kA2,0").replace(/(^|,)kA4,\d+/, "$1kA4,0"), objects: objs };
const w = GD.makeWorld(level.objects, level.header), r = GD.run(w, []);
const tickAt = x => { const k = r.path.findIndex(s => GD.progressX(s) >= x); return k < 0 ? r.path.length - 1 : k; };
const t0 = tickAt((START - 4) * 30), t1 = tickAt((TO - FROM + START - 8) * 30), shots = [];
for (let t = t0; t <= t1; t += EVERY) shots.push(t);
const trigs = objs.filter(o => TRIG.has(o.id)).length;
console.log(`blocks ${FROM}-${TO} of ${R.name}: ${objs.length} objects (${trigs} triggers); the zero-press run ${r.done ? "clears" : "DIES at block " + (GD.progressX(r.end) / 30).toFixed(1)}; ${shots.length} shots, every ${EVERY} ticks`);
if (process.argv.includes("--check")) process.exit(r.done ? 0 : 1);
if (!r.done) process.exit(1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const rec = { prefix: R.rec.prefix, fields: R.rec.fields.map(f => f.key === "k2" ? { ...f, value: NAME } : f.key === "k3" ? { ...f, value: Buffer.from("Motion lab: does our deco move in GD as in the viewer. Made by humans, with Claude").toString("base64") } : f) };
writeGdlvl(OUT, rec, level);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/motionlab.js", source: path.relative(ROOT, SRC), blocks: [FROM, TO], events: [], watch: { groups: [], every: 60, shots, half: true } }, null, 1));
const sols = require("./solutions.js"), lv = readGdlvl(OUT); sols.put(lv.levelStr, { ok: true, events: [], kind: "planned", plan: sols.planCommit(), name: NAME });
console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
