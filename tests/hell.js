// GDLM 143, the whole Hellgate song built from nothing (tools/hell/): the plan clears, no press can be left out, a button held down never
// plays it for him, every gate is fair, the thirteen places stand where the song changes, and the dressed level in levels/ is played by the same presses.
// Usage: node tests/hell.js   (~25 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), BP = require("../lib/beatplan.js"), H = require("../tools/hell/play.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const L = H.build(), v = BP.vet(GD, L.objects, L.header, L.events, { t0: H.T0, period: H.PERIOD, near: H.near(L.P) }), F = path.join(ROOT, "levels", H.BASE + ".gdlvl");
ok(v.clears, "the plan clears" + (v.why ? " (" + v.why + ")" : "")); ok(!v.skips.length, "no press can be left out " + v.skips.join(" "));
const least = Math.min(...v.wins.map(q => q.ms)); ok(least >= 95, "the tightest press has " + least + " ms");
const lost = BP.saves(GD, L.objects, L.header, L.events, { t0: H.T0, period: H.PERIOD, off: 30 }).filter(q => q.early < 60 && q.late < 60); ok(!lost.length, "a click in the air 30 ms off is saved by the next one " + lost.map(q => q.b).join(" "));
const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), r = GD.run(w, L.events), un = require("../tools/transitions.js").routeChecks(GD, w, L.events, r.path).filter(q => q.fail && !require("../tools/hell/play.js").sizeOnly(q)); ok(!un.length, "every gate is fair");
const held = H.held(w, L.P, 0); ok(!held.length, "a button held down never plays five clicks for him " + held.join(" "));
ok(["100", "132", "227", "288", "300", "360", "457", "500"].every(b => L.parts.some(p => p.name !== (L.parts[L.parts.indexOf(p) - 1] || {}).name && p.b === +b)), "a new place on each of the song's big changes");
const ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events; ok(L.events.length === ev.length && L.events.every((e, i) => e.tick === ev[i].tick), "the builder still gives the committed route");
const lv = readGdlvl(F).level, q = GD.run(GD.playWorld(GD.makeWorld(lv.objects, lv.header)), ev); ok(q.done && q.path.length === r.path.length, "the dressed level plays as the bare one");
// the sign at the end stands clear of him when the level stops, and the big flashes are never plain white (real GD pictures, 2027-01-02)
const sg = lv.objects.filter(o => String(o.props["57"] || "").split(".").includes("9705") && ![901, 1007, 1616].includes(o.id)), xe = q.path[q.path.length - 1].x; ok(sg.length > 30 && Math.max(...sg.map(o => o.x)) < xe - 40, "the sign stands behind him at the end");
const at = s => q.path[Math.round(s * 240)].x, b0 = at(190.1), b1 = at(190.6), white = lv.objects.filter(o => o.id === 899 && o.x > b0 && o.x < b1 && ["7", "8", "9"].every(k => o.props[k] === "255")).length; ok(white < 20, "the bang's sky is not plain white (" + white + ")");
process.exit(bad ? 1 : 0);
