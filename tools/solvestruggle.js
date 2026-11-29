// node tools/solvestruggle.js [--mode coarse]   -- does the solver's struggle say how hard a main level is?
//   Evgeni 2026-11-29: "maybe some how the solver data can help as it really struggles in more difficult levels".
//   Per main: the newest clearing solve of that mode in knowledge/measurements.jsonl (CPU seconds), per second of level
//   (knowledge/mains/moments.json), against his ranking (knowledge/difficulty_rank_user.json), the in-game stars and our
//   v2 score (knowledge/mains/hard.json, else the 2026-11-28 ladder in DIFFICULTY.md). Prints Spearman for each and for
//   v2 blended with a little of the struggle (z-scores of the logs). Numbers only; seconds. DIFFICULTY.md "Solver struggle".
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const mode = (() => { const i = process.argv.indexOf("--mode"); return i > 0 ? process.argv[i + 1] : "coarse"; })();
const STARS = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11, 12: 12, 13: 10, 14: 14, 15: 12, 16: 12, 17: 10, 18: 14, 19: 10, 20: 15, 21: 12, 22: 10 };
const LADDER = { 1: .30, 2: .18, 3: .19, 4: .44, 5: .51, 6: .56, 7: 1.05, 8: 1.18, 9: 1.35, 10: .90, 11: 1.83, 12: 3.06, 13: 1.40, 14: 3.62, 15: 1.54, 16: 3.24, 17: .81, 18: 3.46, 19: 1.31, 20: 4.60 };
const rank = J("knowledge/difficulty_rank_user.json").rank, mom = J("knowledge/mains/moments.json").levels;
const hard = fs.existsSync(path.join(ROOT, "knowledge/mains/hard.json")) ? J("knowledge/mains/hard.json").levels || {} : {};
const cpu = {};
for (const l of fs.readFileSync(path.join(ROOT, "knowledge/measurements.jsonl"), "utf8").split("\n")) { let d; try { d = JSON.parse(l); } catch (e) { continue; }
  const m = /^official:(\d+)$/.exec(d.level || ""); if (!m || d.measure !== "solved" || !d.value || !d.detail || d.detail.mode !== mode || !(d.detail.cpu > 0)) continue;
  if (!cpu[m[1]] || d.at > cpu[m[1]].at) cpu[m[1]] = { cpu: d.detail.cpu, at: d.at }; }
const ns = Object.keys(cpu).map(Number).filter(n => mom[n] && mom[n].seconds && rank[n] != null).sort((a, b) => a - b);
const rk = a => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = []; for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2; i = j + 1; } return r; };
const sp = (a, b) => { const x = rk(a), y = rk(b), n = x.length, mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let c = 0, vx = 0, vy = 0; for (let i = 0; i < n; i++) { c += (x[i] - mx) * (y[i] - my); vx += (x[i] - mx) ** 2; vy += (y[i] - my) ** 2; } return c / Math.sqrt(vx * vy); };
const z = a => { const m = a.reduce((s, v) => s + v, 0) / a.length, sd = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length) || 1; return a.map(v => (v - m) / sd); };
const R = ns.map(n => rank[n]), S = ns.map(n => STARS[n]), V = ns.map(n => hard[n] ? hard[n].score : LADDER[n]);
const C = ns.map(n => cpu[n].cpu / mom[n].seconds);
console.log(`${ns.length} mains with a ${mode} solve: ${ns.join(" ")}`);
for (const n of ns) console.log(`  ${String(n).padStart(2)} ${(mom[n].name || "").padEnd(24)} ${cpu[n].cpu.toFixed(1).padStart(7)} s CPU  ${(cpu[n].cpu / mom[n].seconds).toFixed(2).padStart(6)} /s   v2 ${V[ns.indexOf(n)]}`);
const row = (k, x) => console.log(`${k.padEnd(28)} his rank ${sp(x, R).toFixed(2)}  stars ${sp(x, S).toFixed(2)}  v2 ${sp(x, V).toFixed(2)}`);
row("solver CPU", ns.map(n => cpu[n].cpu)); row("solver CPU per level second", C); row("v2 score", V);
const zv = z(V.map(Math.log10)), zc = z(C.map(Math.log10));
for (const w of [0.1, 0.2, 0.5]) row(`v2 + ${w} x struggle`, zv.map((v, i) => v + w * zc[i]));
