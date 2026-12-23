// GDLM 125 dollhouse tower (tools/dolltower.js, tools/doll/*.js; TOWERS.md section B): the committed level clears with its planned presses in
// the house it rolls, every room of every floor clears (three houses that hold each room once), no press can be left out in any of them,
// changes give half a second, he never comes near x -30 (GD kills there), groups and colours are ones GD has.
// Usage: node tests/dolltower.js   (~55 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), PL = require("../tools/doll/plan.js"), FO = require("../tools/doll/fold.js"), DT = require("../tools/dolltower.js"), TR = require("../tools/transitions.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const skips = (w, ev) => { const out = []; ev.forEach((e, i) => { if (e.type !== "press") return; const up = ev[i + 1] && ev[i + 1].type === "release" ? i + 1 : -1; if (GD.run(w, ev.filter((_, j) => j !== i && j !== up)).done) out.push((e.tick / 240).toFixed(1)); }); return out; };
const lowX = r => Math.min(...r.path.filter((_, i) => i % 4 === 0).map(q => GD.worldXY(q)[0]));
const F = path.join(ROOT, "levels/lab", DT.BASE + ".gdlvl"), lv = readGdlvl(F).level, ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
{ const full = GD.makeWorld(lv.objects, lv.header), w = GD.playWorld(full), r = GD.run(w, ev), s = r.done ? skips(w, ev) : ["dies"];
  ok(r.done, "the written level clears in the house it rolls"); ok(!s.length, "no press can be left out (" + s.join(" ") + ")"); ok(lowX(r) > -20, "never left of the start: lowest x " + lowX(r).toFixed(0));
  const tr = TR.routeChecks(GD, w, ev, r.path).filter(q => q.fail); ok(!tr.length, "every change gives half a second" + tr.map(q => " / " + q.t + " s " + q.change).join(""));
  const modes = new Set(r.path.map(q => q.mode)); ok(modes.size >= 6, "modes in one house: " + [...modes].join(" ")); ok(require("../tools/channels.js").check(lv).ok, "no colour channel GD would draw white");
  const ids = lv.objects.map(o => (o.props[57] || "").split(".").map(Number)).flat(); ok(ids.reduce((a, b) => Math.max(a, b), 0) <= 9999, "groups within GD's 9999"); ok(!lv.objects.some(o => [1006, 50, 497, 236].includes(o.id)), "no pulse"); }
{ const plan = PL.cached({}), T = DT.folded(plan); for (const v of [0, 1, 2]) { const picks = plan.floors.map((f, k) => (v + k) % Math.max(1, f.rooms.length)), L = DT.bare(plan, T, { fixed: picks }), r = DT.play(plan, T, L.objects, L.header, picks);
    const s = r.ok ? skips(GD.playWorld(GD.makeWorld(L.objects, L.header)), FO.events(plan, picks)) : ["dies"]; ok(r.ok, "house " + r.picks + " clears" + (r.ok ? "" : " " + JSON.stringify(r))); ok(!s.length, "house " + r.picks + ": no press can be left out (" + s.join(" ") + ")");
    if (r.ok) { const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), e = FO.events(plan, picks), g = TR.routeChecks(GD, w, e, GD.run(w, e).path).filter(q => q.fail); ok(!g.length, "house " + r.picks + ": every change gives half a second" + g.map(q => " / " + q.t + " s " + q.change).join("")); } } }
process.exit(bad ? 1 : 0);
