// node tools/heavywatch.js <pid> <slot file> -- the heavy job's own watchdog (Evgeni 2026-11-30: "7+ hours???", a Fingerdash
// `tight.js 21 --fix` held a slot 7 h and nobody saw it). tools/heavy.js claim() starts one, detached, for every job that gets
// a slot. A watchdog is a separate process because the solver is synchronous: a timer inside the job never fires while it
// searches. Every 30 s it reads the job's slot file (its cmd, start and estimate) and:
//   - past OVERDUE_X (3) x its estimate, or 1 h with none: one alert, "overdue";
//   - past its timeout (capOf below: 5x its estimate, at least 15 min, at most its tool's ceiling): an alert, "stopped", and the job is stopped (its process tree). A job that is stopped
//     gets `runaway` in local/timings.jsonl as usual (heavy.js records it on SIGTERM);
// alerts go to local/heavy_alerts.jsonl (`node tools/heavy.js` and the viewer's /heavy/status show the last 24 h) and onto
// the slot file (`alert`), so the queue status says it while it runs. GDLM_HEAVY_CAP=off = never stop (alerts still),
// GDLM_HEAVY_CAP=<min> = this cap for the job. Tests: node tests/heavywatch.js.
const fs = require("fs"), path = require("path");
const OVERDUE_X = 3, NOEST_OVERDUE_S = 3600;
// the timeout (Evgeni 2026-11-30: "every job gets a timeout for the expected of that task", "7 hours for dash when we solve in 1
// minute stuff is crazy"): 5x the job's measured estimate (at least 15 min), never past its tool's ceiling below; with no
// estimate, the ceiling. Resumable tools (difficulty_solve checkpoints every 30 s) lose nothing when stopped.
const CAP_MIN = { "tight": 60, "typebuild": 180, "make": 120, "score": 60, "wip": 60, "difficulty_solve": 120, "mains": 120,
  "solvebench": 240, "genstudy": 480, "mains_solvetime": 480 };
const DEFAULT_CAP_MIN = 120, CAP_X = 5, CAP_FLOOR_S = 900;
const toolOf = cmd => { const m = /tools[\\/]([\w.-]+?)\.js/.exec(cmd || ""); return m ? m[1] : null; };
function capOf(rec, env = process.env) {
  const e = env.GDLM_HEAVY_CAP; if (e === "off") return null; if (e && +e > 0) return +e * 60;
  const t = toolOf(rec.cmd), ceil = (t && CAP_MIN[t] || DEFAULT_CAP_MIN) * 60;
  return rec.est ? Math.min(ceil, Math.max(CAP_FLOOR_S, CAP_X * rec.est)) : ceil;
}
// what the watchdog should do now (pure: tested): null | "overdue" | "stop"
function verdict(rec, nowMs, env) {
  const secs = (nowMs - Date.parse(rec.start)) / 1000, cap = capOf(rec, env);
  if (cap != null && secs > cap) return "stop";
  if (rec.alert) return null;
  if (rec.est ? secs > OVERDUE_X * rec.est && secs > 600 : secs > NOEST_OVERDUE_S) return "overdue";
  return null;
}
const alertsFile = root => process.env.GDLM_HEAVY_ALERTS || path.join(root, "local", "heavy_alerts.jsonl");
function alert(root, rec, kind, secs, cap) {
  const row = { at: new Date().toISOString(), kind, pid: rec.pid, session: rec.session, cmd: rec.cmd, min: Math.round(secs / 60),
    est_min: rec.est ? +(rec.est / 60).toFixed(1) : null, cap_min: cap ? Math.round(cap / 60) : null };
  try { fs.mkdirSync(path.dirname(alertsFile(root)), { recursive: true }); fs.appendFileSync(alertsFile(root), JSON.stringify(row) + "\n"); } catch (e) {}
  return row;
}
function recent(root, hours = 24) {
  let rows = []; try { rows = fs.readFileSync(alertsFile(root), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)); } catch (e) {}
  return rows.filter(r => Date.now() - Date.parse(r.at) < hours * 3600e3);
}
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
function stopTree(pid) {
  const cp = require("child_process");
  if (process.platform === "win32") { try { cp.execFileSync("taskkill", ["/T", "/F", "/PID", String(pid)], { windowsHide: true, stdio: "ignore" }); return; } catch (e) {} }
  else { try { cp.execFileSync("pkill", ["-TERM", "-P", String(pid)], { stdio: "ignore" }); } catch (e) {} }
  try { process.kill(pid, "SIGTERM"); } catch (e) {}
}
module.exports = { capOf, verdict, recent, toolOf, CAP_MIN, CAP_X, OVERDUE_X, alertsFile };

if (require.main === module) {
  const pid = +process.argv[2], slotFile = process.argv[3], root = path.join(__dirname, "..");
  const tick = () => {
    if (!alive(pid) || !fs.existsSync(slotFile)) process.exit(0);
    let rec; try { rec = JSON.parse(fs.readFileSync(slotFile, "utf8")); } catch (e) { return; }
    if (rec.pid !== pid) process.exit(0);
    const v = verdict(rec, Date.now()), secs = (Date.now() - Date.parse(rec.start)) / 1000;
    if (!v) return;
    const cap = capOf(rec);
    alert(root, rec, v === "stop" ? "stopped" : "overdue", secs, cap);
    try { rec.alert = v === "stop" ? `stopped at ${Math.round(secs / 60)} min (cap ${Math.round(cap / 60)} min)` : `overdue: ${Math.round(secs / 60)} min${rec.est ? `, ${Math.round(secs / rec.est)}x its estimate` : ", no estimate"}`;
      fs.writeFileSync(slotFile, JSON.stringify(rec)); } catch (e) {}
    if (v === "stop") { stopTree(pid); setTimeout(() => process.exit(0), 5000); }
  };
  setInterval(tick, +(process.env.GDLM_HEAVYWATCH_MS || 30000)); tick();
}
