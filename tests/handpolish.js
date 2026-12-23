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
// a ship that slides along its floor into the next portal, out of the clicks: a spike under it and a hop over it (flow lab, 2026-12-23)
{ const ship = GD.parseLevel(GD.DEFAULT_HEADER + ";1,13,2,900,3,105;1,12,2,1845,3,105;").objects, s4 = S(); s4.objs = L.objects.concat(ship); s4.P = [jump(570), jump(2370)];
  ok(HP.run(s4.objs, s4.header, s4.P).ok, "the level with a ship sliding along the floor clears"); const js = HP.joinClicks(s4, 0.9), h = js.added.find(q => q.mode === "ship");
  ok(h && h.ms[0] >= 150, "the ship gets a hop: " + js.log.join(";").trim()); ok(HP.run(s4.objs, s4.header, s4.P).ok, "and the route clears with it");
  const solid = new Set(s4.objs.filter(q => q.id === 1).map(q => (q.x - 15) / 30 + "," + (q.y - 15) / 30)); ok(js.added.every(q => q.add.filter(e => e[0] === "spike").every(e => solid.has(e[1] + "," + (e[2] - (e[3].rot ? -1 : 1))))), "every spike put in stands on a block"); }
// floors: a notch in the floor the player runs over is filled, a block alone in the air is joined or taken out, the route plays on
const s2 = S(); s2.objs = L.objects.filter(q => !(q.x === 1515 && q.y === 45)).concat(GD.parseLevel(GD.DEFAULT_HEADER + ";1,1,2,3015,3,255;").objects); s2.P = [jump(570), jump(2370)];
ok(HP.run(s2.objs, s2.header, s2.P).ok, "the level with a notch at block 50 and a lone block at 100 clears"); const f = HP.floorEdits(s2);
ok(f.added.some(e => (e.add || []).some(q => q[1] === 50 && q[2] === 1)), "the notch is filled: " + f.log.join(";").trim()); ok(!require("../tools/loneblock.js").ofLevel(GD, s2.objs).length, "no lone block left");
ok(HP.run(s2.objs, s2.header, s2.P).ok, "and it still clears");
// a lone block that goes takes the spike standing on it along (it becomes a small saw)
const s9 = S(); s9.objs = L.objects.concat(GD.parseLevel(GD.DEFAULT_HEADER + ";1,1,2,3015,3,2055;1,8,2,3015,3,2085;").objects); s9.P = s2.P.slice(); const f9 = HP.floorEdits(s9);
ok(!s9.objs.some(q => q.x === 3015 && q.y > 1000 && (q.id === 1 || q.id === 8)) && s9.objs.some(q => q.id === 1705), "a lone block taken out leaves no spike hanging: " + f9.log.join(";").trim());
// a wave's V valley with a flat bottom is a shape, not a notch; a block against a slope's low side is a crack (tools/holes.js, 2026-12-22)
{ const H = require("../tools/holes.js"), at = l => GD.parseLevel(GD.DEFAULT_HEADER + ";" + l.map(([id, c, r, x]) => `1,${id},2,${c * 30 + 15},3,${r * 30 + 15}${x || ""}`).join(";") + ";");
  const row = r => [0, 1, 2, 3, 4, 5].map(c => [1, c, r]), V = [...row(5), [1, 0, 6], [1338, 1, 6, ",4,1"], [1338, 4, 6], [1, 5, 6]];
  ok(!H.check(at(V)).holes.length, "a flat valley floor between two slopes is no notch"); ok(H.cracks(at(V)).length === 0, "and has no crack");
  ok(H.cracks(at([...V, [1, 2, 6], [1, 3, 6]])).length === 2, "a box put into it leaves two cracks"); ok(H.check(at([...row(5), [1, 0, 6], [1, 1, 6], [1, 4, 6], [1, 5, 6]])).holes.length === 1, "between two walls it is a notch"); }
// grace: a level whose mode changes are all kind needs no edit
const g = HP.graceEdits(s2); ok(!g.added.length, "no grace edit where nothing kills");
// auto bits: a pad in a stretch with no input throws the player and puts it back on its way before the next click; no second pad on top
const s3 = S(); s3.P = [jump(570), jump(2370)]; const au = HP.autoPads(s3, 1); ok(au.added.length >= 1, "an empty stretch gets a pad: " + au.log.join(";").trim()); ok(HP.run(s3.objs, s3.header, s3.P).ok, "the same presses clear with it");
ok(!HP.autoPads(s3, 1).added.length, "a stretch that has a pad gets no second one");
process.exit(bad ? 1 : 0);
