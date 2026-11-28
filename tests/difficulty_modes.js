// node tests/difficulty_modes.js -- the per-mode press costs (lib/difficulty.js MODE_K, FLIP_DIST, SWING_*, UFO_*) keep
// Evgeni's ladder on the main levels (needs local/difficulty/scored_*.json from the PC; skips without them)
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const DF = require(path.join(R, "lib", "difficulty.js"));
const V = DF.DIFF_V2;
for (const k of ["ball", "robot", "spider"]) if (!(V.MODE_K[k] >= 1)) throw new Error("MODE_K." + k + " missing");
if (!fs.existsSync(path.join(R, "local", "difficulty", "scored_01.json"))) { console.log("skip: no local/difficulty/scored_*.json"); process.exit(0); }
const F = require(path.join(R, "tools", "difficulty_fit_v2.js")), Ls = F.load(), r = F.fit(Ls, F.libWeights());
const by = Object.fromEntries(Ls.map((L, i) => [L.name, r.scores[i]]));
const lad = ["Stereo Madness", "Dry Out", "Cant Let Go", "Clutterfunk", "Clubstep"];
lad.forEach((n, i) => { if (i && !(by[n] > by[lad[i - 1]])) throw new Error(`ladder broken: ${lad[i - 1]} ${by[lad[i - 1]]} >= ${n} ${by[n]}`); });
if (r.obj < 0.86) throw new Error("fit fell to " + r.obj.toFixed(3));
console.log("ok (fit " + r.obj.toFixed(3) + ", ladder holds)");
