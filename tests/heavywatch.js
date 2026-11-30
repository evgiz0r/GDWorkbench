// node tests/heavywatch.js -- the heavy job's watchdog (tools/heavywatch.js): overdue at 3x, stopped at the cap, alerts written
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const W = require("../tools/heavywatch.js");
const ago = s => new Date(Date.now() - s * 1000).toISOString(), now = Date.now();
// pure rules
assert.strictEqual(W.toolOf("node C:\\x\\tools\\tight.js 21 --fix"), "tight");
assert.strictEqual(W.capOf({ cmd: "node tools/tight.js 21 --fix", est: 3600 }, {}), 3600, "never past tight's 60 min ceiling");
assert.strictEqual(W.capOf({ cmd: "node tools/foo.js", est: 600 }, {}), 3000, "5x the estimate");
assert.strictEqual(W.capOf({ cmd: "node tools/foo.js", est: 60 }, {}), 900, "at least 15 min");
assert.strictEqual(W.capOf({ cmd: "node tools/foo.js" }, {}), 2 * 3600, "2 h with no estimate");
assert.strictEqual(W.capOf({ cmd: "node tools/difficulty_solve.js 21", est: 60 }, {}), 900, "a 1-min solve is stopped at 15 min");
assert.strictEqual(W.capOf({ cmd: "node tools/tight.js" }, { GDLM_HEAVY_CAP: "off" }), null);
assert.strictEqual(W.verdict({ cmd: "node tools/foo.js", est: 600, start: ago(1000) }, now, {}), null);
assert.strictEqual(W.verdict({ cmd: "node tools/foo.js", est: 600, start: ago(2000) }, now, {}), "overdue");
assert.strictEqual(W.verdict({ cmd: "node tools/foo.js", est: 600, start: ago(2000), alert: "x" }, now, {}), null, "one overdue alert");
assert.strictEqual(W.verdict({ cmd: "node tools/tight.js 21 --fix", est: 600, start: ago(7 * 3600) }, now, {}), "stop", "the 7 h tight.js run is stopped");
assert.strictEqual(W.verdict({ cmd: "node tools/foo.js", start: ago(1.5 * 3600) }, now, {}), "overdue", "no estimate: overdue after 1 h");
// live: a sleeping job past its cap is stopped and an alert is written
const d = fs.mkdtempSync(path.join(os.tmpdir(), "hw-")), slot = path.join(d, "slot.json"), alerts = path.join(d, "alerts.jsonl");
const job = cp.spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { stdio: "ignore", windowsHide: true });
fs.writeFileSync(slot, JSON.stringify({ pid: job.pid, session: "test", cmd: "node tools/foo.js --test", start: ago(120), est: 10 }));
const wd = cp.spawn(process.execPath, [path.join(__dirname, "..", "tools", "heavywatch.js"), String(job.pid), slot],
  { stdio: "ignore", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY_CAP: "1", GDLM_HEAVY_ALERTS: alerts, GDLM_HEAVYWATCH_MS: "200" }) });
let done = false;
job.on("exit", () => { done = true;
  const rows = fs.readFileSync(alerts, "utf8").trim().split("\n").map(l => JSON.parse(l));
  assert.strictEqual(rows[0].kind, "stopped"); assert.strictEqual(rows[0].cap_min, 1);
  assert.ok(/stopped at/.test(JSON.parse(fs.readFileSync(slot, "utf8")).alert));
  try { wd.kill(); } catch (e) {} fs.rmSync(d, { recursive: true, force: true }); console.log("heavywatch: ok"); });
setTimeout(() => { if (!done) { job.kill(); wd.kill(); console.error("heavywatch: the job was not stopped"); process.exit(1); } }, 8000);
