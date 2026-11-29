// node tools/buildstatus.js <base> [<base> ...] [--into <page base>]
//   WHERE A RUNNING BUILD IS, WITH A MEASURED ETA (Evgeni 2026-11-29: "i can see progress estimations of these on some
//   board?"). From each build's progress file (tools/progress.js, written by typebuild / make as they go): the step running,
//   sections done of total, minutes since the step started, and the time left at the pace so far (sections done / minutes),
//   or for a solve its measured estimate (tools/jobtime.js). One line per build. --into <page base>: also writes the lines
//   as that level page's "now" (and "next"), so `node tools/progress.js rows <page base>` + one ArtifactData batch shows them
//   live on its page. A pass that starts the sections again (typebuild's "portals on the beat" passes) restarts the count.
"use strict";
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "local", "levelpage");
const min = ms => Math.round(ms / 60000);
function status(base, now = Date.now()) {
  const f = path.join(DIR, base, "progress.json"); if (!fs.existsSync(f)) return `${base}: no progress file`;
  const p = JSON.parse(fs.readFileSync(f, "utf8")), steps = p.steps || [], cur = steps.find(s => s.state === "doing");
  const name = (p.name || base).replace(/^GDLM 44 /, "");
  // a make.js still running on this level's spec (make does not always mark its steps): say so, with its time so far
  // the spec make.js runs: the brief's out or the base without gdlm_
  let spec = base.replace(/^gdlm_/, ""); try { const B = JSON.parse(fs.readFileSync(path.join(__dirname, "..", p.brief), "utf8")); if (B.out) spec = path.basename(B.out); } catch (e) {}
  const job = running(spec);
  if (job) return `${name}: solving (make.js), ${min(job * 1000)} min in; last measured seeded make of the 180 s gameplay: solve 3.4 min, whole make 50 min`;
  if (!cur) { const last = steps.filter(s => s.state === "done").pop(), failed = steps.find(s => s.state === "failed");
    return failed ? `${name}: ${failed.label} failed${failed.note ? " -- " + failed.note : ""}` : `${name}: ${last ? "done to " + last.label : "not started"}${p.now && p.now !== "-" ? " -- " + p.now : ""}`; }
  const t0 = Date.parse(cur.started || cur.at || p.at), el = now - t0;
  if (cur.id === "sections") {
    const secs = p.sections || [], total = secs.length, done = secs.filter(s => s.state === "done" && Date.parse(s.at || 0) >= t0).length;
    const left = done ? el / done * (total - done) : null;
    return `${name}: sections ${done} of ${total}, ${min(el)} min in` +
      (left != null ? `, ~${Math.max(1, min(left))} min left in this pass at this pace` : ", no pace yet") + "; a beat pass may run the sections again, then the solve";
  }
  let est = ""; try { const J = require("./jobtime.js"); const e = J.estimate(`tools/make.js specs/${base}.json`); if (e && (e.text || typeof e === "string")) est = ", estimate " + (e.text || e); } catch (e) {}
  return `${name}: ${cur.label}, ${min(el)} min in${est || ", not measured on the new solver yet"}`;
}
function running(tag) {
  try { const out = require("child_process").execSync("ps -eo etimes=,args=", { encoding: "utf8", windowsHide: true });
    for (const l of out.split("\n")) if (/^\s*\d+\s+\S*node(\.exe)?\s+\S*tools\/make\.js\s/.test(l) && l.includes("specs/" + tag)) return +l.trim().split(/\s+/)[0];
  } catch (e) {} return 0;
}
module.exports = { status };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf("--into"), into = i >= 0 ? a[i + 1] : null, bases = a.filter((x, k) => !x.startsWith("--") && (i < 0 || k !== i + 1));
  const lines = bases.map(b => status(b)); console.log(lines.join("\n"));
  if (into) { const PG = require("./progress.js"); PG.now(into, "builds running: " + lines.join(" | "), "updated " + new Date().toISOString().slice(11, 16) + " UTC; the page refreshes when Claude pushes rows"); }
}
