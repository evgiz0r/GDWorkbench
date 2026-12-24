// node tests/concepts.js -- the concept proofs (CONCEPTS.md) on today's physics: each planned route clears, nobody gets past more than a
// few presses by just holding the button, and the two engine rules they brought: an end trigger behind a spawn's delay waits for its tick
// (GDLM_ONCEWAIT, lib/physics.js), and follow player y (1814) is drawn at the height the player had `delay` seconds ago (lib/vfx.js).
"use strict";
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("../tools/io.js"), K = require("../tools/scenekit.js"), V = require("../lib/vfx.js").VFX;
let bad = 0; const ok = (c, s) => { console.log((c ? "ok: " : "FAIL: ") + s); if (!c) bad++; }, LAB = path.join(__dirname, "..", "levels", "lab");
const str = objs => GD.parseLevel("kA4,0;" + objs.map(o => GD.objToString(o)).join(";") + ";");

for (const name of ["waterline", "echo_room", "skydive", "rewind", "chess", "giant", "pinball", "desktop", "wrap", "keep", "desktop chaos"]) {
  const f = name === "desktop chaos" ? path.join(LAB, "..", "gdlm_126_desktop_chaos.gdlvl") : path.join(LAB, `gdlm_${name}_lab.gdlvl`), lvl = GD.parseLevel(readGdlvl(f).levelStr), ev = JSON.parse(fs.readFileSync(f.replace(".gdlvl", ".planned.json"), "utf8")).events;
  const w = GD.playWorld(GD.makeWorld(lvl.objects, lvl.header)), r = GD.run(w, ev), N = r.path.length, taps = ev.filter(e => e.type === "press").map(e => e.tick);
  ok(r.done && !r.dead, `${name}: the planned route clears (${(N / 240).toFixed(1)} s, ${taps.length} presses)`);
  let most = 0, at = 0; for (let t = 30; t < N - 120; t += 60) { const k = ev.filter(e => e.tick < t); if (!k.length || k[k.length - 1].type === "release") k.push({ tick: t, type: "press" }); const n = GD.run(w, k).path.length, past = taps.filter(q => q >= t && q < n - 25).length; if (past > most) { most = past; at = t / 240; } }
  ok(most <= 5, `${name}: holding the button gets past ${most} presses at most (from ${at.toFixed(1)} s)`);
}

// a chain fired at the start whose last link is an end trigger 1 s later: done after 1 s, not at once
const far = K.obj(211, 3000, 45);   // the level is long enough; he runs on GD's own ground here
{ const l = str([far, K.trig(1268, 0, { 51: "7", 63: "1" }), K.trig(3600, 0, { 57: "7", 62: "1", 87: "1" })]), r = GD.run(GD.makeWorld(l.objects, l.header), []);
  ok(r.done && !r.dead && Math.abs(r.path.length - 240) < 12, `an end trigger behind a 1 s spawn delay fires on its tick (${r.path.length})`); }

// 1814: the drawn follower stands where the player was half a second ago
{ const l = str([far, K.obj(211, 300, 45, { groups: [5] }), K.trig(1814, 0, { 51: "5", 90: "1", 91: "0.5", 92: "0", 10: "-1", 105: "0" })]), w = GD.makeWorld(l.objects, l.header);
  const p = GD.run(w, [{ tick: 100, type: "press" }, { tick: 110, type: "release" }]).path, B = V.build(l, p, null), off = t => V.groupOffset(B, 5, t)[1] + 45, want = t => p[Math.round(t * 240) - 120].y;
  const gap = Math.max(...[0.95, 1.05, 1.15, 1.6].map(t => Math.abs(off(t) - want(t)))), rose = off(1.1) - off(1.6);
  ok(gap < 2 && rose > 30, `follow player y is drawn half a second behind him (off by ${gap.toFixed(2)}, jump ${rose.toFixed(0)} high)`); }
// GD remembers his height for 1.99 s: a longer delay (key 91) is played as 1.99 s, one that is no whole 0.01 s is rounded down (GD, 2026-12-23)
{ const at = d => { const l = str([far, O8(d)]), p = GD.run(GD.makeWorld(l.objects, l.header), [{ tick: 100, type: "press" }, { tick: 110, type: "release" }]).path; return (V.build(l, p, null).pfol[5][0].delay); }, O8 = d => K.trig(1814, 0, { 51: "5", 90: "10", 91: String(d), 92: "0", 10: "-1", 105: "0" });
  ok(at(2.4) === 1.99 && Math.abs(at(0.883) - 0.88) < 1e-9 && at(1.6) === 1.6, "follow player y looks back 1.99 s at most, in whole 0.01 s"); }
// the first echo room died in GD on tick 2270, its second echo 2.4 s behind being played as 1.99 s: the sim's copy of that rule in lib/physics.js
{ const l = str([far, K.trig(1814, 0, { 51: "5", 90: "10", 91: "2.4", 92: "0", 10: "-1", 105: "0" }), { id: 8, x: 900, y: -900, props: { 57: "5" } }]), w = GD.makeWorld(l.objects, l.header), p = GD.run(w, []).path; ok(p[p.length - 1].yh && p[p.length - 1].yh.length === Math.ceil(1.99 * 240) + 1, "the sim keeps 1.99 s of his height, no more"); }
// no committed concept lab asks for more
// a place played several times over: no click of any pass can be left out (lib/reuse.js)
for (const name of ["wrap", "keep", "castle", "friends"]) { const f = { castle: path.join(LAB, "../gdlm_132_castle.gdlvl"), friends: path.join(LAB, "../gdlm_133_friends.gdlvl") }[name] || path.join(LAB, `gdlm_${name}_lab.gdlvl`), l = GD.parseLevel(readGdlvl(f).levelStr), w = GD.playWorld(GD.makeWorld(l.objects, l.header)), clears = r => r.done && !r.dead, ev = JSON.parse(fs.readFileSync(f.replace(".gdlvl", ".planned.json"), "utf8")).events, idle = []; ok(clears(GD.run(w, ev)), `${name}: the plan clears`);
  ev.forEach((e, i) => { if (e.type === "press" && clears(GD.run(w, ev.filter((q, k) => k !== i && k !== i + 1)))) idle.push((e.tick / 240).toFixed(2)); }); ok(!idle.length, `${name}: every click is needed${idle.length ? ", not the ones at " + idle.join(", ") + " s" : ""}`); }
{ const l = GD.parseLevel(readGdlvl(path.join(LAB, "gdlm_echo_room_lab.gdlvl")).levelStr).objects.filter(o => o.id === 1814).map(o => +o.props[91]); ok(l.length && Math.max(...l) < 1.99, `the echo room's longest delay is ${Math.max(...l)} s`); }
// a scale that rounds to 0 is drawn at full size by GD: scenekit never writes one
ok(K.obj(693, 0, 0, { sx: 1, sy: 0.0003 }).props[129] === "0.001", "a scale that would round to 0 stays a hair");
// a folded run (lib/foldplan.js) goes in the level exactly where the plan's strip was folded to, right, left and right again
{ const BP = require("../lib/beatplan.js"), { Fold } = require("../lib/foldplan.js"), P = BP.plan({ GD, period: 0.5, t0: 1.6, y: 615, speed: "1x", mode: "cube", name: "fold" });
  P.ground([[2, "bigpad", { y: 5 }], [4.5, "jump", { y: 5 }], [6, "bigpad", { y: 11 }], [8.5, "jump", { y: 11 }]], 10, { base: 600 });
  const F = new Fold(P, [2.25, 6.25]), w = GD.makeWorld(F.objects(P.objs), P.header), run = GD.run(w, P.events).path, way = F.path(), n = Math.min(P.tickOf(9), run.length); let off = 0; for (let t = 0; t < n; t++) { const [x, y] = GD.worldXY(run[t]); off = Math.max(off, Math.abs(x - way[t].x), Math.abs(y - way[t].y)); }
  ok(run.length >= P.tickOf(9) && off < 3 && new Set(way.map(p => p.dir)).size === 2, `a folded run stays on its plan through both turns (${off.toFixed(2)} units off at most)`); }
// a wave is never taken by a teleport: GD would draw its trail across the whole screen (tools/wavetele.js)
{ const { jumps } = require("../tools/wavetele.js"), f = path.join(LAB, "../gdlm_133_friends.gdlvl"), l = GD.parseLevel(readGdlvl(f).levelStr), run = GD.run(GD.playWorld(GD.makeWorld(l.objects, l.header)), JSON.parse(fs.readFileSync(f.replace(".gdlvl", ".planned.json"), "utf8")).events).path;
  ok(!jumps(run).length && jumps([{ mode: "wave", x: 900, y: 0 }, { mode: "wave", x: 0, y: 0 }]).length === 1, "no wave goes through a teleport as a wave"); }
process.exit(bad ? 1 : 0);
