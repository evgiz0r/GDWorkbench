#!/usr/bin/env node
// node tools/hell/build.js [--bare] [--only n] [--out levels/x.gdlvl] [--route]      GDLM 143, the whole Hellgate song: play (play.js) + look (look.js) -> levels/gdlm_143_hellgate.gdlvl
"use strict";
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, writeGdlvl } = require("../io.js"), H = require("./play.js"), ROOT = path.join(__dirname, "../..");
const a = process.argv, arg = k => { const i = a.indexOf(k); return i > 0 && a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : null; }, t = Date.now();
const L = H.build({ only: +arg("--only") || 0 }); console.log("play made in", ((Date.now() - t) / 1000).toFixed(1), "s, presses", L.events.filter(e => e.type === "press").length);
const D = a.includes("--bare") ? L : require("./look.js").dress(L), out = path.resolve(ROOT, arg("--out") || "levels/" + H.BASE + ".gdlvl"), rec = GD.newRecord(H.NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", H.SONG);
const set = (h, k, v) => new RegExp("(^|,)" + k + ",").test(h) ? h.replace(new RegExp("(^|,)" + k + ",[^,]*"), "$1" + k + "," + v) : h + "," + k + "," + v;
fs.mkdirSync(path.dirname(out), { recursive: true }); writeGdlvl(out, rec, { header: set(D.header, "kA13", "0"), objects: D.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events }));
console.log("wrote", path.relative(ROOT, out), D.objects.length, "objects,", ((Date.now() - t) / 1000).toFixed(1), "s");
// --route: the plan's own presses kept as the level's saved route (tools/solutions.js), which judge.js, report.js and the viewer read
if (a.includes("--route")) { const { readGdlvl } = require("../io.js"), S = require("../solutions.js"), R = readGdlvl(out), w = GD.makeWorld(R.level.objects, R.level.header), q = GD.run(w, L.events).path, e = q[q.length - 1]; if (e.dead || !e.done) throw new Error("the plan dies at x " + Math.round(e.x)); S.put(R.levelStr, { ok: true, events: L.events, kind: "human", why: "the build's own plan", plan: S.planCommit(), name: R.name }, R.level, w); console.log("route saved,", ((Date.now() - t) / 1000).toFixed(1), "s"); }
