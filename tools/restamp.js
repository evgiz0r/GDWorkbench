// node tools/restamp.js [--write]   -- measurement rows stamped with an EMPTY commit (2026-11-29: pinned jobs ran git from
//   local/pins/<key>/, inside the checkout, so `git log -- lib/physics.js` found nothing; fixed in tools/heavy.js pinBase).
//   For each such row: the last commit on origin/main touching that group's files before the row's time, appended as a NEW
//   row (same values, at + 1 ms, detail.restamped) -- never edited in place (knowledge/measurements.jsonl merges by union).
//   An approximation: the PC's checkout may have been a little behind main then. Dry by default: prints what it would add.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const M = require("./measures.js"), ROOT = path.join(__dirname, "..");
const git = a => { try { return cp.execFileSync("git", a, { cwd: ROOT, encoding: "utf8", windowsHide: true }).trim() || null; } catch (e) { return null; } };
const rows = M.read(), have = new Set(rows.filter(r => r.detail && r.detail.restamped).map(r => r.level + "|" + r.detail.restamped));
const add = [];
for (const r of rows) {
  const deps = M.DEPENDS[r.measure]; if (!deps || !r.stamps) continue;
  const empty = deps.filter(g => !r.stamps[g]); if (!empty.length) continue;
  if (have.has(r.level + "|" + r.at)) continue;
  const st = { ...r.stamps };
  for (const g of empty) st[g] = git(["log", "-1", "--format=%h", "--before=" + r.at, "origin/main", "--", ...M.GROUPS[g]]);
  add.push({ ...r, at: new Date(Date.parse(r.at) + 1).toISOString(), stamps: st, detail: { ...(r.detail || {}), restamped: r.at } });
}
for (const r of add) console.log(r.level, r.measure, r.detail.restamped, "->", JSON.stringify(r.stamps));
if (process.argv.includes("--write") && add.length) fs.appendFileSync(M.FILE, add.map(r => JSON.stringify(r)).join("\n") + "\n");
console.log(`${add.length} rows ${process.argv.includes("--write") ? "appended" : "to append (--write)"}`);
