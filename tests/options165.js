// node tests/options165.js -- the options trigger (2899) key 165 and the outline spike 3037, as GD played them
// (GDLM options lab, probe run 2026-12-12, LABS.md): the game's own press ticks replayed in the sim must give the game's
// result: the press under 165 = 1 does not jump, the next ones do, a press held across 165 = -1 jumps when controls come
// back (the game at log tick 1539; the sim a tick later), and the run dies on the 3037 at x 2518.6.
const path = require("path"), ROOT = path.join(__dirname, "..");
const io = require(path.join(ROOT, "tools", "io.js")), GD = require(path.join(ROOT, "lib", "physics.js"));
const L = io.readGdlvl(path.join(ROOT, "levels", "lab", "gdlm_options_lab.gdlvl")).level;
const w = GD.makeWorld(L.objects, L.header);
const game = [[624, 648], [809, 833], [1040, 1064], [1225, 1249], [1479, 1571]];
const r = GD.run(w, game.flatMap(([a, b]) => [{ tick: a - 1, type: "press" }, { tick: b - 1, type: "release" }]));
const P = r.path, fail = m => { console.error("options165: FAIL " + m); process.exit(1); };
const rise = a => { let my = -1e9; for (let k = a - 1; k < a + 140 && P[k]; k++) my = Math.max(my, P[k].y); return my - P[a - 1].y; };
if (rise(624) > 0.5) fail("the press under 165 = 1 jumped");
for (const a of [809, 1040, 1225]) if (Math.abs(rise(a) - 63.8) > 1) fail("press " + a + " rose " + rise(a).toFixed(1) + ", the game 63.8");
const up = P.findIndex((s, k) => k >= 1478 && s.y > P[1478].y + 0.01);
if (up < 1538 || up > 1540) fail("held press left the ground at step " + up + ", the game at 1538-1539");
const end = P[P.length - 1];
if (!r.dead && !end.dead) fail("did not die on the 3037");
if (Math.abs(end.x - 2518.6) > 1.4) fail("died at x " + end.x.toFixed(1) + ", the game at 2518.6");
console.log("options165: ok");
