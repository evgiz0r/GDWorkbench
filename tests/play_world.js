// node tests/play_world.js [name ...] [--shard i/n]  -- GD.playWorld (lib/physics.js: triggers that only move deco never
// fire) plays every level exactly as the full world does: its route, no press, and random taps, tick for tick.
// (Its timing windows: tools/winpar.js --check.) A few levels by default (~20 s); "all" = every level with a route in git.
"use strict";
const path = require("path"), ROOT = path.join(__dirname, "..");
process.env.GDLM_WINPAR = process.env.GDLM_WINPAR || "0";
const { GD, readGdlvl } = require("../tools/io.js"), VR = require("../tools/viewer_routes.js");
const a = process.argv.slice(2), sh = a.includes("--shard") ? a[a.indexOf("--shard") + 1].split("/").map(Number) : [0, 1];
const names = a.filter((x, i) => !x.startsWith("--") && a[i - 1] !== "--shard");
const DEFAULT = ["gdlm_89_tower", "gdlm_95", "gdlm_45", "gdlm_113_rainbow_road.", "gdlm_100"];
const all = names.includes("all"), want = names.length && !all ? names : DEFAULT;
const list = VR.levels().filter(l => all || want.some(n => l.file.includes(n))).filter((l, i) => i % sh[1] === sh[0]);
const same = (p, q) => { if (p.length !== q.length) return "lengths " + p.length + " / " + q.length;
  for (let i = 0; i < p.length; i++) { const s = p[i], t = q[i];
    for (const k of ["x", "y", "vy", "mode", "grav", "mini", "speed", "dead", "done", "floorY", "ceilY"]) if (!Object.is(s[k], t[k])) return `tick ${i} ${k}: ${s[k]} / ${t[k]}`; }
  return null; };
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const taps = n => { const ev = []; for (let t = 20; t < n;) { t += 10 + Math.floor(rnd() * 90); const h = 2 + Math.floor(rnd() * 40); ev.push({ tick: t, type: "press" }, { tick: t + h, type: "release" }); t += h; } return ev; };
let bad = 0, n = 0, cut = 0;
for (const l of list) {
  const L = readGdlvl(path.join(ROOT, l.file)), w = GD.makeWorld(L.level.objects, L.level.header), g = GD.playWorld(w);
  if (g === w) continue;   // no deco trigger to leave out
  n++; cut += w.trig.list.length - w.trig.nLive;
  const route = l.solution && l.solution.events, runs = [["no press", []], ["taps", taps(6000)]];
  if (route) { runs.unshift(["route", route]); for (const at of [0.3, 0.7]) { const k = Math.floor(route.length * at); runs.push(["route then taps", route.slice(0, k).concat(taps(1200).map(e => ({ tick: e.tick + (route[k] ? route[k].tick : 0), type: e.type })))]); } }
  for (const [what, ev] of runs) { const d = same(GD.run(w, ev).path, GD.run(g, ev).path); if (d) { bad++; console.log(`FAIL ${l.file} ${what}: ${d}`); } }
}
console.log(`${bad ? "FAIL" : "ok  "} play world = full world on ${n} of ${list.length} levels (${cut} deco triggers left out)`);
process.exit(bad || !n ? 1 : 0);
