// node tools/scenelab.js [scene,scene,...] [--secs 6.6] [--at 0.5] [--look ember] [--out dir] [--n 2] [--row 5] [--end 3]   (--end: a last spike that many seconds before the end, so the ending plays: the torches)
// The places behind the play (tools/hellscenes.js) looked at one by one: a flat run with a few structures of each kind, every
// scene for one part, dressed by the living forge, and a sheet of frames per scene (tools/wbshots.js, the workbench viewer's own
// drawing). For judging and iterating a background without building a level (Evgeni 2026-12-22: "iterate on the background decor
// to make it prettier as well"). ~20 s for all scenes. Writes <out>/lab.gdlvl, lab.route.json, sheet.png (default /tmp/scenelab).
"use strict";
const fs = require("fs"), path = require("path"), io = require("./io.js"), GD = io.GD, F = require("./forgedeco.js"), H = require("./hellscenes.js");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const SRC = io.readGdlvl(path.join(__dirname, "..", "levels", "gdlm_110_hellgate_90.gdlvl"));
const names = a[0] && !a[0].startsWith("--") ? a[0].split(",") : Object.keys(H.SCENES), SECS = +opt("--secs", 6.62), dir = opt("--out", "/tmp/scenelab"), nShot = +opt("--n", 2), PXS = 311.58, ROW = +opt("--row", 5);   // the row the run stands on: 5 shows the horizon and the lake under it
fs.mkdirSync(dir, { recursive: true });
const o = (id, c, r) => ({ id, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} }), objs = [];
const per = Math.round(SECS * PXS / 30), W = per * names.length + 30;
for (let c = 0; c < W; c++) { objs.push(o(1, c, ROW - 1), o(1, c, ROW)); if (c % 23 > 15) for (let r = ROW + 7; r < ROW + 9 + (c >> 5) % 3; r++) objs.push(o(1, c, r)); }
objs.push(Object.assign(o(3801, 0, ROW + 1), { props: { 57: "9990", 135: "1" } }));   // born on the run (make.js spec.spawn)
if (opt("--end")) objs.push(o(8, W - 1 - Math.round(+opt("--end") * PXS / 30), ROW + 9));   // out of the run's way: it only marks where the play stops
const level = { objects: objs, header: SRC.level.header.replace(/(^|,)kA(4|36),[^,]*/g, "") + ",kA4,0,kA36,9990" };
const spec = { dress: { style: "forge", scenes: names }, grid: { bpm: 145.01, t0: 0 }, moments: [], sectionsInfo: names.map((n, i) => ({ from: i * per, to: (i + 1) * per + (i === names.length - 1 ? 30 : 0), kind: "groove", mode: "cube", look: opt("--look") })) };
const r = F.dress(level, F.optionsFor(GD, level, [], spec)); level.objects.push(...r.objects); level.header = r.header;
r.notes.forEach(n => /^places/.test(n) && console.log(n));
const f = path.join(dir, "lab.gdlvl"); io.writeGdlvl(f, SRC.rec, level);
fs.writeFileSync(path.join(dir, "lab.route.json"), JSON.stringify({ events: [] }));
const at = opt("--shots", "").split(",").filter(Boolean); if (!at.length) names.forEach((n, i) => { for (let k = 0; k < nShot; k++) at.push((i * SECS + SECS * (0.42 + 0.5 * k / Math.max(1, nShot - 1 || 1))).toFixed(2)); });
const q = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "wbshots.js"), f, "--route", path.join(dir, "lab.route.json"), "--at", at.join(","), "--n", "0", "--out", path.join(dir, "sheet.png")], { encoding: "utf8", windowsHide: true });
console.log((q.stdout || "").split("\n").slice(0, 12).join("\n"), (q.stderr || "").slice(0, 600)); console.log(path.join(dir, "sheet.png"));
