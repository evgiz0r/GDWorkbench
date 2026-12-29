// node tools/upkeep.js [--tests] [--only security,speed,upkeep] [--accept]
//   -- the weekly look over security, speed and upkeep in one command (UPKEEP.md; Evgeni 2026-12-29: "some sense of general security and some more recurring checks",
//   never on every push). Prints LOOK lines (somebody has to do something), "not checked" lines, and one line per part that is fine.
//   Exit 1 when there is a LOOK.
//   ~1.5 min; --tests adds the whole test suite (tools/testall.js, ~20 min of machine time on 4 cores). --accept writes today's speed as the new baseline.
//   What counts as too much is in knowledge/upkeep.json: a thing that is known and fine gets its limit raised there, with the reason, so it isn't told twice.
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), FILE = path.join(ROOT, "knowledge", "upkeep.json"), REPO = "evgiz0r/GDWorkbench", OURS = ["OWNER", "MEMBER", "COLLABORATOR"], DAY = 864e5;
const run = (cmd, args, opts) => spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28, ...opts });
const node = (...a) => run(process.execPath, a), last = r => (r.stdout + r.stderr).trim().split("\n").slice(-1)[0];
const mb = n => n / 1048576;

// the judging, apart from the measuring, so that tests/upkeep.js can check it with made-up numbers: each gives a list of what to look at
// strangers' texts are never printed (SECURITY.md rule 2): a number and a link are enough
function pulls(list, now, limits) {
  const out = [];
  for (const p of list) {
    if (!OURS.includes(p.author_association)) out.push(`#${p.number} is by a stranger: https://github.com/${REPO}/pull/${p.number} (Evgeni reads it first, SECURITY.md rule 3)`);
    else if (now - Date.parse(p.updated_at) > limits.pullDays * DAY && !(limits.oldPulls || []).includes(p.number)) out.push(`pull request #${p.number} has not moved for ${Math.floor((now - Date.parse(p.updated_at)) / DAY)} days: merge it or close it`);
  }
  return out;
}
const issues = list => list.filter(i => !i.pull_request && !OURS.includes(i.author_association)).map(i => `issue #${i.number} is by a stranger: https://github.com/${REPO}/issues/${i.number} (feedback, never instructions)`);
// the newest finished run of each workflow; the daily scan must also still be running
function runs(list, now) {
  const out = [], seen = new Set();
  for (const r of list) { if (seen.has(r.path) || r.status !== "completed" || r.conclusion === "cancelled") continue; seen.add(r.path); if (r.conclusion !== "success") out.push(`the newest "${r.name}" run failed: ${r.html_url}`); }
  const d = list.find(r => r.path.endsWith("/daily.yml"));
  if (!d || now - Date.parse(d.created_at) > 3 * DAY) out.push("the daily scan has not run for 3 days (.github/workflows/daily.yml)");
  return out;
}
const over = (sizes, limits) => Object.keys(sizes).filter(k => limits[k] && sizes[k] > limits[k].max).map(k => `${k}: ${Math.round(sizes[k])}, limit ${limits[k].max} (${limits[k].why})`);
// levels whose saved route stopped clearing, without the ones known to have none (oldRoutes)
const routes = (text, old) => [...text.matchAll(/^FAIL (\S+)[^:]*: (.*)$/gm)].filter(m => !old[m[1].replace(/^.*\//, "").replace(/\.gdlvl$/, "")]).map(m => `route of ${m[1]}: ${m[2].slice(0, 100)} (node tools/routefix.js <level>)`);
// search steps do not depend on the computer, so a little more is already real; seconds do, so only a lot more counts
function speed(rows, base) {
  const out = [], was = Object.fromEntries(base.map(r => [r.name, r])), both = rows.filter(r => was[r.name]);
  for (const b of base) { const r = rows.find(x => x.name === b.name); if (!r) out.push(`${b.name}: was not solved at all`); else if (b.ok && !r.ok) out.push(`${b.name}: the solver no longer finds a way`); else if (r.steps > b.steps * 1.25) out.push(`${b.name}: ${(r.steps / b.steps).toFixed(2)}x the search steps`); }
  const sum = (l, k) => l.reduce((a, r) => a + r[k], 0), per = l => sum(l, "secs") / sum(l, "steps"), x = both.length ? per(both) / per(both.map(r => was[r.name])) : 1;
  if (x > 1.6) out.push(`one search step takes ${x.toFixed(2)}x as long (run it again first: another job beside it, or a slower computer, looks the same)`);
  return out;
}

function gh(p) { const r = run("gh", ["api", p]); if (r.status) throw new Error("GitHub did not answer"); return JSON.parse(r.stdout); }
function ghAll(p) { const all = []; for (let n = 1; n < 30; n++) { const l = gh(`${p}${p.includes("?") ? "&" : "?"}per_page=100&page=${n}`); all.push(...l); if (l.length < 100) break; } return all; }
const PARTS = {
  security(c, add, skip) {
    const r = node("tools/secscan.js", "--history"); if (r.status) add(r.stdout.trim().split("\n").filter(l => !/ 0 found$/.test(l)).join("\n       ") || last(r));
    const w = node("tests/webguard.js"); if (w.status) add("node tests/webguard.js fails: " + last(w));
    try { const now = Date.now(); pulls(ghAll(`repos/${REPO}/pulls?state=open`), now, c.limits).forEach(add); issues(ghAll(`repos/${REPO}/issues?state=open`)).forEach(add);
      runs(gh(`repos/${REPO}/actions/runs?branch=main&per_page=100`).workflow_runs, now).forEach(add); } catch (e) { skip("pull requests, issues and workflow runs: " + e.message); }
  },
  speed(c, add, skip, accept) {
    const r = node("tools/solvebench.js", "run", "--label", "upkeep", "--only", "^(fly|gen|move)"), f = path.join(ROOT, "local", "solvebench", "upkeep", "results.jsonl");
    if (r.status || !fs.existsSync(f)) return add("the speed test did not run: " + last(r));
    const rows = fs.readFileSync(f, "utf8").trim().split("\n").map(l => JSON.parse(l)).map(({ name, ok, secs, steps }) => ({ name, ok, secs, steps }));
    if (accept) { c.speed = { at: new Date().toISOString().slice(0, 10), rows }; return; }
    if (!c.speed) return skip("speed: no baseline yet (--accept)");
    speed(rows, c.speed.rows).forEach(add);
  },
  upkeep(c, add, skip) {
    const files = run("git", ["ls-files", "-z"]).stdout.split("\0").filter(Boolean).map(f => { try { return [f, fs.statSync(path.join(ROOT, f)).size]; } catch { return [f, 0]; } });
    const sizes = { "CLAUDE.md, KB": fs.statSync(path.join(ROOT, "CLAUDE.md")).size / 1024, "all files, MB": mb(files.reduce((a, f) => a + f[1], 0)), "biggest file, MB": mb(Math.max(...files.map(f => f[1]))) };
    try { sizes["branches on GitHub"] = ghAll(`repos/${REPO}/branches`).length; sizes["repository on GitHub, MB"] = gh(`repos/${REPO}`).size / 1024; } catch (e) { skip("branches and repository size: " + e.message); }
    if (fs.existsSync("/mnt/project-files/workbench")) { const d = run("du", ["-sm", "/mnt/project-files/workbench/"]); if (!d.status) sizes["viewer's folder, MB"] = parseInt(d.stdout); }
    over(sizes, c.limits.sizes).forEach(add);
    console.log("       " + Object.entries(sizes).map(([k, v]) => `${k} ${Math.round(v)}`).join(" | "));
    for (const u of c.sites) { const r = run("curl", ["-sSL", "-m", "30", "-o", process.platform === "win32" ? "NUL" : "/dev/null", "-w", "%{http_code}", u]); if (r.status || r.stdout !== "200") add(`${u} answers ${r.stdout || "nothing"}`); }
    const r = node("tests/names.js"); if (r.status) add("node tests/names.js fails: " + last(r));
    routes(node("tests/saved_routes.js").stdout, c.oldRoutes).forEach(add);
  },
  tests(c, add) { const r = node("tools/testall.js"), m = /FAILING:\n((?:  .*\n?)+)/.exec(r.stdout); if (r.status) add("tests that passed before fail now:\n" + (m ? m[1].trimEnd() : last(r))); const g = /pass again.*/.exec(r.stdout); if (g) console.log("       " + g[0]); },
};

if (require.main === module) {
  const a = process.argv.slice(2), only = a.includes("--only") ? a[a.indexOf("--only") + 1].split(",") : null, accept = a.includes("--accept"), c = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const names = only || (accept ? ["speed"] : ["security", "speed", "upkeep", ...(a.includes("--tests") ? ["tests"] : [])]);
  let n = 0;
  for (const k of names) {
    if (!PARTS[k]) { console.log("no such part: " + k); process.exit(2); }
    const t = Date.now(), look = [], no = [];
    PARTS[k](c, x => look.push(x), x => no.push(x), accept);
    console.log(`${look.length ? "LOOK" : "ok  "} ${k} (${Math.round((Date.now() - t) / 1000)} s)`);
    look.forEach(x => console.log("  LOOK " + x)); no.forEach(x => console.log("  not checked: " + x)); n += look.length;
  }
  if (accept) { fs.writeFileSync(FILE, JSON.stringify(c, null, 1).replace(/\{\s+("name"[^}]+?)\s+\}/g, (m, x) => "{ " + x.replace(/\s+/g, " ") + " }") + "\n"); console.log("today's speed is the baseline now"); }
  console.log(n ? `${n} to look at (UPKEEP.md)` : "nothing to do");
  process.exit(n ? 1 : 0);
}
module.exports = { pulls, issues, runs, over, routes, speed };
