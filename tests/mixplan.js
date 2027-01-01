// tools/mixplan.js and GDLM 139 Shapeshift, the level made with it: a section leaves its home mode and comes back, every visit is played, each has its moment,
// no press can be left out, every gate is fair, a dash has room at its end, and `recipe` writes such sections by itself.
// Usage: node tests/mixplan.js   (~10 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), BP = require("../lib/beatplan.js"), MIX = require("../tools/mixplan.js"), LAB = require("../tools/mixlab.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const F = path.join(ROOT, "levels", LAB.BASE + ".gdlvl"), lv = readGdlvl(F).level, ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
const v = BP.vet(GD, lv.objects, lv.header, ev, { t0: LAB.T0, period: LAB.PERIOD });
ok(v.clears, "the committed level clears with its planned presses" + (v.why ? " (" + v.why + ")" : "")); ok(!v.skips.length, "no press can be left out " + v.skips.join(" "));
const least = Math.min(...v.wins.map(q => q.ms)); ok(least >= 95, "the tightest press has " + least + " ms");
const w = GD.playWorld(GD.makeWorld(lv.objects, lv.header)), r = GD.run(w, ev), un = require("../tools/transitions.js").routeChecks(GD, w, ev, r.path).filter(q => q.fail); ok(!un.length, "every change of mode is fair to a hand that holds or lets go");
const L = LAB.build(); ok(L.events.length === ev.length && L.events.every((e, i) => e.tick === ev[i].tick), "the builder still gives this route");
// stretches in one mode, as the game goes: every one is played, and every section comes back to a mode it left
const st = []; r.path.forEach((p, i) => { const l = st[st.length - 1]; if (!l || l.mode !== p.mode) st.push({ mode: p.mode, a: i, b: i }); else l.b = i; });
const thin = st.slice(0, -1).filter(s => ev.filter(e => e.tick >= s.a - 24 && e.tick <= s.b).length < 3); ok(!thin.length, st.length - 1 + " changes of mode, 3+ inputs in every stretch " + thin.map(s => s.mode + " " + (s.a / 240).toFixed(1)).join(" "));
for (const S of LAB.SECTIONS) { const m = S.parts.map(q => q[0]), mom = m.filter(q => MIX.MOMENTS[q]).length; ok(m.filter(q => q === S.home).length >= 2 && m.some(q => q !== S.home), S.name + ": leaves " + S.home + " and comes back, " + mom + " moment(s)"); }
for (const home of ["cube", "robot", "ball", "spider", "ship"]) { const p = MIX.recipe(home, 64, 5), g = p.filter(q => q[0] !== home && !MIX.MOMENTS[q[0]]), n = p.reduce((a, q) => a + q[1], 0);
  ok(g.length >= 1 && g.every(q => q[1] >= MIX.VISIT) && p.some(q => MIX.MOMENTS[q[0]]) && p[p.length - 1][0] === home && n <= 64, "recipe " + home + ": " + p.map(q => q[0] + " " + q[1]).join(", ")); }
process.exit(bad ? 1 : 0);
