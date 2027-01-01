// tools/mixplan.js and GDLM 139 Shapeshift, the level made with it: every change of mode hangs in mid-air, sections are of uneven length and change, every stretch is played,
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
// every change hangs in the air: he neither stands when the gate takes him nor for a moment before it, and no ledge waits for him
const P = L.P, mid = P.gates.filter(g => g.mid), stands = mid.filter(g => { const t = P.tickOf(g.b); return P.path.slice(t - 24, t + 2).some(p => p.grounded) || (r.path.slice(t - 24, t + 1).every(p => Math.abs(p.y - r.path[t].y) < 0.01)); });
ok(mid.length >= 12 && !stands.length, mid.length + " changes of mode, all in mid-air " + stands.map(g => g.kind + " " + g.b).join(" "));
ok(mid.length === st.length - 1, "no change of mode is made any other way (" + (st.length - 1) + ")");
// and the sections are not alike: some without a change, one with many, short and long
const inside = LAB.SECTIONS.map(S => S.parts.map(q => (MIX.MOMENTS[q[0]] || {}).mode || q[0]).filter((m, i, a) => i && m !== a[i - 1]).length), long = LAB.SECTIONS.map(S => S.parts.reduce((a, q) => a + q[1], 0));
ok(inside.some(n => !n) && inside.some(n => n >= 5), "changes inside the sections: " + inside.join(", ")); ok(Math.max(...long) >= 2 * Math.min(...long), "beats a section: " + long.join(", "));
for (const home of ["cube", "robot", "ball", "spider", "ship"]) { const p = MIX.recipe(home, 64, 5), g = p.filter(q => q[0] !== home && !MIX.MOMENTS[q[0]]), n = p.reduce((a, q) => a + q[1], 0);
  ok(g.length >= 1 && g.every(q => q[1] >= MIX.VISIT) && p.some(q => MIX.MOMENTS[q[0]]) && p[p.length - 1][0] === home && n <= 64, "recipe " + home + ": " + p.map(q => q[0] + " " + q[1]).join(", ")); }
process.exit(bad ? 1 : 0);
