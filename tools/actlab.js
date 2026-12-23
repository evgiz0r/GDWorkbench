// node tools/actlab.js <spec.json> --route r.json [--out dir] [--at t1,t2,...] [--zoom 1.4] [--keys '{"acts":...}'] [--no-shots]
// A built level dressed by the living forge (tools/forgedeco.js + tools/actdeco.js) as make.js would dress it, but nothing else of the
// make: no solve, no windows, no checks. For judging skins, hazards and act effects on the REAL structures in about half a minute
// (tools/machinelab.js and scenelab.js show machines and places on a flat test floor). The first run keeps the bare play in <out>/bare.gdlvl.
// Without --at: two moments in every section, eight frames a sheet: <out>/sheet_1.png ... Prints objects by part and the pass's notes.
"use strict";
const fs = require("fs"), path = require("path"), io = require("./io.js"), { GD } = io;
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
if (!a[0] || a[0].startsWith("--")) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 6).join("\n")); process.exit(1); }
const dir = opt("--out", "/tmp/actlab"); fs.mkdirSync(dir, { recursive: true });
const spec = JSON.parse(fs.readFileSync(a[0], "utf8")), F = require("./forgedeco.js"), T0 = Date.now(), sec = () => ((Date.now() - T0) / 1000).toFixed(0) + " s";
if (opt("--keys")) Object.assign(spec.dress, JSON.parse(opt("--keys")));
const bf = path.join(dir, "bare.gdlvl"), events = JSON.parse(fs.readFileSync(opt("--route"), "utf8")).events;
if (!fs.existsSync(bf) || fs.statSync(bf).mtimeMs < fs.statSync(a[0]).mtimeMs) { const log = console.log; console.log = () => {}; let b; try { b = require("./make.js").build(F.bareSpec(spec), a[0]); } finally { console.log = log; }
  io.writeGdlvl(bf, b.rec || io.readGdlvl(path.join(__dirname, "..", "levels", "gdlm_110_hellgate_90.gdlvl")).rec, b.level); console.log("bare level built,", sec()); }
const R = io.readGdlvl(bf), level = R.level, o = F.optionsFor(GD, level, events, spec), n0 = level.objects.length;
const r = F.dress(level, o); for (const q of r.objects) level.objects.push(q); level.header = r.header;
const by = {}; for (const q of r.objects) by[q.id] = (by[q.id] || 0) + 1;
console.log(`dressed, ${sec()}: ${n0} play objects + ${r.objects.length} deco = ${level.objects.length}; ` + Object.entries(by).sort((p, q) => q[1] - p[1]).slice(0, 9).map(([k, v]) => k + ":" + v).join(" "));
for (const n of r.notes) console.log("  " + n.slice(0, 420));
const f = path.join(dir, "lab.gdlvl"), rf = path.join(dir, "lab.route.json"); io.writeGdlvl(f, R.rec, level); fs.writeFileSync(rf, JSON.stringify({ events }));
if (!a.includes("--no-shots")) (async () => {
  const at = opt("--at") ? opt("--at").split(",").map(Number) : o.sections.flatMap(s => { const u = o.tOfX(Math.max(0, s.x0)), v = o.tOfX(s.x1); return [u + (v - u) * 0.36, u + (v - u) * 0.78]; }), W = require("./wbshots.js"), row = W.loadRow(f, rf);
  for (let i = 0, n = 1; i < at.length; i += 8, n++) { const s = await W.shots(row, { at: at.slice(i, i + 8), zoom: +opt("--zoom", 0), out: path.join(dir, `sheet_${n}.png`) }); console.log(s.out || s.skipped, sec()); }
})();
