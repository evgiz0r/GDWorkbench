// GDLM 123 turning tower and GDLM 124 dollhouse tower (tools/turntower.js, dollhouse.js, dollrooms.js, brush.js; TOWERS.md): the committed
// levels clear with their planned presses, no press can be left out, every mode change gives half a second, the builders still give these
// routes, the first jump can be seen, and the drum and the fold do what they say.
// Usage: node tests/towers.js   (~3 min: the big level is vetted press by press)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), BP = require("../lib/beatplan.js"), TT = require("../tools/turntower.js"), DH = require("../tools/dollhouse.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
function common(T, modes, most) {
  const name = T.BASE.split("/").pop(), F = path.join(ROOT, "levels", T.BASE + ".gdlvl"), lv = readGdlvl(F).level, ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
  const w = GD.playWorld(GD.makeWorld(lv.objects, lv.header)), run = GD.run(w, ev), p = run.path, got = []; for (const q of p) if (got[got.length - 1] !== q.mode) got.push(q.mode);
  ok(run.done && !run.dead, name + ": clears with the planned presses"); ok(got.join() === modes, name + ": modes in order: " + got.join(" "));
  // the level as it is written, not the builder's plain solids: gates and walls get their last shape while it is dressed
  const L = T.build(), v = BP.vet(GD, lv.objects, lv.header, ev, { t0: 0.05, period: 0.4 }); ok(v.clears && !v.skips.length, name + ": no press can be left out (" + v.skips.join(" ") + ")");
  ok(L.events.length === ev.length && L.events.every((e, i) => e.tick === ev[i].tick), name + ": the builder still gives this route");
  const tr = require("../tools/transitions.js").routeChecks(GD, GD.makeWorld(lv.objects, lv.header), ev, p).filter(q => q.fail); ok(!tr.length, name + ": every change gives half a second" + tr.map(q => " / " + q.t + " s " + q.change).join(""));
  ok(ev[0].tick >= 1.5 * 240, name + ": the first press waits until the picture is up (" + (ev[0].tick / 240).toFixed(2) + " s)");
  const scaled = lv.objects.filter(o => o.id === 2067).map(t => lv.objects.filter(o => (o.props[57] || "").split(".").includes(t.props[51])).length);
  ok(!lv.objects.some(o => [1006, 50, 497, 236].includes(o.id)) && scaled.every(n => n <= 24), name + ": no pulse, no circle GD pulses by itself, a scale trigger only on one small ring (" + scaled.join(" ") + ")"); ok(require("../tools/channels.js").check(lv).ok, name + ": no colour channel GD would draw white");
  const wide = lv.objects.filter(o => o.id === 211 && Math.max(+(o.props[128] || 1), +(o.props[129] || 1)) * 30 > 151 && (o.props || {})[21] !== String(require("../tools/startfade.js").COVER_CH)).length; ok(wide <= 1, name + ": no square wider than 150 but the start cover: " + wide);
  // GD ends behind the last object: hidden platform blocks past the planned end once kept it going after the camera and the turning had stopped
  const lastX = lv.objects.reduce((m, o) => Math.max(m, o.x), 0), endX = L.F ? L.F.x(L.end.x) : L.end.x; ok(lastX < endX + 12, name + ": nothing past the planned end (" + (lastX - endX).toFixed(0) + " units), so the picture lasts as long as GD does");
  const ids = lv.objects.map(o => (o.props[57] || "").split(".").map(Number)).flat(); ok(ids.every(g => g <= 9999), name + ": groups within GD's 9999"); ok(lv.objects.length < most, name + ": " + lv.objects.length + " objects");
  return { L, lv };
}
const TL = common(TT, "cube,ball,ship,robot,cube,ufo,cube,spider,wave,cube,ball,ship,spider,cube", 200000);
// the ways that split both lead through; the count never goes the wrong way (years ago and BC fall, the year climbs) up to 2400 at beat 389, then the time machine runs it all back to 3500 million; what somebody in front of
// the screen reads on the counter is that number, also between the two mirror portals; every time has its picture there, and something of its own that happens
{ const { P, E, objects, header, thorns } = TL.L, { countAt, readCounter, ICON } = require("../tools/turntime.js"), { SKINS, YEARS } = require("../tools/turnskins.js"), { PLACES } = require("../tools/turnplaces.js"), ways = BP.ways(GD, objects, header, P); ok(P.forks.length === 3 && E.isles.length === 3 && !ways.length, "turning tower: three islands, both ways round each are open " + JSON.stringify(ways)); ok(thorns.length > 15, "turning tower: " + thorns.length + " posts in the open parts");
  const PEND = require("../tools/turnplay.js").ENDB, BACK = 389, run = (b0, b1, dir) => { let was = countAt(YEARS, b0), wrong = 0; const units = [was.unit]; for (let b = b0 + 0.25; b <= b1; b += 0.25) { const q = countAt(YEARS, b), up = (q.unit === "THE YEAR") === (dir > 0); if (q.unit !== was.unit) units.push(q.unit); else if (up ? q.n < was.n : q.n > was.n) wrong++; was = q; } return { wrong, units: units.join(), n: was.n }; }, there = run(0, BACK, 1), home = run(BACK, PEND, -1);
  ok(!there.wrong && there.n === 2400 && there.units === "MILLION YEARS AGO,THOUSAND YEARS AGO,YEARS BC,THE YEAR" && countAt(YEARS, 277).n === 2027 && countAt(YEARS, 288).n === 2030 && countAt(YEARS, 365).n === 2040 && countAt(YEARS, 368).n === 2100, "turning tower: the count runs forward, slowly from 2027, robots build in 2030, space by 2040 (Evgeni 2026-12-27), teleportation in 2100, on to " + there.n);
  ok(!home.wrong && home.n === 3500 && home.units === "THE YEAR,YEARS BC,THOUSAND YEARS AGO,MILLION YEARS AGO", "turning tower: then it runs back to where it began, " + home.n + " million years ago");
  const bad2 = [5, 60, 95.5, 170, 184.1, 190, 231, 250, 263.9, 264.1, 300, 415].filter(b => readCounter(YEARS, b, [184, 264]) !== String(countAt(YEARS, b).n)); ok(!bad2.length, "turning tower: the counter reads right also while the picture is turned round " + bad2.join(" "));
  ok(SKINS.every(q => ICON[q.icon]) && new Set(SKINS.map(q => q.icon)).size === SKINS.length - 1 && SKINS[0].icon === SKINS[SKINS.length - 1].icon, "turning tower: every time has its own picture on the counter, the last is the first again"); ok(SKINS.every((q, i) => PLACES.some(([a, b]) => a <= q.b && b >= (SKINS[i + 1] ? SKINS[i + 1].b : 416))), "turning tower: something happens in every time, the two towers too"); }
// where a flight ends: no roof or ledge has its front edge in the way he comes down (Evgeni 2026-12-27: "that block in the transition ... on the top. I hit it like 4 times"), and the gate stands on the ledge, with something drawn under it
{ const { P } = TL.L, fl = m => ["ship", "ufo", "wave", "swing"].includes(m), hit = []; for (const g of P.gates) if (fl(g.mode) && !fl(g.kind) && g.kind !== "mini" && g.kind !== "big") for (const p of P.pads) if (p.dir < 0 && p.x0 > g.x - 260 && p.x0 < g.x + 60) { const q = P.path.find(v => v.x >= p.x0); if (q && p.y - q.y < 130 && p.y > q.y - 60) hit.push(g.kind + " " + g.b + ": " + (p.y - q.y).toFixed(0)); }
  ok(!hit.length, "turning tower: nothing with its front in the way where a flight ends " + hit.join(", ")); ok(P.piers.length >= 3, "turning tower: a pier under each ledge a flight ends on"); }
// under him the wall does not shift, a quarter turn away it stands on the tower's edge
{ const R = 305, d = new TT.Drum({ W: 30, turns: [{ a: 500, b: 4000, R }], group: () => 1 }), near = d.shift(1000, 1000, 0), edge = d.shift(1000 + R * Math.PI / 2, 1000, 0);
  ok(Math.abs(near[0]) < 1e-9 && Math.abs(near[1]) < 1e-9, "drum: no shift under the player"); ok(Math.abs(R * Math.PI / 2 + edge[0] - R) < 1e-6, "drum: a quarter turn away stands at the radius");
  ok(d.shift(300, 100, 0).join() === "0,0" && d.shift(900, 200, 0).join() === d.shift(900, 500, 0).join(), "drum: outside its stretch nothing moves, and it waits for him before it turns"); }
{ const { thorn } = require("../tools/brush.js"), T = [[[0, 0], [30, 40], 1], [[0, 0], [30, 40], -1], [[0, 50], [30, 0], 1], [[0, 0], [30, 0], -1]].map(([a, b, side]) => { const [p, q, t] = thorn(a, b, side, { half: 8, h: 20 }), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n = [b[0] - a[0], b[1] - a[1]];
  return { square: Math.abs((t[0] - m[0]) * n[0] + (t[1] - m[1]) * n[1]), on: Math.abs((m[0] - a[0]) * n[1] - (m[1] - a[1]) * n[0]), side: Math.sign(t[1] - m[1]) === side, h: Math.hypot(t[0] - m[0], t[1] - m[1]) }; });
  ok(T.every(r => r.square < 1e-6 && r.on < 1e-6 && r.side && Math.abs(r.h - 20) < 1e-6), "brush: a thorn stands square on a sloping edge, over or under it"); }
// two stretches turn, no more (Evgeni 2026-12-23: "2 times tower is enough. 1 in both direction"), the first run to the right, the second to the left; two mirror portals turn the picture round, one there and one back
{ const S = require("../tools/turnskins.js").SKINS, F = path.join(ROOT, "levels", TT.BASE + ".gdlvl"), lv = readGdlvl(F).level, m = lv.objects.filter(o => o.id === 45 || o.id === 46), xs = id => [...new Set(m.filter(o => o.id === id).map(o => o.x))];
  const t = S.map((q, i) => q.r ? (S[i + 1] ? S[i + 1].b : 417) - q.b : 0), share = t.reduce((a, b) => a + b, 0) / 417; ok(t.filter(Boolean).length === 2 && share < 0.3, "turning tower: " + t.filter(Boolean).length + " stretches turn, " + Math.round(100 * share) + "% of the run");
  ok(xs(45).length === 1 && xs(46).length === 1 && xs(45)[0] < xs(46)[0], "turning tower: one mirror portal there, one back"); }
const { L } = common(DH, "cube,ship,ball,swing,cube,spider,cube", 15000);
{ const F = L.F, W = F.W; ok(Math.abs(F.x(F.F[1] + 10) - (F.XR - 10)) < 1e-6 && Math.abs(F.x(F.F[2] + 10) - (F.XL + 10)) < 1e-6 && W > 0, "fold: odd rooms run left from the right wall, even rooms right from the left wall"); ok(F.trig({ id: 901, x: F.F[1] + 50, y: 0, props: {} }).props["170"] === "41" && !F.trig({ id: 901, x: 50, y: 0, props: {} }).props["170"], "fold: a trigger in a turned room walks that room's channel"); }
process.exit(bad ? 1 : 0);
