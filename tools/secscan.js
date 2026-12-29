// node tools/secscan.js [--history] -- is anything in the public repo that must not be there? SECURITY.md
// Looks through every file git knows (seconds): access tokens and private keys, a Geometry Dash login, a private Google Sheet or Drive link,
// personal mail addresses, files that never belong in git (.env, save files, keys), and a workflow that outsiders could make run.
// --history: the added lines of every commit too (text files; ~10 s on 4 cores). Prints the place and the kind, never the secret itself.
"use strict";
const cp = require("child_process"), path = require("path"), ROOT = path.join(__dirname, "..");
const KINDS = [
  ["an Anthropic key", /sk-ant-[a-zA-Z0-9]{3}[\w-]{20}/], ["a GitHub token", /gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{30}/],
  ["an AWS key", /AKIA[0-9A-Z]{16}/], ["a Google key", /AIza[0-9A-Za-z_-]{35}/], ["a Slack token", /xox[baprs]-[0-9A-Za-z-]{10}/],
  ["a private key", /-----BEGIN [A-Z ]*PRIVATE KEY/], ["a Geometry Dash login", /\bgjp2?["']?\s*[:=]\s*["'][\w+/=-]{8}/],
  ["a private Google file link", /(docs|drive)\.google\.com\/(spreadsheets|document|file|drive)\/(d|folders)\/[\w-]{20}/],
  ["a personal mail address", /[\w.%+-]@(gmail|outlook|hotmail|yahoo|icloud|proton|protonmail)\.[a-z]{2,}/],
];
const BADFILE = /(^|\/)(\.env(\..*)?|id_(rsa|ed25519)|CC(GameManager|LocalLevels)2?\.dat|credentials\.json|.*\.(pem|p12|pfx|key))$/;
const kindsIn = line => KINDS.filter(k => k[1].test(line)).map(k => k[0]);
const git = (args, input) => cp.spawnSync("git", args, { cwd: ROOT, env: { ...process.env, LC_ALL: "C" }, encoding: "latin1", maxBuffer: 1 << 30, windowsHide: true, input });

// a workflow that runs on pull requests from strangers with this repo's rights, or puts text they write into a shell line
function workflow(text) {
  const out = [];
  if (/pull_request_target|issue_comment|workflow_run/.test(text)) out.push("runs with the repo's rights on something outsiders can send");
  if (/\$\{\{\s*github\.(event\.(issue|pull_request|comment|review|discussion|head_commit)|head_ref)/.test(text)) out.push("puts text outsiders write into a command");
  return out;
}
function files() {
  const names = git(["ls-files", "-z"]).stdout.split("\0").filter(Boolean), hits = names.filter(f => BADFILE.test(f)).map(f => [f, "a file that never belongs in git"]);
  const src = KINDS.map(k => k[1].source.replace(/\\s/g, "[[:space:]]").replace(/\[\\w/g, "[A-Za-z0-9_").replace(/\\b/g, ""));   // git grep finds the lines, the patterns above decide
  const r = git(["grep", "-anE", "--no-color", ...src.flatMap(s => ["-e", s]), "--", ".", ":!*.gdlvl"]);   // a .gdlvl is packed: nothing in it reads as text
  if (r.status > 1) throw new Error("git grep: " + r.stderr);
  for (const l of r.stdout.split("\n")) { const m = /^(.+?):(\d+):(.*)$/.exec(l); if (m) for (const k of kindsIn(m[3])) hits.push([m[1] + ":" + m[2], k]); }
  for (const f of names.filter(f => /^\.github\/workflows\//.test(f))) for (const w of workflow(require("fs").readFileSync(path.join(ROOT, f), "utf8"))) hits.push([f, w]);
  return { n: names.length, hits };
}
function history() {
  const all = git(["rev-list", "--all", "--no-merges"]).stdout.trim().split("\n"), hits = []; let lines = 0;
  for (let i = 0; i < all.length; i += 200) {   // in parts: one output never grows past memory
    const r = git(["log", "--stdin", "--no-walk", "--no-textconv", "--no-renames", "-p", "--no-color", "--format=C %h", "--", ".", ":!*.gdlvl", ":!specs", ":!levels", ":!viewer/levels.js", ":!viewer/routes*", ":!*.jsonl"], all.slice(i, i + 200).join("\n"));
    if (r.status !== 0 || r.error) throw new Error("git log: " + (r.error || r.stderr));
    let c = "";
    for (const l of r.stdout.split("\n")) { if (l[0] === "C" && l[1] === " ") c = l.slice(2); else if (l[0] === "+") { lines++; for (const k of kindsIn(l.slice(0, 20000))) hits.push(["commit " + c, k]); } }
  }
  if (!lines) throw new Error("read nothing from the history");
  return { n: all.length, lines, hits };
}
module.exports = { kindsIn, workflow, files, BADFILE };
if (require.main === module) {
  const f = files(); console.log(`files: ${f.n} looked through, ${f.hits.length} found`);
  const h = process.argv.includes("--history") ? history() : null; if (h) console.log(`history: ${h.n} commits, ${h.lines} added lines, ${h.hits.length} found`);
  for (const [where, what] of [...f.hits, ...(h ? h.hits : [])].slice(0, 60)) console.log(`  ${where}: ${what}`);
  process.exit(f.hits.length || (h && h.hits.length) ? 1 : 0);
}
