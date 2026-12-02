// node tools/maincards.js [--only "12,16"] [--skip-fix] [--no-shots]   (PC: RobTop's levels stay local)
//   The main-levels cards (showcase "Main levels" page) rebuilt in one go, with before / after numbers (Evgeni 2026-12-02:
//   the tightest jump has "better timings there", ship stretches pressed like a bot, pictures missing or framed on a glitch):
//     1. tools/tight.js --fix        each route re-searched at its 8 tightest jumps (whatever the tier floor) and its ship /
//                                    wave jitter merged -> local/official_NN.json, viewer/levels.local.js
//     2. tools/mains.js export       the routes into knowledge/mains/routes.json
//     3. tools/mainmoments.js        tightest jump + busiest stretch -> knowledge/mains/moments.json
//     4. tools/mainhard.js           score + two hardest sections -> knowledge/mains/hard.json
//     5. tools/mainshots.js          the pictures, framed on the sim's path, with the framing check -> knowledge/mains/frames.json
//     6. tools/showcase_mains.js + tools/cardcheck.js
//   Each step's time and the before / after per level go to knowledge/mains/cards_history.jsonl (one line per level and run)
//   and a table at the end. Every step streams as it goes (peekable); each child takes its own heavy slot.
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
const only = opt("only"), ns = only ? only.split(",") : [], LOCAL = path.join(ROOT, "viewer", "levels.local.js");
const rd = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch (e) { return {}; } };
const snap = () => { const M = (rd("knowledge/mains/moments.json").levels) || {}, H = (rd("knowledge/mains/hard.json").levels) || {}, out = {};
  for (const n of new Set([...Object.keys(M), ...Object.keys(H)])) { const m = M[n] || {}, h = H[n] || {};
    out[n] = { name: m.name || h.name, presses: m.presses, hardMs: m.hardest && m.hardest.ms, hardAt: m.hardest && m.hardest.t, busy: m.intense && m.intense.inputs, busyMode: m.intense && m.intense.mode,
      score: h.score, stars: h.stars, label: h.label, sec1: h.sections && h.sections[0] && h.sections[0].presses }; }
  return out; };
const before = snap(), T = {};
const step = (name, args) => {
  const t0 = Date.now(); console.log(`\n== ${name}: node ${args.join(" ")}`);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit", windowsHide: true, env: { ...process.env, GDLM_HEAVY_NOSYNC: "1" } });
  T[name] = +((Date.now() - t0) / 60000).toFixed(1); console.log(`== ${name}: ${r.status === 0 ? "ok" : "exit " + r.status} in ${T[name]} min`);
  return r.status === 0;
};
const onlyArg = only ? ["--only", only] : [];
if (!a.includes("--skip-fix")) { step("tight", ["tools/tight.js", ...ns, "--fix"]); step("export", ["tools/mains.js", "export"]); }
if (!fs.existsSync(LOCAL)) step("index", ["tools/index_levels.js"]);
step("moments", ["tools/mainmoments.js", LOCAL, ...onlyArg]);
step("hard", ["tools/mainhard.js", LOCAL, ...onlyArg]);
if (!a.includes("--no-shots")) step("shots", ["tools/mainshots.js", ...onlyArg]);
step("page", ["tools/showcase_mains.js"]);
step("check", ["tools/cardcheck.js"]);
const after = snap(), at = new Date().toISOString(), hist = path.join(ROOT, "knowledge", "mains", "cards_history.jsonl");
console.log("\n n  level                     tightest jump ms   busiest (inputs)   presses     score");
for (const n of Object.keys(after).sort((p, q) => p - q)) { if (only && !ns.includes(n)) continue;
  const b = before[n] || {}, c = after[n];
  const f = (x, y) => (x == null ? "-" : x) + " -> " + (y == null ? "-" : y);
  console.log(`${n.padStart(2)}  ${String(c.name || "").padEnd(24)}  ${f(b.hardMs, c.hardMs).padEnd(17)}  ${f(b.busy, c.busy).padEnd(17)}  ${f(b.presses, c.presses).padEnd(10)}  ${f(b.score, c.score)}`);
  fs.appendFileSync(hist, JSON.stringify({ at, n: +n, before: b, after: c, mins: T }) + "\n"); }
console.log("\nstep minutes: " + JSON.stringify(T));
