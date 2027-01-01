// GDLM 140 "Claude Slop" (tools/slop/; SLOP.md): the committed level clears with its planned presses, every change gives half a second, every real object is hidden from the
// first frame on, no colour GD draws white, groups and turned objects within GD's limits, a hand can fly it, and every line he types stays long enough to be read.
// Usage: node tests/slop.js   (~30 s)
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), FH = require("../lib/flyhand.js"), BU = require("../tools/slop/build.js"), PL = require("../tools/slop/play.js"), { LINES } = require("../tools/slop/script.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const F = path.join(ROOT, "levels", BU.BASE + ".gdlvl"), lv = readGdlvl(F).level, ev = JSON.parse(fs.readFileSync(F.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
const w = GD.makeWorld(lv.objects, lv.header), run = GD.run(w, ev), p = run.path, last = p[p.length - 1], modes = []; for (const q of p) if (modes[modes.length - 1] !== q.mode) modes.push(q.mode);
ok(!last.dead && last.x > p.reduce((m, q) => Math.max(m, q.x), 0) - 1 && p.length > 140 * 240, "clears with the planned presses, " + (p.length / 240).toFixed(1) + " s"); ok(modes.join() === "cube,ship,wave,ball,robot,spider,ufo,ball,swing,cube,wave,cube", "modes in order: " + modes.join(" ")); ok(p.every(q => q.y > 90), "never near GD's ground");
const bare = lv.objects.filter(o => [1, 8, 39, 1705, 1755].includes(o.id) && o.props[135] !== "1").length; ok(!bare, "every real block and hazard is hidden by itself: " + bare + " bare"); ok(require("../tools/channels.js").check(lv).ok, "no colour channel GD would draw white");
let top = 0; for (const o of lv.objects) for (const g of (o.props[57] || "").split(".")) top = Math.max(top, +g); ok(top <= 9999, "groups within GD's 9999 (" + top + ")");
const L = BU.build(), E2 = BU.soft(L); ok(E2.length === ev.length && E2.every((e, i) => e.tick === ev[i].tick), "the builder still gives this route");
const tr = require("../tools/transitions.js").routeChecks(GD, w, ev, p).filter(q => q.fail); ok(!tr.length, "every change gives half a second" + tr.map(q => " / " + q.t + " s " + q.change).join(""));
const wins = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/slop/windows.json"), "utf8")), SHOW = q => q.b > 84 && q.b < 96, foot = wins.filter(q => !["ship", "swing"].includes(q.mode) && !SHOW(q)), demon = wins.filter(SHOW); ok(Math.min(...foot.map(q => q.ms)) >= 125, "the tightest press off ship and swing has " + Math.min(...foot.map(q => q.ms)) + " ms");
for (const m of ["ship", "wave", "ufo", "swing"]) { const a = p.findIndex(q => q.mode === m), b = a + p.slice(a).findIndex(q => q.mode !== m), r = FH.rate(GD, w, run, { mode: m, events: ev, a: a + 12, b: b - 24, trials: 12, every: 60 }); ok(r.worst <= 0.26, `an unsteady hand can fly the ${m} (worst ${Math.round(r.worst * 100)}%)`); }
// 15 letters a second is fast reading; the two short joke lines are allowed it
const fast = LINES.filter(([a, b, , s]) => s.length / ((Math.min(b, PL.ENDB) - a) * PL.PERIOD) > 17.5); ok(!fast.length, "every line can be read in its time" + fast.map(q => " / " + q[3] + " " + (q[3].length / ((q[1] - q[0]) * PL.PERIOD)).toFixed(1)).join(""));
// Evgeni 2027-01-01: "the insane is not really insane": what the slider says is what he plays; and his words come after the black
ok(Math.min(...demon.map(q => q.ms)) <= 110 && Math.min(...demon.map(q => q.ms)) >= 80, "the insane part is the tightest on foot, and fair: " + Math.min(...demon.map(q => q.ms)) + " ms");
ok(LINES[0][0] * PL.PERIOD + PL.T0 >= 1.2, "nothing is said before the black is gone: first words at " + (LINES[0][0] * PL.PERIOD + PL.T0).toFixed(2) + " s");
// "in some places the spikes, you don't see them really"
const seen = require("../tools/slop/look.js").seen(), dim = seen.filter(q => q[1] < 2.3); ok(!dim.length, "what kills stands off the picture in every chapter, contrast " + seen.map(q => q.join(" ")).join(", "));
// "coherency and flow issues ... a bit more balanced in the feeling across the level" (SLOP.md, the review)
const pr = ev.filter(e => e.type === "press").map(e => (e.tick / 240 - PL.T0) / PL.PERIOD), cps = n => { const [, a, b] = PL.PARTS.find(q => q[0] === n); return pr.filter(q => q >= a && q < b).length / ((b - a) * PL.PERIOD); }, flown = Math.min(...wins.filter(q => ["ship", "wave", "ufo", "swing"].includes(q.mode)).map(q => q.ms));
ok(flown >= Math.min(...demon.map(q => q.ms)), "no flown part is tighter than the insane one: " + flown + " ms"); ok(cps("all") >= cps("timing") - 0.01, "the finale has at least the clicks of chapter 2: " + cps("all").toFixed(2) + " / " + cps("timing").toFixed(2) + " a second");
const loose = PL.PARTS.slice(1, 9).filter(([, a]) => !LINES.some(q => q[2] === "human" && q[0] < a + 2.5 && q[1] > a - 5)); ok(!loose.length, "the human's words lead into every chapter" + loose.map(q => " / " + q[0]).join(""));
// 2027-01-01: the sign's group (965) was also given to a flash in chapter 5 that is switched off, and the sign never came. Its group is its own, and it is switched on
const sg = lv.objects.filter(o => o.id === 914).map(o => (o.props[57] || "").split(".")).flat().filter(Boolean), SIG = [...new Set(sg)], tg = lv.objects.filter(o => SIG.includes(o.props[51])), off = tg.filter(o => o.id === 1049 && o.props[56] !== "1"); ok(sg.length && !off.length && lv.objects.filter(o => (o.props[57] || "").split(".").some(g => SIG.includes(g))).every(o => o.x > last.x - 1800), "the workbench's sign has its group to itself and nothing switches it off (" + SIG + ")");
const TL = require("../tools/turnload.js"), R = TL.load(lv, ev), most = Math.round(Math.max(...R.map(r => r.turn))); ok(most <= TL.LIMIT, "GD never turns more than " + TL.LIMIT + " objects at once (" + most + ")");
process.exit(bad ? 1 : 0);
