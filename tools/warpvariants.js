// node tools/warpvariants.js [level.gdlvl] [--at 45.94] [--out local/tmp/warp]
//   -> <out>/{on,off,soft,plain}.gdlvl, each with its .probe.json (the saved route + a screenshot every 1/12 s round --at)
//
// THE SAME LEVEL WITH ITS SHADERS CHANGED, NOTHING ELSE (2026-12-21, the RGB dream's torn picture at 46.5 s): GD 2.2's
// shaders show only in GD, so "which one does this" is answered by playing versions that differ in one shader alone:
//   on = as built, off = no shock wave (2905), soft = the shock wave at a third of its strength, plain = no shader at all.
// Play each: node tools/probe.js play file:<out>/<v>.gdlvl --launch --events <out>/<v>.probe.json
"use strict";
const fs = require("fs"), path = require("path"), { readGdlvl, writeGdlvl, GD } = require("./io.js");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
const file = a[0] && !a[0].startsWith("--") ? a[0] : path.join(__dirname, "../levels/lab/gdlm_rgb_dream.gdlvl");
const at = Number(opt("at", 45.94)), out = opt("out", path.join(__dirname, "../local/tmp/warp")), TPS = 240;
const id = o => Number(o.id ?? o[1] ?? (o.get && o.get(1)));
const V = {
  on: o => o,
  off: o => (id(o) === 2905 ? null : o),
  soft: o => { if (id(o) === 2905) { const p = o.props || o.raw || o; p[176] = String(Math.round(Number(p[176]) / 3 * 100) / 100); } return o; },
  plain: o => (id(o) >= 2904 && id(o) <= 2925 ? null : o),
};
fs.mkdirSync(out, { recursive: true });
const probe = JSON.parse(fs.readFileSync(file.replace(/\.gdlvl$/, ".probe.json"), "utf8"));
const shots = []; for (let t = at - 0.1; t <= at + 1.3; t += 1 / 12) shots.push(Math.round(t * TPS));
for (const [v, f] of Object.entries(V)) {
  const src = readGdlvl(file), n = src.level.objects.length;
  src.level.objects = src.level.objects.map(f).filter(Boolean);
  GD.setField(src.rec, "k2", "s", "GDLM warp " + v);
  const p = path.join(out, v + ".gdlvl");
  writeGdlvl(p, src.rec, src.level);
  fs.writeFileSync(p.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ ...probe, level: "GDLM warp " + v, watch: { ...probe.watch, shots } }));
  const sh = readGdlvl(p).level.objects.filter(o => id(o) >= 2904 && id(o) <= 2925).map(o => id(o) + (id(o) === 2905 ? ":" + (o.props || o.raw || o)[176] : ""));
  console.log(`${v}: ${n} -> ${src.level.objects.length} objects; shaders ${sh.join(" ") || "none"}`);
}
