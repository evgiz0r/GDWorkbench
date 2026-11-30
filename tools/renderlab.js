// node tools/renderlab.js [--level levels/x.gdlvl] [--from 30 --to 50] [--out levels/lab/gdlm_84_render_lab.gdlvl] [--check]
//   -> GDLM 84 render lab (LABS.md): does GD draw a level's deco the way the viewer does?
//
// Evgeni 2026-11-30 on ThroughHell v5.2 in GD: "no lava from the game", "some white thingies" (white mounds under the
// saws), no glowing cracks on the structures -- the viewer shows all three. The level data has them on defined channels
// (tools/chanfix.js, tools/channels.js ok), so the question is HOW GD draws them. One slice of the level (blocks --from..--to)
// is copied side by side, each copy with ONE change, raised 4 rows so the cube runs under it on the ground with no press:
//   1 as is                 2 cracks off blending (969 / 971 copied to plain channels)
//   3 cracks on layer T2     4 fountain cores (993) on T1, in front of the dark (992)
//   5 saw mounds (994) off blending                     6 all of 2-5 together
// The probe mod's "watch" takes a screenshot as each copy is in the middle of the view; compare them with the viewer's
// shoot.js frames of the same copies. In GD (Evgeni's go first, LABS.md):
//   node tools/probe.js play file:levels/lab/gdlm_84_render_lab.gdlvl --launch --events levels/lab/gdlm_84_render_lab.probe.json
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const ROOT = path.join(__dirname, "..");
const SRC = path.resolve(ROOT, arg("level", "levels/gdlm_44_hellgate_short_f_coherent_energetic.gdlvl"));
const OUT = path.resolve(ROOT, arg("out", "levels/lab/gdlm_84_render_lab.gdlvl"));
const FROM = +arg("from", 30), TO = +arg("to", 50), W = TO - FROM, LIFT = 120, START = 20, GAP = 6;
const NAME = "GDLM 84 render lab";

const R = readGdlvl(SRC), O = R.level.objects;
const ch = o => +((o.props || {})[21] || 0);
const kind = o => (GD.objInfo(o.id) || {}).kind;
const slice = O.filter(o => o.x >= FROM * 30 && o.x < TO * 30 && kind(o) !== "mode" && kind(o) !== "speed" && kind(o) !== "gravity" && ![1913, 1916, 2015, 1935].includes(o.id));
// new plain channels: copies of a channel's colour without blending
let header = R.level.header;
const defs = /(^|,)kS38,([^,]*)/.exec(header)[2].split("|").filter(Boolean);
const defOf = c => defs.find(d => d.split("_").some((v, i, a) => i % 2 === 0 && v === "6" && a[i + 1] === String(c)));
const PLAIN = {}; let free = 899;
for (const c of [969, 971, 993, 994]) { const d = defOf(c); if (!d) continue; const a = d.split("_");
  for (let i = 0; i + 1 < a.length; i += 2) { if (a[i] === "6") a[i + 1] = String(free); if (a[i] === "5") a[i + 1] = "0"; }
  defs.push(a.join("_")); PLAIN[c] = free--; }
header = header.replace(/(^|,)kS38,([^,]*)/, (m, pre) => pre + "kS38," + defs.join("|") + "|");

const VARIANTS = [
  { name: "as is", f: () => {} },
  { name: "cracks off blending", f: o => { if (ch(o) === 969 || ch(o) === 971) o.props[21] = String(PLAIN[ch(o)]); } },
  { name: "cracks on T2", f: o => { if (ch(o) === 969 || ch(o) === 971) { o.props[24] = "7"; o.props[25] = String(20 + (ch(o) === 969 ? 1 : 0)); } } },
  { name: "fountain cores on T1", f: o => { if (ch(o) === 993) { o.props[24] = "5"; o.props[25] = "20"; } } },
  { name: "saw mounds off blending", f: o => { if (ch(o) === 994) o.props[21] = String(PLAIN[994]); } },
];
VARIANTS.push({ name: "all of 2-5", f: o => { for (const v of VARIANTS.slice(1, 5)) v.f(o); } });

const objs = [], stations = [];
VARIANTS.forEach((v, k) => {
  const x0 = (START + k * (W + GAP)) * 30, dx = x0 - FROM * 30;
  for (const o of slice) { const q = { ...o, props: { ...(o.props || {}) } }; q.x = o.x + dx; q.y = o.y + LIFT; q.props[2] = String(q.x); q.props[3] = String(q.y); v.f(q); objs.push(q); }
  stations.push({ n: k + 1, name: v.name, from: x0 / 30, to: x0 / 30 + W });
});
// labels over each copy
const b64 = s => Buffer.from(s).toString("base64");
for (const S of stations) objs.push({ id: 914, x: (S.from + 2) * 30, y: 10 * 30, rot: 0, flipX: false, flipY: false, props: { 1: "914", 2: String((S.from + 2) * 30), 3: "300", 31: b64(S.n + " " + S.name), 32: "0.45", 24: "9" } });
const endX = (stations[stations.length - 1].to + 12) * 30;
objs.push({ id: 1, x: endX, y: -300, rot: 0, flipX: false, flipY: false, props: { 1: "1", 2: String(endX), 3: "-300" } });   // sets the level's end
const level = { header, objects: objs };
const w = GD.makeWorld(level.objects, level.header), r = GD.run(w, []);
const tickAt = x => { const k = r.path.findIndex(s => GD.progressX(s) >= x); return k < 0 ? r.path.length - 1 : k; };
const shots = stations.map(S => tickAt((S.from + W / 2 - 4) * 30));   // the copy in the middle of the view (the player sits left of centre)
console.log(`${stations.length} copies of blocks ${FROM}-${TO} of ${R.name}, ${objs.length} objects; the zero-press run ${r.done ? "clears" : "DIES at block " + (GD.progressX(r.end) / 30).toFixed(1)}`);
for (const S of stations) console.log(`  ${S.n} ${S.name.padEnd(26)} blocks ${S.from}-${S.to}`);
if (process.argv.includes("--check")) process.exit(r.done ? 0 : 1);
if (!r.done) process.exit(1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const rec = { prefix: R.rec.prefix, fields: R.rec.fields.map(f => f.key === "k2" ? { ...f, value: NAME } : f.key === "k3" ? { ...f, value: Buffer.from("Render lab: does GD draw our deco as the viewer does. Made by humans, with Claude").toString("base64") } : f) };
writeGdlvl(OUT, rec, level);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/renderlab.js", source: path.relative(ROOT, SRC), stations, events: [], watch: { groups: [], every: 60, shots, half: true } }, null, 1));
const sols = require("./solutions.js"), lv = readGdlvl(OUT); sols.put(lv.levelStr, { ok: true, events: [], kind: "planned", plan: sols.planCommit(), name: NAME });
console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json (shots at ticks " + shots.join(", ") + ")");
