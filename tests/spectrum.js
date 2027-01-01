// GDLM 138, the new Rainbow Road (tools/spectrum/; SPECTRUM.md): the committed level clears with its planned presses, no press can be left out, every change gives
// half a second, every real object is hidden from the first frame on, no colour GD draws white, no way out of a flown part, a hand can fly it.
// Usage: node tests/spectrum.js   (~20 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), BP = require("../lib/beatplan.js"), FH = require("../lib/flyhand.js"), PL = require("../tools/spectrum/play.js"), BU = require("../tools/spectrum/build.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; }, FLY = ["wave", "ship", "swing"];
const F = path.join(ROOT, "levels", BU.BASE + ".gdlvl"), lv = readGdlvl(F).level, ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
const v = BP.vet(GD, lv.objects, lv.header, ev, { t0: PL.T0, period: PL.PERIOD, cap: 24 });
ok(v.clears, "clears with the planned presses" + (v.why ? " (" + v.why + ")" : "")); ok(!v.skips.length, "no press can be left out (" + v.skips.join(" ") + ")");
const foot = v.wins.filter(q => q.mode !== "ship"), least = Math.min(...foot.map(q => q.ms)); ok(least >= 75, "the tightest press off the ship has " + least + " ms");
const w = GD.makeWorld(lv.objects, lv.header), run = GD.run(w, ev), p = run.path, modes = []; for (const q of p) if (modes[modes.length - 1] !== q.mode) modes.push(q.mode);
ok(modes.join() === "cube,robot,ball,ship,wave,spider,swing,cube", "modes in order: " + modes.join(" ")); ok(p.every(q => q.y > 200), "never near GD's ground");
// the old level showed its plain blocks in the very first frame: they were hidden by a trigger (Evgeni 2026-12-29)
const bare = lv.objects.filter(o => [1, 8, 39, 1705, 1755].includes(o.id) && o.props[135] !== "1").length; ok(!bare, "every real block and hazard is hidden by itself, not by a trigger: " + bare + " bare");
ok(!lv.objects.some(o => [1006, 50, 497, 236].includes(o.id)), "no pulse, no circle GD pulses by itself"); ok(require("../tools/channels.js").check(lv).ok, "no colour channel GD would draw white");
let top = 0; for (const o of lv.objects) for (const g of (o.props[57] || "").split(".")) top = Math.max(top, +g); ok(top <= 9999, "groups within GD's 9999 (" + top + ")");
const L = BU.build(), E = L.E; ok(L.events.length === ev.length && L.events.every((e, i) => e.tick === ev[i].tick), "the builder still gives this route");
const tr = require("../tools/transitions.js").routeChecks(GD, w, ev, p).filter(q => q.fail); ok(!tr.length, "every change gives half a second" + tr.map(q => " / " + q.t + " s " + q.change).join(""));
const outs = []; let st = GD.startState(w), j = 0, h = false; st.used = [];
for (let t = 0; t < p.length - 1; t++) { if (t % 60 === 0 && FLY.includes(st.mode)) for (const tap of [0, -1, 36, 60, 96]) { const q = GD.cloneState(st); let was = h;
    for (let k = 0; k < 480 && !q.dead && !q.done; k++) { const g = tap < 0 || tap > 0 && k % tap < tap / 2; GD.step(w, q, { press: g && !was, held: g }); was = g; if (!FLY.includes(q.mode)) break; if (q.y < E.lo(q.x) - 45 || q.y > E.hi(q.x) + 45) { outs.push((t / 240).toFixed(2) + " s " + st.mode + " tap " + tap); break; } } }
  let pr = false; while (j < ev.length && ev[j].tick === t) { h = ev[j].type === "press"; pr = h; j++; } GD.step(w, st, { press: pr, held: h }); }
ok(!outs.length, "nobody gets out of a flown part" + (outs.length ? ": " + outs.slice(0, 6).join("; ") : ""));
for (const m of FLY) { const a = p.findIndex(q => q.mode === m), b = a + p.slice(a).findIndex(q => q.mode !== m), r = FH.rate(GD, w, run, { mode: m, events: ev, a: a + 12, b: b - 24, trials: 12, every: 60 }); ok(r.worst <= 0.26, `an unsteady hand can fly the ${m} (worst spot ${Math.round(100 * r.worst)}%)`); }
const TL = require("../tools/turnload.js"), most = Math.round(Math.max(...TL.load(lv, ev).map(r => r.turn))); ok(most <= TL.LIMIT, "GD never turns more than " + TL.LIMIT + " objects at once (" + most + ")");
process.exit(bad ? 1 : 0);
