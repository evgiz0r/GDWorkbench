// GDLM 143, the whole Hellgate song built from nothing (tools/hell/): the plan clears, no press can be left out, a button held down never
// plays it for him, every gate is fair, the thirteen places stand where the song changes, and the dressed level in levels/ is played by the same presses.
// Usage: node tests/hell.js   (~25 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), BP = require("../lib/beatplan.js"), H = require("../tools/hell/play.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const L = H.build(), v = BP.vet(GD, L.objects, L.header, L.events, { t0: H.T0, period: H.PERIOD }), F = path.join(ROOT, "levels", H.BASE + ".gdlvl");
ok(v.clears, "the plan clears" + (v.why ? " (" + v.why + ")" : "")); ok(!v.skips.length, "no press can be left out " + v.skips.join(" "));
const least = Math.min(...v.wins.map(q => q.ms)); ok(least >= 95, "the tightest press has " + least + " ms");
const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), r = GD.run(w, L.events), un = require("../tools/transitions.js").routeChecks(GD, w, L.events, r.path).filter(q => q.fail); ok(!un.length, "every gate is fair");
const held = H.held(w, L.P, 0); ok(!held.length, "a button held down never plays five clicks for him " + held.join(" "));
ok(["100", "132", "227", "288", "300", "360", "457", "500"].every(b => L.parts.some(p => p.name !== (L.parts[L.parts.indexOf(p) - 1] || {}).name && p.b === +b)), "a new place on each of the song's big changes");
const ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events; ok(L.events.length === ev.length && L.events.every((e, i) => e.tick === ev[i].tick), "the builder still gives the committed route");
const lv = readGdlvl(F).level, q = GD.run(GD.playWorld(GD.makeWorld(lv.objects, lv.header)), ev); ok(q.done && q.path.length === r.path.length, "the dressed level plays as the bare one");
process.exit(bad ? 1 : 0);
