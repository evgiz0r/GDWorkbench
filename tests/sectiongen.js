// node tests/sectiongen.js -- every section generator (tools/sectiongen.js) returns a map of the asked size in board
// (verify: false where a test is about the planner itself: make() in node replays every plan, retries seeds and forces taps, ~1-5 s a piece; the plan test keeps it)
// letters, the same map for the same seed, another for another seed, and a mode + concept (no solves); a type with planned
// presses is cleared by them alone (sim runs, ~10 s; --quick skips)
// Alone it is ~20 min on one core, so without --keys it runs every type as a part of its own, on all cores (tools/testall.js does the
// same: `--parts` lists the parts). --keys=ball,fly: only these types; --rest: what is not about one type.
const SG = require("../tools/sectiongen.js"), PARTS = SG.KEYS.map(k => "--keys=" + k).concat("--rest");
if (process.argv.includes("--parts")) { console.log(PARTS.join("\n")); process.exit(0); }
if (!process.argv.some(a => /^--(keys=|rest)/.test(a))) {
  const quick = process.argv.includes("--quick") ? " --quick" : "";
  require("../tools/testall.js").run(PARTS.map(p => "sectiongen " + p + quick), { jobs: require("os").cpus().length, timeout: 900 }).then(r => process.exit(r.every(q => q.ok) ? 0 : 1));
} else main();
function main() {
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const only = process.argv.find(a => a.startsWith("--keys=")), KEYS = only ? SG.KEYS.filter(k => only.slice(7).split(",").includes(k)) : [], REST = process.argv.includes("--rest");
for (const key of KEYS) for (const cols of [20, 75]) for (const tier of ["easy", "harder"]) {
  const a = SG.make(key, { verify: false, cols, seed: 3, tier }), b = SG.make(key, { verify: false, cols, seed: 3, tier }), c = SG.make(key, { verify: false, cols, seed: 4, tier });
  const rect = a.map.every(l => l.length === cols) && /^[.#/\\7r^voqsGNRYBEOFJKWHUALPCXZijmnIDSka-hpl0-4Q↗↘]+$/.test(a.map.join(""));
  ok(rect && a.mode && a.concept && a.map.join() === b.map.join() && (cols < 30 || a.map.join() !== c.map.join()), `${key} ${cols} cols ${tier}`);
}
// PRESSES FIRST: a type that carries its planned presses must be cleared by exactly those taps, no search (each a sim run:
// a few seconds in all). Off with --quick.
if (!process.argv.includes("--quick")) { const LC = require("../tools/layoutcheck.js"), log = console.log;
  for (const key of KEYS) for (const [cols, rows] of [[60, undefined], [60, 20]]) for (const tier of ["easy", "harder"]) {
    const z = SG.make(key, { cols, rows, seed: 2, tier }); if (!z.presses) continue;
    console.log = () => {}; let r; try { r = LC.planCheck(z); } finally { console.log = log; }
    ok(r.ok, `plan ${key} ${cols}x${rows || "-"} ${tier}: ${z.presses.length} presses` + (r.ok ? "" : ` die col ${r.dieCol} row ${r.dieRow} (${r.why})`)); } }
// BEATS: with a bpm, the tap types put every planned press on a half beat; fly at least 3/4 of its press and release ends
{ const CPS = 311.58 / 30, hb = CPS * 60 / 140 / 2;
  for (const key of KEYS) { const z = SG.make(key, { verify: false, cols: 60, seed: 2, tier: "normal", bpm: 140 }); if (!z.presses) continue;
    const cs = z.presses.flatMap(q => Array.isArray(q) ? q : [q]).filter(c => c < 59), on = cs.filter(c => Math.abs(c / hb - Math.round(c / hb)) < (/^step(cube|robot)$/.test(key) ? 0.24 : 0.02)).length;
    // holds: 3/4 of the ends; orbs (my-mwz2haf0): half (an orb rides the arc of the last one, so a beat is taken only
    // where an arc can carry an orb); the other tap types: every press
    // the stair path (my-mwz1637w): its lattice fixes where the cube can jump (Evgeni chose to keep it), so its presses go
    // NEAR the beat: the mean distance to the nearest half beat under 0.8 of a random press's (a quarter of a half beat)
    if (key === "my-mwz1637w") { const off = cs.reduce((a, c) => a + Math.abs(c / hb - Math.round(c / hb)), 0) / cs.length;
      ok(off < 0.25 * 0.8, `beats ${key}: presses near the beat, mean ${(off * hb / CPS * 1000).toFixed(0)} ms off (random ${(0.25 * hb / CPS * 1000).toFixed(0)})`); continue; }
    const holds = z.presses.some(q => Array.isArray(q)); // the swing (my-mwz1890c): 9 in 10 -- a flip that would wait for the beat and touch the saw chain goes now (its chains
    // sit a row inside the band since 2026-11-29); smoothship half its hold ends (a leg's hold may end off the beat when the
    // line ahead is far off: SYNC "how much to sync", the ship rides the song loosely); smoothswing 7 in 10: its gate turns are timed to the gate, and a flip that
    // would leave the swing's zone goes now
    // click by click: 0.9 of its clicks aim for a beat, and a fitted spike jump then moves by up to half a column (48 ms) to the middle of its window
    // (the click by click robot 0.6: 0.69 of its hold ends over 8 seeds, a hold's end sits where the landing needs it)
    ok(on >= (key === "steprobot" ? 0.6 : holds ? 0.75 : key === "my-mwz2haf0" ? 0.5 : key === "my-mwz1890c" ? 0.9 : key === "smoothswing" ? 0.7 : key === "smoothship" ? 0.5 : key === "stepufo" ? 0.4 : /^step/.test(key) ? 0.7 : 1) * cs.length, `beats ${key}: ${on}/${cs.length} presses on half beats`); } }
// A SONG'S REAL HITS (tools/sectionbeats.js, from the committed knowledge/song_notes): the cube, ball and spider types put
// every planned press on a note of Back On Track from 20 s, and the plans still clear
if (REST) { const { songBeats } = require("../tools/sectionbeats.js"), CPS = 311.58 / 30, beats = songBeats("official_BackOnTrack", 20, 20 + 70 / CPS);
  const LC = require("../tools/layoutcheck.js"), log = console.log;
  for (const key of ["opencube", "closecube", "staircase", "ball", "my-mwz7nxue"]) { const z = SG.make(key, { verify: false, cols: 60, seed: 2, tier: "normal", beats });
    const on = z.presses.filter(c => beats.some(b => Math.abs(b.t * CPS - c) < 0.03)).length;
    console.log = () => {}; let r; try { r = LC.planCheck(z); } finally { console.log = log; }
    ok(on === z.presses.length && r.ok, `song hits ${key}: ${on}/${z.presses.length} presses on a note` + (r.ok ? "" : ", plan dies")); } }
// PATH: every presses-first type returns its planned path ([column, bottom row] every 8 ticks); the tap types' path is
// traced in the page (sectiongen tracePath): it reaches the section's end and stays within 0.35 rows of the real sim's
// run of the same presses (points next to a jump of a row or more in the sim's path, e.g. a spider's teleport, skipped)
if (!process.argv.includes("--quick")) { const LC = require("../tools/layoutcheck.js"), { GD } = require("../tools/io.js"), { build } = require("../tools/make.js"), log = console.log;
  for (const key of KEYS) for (const rows of [undefined, 20]) { const z = SG.make(key, { verify: false, cols: 60, rows, seed: 1, tier: "normal" }); if (!z.presses) continue;
    if (!z.path || !z.path.length) { ok(false, `path ${key}: none`); continue; }
    if (!["cube", "ball", "spider"].includes(z.mode)) { ok(z.path.length > 10, `path ${key}: from its planner, ${z.path.length} points`); continue; }
    console.log = () => {}; let S, level; try { S = LC.specOf(z); level = build(S.spec, "test", {}).level; } finally { console.log = log; }
    const w = GD.makeWorld(level.objects, level.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x, T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9);
    const tk = c => T0 + Math.round(c * 30 / dx);   // (a hold is played as a hold: a dash orb taken with a tap is another path)
    const real = GD.run(w, z.presses.some(Array.isArray) ? [].concat(...z.presses.map(q => { const [a, b] = Array.isArray(q) ? q : [q, null]; return [{ tick: tk(a), type: "press" }, { tick: b == null ? tk(a) + 1 : tk(b), type: "release" }]; })) : z.presses.map(tk)).path.map(q => [q.x / 30 - S.x0, q.y / 30 - 0.5]);
    let mx = 0; for (const [c, y] of z.path) { if (c < 3) continue; const near = real.filter(q => Math.abs(q[0] - c) < 0.3); if (!near.length) continue;   // (c < 3: the first columns hang on the join in front, off a slope the player comes in still moving)
      const ys = near.map(q => q[1]); if (Math.max(...ys) - Math.min(...ys) > 1) continue;
      const b = near.reduce((a, q) => Math.abs(q[0] - c) < Math.abs(a[0] - c) ? q : a); mx = Math.max(mx, Math.abs(b[1] - y)); }
    const end = z.path[z.path.length - 1][0];
    // the stair path's wide way blocks (2026-12-03, no free jumps): a fresh press after a walk lands ~a tick off the page's cube
    // on a steep fall, up to ~0.5 rows at one sample (the page draws the real replay, lib/planreplay.js)
    ok(end >= 59 && mx < (key === "my-mwz1637w" ? 0.5 : 0.35), `path ${key} 60x${rows || "-"}: traced to column ${end.toFixed(1)}, ${mx.toFixed(2)} rows from the sim at most`); } }
// ENTRY (Evgeni 2026-11-28: "lets make the initial spot in the generation random ... could be at any height (for the non
// starting cube)"): over 12 seeds, the floor at column 0 (the height the player comes in at) takes at least 4 heights in
// a 20-row map for every presses-first type (o.entry sets it)
for (const key of KEYS) { const hs = new Set(); let pr = false;
  for (let seed = 1; seed <= 12; seed++) { const z = SG.make(key, { verify: false, cols: 60, rows: 20, seed, tier: "normal" }), H = z.map.length; if (z.presses) pr = true;
    let f = 0; while (f < H && "#/\\".includes(z.map[H - 1 - f][0])) f++; hs.add(f); }
  if (pr && key !== "flappy" && key !== "entrance" && key !== "dual") ok(hs.size >= 4, `entry ${key}: ${hs.size} heights over 12 seeds (${[...hs].sort((a, b) => a - b).join(" ")})`); }   // the entrance starts the level: always from the ground; a dual comes in on its band's floor
// wallFill (Evgeni 2026-12-12: wall structures, not floating stacks): a platform the route rides on grows down to the floor
if (REST) { const SGw = require("../tools/sectiongen.js");
  const m = ["..........", "..........", "..........", "..###.....", "..........", ".........."];   // platform at row 2 (from the bottom)
  const out = SGw.wallFill(m, [[2, 3], [3, 3], [4, 3], [5, 3]]);
  require("assert")(out !== m && out.wallGrown > 0 && out[5][3] === "#" && out[4][3] === "#", "platform grown into a wall");
  require("assert")(out[0].indexOf("#") < 0, "nothing above the route");
  console.log("ok   wallFill grows a ridden platform into a wall (+" + out.wallGrown + ")"); }
process.exit(bad ? 1 : 0);
}
