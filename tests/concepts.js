// node tests/concepts.js -- the concept proofs (CONCEPTS.md) on today's physics: each planned route clears, nobody gets past more than a
// few presses by just holding the button, and the two engine rules they brought: an end trigger behind a spawn's delay waits for its tick
// (GDLM_ONCEWAIT, lib/physics.js), and follow player y (1814) is drawn at the height the player had `delay` seconds ago (lib/vfx.js).
"use strict";
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("../tools/io.js"), K = require("../tools/scenekit.js"), V = require("../lib/vfx.js").VFX;
let bad = 0; const ok = (c, s) => { console.log((c ? "ok: " : "FAIL: ") + s); if (!c) bad++; }, LAB = path.join(__dirname, "..", "levels", "lab");
const str = objs => GD.parseLevel("kA4,0;" + objs.map(o => GD.objToString(o)).join(";") + ";");

for (const name of ["waterline", "echo_room", "skydive", "rewind"]) {
  const f = path.join(LAB, `gdlm_${name}_lab.gdlvl`), lvl = GD.parseLevel(readGdlvl(f).levelStr), ev = JSON.parse(fs.readFileSync(f.replace(".gdlvl", ".planned.json"), "utf8")).events;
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
process.exit(bad ? 1 : 0);
