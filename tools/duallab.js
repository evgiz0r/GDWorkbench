// node tools/duallab.js [--seed N] [--out levels/gdlm_79_dual_lab.gdlvl]
//   -> GDLM 79 dual lab: one station per dual style and mode pair (tools/sectiongen.js GEN.dual), each entered from a cube
//   run-up and left on the ground, for the probe mod to play in the real game. Evgeni, 2026-11-28: "Can we set some auto
//   lab about duals i will run in gd" -- our dual physics (lib/dual.js, from the 2.2081 decompile) was never checked in GD.
//   Writes the level, <level>.probe.json (the planned presses as exact ticks, checked to clear with two players in our sim)
//   <level>.planned.json (seconds, tools/planned.js) and saves them as the level's route (tools/solutions.js: the viewer replays it at once). In GD, hands off:
//     node tools/probe.js play save:"GDLM 79 dual lab" --launch --events levels/gdlm_79_dual_lab.probe.json
//   then `node tools/probe.js result`: the log has p2 per tick in a dual (mods/gdlm-probe), so both players can be laid
//   over the sim's. A station that dies in GD but not in the sim is a dual physics fact: PHYSICS.md "Dual".
//   --check: replays the route in the sim and prints each station's start column and whether player 2 stayed alive.
const fs = require("fs"), path = require("path");
const SG = require("./sectiongen.js"), LS = require("./layoutsections.js"), SJ = require("../lib/scenejoin.js");
const { sampleOf, withOffsets } = require("./designthemes.js");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const SEED = +arg("seed", 1), OUT = path.join(__dirname, "..", arg("out", "levels/gdlm_79_dual_lab.gdlvl"));
const NAME = "GDLM 79 dual lab";
// the stations, easiest first (a death in GD ends the run, so the surest go first): [base, top, style, label]
const STATIONS = [
  ["opencube", "same", 1, "1 cube mirror"], ["staircase", "same", 3, "3 cube holes"],
  ["fly", "same", 1, "1 ship mirror"], ["wave", "same", 1, "1 wave mirror"], ["flappy", "same", 3, "3 ufo holes"],
  ["opencube", "ship", 1, "2 cube + ship"], ["opencube", "wave", 1, "2 cube + wave"], ["staircase", "ufo", 3, "4 cube + ufo"],
  ["fly", "cube", 1, "2 ship + cube"], ["fly", "wave", 3, "4 ship + wave"], ["wave", "cube", 1, "2 wave + cube"],
  ["opencube", "same", 5, "5 cube swap"], ["wave", "same", 5, "5 wave swap"]];
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const b64 = s => Buffer.from(s).toString("base64");

function make() {
  const objects = [], pieces = []; let col = 22;   // GD's "Attempt N" text covers the first ~12 blocks
  const put = (map, dc, offs) => { for (const [kind, c, r, ex] of withOffsets(sampleOf(map), offs)) objects.push(ex ? [kind, c + dc, r, ex] : [kind, c + dc, r]); };
  const mapOf = (tiles, n, h) => { const g = Array.from({ length: h }, () => Array(n).fill(".")); for (const q of tiles) if (q.r < h && q.c >= 0 && q.c < n) g[h - 1 - q.r][q.c] = q.t; return g.map(l => l.join("")); };
  for (const [base, top, st, label] of STATIONS) {
    const z = quiet(() => SG.make("dual", { cols: 40, seed: SEED, tier: "normal", base, top, dualStyle: st }));
    if (!z || !z.planOk || !z.dualBase) { console.log(`skip ${label}: no piece (${z && z.planDies ? JSON.stringify(z.planDies) : "none"})`); continue; }
    const T = LS.tiles(z), w = z.map[0].length, h = z.map.length, flat = { T: [], w: 1, h };
    // between stations: back to an upright cube on the ground (a swap leaves player 1 on the roof, a flyer in the air)
    for (let r = 0; r < 10; r++) { objects.push([10, col, r]); }
    // a cube portal over the whole band: after a solo portal GD may lift a flyer's band off the ground (the LAST mode
    // portal either player touched sets it: Evgeni's run 2026-11-28 flew a wave over a ground-only cube portal to the end)
    for (const r of [1, 4, 7]) objects.push(["cube portal", col + 2, r]);
    objects.push([914, col + 4, 6.5, { props: { "31": b64(label), "32": "0.5" } }]);
    col += 8;
    const a = SJ.join(Object.assign({ mode: "cube" }, flat), { T, w, h, mode: z.mode }), b = SJ.join({ T, w, h }, flat), x0 = col + a.n;
    put(mapOf(a.tiles, a.n, h), col); put(z.map, x0, z.offsets); put(mapOf(b.tiles, b.n, h), x0 + w);
    if (z.mode !== "cube") objects.push(a.portal ? [{ ship: "ship portal", wave: "wave portal", ufo: "ufo portal" }[z.mode], col + a.portal.c, a.portal.r] : [{ ship: "ship portal", wave: "wave portal", ufo: "ufo portal" }[z.mode], col - 3, 1]);
    pieces.push({ label, base, top, style: st, mode: z.mode, dualTop: z.dualTop || null, dualTopFailed: z.dualTopFailed || null, x0, w, presses: z.presses });
    col = x0 + w + b.n + 6; }
  return { spec: { name: NAME, desc: "Dual lab: every dual style for the probe mod. Made by humans, with Claude", objects, speed: "1x", endCol: col + 12, structures: false }, pieces };
}

// the planned presses as ticks on the built level (x -> tick on the level's own speed), checked with both players
function route(level, pieces) {
  const w = GD.makeWorld(level.objects, level.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const tk = c => Math.round((c * 30 - p0[0].x) / dx), ev = [];
  for (const P of pieces) for (const q of P.presses) if (Array.isArray(q)) { const t = tk(P.x0 + q[0]); ev.push({ tick: t, type: "press" }, { tick: Math.max(t + 1, tk(P.x0 + q[1])), type: "release" }); }
    else { const t = tk(P.x0 + q); ev.push({ tick: t, type: "press" }, { tick: t + 4, type: "release" }); }
  ev.sort((a, b) => a.tick - b.tick);
  const r = GD.run(w, ev); return { w, ev, r };
}

if (require.main === module) {
  require("./heavy.js").claim();
  const { spec, pieces } = make();
  const level = quiet(() => build(spec, "duallab", {}).level);
  const { ev, r } = route(level, pieces), end = r.path[r.path.length - 1];
  for (const P of pieces) { const seg = r.path.filter(s => s.x >= P.x0 * 30 && s.x < (P.x0 + P.w) * 30), two = seg.filter(s => s.p2).length;
    console.log(`${P.label.padEnd(16)} col ${P.x0}  ${P.mode}${P.dualTop ? " + " + P.dualTop : ""}${P.dualTopFailed ? " (top " + P.dualTopFailed + " did not fit)" : ""}  ${seg.length ? (two ? "two players " + (two / seg.length * 100).toFixed(0) + "%" : "ONE PLAYER") : "not reached"}`); }
  console.log(r.done ? "the route clears with both players" : `the route DIES at block ${(end.x / 30).toFixed(1)} (${r.why || ""})`);
  if (process.argv.includes("--check")) process.exit(r.done ? 0 : 1);
  if (!r.done) process.exit(1);
  const B = quiet(() => build(spec, "duallab", {})); writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/duallab.js", stations: pieces.map(({ presses, ...p }) => p), events: ev }));
  // the presses in seconds beside the level (tools/planned.js): the PC's solve presses on them; and, here, saved as its route
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ planned: ev.filter(e => e.type === "press").map(e => ({ t: +(e.tick / 240).toFixed(4) })) }));
  // the viewer replays these exact presses at once (no solve): saved as the level's route
  const sols = require("./solutions.js"), lv = readGdlvl(OUT); sols.put(lv.levelStr, { ok: true, events: ev, kind: "planned", plan: sols.planCommit(), name: NAME });
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json + its saved route;", ev.filter(e => e.type === "press").length, "presses");
}
module.exports = { make, route, STATIONS };
