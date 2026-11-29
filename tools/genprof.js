// node tools/genprof.js [type ...] [--seeds 2] [--cols 60] [--tier normal] [--out local/genprof]
//   -- where a generated section's time goes, per section type (Evgeni 2026-11-29: "profiling what it takes per section,
//   what it wastes time on"). Each type x seed goes through what typebuild does with one seed: tools/sectiongen.js make()
//   (the generator, with its own real-physics replay of the plan), then tools/layoutcheck.js planCheck, lazyCheck and
//   check (build the level, solve it, the natural plan, slides, difficulty, player windows). Time is split by stage,
//   each tick counted once in the innermost stage (a GD.run inside the natural plan counts as the natural plan's).
//   "generator" is sectiongen's own code; everything else is the solver / physics side.
//   Streams one line per piece to <out>/results.jsonl and the totals so far to <out>/summary.json (peek any time).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js");
const MK = require("./make.js"), NAT = require("../lib/natural.js"), SL = require("./slides.js"), DF = require("../lib/difficulty.js"), WIN = require("../lib/windows.js");

const stack = [], acc = {};
let mark = process.hrtime.bigint();
const flush = () => { const t = process.hrtime.bigint(), k = stack.length ? stack[stack.length - 1] : "other"; acc[k] = (acc[k] || 0) + Number(t - mark) / 1e6; mark = t; };
// a replay is named by who asked for it; anything the generator calls (its own plan checks and replays while it picks
// and re-makes a piece) counts as "generator: <stage>", nested calls inside a stage stay in it
const wrap = (obj, fn, label) => { const f = obj[fn]; obj[fn] = function () { flush(); const top = stack[stack.length - 1] || "";
  const lb = top.startsWith("generator: ") || top.endsWith(": replays") ? top : top === "generator" ? "generator: " + (label === "physics replay" ? "replays" : label)
    : label === "physics replay" && top ? top + ": replays" : label;
  stack.push(lb); try { return f.apply(this, arguments); } finally { flush(); stack.pop(); } }; };
// what the generator calls into (its replay of the plan), and what the check runs
wrap(GD, "run", "physics replay"); wrap(GD, "solveAny", "solve"); wrap(GD, "makeWorld", "build");
wrap(MK, "build", "build"); wrap(NAT, "naturalPlan", "natural plan"); wrap(SL, "slides", "slides");
wrap(DF, "difficulty", "difficulty"); wrap(WIN, "inputWindows", "windows");
const LC = require("./layoutcheck.js"), SG = require("./sectiongen.js");   // after the wraps: layoutcheck keeps make.build
wrap(LC, "planCheck", "plan check"); wrap(LC, "lazyCheck", "lazy check");
const SIDE = { generator: "generator" };   // the rest is solver / physics

function prof(key, o) {
  for (const k in acc) delete acc[k];
  flush(); const t0 = Date.now(); let z, err = null;
  stack.push("generator");
  try { z = SG.make(key, { cols: o.cols, seed: o.seed, tier: o.tier }); } catch (e) { err = "make: " + e.message; }
  flush(); stack.pop();
  if (z && !err) { z.key = key;
    try { LC.planCheck(z); LC.lazyCheck(z); stack.push("check: other"); const c = LC.check(z); flush(); stack.pop(); if (!c.ok) err = "does not solve: " + (c.why || ""); }
    catch (e) { flush(); stack.length = 0; err = "check: " + e.message; } }
  flush();
  const parts = {}; for (const k in acc) if (acc[k] >= 1) parts[k] = Math.round(acc[k]);
  return { key, seed: o.seed, cols: o.cols, tier: o.tier, ms: Date.now() - t0, parts, err };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf("--" + n); return i >= 0 ? a[i + 1] : d; };
  const o = { seeds: +opt("seeds", 2), cols: +opt("cols", 60), tier: opt("tier", "normal") };
  const out = path.resolve(opt("out", path.join(__dirname, "..", "local", "genprof"))); fs.mkdirSync(out, { recursive: true });
  const skip = new Set(["--seeds", "--cols", "--tier", "--out"]);
  let keys = a.filter((x, i) => !x.startsWith("--") && !(i && skip.has(a[i - 1])));
  if (!keys.length) keys = SG.KEYS.filter(k => k !== "hanging");
  const R = path.join(out, "results.jsonl"); fs.writeFileSync(R, "");
  const sum = {}, total = keys.length * o.seeds; let done = 0;
  for (let s = 1; s <= o.seeds; s++) for (const key of keys) {   // broad first: every type once, then the next seed
    const r = prof(key, Object.assign({}, o, { seed: s })); done++;
    fs.appendFileSync(R, JSON.stringify(r) + "\n");
    const S = sum[key] = sum[key] || { pieces: 0, ms: 0, parts: {}, errs: 0 };
    S.pieces++; S.ms += r.ms; if (r.err) S.errs++; for (const k in r.parts) S.parts[k] = (S.parts[k] || 0) + r.parts[k];
    fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify({ done, total, at: new Date().toISOString(), opts: o, types: sum }, null, 1));
    const top = Object.entries(r.parts).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`).join(", ");
    console.log(`${done}/${total} ${key.padEnd(14)} s${s} ${(r.ms / 1000).toFixed(1)} s  (${top})${r.err ? "  ! " + r.err.slice(0, 60) : ""}`);
  }
  console.log("-> " + R);
}
module.exports = { prof };
