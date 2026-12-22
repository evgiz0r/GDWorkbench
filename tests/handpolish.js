// node tests/handpolish.js -- tools/handpolish.js: an edit that kills the route is refused, a click goes into an empty join and is needed
const HP = require("../tools/handpolish.js"), { GD } = require("../tools/io.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const o = ["1,3801,2,15,3,75,57,9990,135,1", "1,200,2,1500,3,90"]; for (let c = 0; c < 110; c++) for (const r of [0, 1]) o.push(`1,1,2,${c * 30 + 15},3,${r * 30 + 15}`);
o.push("1,8,2,615,3,75", "1,8,2,2415,3,75"); const L = GD.parseLevel(GD.DEFAULT_HEADER.replace(/kA36,0/, "kA36,9990") + ";" + o.join(";") + ";");
const S = () => ({ objs: L.objects.slice(), header: L.header, P: [], grid: { bpm: 145, t0: 0 }, offset: 0 }), s = S();
const jump = x => { const p = GD.run(GD.makeWorld(L.objects.filter(q => q.id !== 8), L.header), []).path; const k = p.findIndex(q => q.x >= x); return { a: k, b: k + 2 }; };
s.P = [jump(570), jump(2370)]; const r = HP.run(s.objs, s.header, s.P); ok(r.ok, "the little level clears with its two jumps" + (r.ok ? "" : ": " + r.why));
const no = HP.applyEdit(s, { add: [["spike", 40, 2]] }); ok(!no.ok && /dies/.test(no.why), "a spike with no jump over it is refused");
const j = HP.joinClicks(s, 0.9); ok(j.added.length === 1 && j.added[0].ms[0] >= 150, "a click goes into the empty stretch: " + j.log.join(";").trim());
if (j.added.length) { ok(HP.run(s.objs, s.header, s.P).ok, "the route clears with it"); const drop = s.P.filter(p => Math.abs(p.a / 240 - j.added[0].press[0][0]) > 0.01); ok(!HP.run(s.objs, s.header, drop).ok, "and dies without it"); }
// floors: a notch in the floor the player runs over is filled, a block alone in the air is joined or taken out, the route plays on
const s2 = S(); s2.objs = L.objects.filter(q => !(q.x === 1515 && q.y === 45)).concat(GD.parseLevel(GD.DEFAULT_HEADER + ";1,1,2,3015,3,255;").objects); s2.P = [jump(570), jump(2370)];
ok(HP.run(s2.objs, s2.header, s2.P).ok, "the level with a notch at block 50 and a lone block at 100 clears"); const f = HP.floorEdits(s2);
ok(f.added.some(e => (e.add || []).some(q => q[1] === 50 && q[2] === 1)), "the notch is filled: " + f.log.join(";").trim()); ok(!require("../tools/loneblock.js").ofLevel(GD, s2.objs).length, "no lone block left");
ok(HP.run(s2.objs, s2.header, s2.P).ok, "and it still clears");
// grace: a level whose mode changes are all kind needs no edit
const g = HP.graceEdits(s2); ok(!g.added.length, "no grace edit where nothing kills");
process.exit(bad ? 1 : 0);
