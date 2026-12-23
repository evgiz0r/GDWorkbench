// GDLM 122 Canvas Run (tools/gallery.js, gallerylook.js, gallerypaint.js; GALLERY.md): the committed level clears with its planned presses on
// the song's beats, no press can be left out, every gate change gives half a second, nothing pulses, no colour GD draws white.
// Usage: node tests/gallery.js   (~20 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), BP = require("../lib/beatplan.js"), GA = require("../tools/gallery.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const F = path.join(ROOT, "levels", GA.BASE + ".gdlvl"), lv = readGdlvl(F).level, ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
const v = BP.vet(GD, lv.objects, lv.header, ev, { t0: GA.T0, period: GA.PERIOD, cap: 24 });
ok(v.clears, "clears with the planned presses" + (v.why ? " (" + v.why + ")" : "")); ok(!v.skips.length, "no press can be left out (" + v.skips.join(" ") + ")");
const least = Math.min(...v.wins.map(q => q.ms)); ok(least >= 95, "the tightest press has " + least + " ms");
const p = GD.run(GD.makeWorld(lv.objects, lv.header), ev).path, modes = []; for (const q of p) if (modes[modes.length - 1] !== q.mode) modes.push(q.mode);
ok(modes.join() === "cube,ball,wave,ship,robot,spider,swing,ship,cube,ball,wave,cube", "modes in order: " + modes.join(" "));
ok(p.every(q => q.y > 200), "never near GD's ground (lowest " + Math.min(...p.map(q => q.y)).toFixed(0) + ")");
ok(!lv.objects.some(o => [1006, 2067, 50, 497, 236].includes(o.id)), "no pulse, no scale trigger, no circle GD pulses by itself");
ok(require("../tools/channels.js").check(lv).ok, "no colour channel GD would draw white");
const wide = lv.objects.filter(o => o.id === 211 && Math.max(+(o.props[128] || 1), +(o.props[129] || 1)) * 30 > 151).length; ok(!wide, "no square wider than 150 (GD would blink it out): " + wide);
const ids = lv.objects.map(o => (o.props[57] || "").split(".").map(Number)).flat(); ok(Math.max(...ids) <= 9999, "groups within GD's 9999");
const bg = GA.build(); ok(bg.events.length === ev.length && bg.events.every((e, i) => e.tick === ev[i].tick), "the builder still gives this route");
const tr = require("../tools/transitions.js").routeChecks(GD, GD.makeWorld(lv.objects, lv.header), ev, p).filter(q => q.fail);
ok(!tr.length, "every change gives half a second, button up, held or tapped" + tr.map(q => " / " + q.t + " s " + q.change).join(""));
// nobody gets out of a flown part: from every quarter second, button up, held or tapped at three rhythms (a hole after the wave's slide, 2026-12-23)
const w = GD.makeWorld(lv.objects, lv.header), E = bg.E, outs = []; let st = GD.startState(w), j = 0, h = false;
for (let t = 0; t < p.length - 1; t++) { if (t % 60 === 0 && ["wave", "ship", "swing"].includes(st.mode)) for (const tap of [0, -1, 36, 60, 96]) { const q = { ...st, used: (st.used || []).slice() }; let was = h;
    for (let k = 0; k < 480 && !q.dead && !q.done; k++) { const g = tap < 0 || tap > 0 && k % tap < tap / 2; GD.step(w, q, { press: g && !was, held: g }); was = g; if (!["wave", "ship", "swing"].includes(q.mode)) break;
      if (q.y < E.lo(q.x) - 45 || q.y > E.hi(q.x) + 45) { outs.push((t / 240).toFixed(2) + " s " + st.mode + " tap " + tap); break; } } }
  let pr = false; while (j < ev.length && ev[j].tick === t) { h = ev[j].type === "press"; pr = h; j++; } GD.step(w, st, { press: pr, held: h }); }
ok(!outs.length, "nobody gets out of a flown part" + (outs.length ? ": " + outs.length + " ways, " + outs.slice(0, 6).join("; ") : ""));
process.exit(bad ? 1 : 0);
