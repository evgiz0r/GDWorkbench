// node tools/fxmodeslab.js [--check]                 -> levels/lab/gdlm_fxmodes_lab.gdlvl (+ .planned.json, .probe.json)
// node tools/fxmodeslab.js --vs <attempt log .jsonl> -> what GD did against what our tools expect, per mode
//
// Two questions every reacting effect and every trail of tools/fxkit.js stands on, for the probe mod (LABS.md "fxkit lab"):
//  1. which event numbers (key 430 of GD's event trigger 3604) fire on what the player does, in each mode, and do they fire
//     again each time? One listener per number, each spawning a move of its own little marker by +10: a marker's height is
//     its count, so the log says which numbers fired at which tick.
//  2. does fxkit's trail (a particle emitter on advanced follow) sit on the player in every mode, size, speed and gravity?
// One straight corridor, a room per mode; the button is worked by a small autopilot in the sim.
"use strict";
const path = require("path"), fs = require("fs");
const { GD, writeGdlvl } = require("./io.js"), K = require("./scenekit.js"), FX = require("./effects.js"), KIT = require("./fxkit.js"), LAB = require("./fxkitlab.js");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "levels/lab/gdlm_fxmodes_lab.gdlvl"), B = 30, FLOOR = 8, ROOF = 15, SPAWN = 9990, G0 = 6000;
const CODES = Array.from({ length: 74 }, (_, i) => i + 1);   // GJGameEvent's numbers that can come from the player
const ROOMS = [["cube", 14], ["ship", 15, 13], ["cube", 5, 12], ["ball", 14, 47], ["ufo", 14, 111], ["wave", 13, 660], ["cube", 5, 12], ["robot", 14, 745], ["spider", 14, 1331], ["swing", 14, 1933], ["cube", 5, 12], ["cube upside down", 14, 11], ["cube", 5, 10], ["cube mini", 14, 101], ["cube", 5, 99], ["cube 3x", 24, 203], ["cube", 6, 201]];
const midY = (FLOOR + ROOF) / 2 * B;
function layout() {
  const o = [], add = (id, x, y, q) => o.push(K.obj(id, x, y, q || {})); let c = 0; const rooms = [];
  for (const [name, w, portal] of ROOMS) { rooms.push({ name, c0: c, c1: c + w }); if (portal) for (const r of [-2.4, 0, 2.4]) { add(portal, (c + 0.5) * B, midY + r * B); if (portal !== 11 && portal !== 10) add(10, (c + 0.4) * B, midY + r * B); } c += w; }
  for (let i = -2; i < c + 4; i++) for (const y of [FLOOR - 0.5, FLOOR - 1.5, ROOF + 0.5, ROOF + 1.5]) add(1, i * B + 15, y * B, { z: "B1" });
  const s = K.obj(3801, 15, FLOOR * B + 15, {}); s.props[57] = String(SPAWN); s.props[135] = "1"; o.push(s);
  return { o, rooms, end: c };
}
// taps on the ground modes, a hold / let go steered at the corridor's middle in the flying ones
function play(L) {
  const w = GD.makeWorld(L.o, LAB.HEAD0), ev = []; let run = GD.run(w, ev), k = 30, down = false, since = 0;
  const set = (tick, on) => { if (on !== down) { ev.push({ tick, type: on ? "press" : "release" }); down = on; run = GD.run(w, ev); } };
  for (; k < run.path.length - 2; k += 3, since += 3) {
    const s = run.path[k], y = s.y + (s.vy || 0) * 7;
    if (s.mode === "ship") set(k, y < midY + 25 * Math.sin(k / 60)); else if (s.mode === "wave") { if (s.y > midY + 40) set(k, false); else if (s.y < midY - 40 || since > 200 && !down) { set(k, true); since = 0; } }
    else if (s.mode === "ufo") { if (down) set(k, false); else if (y < midY - 15 && since > 40) { set(k, true); since = 0; } }
    else if (s.mode === "swing") { if (down) set(k, false); else if (since > 30 && (s.grav > 0 ? y < midY - 25 : y > midY + 25)) { set(k, true); since = 0; } }
    else { if (down && since > (s.mode === "robot" ? 40 : 9)) set(k, false); else if (!down && s.grounded && since > 85) { set(k, true); since = 0; } } }
  if (down) set(run.path.length - 2, false);
  return { ev, run };
}
function build(hue = 210) {
  const L = layout(), P = play(L), c = FX.context({ path: P.run.path, hue, group0: 5200, ch0: 700, share: true, grid: { t0: 0.2, period: 0.42 } }), out = [];
  const st = KIT.streak(c, { t0: 0.1 }), trail = +st[0].props[57]; out.push(...st);
  for (const code of CODES) { const lis = G0 + code, mark = G0 + 100 + code, mv = FX.T.move(20, mark, 0, 10, 0); mv.props[62] = "1"; mv.props[87] = "1"; mv.props[57] = String(lis);
    out.push(K.trig(3604, 16, { 430: String(code), 51: String(lis) }), mv, K.obj(211, 60 + code * 6, 60, { s: 0.1, groups: [mark] })); }
  const at = x => { const i = P.run.path.findIndex(s => s.x >= x); return i < 0 ? P.run.path.length - 1 : i; };
  const shots = [], stations = L.rooms.map((r, n) => { const span = [at(r.c0 * B), at(r.c1 * B)]; if (r.c1 - r.c0 > 8) shots.push(Math.round(span[0] + (span[1] - span[0]) * 0.45), Math.round(span[0] + (span[1] - span[0]) * 0.8)); return { n: n + 1, name: r.name, sim: "vfx", span, groups: [trail] }; });
  return { objects: L.o.concat(out, c.prelude()), header: c.header(LAB.HEAD0), events: P.ev, run: P.run, stations, watch: { groups: [trail, ...CODES.map(k => G0 + 100 + k)], every: 2, shots, half: true }, trail };
}
// the log: per room, how often each number fired, how often our own reading of the route expects it, and the trail's distance to the player
function vs(file) {
  const b = build(), lines = fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const objs = lines.filter(l => l.t === "objs"), want = GD.VFX.playEvents(b.run.path, b.objects), rows = []; let prev = {};
  for (const st of b.stations) { const got = {}, gap = []; let m = 0;
    for (const l of objs) { if (l.n < st.span[0] || l.n > st.span[1]) continue; const s = b.run.path[Math.min(l.n - 1, b.run.path.length - 1)];
      for (const [g, id, , , sy, x, y, nx, ny] of l.o) { if (g === b.trail && id === 2065) { gap.push([x - s.x, y - 90 - s.y]); continue; } const code = g - G0 - 100; if (code < 1 || code > 74) continue; const v = Math.round((y - sy) / 10); if (v > (prev[code] || 0)) { (got[code] = got[code] || []).push(l.n); } prev[code] = v; } m++; }
    const exp = {}; for (const e of want) if (e.k >= st.span[0] && e.k <= st.span[1]) for (const q of e.codes) exp[q] = (exp[q] || 0) + 1;
    const pr = b.events.filter(e => e.type === "press" && e.tick >= st.span[0] && e.tick <= st.span[1]).length, mm = i => gap.length ? [Math.min(...gap.map(g => g[i])), Math.max(...gap.map(g => g[i]))].map(v => v.toFixed(1)).join("..") : "-";
    rows.push({ room: st.name, frames: m, presses: pr, got: Object.fromEntries(Object.entries(got).map(([q, v]) => [q, v.length])), expected: exp, trail: { dx: mm(0), dy: mm(1) } });
    console.log(`${st.name.padEnd(17)} ${pr} presses | GD fired ${Object.entries(got).map(([q, v]) => q + "x" + v.length).join(" ") || "nothing"} | viewer ${Object.entries(exp).map(([q, v]) => q + "x" + v).join(" ") || "nothing"} | trail dx ${mm(0)} dy ${mm(1)}`); }
  return rows;
}
module.exports = { build, vs, OUT };
if (require.main === module) {
  const a = process.argv; if (a.includes("--vs")) { vs(a[a.indexOf("--vs") + 1]); process.exit(0); }
  const b = build(), r = GD.run(GD.makeWorld(b.objects, b.header), b.events);
  console.log(`fxmodes lab: ${b.objects.length} objects, ${b.events.filter(e => e.type === "press").length} presses, ${r.done ? "clears" : "DIES at x " + Math.round(r.path[r.path.length - 1].x) + " " + r.why}, ${(r.path.length / 240).toFixed(1)} s, modes ${[...new Set(r.path.map(s => s.mode))].join(" ")}`);
  if (a.includes("--check")) process.exit(r.done ? 0 : 1);
  writeGdlvl(OUT, GD.newRecord("GDLM fxmodes lab", "Effects in every mode, a lab. Made by evgiz0r"), { header: b.header, objects: b.objects });
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: b.events }));
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: "GDLM fxmodes lab", from: "tools/fxmodeslab.js", stations: b.stations, events: b.events, watch: b.watch }));
  console.log("wrote " + path.relative(ROOT, OUT));
}
