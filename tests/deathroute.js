// node tests/deathroute.js -- tools/deathroute.js plans a death after every checkpoint of the tower (sim), and probe.js
// hands its runs to the mod (one press list per attempt).
const assert = require("assert");
process.env.GDLM_HEAVY = "off";
const DR = require("../tools/deathroute.js");
const f = require("path").join(__dirname, "..", "levels", "gdlm_89_tower_of_faces.gdlvl");
const P = require(f.replace(/\.gdlvl$/, ".planned.json"));
const out = DR.plan(f);
assert.deepStrictEqual(out.tested, P.checkpoints.map(c => c.k), "a respawn at every checkpoint: " + out.tested);
assert.ok(out.runs[0].die != null && out.runs[0].die < P.checkpoints[0].x, "the first attempt dies before checkpoint 1");
assert.ok(out.runs[out.runs.length - 1].done, "the last attempt clears");
assert.ok(out.runs.every(r => r.events.every((e, i, a) => !i || a[i - 1].tick <= e.tick)), "presses in order");
assert.ok(out.watch.shots.length >= out.runs.length, "shots after each respawn");
const src = require("fs").readFileSync(require("path").join(__dirname, "..", "mods", "gdlm-probe", "src", "main.cpp"), "utf8");
assert.ok(/g_play\.runs\[/.test(src) && /v\["runs"\]/.test(src), "the mod plays runs");
console.log(`ok deathroute: ${out.runs.length} attempts, respawns at checkpoints ${out.tested.join(", ")}`);
