#!/usr/bin/env node
// node tools/pulselab.js [--check]  -> levels/lab/gdlm_pulse_lab.gdlvl + .probe.json  (LABS.md "Pulse lab")
//
// Which round shapes does GD grow and shrink with the music by itself? (Evgeni 2026-12-13 on the RGB dream v21: "when i say
// pulsing i mean that object scale up and down, its still there"). The v21 probe log showed every 497 disk of the RGB dream
// scaling 0.4x-1.7x with no scale trigger in the level, while the bgart lab's 497 disks (GD-tested, "yours is fine") stay
// still. The two levels write 497 differently: the RGB dream with uniform scale key 32 (and No Touch 121 on most), bgart with
// 128 / 129 only. This lab puts each variant and each candidate circle id in its own watched group over a flat no-press cube
// run with Ichor playing; the probe mod's watch logs each object's scale every 24 ticks.
//   In GD (his go): node tools/probe.js play file:levels/lab/gdlm_pulse_lab.gdlvl --launch --events levels/lab/gdlm_pulse_lab.probe.json
//   Then: per group, min / max of the watched scale -> which variants pulse (tools/growpulse.js NATIVE takes the answer).
"use strict";
const path = require("path"), fs = require("fs");
const { GD, writeGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_pulse_lab.gdlvl");
const NAME = "GDLM pulse lab", SONG = 644761, OFFSET = 15;
// [label, id, props]: 497 written each way our tools do, then the other round ids
const ST = [
  ["497 key 32", 497, { 32: "1.4" }],
  ["497 128/129", 497, { 128: "1.4", 129: "1.4" }],
  ["497 32 + 121", 497, { 32: "1.4", 121: "1" }],
  ["497 128/129 + 121", 497, { 128: "1.4", 129: "1.4", 121: "1" }],
  ["497 plain", 497, {}],
  ["1764", 1764, {}], ["1765", 1765, {}], ["236 d_circle_01", 236, {}],
  ["50 d_ball_01", 50, {}], ["148 d_ball_07", 148, {}], ["405 d_ball_09", 405, {}],
  ["222 roundCloud", 222, {}], ["1293 gradient", 1293, {}], ["211 square 32", 211, { 32: "1.4" }],
];
const G0 = 101, GAP = 12 * 30, X0 = 300;
const o = (id, x, y, p = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, p) });
const objs = [];
ST.forEach(([label, id, p], i) => {
  const x = X0 + i * GAP, g = String(G0 + i);
  for (let j = 0; j < 4; j++) objs.push(o(id, x + j * 60, 150 + (j % 2) * 40, Object.assign({ 21: "1", 24: "-1", 57: g }, p)));
  objs.push(o(914, x + 90, 260, { 31: Buffer.from(label).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"), 32: "0.5" }));
});
const endX = X0 + ST.length * GAP + 600;
objs.push(o(1, endX, -300));
const header = "kS38,1_40_2_40_3_60_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|1_255_2_255_3_255_11_255_12_255_13_255_4_-1_6_1_7_1_15_1_18_0_8_1,kA2,0,kA4,0,kA13," + OFFSET;
const level = { header, objects: objs };
const w = GD.makeWorld(objs, header), r = GD.run(w, []);
const ticks = r.path.length;
if (process.argv.includes("--check")) { console.log(`no-press run: ${r.dead ? "DIES" : "clears"}, ${ticks} ticks, ${ST.length} stations`); }
const rec = GD.makeRecord ? GD.makeRecord(NAME, SONG) : null;
const base = rec || require("./io.js").readGdlvl(path.join(ROOT, "levels/lab/gdlm_rgb_dream.gdlvl")).rec;
GD.setField(base, "k2", "s", NAME); GD.setField(base, "k45", "i", String(SONG));
writeGdlvl(OUT, base, level);
const stations = ST.map(([label], i) => ({ n: i + 1, name: label, groups: [G0 + i] }));
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/pulselab.js", attempts: 1,
  runs: [{ label: "no press", events: [] }], stations,
  watch: { groups: stations.map(s => s.groups[0]), every: 24, shots: [480, 1440, 2400], half: true },
  note: "which round shapes / scale keys GD pulses with the music by itself (scale per watched object over the run)" }, null, 1));
console.log("wrote", path.relative(ROOT, OUT), "+ .probe.json;", ST.length, "stations, groups", G0, "-", G0 + ST.length - 1, ", run", (ticks / 240).toFixed(1), "s");
