// node tools/wallenv.js <c<id> | n> ... [--back 300] [--ahead 300] [--every 6] [--out local/wallenv/results.jsonl] [--push [--max-states N]]
//   --push: on PASS, save the passing route (envelope --write) and resume the solve past the wall (difficulty_solve --resume --from)
//   The "same wall" sweep (DIFFICULTY.md Run 12): for each level, where its newest saved solve dies (tools/wallwhy.js), then
//   tools/envelope.js from --back units before it to --ahead past it. PASS = some input sequence from the saved route's
//   state gets through: the search lost it (a bigger budget / greedyroute.js should do). WALL = nothing gets through from
//   that state: the way lies in an earlier branch, or physics. OOM = the space is too open for envelope (try --every 8+).
//   One line per level to --out as it finishes (peekable), and a summary at the end. Built 2026-12-15 for the 19 levels
//   that stopped at the same wall in two runs.
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ids = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!ids.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
if (require.main === module) require("./heavy.js").claim();
const back = +opt("--back", 300), ahead = +opt("--ahead", 300), every = opt("--every", "6");
const out = opt("--out", path.join(__dirname, "..", "local", "wallenv", "results.jsonl"));
fs.mkdirSync(path.dirname(out), { recursive: true });
const env = Object.assign({}, process.env, { GDLM_HEAVY: "off" });   // the children run in this job's slot
const node = (a) => spawnSync(process.execPath, a, { encoding: "utf8", env, windowsHide: true, maxBuffer: 64 << 20, timeout: 20 * 60e3 });
const tally = {};
for (const id of ids) {
  const w = node([path.join(__dirname, "wallwhy.js"), id]), m = /dies at x ([\d.]+)[^\n]*?y ([-\d.]+), ([a-z ]+),/.exec(w.stdout || "");
  let row = { id, at: new Date().toISOString() };
  if (!m) row.res = "NOSTOP", row.note = (w.stdout || w.stderr || "").split("\n").find(l => /==|err/.test(l)) || "";
  else {
    const x = +m[1]; Object.assign(row, { x, y: +m[2], mode: m[3].trim() });
    const e = node([path.join(__dirname, "envelope.js"), id, "--from", String(Math.max(0, x - back)), "--to", String(x + ahead), "--every", every]);
    const t = (e.stdout || "") + (e.stderr || "");
    row.res = /REACHED/.test(t) ? "PASS" : /heap out of memory/.test(t) ? "OOM" : /no sequence reaches/.test(t) ? "WALL" : /never gets to/.test(t) ? "NOROUTE" : "ERR";
    const k = /killers: ([^\n]*)/.exec(t); if (k) row.killers = k[1].slice(0, 160);
    if (row.res === "PASS" && args.includes("--push")) {   // write the passing route, resume the solve past it, see where it stops now
      node([path.join(__dirname, "envelope.js"), id, "--from", String(Math.max(0, x - back)), "--to", String(x + ahead), "--every", every, "--write"]);
      const d = node([path.join(__dirname, "difficulty_solve.js"), id, "--resume", "--from", String(Math.round(x + ahead)), "--max-states", opt("--max-states", "300000")]);
      row.solve = ((d.stdout || "") + (d.stderr || "")).trim().split("\n").filter(l => /clear|dies|stuck|CLEAR/i.test(l)).slice(-1)[0] || "";
      const w2 = /dies at x ([\d.]+)[^\n]*?\(block ([\d.]+), ([\d.]+)%\)/.exec(node([path.join(__dirname, "wallwhy.js"), id]).stdout || "");
      row.after = w2 ? { x: +w2[1], block: +w2[2], pct: +w2[3] } : "clears or no stop";
    }
  }
  tally[row.res] = (tally[row.res] || 0) + 1;
  fs.appendFileSync(out, JSON.stringify(row) + "\n");
  console.log(id, row.res, row.x != null ? "x " + row.x + " " + row.mode : "", row.killers || "", " -- " + Object.entries(tally).map(([k, v]) => k + " " + v).join(", "));
}
