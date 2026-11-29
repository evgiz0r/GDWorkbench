// node tests/fxvs.js -- tools/fxvs.js end to end on GDLM 82 trigger lab with --self (the vfx sim as the "game"):
// every station the vfx models must agree with itself, and the known PHYS / VFX splits stay visible (move to target,
// follow, pause: the viewer does not draw them as the hitboxes move). Seconds.
const cp = require("child_process"), path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const probe = path.join(ROOT, "levels/lab/gdlm_82_trigger_lab.probe.json");
const r = cp.spawnSync(process.execPath, [path.join(ROOT, "tools/fxvs.js"), probe, "--self", "--out", path.join(ROOT, "local/tmp/fxvs_test")], { encoding: "utf8", windowsHide: true });
if (r.status !== 0) { console.log(r.stdout, r.stderr); process.exit(1); }
const rows = fs.readFileSync(path.join(ROOT, "local/tmp/fxvs_test/results.jsonl"), "utf8").trim().split("\n").map(JSON.parse).filter(x => !x.summary);
let bad = 0;
const want = { "move up": "agree", "move sideways": "agree", "rotate 180": "agree", "toggle": "agree", "alpha": "agree", "camera zoom": "agree", "scale": "NOSIM", "random": "NOSIM" };
for (const [k, v] of Object.entries(want)) { const row = rows.find(x => x.name.startsWith(k)); if (!row || row.verdict !== v) { console.log(`FAIL ${k}: ${row ? row.verdict : "missing"} (want ${v})`); bad++; } }
if (rows.length !== 19) { console.log("FAIL: 19 stations expected, got", rows.length); bad++; }
console.log(bad ? `${bad} failed` : `ok: ${rows.length} stations, ${rows.filter(x => x.verdict === "DIFF").length} PHYS/VFX splits`);
process.exit(bad ? 1 : 0);
