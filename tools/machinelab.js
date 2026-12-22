// node tools/machinelab.js [--out dir] [--at t1,t2]
// The machines inside the living forge's structures (tools/forgedeco.js MOTIF, BELT), one kind per part, over a floor thick enough
// to hold them: a flat run, dressed, and a sheet of frames in the workbench viewer's own drawing. The structures' counterpart of
// tools/scenelab.js, to judge a new machine or belt before a level is built with it. ~10 s. Writes <out>/lab.gdlvl, sheet.png.
"use strict";
const fs = require("fs"), path = require("path"), io = require("./io.js"), GD = io.GD, F = require("./forgedeco.js");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, dir = opt("--out", "/tmp/machinelab"), PER = 34, N = 6, W = PER * N + 20;
const SRC = io.readGdlvl(path.join(__dirname, "..", "levels", "gdlm_110_hellgate_90.gdlvl")), objs = [];
const o = (id, c, r) => ({ id, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} });
for (let c = 0; c < W; c++) { for (let r = 0; r < 5; r++) objs.push(o(1, c, r)); if (c % 20 > 8) for (let r = 9; r < 12; r++) objs.push(o(1, c, r)); }
objs.push(Object.assign(o(3801, 0, 5), { props: { 57: "9990", 135: "1" } }));   // born on the run (make.js spec.spawn)
const level = { objects: objs, header: SRC.level.header.replace(/(^|,)kA(4|36),[^,]*/g, "") + ",kA4,0,kA36,9990" };
const spec = { dress: { style: "forge" }, grid: { bpm: 145.01, t0: 0 }, moments: [], sectionsInfo: Array.from({ length: N }, (_, i) => ({ from: i * PER, to: (i + 1) * PER + (i === N - 1 ? 20 : 0), kind: "groove", mode: "cube" })) };
const r = F.dress(level, F.optionsFor(GD, level, [], spec)); level.objects.push(...r.objects); level.header = r.header;
console.log(r.notes.find(n => /^structures/.test(n)));
fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, "lab.gdlvl"), rf = path.join(dir, "lab.route.json"); io.writeGdlvl(f, SRC.rec, level); fs.writeFileSync(rf, JSON.stringify({ events: [] }));
const q = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "wbshots.js"), f, "--route", rf, "--at", opt("--at", "1.2,4.4,7.7,11,14.3,17.5"), "--n", "0", "--out", path.join(dir, "sheet.png")], { encoding: "utf8", windowsHide: true });
console.log((q.stdout || "").split("\n")[0], (q.stderr || "").slice(0, 400));
