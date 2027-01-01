// node tools/heavywatch.js <pid> <slot file> -- the heavy job's own watchdog (Evgeni 2026-11-30: "7+ hours???", a Fingerdash
// `tight.js 21 --fix` held a slot 7 h and nobody saw it). tools/heavy.js claim() starts one, detached, for every job that gets
// a slot. A watchdog is a separate process because the solver is synchronous: a timer inside the job never fires while it
// searches. Every 30 s it reads the job's slot file (its cmd, start and estimate) and:
//   - past OVERDUE_X (3) x its estimate, or 1 h with none: one alert, "overdue";
//   - past its timeout (30 min): a resumable job is stopped ("stopped", its process tree), any other gets a "checkin" alert each 30 min. A stopped job
//     gets `runaway` in local/timings.jsonl as usual (heavy.js records it on SIGTERM);
// alerts go to local/heavy_alerts.jsonl (`node tools/heavy.js` and the viewer's /heavy/status show the last 24 h) and onto
// the slot file (`alert`), so the queue status says it while it runs. GDLM_HEAVY_CAP=off = never stop (alerts still),
// GDLM_HEAVY_CAP=<min> = this cap for the job. Tests: node tests/heavywatch.js.
const fs = require("fs"), path = require("path");
const OVERDUE_X = 3;
// the timeout: 30 min for every job (Evgeni 2026-11-30: "there is no cost in a lower timeout, lets set 30 minutes and then you
// decide if to continue"). A job that can resume (RESUMABLE: it checkpoints, or keeps each result as it goes) is STOPPED at 30
// min; any other (a cold full build) gets a CHECK-IN alert every 30 min instead, so it is never lost work. Either way the session
// that started it decides: resume / let it go on, or change the approach. GDLM_HEAVY_CAP=<min> moves the 30, =off = never.
const CAP_MIN = 30;
const RESUMABLE = new Set(["difficulty_solve", "mains", "tight", "greedyroute", "solutions", "demonladder", "genstudy", "solvebench", "mains_solvetime", "ratedscore"]);
const toolOf = cmd => { const m = /tools[\\/]([\w.-]+?)\.js/.exec(cmd || ""); return m ? m[1] : null; };
function capOf(rec, env = process.env) {
  const e = env.GDLM_HEAVY_CAP; if (e === "off") return null; if (e && +e > 0) return +e * 60;
  return CAP_MIN * 60;
}
// what the watchdog should do now (pure: tested): null | "overdue" (3x its estimate, once) | "stop" (resumable, past the cap)
// | "checkin" (not resumable: once per cap period)
function verdict(rec, nowMs, env) {
  const secs = (nowMs - Date.parse(rec.start)) / 1000, cap = capOf(rec, env);
  if (cap != null && secs > cap) {
    if (RESUMABLE.has(toolOf(rec.cmd))) return "stop";
    const n = Math.floor(secs / cap); return (rec.checkins || 0) < n ? "checkin" : null;
  }
  if (rec.alert) return null;
  if (rec.est && secs > OVERDUE_X * rec.est && secs > 600) return "overdue";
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
  else { try { cp.execFileSync("pkill", ["-TERM", "-P", String(pid)], { windowsHide: true, stdio: "ignore" }); } catch (e) {} }
  try { process.kill(pid, "SIGTERM"); } catch (e) {}
}
module.exports = { capOf, verdict, recent, toolOf, CAP_MIN, RESUMABLE, OVERDUE_X, alertsFile };

if (require.main === module) {
  const pid = +process.argv[2], slotFile = process.argv[3], root = path.join(__dirname, "..");
  const tick = () => {
    if (!alive(pid) || !fs.existsSync(slotFile)) process.exit(0);
    let rec; try { rec = JSON.parse(fs.readFileSync(slotFile, "utf8")); } catch (e) { return; }
    if (rec.pid !== pid) process.exit(0);
    const v = verdict(rec, Date.now()), secs = (Date.now() - Date.parse(rec.start)) / 1000;
    if (!v) return;
    const cap = capOf(rec);
    alert(root, rec, v === "stop" ? "stopped" : v, secs, cap);
    const m = Math.round(secs / 60);
    if (v === "checkin") rec.checkins = (rec.checkins || 0) + 1;
    rec.alert = v === "stop" ? `stopped at ${m} min (timeout ${Math.round(cap / 60)} min): resume it or change the approach`
      : v === "checkin" ? `check-in: ${m} min, past the ${Math.round(cap / 60)} min timeout (not resumable, so not stopped): let it go on or stop it`
      : `overdue: ${m} min, ${Math.round(secs / rec.est)}x its estimate`;
    try { fs.writeFileSync(slotFile, JSON.stringify(rec)); } catch (e) {}
    if (v === "stop") { stopTree(pid); setTimeout(() => process.exit(0), 5000); }
  };
  setInterval(tick, +(process.env.GDLM_HEAVYWATCH_MS || 30000)); tick();
}
