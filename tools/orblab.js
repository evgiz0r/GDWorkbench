// node tools/orblab.js [--check] [--out levels/lab/gdlm_80_orb_lab.gdlvl]
//   -> GDLM 80 orb / pad lab: the rows of knowledge/orb_modes.json our sim has never seen in the game, one station each,
//   for the probe mod to play hands-off. Evgeni 2026-11-28: "need to remember some gamemodes dont interact ... with orbs
//   (for example wave)". The sim's table (tools/orbmatrix.js) comes from the decompile; these stations check it:
//     wave over yellow / pink / red / blue / spider pads (no press), wave tapping a yellow orb and a spider orb,
//     swing tapping every jump / gravity orb on the floor, swing over the yellow and red pad,
//     the black orb's dive in cube and ship (placed on the sim's own path, a tap on it).
//   Every station starts from the same state (a column of normal-gravity + cube portals, an upright cube on the floor),
//   no hazards, a roof at row 10, so a different answer in the game never ends the run.
//   Writes the level, <level>.probe.json (events as exact ticks + per station the sim's prediction: taken or not, the
//   highest / lowest y after the object, the gravity at the end), and saves the presses as the level's route. In GD:
//     node tools/probe.js play save:"GDLM 80 orb lab" --launch --events levels/lab/gdlm_80_orb_lab.probe.json
//   then lay the log over each station's prediction; a row that differs goes into PHYSICS.md "Orbs and pads per mode" and
//   knowledge/orb_modes.json (tools/orbmatrix.js --write after the sim is fixed).
//   --check: build in memory and print the predictions only.
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const OBJ = require("../lib/objects.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_80_orb_lab.gdlvl"));
const NAME = "GDLM 80 orb lab";
const b64 = s => Buffer.from(s).toString("base64");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const nameOf = id => { const T = OBJ.OBJECTS || OBJ.objects || OBJ; return T[id] && T[id].name; };
const M = { cube: 12, ship: 13, wave: 660, swing: 1933 };
const ORBS = { yellow: 36, pink: 141, red: 1333, black: 1330, blue: 84, green: 1022, spider: 3004 };
const PADS = { yellow: 35, pink: 140, red: 1332, blue: 67, spider: 3005 };

// a station: [label, mode, object id, kind, opts]. kind "pad" = no press; "orb" = a tap as the player meets it, the orb on
// the floor row; "path" = the orb put on the sim's own path at col +9 (after `presses`, cols from the station's start).
// Order: the ones that keep gravity first, gravity flips (blue / spider / green) last in each mode.
const STATIONS = [
  ["wave yellow pad", "wave", PADS.yellow, "pad"], ["wave pink pad", "wave", PADS.pink, "pad"], ["wave red pad", "wave", PADS.red, "pad"],
  ["wave yellow orb", "wave", ORBS.yellow, "orb"],
  ["swing yellow orb", "swing", ORBS.yellow, "orb"], ["swing pink orb", "swing", ORBS.pink, "orb"], ["swing red orb", "swing", ORBS.red, "orb"],
  ["swing black orb", "swing", ORBS.black, "orb"], ["swing yellow pad", "swing", PADS.yellow, "pad"], ["swing red pad", "swing", PADS.red, "pad"],
  ["cube black orb", "cube", ORBS.black, "path", { presses: [[7, 4]] }],
  ["ship black orb", "ship", ORBS.black, "path", { presses: [[2, 60]] }],
  ["wave blue pad", "wave", PADS.blue, "pad"], ["wave spider pad", "wave", PADS.spider, "pad"], ["wave spider orb", "wave", ORBS.spider, "orb"],
  ["swing blue orb", "swing", ORBS.blue, "orb"], ["swing green orb", "swing", ORBS.green, "orb"]];
const W = 22, AT = 9;   // station width; the object sits AT blocks into it

function spec(orbRows) {
  const objects = [], st = []; let col = 22;   // GD's "Attempt N" text covers the first ~12 blocks
  STATIONS.forEach(([label, mode, id, kind, o], i) => {
    for (let r = 0; r < 10; r++) objects.push([10, col, r]);              // normal gravity, every height
    for (const r of [1, 4, 7]) objects.push(["cube portal", col + 1, r]); // back to cube, every height
    objects.push([914, col + 5, 7.5, { props: { "31": b64(`${i + 1} ${label}`), "32": "0.5" } }]);
    if (mode !== "cube") objects.push([M[mode], col + 4, 1]);
    const c = col + AT, row = kind === "pad" ? (mode === "wave" ? -0.25 : -0.4) : kind === "orb" ? 0.5 : (orbRows[i] ?? null);
    if (row !== null) objects.push([id, c, row]);
    for (let k = col; k < col + W; k++) objects.push(["block", k, 10]);
    st.push({ n: i + 1, label, mode, id, thing: nameOf(id), kind, from: col, at: c, row, presses: ((o && o.presses) || []).map(([a, b]) => [col + a, b]) });
    col += W; });
  return { spec: { name: NAME, desc: "Orb / pad lab: which orbs and pads act in which mode. Made by humans, with Claude", objects, speed: "1x", endCol: col + 10, structures: false }, st };
}

// presses as ticks: a [col, len] press starts as the player's centre passes the column; an "orb" tap as it meets the orb
function events(path0, st) {
  const tickAt = x => path0.findIndex(s => s.x >= x), ev = [];
  for (const S of st) {
    for (const [c, len] of S.presses) { const t = tickAt(c * 30 + 15); ev.push({ tick: t, type: "press" }, { tick: t + len, type: "release" }); }
    if (S.kind !== "pad" && S.row !== null) { const t = tickAt(S.at * 30 + 15 - 4); ev.push({ tick: t, type: "press" }, { tick: t + 4, type: "release" }); } }
  return ev.sort((a, b) => a.tick - b.tick);
}

function predict(r, st) {
  return st.map(S => {
    const seg = r.path.filter(s => s.x >= S.from * 30 && s.x < (S.from + W) * 30), after = seg.filter(s => s.x >= S.at * 30 + 15);
    const taken = seg.some(s => s.act === S.thing);
    const ys = after.filter(s => s.x < (S.at + 8) * 30).map(s => s.y);
    const hi = seg.findIndex(s => s.act === S.thing), hit = hi >= 0 ? seg[Math.min(hi + 1, seg.length - 1)] : null;   // vy the tick after the touch
    return { n: S.n, label: S.label, taken, vy: hit ? +(+hit.vy).toFixed(3) : null, maxY: ys.length ? Math.round(Math.max(...ys)) : null,
      minY: ys.length ? Math.round(Math.min(...ys)) : null, grav: after.length ? after[after.length - 1].grav : null, mode: hit ? hit.mode : (seg[seg.length - 1] || {}).mode }; });
}

function make() {
  // pass 1: the "path" orbs left out, to read where the player is at their column; pass 2: the orbs put there
  const one = spec({}), L1 = quiet(() => build(one.spec, "orblab", {}).level), w1 = GD.makeWorld(L1.objects, L1.header);
  const r1 = GD.run(w1, events(GD.run(w1, []).path, one.st)), rows = {};
  one.st.forEach((S, i) => { if (S.kind !== "path") return; const s = r1.path.find(q => q.x >= S.at * 30 + 15); rows[i] = s ? +((s.y - 15) / 30).toFixed(2) : 3; });
  const two = spec(rows), B = quiet(() => build(two.spec, "orblab", {})), w = GD.makeWorld(B.level.objects, B.level.header);
  const ev = events(GD.run(w, []).path, two.st), r = GD.run(w, ev);
  return { B, st: two.st, ev, r, pred: predict(r, two.st) };
}

if (require.main === module) {
  require("./heavy.js").claim();
  const { B, st, ev, r, pred } = make();
  for (const p of pred) console.log(`${String(p.n).padStart(2)} ${p.label.padEnd(18)} ${p.taken ? "taken" : "NOT taken"}${p.vy !== null ? "  vy " + p.vy : ""}  y ${p.minY}..${p.maxY}  grav ${p.grav}`);
  const end = r.path[r.path.length - 1];
  console.log(r.done ? "the route clears" : `the route DIES at block ${(end.x / 30).toFixed(1)} (${r.why || ""})`);
  if (process.argv.includes("--check")) process.exit(r.done ? 0 : 1);
  if (!r.done) process.exit(1);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/orblab.js", stations: st.map((S, i) => Object.assign({}, S, { sim: pred[i] })), events: ev }, null, 1));
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ planned: ev.filter(e => e.type === "press").map(e => ({ t: +(e.tick / 240).toFixed(4) })) }));
  const sols = require("./solutions.js"), lv = readGdlvl(OUT); sols.put(lv.levelStr, { ok: true, events: ev, kind: "planned", plan: sols.planCommit(), name: NAME });
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json + its saved route;", ev.filter(e => e.type === "press").length, "presses");
}
module.exports = { make, STATIONS };
