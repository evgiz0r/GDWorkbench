// node tools/solvetools.js kills <n> [--human]                        -- what kills the saved route (raw solve; --human: the
//                                                                          viewer route) and which nearby changes live longer
// node tools/solvetools.js to <n> --from-tick T --x0 X --x1 X [--y0 Y --y1 Y --mode m --grav g] [--write]
//                                                                       -- the sweep from the route's state at tick T until the
//                                                                          player is inside that region
// node tools/solvetools.js in <n> --from-tick T --corridor '<json bands>' [--to X] [--write]
//                                                                       -- the sweep pruned to a corridor: [{x0, x1, y0, y1, p2y0?,
//                                                                          p2y1?}] in world units; --to: stop (won) at that x
//   The library is lib/solvetools.js (for tools/stuckhelp.js's agent loop). --write: keep the saved route's presses before T +
//   the found ones in local/difficulty/NN.json (backup in local/tmp/NN.before-solvetools.json), for difficulty_solve --resume.
//   Every call is a line in local/stuckhelp/results.jsonl (kind "tool").
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"), ST = require("../lib/solvetools.js"), DS = require("./difficulty_solve.js");
const ROOT = path.join(__dirname, ".."), tag = n => String(n).padStart(2, "0");
const a = process.argv.slice(2), cmd = a[0], n = +String(a[1] || "").replace(/^official:/, "");
const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; }, num = k => opt(k) == null ? undefined : +opt(k);
if (!cmd || !n) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
const L = GD.parseLevel(DS.levelText(n)), w = GD.makeWorld(L.objects, L.header);
const file = path.join(ROOT, "local", "difficulty", tag(n) + ".json"), saved = JSON.parse(fs.readFileSync(file, "utf8"));
const events = a.includes("--human") ? JSON.parse(fs.readFileSync(path.join(ROOT, "local", `official_${tag(n)}.json`), "utf8")).solution.events : saved.events;
const logRow = row => { const d = path.join(ROOT, "local", "stuckhelp"); fs.mkdirSync(d, { recursive: true }); fs.appendFileSync(path.join(d, "results.jsonl"), JSON.stringify(Object.assign({ at: new Date().toISOString(), kind: "tool", level: n, cmd }, row)) + "\n"); };
let out;
if (cmd === "kills") out = ST.whatKills(w, events, {});
else if (cmd === "to" || cmd === "in") {
  const T = num("--from-tick"), path0 = GD.run(w, events, { path: true }).path, from = path0[Math.min(T, path0.length - 1)];
  const pre = events.filter(e => e.tick < T); const held = pre.length && pre[pre.length - 1].type === "press";
  const o = { held };
  out = cmd === "to" ? ST.solveTo(w, from, { x0: num("--x0"), x1: num("--x1"), y0: num("--y0"), y1: num("--y1"), mode: opt("--mode"), grav: num("--grav") }, o)
                     : ST.solveIn(w, from, JSON.parse(opt("--corridor", "[]")), Object.assign(o, { to: num("--to") }));
  if (a.includes("--write") && out.events.length) {
    const ev = pre.concat(out.events.filter(e => e.tick >= T)), q = GD.run(w, ev);
    fs.copyFileSync(file, path.join(ROOT, "local", "tmp", tag(n) + ".before-solvetools.json"));
    saved.events = ev; saved.ok = !!q.done; saved.dieX = q.done ? null : GD.progressX(q.end); fs.writeFileSync(file, JSON.stringify(saved));
    out.written = { reaches: q.done ? "end" : +(GD.progressX(q.end) / 30).toFixed(1) };
  }
  out = Object.assign({}, out, { events: out.events.length + " events" });
} else { console.log("unknown command " + cmd); process.exit(2); }
console.log(JSON.stringify(out, null, 1));
logRow({ args: a.slice(2), out });
